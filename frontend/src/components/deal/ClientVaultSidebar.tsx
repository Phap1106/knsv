'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileWarning,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import {
  FormalDisputeModal,
  RevisionRequestModal,
} from './ClientTrustModals';
import { API_BASE, apiFetch } from '@/lib/http';
import { formatVnd } from '@/lib/format';

interface ClientVaultSidebarProps {
  room: any;
  roomToken: string;
  confirmingDeal: boolean;
  onConfirmAgreement: () => Promise<void>;
  onRefreshed: () => Promise<void>;
}

function resolveQrImageSrc(rawUrl?: string | null): string | null {
  if (!rawUrl) return null;
  if (rawUrl.startsWith('/')) return `${API_BASE}${rawUrl}`;
  return rawUrl;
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
      const signed = await apiFetch(
        `/api/public/rooms/${room.roomCode}/files/${fileId}/sign-download`,
        {
          method: 'POST',
          headers: { 'x-room-token': roomToken },
        },
      );
      window.open(`${API_BASE}${signed.downloadUrl}`, '_blank');
    } catch (err: any) {
      alert(err.message || 'Chưa đủ điều kiện tải tệp gốc.');
    } finally {
      setDownloadingId(null);
    }
  };

  const displayHeroAmount = room.isUnlocked
    ? room.totalAmount
    : room.remainingAmount;

  const hasFiles = (room.files || []).length > 0;
  const isDisputed = room.dealStatus === 'DISPUTED';
  const isRevisionPaused = room.dealStatus === 'REVISION_REQUESTED';
  const needsPreviewGate =
    hasFiles &&
    !room.isUnlocked &&
    !room.previewAcceptedAt &&
    !isDisputed &&
    !isRevisionPaused;

  const primaryQrSrc = resolveQrImageSrc(
    qrFallbackUsed && room.customQrUrl
      ? room.customQrUrl
      : room.effectiveQrUrl || room.vietQrUrl || room.customQrUrl,
  );

  return (
    <div className="paper-card rounded-xl bg-white px-6 py-8 sm:px-7 sm:py-8 lg:sticky lg:top-24">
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

      <p className="text-center text-[13px] text-[#667085]">
        Thanh toán trực tiếp cho {room.brandName}
      </p>
      <p className="mt-1.5 text-center text-3xl font-bold tracking-tight text-[#111318] tabular-nums sm:text-[34px]">
        {formatVnd(displayHeroAmount)}
      </p>

      {/* Clean Breakdown */}
      <div className="mt-6 space-y-2.5 text-[13.5px]">
        <div className="flex items-center justify-between text-[#475467]">
          <span>Hợp đồng gốc (v1.0)</span>
          <span className="font-mono text-xs font-medium text-[#111318]">
            {formatVnd(room.baseAmount)}
          </span>
        </div>

        <div className="flex items-center justify-between text-[#475467]">
          <span>
            Task bổ sung{' '}
            {(room.agreementVersion || 1) > 1
              ? `(v${room.agreementVersion}.0)`
              : ''}
          </span>
          <span className="font-mono text-xs font-medium text-[#111318]">
            {formatVnd(room.extraAmount || 0)}
          </span>
        </div>

        {room.paidAmount > 0 && (
          <div className="flex items-center justify-between text-[#15803D]">
            <span>Đã thanh toán</span>
            <span className="font-mono text-xs font-medium">
              -{formatVnd(room.paidAmount)}
            </span>
          </div>
        )}

        <div className="flex items-center justify-between border-t border-[#F0F2F5] pt-3 font-bold text-[#111318]">
          <span>Số tiền cần thanh toán</span>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard.writeText(String(room.remainingAmount));
              setCopiedAmount(true);
              setTimeout(() => setCopiedAmount(false), 1500);
            }}
            className="inline-flex items-center gap-1 font-mono text-sm"
          >
            <span>{formatVnd(room.remainingAmount)}</span>
            {copiedAmount ? (
              <Check className="h-3.5 w-3.5 text-[#15803D]" />
            ) : (
              <Copy className="h-3 w-3 text-[#98A2B3]" />
            )}
          </button>
        </div>
      </div>

      {/* Main Action & Payment Shield Box */}
      <div className="mt-6 rounded-xl border border-[#E4E7EC] bg-white p-5">
        <div className="flex items-center justify-between border-b border-[#F2F4F7] pb-3.5">
          <div>
            <p className="inline-flex items-center gap-1.5 text-[13.5px] font-bold text-[#111318]">
              <span>
                {room.paymentQrMode === 'UPLOADED_QR'
                  ? 'Mã QR Thanh Toán Nhanh'
                  : 'Chuyển khoản VietQR'}
              </span>
              <Zap className="h-3.5 w-3.5 text-[#18B418]" />
            </p>
            <p className="text-xs text-[#667085]">
              Bảo vệ nghiệm thu trước — mở khóa tệp gốc sau thanh toán
            </p>
          </div>
        </div>

        {room.isUnlocked ? (
          <div className="mt-4 space-y-3">
            <div className="rounded-lg bg-[#ECFDF3] p-3.5 text-xs leading-relaxed text-[#15803D]">
              <strong>Đã thanh toán đủ 100%.</strong> Toàn bộ tệp gốc chất lượng cao nhất đã được mở khóa.
            </div>
            {(room.files || []).map((f: any) => (
              <button
                key={f.id}
                type="button"
                onClick={() => handleDownloadOriginalFile(f.id)}
                disabled={downloadingId === f.id}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#18B418] px-4 py-3 text-xs font-semibold text-white transition hover:bg-[#149E14] disabled:opacity-50"
              >
                {downloadingId === f.id ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Download className="h-4 w-4" />
                )}
                <span className="truncate">Tải tệp gốc: {f.fileName}</span>
              </button>
            ))}
          </div>
        ) : isDisputed ? (
          <div className="mt-4 space-y-3">
            <div className="rounded-lg border border-[#FDA29B] bg-[#FEF3F2] p-3.5 text-xs leading-relaxed text-[#B42318]">
              <strong>Phòng đang đóng băng do khiếu nại.</strong> Cổng thanh toán đã tạm khóa để bảo vệ quyền lợi của bạn tới khi chủ phòng xử lý.
            </div>
          </div>
        ) : !room.clientConfirmedAt ? (
          <div className="mt-4 space-y-3">
            <p className="text-xs leading-relaxed text-[#667085]">
              Bước 1: Kiểm tra các hạng mục cam kết bên trái và bấm ký xác nhận để niêm phong Hợp đồng SHA-256.
            </p>
            <button
              type="button"
              onClick={onConfirmAgreement}
              disabled={confirmingDeal}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#18B418] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#149E14] disabled:opacity-50"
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
          <div className="mt-4 space-y-3">
            <div className="rounded-lg border border-[#FEC84B] bg-[#FFFAEB] p-3.5 text-xs leading-relaxed text-[#B54708]">
              <strong>Đang chờ bản chỉnh sửa mới.</strong> Mã QR thanh toán tạm ẩn để bảo vệ bạn tới khi Chủ phòng tải lên tệp sản phẩm đã sửa.
            </div>
          </div>
        ) : needsPreviewGate ? (
          <div className="mt-4 space-y-3">
            <div className="rounded-lg bg-[#F8F9FB] p-3 text-xs leading-relaxed text-[#344054]">
              <strong>Cổng nghiệm thu sản phẩm:</strong> Hãy kiểm tra bản xem trước / soi nét 1:1 bên trái. Chỉ khi bạn bấm xác nhận đạt yêu cầu, mã QR thanh toán mới mở ra.
            </div>

            <button
              type="button"
              onClick={handleAcceptPreview}
              disabled={acceptingPreview}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#18B418] px-4 py-3 text-xs font-semibold text-white transition hover:bg-[#149E14] disabled:opacity-50"
            >
              {acceptingPreview ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle2 className="h-4 w-4" />
              )}
              <span>Sản phẩm đạt yêu cầu • Mở mã QR thanh toán</span>
            </button>

            <button
              type="button"
              onClick={() => setRevisionModalOpen(true)}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#D0D5DD] bg-white px-4 py-2.5 text-xs font-semibold text-[#344054] transition hover:bg-[#F9FAFB]"
            >
              <FileWarning className="h-3.5 w-3.5 text-[#B54708]" />
              <span>Báo chưa đạt / Yêu cầu chỉnh sửa</span>
            </button>
          </div>
        ) : (
          <div className="mt-4 space-y-3.5">
            {primaryQrSrc && (
              <div className="flex justify-center">
                <div className="rounded-lg border border-[#EAECF0] bg-white p-2">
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
              </div>
            )}

            {room.paymentNote && (
              <p className="rounded-lg bg-[#F9FAFB] px-3 py-2 text-center text-[11.5px] text-[#475467]">
                {room.paymentNote}
              </p>
            )}

            <div className="space-y-2">
              {room.bankInfo?.bankAccountNo && (
                <div className="flex items-center justify-between rounded-lg border border-[#E4E7EC] bg-[#F9FAFB] px-3 py-2 text-xs">
                  <span className="text-[#667085]">
                    {room.bankInfo.bankShortName || 'Tài khoản'}
                  </span>
                  <span className="font-mono font-semibold text-[#111318]">
                    {room.bankInfo.bankAccountNo}
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between rounded-lg border border-[#E4E7EC] bg-[#F9FAFB] px-3 py-2 text-xs">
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
                    <Check className="h-3.5 w-3.5 text-[#15803D]" />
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
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#18B418] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#149E14] disabled:opacity-60"
            >
              {notifyingPaid ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle2 className="h-4 w-4" />
              )}
              <span>
                {room.clientTransferNotifiedAt
                  ? 'Đã báo chuyển khoản cho Chủ phòng'
                  : `Xác nhận đã chuyển ${formatVnd(room.remainingAmount)}`}
              </span>
            </button>

            {hasFiles && (
              <button
                type="button"
                onClick={() => setRevisionModalOpen(true)}
                className="w-full text-center text-[11.5px] font-medium text-[#667085] underline hover:text-[#111318]"
              >
                Phát hiện điểm cần sửa lại trước khi chuyển khoản?
              </button>
            )}
          </div>
        )}
      </div>

      {/* Footer Client Legal Shield Link */}
      <div className="mt-4 border-t border-[#F2F4F7] pt-3 text-center">
        <button
          type="button"
          onClick={() => setDisputeModalOpen(true)}
          className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[#667085] transition hover:text-[#D92D20]"
        >
          <ShieldAlert className="h-3.5 w-3.5" />
          <span>Khiếu nại sai phạm & Xuất bằng chứng SHA-256</span>
        </button>
      </div>
    </div>
  );
}
