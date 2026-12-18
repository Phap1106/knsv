import {
  Injectable,
  Logger,
  NotFoundException,
  ForbiddenException,
  OnModuleInit,
  OnModuleDestroy,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Not, Repository } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import sharp from 'sharp';
import { Deal } from '../entities/deal.entity';
import { User } from '../entities/user.entity';
import { RoomParticipant } from '../entities/room-participant.entity';
import { RoomMessage } from '../entities/room-message.entity';
import { PaymentClaim } from '../entities/payment-claim.entity';
import { PaymentTransaction } from '../entities/payment-transaction.entity';
import { PaymentsService } from './payments.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { SmartNotificationService } from '../notifications/smart-notification.service';
import { verifyRoomGuestTokenForDeal } from '../deals/room-security.util';
import { inspectTransferReceiptForensics } from './receipt-forensics.util';
import {
  isVietnamBankNightMaintenanceWindow,
  pollSepayTransactionsForClaim,
} from './sepay-api-poller.util';

@Injectable()
export class PaymentReconciliationService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PaymentReconciliationService.name);
  private readonly receiptDir: string;
  private sweepTimer: NodeJS.Timeout | null = null;

  constructor(
    @InjectRepository(PaymentClaim)
    private readonly claimRepo: Repository<PaymentClaim>,
    @InjectRepository(Deal)
    private readonly dealRepo: Repository<Deal>,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    @InjectRepository(RoomParticipant)
    private readonly participantRepo: Repository<RoomParticipant>,
    @InjectRepository(RoomMessage)
    private readonly msgRepo: Repository<RoomMessage>,
    @InjectRepository(PaymentTransaction)
    private readonly txRepo: Repository<PaymentTransaction>,
    private readonly jwtService: JwtService,
    private readonly paymentsService: PaymentsService,
    private readonly realtimeGateway: RealtimeGateway,
    private readonly smartNotificationService: SmartNotificationService,
  ) {
    this.receiptDir = path.join(process.cwd(), 'storage', 'payment-receipts');
    fs.mkdirSync(this.receiptDir, { recursive: true });
  }

  onModuleInit() {
    const intervalMs = Number(process.env.PAYMENT_RECONCILE_SWEEP_MS || 25000);
    this.sweepTimer = setInterval(() => {
      this.sweepPendingClaims().catch((err) =>
        this.logger.warn(`Payment SLA sweep error: ${err?.message || err}`),
      );
    }, intervalMs);
    if (this.sweepTimer.unref) this.sweepTimer.unref();
  }

  onModuleDestroy() {
    if (this.sweepTimer) {
      clearInterval(this.sweepTimer);
      this.sweepTimer = null;
    }
  }

  private getSlaDurationMs(): number {
    const mins = Number(process.env.PAYMENT_SLA_MINUTES || 15);
    return Math.max(0.02, mins) * 60 * 1000;
  }

  async submitClientPaymentClaim(
    roomCode: string,
    roomToken: string | undefined,
    dto: {
      claimedAmount?: number;
      bankRefCode?: string;
      senderBankName?: string;
      transferNoteRaw?: string;
      recipientAccountInReceipt?: string;
    } = {},
    receiptFile?: Express.Multer.File,
  ) {
    const cleanCode = String(roomCode || '').replace(/[^0-9]/g, '');
    const deal = await this.dealRepo.findOne({ where: { roomCode: cleanCode } });
    if (!deal) throw new NotFoundException('Không tìm thấy Phòng giao dịch');

    const guest = await verifyRoomGuestTokenForDeal(this.jwtService, roomToken, deal);
    const participant = await this.participantRepo.findOne({
      where: { dealId: deal.id, participantKey: guest.participantKey },
    });
    if (!participant || participant.isBlocked) {
      throw new ForbiddenException('Quyền tham gia phòng đã bị khóa');
    }

    const totalDue = deal.baseAmount + deal.extraAmount;
    const remainingDue = Math.max(0, totalDue - (deal.paidAmount || 0));
    if (remainingDue <= 0) {
      return { alreadyUnlocked: true, reconciliationStatus: 'MATCHED_AUTO_UNLOCKED' };
    }

    const owner = await this.userRepo.findOne({ where: { id: deal.userId } });
    const claimedAmount =
      dto.claimedAmount && Number(dto.claimedAmount) > 0
        ? Math.floor(Number(dto.claimedAmount))
        : remainingDue;

    let isDuplicateHashInOtherDeal = false;
    let savedReceiptName: string | null = null;

    if (receiptFile?.buffer) {
      const hash = crypto.createHash('sha256').update(receiptFile.buffer).digest('hex');
      const dup = await this.claimRepo.findOne({
        where: { receiptSha256: hash, dealId: Not(deal.id) },
      });
      isDuplicateHashInOtherDeal = Boolean(dup);

      savedReceiptName = `receipt-${crypto.randomUUID()}.webp`;
      try {
        await sharp(receiptFile.buffer)
          .rotate()
          .resize({ width: 1080, withoutEnlargement: true })
          .webp({ quality: 80 })
          .toFile(path.join(this.receiptDir, savedReceiptName));
      } catch {
        savedReceiptName = null;
      }
    }

    const forensic = await inspectTransferReceiptForensics({
      receiptBuffer: receiptFile?.buffer || null,
      isDuplicateHashInOtherDeal,
      claimedAmount,
      expectedRemainingAmount: remainingDue,
      expectedPaymentCode: deal.paymentCode,
      expectedBankAccountNo: owner?.bankAccountNo || null,
      bankRefCode: dto.bankRefCode || null,
      transferNoteRaw: dto.transferNoteRaw || null,
      recipientAccountInReceipt: dto.recipientAccountInReceipt || null,
    });

    const isSuspectedFake = forensic.verdict === 'SUSPECTED_FAKE_RECEIPT';
    const now = Date.now();
    const slaDeadline = new Date(now + this.getSlaDurationMs());

    let claim = await this.claimRepo.findOne({
      where: {
        dealId: deal.id,
        reconciliationStatus: In(['POLLING', 'INTERBANK_DELAY_GRACE']),
      },
      order: { createdAt: 'DESC' },
    });

    if (claim) {
      claim.claimedAmount = claimedAmount;
      claim.bankRefCode = dto.bankRefCode?.trim() || claim.bankRefCode;
      claim.senderBankName = dto.senderBankName?.trim() || claim.senderBankName;
      claim.transferNoteRaw = dto.transferNoteRaw?.trim() || claim.transferNoteRaw;
      claim.receiptFileName = savedReceiptName || claim.receiptFileName;
      claim.receiptSha256 = forensic.receiptSha256 || claim.receiptSha256;
      claim.forensicVerdict = forensic.verdict;
      claim.forensicSummary = forensic.summary;
      if (isSuspectedFake) {
        claim.reconciliationStatus = 'REJECTED_FAKE_OR_INVALID';
        claim.resolvedAt = new Date();
      }
    } else {
      claim = this.claimRepo.create({
        id: crypto.randomUUID(),
        dealId: deal.id,
        participantKey: participant.participantKey,
        reporterName: participant.displayName,
        claimedAmount,
        bankRefCode: dto.bankRefCode?.trim() || null,
        senderBankName: dto.senderBankName?.trim() || null,
        transferNoteRaw: dto.transferNoteRaw?.trim() || null,
        receiptFileName: savedReceiptName,
        receiptSha256: forensic.receiptSha256,
        forensicVerdict: forensic.verdict,
        forensicSummary: forensic.summary,
        reconciliationStatus: isSuspectedFake ? 'REJECTED_FAKE_OR_INVALID' : 'POLLING',
        pollAttempts: 0,
        nextPollAt: new Date(now + 10_000),
        slaDeadlineAt: slaDeadline,
        slaPenaltyApplied: false,
        resolvedAt: isSuspectedFake ? new Date() : null,
      });
    }
    await this.claimRepo.save(claim);

    if (!isSuspectedFake) {
      deal.clientTransferNotifiedAt = new Date();
      await this.dealRepo.save(deal);
    }

    await this.appendBotRoomNotice(deal, forensic.botCustomerNotice);

    await this.smartNotificationService.notifyCounterpart({
      dealId: deal.id,
      roomCode: deal.roomCode,
      ownerUserId: deal.userId,
      targetRole: 'OWNER',
      category: 'PAYMENT_NOTIFIED',
      priority: 'CRITICAL',
      senderName: participant.displayName,
      title: isSuspectedFake
        ? `⚠️ @bot [Phòng #${deal.roomCode}] Cảnh báo chứng từ chuyển khoản bất thường`
        : `🔔 @bot [Phòng #${deal.roomCode}] Khách báo đã chuyển ${claimedAmount.toLocaleString('vi-VN')}đ (SLA < 15 phút)`,
      body: forensic.summary,
      deepLinkPath: `/dashboard/deals/${deal.id}`,
    });

    if (!isSuspectedFake) {
      await this.reconcileSingleClaim(claim.id);
      claim = (await this.claimRepo.findOne({ where: { id: claim.id } })) || claim;
    }

    return this.formatClaimResponse(claim);
  }

  async getLatestClaimStatusForRoom(roomCode: string, roomToken?: string, authHeader?: string) {
    const cleanCode = String(roomCode || '').replace(/[^0-9]/g, '');
    const deal = await this.dealRepo.findOne({ where: { roomCode: cleanCode } });
    if (!deal) throw new NotFoundException('Không tìm thấy Phòng giao dịch');

    let authorized = false;
    if (authHeader?.startsWith('Bearer ')) {
      try {
        const p: any = await this.jwtService.verifyAsync(
          authHeader.replace(/^Bearer\s+/i, '').trim(),
        );
        if (p?.sub === deal.userId) authorized = true;
      } catch {
        // fallback guest token
      }
    }
    if (!authorized) {
      await verifyRoomGuestTokenForDeal(this.jwtService, roomToken, deal);
    }

    const latest = await this.claimRepo.findOne({
      where: { dealId: deal.id },
      order: { createdAt: 'DESC' },
    });
    if (!latest) return { hasActiveClaim: false, claim: null };

    if (
      latest.reconciliationStatus === 'POLLING' ||
      latest.reconciliationStatus === 'INTERBANK_DELAY_GRACE'
    ) {
      await this.reconcileSingleClaim(latest.id);
      const refreshed = await this.claimRepo.findOne({ where: { id: latest.id } });
      return {
        hasActiveClaim: true,
        claim: refreshed ? this.formatClaimResponse(refreshed) : null,
      };
    }

    return { hasActiveClaim: true, claim: this.formatClaimResponse(latest) };
  }

  async sweepPendingClaims() {
    const activeClaims = await this.claimRepo.find({
      where: { reconciliationStatus: In(['POLLING', 'INTERBANK_DELAY_GRACE']) },
      take: 30,
    });
    for (const c of activeClaims) {
      await this.reconcileSingleClaim(c.id);
    }
  }

  async reconcileSingleClaim(claimId: string) {
    const claim = await this.claimRepo.findOne({ where: { id: claimId } });
    if (!claim) return null;
    if (
      claim.reconciliationStatus !== 'POLLING' &&
      claim.reconciliationStatus !== 'INTERBANK_DELAY_GRACE'
    ) {
      return claim;
    }

    const deal = await this.dealRepo.findOne({ where: { id: claim.dealId } });
    if (!deal) return claim;

    const totalDue = deal.baseAmount + deal.extraAmount;
    if ((deal.paidAmount || 0) >= totalDue || deal.dealStatus === 'COMPLETED_UNLOCKED') {
      claim.reconciliationStatus = 'VERIFIED_OWNER_UNLOCKED';
      claim.resolvedAt = new Date();
      await this.claimRepo.save(claim);
      return claim;
    }

    const owner = await this.userRepo.findOne({ where: { id: deal.userId } });
    const apiToken = owner?.sepayApiToken || process.env.SEPAY_API_TOKEN || '';

    claim.pollAttempts = (claim.pollAttempts || 0) + 1;
    let apiTemporarilyDelayed = false;

    if (apiToken) {
      const apiCheck = await pollSepayTransactionsForClaim({
        apiToken,
        deal,
        owner,
        claim,
        txRepo: this.txRepo,
      });

      if (apiCheck.apiErrorOrTimeout) {
        apiTemporarilyDelayed = true;
      } else if (apiCheck.matchedTx) {
        const tx = apiCheck.matchedTx;
        const payRes = await this.paymentsService.processVerifiedBankApiPollMatch({
          dealId: deal.id,
          paymentCode: deal.paymentCode,
          gatewayTxId: tx.gatewayTxId,
          amount: tx.amount,
          bankBrand: tx.bankBrand,
          transferContent: tx.content,
          rawPayload: tx.raw,
        });

        if (payRes.unlocked || payRes.matched) {
          claim.reconciliationStatus = 'MATCHED_AUTO_UNLOCKED';
          claim.matchedGatewayTxId = tx.gatewayTxId;
          claim.resolvedAt = new Date();
          await this.claimRepo.save(claim);

          await this.appendBotRoomNotice(
            deal,
            `✅ ĐỐI SOÁT TỰ ĐỘNG THÀNH CÔNG (@bot): Đã xác thực giao dịch mã "${tx.gatewayTxId}" (+${tx.amount.toLocaleString('vi-VN')}đ) qua API ngân hàng và tự động mở khóa tệp gốc cho khách hàng!`,
          );
          return claim;
        }
      }
    }

    const nowMs = Date.now();
    const deadlineMs = new Date(claim.slaDeadlineAt).getTime();

    if (nowMs >= deadlineMs) {
      const isNightMaint = isVietnamBankNightMaintenanceWindow();
      const hasPlausibleInterbankRef =
        Boolean(claim.bankRefCode && /^[A-Z0-9]{7,28}$/i.test(claim.bankRefCode)) &&
        claim.forensicVerdict === 'CLEAN_OR_NONE';

      if (
        (apiTemporarilyDelayed || isNightMaint || (Boolean(apiToken) && hasPlausibleInterbankRef)) &&
        claim.reconciliationStatus !== 'INTERBANK_DELAY_GRACE'
      ) {
        claim.reconciliationStatus = 'INTERBANK_DELAY_GRACE';
        claim.nextPollAt = new Date(nowMs + 120_000);
        await this.claimRepo.save(claim);

        await this.appendBotRoomNotice(
          deal,
          `⏳ CHẾ ĐỘ ĐỐI SOÁT BÙ LIÊN NGÂN HÀNG (@bot): Hệ thống ghi nhận mã tham chiếu ${claim.bankRefCode || deal.paymentCode} nhưng mạng liên ngân hàng đang phản hồi chậm. @bot vẫn quét tự động 2 phút/lần để mở khóa ngay khi tiền nổi — thời gian trễ đường truyền ngân hàng KHÔNG tính phạt SLA đối với Chủ phòng.`,
        );
        return claim;
      }

      if (
        !claim.slaPenaltyApplied &&
        claim.reconciliationStatus === 'POLLING' &&
        claim.forensicVerdict !== 'SUSPECTED_FAKE_RECEIPT' &&
        claim.forensicVerdict !== 'UNCONFIRMED_OTP_SCREEN' &&
        claim.forensicVerdict !== 'AMOUNT_OR_ACCOUNT_MISMATCH'
      ) {
        claim.reconciliationStatus = 'MANUAL_SLA_BREACHED';
        claim.slaPenaltyApplied = true;
        await this.claimRepo.save(claim);

        if (owner) {
          owner.slaLateConfirmCount = (owner.slaLateConfirmCount || 0) + 1;
          await this.userRepo.save(owner);
        }

        await this.appendBotRoomNotice(
          deal,
          `⚠️ CẢNH BÁO QUÁ HẠN SLA 15 PHÚT (@bot): Đã quá 15 phút kể từ khi khách báo chuyển khoản nhưng Chủ phòng chưa xác nhận thủ công và chưa bật API đối soát tự động. Hệ thống đã ghi nhận +1 điểm phạt SLA vào hồ sơ Chủ phòng!`,
        );

        await this.smartNotificationService.notifyCounterpart({
          dealId: deal.id,
          roomCode: deal.roomCode,
          ownerUserId: deal.userId,
          targetRole: 'OWNER',
          category: 'SLA_ALERT',
          priority: 'CRITICAL',
          senderName: 'PactVault SLA Monitor',
          title: `🚨 VI PHẠM SLA 15 PHÚT [Phòng #${deal.roomCode}]`,
          body: 'Bạn chưa xác nhận thanh toán trong 15 phút. Hệ thống đã ghi nhận +1 lần chậm SLA!',
          deepLinkPath: `/dashboard/deals/${deal.id}`,
        });
        return claim;
      }
    }

    const backoffMs = Math.min(180_000, 15_000 * Math.pow(1.8, claim.pollAttempts));
    claim.nextPollAt = new Date(nowMs + backoffMs);
    await this.claimRepo.save(claim);
    return claim;
  }

  private async appendBotRoomNotice(deal: Deal, content: string) {
    const msg = await this.msgRepo.save(
      this.msgRepo.create({
        id: crypto.randomUUID(),
        dealId: deal.id,
        senderRole: 'BOT',
        senderName: 'PactVault Bot',
        messageType: 'TEXT',
        content: content.slice(0, 2000),
      }),
    );
    this.realtimeGateway.emitRoomEvent(deal.roomCode, deal.publicSlug, 'NEW_ROOM_MESSAGE', {
      message: {
        id: msg.id,
        senderRole: msg.senderRole,
        senderName: msg.senderName,
        messageType: msg.messageType,
        content: msg.content,
        attachmentUrl: null,
        createdAt: msg.createdAt,
        addon: null,
      },
    });
  }

  private formatClaimResponse(claim: PaymentClaim) {
    const remainingSec = Math.max(
      0,
      Math.round((new Date(claim.slaDeadlineAt).getTime() - Date.now()) / 1000),
    );
    return {
      id: claim.id,
      dealId: claim.dealId,
      claimedAmount: claim.claimedAmount,
      bankRefCode: claim.bankRefCode,
      forensicVerdict: claim.forensicVerdict,
      forensicSummary: claim.forensicSummary,
      reconciliationStatus: claim.reconciliationStatus,
      pollAttempts: claim.pollAttempts,
      slaDeadlineAt: claim.slaDeadlineAt,
      slaRemainingSeconds: remainingSec,
      slaPenaltyApplied: claim.slaPenaltyApplied,
      matchedGatewayTxId: claim.matchedGatewayTxId,
      resolvedAt: claim.resolvedAt,
      createdAt: claim.createdAt,
    };
  }
}
