import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import sharp from 'sharp';
import { Deal } from '../entities/deal.entity';
import { RoomMessage } from '../entities/room-message.entity';
import { ScopeRequest } from '../entities/scope-request.entity';
import { RoomParticipant } from '../entities/room-participant.entity';
import { User } from '../entities/user.entity';
import { AiService } from '../ai/ai.service';
import { buildStrictDealAiContext } from '../ai/ai.guardrails';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { enforceChatAntiSpam } from './room-security.util';
import { BotTaskTriageService } from './bot-task-triage.service';
import { BotProactiveNotifierService } from './bot-proactive-notifier.service';
import { SmartNotificationService } from '../notifications/smart-notification.service';

@Injectable()
export class RoomChatService {
  private readonly chatMediaDir: string;

  constructor(
    @InjectRepository(Deal)
    private readonly dealRepo: Repository<Deal>,
    @InjectRepository(RoomMessage)
    private readonly messageRepo: Repository<RoomMessage>,
    @InjectRepository(ScopeRequest)
    private readonly scopeRepo: Repository<ScopeRequest>,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    private readonly aiService: AiService,
    private readonly botTaskTriageService: BotTaskTriageService,
    private readonly proactiveNotifier: BotProactiveNotifierService,
    private readonly realtimeGateway: RealtimeGateway,
    private readonly smartNotificationService: SmartNotificationService,
  ) {
    this.chatMediaDir = path.join(process.cwd(), 'storage', 'chat-media');
    fs.mkdirSync(this.chatMediaDir, { recursive: true });
  }

  getChatMediaFilePath(fileName: string): string {
    const clean = path.basename(fileName || '');
    const full = path.join(this.chatMediaDir, clean);
    if (!fs.existsSync(full)) {
      throw new NotFoundException('Không tìm thấy ảnh đính kèm hội thoại');
    }
    return full;
  }

  async saveSanitizedChatImage(uploaded: Express.Multer.File): Promise<string> {
    if (!uploaded?.buffer || !String(uploaded.mimetype || '').startsWith('image/')) {
      throw new BadRequestException('Chỉ hỗ trợ đính kèm tệp hình ảnh hợp lệ (PNG, JPG, WebP)');
    }
    const fileName = `chat-${crypto.randomUUID()}.webp`;
    const outPath = path.join(this.chatMediaDir, fileName);
    await sharp(uploaded.buffer)
      .rotate()
      .resize({ width: 1280, withoutEnlargement: true })
      .webp({ quality: 82 })
      .toFile(outPath);
    return `/api/public/chat-media/${fileName}`;
  }

  async getLatestMessagePreview(dealId: string): Promise<{
    lastMessageText: string | null;
    lastMessageSenderName: string | null;
    lastMessageAt: Date | null;
  }> {
    const latest = await this.messageRepo.findOne({
      where: { dealId },
      order: { createdAt: 'DESC' },
    });
    if (!latest) {
      return { lastMessageText: null, lastMessageSenderName: null, lastMessageAt: null };
    }
    return {
      lastMessageText: (latest.content || '').slice(0, 120),
      lastMessageSenderName: latest.senderName || null,
      lastMessageAt: latest.createdAt || null,
    };
  }

  async appendSystemEvent(dealId: string, content: string) {
    const msg = this.messageRepo.create({
      id: crypto.randomUUID(),
      dealId,
      senderRole: 'SYSTEM',
      senderName: 'PactVault',
      messageType: 'SYSTEM_EVENT',
      content,
    });
    return this.messageRepo.save(msg);
  }

