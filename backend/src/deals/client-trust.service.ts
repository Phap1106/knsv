import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as crypto from 'crypto';
import { Deal } from '../entities/deal.entity';
import { DealDispute } from '../entities/deal-dispute.entity';
import { DeliverableFile } from '../entities/deliverable-file.entity';
import { PaymentTransaction } from '../entities/payment-transaction.entity';
import { RoomMessage } from '../entities/room-message.entity';
import { RoomParticipant } from '../entities/room-participant.entity';
import { User } from '../entities/user.entity';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { SmartNotificationService } from '../notifications/smart-notification.service';

@Injectable()
export class ClientTrustService {
  constructor(
    @InjectRepository(Deal)
    private readonly dealRepo: Repository<Deal>,
    @InjectRepository(DealDispute)
    private readonly disputeRepo: Repository<DealDispute>,
    @InjectRepository(DeliverableFile)
    private readonly fileRepo: Repository<DeliverableFile>,
    @InjectRepository(PaymentTransaction)
    private readonly txRepo: Repository<PaymentTransaction>,
    @InjectRepository(RoomMessage)
    private readonly msgRepo: Repository<RoomMessage>,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    private readonly realtimeGateway: RealtimeGateway,
    private readonly smartNotificationService: SmartNotificationService,
  ) {}

  /**
   * LỚP 2: Khách hàng xem bản Preview + Thông số ruột tệp và bấm "Xác nhận đạt yêu cầu"
   * -> Mở khóa cổng mã QR thanh toán tất toán!
   */
  async acceptDeliverablePreview(deal: Deal, participant: RoomParticipant) {
    const fileCount = await this.fileRepo.count({ where: { dealId: deal.id } });
    if (fileCount === 0) {
      throw new BadRequestException('Chưa có tệp bàn giao nào trong phòng để nghiệm thu');
    }

    deal.previewAcceptedAt = new Date();
    const totalDue = deal.baseAmount + deal.extraAmount;
    deal.dealStatus =
      deal.paidAmount >= totalDue ? 'COMPLETED_UNLOCKED' : 'DELIVERED_LOCKED';
    await this.dealRepo.save(deal);

    await this.msgRepo.save(
      this.msgRepo.create({
        id: crypto.randomUUID(),
        dealId: deal.id,
        senderRole: 'SYSTEM',
        senderName: 'PactVault',
        messageType: 'SYSTEM_EVENT',
        content: `${participant.displayName} đã nghiệm thu bản xem trước ĐẠT YÊU CẦU. Cổng thanh toán mở khóa tệp gốc đã sẵn sàng.`,
      }),
    );

    this.realtimeGateway.emitRoomEvent(
      deal.roomCode,
      deal.publicSlug,
      'PREVIEW_ACCEPTED',
      { previewAcceptedAt: deal.previewAcceptedAt, dealStatus: deal.dealStatus },
    );

    await this.smartNotificationService.notifyCounterpart({
      dealId: deal.id,
      roomCode: deal.roomCode,
      ownerUserId: deal.userId,
      targetRole: 'OWNER',
      category: 'PREVIEW_ACCEPTED',
      priority: 'CRITICAL',
      senderName: participant.displayName,
      title: `🤖 @bot [Phòng #${deal.roomCode}] Khách đã nghiệm thu sản phẩm đạt yêu cầu!`,
      body: `${participant.displayName} đã xác nhận bản xem trước đạt yêu cầu và mở cổng mã QR thanh toán.`,
      deepLinkPath: `/dashboard/deals/${deal.id}`,
    });
  }

