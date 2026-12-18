import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as crypto from 'crypto';
import { Deal } from '../entities/deal.entity';
import { ScopeRequest } from '../entities/scope-request.entity';
import { RoomMessage } from '../entities/room-message.entity';
import { RoomParticipant } from '../entities/room-participant.entity';
import { User } from '../entities/user.entity';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { computeCanonicalAgreementHash } from './room-security.util';
import { SmartNotificationService } from '../notifications/smart-notification.service';

@Injectable()
export class ChangeOrdersService {
  constructor(
    @InjectRepository(Deal)
    private readonly dealRepo: Repository<Deal>,
    @InjectRepository(ScopeRequest)
    private readonly scopeRepo: Repository<ScopeRequest>,
    @InjectRepository(RoomMessage)
    private readonly messageRepo: Repository<RoomMessage>,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    private readonly realtimeGateway: RealtimeGateway,
    private readonly smartNotificationService: SmartNotificationService,
  ) {}

  /**
   * Freelancer chuyển trạng thái Task chờ sang "Đang trao đổi" (NEGOTIATING)
   */
  async setTaskNegotiatingByOwner(
    userId: string,
    dealId: string,
    taskId: string,
    note?: string,
  ) {
    const deal = await this.dealRepo.findOne({ where: { id: dealId, userId } });
    if (!deal) throw new NotFoundException('Không tìm thấy Phòng giao dịch');
    const sr = await this.scopeRepo.findOne({ where: { id: taskId, dealId: deal.id } });
    if (!sr) throw new NotFoundException('Không tìm thấy Task trong danh sách chờ');
    if (sr.addonStatus === 'APPROVED') {
      throw new BadRequestException('Task này đã được duyệt gộp vào hợp đồng');
    }

    sr.addonStatus = 'NEGOTIATING';
    if (note?.trim()) {
      sr.aiReason = note.trim();
    }
    await this.scopeRepo.save(sr);

    const botText = note?.trim()
      ? `Chủ phòng đã chuyển Task "${sr.addedDeliverable || sr.requestedItemSummary}" sang trạng thái Đang trao đổi: ${note.trim()}`
      : `Chủ phòng đã chuyển Task "${sr.addedDeliverable || sr.requestedItemSummary}" sang trạng thái Đang trao đổi để thống nhất chi tiết trước khi chốt báo giá.`;

    await this.emitBotNotice(deal, botText, sr.id);
    return { task: sr };
  }