  async notifyDealMilestone(params: {
    deal: Deal;
    targetRole: 'OWNER' | 'CLIENT';
    category: 'CONTRACT_APPROVED' | 'PAYMENT_NOTIFIED';
    senderName: string;
    body: string;
    deepLinkPath: string;
  }) {
    await this.smartNotificationService.notifyCounterpart({
      dealId: params.deal.id,
      roomCode: params.deal.roomCode,
      ownerUserId: params.deal.userId,
      targetRole: params.targetRole,
      category: params.category,
      priority: 'CRITICAL',
      senderName: params.senderName,
      title: params.body,
      body: params.body,
      deepLinkPath: params.deepLinkPath,
    });
  }

  async getFormattedRoomMessages(dealId: string) {
    const deal = await this.dealRepo.findOne({ where: { id: dealId } });
    if (deal) {
      await this.proactiveNotifier.ensureProactiveMilestoneNoticeInChat(deal);
    }

    const msgs = await this.messageRepo.find({
      where: { dealId },
      order: { createdAt: 'ASC' },
      take: 250,
    });

    const msgMap = new Map<string, RoomMessage>();
    for (const item of msgs) msgMap.set(item.id, item);

    const hasAddons = msgs.some((m) => Boolean(m.addonScopeRequestId));
    const addonMap = new Map<string, ScopeRequest>();
    if (hasAddons) {
      const addons = await this.scopeRepo.find({ where: { dealId } });
      for (const item of addons) addonMap.set(item.id, item);
    }

    return msgs.map((m) => {
      const addon = m.addonScopeRequestId
        ? addonMap.get(m.addonScopeRequestId)
        : null;
      const refMsg = m.replyToMessageId ? msgMap.get(m.replyToMessageId) : null;
      return {
        id: m.id,
        senderRole: m.senderRole,
        senderName: m.senderName,
        messageType: m.messageType,
        content: m.content,
        attachmentUrl: m.attachmentUrl || null,
        botTriggerMode: m.botTriggerMode || null,
        replyTo: refMsg
          ? {
              id: refMsg.id,
              senderRole: refMsg.senderRole,
              senderName: refMsg.senderName,
              contentPreview: (refMsg.content || '').slice(0, 110),
            }
          : null,
        createdAt: m.createdAt,
        addon: addon
          ? {
              id: addon.id,
              addonToken: addon.addonToken,
              createdByRole: addon.createdByRole || 'OWNER',
              creationMode: addon.creationMode || 'AI_ASSISTED',
              requestedItemSummary: addon.requestedItemSummary,
              addedDeliverable: addon.addedDeliverable || addon.requestedItemSummary,
              aiReason: addon.aiReason,
              suggestedFee: addon.suggestedFee,
              addedDeadlineDays: addon.addedDeadlineDays || 0,
              addedFreeRevisions: addon.addedFreeRevisions || 0,
              addonStatus: addon.addonStatus,
              approvedContractVersion: addon.approvedContractVersion || null,
              approvedAt: addon.approvedAt,
            }
          : null,
      };
    });
  }

