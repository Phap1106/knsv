import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';
import { Deal } from '../entities/deal.entity';
import { ScopeRequest } from '../entities/scope-request.entity';
import { DeliverableFile } from '../entities/deliverable-file.entity';
import { RoomParticipant } from '../entities/room-participant.entity';
import { DealDispute } from '../entities/deal-dispute.entity';
import { User } from '../entities/user.entity';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { RoomChatService } from './room-chat.service';
import { ChangeOrdersService } from './change-orders.service';
import { ClientTrustService } from './client-trust.service';
import { BotProgressBriefingService } from './bot-progress-briefing.service';
import {
  checkPinRateLimit,
  clearPinFailures,
  computeCanonicalAgreementHash,
  issueRoomGuestToken,
  recordPinFailure,
  verifyRoomGuestTokenForDeal,
} from './room-security.util';
import {
  BRAND_NAME,
  resolveHybridQrBundle,
  safeConstantTimeEqual,
} from '../common/shared.util';
import {
  serializeApprovedAddons,
  serializeRoomDeliverableFiles,
  serializeRoomTaskItem,
} from './room-payload.mapper';

@Injectable()
export class GuestPortalService {
  constructor(
    @InjectRepository(Deal)
    private readonly dealRepo: Repository<Deal>,
    @InjectRepository(ScopeRequest)
    private readonly scopeRepo: Repository<ScopeRequest>,
    @InjectRepository(DeliverableFile)
    private readonly fileRepo: Repository<DeliverableFile>,
    @InjectRepository(RoomParticipant)
    private readonly participantRepo: Repository<RoomParticipant>,
    @InjectRepository(DealDispute)
    private readonly disputeRepo: Repository<DealDispute>,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    private readonly jwtService: JwtService,
    private readonly roomChatService: RoomChatService,
    private readonly changeOrdersService: ChangeOrdersService,
    private readonly clientTrustService: ClientTrustService,
    private readonly botBriefingService: BotProgressBriefingService,
    private readonly realtimeGateway: RealtimeGateway,
  ) {}

  async getPublicRoomLobbyMeta(roomCode: string) {
    const cleanCode = String(roomCode || '').replace(/[^0-9]/g, '');
    const deal = await this.dealRepo.findOne({ where: { roomCode: cleanCode } });
    if (!deal) {
      throw new NotFoundException('Không tồn tại Mã Phòng này trên hệ thống.');
    }
    const user = await this.userRepo.findOne({ where: { id: deal.userId } });
    const activeCount = await this.participantRepo.count({
      where: { dealId: deal.id, isBlocked: false },
    });

    return {
      roomCode: deal.roomCode,
      brandName: user?.brandName || user?.fullName || BRAND_NAME,
      clientNameHint: deal.clientName,
      maxParticipants: deal.maxParticipants,
      activeParticipants: activeCount,
      ownerTrust: {
        completedDealsCount: user?.completedDealsCount || 0,
        openDisputesCount: user?.openDisputesCount || 0,
        ratingAvg: Number(user?.ratingAvg || 0),
        ratingCount: user?.ratingCount || 0,
        slaLateConfirmCount: user?.slaLateConfirmCount || 0,
      },
      requiresPin: true,
    };
  }

