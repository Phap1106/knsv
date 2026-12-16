import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Deal } from '../entities/deal.entity';
import { DeliverableFile } from '../entities/deliverable-file.entity';
import { RoomParticipant } from '../entities/room-participant.entity';
import { ScopeRequest } from '../entities/scope-request.entity';
import { DealDispute } from '../entities/deal-dispute.entity';

@Injectable()
export class BotProgressBriefingService {
  constructor(
    @InjectRepository(RoomParticipant)
    private readonly participantRepo: Repository<RoomParticipant>,
  ) {}

  async recordParticipantVisitIfReturning(
    participant: RoomParticipant,
    explicitCheckin = false,
  ): Promise<RoomParticipant> {
    const now = new Date();
    const lastMs = participant.lastSeenAt
      ? new Date(participant.lastSeenAt).getTime()
      : 0;
    const elapsedMs = now.getTime() - lastMs;

    if (explicitCheckin || elapsedMs >= 5000) {
      participant.previousSeenAt = participant.lastSeenAt || now;
      participant.visitCount = Math.max(1, Number(participant.visitCount || 1)) + 1;
      participant.lastSeenAt = now;
      return this.participantRepo.save(participant);
    }
    return participant;
  }

  buildClientWelcomeBriefing(params: {
    deal: Deal;
    brandName: string;
    participant?: RoomParticipant | null;
    files: DeliverableFile[];
    tasks: ScopeRequest[];
    disputes: DealDispute[];
  }) {
    const { deal, brandName, participant, files, tasks, disputes } = params;
    const visitCount = Math.max(1, Number(participant?.visitCount || 1));
    const isReturningVisit = visitCount > 1;
    const clientName =
      participant?.displayName || deal.clientName || 'Quý khách';
    const ver = deal.agreementVersion || 1;

    const totalAmount = Number(deal.baseAmount || 0) + Number(deal.extraAmount || 0);
    const paidAmount = Number(deal.paidAmount || 0);
    const remainingAmount = Math.max(0, totalAmount - paidAmount);
    const isUnlocked = paidAmount >= totalAmount && totalAmount > 0;
    const remainingFreeRevisions = Math.max(
      0,
      Number(deal.maxFreeRevisions || 0) - Number(deal.usedRevisions || 0),
    );

    const pendingQuotes = tasks
      .filter((t) => t.addonStatus === 'PENDING' && Boolean(t.addonToken))
      .map((t) => ({
        id: t.id,
        addonToken: t.addonToken,
        title: t.addedDeliverable || t.requestedItemSummary,
        fee: Number(t.suggestedFee || 0),
        addedDeadlineDays: Number(t.addedDeadlineDays || 0),
        addedFreeRevisions: Number(t.addedFreeRevisions || 0),
        nextContractVersion: ver + 1,
      }));

    const waitingTasksCount = tasks.filter(
      (t) =>
        t.addonStatus === 'WAITING_FREELANCER' ||
        t.addonStatus === 'NEGOTIATING' ||
        t.addonStatus === 'CLIENT_REQUESTED',
    ).length;

    const prevSeenMs = participant?.previousSeenAt
      ? new Date(participant.previousSeenAt).getTime()
      : 0;
    const newFilesSinceLastVisit =
      prevSeenMs > 0
        ? files.filter((f) => new Date(f.createdAt).getTime() > prevSeenMs).length
        : 0;

    let stageStep: 1 | 2 | 3 | 4 = 1;
    let progressPercent = 20;
    let progressHeadline = '';
    let primaryAction: {
      code:
        | 'CONFIRM_AGREEMENT'
        | 'APPROVE_PENDING_QUOTE'
        | 'REVIEW_AND_ACCEPT_FILES'
        | 'SCAN_QR_TO_UNLOCK'
        | 'DOWNLOAD_ORIGINALS'
        | 'WAIT_IN_PROGRESS';
      label: string;
    } = {
      code: 'CONFIRM_AGREEMENT',
      label: 'Ký xác nhận điều khoản ngay',
    };

    if (deal.dealStatus === 'DISPUTED') {
      stageStep = 3;
      progressPercent = 75;
      progressHeadline = `Phòng đang đóng băng khiếu nại để bảo vệ quyền lợi của bạn. Cổng thanh toán tạm khóa cho đến khi ${brandName} khắc phục xong.`;
      primaryAction = {
        code: 'WAIT_IN_PROGRESS',
        label: 'Trao đổi xử lý trong khung chat',
      };
    } else if (isUnlocked) {
      stageStep = 4;
      progressPercent = 100;
      progressHeadline = `Dự án đã hoàn tất 100%! Toàn bộ ${files.length} tệp gốc chất lượng cao theo Hợp đồng v${ver}.0 đã sẵn sàng để bạn tải về.`;
      primaryAction = {
        code: 'DOWNLOAD_ORIGINALS',
        label: 'Tải tệp gốc chất lượng cao',
      };
    } else if (!deal.clientConfirmedAt) {
      stageStep = 1;
      progressPercent = 20;
      progressHeadline = `Hợp đồng v${ver}.0 (${(deal.deliverables || []).length} hạng mục • ${totalAmount.toLocaleString('vi-VN')}đ) đang chờ bạn kiểm tra và bấm Ký xác nhận để ${brandName} bắt đầu thực hiện.`;
      primaryAction = {
        code: 'CONFIRM_AGREEMENT',
        label: 'Ký xác nhận điều khoản (1 chạm)',
      };
    } else if (pendingQuotes.length > 0) {
      stageStep = 2;
      progressPercent = files.length > 0 ? 70 : 55;
      const q = pendingQuotes[0];
      progressHeadline = `${brandName} vừa gửi báo giá cho Task "${q.title}" (+${q.fee.toLocaleString('vi-VN')}đ). Bạn có thể bấm Đồng ý ngay để nâng lên Hợp đồng v${ver + 1}.0.`;
      primaryAction = {
        code: 'APPROVE_PENDING_QUOTE',
        label: `Đồng ý gộp vào Hợp đồng v${ver + 1}.0`,
      };
    } else if (deal.dealStatus === 'REVISION_REQUESTED') {
      stageStep = 2;
      progressPercent = 65;
      progressHeadline = `${brandName} đang chỉnh sửa sản phẩm theo phản hồi của bạn (Còn ${remainingFreeRevisions}/${deal.maxFreeRevisions} lượt sửa miễn phí). Mã QR thanh toán đang tạm ẩn để bảo vệ bạn.`;
      primaryAction = {
        code: 'WAIT_IN_PROGRESS',
        label: 'Nhắn thêm chi tiết cho chủ phòng',
      };
    } else if (files.length > 0 && !deal.previewAcceptedAt) {
      stageStep = 3;
      progressPercent = 78;
      progressHeadline = `${brandName} đã tải lên ${files.length} tệp bàn giao kèm mẫu soi nét 1:1. Mời bạn kiểm tra chất lượng và bấm Nghiệm thu để mở mã QR thanh toán.`;
      primaryAction = {
        code: 'REVIEW_AND_ACCEPT_FILES',
        label: 'Nghiệm thu & Mở mã QR thanh toán',
      };
    } else if (files.length > 0 && deal.previewAcceptedAt) {
      stageStep = 4;
      progressPercent = 90;
      progressHeadline = `Bạn đã nghiệm thu sản phẩm đạt yêu cầu. Quét mã QR thanh toán ${remainingAmount.toLocaleString('vi-VN')}đ (${deal.paymentCode}) để hệ thống mở khóa tệp gốc tức thì.`;
      primaryAction = {
        code: 'SCAN_QR_TO_UNLOCK',
        label: `Thanh toán ${remainingAmount.toLocaleString('vi-VN')}đ mở khóa file`,
      };
    } else {
      stageStep = 2;
      progressPercent = 50;
      const queueNote =
        waitingTasksCount > 0
          ? ` Có ${waitingTasksCount} yêu cầu @bot đang chờ ${brandName} báo giá.`
          : '';
      progressHeadline = `Hợp đồng v${ver}.0 đã niêm phong SHA-256. ${brandName} đang thực hiện ${(deal.deliverables || []).length} hạng mục cam kết (Thời hạn ${deal.deadlineDays} ngày).${queueNote}`;
      primaryAction = {
        code: 'WAIT_IN_PROGRESS',
        label: 'Hỏi @bot hoặc thêm yêu cầu mới',
      };
    }

    const highlights: string[] = [
      `Hợp đồng v${ver}.0 (${(deal.deliverables || []).length} hạng mục)`,
      `Tệp đã giao: ${files.length} tệp`,
      `Sửa miễn phí: còn ${remainingFreeRevisions}/${deal.maxFreeRevisions} lượt`,
      isUnlocked
        ? 'Thanh toán: Đã tất toán 100%'
        : `Cần thanh toán: ${remainingAmount.toLocaleString('vi-VN')}đ`,
    ];
    if (newFilesSinceLastVisit > 0) {
      highlights.unshift(`Mới: +${newFilesSinceLastVisit} tệp vừa cập nhật`);
    }
    if (disputes.some((d) => d.status === 'OPEN')) {
      highlights.unshift('Đang có phản hồi/khiếu nại mở');
    }

    const greetingTitle = isReturningVisit
      ? `Chào mừng ${clientName} quay lại Phòng #${deal.roomCode}!`
      : `Xin chào ${clientName}! PactVault Bot báo cáo nhanh Phòng #${deal.roomCode}`;

    return {
      botName: 'PactVault Bot',
      isReturningVisit,
      visitCount,
      previousSeenAt: participant?.previousSeenAt || null,
      greetingTitle,
      progressHeadline,
      stageStep,
      progressPercent,
      highlights,
      pendingQuotes,
      primaryAction,
      metrics: {
        agreementVersion: ver,
        committedDeliverablesCount: (deal.deliverables || []).length,
        deliveredFilesCount: files.length,
        remainingFreeRevisions,
        maxFreeRevisions: deal.maxFreeRevisions,
        totalAmount,
        paidAmount,
        remainingAmount,
        waitingTasksCount,
        pendingQuotesCount: pendingQuotes.length,
      },
    };
  }