  /**
   * Freelancer nhập số tiền cho Task khách yêu cầu thêm (từ Danh sách Task chờ / Đang trao đổi) và gửi báo giá để khách bấm Đồng ý
   */
  async quotePendingTaskByOwner(
    userId: string,
    dealId: string,
    taskId: string,
    dto: {
      addedDeliverable?: string;
      suggestedFee: number;
      addedDeadlineDays?: number;
      addedFreeRevisions?: number;
      note?: string;
    },
  ) {
    const deal = await this.dealRepo.findOne({ where: { id: dealId, userId } });
    if (!deal) throw new NotFoundException('Không tìm thấy Phòng giao dịch');
    const user = await this.userRepo.findOne({ where: { id: userId } });
    const sr = await this.scopeRepo.findOne({ where: { id: taskId, dealId: deal.id } });
    if (!sr) throw new NotFoundException('Không tìm thấy Task cần báo giá');
    if (sr.addonStatus === 'APPROVED') {
      throw new BadRequestException('Task này đã được khách hàng đồng ý trước đó');
    }

    const cleanTitle = (dto.addedDeliverable || sr.addedDeliverable || sr.requestedItemSummary || '').trim();
    if (cleanTitle.length < 3) {
      throw new BadRequestException('Tên hạng mục công việc không được để trống');
    }

    const fee = Math.max(0, Math.round(Number(dto.suggestedFee ?? 0)));
    const extraDays = Math.max(0, Math.round(Number(dto.addedDeadlineDays ?? 0)));
    const extraRevs = Math.max(0, Math.round(Number(dto.addedFreeRevisions ?? 0)));
    const nextVersion = (deal.agreementVersion || 1) + 1;

    sr.requestedItemSummary = cleanTitle.slice(0, 240);
    sr.addedDeliverable = cleanTitle.slice(0, 290);
    sr.suggestedFee = fee;
    sr.addedDeadlineDays = extraDays;
    sr.addedFreeRevisions = extraRevs;
    if (!sr.addonToken) {
      sr.addonToken = 'pl-' + crypto.randomBytes(5).toString('hex');
    }
    if (dto.note?.trim()) {
      sr.aiReason = dto.note.trim();
    }
    sr.addonStatus = 'PENDING';
    await this.scopeRepo.save(sr);

    const summaryParts = [
      fee > 0 ? `+${fee.toLocaleString('vi-VN')}đ` : 'Hỗ trợ miễn phí (0đ)',
      extraDays > 0 ? `+${extraDays} ngày` : '',
      extraRevs > 0 ? `+${extraRevs} lượt sửa` : '',
    ].filter(Boolean);

    const chatText =
      dto.note?.trim() ||
      `Đã cập nhật báo giá cho Task "${cleanTitle}" (${summaryParts.join(', ')}). Nếu bạn đồng ý, hệ thống sẽ tự động cập nhật vào Hợp đồng v${nextVersion}.0.`;

    const msg = this.messageRepo.create({
      id: crypto.randomUUID(),
      dealId: deal.id,
      senderRole: 'OWNER',
      senderName: user?.brandName || user?.fullName || 'Chủ phòng',
      messageType: 'ADDON_PROPOSAL',
      content: chatText.slice(0, 2000),
      addonScopeRequestId: sr.id,
    });
    await this.messageRepo.save(msg);

    this.realtimeGateway.emitRoomEvent(
      deal.roomCode,
      deal.publicSlug,
      'TASK_QUEUE_UPDATED',
      { taskId: sr.id, status: sr.addonStatus },
    );
    this.realtimeGateway.emitRoomEvent(
      deal.roomCode,
      deal.publicSlug,
      'NEW_ROOM_MESSAGE',
      { changeOrderId: sr.id },
    );
    await this.smartNotificationService.notifyCounterpart({
      dealId: deal.id,
      roomCode: deal.roomCode,
      ownerUserId: deal.userId,
      targetRole: 'CLIENT',
      category: 'QUOTE_SENT',
      priority: 'CRITICAL',
      senderName: user?.brandName || user?.fullName || 'Chủ phòng',
      title: `🤖 @bot [Phòng #${deal.roomCode}] Báo giá Hợp đồng v${nextVersion}.0`,
      body: chatText.slice(0, 180),
      deepLinkPath: `/room/${deal.roomCode}`,
    });

    return { task: sr };
  }

  /**
   * Khách hàng đề nghị "Trao đổi lại mức phí" trên một báo giá Task (chuyển về trạng thái NEGOTIATING)
   */
  async requestTaskNegotiationByClient(
    deal: Deal,
    participant: RoomParticipant,
    taskId: string,
    note?: string,
  ) {
    const sr = await this.scopeRepo.findOne({ where: { id: taskId, dealId: deal.id } });
    if (!sr) throw new NotFoundException('Không tìm thấy Task này');
    if (sr.addonStatus === 'APPROVED') {
      throw new BadRequestException('Task đã được duyệt vào hợp đồng');
    }

    sr.addonStatus = 'NEGOTIATING';
    await this.scopeRepo.save(sr);

    const detail = note?.trim() ? `: "${note.trim()}"` : '';
    await this.emitBotNotice(
      deal,
      `${participant.displayName} muốn trao đổi lại chi phí/chi tiết của Task "${sr.addedDeliverable || sr.requestedItemSummary}"${detail}. Trạng thái Task đã chuyển về Đang trao đổi.`,
      sr.id,
    );

    return { task: sr };
  }

  /**
   * Hủy / Từ chối một Task đang chờ hoặc đang báo giá
   */
  async declineTask(deal: Deal, actorName: string, taskId: string) {
    const sr = await this.scopeRepo.findOne({ where: { id: taskId, dealId: deal.id } });
    if (!sr) throw new NotFoundException('Không tìm thấy Task này');
    if (sr.addonStatus === 'APPROVED') {
      throw new BadRequestException('Không thể hủy Task đã được duyệt gộp vào hợp đồng');
    }

    sr.addonStatus = 'DECLINED';
    await this.scopeRepo.save(sr);

    await this.emitBotNotice(
      deal,
      `${actorName} đã hủy yêu cầu Task "${sr.addedDeliverable || sr.requestedItemSummary}".`,
      null,
    );
    return { task: sr };
  }