  async joinRoomWithPinOrInvite(
    dto: {
      roomCode?: string;
      slug?: string;
      pin?: string;
      inviteToken?: string;
      participantKey?: string;
      displayName?: string;
    },
    ip: string,
    userAgent: string,
  ) {
    let deal: Deal | null = null;
    if (dto?.roomCode) {
      const cleanCode = String(dto.roomCode).replace(/[^0-9]/g, '');
      deal = await this.dealRepo.findOne({ where: { roomCode: cleanCode } });
    } else if (dto?.slug) {
      deal = await this.dealRepo.findOne({ where: { publicSlug: dto.slug } });
    }
    if (!deal) {
      throw new NotFoundException('Mã Phòng không tồn tại hoặc đã đóng');
    }

    checkPinRateLimit(ip, deal.roomCode);

    let authorized = safeConstantTimeEqual(dto.inviteToken, deal.inviteToken);
    if (!authorized && dto.pin) {
      authorized = await bcrypt.compare(String(dto.pin).trim(), deal.roomPinHash);
    }

    if (!authorized) {
      recordPinFailure(ip, deal.roomCode);
      throw new UnauthorizedException('Mã PIN Phòng hoặc Link Mời không chính xác.');
    }

    clearPinFailures(ip, deal.roomCode);

    const cleanPKey =
      dto.participantKey && dto.participantKey.trim().length >= 12
        ? dto.participantKey.trim().slice(0, 64)
        : 'pk_' + crypto.randomBytes(16).toString('hex');

    let participant = await this.participantRepo.findOne({
      where: { dealId: deal.id, participantKey: cleanPKey },
    });

    const chosenName =
      (dto.displayName || '').trim().slice(0, 80) || deal.clientName || 'Khách hàng';

    if (participant) {
      if (participant.isBlocked) {
        throw new ForbiddenException(
          'Quyền tham gia phòng của thiết bị này đã bị Chủ phòng khóa để chống spam.',
        );
      }
      participant.previousSeenAt = participant.lastSeenAt || new Date();
      participant.visitCount = Math.max(1, Number(participant.visitCount || 1)) + 1;
      participant.lastSeenAt = new Date();
      if (dto.displayName?.trim()) participant.displayName = chosenName;
      participant = await this.participantRepo.save(participant);
    } else {
      const activeCount = await this.participantRepo.count({
        where: { dealId: deal.id, isBlocked: false },
      });

      if (activeCount >= deal.maxParticipants) {
        throw new ForbiddenException(
          `Phòng #${deal.roomCode} giới hạn tối đa ${deal.maxParticipants} người tham gia để bảo mật & chống spam (hiện đã đủ ${activeCount}/${deal.maxParticipants} người).`,
        );
      }

      participant = this.participantRepo.create({
        id: crypto.randomUUID(),
        dealId: deal.id,
        participantKey: cleanPKey,
        displayName: chosenName,
        ipAddress: (ip || '127.0.0.1').slice(0, 60),
        userAgent: (userAgent || 'Browser').slice(0, 250),
        isBlocked: false,
        visitCount: 1,
        previousSeenAt: null,
        lastSeenAt: new Date(),
      });
      await this.participantRepo.save(participant);

      await this.roomChatService.appendSystemEvent(
        deal.id,
        `${participant.displayName} đã tham gia phòng (${activeCount + 1}/${deal.maxParticipants} chỗ).`,
      );

      this.realtimeGateway.emitRoomEvent(
        deal.roomCode,
        deal.publicSlug,
        'PARTICIPANT_JOINED',
        {
          displayName: participant.displayName,
          activeParticipants: activeCount + 1,
          maxParticipants: deal.maxParticipants,
        },
      );
    }

    const roomAccessToken = issueRoomGuestToken(
      this.jwtService,
      deal,
      participant.participantKey,
      participant.displayName,
    );

    return {
      roomAccessToken,
      participantKey: participant.participantKey,
      displayName: participant.displayName,
      roomCode: deal.roomCode,
      room: await this.buildAuthenticatedGuestRoomPayload(deal, participant),
    };
  }

  private async verifyActiveParticipantGuest(roomCode: string, roomToken?: string) {
    const cleanCode = String(roomCode || '').replace(/[^0-9]/g, '');
    const deal = await this.dealRepo.findOne({ where: { roomCode: cleanCode } });
    if (!deal) throw new NotFoundException('Không tìm thấy Phòng giao dịch');

    const guest = await verifyRoomGuestTokenForDeal(this.jwtService, roomToken, deal);
    const participant = await this.participantRepo.findOne({
      where: { dealId: deal.id, participantKey: guest.participantKey },
    });
    if (!participant || participant.isBlocked) {
      throw new ForbiddenException('Quyền tham gia phòng của bạn đã bị thu hồi hoặc tạm khóa.');
    }
    return { deal, participant };
  }

  async getAuthenticatedRoomByCode(
    roomCode: string,
    roomToken?: string,
    explicitCheckin = false,
  ) {
    const { deal, participant } = await this.verifyActiveParticipantGuest(
      roomCode,
      roomToken,
    );
    const updatedParticipant = explicitCheckin
      ? await this.botBriefingService.recordParticipantVisitIfReturning(
          participant,
          true,
        )
      : participant;
    return this.buildAuthenticatedGuestRoomPayload(deal, updatedParticipant);
  }

  async postGuestMessage(roomCode: string, roomToken: string | undefined, content: string, opts?: { replyToMessageId?: string | null; autoBotEnabled?: boolean }) {
    const { deal, participant } = await this.verifyActiveParticipantGuest(roomCode, roomToken);
    return this.roomChatService.postParticipantMessage(deal, participant, content, null, opts);
  }

