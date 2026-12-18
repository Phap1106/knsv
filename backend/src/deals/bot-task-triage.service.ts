import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as crypto from 'crypto';
import { Deal } from '../entities/deal.entity';
import { RoomMessage } from '../entities/room-message.entity';
import { ScopeRequest } from '../entities/scope-request.entity';
import { AiService } from '../ai/ai.service';
import { buildSmartBotFallbackDecision } from '../ai/vietnamese-slang.util';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { SmartNotificationService } from '../notifications/smart-notification.service';
import { ProjectDataSnapshotService } from './project-data-snapshot.service';
import {
  buildBotSocketMessagePayload,
  DiscordBotTriggerMode,
  emitDiscordBotTyping,
  evaluateDiscordBotTrigger,
  parseExplicitBotTag,
  resolveContextualPromptWithRecentMessages,
} from './bot-auto-trigger.util';

export { resolveContextualPromptWithRecentMessages };

export interface ParsedBotMention {
  isMentioned: boolean;
  cleanPrompt: string;
}

export const parseBotMentionFromChat = parseExplicitBotTag;

@Injectable()
export class BotTaskTriageService {
  private readonly logger = new Logger(BotTaskTriageService.name);

  constructor(
    @InjectRepository(RoomMessage)
    private readonly messageRepo: Repository<RoomMessage>,
    @InjectRepository(ScopeRequest)
    private readonly scopeRepo: Repository<ScopeRequest>,
    private readonly projectSnapshotService: ProjectDataSnapshotService,
    private readonly aiService: AiService,
    private readonly realtimeGateway: RealtimeGateway,
    private readonly smartNotificationService: SmartNotificationService,
  ) {}

  async convertMessageToTaskById(
    deal: Deal,
    messageId: string,
    actorRole: 'OWNER' | 'CLIENT',
    actorName: string,
  ) {
    const targetMsg = await this.messageRepo.findOne({
      where: { id: messageId, dealId: deal.id },
    });
    if (!targetMsg) {
      throw new NotFoundException('Không tìm thấy tin nhắn cần chuyển thành Task');
    }
    const cleanText = targetMsg.content
      .replace(/(?:^|\s)@(bot|ai|pactvault)\b[:,.!\-]?\s*/gi, ' ')
      .trim();
    if (cleanText.length < 3) {
      throw new BadRequestException('Nội dung tin nhắn quá ngắn để tạo Task');
    }

    const sr = await this.createWaitingTaskRecord({
      deal,
      createdByRole: actorRole,
      clientMessage: targetMsg.content.trim(),
      aiVerdict: 'CLIENT_TASK_REQUEST',
      aiReason: `Được ${actorName} chuyển nhanh từ tin nhắn hội thoại vào Danh sách Task chờ báo giá.`,
      taskTitle: cleanText,
      suggestedFee: 0,
      replySummary: `Đã ghi nhận yêu cầu "${cleanText.slice(0, 120)}" vào Danh sách Task chờ xử lý.`,
    });

    const botMsg = await this.saveAndEmitBotMessage({
      deal,
      content: `Đã chuyển tin nhắn của ${targetMsg.senderName} ("${cleanText.slice(0, 110)}") vào Danh sách Task chờ để Chủ phòng xem xét báo giá.`,
      messageType: 'BOT_TASK_CAPTURED',
      attachedTask: sr,
      sourceMessage: targetMsg,
      triggerMode: 'MENTION',
    });

    await this.notifyTaskCaptured(deal, actorRole, actorName, cleanText, sr);
    return { createdTask: sr, botMessageId: botMsg.id };
  }

  /** Giữ tương thích ngược cho các bài test gọi trực tiếp processMentionIfPresent */
  async processMentionIfPresent(
    deal: Deal,
    senderRole: 'OWNER' | 'CLIENT',
    senderName: string,
    rawContent: string,
  ) {
    return this.processSmartDiscordBotMessage({
      deal,
      senderRole,
      senderName,
      rawContent,
      autoBotEnabled: false,
    });
  }

