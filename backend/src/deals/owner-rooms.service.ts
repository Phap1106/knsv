import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  UnauthorizedException,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';
import { Deal } from '../entities/deal.entity';
import { ScopeRequest } from '../entities/scope-request.entity';
import { DeliverableFile } from '../entities/deliverable-file.entity';
import { PaymentTransaction } from '../entities/payment-transaction.entity';
import { RoomParticipant } from '../entities/room-participant.entity';
import { DealDispute } from '../entities/deal-dispute.entity';
import { User } from '../entities/user.entity';
import { AuthService } from '../auth/auth.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { RoomChatService } from './room-chat.service';
import { decryptRoomPin, encryptRoomPin } from './room-security.util';
import {
  randomNumericString,
  resolveHybridQrBundle,
} from '../common/shared.util';
import { ChangeOrdersService } from './change-orders.service';
import { BotProgressBriefingService } from './bot-progress-briefing.service';
import {
  serializeRoomDeliverableFiles,
  serializeRoomTaskItem,
} from './room-payload.mapper';

@Injectable()
export class OwnerRoomsService {
  constructor(
    @InjectRepository(Deal)
    private readonly dealRepo: Repository<Deal>,
    @InjectRepository(ScopeRequest)
    private readonly scopeRepo: Repository<ScopeRequest>,
    @InjectRepository(DeliverableFile)
    private readonly fileRepo: Repository<DeliverableFile>,
    @InjectRepository(PaymentTransaction)
    private readonly txRepo: Repository<PaymentTransaction>,
    @InjectRepository(RoomParticipant)
    private readonly participantRepo: Repository<RoomParticipant>,
    @InjectRepository(DealDispute)
    private readonly disputeRepo: Repository<DealDispute>,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    private readonly authService: AuthService,
    private readonly roomChatService: RoomChatService,
    private readonly changeOrdersService: ChangeOrdersService,
    private readonly botBriefingService: BotProgressBriefingService,
    private readonly realtimeGateway: RealtimeGateway,
  ) {}

  private resolveTierParticipantCap(user: User | null): number {
    if (!user) return 5;
    const paid = this.authService.isPaidPlanActive(user);
    if (!paid) return 5;
    return user.planTier === 'STUDIO' ? 50 : 20;
  }