  /**
   * Chủ phòng lập Task / Phụ lục Thủ Công 100% (Tốn 0 lượt AI)
   */
  async createManualChangeOrder(
    userId: string,
    dealId: string,
    dto: {
      addedDeliverable: string;
      suggestedFee?: number;
      addedDeadlineDays?: number;
      addedFreeRevisions?: number;
      initialStatus?: 'NEGOTIATING' | 'PENDING';
      note?: string;
    },
  ) {
    const deal = await this.dealRepo.findOne({ where: { id: dealId, userId } });
    if (!deal) throw new NotFoundException('Không tìm thấy Phòng giao dịch');
    const user = await this.userRepo.findOne({ where: { id: userId } });

    const taskTitle = (dto?.addedDeliverable || '').trim();
    if (taskTitle.length < 3) {
      throw new BadRequestException('Vui lòng nhập tên hạng mục công việc bổ sung');
    }

    const fee = Math.max(0, Math.round(Number(dto.suggestedFee ?? 0)));
    const extraDays = Math.max(0, Math.round(Number(dto.addedDeadlineDays ?? 0)));
    const extraRevs = Math.max(0, Math.round(Number(dto.addedFreeRevisions ?? 0)));
    const status = dto.initialStatus === 'NEGOTIATING' ? 'NEGOTIATING' : 'PENDING';
    const addonToken = 'pl-' + crypto.randomBytes(5).toString('hex');

    const summaryParts = [
      fee > 0 ? `+${fee.toLocaleString('vi-VN')}đ` : 'Miễn phí (0đ)',
      extraDays > 0 ? `+${extraDays} ngày` : '',
      extraRevs > 0 ? `+${extraRevs} lượt sửa` : '',
    ].filter(Boolean);

    const reasonNote =
      (dto.note || '').trim() ||
      `Thỏa thuận bổ sung hạng mục mới (${summaryParts.join(' • ')}).`;

    const sr = this.scopeRepo.create({
      id: crypto.randomUUID(),
      dealId: deal.id,
      createdByRole: 'OWNER',
      creationMode: 'MANUAL',
      clientMessage: reasonNote,
      aiVerdict: 'MANUAL_CHANGE_ORDER',
      aiReason: reasonNote,
      requestedItemSummary: taskTitle.slice(0, 240),
      addedDeliverable: taskTitle.slice(0, 290),
      suggestedFee: fee,
      addedDeadlineDays: extraDays,
      addedFreeRevisions: extraRevs,
      politeReplySoft: reasonNote,
      politeReplyPro: reasonNote,
      addonToken,
      addonStatus: status,
    });
    await this.scopeRepo.save(sr);

    if (status === 'NEGOTIATING') {
      await this.emitBotNotice(
        deal,
        `Chủ phòng đã thêm Task "${taskTitle}" vào danh sách Đang trao đổi.`,
        sr.id,
      );
    } else {
      const nextVersion = (deal.agreementVersion || 1) + 1;
      const chatText =
        (dto.note || '').trim() ||
        `Mình gửi báo giá bổ sung Task "${taskTitle}" (${summaryParts.join(', ')}). Mời bạn bấm đồng ý để cập nhật vào Hợp đồng v${nextVersion}.0 nhé.`;

      const msg = this.messageRepo.create({
        id: crypto.randomUUID(),
        dealId: deal.id,
        senderRole: 'OWNER',
        senderName: user?.brandName || user?.fullName || 'Chủ phòng',
        messageType: 'ADDON_PROPOSAL',
        content: chatText.slice(0, 2000),
        addonScopeRequestId: sr.id,
      });
      await this.messageRepo.save(msg);

      this.realtimeGateway.emitRoomEvent(
        deal.roomCode,
        deal.publicSlug,
        'NEW_ROOM_MESSAGE',
        { changeOrderId: sr.id },
      );
      await this.smartNotificationService.notifyCounterpart({
        dealId: deal.id,
        roomCode: deal.roomCode,
        ownerUserId: deal.userId,
        targetRole: 'CLIENT',
        category: 'QUOTE_SENT',
        priority: 'CRITICAL',
        senderName: user?.brandName || user?.fullName || 'Chủ phòng',
        title: `Báo giá phụ lục mới`,
        body: chatText.slice(0, 160),
        deepLinkPath: `/room/${deal.roomCode}`,
      });
    }

    return { scopeRequest: sr };
  }