  async postOwnerMessage(
    userId: string,
    dealId: string,
    dto: {
      content: string;
      addonScopeRequestId?: string;
      attachmentUrl?: string | null;
      replyToMessageId?: string | null;
      autoBotEnabled?: boolean;
    },
  ) {
    const deal = await this.dealRepo.findOne({ where: { id: dealId, userId } });
    if (!deal) throw new NotFoundException('Không tìm thấy Phòng giao dịch');
    const user = await this.userRepo.findOne({ where: { id: userId } });

    const text = (dto?.content || '').trim() || (dto?.attachmentUrl ? '[Đính kèm hình ảnh]' : '');
    if (!text) throw new BadRequestException('Nội dung tin nhắn không được để trống');
    enforceChatAntiSpam(`owner:${userId}`);

    const repliedToMessage = dto.replyToMessageId
      ? await this.messageRepo.findOne({
          where: { id: dto.replyToMessageId, dealId: deal.id },
        })
      : null;

    const senderName = user?.brandName || user?.fullName || 'Chủ phòng';
    const msg = this.messageRepo.create({
      id: crypto.randomUUID(),
      dealId: deal.id,
      senderRole: 'OWNER',
      senderName,
      messageType: dto.addonScopeRequestId ? 'ADDON_PROPOSAL' : 'TEXT',
      content: text.slice(0, 2000),
      addonScopeRequestId: dto.addonScopeRequestId || null,
      attachmentUrl: dto.attachmentUrl || null,
      replyToMessageId: repliedToMessage ? repliedToMessage.id : null,
    });
    await this.messageRepo.save(msg);

    const formattedList = await this.getFormattedRoomMessages(deal.id);
    const created = formattedList.find((m) => m.id === msg.id);

    this.realtimeGateway.emitRoomEvent(
      deal.roomCode,
      deal.publicSlug,
      'NEW_ROOM_MESSAGE',
      { message: created },
    );

    await this.smartNotificationService.notifyCounterpart({
      dealId: deal.id,
      roomCode: deal.roomCode,
      ownerUserId: deal.userId,
      targetRole: 'CLIENT',
      category: dto.addonScopeRequestId ? 'QUOTE_SENT' : 'CHAT_MESSAGE',
      priority: dto.addonScopeRequestId ? 'CRITICAL' : 'NORMAL',
      senderName,
      title: dto.addonScopeRequestId
        ? `🤖 @bot [Phòng #${deal.roomCode}] Báo giá phụ lục mới từ ${senderName}`
        : `🤖 @bot [Phòng #${deal.roomCode}] Tin nhắn từ ${senderName}`,
      body: text.slice(0, 180),
      deepLinkPath: `/room/${deal.roomCode}/chat`,
    });

    if (!dto.addonScopeRequestId) {
      await this.botTaskTriageService.processSmartDiscordBotMessage({
        deal,
        senderRole: 'OWNER',
        senderName,
        rawContent: text,
        sourceMessage: msg,
        repliedToMessage,
        autoBotEnabled: dto.autoBotEnabled !== false,
      });
    }

    return created;
  }

  async postParticipantMessage(
    deal: Deal,
    participant: RoomParticipant,
    rawContent: string,
    attachmentUrl?: string | null,
    options?: { replyToMessageId?: string | null; autoBotEnabled?: boolean },
  ) {
    const text = (rawContent || '').trim() || (attachmentUrl ? '[Đính kèm hình ảnh]' : '');
    if (!text) throw new BadRequestException('Nội dung tin nhắn trống');

    enforceChatAntiSpam(`guest:${participant.id}`);

    const repliedToMessage = options?.replyToMessageId
      ? await this.messageRepo.findOne({
          where: { id: options.replyToMessageId, dealId: deal.id },
        })
      : null;

    const msg = this.messageRepo.create({
      id: crypto.randomUUID(),
      dealId: deal.id,
      senderRole: 'CLIENT',
      senderName: participant.displayName,
      messageType: 'TEXT',
      content: text.slice(0, 2000),
      attachmentUrl: attachmentUrl || null,
      replyToMessageId: repliedToMessage ? repliedToMessage.id : null,
    });
    await this.messageRepo.save(msg);

    const formattedList = await this.getFormattedRoomMessages(deal.id);
    const created = formattedList.find((m) => m.id === msg.id);

    this.realtimeGateway.emitRoomEvent(
      deal.roomCode,
      deal.publicSlug,
      'NEW_ROOM_MESSAGE',
      { message: created },
    );

    await this.smartNotificationService.notifyCounterpart({
      dealId: deal.id,
      roomCode: deal.roomCode,
      ownerUserId: deal.userId,
      targetRole: 'OWNER',
      category: 'CHAT_MESSAGE',
      priority: 'NORMAL',
      senderName: participant.displayName,
      title: `🤖 @bot [Phòng #${deal.roomCode}] Tin nhắn từ ${participant.displayName}`,
      body: text.slice(0, 180),
      deepLinkPath: `/dashboard/deals/${deal.id}`,
    });

    await this.botTaskTriageService.processSmartDiscordBotMessage({
      deal,
      senderRole: 'CLIENT',
      senderName: participant.displayName,
      rawContent: text,
      sourceMessage: msg,
      repliedToMessage,
      autoBotEnabled: options?.autoBotEnabled !== false,
    });

    return created;
  }