  /**
   * LỚP 2: Khách hàng báo sản phẩm chưa đạt / yêu cầu sửa lại:
   * - WRONG_DELIVERABLE (Freelancer giao sai cam kết gốc / tệp lỗi): KHÔNG bị trừ lượt sửa miễn phí!
   * - CLIENT_REFINEMENT (Khách muốn chỉnh sửa chi tiết trong phạm vi): Trừ 1 lượt sửa miễn phí.
   */
  async requestDeliverableRevision(
    deal: Deal,
    participant: RoomParticipant,
    dto: {
      issueType: 'WRONG_DELIVERABLE' | 'CLIENT_REFINEMENT';
      reasonText: string;
    },
  ) {
    const reason = (dto?.reasonText || '').trim();
    if (reason.length < 5) {
      throw new BadRequestException('Vui lòng mô tả rõ điểm chưa đạt hoặc nội dung cần chỉnh sửa');
    }

    const isDefect = dto.issueType === 'WRONG_DELIVERABLE';
    if (!isDefect && deal.usedRevisions >= deal.maxFreeRevisions) {
      throw new BadRequestException(
        `Phòng đã dùng hết ${deal.usedRevisions}/${deal.maxFreeRevisions} lượt chỉnh sửa miễn phí. Nếu sản phẩm sai cam kết gốc, hãy chọn mục "Sản phẩm sai cam kết / lỗi kỹ thuật" (không trừ lượt); nếu muốn sửa thêm ý mới, hãy gửi Yêu cầu thêm phụ lục.`,
      );
    }

    if (!isDefect) {
      deal.usedRevisions += 1;
    }

    deal.previewAcceptedAt = null;
    deal.dealStatus = 'REVISION_REQUESTED';
    await this.dealRepo.save(deal);

    const record = this.disputeRepo.create({
      id: crypto.randomUUID(),
      dealId: deal.id,
      reporterName: participant.displayName,
      issueType: isDefect ? 'WRONG_DELIVERABLE' : 'CLIENT_REFINEMENT',
      reasonText: reason.slice(0, 2000),
      status: 'OPEN',
    });
    await this.disputeRepo.save(record);

    const badgeText = isDefect
      ? 'Báo giao sai cam kết gốc (Không trừ lượt sửa miễn phí)'
      : `Yêu cầu chỉnh sửa (${deal.usedRevisions}/${deal.maxFreeRevisions} lượt miễn phí)`;

    await this.msgRepo.save(
      this.msgRepo.create({
        id: crypto.randomUUID(),
        dealId: deal.id,
        senderRole: 'CLIENT',
        senderName: participant.displayName,
        messageType: 'TEXT',
        content: `[${badgeText}] ${reason}`,
      }),
    );

    this.realtimeGateway.emitRoomEvent(
      deal.roomCode,
      deal.publicSlug,
      'REVISION_REQUESTED',
      { dealStatus: deal.dealStatus, usedRevisions: deal.usedRevisions },
    );

    await this.smartNotificationService.notifyCounterpart({
      dealId: deal.id,
      roomCode: deal.roomCode,
      ownerUserId: deal.userId,
      targetRole: 'OWNER',
      category: 'REVISION_REQUESTED',
      priority: 'CRITICAL',
      senderName: participant.displayName,
      title: `🤖 @bot [Phòng #${deal.roomCode}] Yêu cầu chỉnh sửa sản phẩm`,
      body: `[${badgeText}] ${reason.slice(0, 140)}`,
      deepLinkPath: `/dashboard/deals/${deal.id}`,
    });

    return record;
  }

  /**
   * LỚP 4: Khách mở Khiếu Nại Chính Thức (Freelancer giao sai/lừa dối)
   * -> Đóng băng phòng sang DISPUTED, tăng openDisputesCount của Freelancer & xuất Hồ sơ bằng chứng SHA-256!
   */
  async openFormalDispute(
    deal: Deal,
    participant: RoomParticipant,
    reasonText: string,
  ) {
    const reason = (reasonText || '').trim();
    if (reason.length < 8) {
      throw new BadRequestException('Vui lòng ghi rõ nội dung sai phạm để lập biên bản bằng chứng');
    }

    const existingOpen = await this.disputeRepo.findOne({
      where: { dealId: deal.id, issueType: 'POST_PAYMENT_DISPUTE', status: 'OPEN' },
    });

    if (!existingOpen) {
      await this.disputeRepo.save(
        this.disputeRepo.create({
          id: crypto.randomUUID(),
          dealId: deal.id,
          reporterName: participant.displayName,
          issueType: 'POST_PAYMENT_DISPUTE',
          reasonText: reason.slice(0, 2500),
          status: 'OPEN',
        }),
      );

      deal.dealStatus = 'DISPUTED';
      await this.dealRepo.save(deal);

      const owner = await this.userRepo.findOne({ where: { id: deal.userId } });
      if (owner) {
        owner.openDisputesCount = (owner.openDisputesCount || 0) + 1;
        await this.userRepo.save(owner);
      }

      await this.msgRepo.save(
        this.msgRepo.create({
          id: crypto.randomUUID(),
          dealId: deal.id,
          senderRole: 'SYSTEM',
          senderName: 'PactVault',
          messageType: 'SYSTEM_EVENT',
          content: `CẢNH BÁO BẢO VỆ KHÁCH HÀNG: ${participant.displayName} đã mở khiếu nại sai phạm ("${reason.slice(0, 120)}"). Toàn bộ bằng chứng thỏa thuận, mã băm tệp và biên lai giao dịch đã được đóng băng.`,
        }),
      );

      this.realtimeGateway.emitRoomEvent(
        deal.roomCode,
        deal.publicSlug,
        'DEAL_DISPUTED',
        { dealStatus: 'DISPUTED' },
      );
    }

    return this.buildDisputeEvidenceDossier(deal);
  }