  async confirmRoomAgreement(
    roomCode: string,
    roomToken: string | undefined,
    ip: string,
    userAgent: string,
  ) {
    const { deal, participant } = await this.verifyActiveParticipantGuest(roomCode, roomToken);

    if (!deal.clientConfirmedAt) {
      deal.clientConfirmedAt = new Date();
      deal.clientConfirmIp = (ip || '0.0.0.0').slice(0, 60);
      deal.clientConfirmUa = (userAgent || 'Browser').slice(0, 250);
      deal.agreementHash = computeCanonicalAgreementHash(deal);
      if (deal.dealStatus === 'WAITING_CONFIRM' || deal.dealStatus === 'DRAFT') {
        deal.dealStatus = 'IN_PROGRESS';
      }
      await this.dealRepo.save(deal);

      await this.roomChatService.appendSystemEvent(
        deal.id,
        `${participant.displayName} đã ký xác nhận điện tử. Thỏa thuận được niêm phong bất biến SHA-256 (${deal.agreementHash.slice(0, 12)}...).`,
      );
      await this.roomChatService.notifyDealMilestone({
        deal,
        targetRole: 'OWNER',
        category: 'CONTRACT_APPROVED',
        senderName: participant.displayName,
        body: `${participant.displayName} đã ký xác nhận hợp đồng dự án.`,
        deepLinkPath: `/dashboard/deals/${deal.id}`,
      });
    }

    this.realtimeGateway.emitRoomEvent(deal.roomCode, deal.publicSlug, 'DEAL_CONFIRMED', {
      dealStatus: deal.dealStatus,
      clientConfirmedAt: deal.clientConfirmedAt,
      agreementHash: deal.agreementHash,
    });

    return this.buildAuthenticatedGuestRoomPayload(deal, participant);
  }

  async notifyClientTransferred(roomCode: string, roomToken?: string) {
    const { deal, participant } = await this.verifyActiveParticipantGuest(roomCode, roomToken);

    deal.clientTransferNotifiedAt = new Date();
    await this.dealRepo.save(deal);

    await this.roomChatService.appendSystemEvent(
      deal.id,
      `${participant.displayName} đã báo hoàn tất chuyển khoản VietQR (${deal.paymentCode}).`,
    );

    this.realtimeGateway.emitRoomEvent(
      deal.roomCode,
      deal.publicSlug,
      'CLIENT_NOTIFIED_TRANSFER',
      { clientTransferNotifiedAt: deal.clientTransferNotifiedAt },
    );
    await this.roomChatService.notifyDealMilestone({
      deal,
      targetRole: 'OWNER',
      category: 'PAYMENT_NOTIFIED',
      senderName: participant.displayName,
      body: `${participant.displayName} vừa báo đã chuyển khoản (${deal.paymentCode}).`,
      deepLinkPath: `/dashboard/deals/${deal.id}`,
    });

    return { notified: true, clientTransferNotifiedAt: deal.clientTransferNotifiedAt };
  }

  async postClientStructuredChangeRequest(
    roomCode: string,
    roomToken: string | undefined,
    dto: { requestedTask: string; suggestedBudget?: number; note?: string },
  ) {
    const { deal, participant } = await this.verifyActiveParticipantGuest(roomCode, roomToken);
    return this.changeOrdersService.submitClientStructuredRequest(deal, participant, dto);
  }

  async negotiateRoomTask(
    roomCode: string,
    roomToken: string | undefined,
    taskId: string,
    note?: string,
  ) {
    const { deal, participant } = await this.verifyActiveParticipantGuest(roomCode, roomToken);
    return this.changeOrdersService.requestTaskNegotiationByClient(deal, participant, taskId, note);
  }

  async declineRoomTask(roomCode: string, roomToken: string | undefined, taskId: string) {
    const { deal, participant } = await this.verifyActiveParticipantGuest(roomCode, roomToken);
    return this.changeOrdersService.declineTask(deal, participant.displayName, taskId);
  }

  async acceptRoomDeliverablePreview(roomCode: string, roomToken?: string) {
    const { deal, participant } = await this.verifyActiveParticipantGuest(roomCode, roomToken);
    await this.clientTrustService.acceptDeliverablePreview(deal, participant);
    return this.buildAuthenticatedGuestRoomPayload(deal, participant);
  }

  async requestRoomRevision(
    roomCode: string,
    roomToken: string | undefined,
    dto: { issueType: 'WRONG_DELIVERABLE' | 'CLIENT_REFINEMENT'; reasonText: string },
  ) {
    const { deal, participant } = await this.verifyActiveParticipantGuest(roomCode, roomToken);
    await this.clientTrustService.requestDeliverableRevision(deal, participant, dto);
    return this.buildAuthenticatedGuestRoomPayload(deal, participant);
  }

  async openRoomDispute(roomCode: string, roomToken: string | undefined, reasonText: string) {
    const { deal, participant } = await this.verifyActiveParticipantGuest(roomCode, roomToken);
    return this.clientTrustService.openFormalDispute(deal, participant, reasonText);
  }

  async getRoomDisputeDossier(roomCode: string, roomToken?: string) {
    const { deal } = await this.verifyActiveParticipantGuest(roomCode, roomToken);
    return this.clientTrustService.buildDisputeEvidenceDossier(deal);
  }