  async createDeal(userId: string, dto: any) {
    if (!dto?.title || dto.baseAmount === undefined) {
      throw new BadRequestException('Vui lòng nhập Tiêu đề công việc và Giá thỏa thuận');
    }

    const user = await this.userRepo.findOne({ where: { id: userId } });
    if (!user) throw new UnauthorizedException('Không tìm thấy tài khoản');

    if ((user.openDisputesCount || 0) >= 2) {
      throw new ForbiddenException(
        'Tài khoản đang có từ 2 khiếu nại khách hàng chưa giải quyết. Vui lòng khắc phục hoặc hoàn tiền các khiếu nại đang mở trước khi tạo phòng mới.',
      );
    }

    if (
      (user.slaLateConfirmCount || 0) >= 3 &&
      user.paymentQrMode === 'UPLOADED_QR' &&
      !user.sepayApiToken
    ) {
      throw new ForbiddenException(
        'Tài khoản đã vi phạm SLA xác nhận thanh toán quá 15 phút từ 3 lần trở lên ở chế độ QR thủ công. Vui lòng liên kết SePay API tự động để tiếp tục tạo phòng mới.',
      );
    }

    const activePaid = this.authService.isPaidPlanActive(user);
    if (!activePaid && user.roomsCreatedCount >= user.freeRoomsLimit) {
      throw new HttpException(
        {
          statusCode: HttpStatus.PAYMENT_REQUIRED,
          errorCode: 'ROOM_QUOTA_EXCEEDED',
          message: `Tài khoản miễn phí được tạo tối đa ${user.freeRoomsLimit} Phòng giao dịch (đã dùng ${user.roomsCreatedCount}/${user.freeRoomsLimit}). Vui lòng nâng cấp gói Pro hoặc Studio để mở phòng không giới hạn.`,
          quota: {
            planTier: 'FREE',
            roomsCreated: user.roomsCreatedCount,
            freeRoomsLimit: user.freeRoomsLimit,
          },
        },
        HttpStatus.PAYMENT_REQUIRED,
      );
    }

    const tierMaxCap = this.resolveTierParticipantCap(user);
    const requestedMax = Math.max(1, Math.round(Number(dto.maxParticipants ?? 2)));
    const maxParticipants = Math.min(tierMaxCap, requestedMax);

    let roomCode = randomNumericString(6);
    while (await this.dealRepo.findOne({ where: { roomCode } })) {
      roomCode = randomNumericString(6);
    }

    let publicSlug = 'pv-' + crypto.randomBytes(3).toString('hex');
    while (await this.dealRepo.findOne({ where: { publicSlug } })) {
      publicSlug = 'pv-' + crypto.randomBytes(3).toString('hex');
    }

    let paymentCode = `PV${randomNumericString(6)}`;
    while (await this.dealRepo.findOne({ where: { paymentCode } })) {
      paymentCode = `PV${randomNumericString(6)}`;
    }

    const plainPin =
      dto.customPin && /^\d{4,6}$/.test(String(dto.customPin))
        ? String(dto.customPin)
        : randomNumericString(4);

    const deal = this.dealRepo.create({
      id: crypto.randomUUID(),
      userId,
      roomCode,
      roomPinHash: await bcrypt.hash(plainPin, 8),
      roomPinCipher: encryptRoomPin(plainPin),
      inviteToken: 'inv_' + crypto.randomBytes(16).toString('hex'),
      maxParticipants,
      publicSlug,
      paymentCode,
      title: String(dto.title).trim(),
      clientName: String(dto.clientName || 'Khách hàng').trim(),
      clientContact: dto.clientContact ? String(dto.clientContact).trim() : null,
      rawBriefText: dto.rawBriefText || null,
      deliverables:
        Array.isArray(dto.deliverables) && dto.deliverables.length
          ? dto.deliverables.map((x: string) => String(x).trim()).filter(Boolean)
          : ['Hoàn thiện sản phẩm theo yêu cầu đã thống nhất'],
      outOfScope: Array.isArray(dto.outOfScope)
        ? dto.outOfScope.map((x: string) => String(x).trim()).filter(Boolean)
        : ['Không bao gồm các hạng mục phát sinh ngoài danh sách cam kết'],
      maxFreeRevisions: Math.max(0, Number(dto.maxFreeRevisions ?? 2)),
      usedRevisions: 0,
      extraRevisionFee: Math.max(0, Number(dto.extraRevisionFee ?? 100000)),
      baseAmount: Math.max(1000, Number(dto.baseAmount)),
      extraAmount: 0,
      depositAmount: Math.max(0, Number(dto.depositAmount ?? 0)),
      paidAmount: 0,
      deadlineDays: Math.max(1, Number(dto.deadlineDays ?? 3)),
      dealStatus: 'WAITING_CONFIRM',
      agreementHash: null,
    });

    await this.dealRepo.save(deal);

    user.roomsCreatedCount = (user.roomsCreatedCount || 0) + 1;
    await this.userRepo.save(user);

    await this.roomChatService.appendSystemEvent(
      deal.id,
      `Phòng giao dịch #${deal.roomCode} đã được khởi tạo (Giới hạn tối đa ${deal.maxParticipants} người tham gia).`,
    );

    return this.getOwnerDealDetail(userId, deal.id);
  }

