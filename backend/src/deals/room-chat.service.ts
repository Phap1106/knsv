import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as crypto from 'crypto';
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

@Injectable()
export class RoomChatService {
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
    private readonly realtimeGateway: RealtimeGateway,
  ) {}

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

  async getFormattedRoomMessages(dealId: string) {
    const msgs = await this.messageRepo.find({
      where: { dealId },
      order: { createdAt: 'ASC' },
      take: 250,
    });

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
      return {
        id: m.id,
        senderRole: m.senderRole,
        senderName: m.senderName,
        messageType: m.messageType,
        content: m.content,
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
    dto: { content: string; addonScopeRequestId?: string },
  ) {
    const deal = await this.dealRepo.findOne({ where: { id: dealId, userId } });
    if (!deal) throw new NotFoundException('Không tìm thấy Phòng giao dịch');
    const user = await this.userRepo.findOne({ where: { id: userId } });

    const text = (dto?.content || '').trim();
    if (!text) throw new BadRequestException('Nội dung tin nhắn không được để trống');
    enforceChatAntiSpam(`owner:${userId}`);

    const senderName = user?.brandName || user?.fullName || 'Chủ phòng';
    const msg = this.messageRepo.create({
      id: crypto.randomUUID(),
      dealId: deal.id,
      senderRole: 'OWNER',
      senderName,
      messageType: dto.addonScopeRequestId ? 'ADDON_PROPOSAL' : 'TEXT',
      content: text.slice(0, 2000),
      addonScopeRequestId: dto.addonScopeRequestId || null,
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

    if (!dto.addonScopeRequestId) {
      await this.botTaskTriageService.processMentionIfPresent(
        deal,
        'OWNER',
        senderName,
        text,
      );
    }

    return created;
  }

  async postParticipantMessage(
    deal: Deal,
    participant: RoomParticipant,
    rawContent: string,
  ) {
    const text = (rawContent || '').trim();
    if (!text) throw new BadRequestException('Nội dung tin nhắn trống');

    enforceChatAntiSpam(`guest:${participant.id}`);

    const msg = this.messageRepo.create({
      id: crypto.randomUUID(),
      dealId: deal.id,
      senderRole: 'CLIENT',
      senderName: participant.displayName,
      messageType: 'TEXT',
      content: text.slice(0, 2000),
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

    // Tự động kích hoạt PactVault Bot (@bot) nếu khách hàng gắn thẻ @bot trong tin nhắn
    await this.botTaskTriageService.processMentionIfPresent(
      deal,
      'CLIENT',
      participant.displayName,
      text,
    );

    return created;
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
