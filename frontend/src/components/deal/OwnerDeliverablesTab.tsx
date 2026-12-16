'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Unlock,
  Zap,
} from 'lucide-react';
import { API_BASE, apiFetch } from '@/lib/http';
import { formatVnd } from '@/lib/format';
import { DealDisputeItem } from '@/lib/types';

interface OwnerDeliverablesTabProps {
  deal: any;
  onRefreshed: () => Promise<void>;
  onToast: (msg: string) => void;
}

export default function OwnerDeliverablesTab({
  deal,
  onRefreshed,
  onToast,
}: OwnerDeliverablesTabProps) {
  const [confirmingReceipt, setConfirmingReceipt] = useState(false);
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [bankRefInput, setBankRefInput] = useState('');

  const isUnlocked = deal.dealStatus === 'COMPLETED_UNLOCKED';
  const heroAmount = isUnlocked ? deal.totalAmount : deal.remainingAmount;
  const openDisputes: DealDisputeItem[] = (deal.disputes || []).filter(
    (d: DealDisputeItem) => d.status === 'OPEN',
  );

  const rawQr = deal.effectiveQrUrl || deal.vietQrUrl || deal.customQrUrl;
  const qrSrc = rawQr
    ? rawQr.startsWith('/')
      ? `${API_BASE}${rawQr}`
      : rawQr
    : null;

  const handleConfirmDirectBankReceipt = async () => {
    setConfirmingReceipt(true);
    try {
      await apiFetch(`/api/deals/${deal.id}/confirm-bank-receipt`, {
        method: 'POST',
        body: JSON.stringify({
          amount: deal.remainingAmount,
          bankReference: bankRefInput.trim() || undefined,
        }),
      });
      setBankRefInput('');
      onToast('Đã xác nhận thu đủ tiền và mở khóa tệp gốc cho khách hàng.');
      await onRefreshed();
    } catch (err: any) {
      onToast(err.message || 'Không thể xác nhận giao dịch');
    } finally {
      setConfirmingReceipt(false);
    }
  };

  const handleResolveDispute = async (
    disputeId: string,
    resolution: 'RESOLVED_FIXED' | 'RESOLVED_REFUNDED',
  ) => {
    setResolvingId(disputeId);
    try {
      await apiFetch(`/api/deals/${deal.id}/disputes/${disputeId}/resolve`, {
        method: 'POST',
        body: JSON.stringify({ resolution }),
      });
      onToast('Đã cập nhật khắc phục khiếu nại và khôi phục trạng thái phòng.');
      await onRefreshed();
    } catch (err: any) {
      onToast(err.message || 'Không thể đóng khiếu nại');
    } finally {
      setResolvingId(null);
    }
  };

  return (
    <div className="space-y-5 lg:sticky lg:top-24">
      {openDisputes.map((d) => (
        <div
          key={d.id}
          className="rounded-xl border border-[#FDA29B] bg-[#FEF3F2] p-4 text-xs"
        >
          <div className="flex items-center gap-1.5 font-bold text-[#B42318]">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              {d.issueType === 'FORMAL_DISPUTE' ||
              d.issueType === 'POST_PAYMENT_DISPUTE'
                ? 'Khiếu nại chính thức từ khách hàng'
                : 'Báo lỗi sản phẩm chưa đúng cam kết'}
            </span>
          </div>
          <p className="mt-1.5 leading-relaxed text-[#7A271A]">{d.reasonText}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={resolvingId === d.id}
              onClick={() => handleResolveDispute(d.id, 'RESOLVED_FIXED')}
              className="inline-flex items-center gap-1 rounded-lg bg-[#111318] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#262932]"
            >
              {resolvingId === d.id ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <CheckCircle2 className="h-3 w-3" />
              )}
              <span>Đã tải bản sửa • Đóng khiếu nại</span>
            </button>
            <button
              type="button"
              disabled={resolvingId === d.id}
              onClick={() => handleResolveDispute(d.id, 'RESOLVED_REFUNDED')}
              className="rounded-lg border border-[#FDA29B] bg-white px-3 py-1.5 text-xs font-semibold text-[#B42318] hover:bg-[#FEE4E2]"
            >
              Đã hoàn tiền / Thỏa thuận xong
            </button>
          </div>
        </div>
      ))}

      <div className="paper-card rounded-xl bg-white px-6 py-8 sm:px-7 sm:py-8">
        <p className="text-center text-[13px] text-[#667085]">
          {isUnlocked
            ? 'Tổng doanh thu đã thu về'
            : `Khoản thu từ ${deal.clientName}`}
        </p>
        <p className="mt-1.5 text-center text-3xl font-bold tracking-tight text-[#111318] tabular-nums sm:text-[34px]">
          {formatVnd(heroAmount)}
        </p>

        <div className="mt-6 space-y-2.5 text-[13.5px]">
          <div className="flex items-center justify-between text-[#475467]">
            <span>Hợp đồng gốc (v1.0)</span>
            <span className="font-mono text-xs font-medium text-[#111318]">
              {formatVnd(deal.baseAmount)}
            </span>
          </div>

          <div className="flex items-center justify-between text-[#475467]">
            <span>
              Task bổ sung{' '}
              {(deal.agreementVersion || 1) > 1
                ? `(v${deal.agreementVersion}.0)`
                : ''}
            </span>
            <span className="font-mono text-xs font-medium text-[#111318]">
              {formatVnd(deal.extraAmount || 0)}
            </span>
          </div>

          {deal.paidAmount > 0 && (
            <div className="flex items-center justify-between text-[#15803D]">
              <span>Đã thực thu</span>
              <span className="font-mono text-xs font-medium">
                -{formatVnd(deal.paidAmount)}
              </span>
            </div>
          )}

          <div className="flex items-center justify-between border-t border-[#F0F2F5] pt-3 font-bold text-[#111318]">
            <span>Số dư còn phải thu</span>
            <span className="font-mono text-sm">
              {formatVnd(deal.remainingAmount)}
            </span>
          </div>
        </div>

        <div className="mt-6 rounded-xl border border-[#E4E7EC] bg-white p-5">
          <div className="flex items-center justify-between border-b border-[#F2F4F7] pb-3.5">
            <div>
              <p className="inline-flex items-center gap-1.5 text-[13.5px] font-bold text-[#111318]">
                <span>
                  {deal.paymentQrMode === 'UPLOADED_QR'
                    ? 'QR cá nhân tự tải lên'
                    : 'Cổng đối soát VietQR'}
                </span>
                <Zap className="h-3.5 w-3.5 text-[#18B418]" />
              </p>
              <p className="text-xs text-[#667085]">
                Mã định danh:{' '}
                <strong className="font-mono">{deal.paymentCode}</strong>
              </p>
            </div>
          </div>

          {deal.previewAcceptedAt && !isUnlocked && (
            <div className="mt-3 rounded-lg bg-[#ECFDF3] px-3 py-2 text-xs font-medium text-[#15803D]">
              Khách hàng đã bấm nghiệm thu sản phẩm đạt yêu cầu — đang mở mã QR thanh toán.
            </div>
          )}

          {isUnlocked ? (
            <div className="mt-4 rounded-lg bg-[#ECFDF3] p-3.5 text-xs leading-relaxed text-[#15803D]">
              <strong>Phòng đã thu đủ {formatVnd(deal.paidAmount)}.</strong> Khóa két tệp gốc đã mở cho khách hàng tải xuống.
            </div>
          ) : (
            <div className="mt-4 space-y-3.5">
              {qrSrc ? (
                <div className="flex justify-center">
                  <div className="rounded-lg border border-[#EAECF0] bg-white p-2">
                    <img
                      src={qrSrc}
                      alt="QR phòng"
                      className="h-36 w-36 object-contain"
                    />
                  </div>
                </div>
              ) : (
                <div className="rounded-lg bg-[#FFFAEB] p-3 text-xs text-[#B54708]">
                  Chưa cấu hình STK hoặc tải ảnh QR tại mục Tài khoản nhận tiền.
                </div>
              )}

              <input
                type="text"
                value={bankRefInput}
                onChange={(e) => setBankRefInput(e.target.value)}
                placeholder="Mã giao dịch NH (Tùy chọn, nếu xác nhận tay)"
                className="w-full rounded-lg border border-[#D0D5DD] bg-[#F9FAFB] px-3 py-2 font-mono text-xs outline-none focus:border-[#111318] focus:bg-white"
              />

              <button
                type="button"
                onClick={handleConfirmDirectBankReceipt}
                disabled={confirmingReceipt}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#18B418] px-4 py-3 text-xs font-semibold text-white transition hover:bg-[#149E14] disabled:opacity-50"
              >
                {confirmingReceipt ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Unlock className="h-4 w-4" />
                )}
                <span>
                  Đã nhận {formatVnd(deal.remainingAmount)} • Mở tệp gốc
                </span>
              </button>
            </div>
          )}

          {(deal.transactions || []).length > 0 && (
            <div className="mt-4 space-y-1.5 border-t border-[#F2F4F7] pt-3">
              {deal.transactions.map((tx: any) => (
                <div
                  key={tx.id}
                  className="flex items-center justify-between text-xs text-[#475467]"
                >
                  <span className="truncate font-mono">{tx.gatewayTxId}</span>
                  <span className="font-mono font-semibold text-[#15803D]">
                    +{formatVnd(tx.amount)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