  /**
   * Khách hàng gửi Yêu cầu thêm việc có cấu trúc -> đưa thẳng vào Danh sách Task chờ của Freelancer
   */
  async submitClientStructuredRequest(
    deal: Deal,
    participant: RoomParticipant,
    dto: { requestedTask: string; suggestedBudget?: number; note?: string },
  ) {
    const task = (dto?.requestedTask || '').trim();
    if (task.length < 3) {
      throw new BadRequestException('Vui lòng mô tả hạng mục hoặc yêu cầu mới');
    }
    const budget = Math.max(0, Math.round(Number(dto.suggestedBudget ?? 0)));
    const reason = [
      budget > 0 ? `Ngân sách khách đề xuất: +${budget.toLocaleString('vi-VN')}đ` : '',
      dto.note?.trim() || '',
    ]
      .filter(Boolean)
      .join(' • ') || 'Khách hàng gửi yêu cầu bổ sung Task mới — chờ chủ phòng báo giá.';

    const sr = this.scopeRepo.create({
      id: crypto.randomUUID(),
      dealId: deal.id,
      createdByRole: 'CLIENT',
      creationMode: 'MANUAL',
      clientMessage: task,
      aiVerdict: 'CLIENT_TASK_REQUEST',
      aiReason: reason,
      requestedItemSummary: task.slice(0, 240),
      addedDeliverable: task.slice(0, 290),
      suggestedFee: budget,
      addedDeadlineDays: 0,
      addedFreeRevisions: 0,
      politeReplySoft: reason,
      politeReplyPro: reason,
      addonToken: 'pl-' + crypto.randomBytes(5).toString('hex'),
      addonStatus: 'WAITING_FREELANCER',
    });
    await this.scopeRepo.save(sr);

    await this.emitBotNotice(
      deal,
      `Đã ghi nhận yêu cầu của ${participant.displayName} vào Danh sách Task chờ: "${task}". Chủ phòng sẽ trao đổi và nhập số tiền báo giá để cập nhật Hợp đồng.`,
      sr.id,
    );

    return sr;
  }

