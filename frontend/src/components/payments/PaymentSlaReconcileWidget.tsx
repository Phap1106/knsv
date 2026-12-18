'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  Clock,
  ImagePlus,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { apiFetch } from '@/lib/http';

interface PaymentSlaReconcileWidgetProps {
  roomCode: string;
  roomToken: string;
  paymentCode: string;
  remainingAmount: number;
  clientTransferNotifiedAt?: string | null;
  onUnlockedOrUpdated: () => Promise<void> | void;
}

export default function PaymentSlaReconcileWidget({
  roomCode,
  roomToken,
  paymentCode,
  remainingAmount,
  clientTransferNotifiedAt,
  onUnlockedOrUpdated,
}: PaymentSlaReconcileWidgetProps) {
  const [expanded, setExpanded] = useState(false);
  const [bankRefCode, setBankRefCode] = useState('');
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [checking, setChecking] = useState(false);
  const [claim, setClaim] = useState<any>(null);
  const [errText, setErrText] = useState('');

  const fetchLatestClaim = useCallback(async () => {
    try {
      const res = await apiFetch<any>(
        `/api/public/rooms/${roomCode}/payment-claims/latest`,
        { headers: { 'x-room-token': roomToken } },
      );
      if (res?.claim) {
        setClaim(res.claim);
        if (res.claim.reconciliationStatus === 'MATCHED_AUTO_UNLOCKED') {
          await onUnlockedOrUpdated();
        }
      }
    } catch {
      // silent
    }
  }, [roomCode, roomToken, onUnlockedOrUpdated]);

  useEffect(() => {
    if (clientTransferNotifiedAt) {
      fetchLatestClaim();
    }
  }, [clientTransferNotifiedAt, fetchLatestClaim]);

  const handleSubmitClaim = async () => {
    setSubmitting(true);
    setErrText('');
    try {
      const fd = new FormData();
      fd.append('claimedAmount', String(remainingAmount));
      if (bankRefCode.trim()) fd.append('bankRefCode', bankRefCode.trim());
      fd.append('transferNoteRaw', `${paymentCode} ${bankRefCode.trim()}`.trim());
      if (receiptFile) fd.append('receipt', receiptFile);

      const res = await apiFetch<any>(
        `/api/public/rooms/${roomCode}/payment-claims`,
        {
          method: 'POST',
          headers: { 'x-room-token': roomToken },
          body: fd,
        },
      );
      setClaim(res);
      setExpanded(false);
      await onUnlockedOrUpdated();
    } catch (err: any) {
      setErrText(err.message || 'Không thể gửi thông tin đối soát');
    } finally {
      setSubmitting(false);
    }
  };

  const handleManualCheckNow = async () => {
    setChecking(true);
    try {
      await fetchLatestClaim();
      await onUnlockedOrUpdated();
    } finally {
      setChecking(false);
    }
  };

  const minsLeft = claim
    ? Math.max(0, Math.ceil(Number(claim.slaRemainingSeconds || 0) / 60))
    : 15;

  return (
    <div className="mt-3 border-t border-[#EAECF0] pt-3 text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="font-medium text-[#344054]">
          Đối soát mã giao dịch (&lt; 15 phút)
        </span>

        {!claim ? (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="font-medium text-[#111318] underline underline-offset-4"
          >
            {expanded ? 'Thu gọn' : 'Nhập mã GD / Biên lai'}
          </button>
        ) : (
          <button
            type="button"
            onClick={handleManualCheckNow}
            disabled={checking}
            className="inline-flex items-center gap-1 font-medium text-[#344054] hover:text-[#111318]"
          >
            <RefreshCw className={`h-3 w-3 ${checking ? 'animate-spin' : ''}`} />
            <span>Kiểm tra lại</span>
          </button>
        )}
      </div>

      {claim && (
        <div className="mt-2 text-[11.5px]">
          {claim.reconciliationStatus === 'REJECTED_FAKE_OR_INVALID' ? (
            <div className="flex items-start gap-2 rounded-md border border-[#FECACA] bg-[#FEF2F2] p-2.5 text-[#991B1B]">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{claim.forensicSummary}</span>
            </div>
          ) : claim.reconciliationStatus === 'INTERBANK_DELAY_GRACE' ? (
            <div className="rounded-md border border-[#EAECF0] bg-[#F8F9FB] p-2.5 text-[#344054]">
              <strong>Đang chờ đồng bộ liên ngân hàng:</strong> Hệ thống tự động kiểm tra định kỳ và mở khóa ngay khi giao dịch hoàn tất.
            </div>
          ) : claim.reconciliationStatus === 'MATCHED_AUTO_UNLOCKED' ? (
            <div className="flex items-center gap-1.5 font-medium text-[#111318]">
              <Check className="h-3.5 w-3.5" />
              <span>Đã xác thực giao dịch và mở khóa tệp gốc.</span>
            </div>
          ) : (
            <div className="flex items-center justify-between rounded-md bg-[#F8F9FB] px-2.5 py-2 text-[#475467]">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-[#667085]" />
                <span>
                  {claim.reconciliationStatus === 'MANUAL_SLA_BREACHED'
                    ? 'Đã quá 15 phút — Đã gửi cảnh báo SLA tới Chủ phòng'
                    : `Đang đối soát tự động (còn ~${minsLeft} phút)`}
                </span>
              </span>
              <span className="font-mono text-[10.5px] text-[#667085]">
                #{claim.pollAttempts}
              </span>
            </div>
          )}
        </div>
      )}

      {expanded && (
        <div className="mt-2.5 space-y-2">
          <input
            type="text"
            value={bankRefCode}
            onChange={(e) => setBankRefCode(e.target.value)}
            placeholder="Mã giao dịch ngân hàng (VD: FT2635099881)"
            className="w-full rounded-md border border-[#D0D5DD] bg-white px-2.5 py-1.5 font-mono text-xs text-[#111318] outline-none focus:border-[#111318]"
          />

          <label className="flex cursor-pointer items-center justify-between rounded-md border border-[#D0D5DD] bg-white px-2.5 py-1.5 text-[11px] text-[#475467] hover:bg-[#F9FAFB]">
            <span className="inline-flex items-center gap-1.5 truncate">
              <ImagePlus className="h-3.5 w-3.5 text-[#667085]" />
              <span className="truncate">
                {receiptFile ? receiptFile.name : 'Đính kèm ảnh biên lai (tùy chọn)'}
              </span>
            </span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => setReceiptFile(e.target.files?.[0] || null)}
            />
          </label>

          {errText && <p className="text-[11px] text-[#B42318]">{errText}</p>}

          <button
            type="button"
            onClick={handleSubmitClaim}
            disabled={submitting}
            className="flex w-full items-center justify-center gap-1.5 rounded-md bg-[#111318] px-3 py-2 text-xs font-semibold text-white hover:bg-[#262932] disabled:opacity-50"
          >
            {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>Xác thực mã giao dịch</span>
          </button>
        </div>
      )}
    </div>
  );
}
