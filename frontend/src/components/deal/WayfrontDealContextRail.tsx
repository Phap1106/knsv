'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Loader2,
  Unlock,
} from 'lucide-react';
import { API_BASE, apiFetch } from '@/lib/http';
import { formatVnd } from '@/lib/format';
import { DealDisputeItem } from '@/lib/types';

interface WayfrontDealContextRailProps {
  deal: any;
  onRefreshed: () => Promise<void>;
  onToast: (msg: string) => void;
}

export default function WayfrontDealContextRail({
  deal,
  onRefreshed,
  onToast,
}: WayfrontDealContextRailProps) {
  const [confirmingReceipt, setConfirmingReceipt] = useState(false);
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [bankRefInput, setBankRefInput] = useState('');
  const [showQrPreview, setShowQrPreview] = useState(false);

  const isUnlocked = deal.dealStatus === 'COMPLETED_UNLOCKED' || deal.remainingAmount === 0;
  const openDisputes: DealDisputeItem[] = (deal.disputes || []).filter(
    (d: DealDisputeItem) => d.status === 'OPEN',
  );

  const rawQr = deal.effectiveQrUrl || deal.vietQrUrl || deal.customQrUrl;
  const qrSrc = rawQr
    ? rawQr.startsWith('/')
      ? `${API_BASE}${rawQr}`
      : rawQr
    : null;

  const createdDateStr = deal.createdAt
    ? new Date(deal.createdAt).toLocaleDateString('vi-VN')
    : 'Hôm nay';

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

  const hasExtraOrPartial =
    Number(deal.extraAmount || 0) > 0 || Number(deal.paidAmount || 0) > 0;

  return (
    <aside className="space-y-4 border-t border-[#EAECF0] pt-4 dark:border-[#23273A] lg:sticky lg:top-20 lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0">
      {/* Open Dispute Alert if any */}
      {openDisputes.map((d) => (
        <div
          key={d.id}
          className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3.5 text-xs dark:border-[#7F1D1D] dark:bg-[#450A0A]/40"
        >
          <div className="flex items-center gap-1.5 font-semibold text-[#B91C1C] dark:text-[#FCA5A5]">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span>Khiếu nại đang mở</span>
          </div>
          <p className="mt-1 leading-relaxed text-[#7F1D1D] dark:text-[#FECACA]">
            {d.reasonText}
          </p>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            <button
              type="button"
              disabled={resolvingId === d.id}
              onClick={() => handleResolveDispute(d.id, 'RESOLVED_FIXED')}
              className="inline-flex items-center gap-1 rounded-lg bg-[#0F172A] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#1E293B] dark:bg-[#2563EB]"
            >
              {resolvingId === d.id ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <CheckCircle2 className="h-3 w-3" />
              )}
              <span>Đã giao bản sửa</span>
            </button>
            <button
              type="button"
              disabled={resolvingId === d.id}
              onClick={() => handleResolveDispute(d.id, 'RESOLVED_REFUNDED')}
              className="rounded-lg border border-[#FCA5A5] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#B91C1C] hover:bg-[#FEE2E2] dark:border-[#7F1D1D] dark:bg-[#11131B] dark:text-[#FCA5A5]"
            >
              Đã hoàn tiền
            </button>
          </div>
        </div>
      ))}

      {/* Compact Core Terms (no duplicated metadata) */}
      <div className="space-y-2 text-[12.5px]">
        <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#94A3B8]">
          Cam kết chính
        </p>
        <div className="flex items-center justify-between">
          <span className="text-[#64748B] dark:text-[#94A3B8]">Hạn bàn giao</span>
          <span className="font-medium text-[#0F172A] dark:text-[#F8FAFC]">
            {deal.deadlineDays} ngày làm việc
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-[#64748B] dark:text-[#94A3B8]">Sửa miễn phí</span>
          <span className="font-mono font-medium text-[#0F172A] dark:text-[#F8FAFC]">
            {deal.usedRevisions}/{deal.maxFreeRevisions} lượt
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-[#64748B] dark:text-[#94A3B8]">Ngày mở phòng</span>
          <span className="inline-flex items-center gap-1 text-[#334155] dark:text-[#CBD5E1]">
            <Calendar className="h-3 w-3 text-[#94A3B8]" />
            {createdDateStr}
          </span>
        </div>
      </div>

      {/* Payment & VietQR */}
      <div className="space-y-3 border-t border-[#F1F5F9] pt-4 text-xs dark:border-[#23273A]">
        <div className="flex items-center justify-between">
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#94A3B8]">
            Thanh toán &amp; VietQR
          </p>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
              isUnlocked
                ? 'bg-[#ECFDF3] text-[#15803D] dark:bg-[#14532D]/40 dark:text-[#86EFAC]'
                : 'bg-[#F2F4F7] text-[#344054] dark:bg-[#1D2130] dark:text-[#CBD5E1]'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                isUnlocked ? 'bg-[#15803D]' : 'bg-[#64748B]'
              }`}
            />
            {isUnlocked ? 'Đã thu đủ' : 'Chờ thanh toán'}
          </span>
        </div>

        <div className="space-y-1.5 text-[12.5px]">
          {hasExtraOrPartial && (
            <>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#64748B] dark:text-[#94A3B8]">Hợp đồng gốc</span>
                <span className="shrink-0 whitespace-nowrap font-mono text-[#334155] dark:text-[#CBD5E1]">
                  {formatVnd(deal.baseAmount)}
                </span>
              </div>
              {Number(deal.extraAmount || 0) > 0 && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#64748B] dark:text-[#94A3B8]">Phát sinh</span>
                  <span className="shrink-0 whitespace-nowrap font-mono text-[#111318] dark:text-[#F8FAFC]">
                    +{formatVnd(deal.extraAmount || 0)}
                  </span>
                </div>
              )}
              {deal.paidAmount > 0 && (
                <div className="flex items-center justify-between gap-2 text-[#15803D] dark:text-[#86EFAC]">
                  <span>Đã nhận</span>
                  <span className="shrink-0 whitespace-nowrap font-mono font-medium">
                    {formatVnd(deal.paidAmount)}
                  </span>
                </div>
              )}
            </>
          )}

          <div
            className={`flex items-center justify-between gap-2 font-semibold text-[#0F172A] dark:text-[#F8FAFC] ${
              hasExtraOrPartial ? 'border-t border-[#F1F5F9] pt-2 dark:border-[#23273A]' : ''
            }`}
          >
            <span>Còn phải thu</span>
            <span className="shrink-0 whitespace-nowrap font-mono text-sm">
              {formatVnd(deal.remainingAmount)}
            </span>
          </div>
          <div className="flex items-center justify-between pt-0.5">
            <span className="text-[#64748B] dark:text-[#94A3B8]">Mã chuyển khoản</span>
            <span className="font-mono font-bold text-[#0F172A] dark:text-[#F8FAFC]">
              {deal.paymentCode}
            </span>
          </div>
        </div>

        {!isUnlocked ? (
          <div className="space-y-2.5 rounded-xl border border-[#E2E8F0] bg-[#FAFBFD] p-3 dark:border-[#23273A] dark:bg-[#11131B]">
            {qrSrc && (
              <div>
                <button
                  type="button"
                  onClick={() => setShowQrPreview((v) => !v)}
                  className="text-[11.5px] font-medium text-[#111318] underline underline-offset-4 dark:text-[#93C5FD]"
                >
                  {showQrPreview ? 'Ẩn mã QR nhận tiền' : 'Xem mã QR khách quét'}
                </button>
                {showQrPreview && (
                  <div className="mt-2 flex justify-center rounded-lg border border-[#E2E8F0] bg-white p-2">
                    <img
                      src={qrSrc}
                      alt="QR phòng"
                      className="h-32 w-32 object-contain"
                    />
                  </div>
                )}
              </div>
            )}

            <input
              type="text"
              value={bankRefInput}
              onChange={(e) => setBankRefInput(e.target.value)}
              placeholder="Mã GD ngân hàng (tùy chọn)"
              className="w-full rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 font-mono text-xs text-[#0F172A] outline-none focus:border-[#2563EB] dark:border-[#23273A] dark:bg-[#151824] dark:text-[#F8FAFC]"
            />

            <button
              type="button"
              onClick={handleConfirmDirectBankReceipt}
              disabled={confirmingReceipt}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#111318] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#262932] disabled:opacity-50 dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8]"
            >
              {confirmingReceipt ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Unlock className="h-3.5 w-3.5" />
              )}
              <span>Xác nhận đã thu • Mở tệp gốc</span>
            </button>
          </div>
        ) : (
          <div className="rounded-xl border border-[#BBF7D0] bg-[#ECFDF3] p-3 text-xs text-[#15803D] dark:border-[#14532D] dark:bg-[#14532D]/30 dark:text-[#86EFAC]">
            Đã thanh toán đủ 100% và mở khóa toàn bộ tệp gốc.
          </div>
        )}
      </div>
    </aside>
  );
}