  /**
   * Khi Khách hàng bấm Đồng ý báo giá Task:
   * 1. Cập nhật trạng thái Task -> APPROVED + ghi nhận phiên bản hợp đồng mới (v2, v3...)
   * 2. Bổ sung "[Hợp đồng v2] <Task>" vào danh sách hạng mục hợp đồng (deal.deliverables)
   * 3. Cộng tiền (extraAmount), cộng ngày (deadlineDays), cộng lượt sửa (maxFreeRevisions)
   * 4. Tái niêm phong chuỗi chữ ký số SHA-256 cho Bản Hợp đồng v2, v3...
   */
  async approveChangeOrderByToken(addonToken: string) {
    const sr = await this.scopeRepo.findOne({ where: { addonToken } });
    if (!sr) throw new NotFoundException('Không tìm thấy phụ lục / Task báo giá');
    const deal = await this.dealRepo.findOne({ where: { id: sr.dealId } });
    if (!deal) throw new NotFoundException('Không tìm thấy Phòng gốc');

    if (sr.addonStatus === 'APPROVED') {
      return { addon: sr, deal };
    }
    if (sr.addonStatus === 'WAITING_FREELANCER' || sr.addonStatus === 'NEGOTIATING') {
      throw new BadRequestException(
        'Task này đang chờ Chủ phòng chốt số tiền báo giá trước khi xác nhận',
      );
    }

    const nextVersion = (deal.agreementVersion || 1) + 1;
    sr.addonStatus = 'APPROVED';
    sr.approvedContractVersion = nextVersion;
    sr.approvedAt = new Date();
    await this.scopeRepo.save(sr);

    const taskLabel = (sr.addedDeliverable || sr.requestedItemSummary || '').trim();
    if (taskLabel) {
      const currentList = Array.isArray(deal.deliverables) ? [...deal.deliverables] : [];
      const formattedEntry = `[Hợp đồng v${nextVersion}] ${taskLabel}`;
      if (!currentList.includes(formattedEntry)) {
        currentList.push(formattedEntry);
        deal.deliverables = currentList;
      }
    }

    deal.extraAmount = (deal.extraAmount || 0) + (sr.suggestedFee || 0);
    deal.deadlineDays = (deal.deadlineDays || 3) + (sr.addedDeadlineDays || 0);
    deal.maxFreeRevisions =
      (deal.maxFreeRevisions || 0) + (sr.addedFreeRevisions || 0);
    deal.agreementVersion = nextVersion;

    if (deal.clientConfirmedAt) {
      const prevSeed = deal.agreementHash || '';
      const baseCanonical = computeCanonicalAgreementHash(deal);
      deal.agreementHash = crypto
        .createHash('sha256')
        .update(`${prevSeed}:${deal.agreementVersion}:${baseCanonical}`)
        .digest('hex');
    }

    const totalDue = deal.baseAmount + deal.extraAmount;
    if (deal.dealStatus === 'COMPLETED_UNLOCKED' && deal.paidAmount < totalDue) {
      deal.dealStatus = 'DELIVERED_LOCKED';
    }
    await this.dealRepo.save(deal);

    const detailTags = [
      sr.suggestedFee > 0 ? `+${sr.suggestedFee.toLocaleString('vi-VN')}đ` : '0đ',
      sr.addedDeadlineDays > 0 ? `+${sr.addedDeadlineDays} ngày` : '',
      sr.addedFreeRevisions > 0 ? `+${sr.addedFreeRevisions} lượt sửa` : '',
    ]
      .filter(Boolean)
      .join(', ');

    await this.emitBotNotice(
      deal,
      `Khách hàng đã đồng ý Task bổ sung "${taskLabel}" (${detailTags}). Hệ thống đã cập nhật trạng thái Đã duyệt và phát hành Bản Hợp đồng v${deal.agreementVersion}.0 kèm chữ ký số SHA-256 mới.`,
      sr.id,
    );

    this.realtimeGateway.emitRoomEvent(
      deal.roomCode,
      deal.publicSlug,
      'ADDON_APPROVED',
      {
        agreementVersion: deal.agreementVersion,
        extraAmount: deal.extraAmount,
        totalAmount: totalDue,
        remainingAmount: Math.max(0, totalDue - deal.paidAmount),
        dealStatus: deal.dealStatus,
      },
    );
    await this.smartNotificationService.notifyCounterpart({
      dealId: deal.id,
      roomCode: deal.roomCode,
      ownerUserId: deal.userId,
      targetRole: 'OWNER',
      category: 'CONTRACT_APPROVED',
      priority: 'CRITICAL',
      senderName: deal.clientName,
      title: `🤖 @bot [Phòng #${deal.roomCode}] Khách đã duyệt Hợp đồng v${deal.agreementVersion}.0`,
      body: `Task "${taskLabel}" (${detailTags}) đã được duyệt và tái niêm phong SHA-256.`,
      deepLinkPath: `/dashboard/deals/${deal.id}`,
    });

    return { addon: sr, deal };
  }

  private async emitBotNotice(deal: Deal, content: string, addonScopeRequestId: string | null) {
    const botMsg = this.messageRepo.create({
      id: crypto.randomUUID(),
      dealId: deal.id,
      senderRole: 'BOT',
      senderName: 'PactVault Bot',
      messageType: addonScopeRequestId ? 'BOT_TASK_CAPTURED' : 'TEXT',
      content: content.slice(0, 2000),
      addonScopeRequestId,
    });
    await this.messageRepo.save(botMsg);

    this.realtimeGateway.emitRoomEvent(
      deal.roomCode,
      deal.publicSlug,
      'TASK_QUEUE_UPDATED',
      { addonScopeRequestId },
    );
    this.realtimeGateway.emitRoomEvent(
      deal.roomCode,
      deal.publicSlug,
      'NEW_ROOM_MESSAGE',
      { botMessageId: botMsg.id },
    );
  }
}