  async processSmartDiscordBotMessage(params: {
    deal: Deal;
    senderRole: 'OWNER' | 'CLIENT';
    senderName: string;
    rawContent: string;
    sourceMessage?: RoomMessage | null;
    repliedToMessage?: RoomMessage | null;
    autoBotEnabled?: boolean;
  }): Promise<{
    triggered: boolean;
    triggerMode?: DiscordBotTriggerMode | null;
    createdTask?: ScopeRequest | null;
    botMessageId?: string;
  }> {
    const { deal, senderRole, senderName, rawContent } = params;
    const presence = this.realtimeGateway.getRoomPresence(deal.roomCode);
    const counterpartOnline =
      senderRole === 'CLIENT' ? presence.ownerOnline : presence.clientOnline;

    const decision = evaluateDiscordBotTrigger({
      dealId: deal.id,
      senderRole,
      rawContent,
      repliedToMessage: params.repliedToMessage,
      autoBotEnabled: params.autoBotEnabled,
      counterpartOnline,
    });

    if (!decision.shouldInvokeBrain || !decision.triggerMode) {
      return { triggered: false, triggerMode: null };
    }

    const triggerMode = decision.triggerMode;
    emitDiscordBotTyping(this.realtimeGateway, deal, true, triggerMode);

    try {
      const snapshot =
        await this.projectSnapshotService.buildIsolatedProjectDataForBot(deal);
      const {
        isolatedContext,
        ownerBrand,
        deliveredFilesCount,
        technicalFileAuditNote,
        recentMessages,
        structuredProjectDataJson,
      } = snapshot;

      const priorHistory = recentMessages.filter(
        (m) => m.senderRole !== 'SYSTEM' && m.id !== params.sourceMessage?.id,
      );

      const { resolvedPrompt, contextTranscript } =
        resolveContextualPromptWithRecentMessages(decision.cleanPrompt, priorHistory);

      if (triggerMode === 'MENTION' && decision.cleanPrompt.length < 3) {
        const quickGreeting = `Xin chào ${senderName}! Mình là trợ lý AI trực phòng #${deal.roomCode} (HĐ v${isolatedContext.agreementVersion}.0). Hiện phòng có ${deliveredFilesCount} tệp bàn giao, còn ${isolatedContext.remainingFreeRevisions}/${isolatedContext.maxFreeRevisions} lượt sửa miễn phí và số dư cần thanh toán là ${isolatedContext.remainingAmount.toLocaleString('vi-VN')}đ. Bạn có thể hỏi mình bất cứ thông tin nào hoặc nhắn hạng mục cần làm thêm để mình ghi nhận cho ${ownerBrand}.`;
        const helpMsg = await this.saveAndEmitBotMessage({
          deal,
          content: quickGreeting,
          messageType: 'TEXT',
          attachedTask: null,
          sourceMessage: params.sourceMessage,
          triggerMode,
        });
        return { triggered: true, triggerMode, createdTask: null, botMessageId: helpMsg.id };
      }

      const replyRefNote = params.repliedToMessage
        ? `\n[Người dùng đang bấm Trả lời trực tiếp vào tin nhắn của ${params.repliedToMessage.senderName}: "${params.repliedToMessage.content.slice(0, 240)}"]`
        : '';
      const promptWithContext = [
        resolvedPrompt,
        replyRefNote,
        contextTranscript
          ? `\n[Ngữ cảnh hội thoại gần nhất trong Phòng #${deal.roomCode}]:\n${contextTranscript}`
          : '',
      ]
        .filter(Boolean)
        .join('');

      try {
        const triage = await this.aiService.triageBotChatMention(
          isolatedContext,
          senderRole,
          senderName,
          promptWithContext,
          deal.userId,
          technicalFileAuditNote,
          {
            triggerMode,
            autoReason: decision.autoReason,
            counterpartOnline,
            structuredProjectDataJson,
          },
        );

        if (triggerMode === 'AUTO' && !triage.shouldReply) {
          return { triggered: false, triggerMode: null };
        }

        const shouldCaptureTask =
          triage.intent === 'TASK_REQUEST' &&
          (triggerMode !== 'AUTO' ||
            triage.scopeClassification === 'OUT_OF_SCOPE' ||
            triage.scopeClassification === 'REVISION_LIMIT_EXCEEDED');

        if (!shouldCaptureTask) {
          const qaMsg = await this.saveAndEmitBotMessage({
            deal,
            content: triage.botChatReply,
            messageType: 'TEXT',
            attachedTask: null,
            sourceMessage: params.sourceMessage,
            triggerMode,
          });
          return { triggered: true, triggerMode, createdTask: null, botMessageId: qaMsg.id };
        }

        const taskTitle = triage.taskTitle.trim();
        const sr = await this.createWaitingTaskRecord({
          deal,
          createdByRole: senderRole,
          clientMessage: resolvedPrompt.trim(),
          aiVerdict: triage.scopeClassification,
          aiReason: triage.analysisNote,
          taskTitle,
          suggestedFee: triage.estimatedReferenceFee,
          replySummary: triage.botChatReply,
        });

        const botMsg = await this.saveAndEmitBotMessage({
          deal,
          content: triage.botChatReply,
          messageType: 'BOT_TASK_CAPTURED',
          attachedTask: sr,
          sourceMessage: params.sourceMessage,
          triggerMode,
        });

        await this.notifyTaskCaptured(deal, senderRole, senderName, taskTitle, sr);
        return { triggered: true, triggerMode, createdTask: sr, botMessageId: botMsg.id };
      } catch (err: any) {
        this.logger.warn(
          `AI Discord bot fallback for room #${deal.roomCode} (${triggerMode}): ${err?.message || err}`,
        );

        const fallback = buildSmartBotFallbackDecision(
          isolatedContext,
          ownerBrand,
          resolvedPrompt,
          technicalFileAuditNote,
        );

        if (
          fallback.intent === 'PROGRESS_REPORT' ||
          fallback.intent === 'DISPUTE_MEDIATION' ||
          triggerMode === 'AUTO'
        ) {
          const qaMsg = await this.saveAndEmitBotMessage({
            deal,
            content: fallback.reply,
            messageType: 'TEXT',
            attachedTask: null,
            sourceMessage: params.sourceMessage,
            triggerMode,
          });
          return { triggered: true, triggerMode, createdTask: null, botMessageId: qaMsg.id };
        }

        const sr = await this.createWaitingTaskRecord({
          deal,
          createdByRole: senderRole,
          clientMessage: resolvedPrompt.trim(),
          aiVerdict: 'CLIENT_TASK_REQUEST',
          aiReason:
            'Ghi nhận từ trợ lý @bot trong phòng trò chuyện — chờ chủ phòng trao đổi và nhập báo giá.',
          taskTitle: fallback.taskTitle,
          suggestedFee: 0,
          replySummary: fallback.reply,
        });

        const botMsg = await this.saveAndEmitBotMessage({
          deal,
          content: fallback.reply,
          messageType: 'BOT_TASK_CAPTURED',
          attachedTask: sr,
          sourceMessage: params.sourceMessage,
          triggerMode,
        });

        await this.notifyTaskCaptured(
          deal,
          senderRole,
          senderName,
          fallback.taskTitle,
          sr,
        );
        return { triggered: true, triggerMode, createdTask: sr, botMessageId: botMsg.id };
      }
    } finally {
      emitDiscordBotTyping(this.realtimeGateway, deal, false, triggerMode);
    }
  }