  buildOwnerQuickBriefing(params: {
    deal: Deal;
    participants: RoomParticipant[];
    files: DeliverableFile[];
    tasks: ScopeRequest[];
    disputes: DealDispute[];
  }) {
    const { deal, participants, files, tasks, disputes } = params;
    const activeParts = participants.filter((p) => !p.isBlocked);
    const totalClientVisits = activeParts.reduce(
      (sum, p) => sum + Math.max(1, Number(p.visitCount || 1)),
      0,
    );
    const lastClientSeenAt =
      activeParts
        .map((p) => p.lastSeenAt)
        .filter(Boolean)
        .sort((a, b) => new Date(b).getTime() - new Date(a).getTime())[0] || null;

    const waitingForQuoteCount = tasks.filter(
      (t) =>
        t.addonStatus === 'WAITING_FREELANCER' ||
        t.addonStatus === 'NEGOTIATING' ||
        t.addonStatus === 'CLIENT_REQUESTED',
    ).length;
    const pendingClientApprovalCount = tasks.filter(
      (t) => t.addonStatus === 'PENDING',
    ).length;
    const openDisputesCount = disputes.filter((d) => d.status === 'OPEN').length;
    const totalAmount = Number(deal.baseAmount || 0) + Number(deal.extraAmount || 0);
    const isUnlocked = Number(deal.paidAmount || 0) >= totalAmount && totalAmount > 0;

    let headline = `Hợp đồng v${deal.agreementVersion || 1}.0 • Khách đã vào xem ${totalClientVisits} lượt.`;
    if (openDisputesCount > 0 && deal.dealStatus === 'DISPUTED') {
      headline = `Khách đang mở khiếu nại — hãy kiểm tra và giao bản khắc phục để mở lại phòng.`;
    } else if (deal.clientTransferNotifiedAt && !isUnlocked) {
      headline = `Khách vừa báo đã chuyển khoản! Hãy kiểm tra số dư ngân hàng và xác nhận mở khóa tệp gốc.`;
    } else if (waitingForQuoteCount > 0) {
      headline = `Có ${waitingForQuoteCount} yêu cầu Task từ @bot đang chờ bạn nhập số tiền báo giá.`;
    } else if (deal.dealStatus === 'REVISION_REQUESTED') {
      headline = `Khách yêu cầu chỉnh sửa sản phẩm — hãy tải bản cập nhật mới lên két bàn giao.`;
    } else if (!deal.clientConfirmedAt) {
      headline = `Đang chờ ${deal.clientName} bấm Ký xác nhận điều khoản Hợp đồng v1.0.`;
    } else if (files.length === 0) {
      headline = `Khách đã ký hợp đồng — hãy tải tệp sản phẩm lên để đóng dấu Watermark & tạo mẫu soi nét 1:1.`;
    } else if (isUnlocked) {
      headline = `Giao dịch hoàn tất 100% — đã thu đủ ${totalAmount.toLocaleString('vi-VN')}đ và mở khóa tệp gốc.`;
    }

    return {
      totalClientVisits,
      lastClientSeenAt,
      waitingForQuoteCount,
      pendingClientApprovalCount,
      openDisputesCount,
      headline,
    };
  }
}