  async resolveSlugToRoomMeta(slug: string) {
    const deal = await this.dealRepo.findOne({ where: { publicSlug: slug } });
    if (!deal) throw new NotFoundException('Không tìm thấy Phòng giao dịch');
    return { roomCode: deal.roomCode, requiresPin: true };
  }

  async getPublicAddon(addonToken: string) {
    const sr = await this.scopeRepo.findOne({ where: { addonToken } });
    if (!sr) throw new NotFoundException('Không tìm thấy phụ lục');
    const deal = await this.dealRepo.findOne({ where: { id: sr.dealId } });
    const user = deal ? await this.userRepo.findOne({ where: { id: deal.userId } }) : null;

    return {
      addonToken: sr.addonToken,
      addonStatus: sr.addonStatus,
      requestedItemSummary: sr.requestedItemSummary,
      clientMessage: sr.clientMessage,
      aiVerdict: sr.aiVerdict,
      aiReason: sr.aiReason,
      suggestedFee: sr.suggestedFee,
      approvedAt: sr.approvedAt,
      deal: deal
        ? {
            roomCode: deal.roomCode,
            slug: deal.publicSlug,
            title: deal.title,
            clientName: deal.clientName,
            baseAmount: deal.baseAmount,
            currentExtraAmount: deal.extraAmount,
            brandName: user?.brandName || user?.fullName || 'Studio',
          }
        : null,
    };
  }

  async approvePublicAddon(addonToken: string) {
    await this.changeOrdersService.approveChangeOrderByToken(addonToken);
    return this.getPublicAddon(addonToken);
  }

  private async buildAuthenticatedGuestRoomPayload(
    deal: Deal,
    participant?: RoomParticipant | null,
  ) {
    const user = await this.userRepo.findOne({ where: { id: deal.userId } });
    const [files, allTasks, activeParticipants, messages, disputes] =
      await Promise.all([
        this.fileRepo.find({ where: { dealId: deal.id }, order: { createdAt: 'DESC' } }),
        this.scopeRepo.find({ where: { dealId: deal.id }, order: { createdAt: 'DESC' } }),
        this.participantRepo.count({ where: { dealId: deal.id, isBlocked: false } }),
        this.roomChatService.getFormattedRoomMessages(deal.id),
        this.disputeRepo.find({ where: { dealId: deal.id }, order: { createdAt: 'DESC' } }),
      ]);

    const brandName = user?.brandName || user?.fullName || 'Studio';
    const totalAmount = deal.baseAmount + deal.extraAmount;
    const remainingAmount = Math.max(0, totalAmount - deal.paidAmount);
    const isUnlocked = deal.paidAmount >= totalAmount;
    const qrBundle = resolveHybridQrBundle(user, remainingAmount, deal.paymentCode);

    const committedCount = (deal.deliverables || []).length;
    const deliverableCompletenessHint =
      files.length > 0 && files.length < committedCount
        ? `Hiện có ${files.length} tệp được tải lên cho ${committedCount} mục cam kết — vui lòng kiểm tra kỹ danh sách trước khi nghiệm thu.`
        : null;

    const botWelcomeBriefing = this.botBriefingService.buildClientWelcomeBriefing({
      deal,
      brandName,
      participant,
      files,
      tasks: allTasks,
      disputes,
    });

    return {
      roomCode: deal.roomCode,
      slug: deal.publicSlug,
      paymentCode: deal.paymentCode,
      maxParticipants: deal.maxParticipants,
      activeParticipants,
      title: deal.title,
      clientName: deal.clientName,
      freelancerName: user?.fullName || 'Chủ phòng',
      brandName,
      ownerTrust: {
        completedDealsCount: user?.completedDealsCount || 0,
        openDisputesCount: user?.openDisputesCount || 0,
        ratingAvg: Number(user?.ratingAvg || 0),
        ratingCount: user?.ratingCount || 0,
        slaLateConfirmCount: user?.slaLateConfirmCount || 0,
      },
      deliverables: deal.deliverables || [],
      outOfScope: deal.outOfScope || [],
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
      isUnlocked,
      clientConfirmedAt: deal.clientConfirmedAt,
      previewAcceptedAt: deal.previewAcceptedAt,
      clientTransferNotifiedAt: deal.clientTransferNotifiedAt,
      agreementHash: deal.agreementHash,
      agreementIntegrityVerified: true,
      deliverableCompletenessHint,
      botWelcomeBriefing,
      ...qrBundle,
      approvedAddons: serializeApprovedAddons(allTasks),
      taskQueue: allTasks
        .filter((t) => t.addonStatus !== 'NONE')
        .map(serializeRoomTaskItem),
      disputes,
      messages,
      files: serializeRoomDeliverableFiles(files, true, isUnlocked),
    };
  }
}
