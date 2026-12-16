import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as crypto from 'crypto';
import { Deal } from '../entities/deal.entity';
import { DeliverableFile } from '../entities/deliverable-file.entity';
import { RoomMessage } from '../entities/room-message.entity';
import { ScopeRequest } from '../entities/scope-request.entity';
import { User } from '../entities/user.entity';
import { AiService } from '../ai/ai.service';
import { buildStrictDealAiContext } from '../ai/ai.guardrails';
import { buildSmartBotFallbackDecision } from '../ai/vietnamese-slang.util';
import { RealtimeGateway } from '../realtime/realtime.gateway';

export interface ParsedBotMention {
  isMentioned: boolean;
  cleanPrompt: string;
}

export function parseBotMentionFromChat(rawContent: string): ParsedBotMention {
  const text = (rawContent || '').trim();
  const match = text.match(/(?:^|\s)@(bot|ai)\b/i);
  if (!match) {
    return { isMentioned: false, cleanPrompt: '' };
  }
  const cleanPrompt = text
    .replace(/(?:^|\s)@(bot|ai)\b[:,.!\-]?\s*/gi, ' ')
    .trim();
  return { isMentioned: true, cleanPrompt };
}

@Injectable()
export class BotTaskTriageService {
  private readonly logger = new Logger(BotTaskTriageService.name);

  constructor(
    @InjectRepository(Deal)
    private readonly dealRepo: Repository<Deal>,
    @InjectRepository(DeliverableFile)
    private readonly fileRepo: Repository<DeliverableFile>,
    @InjectRepository(RoomMessage)
    private readonly messageRepo: Repository<RoomMessage>,
    @InjectRepository(ScopeRequest)
    private readonly scopeRepo: Repository<ScopeRequest>,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    private readonly aiService: AiService,
    private readonly realtimeGateway: RealtimeGateway,
  ) {}

