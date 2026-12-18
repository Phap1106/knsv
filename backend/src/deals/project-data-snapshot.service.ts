import { ForbiddenException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Deal } from '../entities/deal.entity';
import { DeliverableFile } from '../entities/deliverable-file.entity';
import { ScopeRequest } from '../entities/scope-request.entity';
import { PaymentTransaction } from '../entities/payment-transaction.entity';
import { PaymentClaim } from '../entities/payment-claim.entity';
import { DealDispute } from '../entities/deal-dispute.entity';
import { DealReview } from '../entities/deal-review.entity';
import { RoomParticipant } from '../entities/room-participant.entity';
import { RoomMessage } from '../entities/room-message.entity';
import { User } from '../entities/user.entity';
import {
  buildStrictDealAiContext,
  IsolatedDealAiContext,
} from '../ai/ai.guardrails';

export interface FullProjectAiSnapshot {
  isolatedContext: IsolatedDealAiContext;
  ownerBrand: string;
  deliveredFilesCount: number;
  technicalFileAuditNote: string;
  recentMessages: RoomMessage[];
  structuredProjectDataJson: string;
}

function formatBytesHuman(bytes: number): string {
  const b = Math.max(0, Number(bytes || 0));
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / (1024 * 1024)).toFixed(2)} MB`;
}

function formatIsoOrNull(d?: Date | string | null): string | null {
  if (!d) return null;
  const dt = d instanceof Date ? d : new Date(d);
  return Number.isNaN(dt.getTime()) ? null : dt.toISOString();
}

/**
 * Đọc toàn bộ dữ liệu thực tế của ĐÚNG dự án hiện tại (deal.id) từ MySQL cho PactVault Bot (@bot):
 * - Hồ sơ hợp đồng, brief gốc, hạng mục bàn giao, phạm vi loại trừ, mã niêm phong SHA-256, mốc thời gian & hạn giao.
 * - Chi tiết từng tệp bàn giao trong két (tên tệp, dung lượng, độ phân giải, cấu trúc .ZIP, mã SHA-256, trạng thái mở khóa).
 * - Chi tiết từng Phụ lục & Task phát sinh (tên task, trạng thái, chi phí, thời gian cộng thêm, phiên bản HĐ).
 * - Sổ cái tài chính, mã chuyển khoản VietQR (PVxxxxxx), ngân hàng nhận & lịch sử giao dịch đã đối soát.
 * - Lịch sử yêu cầu chỉnh sửa / khiếu nại, đánh giá sao và danh sách thành viên trong phòng.
 *
 * Ranh giới bảo mật: Cô lập nghiêm ngặt theo deal.id; TUYỆT ĐỐI KHÔNG đọc dữ liệu dự án khác và KHÔNG xuất mật khẩu, mã PIN phòng hay khóa bí mật API/Webhook.
 */
@Injectable()
export class ProjectDataSnapshotService {
  constructor(
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    @InjectRepository(DeliverableFile)
    private readonly fileRepo: Repository<DeliverableFile>,
    @InjectRepository(ScopeRequest)
    private readonly scopeRepo: Repository<ScopeRequest>,
    @InjectRepository(PaymentTransaction)
    private readonly txRepo: Repository<PaymentTransaction>,
    @InjectRepository(PaymentClaim)
    private readonly claimRepo: Repository<PaymentClaim>,
    @InjectRepository(DealDispute)
    private readonly disputeRepo: Repository<DealDispute>,
    @InjectRepository(DealReview)
    private readonly reviewRepo: Repository<DealReview>,
    @InjectRepository(RoomParticipant)
    private readonly participantRepo: Repository<RoomParticipant>,
    @InjectRepository(RoomMessage)
    private readonly messageRepo: Repository<RoomMessage>,
  ) {}

  async buildIsolatedProjectDataForBot(deal: Deal): Promise<FullProjectAiSnapshot> {
    if (!deal?.id || !deal?.userId) {
      throw new ForbiddenException('Thiếu định danh dự án hợp lệ cho trợ lý @bot');
    }

    const [
      owner,
      roomFiles,
      roomTasks,
      transactions,
      claims,
      disputes,
      review,
      participants,
      recentMsgsDesc,
    ] = await Promise.all([
      this.userRepo.findOne({ where: { id: deal.userId } }),
      this.fileRepo.find({
        where: { dealId: deal.id },
        order: { createdAt: 'ASC' },
      }),
      this.scopeRepo.find({
        where: { dealId: deal.id },
        order: { createdAt: 'ASC' },
      }),
      this.txRepo.find({
        where: { dealId: deal.id },
        order: { processedAt: 'ASC' },
      }),
      this.claimRepo.find({
        where: { dealId: deal.id },
        order: { createdAt: 'DESC' },
        take: 5,
      }),
      this.disputeRepo.find({
        where: { dealId: deal.id },
        order: { createdAt: 'DESC' },
        take: 10,
      }),
      this.reviewRepo.findOne({ where: { dealId: deal.id } }),
      this.participantRepo.find({
        where: { dealId: deal.id, isBlocked: false },
        order: { joinedAt: 'ASC' },
      }),
      this.messageRepo.find({
        where: { dealId: deal.id },
        order: { createdAt: 'DESC' },
        take: 14,
      }),
    ]);

    const deliveredFilesCount = roomFiles.length;
    const ownerBrand = owner?.brandName || owner?.fullName || 'Chủ phòng';

    const waitingTasksCount = roomTasks.filter((t) =>
      ['WAITING_FREELANCER', 'NEGOTIATING', 'CLIENT_REQUESTED'].includes(
        t.addonStatus,
      ),
    ).length;
    const pendingQuotesCount = roomTasks.filter(
      (t) => t.addonStatus === 'PENDING',
    ).length;

    const isolatedContext = buildStrictDealAiContext(
      deal,
      deal.id,
      deal.userId,
      { deliveredFilesCount, waitingTasksCount, pendingQuotesCount },
    );

    const suspiciousFiles = roomFiles.filter(
      (f) =>
        f.technicalMeta?.hasZeroByteFile ||
        f.technicalMeta?.hasZeroByteEntry ||
        f.technicalMeta?.isSuspiciousEmptyArchive ||
        f.fileSizeBytes === 0,
    );
    const technicalFileAuditNote =
      suspiciousFiles.length > 0
        ? `CẢNH BÁO KỸ THUẬT — Phát hiện ${suspiciousFiles.length} tệp có dấu hiệu rỗng 0KB bất thường (${suspiciousFiles.map((f) => f.fileName).join(', ')})`
        : deliveredFilesCount > 0
          ? `Đã tải lên ${deliveredFilesCount} tệp hợp lệ (${roomFiles.map((f) => `${f.fileName} - ${formatBytesHuman(f.fileSizeBytes)}`).join(', ')})`
          : 'Chưa có tệp bàn giao nào được tải lên két dự án';

    const anchorStart = deal.clientConfirmedAt || deal.createdAt;
    const estimatedDueDate = anchorStart
      ? new Date(
          new Date(anchorStart).getTime() +
            Number(deal.deadlineDays || 3) * 86_400_000,
        ).toISOString()
      : null;

    const fullSnapshot = {
      projectIdentity: {
        dealId: deal.id,
        roomCode: deal.roomCode,
        projectTitle: deal.title,
        studioOrFreelancerName: ownerBrand,
        executorFullName: owner?.fullName || ownerBrand,
        clientName: deal.clientName,
        rawInitialBriefFromClient: deal.rawBriefText || null,
        dealStatus: isolatedContext.dealStatus,
        agreementVersion: `v${isolatedContext.agreementVersion}.0`,
        isAgreementSignedByClient: isolatedContext.isConfirmed,
        agreementSignedAt: formatIsoOrNull(deal.clientConfirmedAt),
        agreementSha256Seal: deal.agreementHash || null,
        createdAt: formatIsoOrNull(deal.createdAt),
        deadlineDaysCommitted: isolatedContext.deadlineDays,
        estimatedDueDate,
        previewAcceptedAt: formatIsoOrNull(deal.previewAcceptedAt),
        isOriginalFilesUnlocked: isolatedContext.isUnlocked,
      },
      contractClauses: {
        committedDeliverables: isolatedContext.deliverables,
        outOfScopeExclusions: isolatedContext.outOfScope,
        revisionPolicy: {
          maxFreeRevisions: isolatedContext.maxFreeRevisions,
          usedRevisions: isolatedContext.usedRevisions,
          remainingFreeRevisions: isolatedContext.remainingFreeRevisions,
          extraRevisionFeeVnd: isolatedContext.extraRevisionFee,
        },
      },
      financialAndVietQrLedger: {
        baseContractAmountVnd: isolatedContext.baseAmount,
        approvedAddendumsExtraVnd: isolatedContext.extraAmount,
        totalContractValueVnd: isolatedContext.totalAmount,
        requiredDepositVnd: isolatedContext.depositAmount,
        paidAmountVnd: isolatedContext.paidAmount,
        remainingAmountToPayVnd: isolatedContext.remainingAmount,
        paymentTransferCodeRequired: deal.paymentCode,
        recipientBankShortName: owner?.bankShortName || null,
        recipientBankAccountName: owner?.bankAccountName || null,
        recipientBankAccountNo: owner?.bankAccountNo || null,
        paymentNoteFromOwner: owner?.paymentNote || null,
        clientReportedTransferAt: formatIsoOrNull(deal.clientTransferNotifiedAt),
        verifiedPaymentTransactions: transactions.map((tx) => ({
          amountVnd: tx.amount,
          gateway: tx.gateway,
          gatewayTxId: tx.gatewayTxId,
          transferContent: tx.transferContent,
          bankBrand: tx.bankBrand || null,
          processedAt: formatIsoOrNull(tx.processedAt),
        })),
        pendingOrRecentPaymentClaims: claims.map((cl) => ({
          claimedAmountVnd: cl.claimedAmount,
          senderBankName: cl.senderBankName,
          reconciliationStatus: cl.reconciliationStatus,
          forensicVerdict: cl.forensicVerdict,
          createdAt: formatIsoOrNull(cl.createdAt),
        })),
      },
      deliverableVaultFiles: roomFiles.map((f) => ({
        fileName: f.fileName,
        fileKind: f.fileKind,
        mimeType: f.mimeType,
        fileSizeBytes: f.fileSizeBytes,
        fileSizeHuman: formatBytesHuman(f.fileSizeBytes),
        resolution:
          f.technicalMeta?.width && f.technicalMeta?.height
            ? `${f.technicalMeta.width}x${f.technicalMeta.height}px`
            : null,
        format: f.technicalMeta?.format || null,
        zipEntryCount:
          f.technicalMeta?.zipFileCount ?? f.technicalMeta?.zipEntryCount ?? null,
        zipEntriesSample: (f.technicalMeta?.zipEntries || []).slice(0, 15),
        hasZeroByteDefect: Boolean(
          f.technicalMeta?.hasZeroByteFile ||
            f.technicalMeta?.hasZeroByteEntry ||
            f.fileSizeBytes === 0,
        ),
        sha256Hash: f.sha256Hash,
        watermarkStatus: f.watermarkStatus,
        has1x1PixelProofSample: Boolean(f.cropSampleFileName),
        isOriginalDownloadUnlocked: isolatedContext.isUnlocked,
        uploadedAt: formatIsoOrNull(f.createdAt),
        vaultAutoExpireAt: formatIsoOrNull(f.autoDeleteAt),
      })),
      scopeAddendumsAndTaskQueue: roomTasks.map((sr) => ({
        taskTitle: sr.addedDeliverable || sr.requestedItemSummary,
        status: sr.addonStatus,
        verdict: sr.aiVerdict,
        createdByRole: sr.createdByRole,
        feeVnd: sr.suggestedFee,
        addedDeadlineDays: sr.addedDeadlineDays || 0,
        addedFreeRevisions: sr.addedFreeRevisions || 0,
        approvedInContractVersion: sr.approvedContractVersion
          ? `v${sr.approvedContractVersion}.0`
          : null,
        noteOrReason: sr.aiReason,
        createdAt: formatIsoOrNull(sr.createdAt),
        approvedAt: formatIsoOrNull(sr.approvedAt),
      })),
      revisionAndDisputeHistory: disputes.map((d) => ({
        issueType: d.issueType,
        reporterName: d.reporterName,
        reasonText: d.reasonText,
        status: d.status,
        resolutionNote: d.resolutionNote || null,
        createdAt: formatIsoOrNull(d.createdAt),
      })),
      clientReviewStatus: review
        ? {
            starRating: review.starRating,
            quickTags: review.quickTags || [],
            commentText: review.commentText,
            ownerReplyText: review.ownerReplyText,
            reviewStatus: review.reviewStatus,
          }
        : null,
      roomParticipants: {
        activeCount: participants.length,
        maxParticipantsAllowed: isolatedContext.maxParticipants,
        members: [
          { role: 'OWNER', displayName: ownerBrand },
          ...participants.map((p) => ({
            role: 'CLIENT',
            displayName: p.displayName,
            visitCount: p.visitCount,
            lastSeenAt: formatIsoOrNull(p.lastSeenAt),
          })),
        ],
      },
    };

    return {
      isolatedContext,
      ownerBrand,
      deliveredFilesCount,
      technicalFileAuditNote,
      recentMessages: recentMsgsDesc.reverse(),
      structuredProjectDataJson: JSON.stringify(fullSnapshot, null, 2),
    };
  }
}