  async resolveDisputeByOwner(
    userId: string,
    dealId: string,
    disputeId: string,
    dto: { resolution: 'RESOLVED_FIXED' | 'RESOLVED_REFUNDED'; note?: string },
  ) {
    const deal = await this.dealRepo.findOne({ where: { id: dealId, userId } });
    if (!deal) throw new NotFoundException('Không tìm thấy Phòng giao dịch');

    const dispute = await this.disputeRepo.findOne({
      where: { id: disputeId, dealId: deal.id },
    });
    if (!dispute) throw new NotFoundException('Không tìm thấy hồ sơ khiếu nại');

    if (dispute.status === 'OPEN') {
      const wasFormal = dispute.issueType === 'POST_PAYMENT_DISPUTE';
      dispute.status =
        dto.resolution === 'RESOLVED_REFUNDED'
          ? 'RESOLVED_REFUNDED'
          : 'RESOLVED_FIXED';
      dispute.resolutionNote = (dto.note || 'Đã khắc phục cho khách hàng').slice(0, 1000);
      dispute.resolvedAt = new Date();
      await this.disputeRepo.save(dispute);

      if (wasFormal) {
        const owner = await this.userRepo.findOne({ where: { id: userId } });
        if (owner && owner.openDisputesCount > 0) {
          owner.openDisputesCount -= 1;
          await this.userRepo.save(owner);
        }
      }

      const totalDue = deal.baseAmount + deal.extraAmount;
      deal.dealStatus =
        deal.paidAmount >= totalDue ? 'COMPLETED_UNLOCKED' : 'DELIVERED_LOCKED';
      await this.dealRepo.save(deal);

      await this.msgRepo.save(
        this.msgRepo.create({
          id: crypto.randomUUID(),
          dealId: deal.id,
          senderRole: 'SYSTEM',
          senderName: 'PactVault',
          messageType: 'SYSTEM_EVENT',
          content: `Chủ phòng đã cập nhật xử lý khiếu nại (${
            dispute.status === 'RESOLVED_REFUNDED' ? 'Hoàn tiền' : 'Đã giao bản khắc phục'
          }): ${dispute.resolutionNote}`,
        }),
      );
    }

    return dispute;
  }

  async buildDisputeEvidenceDossier(deal: Deal) {
    const [owner, files, txs, disputes, messages] = await Promise.all([
      this.userRepo.findOne({ where: { id: deal.userId } }),
      this.fileRepo.find({ where: { dealId: deal.id }, order: { createdAt: 'ASC' } }),
      this.txRepo.find({ where: { dealId: deal.id }, order: { processedAt: 'ASC' } }),
      this.disputeRepo.find({ where: { dealId: deal.id }, order: { createdAt: 'DESC' } }),
      this.msgRepo.find({ where: { dealId: deal.id }, order: { createdAt: 'ASC' } }),
    ]);

    const coreEvidence = {
      platform: 'PactVault Bilateral Evidence Dossier v4.0',
      exportedAt: new Date().toISOString(),
      roomCode: deal.roomCode,
      dealId: deal.id,
      dealStatus: deal.dealStatus,
      agreementVersion: deal.agreementVersion,
      agreementSha256Seal: deal.agreementHash,
      clientConfirmedAt: deal.clientConfirmedAt,
      committedDeliverables: deal.deliverables,
      outOfScope: deal.outOfScope,
      financials: {
        baseAmount: deal.baseAmount,
        extraAmount: deal.extraAmount,
        totalAmount: deal.baseAmount + deal.extraAmount,
        paidAmount: deal.paidAmount,
      },
      freelancerRecipientIdentity: {
        fullName: owner?.fullName,
        brandName: owner?.brandName,
        email: owner?.email,
        bankShortName: owner?.bankShortName,
        bankAccountNo: owner?.bankAccountNo,
        bankAccountName: owner?.bankAccountName,
      },
      deliveredFilesAudit: files.map((f) => ({
        fileName: f.fileName,
        fileSizeBytes: f.fileSizeBytes,
        sha256Hash: f.sha256Hash,
        technicalMeta: f.technicalMeta,
        uploadedAt: f.createdAt,
      })),
      paymentReceipts: txs.map((t) => ({
        gateway: t.gateway,
        gatewayTxId: t.gatewayTxId,
        amount: t.amount,
        transferContent: t.transferContent,
        processedAt: t.processedAt,
      })),
      disputeRecords: disputes,
      messageCount: messages.length,
    };

    const dossierHash = crypto
      .createHash('sha256')
      .update(JSON.stringify(coreEvidence))
      .digest('hex');

    return {
      dossierSha256Signature: dossierHash,
      ...coreEvidence,
    };
  }
}