  async updateDealBeforeConfirmation(userId: string, dealId: string, dto: any) {
    const deal = await this.dealRepo.findOne({ where: { id: dealId, userId } });
    if (!deal) throw new NotFoundException('Không tìm thấy Phòng giao dịch');

    if (deal.clientConfirmedAt || deal.agreementHash) {
      throw new ForbiddenException(
        'Thỏa thuận đã được Khách hàng xác nhận và niêm phong SHA-256. Không bên nào được phép tự ý sửa điều khoản gốc — vui lòng tạo Phụ lục trong khung chat để Khách hàng duyệt.',
      );
    }

    if (dto.title !== undefined) deal.title = String(dto.title).trim();
    if (dto.clientName !== undefined) deal.clientName = String(dto.clientName).trim();
    if (dto.baseAmount !== undefined) deal.baseAmount = Math.max(1000, Number(dto.baseAmount));
    if (dto.depositAmount !== undefined) deal.depositAmount = Math.max(0, Number(dto.depositAmount));
    if (dto.maxFreeRevisions !== undefined) {
      deal.maxFreeRevisions = Math.max(0, Number(dto.maxFreeRevisions));
    }
    if (dto.extraRevisionFee !== undefined) {
      deal.extraRevisionFee = Math.max(0, Number(dto.extraRevisionFee));
    }
    if (Array.isArray(dto.deliverables)) {
      deal.deliverables = dto.deliverables.map((x: string) => String(x).trim()).filter(Boolean);
    }
    if (Array.isArray(dto.outOfScope)) {
      deal.outOfScope = dto.outOfScope.map((x: string) => String(x).trim()).filter(Boolean);
    }

    await this.dealRepo.save(deal);
    return this.getOwnerDealDetail(userId, deal.id);
  }

  async updateRoomCapacity(userId: string, dealId: string, maxParticipants: number) {
    const deal = await this.dealRepo.findOne({ where: { id: dealId, userId } });
    if (!deal) throw new NotFoundException('Không tìm thấy Phòng giao dịch');
    const user = await this.userRepo.findOne({ where: { id: userId } });
    const cap = this.resolveTierParticipantCap(user);

    deal.maxParticipants = Math.min(cap, Math.max(1, Math.round(Number(maxParticipants || 1))));
    await this.dealRepo.save(deal);
    return this.getOwnerDealDetail(userId, deal.id);
  }

  async toggleBlockParticipant(
    userId: string,
    dealId: string,
    participantId: string,
    blocked: boolean,
  ) {
    const deal = await this.dealRepo.findOne({ where: { id: dealId, userId } });
    if (!deal) throw new NotFoundException('Không tìm thấy Phòng giao dịch');
    const part = await this.participantRepo.findOne({
      where: { id: participantId, dealId: deal.id },
    });
    if (!part) throw new NotFoundException('Không tìm thấy người tham gia này');

    part.isBlocked = Boolean(blocked);
    await this.participantRepo.save(part);

    this.realtimeGateway.emitRoomEvent(
      deal.roomCode,
      deal.publicSlug,
      'PARTICIPANT_UPDATED',
      { participantId: part.id, isBlocked: part.isBlocked },
    );

    return this.getOwnerDealDetail(userId, deal.id);
  }

  async rotateRoomCredentials(userId: string, dealId: string, customPin?: string) {
    const deal = await this.dealRepo.findOne({ where: { id: dealId, userId } });
    if (!deal) throw new NotFoundException('Không tìm thấy Phòng giao dịch');

    const newPin =
      customPin && /^\d{4,6}$/.test(customPin) ? customPin : randomNumericString(4);
    deal.roomPinHash = await bcrypt.hash(newPin, 8);
    deal.roomPinCipher = encryptRoomPin(newPin);
    deal.inviteToken = 'inv_' + crypto.randomBytes(16).toString('hex');
    await this.dealRepo.save(deal);

    await this.roomChatService.appendSystemEvent(
      deal.id,
      'Chủ phòng đã làm mới Mã PIN bảo mật và thu hồi đường dẫn mời cũ.',
    );

    return this.getOwnerDealDetail(userId, deal.id);
  }