  async convertOwnerRoomMessageToTask(
    userId: string,
    dealId: string,
    messageId: string,
  ) {
    const deal = await this.dealRepo.findOne({ where: { id: dealId, userId } });
    if (!deal) throw new NotFoundException('Không tìm thấy Phòng giao dịch');
    const user = await this.userRepo.findOne({ where: { id: userId } });
    const actorName = user?.brandName || user?.fullName || 'Chủ phòng';
    return this.botTaskTriageService.convertMessageToTaskById(
      deal,
      messageId,
      'OWNER',
      actorName,
    );
  }

  async convertClientRoomMessageToTask(
    deal: Deal,
    participant: RoomParticipant,
    messageId: string,
  ) {
    return this.botTaskTriageService.convertMessageToTaskById(
      deal,
      messageId,
      'CLIENT',
      participant.displayName,
    );
  }

  async runScopeCheck(
    userId: string,
    dealId: string,
    clientMessage: string,
    autoSendToChat = false,
  ) {
    const deal = await this.dealRepo.findOne({ where: { id: dealId, userId } });
    if (!deal) {
      throw new NotFoundException('Không tìm thấy Phòng này hoặc bạn không có quyền');
    }

    const isolatedContext = buildStrictDealAiContext(deal, dealId, userId);
    const addonToken = 'pl-' + crypto.randomBytes(5).toString('hex');
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
    const addonUrl = `${frontendUrl}/addon/${addonToken}`;

    const analysis = await this.aiService.analyzeIsolatedDealScope(
      isolatedContext,
      clientMessage,
      addonUrl,
      userId,
    );

    if (analysis.aiVerdict === 'IN_SCOPE') {
      deal.usedRevisions += 1;
      await this.dealRepo.save(deal);
    }

    const sr = this.scopeRepo.create({
      id: crypto.randomUUID(),
      dealId: deal.id,
      createdByRole: 'OWNER',
      creationMode: 'AI_ASSISTED',
      clientMessage: (clientMessage || '').trim(),
      aiVerdict: analysis.aiVerdict,
      aiReason: analysis.aiReason,
      requestedItemSummary: analysis.requestedItemSummary,
      addedDeliverable:
        analysis.aiVerdict === 'IN_SCOPE'
          ? null
          : analysis.requestedItemSummary.slice(0, 290),
      suggestedFee: analysis.suggestedFee,
      addedDeadlineDays: 0,
      addedFreeRevisions: 0,
      politeReplySoft: analysis.politeReplySoft,
      politeReplyPro: analysis.politeReplyPro,
      addonToken: analysis.aiVerdict === 'IN_SCOPE' ? null : addonToken,
      addonStatus: analysis.aiVerdict === 'IN_SCOPE' ? 'NONE' : 'PENDING',
    });
    await this.scopeRepo.save(sr);

    if (autoSendToChat) {
      await this.postOwnerMessage(userId, dealId, {
        content: sr.politeReplySoft,
        addonScopeRequestId: sr.aiVerdict === 'IN_SCOPE' ? undefined : sr.id,
      });
    }

    return {
      scopeRequest: sr,
      addonUrl: sr.addonToken ? addonUrl : null,
      usedRevisions: deal.usedRevisions,
      maxFreeRevisions: deal.maxFreeRevisions,
      aiDiagnostics: {
        scopedDealId: analysis.scopedDealId,
        engineUsed: analysis.engineUsed,
        latencyMs: analysis.latencyMs,
        tokensUsed: analysis.tokensUsed,
        aiQuotaRemaining: analysis.aiQuotaRemaining,
      },
    };
  }
}