  async processMentionIfPresent(
    deal: Deal,
    senderRole: 'OWNER' | 'CLIENT',
    senderName: string,
    rawContent: string,
  ): Promise<{
    triggered: boolean;
    createdTask?: ScopeRequest | null;
    botMessageId?: string;
  }> {
    const parsed = parseBotMentionFromChat(rawContent);
    if (!parsed.isMentioned) {
      return { triggered: false };
    }

    const [owner, deliveredFilesCount, roomTasks] = await Promise.all([
      this.userRepo.findOne({ where: { id: deal.userId } }),
      this.fileRepo.count({ where: { dealId: deal.id } }),
      this.scopeRepo.find({ where: { dealId: deal.id } }),
    ]);
    const ownerBrand = owner?.brandName || owner?.fullName || 'Chủ phòng';

    const waitingTasksCount = roomTasks.filter(
      (t) =>
        t.addonStatus === 'WAITING_FREELANCER' ||
        t.addonStatus === 'NEGOTIATING' ||
        t.addonStatus === 'CLIENT_REQUESTED',
    ).length;
    const pendingQuotesCount = roomTasks.filter(
      (t) => t.addonStatus === 'PENDING',
    ).length;

    const isolatedContext = buildStrictDealAiContext(
      deal,
      deal.id,
      deal.userId,
      {
        deliveredFilesCount,
        waitingTasksCount,
        pendingQuotesCount,
      },
    );

    if (parsed.cleanPrompt.length < 3) {
      const quickGreeting = `Xin chào ${senderName}! Tiến độ Phòng #${deal.roomCode} (HĐ v${isolatedContext.agreementVersion}.0): Đã tải lên ${deliveredFilesCount} tệp bàn giao, còn ${isolatedContext.remainingFreeRevisions}/${isolatedContext.maxFreeRevisions} lượt sửa miễn phí, số tiền còn lại ${isolatedContext.remainingAmount.toLocaleString('vi-VN')}đ. Gõ "@bot [nội dung việc thêm]" (hỗ trợ cả tiếng Việt không dấu/viết tắt) để chuyển vào Danh sách Task chờ của ${ownerBrand}.`;
      const helpMsg = await this.saveAndEmitBotMessage(
        deal,
        quickGreeting,
        'TEXT',
        null,
      );
      return { triggered: true, createdTask: null, botMessageId: helpMsg.id };
    }

    const nextVersion = isolatedContext.agreementVersion + 1;

    try {
      const triage = await this.aiService.triageBotChatMention(
        isolatedContext,
        senderRole,
        senderName,
        parsed.cleanPrompt,
        deal.userId,
      );

      if (
        triage.intent === 'CONTRACT_QA' ||
        triage.intent === 'PROGRESS_REPORT'
      ) {
        const qaMsg = await this.saveAndEmitBotMessage(
          deal,
          triage.botChatReply,
          'TEXT',
          null,
        );
        return { triggered: true, createdTask: null, botMessageId: qaMsg.id };
      }

      const taskTitle = triage.taskTitle.trim();
      const addonToken = 'pl-' + crypto.randomBytes(5).toString('hex');

      const sr = this.scopeRepo.create({
        id: crypto.randomUUID(),
        dealId: deal.id,
        createdByRole: senderRole,
        creationMode: 'BOT_TAG',
        clientMessage: rawContent.trim(),
        aiVerdict: triage.scopeClassification,
        aiReason: triage.analysisNote,
        requestedItemSummary: taskTitle.slice(0, 240),
        addedDeliverable: taskTitle.slice(0, 290),
        suggestedFee: triage.estimatedReferenceFee,
        addedDeadlineDays: 0,
        addedFreeRevisions: 0,
        politeReplySoft: triage.botChatReply,
        politeReplyPro: triage.botChatReply,
        addonToken,
        addonStatus: 'WAITING_FREELANCER',
      });
      await this.scopeRepo.save(sr);

      const botMsg = await this.saveAndEmitBotMessage(
        deal,
        triage.botChatReply,
        'BOT_TASK_CAPTURED',
        sr,
      );

      this.realtimeGateway.emitRoomEvent(
        deal.roomCode,
        deal.publicSlug,
        'TASK_QUEUE_UPDATED',
        {
          taskId: sr.id,
          status: sr.addonStatus,
          nextContractVersion: nextVersion,
        },
      );

      return { triggered: true, createdTask: sr, botMessageId: botMsg.id };
    } catch (err: any) {
      this.logger.warn(
        `AI triage fallback triggered for room #${deal.roomCode}: ${err?.message || err}`,
      );

      const fallback = buildSmartBotFallbackDecision(
        isolatedContext,
        ownerBrand,
        parsed.cleanPrompt,
      );

      if (fallback.intent === 'PROGRESS_REPORT') {
        const qaMsg = await this.saveAndEmitBotMessage(
          deal,
          fallback.reply,
          'TEXT',
          null,
        );
        return { triggered: true, createdTask: null, botMessageId: qaMsg.id };
      }

      const addonToken = 'pl-' + crypto.randomBytes(5).toString('hex');
      const sr = this.scopeRepo.create({
        id: crypto.randomUUID(),
        dealId: deal.id,
        createdByRole: senderRole,
        creationMode: 'BOT_TAG',
        clientMessage: rawContent.trim(),
        aiVerdict: 'CLIENT_TASK_REQUEST',
        aiReason:
          'Ghi nhận trực tiếp từ thẻ @bot trong phòng trò chuyện — chờ chủ phòng trao đổi và nhập báo giá.',
        requestedItemSummary: fallback.taskTitle,
        addedDeliverable: fallback.taskTitle,
        suggestedFee: 0,
        addedDeadlineDays: 0,
        addedFreeRevisions: 0,
        politeReplySoft: fallback.reply,
        politeReplyPro: fallback.reply,
        addonToken,
        addonStatus: 'WAITING_FREELANCER',
      });
      await this.scopeRepo.save(sr);

      const botMsg = await this.saveAndEmitBotMessage(
        deal,
        fallback.reply,
        'BOT_TASK_CAPTURED',
        sr,
      );

      this.realtimeGateway.emitRoomEvent(
        deal.roomCode,
        deal.publicSlug,
        'TASK_QUEUE_UPDATED',
        {
          taskId: sr.id,
          status: sr.addonStatus,
          nextContractVersion: nextVersion,
        },
      );

      return { triggered: true, createdTask: sr, botMessageId: botMsg.id };
    }
  }

  private async saveAndEmitBotMessage(
    deal: Deal,
    content: string,
    messageType: 'TEXT' | 'BOT_TASK_CAPTURED',
    attachedTask: ScopeRequest | null,
  ) {
    const botMsg = this.messageRepo.create({
      id: crypto.randomUUID(),
      dealId: deal.id,
      senderRole: 'BOT',
      senderName: 'PactVault Bot',
      messageType,
      content: content.slice(0, 2000),
      addonScopeRequestId: attachedTask ? attachedTask.id : null,
    });
    await this.messageRepo.save(botMsg);

    this.realtimeGateway.emitRoomEvent(
      deal.roomCode,
      deal.publicSlug,
      'NEW_ROOM_MESSAGE',
      {
        message: {
          id: botMsg.id,
          senderRole: botMsg.senderRole,
          senderName: botMsg.senderName,
          messageType: botMsg.messageType,
          content: botMsg.content,
          createdAt: botMsg.createdAt,
          addon: attachedTask
            ? {
                id: attachedTask.id,
                addonToken: attachedTask.addonToken,
                creationMode: attachedTask.creationMode,
                requestedItemSummary: attachedTask.requestedItemSummary,
                addedDeliverable: attachedTask.addedDeliverable,
                aiReason: attachedTask.aiReason,
                suggestedFee: attachedTask.suggestedFee,
                addedDeadlineDays: attachedTask.addedDeadlineDays || 0,
                addedFreeRevisions: attachedTask.addedFreeRevisions || 0,
                addonStatus: attachedTask.addonStatus,
                approvedContractVersion:
                  attachedTask.approvedContractVersion || null,
                approvedAt: attachedTask.approvedAt,
              }
            : null,
        },
      },
    );

    return botMsg;
  }
}
