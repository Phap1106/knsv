'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Clock, Loader2, RefreshCw, Search, ShieldCheck, Trash2, X } from 'lucide-react';

const DEFAULT_ORDER_TTL_MS = 15 * 60 * 1000;

export function useUpgradeOrderCountdown15m(
  order: {
    upgradeCode: string;
    status: string;
    expiresAt?: string | Date | null;
    createdAt?: string | Date | null;
  } | null,
  onExpired: (upgradeCode: string) => void,
) {
  const expiredCodeRef = useRef<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(15 * 60);

  useEffect(() => {
    if (!order || order.status !== 'PENDING') return;
    const targetMs = order.expiresAt
      ? new Date(order.expiresAt).getTime()
      : order.createdAt
        ? new Date(order.createdAt).getTime() + DEFAULT_ORDER_TTL_MS
        : Date.now() + DEFAULT_ORDER_TTL_MS;

    const tick = () => {
      const rem = Math.max(0, Math.ceil((targetMs - Date.now()) / 1000));
      setSecondsLeft(rem);
      if (rem <= 0 && expiredCodeRef.current !== order.upgradeCode) {
        expiredCodeRef.current = order.upgradeCode;
        onExpired(order.upgradeCode);
      }
    };

    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [onExpired, order?.createdAt, order?.expiresAt, order?.status, order?.upgradeCode]);

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');
  return { secondsLeft, formattedTime: `${mm}:${ss}` };
}

export function UpgradeCountdown15mBadge({
  formattedTime,
  secondsLeft,
  cancelling,
  onCancelNow,
}: {
  formattedTime: string;
  secondsLeft: number;
  cancelling: boolean;
  onCancelNow: () => void;
}) {
  const urgent = secondsLeft <= 120;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-xs font-semibold ${
          urgent
            ? 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]'
            : 'border-[#FED7AA] bg-[#FFF7ED] text-[#9A3412]'
        }`}
      >
        <Clock className="h-3.5 w-3.5" />
        <span>Tự hủy sau {formattedTime} (15p)</span>
      </span>
      <button
        type="button"
        onClick={onCancelNow}
        disabled={cancelling}
        title="Hủy và xóa đơn nháp này khỏi hệ thống"
        className="inline-flex items-center gap-1 rounded-lg border border-[#E5E2DA] bg-[#FAF9F6] px-2.5 py-1 text-[11px] font-medium text-[#5C5952] transition hover:border-[#FCA5A5] hover:bg-[#FEF2F2] hover:text-[#B91C1C] disabled:opacity-50"
      >
        {cancelling ? (
          <Loader2 className="h-3 w-3 animate-spin" />
        ) : (
          <Trash2 className="h-3 w-3" />
        )}
        <span>Hủy đơn</span>
      </button>
    </div>
  );
}

export function UpgradeAutoCloseSuccessCard({
  planTier,
  upgradeCode,
  secondsLeft,
  onCloseNow,
}: {
  planTier: string;
  upgradeCode: string;
  secondsLeft: number;
  onCloseNow: () => void;
}) {
  return (
    <div
      role="status"
      className="rounded-2xl border-2 border-[#16A34A] bg-[#F0FDF4] p-6 text-center shadow-lg"
    >
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#DCFCE7] text-[#15803D] ring-4 ring-[#BBF7D0]/60">
        <ShieldCheck className="h-8 w-8" />
      </div>
      <h3 className="mt-3.5 text-lg font-bold text-[#14532D]">
        Thanh toán thành công! Đã mở khóa gói {planTier}
      </h3>
      <p className="mt-1 text-xs leading-relaxed text-[#166534]">
        Mã đơn <strong className="font-mono">{upgradeCode}</strong> đã được SePay xác thực.
        Tài khoản của bạn đã nâng cấp không giới hạn trong 30 ngày.
      </p>
      <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1 text-[11.5px] font-semibold text-[#15803D] ring-1 ring-[#BBF7D0]">
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
        <span>
          Tự động đóng thông báo và đồng bộ trang sau {secondsLeft}s...
        </span>
      </p>
      <div className="mt-3 flex justify-center">
        <button
          type="button"
          onClick={onCloseNow}
          className="rounded-lg bg-[#15803D] px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-[#166534]"
        >
          Đóng &amp; Đồng bộ ngay
        </button>
      </div>
    </div>
  );
}

export function UpgradeManualCodeCheckBox({
  manualCode,
  onChangeCode,
  checkingNow,
  onSubmitCheck,
  syncNotice,
  onDismissNotice,
}: {
  manualCode: string;
  onChangeCode: (val: string) => void;
  checkingNow: boolean;
  onSubmitCheck: () => void;
  syncNotice: { tone: 'info' | 'warning' | 'error'; text: string } | null;
  onDismissNotice: () => void;
}) {
  return (
    <div className="paper-card rounded-2xl border border-[#E5E2DA] bg-white p-4 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-[#141413]">
            Kiểm tra &amp; Mở khóa gói bằng Mã chuyển khoản SePay
          </p>
          <p className="mt-0.5 text-[11.5px] text-[#6E6B63]">
            Nhập mã đơn (<code className="font-mono">UPGxxxxxx</code>) hoặc mã giao dịch chuyển khoản để hệ thống gọi trực tiếp API SePay đối soát và kích hoạt gói.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSubmitCheck();
          }}
          className="flex w-full items-center gap-2 sm:w-auto"
        >
          <div className="relative flex-1 sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#7A766D]" />
            <input
              type="text"
              value={manualCode}
              onChange={(e) => onChangeCode(e.target.value)}
              placeholder="VD: UPG123456 hoặc mã GD..."
              aria-label="Mã chuyển khoản cần kiểm tra"
              className="w-full rounded-xl border border-[#D2CEC3] bg-[#FAF9F6] py-2 pl-8 pr-3 font-mono text-xs text-[#141413] outline-none focus:border-[#141413] focus:bg-white"
            />
          </div>
          <button
            type="submit"
            disabled={checkingNow || !manualCode.trim()}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#2563EB] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#1D4ED8] disabled:opacity-50"
          >
            {checkingNow ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            <span>Kiểm tra API</span>
          </button>
        </form>
      </div>

      {syncNotice && (
        <div
          className={`mt-3 flex items-start justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
            syncNotice.tone === 'error'
              ? 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
              : syncNotice.tone === 'warning'
                ? 'border-[#FED7AA] bg-[#FFF7ED] text-[#9A3412]'
                : 'border-[#BFDBFE] bg-[#EFF6FF] text-[#1E40AF]'
          }`}
        >
          <span>{syncNotice.text}</span>
          <button
            type="button"
            onClick={onDismissNotice}
            aria-label="Đóng thông báo đối soát"
            className="shrink-0 opacity-70 hover:opacity-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