  private async createWaitingTaskRecord(params: {
    deal: Deal;
    createdByRole: 'OWNER' | 'CLIENT';
    clientMessage: string;
    aiVerdict:
      | 'MANUAL_CHANGE_ORDER'
      | 'IN_SCOPE'
      | 'REVISION_LIMIT_EXCEEDED'
      | 'OUT_OF_SCOPE'
      | 'CLIENT_TASK_REQUEST';
    aiReason: string;
    taskTitle: string;
    suggestedFee: number;
    replySummary: string;
  }): Promise<ScopeRequest> {
    const addonToken = 'pl-' + crypto.randomBytes(5).toString('hex');
    const sr = this.scopeRepo.create({
      id: crypto.randomUUID(),
      dealId: params.deal.id,
      createdByRole: params.createdByRole,
      creationMode: 'BOT_TAG',
      clientMessage: params.clientMessage,
      aiVerdict: params.aiVerdict,
      aiReason: params.aiReason,
      requestedItemSummary: params.taskTitle.slice(0, 240),
      addedDeliverable: params.taskTitle.slice(0, 290),
      suggestedFee: params.suggestedFee,
      addedDeadlineDays: 0,
      addedFreeRevisions: 0,
      politeReplySoft: params.replySummary,
      politeReplyPro: params.replySummary,
      addonToken,
      addonStatus: 'WAITING_FREELANCER',
    });
    return this.scopeRepo.save(sr);
  }