  async listOwnerDeals(userId: string) {
    const deals = await this.dealRepo.find({
      where: { userId },
      order: { createdAt: 'DESC' },
    });

    const enriched = await Promise.all(
      deals.map(async (d) => {
        const [roomParticipants, roomTasks, filesCount, openDisputesCount, lastMsg] =
          await Promise.all([
            this.participantRepo.find({
              where: { dealId: d.id, isBlocked: false },
            }),
            this.scopeRepo.find({
              where: { dealId: d.id },
              order: { createdAt: 'DESC' },
            }),
            this.fileRepo.count({ where: { dealId: d.id } }),
            this.disputeRepo.count({
              where: { dealId: d.id, status: 'OPEN' },
            }),
            this.roomChatService.getLatestMessagePreview(d.id),
          ]);
        const activeParticipants = roomParticipants.length;
        const clientVisitsCount = roomParticipants.reduce(
          (sum, p) => sum + Math.max(1, Number(p.visitCount || 1)),
          0,
        );
        const waitingTasksCount = roomTasks.filter(
          (t) =>
            t.addonStatus === 'WAITING_FREELANCER' ||
            t.addonStatus === 'NEGOTIATING' ||
            t.addonStatus === 'CLIENT_REQUESTED',
        ).length;
        const pendingQuotesCount = roomTasks.filter(
          (t) => t.addonStatus === 'PENDING',
        ).length;
        const activeTasksSummary = roomTasks
          .filter((t) => t.addonStatus !== 'NONE' && t.addonStatus !== 'DECLINED')
          .slice(0, 5)
          .map((t) => ({
            id: t.id,
            title: t.addedDeliverable || t.requestedItemSummary,
            status: t.addonStatus,
            fee: t.suggestedFee || 0,
            creationMode: t.creationMode || 'MANUAL',
            createdAt: t.createdAt,
          }));
        const totalAmount = d.baseAmount + d.extraAmount;
        return {
          id: d.id,
          roomCode: d.roomCode,
          roomPin: decryptRoomPin(d.roomPinCipher),
          inviteToken: d.inviteToken,
          maxParticipants: d.maxParticipants,
          activeParticipants,
          clientVisitsCount,
          filesCount,
          openDisputesCount,
          waitingTasksCount,
          pendingQuotesCount,
          activeTasksSummary,
          agreementVersion: d.agreementVersion || 1,
          publicSlug: d.publicSlug,
          paymentCode: d.paymentCode,
          title: d.title,
          clientName: d.clientName,
          deadlineDays: d.deadlineDays,
          dealStatus: d.dealStatus,
          usedRevisions: d.usedRevisions,
          maxFreeRevisions: d.maxFreeRevisions,
          baseAmount: d.baseAmount,
          extraAmount: d.extraAmount,
          paidAmount: d.paidAmount,
          totalAmount,
          remainingAmount: Math.max(0, totalAmount - d.paidAmount),
          clientConfirmedAt: d.clientConfirmedAt,
          previewAcceptedAt: d.previewAcceptedAt,
          clientTransferNotifiedAt: d.clientTransferNotifiedAt,
          lastMessageText: lastMsg.lastMessageText,
          lastMessageSenderName: lastMsg.lastMessageSenderName,
          lastMessageAt: lastMsg.lastMessageAt,
          createdAt: d.createdAt,
        };
      }),
    );

    return {
      stats: {
        totalDeals: deals.length,
        totalCollected: deals.reduce((acc, d) => acc + (d.paidAmount || 0), 0),
        totalScopeRescued: deals.reduce((acc, d) => acc + (d.extraAmount || 0), 0),
        lockedCount: deals.filter((d) => d.dealStatus === 'DELIVERED_LOCKED').length,
      },
      deals: enriched,
    };
  }

