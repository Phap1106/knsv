'use client';

import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileWarning,
  Loader2,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  FormalDisputeModal,
  RevisionRequestModal,
} from './ClientTrustModals';
import PaymentSlaReconcileWidget from '@/components/payments/PaymentSlaReconcileWidget';
import DealReviewAndAppealWidget from '@/components/reviews/DealReviewAndAppealWidget';
import { apiFetch } from '@/lib/http';
import { formatVnd, getInitials } from '@/lib/format';
import {
  computeDealFinancials,
  resolveAssetUrl,
  triggerSignedOriginalDownload,
} from '@/lib/deal-ui.util';

interface ClientVaultSidebarProps {
  room: any;
  roomToken: string;
  confirmingDeal: boolean;
  onConfirmAgreement: () => Promise<void>;
  onRefreshed: () => Promise<void>;
}

export default function ClientVaultSidebar({
  room,
  roomToken,
  confirmingDeal,
  onConfirmAgreement,
  onRefreshed,
}: ClientVaultSidebarProps) {
  const [notifyingPaid, setNotifyingPaid] = useState(false);
  const [acceptingPreview, setAcceptingPreview] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [copiedPayCode, setCopiedPayCode] = useState(false);
  const [copiedAmount, setCopiedAmount] = useState(false);
  const [qrFallbackUsed, setQrFallbackUsed] = useState(false);
  const [revisionModalOpen, setRevisionModalOpen] = useState(false);
  const [disputeModalOpen, setDisputeModalOpen] = useState(false);

  const fin = computeDealFinancials(room);
  const version = room.agreementVersion || 1;
  const displayHeroAmount = fin.isUnlocked ? fin.totalAmount : fin.remainingAmount;

  const hasFiles = (room.files || []).length > 0;
  const isDisputed = room.dealStatus === 'DISPUTED';
  const isRevisionPaused = room.dealStatus === 'REVISION_REQUESTED';
  const needsPreviewGate =
    hasFiles &&
    !fin.isUnlocked &&
    !room.previewAcceptedAt &&
    !isDisputed &&
    !isRevisionPaused;

  const primaryQrSrc = resolveAssetUrl(
    qrFallbackUsed && room.customQrUrl
      ? room.customQrUrl
      : room.effectiveQrUrl || room.vietQrUrl || room.customQrUrl,
  );

  const handleAcceptPreview = async () => {
    setAcceptingPreview(true);
    try {
      await apiFetch(`/api/public/rooms/${room.roomCode}/accept-preview`, {
        method: 'POST',
        headers: { 'x-room-token': roomToken },
      });
      await onRefreshed();
    } finally {
      setAcceptingPreview(false);
    }
  };

  const handleNotifyTransferred = async () => {
    setNotifyingPaid(true);
    try {
      await apiFetch(`/api/public/rooms/${room.roomCode}/notify-transfer`, {
        method: 'POST',
        headers: { 'x-room-token': roomToken },
      });
      await onRefreshed();
    } finally {
      setNotifyingPaid(false);
    }
  };

  const handleDownloadOriginalFile = async (fileId: string) => {
    setDownloadingId(fileId);
    try {
      await triggerSignedOriginalDownload(room.roomCode, fileId, roomToken);
    } catch (err: any) {
      alert(err.message || 'Chưa đủ điều kiện tải tệp gốc.');
    } finally {
      setDownloadingId(null);
    }
  };

  const scrollToContract = () => {
    if (typeof document !== 'undefined') {
      document
        .getElementById('pactvault-agreement-sheet')
        ?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <div className="min-w-0 lg:sticky lg:top-6">
      <RevisionRequestModal
        open={revisionModalOpen}
        roomCode={room.roomCode}
        roomToken={roomToken}
        onClose={() => setRevisionModalOpen(false)}
        onSubmitted={onRefreshed}
      />

      <FormalDisputeModal
        open={disputeModalOpen}
        roomCode={room.roomCode}
        roomToken={roomToken}
        onClose={() => setDisputeModalOpen(false)}
        onDisputed={onRefreshed}
      />

      {/* Airy Flat Payment & Vault Column (Zero Outer Box Border, Clean Hairlines) */}
      <div>
        <div className="flex items-center justify-between gap-3 border-b border-lp-line pb-4">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-lp-ink text-xs font-bold text-lp-inverse">
              {getInitials(room.brandName, 'PV')}
            </div>
            <div className="min-w-0">
              <p className="truncate text-[13px] font-semibold text-lp-ink">
                {fin.isUnlocked ? 'Đã hoàn tất tất toán' : 'Thanh toán hợp đồng'}
              </p>
              <p className="text-[11.5px] text-lp-muted">
                Hạn {room.deadlineDays} ngày · HĐ v{version}.0
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={scrollToContract}
            className="hidden shrink-0 text-xs font-medium text-lp-body underline underline-offset-4 hover:text-lp-ink lg:inline"
          >
            Xem hợp đồng
          </button>
        </div>

        {/* Amount Due Hero */}
        <div className="mt-5">
          <p className="text-xs font-medium text-lp-muted">
            {fin.isUnlocked
              ? `Đã thanh toán cho ${room.brandName}`
              : 'Số tiền cần thanh toán'}
          </p>
          <div className="mt-1.5 flex flex-wrap items-baseline justify-between gap-2">
            <p className="whitespace-nowrap text-[28px] font-bold tracking-tight text-lp-ink tabular-nums sm:text-[32px]">
              {formatVnd(displayHeroAmount)}
            </p>
            {!fin.isUnlocked && fin.remainingAmount > 0 && (
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(String(fin.remainingAmount));
                  setCopiedAmount(true);
                  setTimeout(() => setCopiedAmount(false), 1500);
                }}
                className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-lp-subtle px-3 py-1 text-[11px] font-semibold text-lp-body ring-1 ring-lp-line transition hover:bg-lp-hover hover:text-lp-ink"
              >
                {copiedAmount ? (
                  <>
                    <Check className="h-3 w-3 text-lp-success" />
                    <span>Đã chép</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    <span>Copy số</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {/* Clean Vertical Financial Ledger (100% Collision-Proof at Every Width) */}
        <div className="mt-5 space-y-2.5 border-y border-lp-line py-4 text-xs">
          <div className="flex items-center justify-between gap-4">
            <span className="text-lp-muted">Gói thỏa thuận gốc</span>
            <span className="whitespace-nowrap font-mono font-medium text-lp-ink tabular-nums">
              {formatVnd(fin.baseAmount)}
            </span>
          </div>

          <div className="flex items-center justify-between gap-4">
            <span className="text-lp-muted">Phụ lục phát sinh (v{version}.0)</span>
            <span className="whitespace-nowrap font-mono font-medium text-lp-indigo tabular-nums">
              +{formatVnd(fin.extraAmount)}
            </span>
          </div>

          <div className="flex items-center justify-between gap-4">
            <span className="text-lp-muted">Đã thanh toán</span>
            <span className="whitespace-nowrap font-mono font-semibold text-lp-success tabular-nums">
              {formatVnd(fin.paidAmount)}
            </span>
          </div>
        </div>

        {/* Payment Method & Action Flow */}
        <div className="mt-5">
          {fin.isUnlocked ? (
            <div className="space-y-2.5">
              <p className="text-xs leading-relaxed text-[#15803D]">
                <strong>Đã thanh toán đủ 100%.</strong> Toàn bộ tệp gốc không đóng dấu đã mở khóa:
              </p>
              {(room.files || [])
                .filter(
                  (f: any, _idx: number, arr: any[]) =>
                    !(
                      arr.some(
                        (other) =>
                          !other.technicalMeta?.hasZeroByteFile &&
                          !other.technicalMeta?.isSuspiciousEmptyArchive,
                      ) &&
                      (f.technicalMeta?.hasZeroByteFile ||
                        f.technicalMeta?.isSuspiciousEmptyArchive)
                    ),
                )
                .map((f: any) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => handleDownloadOriginalFile(f.id)}
                  disabled={downloadingId === f.id}
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-lp-ink px-4 py-3 text-xs font-semibold text-lp-inverse transition hover:bg-lp-ink-hover disabled:opacity-50"
                >
                  {downloadingId === f.id ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Download className="h-4 w-4" />
                  )}
                  <span className="truncate">Tải tệp gốc: {f.fileName}</span>
                </button>
              ))}
              <DealReviewAndAppealWidget
                viewerRole="CLIENT"
                roomCode={room.roomCode}
                roomToken={roomToken}
                isUnlocked={fin.isUnlocked}
                onUpdated={onRefreshed}
              />
            </div>
          ) : isDisputed ? (
            <div className="border-l-2 border-[#DC2626] bg-[#FEF2F2] px-3.5 py-3 text-xs leading-relaxed text-[#B91C1C]">
              <strong>Phòng đang đóng băng khiếu nại.</strong> Cổng thanh toán tạm khóa bảo vệ bạn tới khi chủ phòng xử lý xong.
            </div>
          ) : !room.clientConfirmedAt ? (
            <div className="space-y-3">
              <p className="text-xs leading-relaxed text-[#667085]">
                Kiểm tra các điều khoản được tô sáng bên trái và xác nhận điện tử để niêm phong Hợp đồng SHA-256:
              </p>
              <button
                type="button"
                onClick={onConfirmAgreement}
                disabled={confirmingDeal}
                className="flex w-full items-center justify-center gap-2 rounded-md bg-[#111318] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#262932] disabled:opacity-50"
              >
                {confirmingDeal ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ShieldCheck className="h-4 w-4" />
                )}
                <span>Ký xác nhận đồng ý điều khoản</span>
              </button>
            </div>
          ) : isRevisionPaused ? (
            <div className="border-l-2 border-[#D97706] bg-[#FFFBEB] px-3.5 py-3 text-xs leading-relaxed text-[#B45309]">
              <strong>Đang chờ bản chỉnh sửa mới.</strong> Mã QR tạm ẩn để bảo vệ bạn tới khi Chủ phòng tải lên bản sửa.
            </div>
          ) : needsPreviewGate ? (
            <div className="space-y-2.5">
              <p className="text-xs font-medium text-[#344054]">
                Bước nghiệm thu trước thanh toán:
              </p>
              <button
                type="button"
                onClick={handleAcceptPreview}
                disabled={acceptingPreview}
                className="flex w-full items-center justify-center gap-2 rounded-md bg-[#111318] px-4 py-3 text-xs font-semibold text-white transition hover:bg-[#262932] disabled:opacity-50"
              >
                {acceptingPreview ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 text-[#22C55E]" />
                )}
                <span>Sản phẩm đạt yêu cầu · Mở mã QR</span>
              </button>

              <button
                type="button"
                onClick={() => setRevisionModalOpen(true)}
                className="flex w-full items-center justify-center gap-1.5 rounded-md border border-[#D0D5DD] bg-white px-4 py-2.5 text-xs font-semibold text-[#344054] transition hover:bg-[#F9FAFB]"
              >
                <FileWarning className="h-3.5 w-3.5 text-[#D97706]" />
                <span>Báo chưa đạt / Yêu cầu chỉnh sửa</span>
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-xs font-medium text-[#344054]">
                Quét mã thanh toán trực tiếp ({room.brandName}):
              </p>

              {primaryQrSrc && (
                <div className="flex justify-center py-2">
                  <img
                    src={primaryQrSrc}
                    alt="QR thanh toán"
                    onError={() => {
                      if (!qrFallbackUsed && room.customQrUrl) {
                        setQrFallbackUsed(true);
                      }
                    }}
                    className="h-40 w-40 object-contain"
                  />
                </div>
              )}

              {room.paymentNote && (
                <p className="text-center text-[11.5px] text-[#475467]">
                  {room.paymentNote}
                </p>
              )}

              <div className="divide-y divide-[#F2F4F7] border-y border-[#EAECF0] text-xs">
                {room.bankInfo?.bankAccountNo && (
                  <div className="flex items-center justify-between py-2">
                    <span className="text-[#667085]">
                      {room.bankInfo.bankShortName || 'Ngân hàng'}
                    </span>
                    <span className="font-mono font-semibold text-[#111318]">
                      {room.bankInfo.bankAccountNo}
                    </span>
                  </div>
                )}

                <div className="flex items-center justify-between py-2">
                  <span className="text-[#667085]">Nội dung CK bắt buộc</span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(room.paymentCode);
                      setCopiedPayCode(true);
                      setTimeout(() => setCopiedPayCode(false), 1600);
                    }}
                    className="inline-flex items-center gap-1 font-mono font-bold text-[#111318]"
                  >
                    <span>{room.paymentCode}</span>
                    {copiedPayCode ? (
                      <Check className="h-3.5 w-3.5 text-[#16A34A]" />
                    ) : (
                      <Copy className="h-3.5 w-3.5 text-[#98A2B3]" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={handleNotifyTransferred}
                disabled={notifyingPaid || Boolean(room.clientTransferNotifiedAt)}
                className="flex w-full items-center justify-center gap-2 rounded-md bg-[#111318] px-4 py-3 text-xs font-semibold text-white transition hover:bg-[#262932] disabled:opacity-60"
              >
                {notifyingPaid ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 text-[#22C55E]" />
                )}
                <span>
                  {room.clientTransferNotifiedAt ? (
                    'Đã báo chuyển khoản cho Chủ phòng'
                  ) : (
                    <>
                      Xác nhận đã chuyển{' '}
                      <span className="whitespace-nowrap">
                        {formatVnd(fin.remainingAmount)}
                      </span>
                    </>
                  )}
                </span>
              </button>

              <PaymentSlaReconcileWidget
                roomCode={room.roomCode}
                roomToken={roomToken}
                paymentCode={room.paymentCode}
                remainingAmount={fin.remainingAmount}
                clientTransferNotifiedAt={room.clientTransferNotifiedAt}
                onUnlockedOrUpdated={onRefreshed}
              />

              {hasFiles && (
                <button
                  type="button"
                  onClick={() => setRevisionModalOpen(true)}
                  className="w-full text-center text-[11.5px] font-medium text-[#667085] underline hover:text-[#111318]"
                >
                  Cần yêu cầu chỉnh sửa trước khi thanh toán?
                </button>
              )}
            </div>
          )}
        </div>

        <div className="mt-4 border-t border-[#EAECF0] pt-3 text-center">
          <button
            type="button"
            onClick={() => setDisputeModalOpen(true)}
            className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#667085] transition hover:text-[#DC2626]"
          >
            <ShieldAlert className="h-3.5 w-3.5" />
            <span>Khiếu nại sai phạm &amp; Xuất hồ sơ SHA-256</span>
          </button>
        </div>
      </div>
    </div>
  );
}