  private async notifyTaskCaptured(
    deal: Deal,
    senderRole: 'OWNER' | 'CLIENT',
    senderName: string,
    taskTitle: string,
    sr: ScopeRequest,
  ) {
    this.realtimeGateway.emitRoomEvent(
      deal.roomCode,
      deal.publicSlug,
      'TASK_QUEUE_UPDATED',
      {
        taskId: sr.id,
        status: sr.addonStatus,
        nextContractVersion: (deal.agreementVersion || 1) + 1,
      },
    );

    await this.smartNotificationService.notifyCounterpart({
      dealId: deal.id,
      roomCode: deal.roomCode,
      ownerUserId: deal.userId,
      targetRole: senderRole === 'CLIENT' ? 'OWNER' : 'CLIENT',
      category: 'TASK_CAPTURED',
      priority: 'CRITICAL',
      senderName: 'PactVault @bot',
      title: `🤖 @bot [Phòng #${deal.roomCode}] Yêu cầu Task mới từ ${senderName}`,
      body: `Task chờ báo giá: "${taskTitle.slice(0, 100)}"`,
      deepLinkPath:
        senderRole === 'CLIENT'
          ? `/dashboard/deals/${deal.id}`
          : `/room/${deal.roomCode}/chat`,
    });
  }

  private async saveAndEmitBotMessage(params: {
    deal: Deal;
    content: string;
    messageType: 'TEXT' | 'BOT_TASK_CAPTURED';
    attachedTask: ScopeRequest | null;
    sourceMessage?: RoomMessage | null;
    triggerMode: DiscordBotTriggerMode;
  }) {
    const { deal, content, messageType, attachedTask, sourceMessage, triggerMode } =
      params;
    const botMsg = this.messageRepo.create({
      id: crypto.randomUUID(),
      dealId: deal.id,
      senderRole: 'BOT',
      senderName: 'PactVault Bot',
      messageType,
      content: content.slice(0, 2000),
      addonScopeRequestId: attachedTask ? attachedTask.id : null,
      replyToMessageId: sourceMessage ? sourceMessage.id : null,
      botTriggerMode: triggerMode,
    });
    await this.messageRepo.save(botMsg);

    this.realtimeGateway.emitRoomEvent(
      deal.roomCode,
      deal.publicSlug,
      'NEW_ROOM_MESSAGE',
      { message: buildBotSocketMessagePayload(botMsg, attachedTask, sourceMessage) },
    );

    // Khi Bot tự động trả lời hỗ trợ mà chưa tạo Task, đẩy thông báo gọn sang phía đối tác để họ nắm diễn biến phòng
    if (messageType === 'TEXT' && sourceMessage) {
      const counterRole = sourceMessage.senderRole === 'CLIENT' ? 'OWNER' : 'CLIENT';
      await this.smartNotificationService.notifyCounterpart({
        dealId: deal.id,
        roomCode: deal.roomCode,
        ownerUserId: deal.userId,
        targetRole: counterRole,
        category: 'CHAT_MESSAGE',
        priority: 'NORMAL',
        senderName: 'PactVault Bot ✓ AI',
        title: `PactVault Bot ✓ AI vừa hỗ trợ trong Phòng #${deal.roomCode}`,
        body: content.slice(0, 140),
        deepLinkPath:
          counterRole === 'OWNER'
            ? `/dashboard/deals/${deal.id}`
            : `/room/${deal.roomCode}/chat`,
      });
    }

    return botMsg;
  }
}