  async getOwnerDealDetail(userId: string, dealId: string) {
    const deal = await this.dealRepo.findOne({ where: { id: dealId, userId } });
    if (!deal) {
      throw new NotFoundException('Không tìm thấy Phòng này hoặc bạn không phải Chủ phòng');
    }
    const user = await this.userRepo.findOne({ where: { id: userId } });
    const [scopeRequests, files, transactions, participants, messages, disputes] =
      await Promise.all([
        this.scopeRepo.find({ where: { dealId: deal.id }, order: { createdAt: 'DESC' } }),
        this.fileRepo.find({ where: { dealId: deal.id }, order: { createdAt: 'DESC' } }),
        this.txRepo.find({ where: { dealId: deal.id }, order: { processedAt: 'DESC' } }),
        this.participantRepo.find({ where: { dealId: deal.id }, order: { joinedAt: 'ASC' } }),
        this.roomChatService.getFormattedRoomMessages(deal.id),
        this.disputeRepo.find({ where: { dealId: deal.id }, order: { createdAt: 'DESC' } }),
      ]);

    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
    const totalAmount = deal.baseAmount + deal.extraAmount;
    const remainingAmount = Math.max(0, totalAmount - deal.paidAmount);
    const qrBundle = resolveHybridQrBundle(user, remainingAmount, deal.paymentCode);
    const ownerBriefing = this.botBriefingService.buildOwnerQuickBriefing({
      deal,
      participants,
      files,
      tasks: scopeRequests,
      disputes,
    });

    return {
      id: deal.id,
      ownerBriefing,
      roomCode: deal.roomCode,
      roomPin: decryptRoomPin(deal.roomPinCipher),
      inviteToken: deal.inviteToken,
      maxParticipants: deal.maxParticipants,
      activeParticipantCount: participants.filter((p) => !p.isBlocked).length,
      participants,
      directInviteUrl: `${frontendUrl}/room/${deal.roomCode}?invite=${deal.inviteToken}`,
      roomLobbyUrl: `${frontendUrl}/room?code=${deal.roomCode}`,
      publicSlug: deal.publicSlug,
      paymentCode: deal.paymentCode,
      title: deal.title,
      clientName: deal.clientName,
      brandName: user?.brandName || user?.fullName || 'Studio',
      ownerTrust: {
        completedDealsCount: user?.completedDealsCount || 0,
        openDisputesCount: user?.openDisputesCount || 0,
        ratingAvg: Number(user?.ratingAvg || 0),
        ratingCount: user?.ratingCount || 0,
        slaLateConfirmCount: user?.slaLateConfirmCount || 0,
      },
      clientContact: deal.clientContact,
      deliverables: deal.deliverables,
      outOfScope: deal.outOfScope,
      maxFreeRevisions: deal.maxFreeRevisions,
      usedRevisions: deal.usedRevisions,
      extraRevisionFee: deal.extraRevisionFee,
      baseAmount: deal.baseAmount,
      extraAmount: deal.extraAmount,
      depositAmount: deal.depositAmount,
      paidAmount: deal.paidAmount,
      totalAmount,
      remainingAmount,
      deadlineDays: deal.deadlineDays,
      dealStatus: deal.dealStatus,
      agreementVersion: deal.agreementVersion || 1,
      agreementHash: deal.agreementHash,
      isFrozenByAgreement: Boolean(deal.clientConfirmedAt),
      clientConfirmedAt: deal.clientConfirmedAt,
      previewAcceptedAt: deal.previewAcceptedAt,
      clientTransferNotifiedAt: deal.clientTransferNotifiedAt,
      ...qrBundle,
      scopeRequests,
      taskQueue: scopeRequests
        .filter((s) => s.addonStatus !== 'NONE')
        .map(serializeRoomTaskItem),
      disputes,
      messages,
      files: serializeRoomDeliverableFiles(files),
      transactions,
    };
  }

  async declineTaskByOwner(userId: string, dealId: string, taskId: string) {
    const deal = await this.dealRepo.findOne({ where: { id: dealId, userId } });
    if (!deal) throw new NotFoundException('Không tìm thấy Phòng giao dịch');
    const user = await this.userRepo.findOne({ where: { id: userId } });
    return this.changeOrdersService.declineTask(
      deal,
      user?.brandName || user?.fullName || 'Chủ phòng',
      taskId,
    );
  }
}
