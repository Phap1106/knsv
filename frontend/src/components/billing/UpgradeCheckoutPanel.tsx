'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, Check, CheckCircle2, Copy, ExternalLink, Loader2, QrCode, RefreshCw, X } from 'lucide-react';
import {
  UpgradeAutoCloseSuccessCard,
  UpgradeCountdown15mBadge,
  UpgradeManualCodeCheckBox,
  useUpgradeOrderCountdown15m,
} from './UpgradeManualCheckAndSuccess';
import { apiFetch } from '@/lib/http';
import { formatVnd } from '@/lib/format';
import { updateCachedUser } from '@/lib/session';
import { closeSePayPopup, SePayPgCheckoutInit, submitSePayPgCheckoutForm } from '@/lib/sepay-pg.util';

export const SEPAY_POLL_INTERVAL_MS = 5000;
const SEPAY_MAX_POLL_MS = 15 * 60 * 1000;
const SUCCESS_AUTO_CLOSE_SEC = 3;

export interface ActiveUpgradeOrderView {
  id?: string;
  upgradeCode: string;
  targetPlan: 'PRO' | 'STUDIO' | string;
  amount: number;
  status: string;
  createdAt?: string | Date | null;
  expiresAt?: string | Date | null;
  vietQrUrl?: string;
  sepayPg?: SePayPgCheckoutInit | null;
}

interface UpgradeCheckoutPanelProps {
  activeOrder: ActiveUpgradeOrderView | null;
  sepayPgEnabled?: boolean;
  platformBank?: { bankShortName: string; bankAccountNo: string; bankAccountName: string } | null;
  sepayPopupRef?: React.MutableRefObject<Window | null>;
  compact?: boolean;
  onOrderCompleted: (planTier: string) => Promise<void> | void;
  onOrderCancelled?: (message: string) => Promise<void> | void;
  onDismissOrder?: () => void;
}

export default function UpgradeCheckoutPanel({
  activeOrder,
  sepayPgEnabled = false,
  platformBank,
  sepayPopupRef,
  compact = false,
  onOrderCompleted,
  onOrderCancelled,
  onDismissOrder,
}: UpgradeCheckoutPanelProps) {
  const router = useRouter();
  const localPopupRef = useRef<Window | null>(null);
  const popupHolder = sepayPopupRef || localPopupRef;
  const pollStartedRef = useRef<number>(0);
  const completedOnceRef = useRef<string | null>(null);

  const [manualCode, setManualCode] = useState(activeOrder?.upgradeCode || '');
  const [checkingNow, setCheckingNow] = useState(false);
  const [cancellingOrder, setCancellingOrder] = useState(false);
  const [reopeningPg, setReopeningPg] = useState(false);
  const [copiedField, setCopiedField] = useState<'CODE' | 'AMOUNT' | null>(null);
  const [syncNotice, setSyncNotice] = useState<{ tone: 'info' | 'warning' | 'error'; text: string } | null>(null);
  const [autoCloseModal, setAutoCloseModal] = useState<{ planTier: string; upgradeCode: string; secondsLeft: number } | null>(null);

  const cancelAndPurgeDraftOrder = useCallback(
    async (code: string, reasonMessage: string) => {
      closeSePayPopup(popupHolder.current);
      popupHolder.current = null;
      setCancellingOrder(true);
      try {
        await apiFetch<any>(
          `/api/billing/upgrade-orders/${encodeURIComponent(code)}/cancel`,
          { method: 'POST' },
        );
      } catch {
        // Đơn có thể đã được dọn bởi tiến trình nền 15 phút
      } finally {
        setCancellingOrder(false);
      }
      setSyncNotice({ tone: 'warning', text: reasonMessage });
      if (onOrderCancelled) {
        await onOrderCancelled(reasonMessage);
      } else if (onDismissOrder) {
        onDismissOrder();
      }
    },
    [onDismissOrder, onOrderCancelled, popupHolder],
  );

  const handleCountdownExpired = useCallback(
    (expiredCode: string) => {
      void cancelAndPurgeDraftOrder(
        expiredCode,
        `Đơn ${expiredCode} đã quá 15 phút chưa thanh toán và tự động hủy để tránh tồn đọng Database. Bạn có thể tạo đơn mới khi cần.`,
      );
    },
    [cancelAndPurgeDraftOrder],
  );

  const { secondsLeft: ttlSecondsLeft, formattedTime: ttlFormatted } =
    useUpgradeOrderCountdown15m(activeOrder, handleCountdownExpired);

  const finalizeUpgradeSuccess = useCallback(
    async (planTier: string, upgradeCode: string, updatedUser?: any) => {
      if (completedOnceRef.current === upgradeCode) return;
      completedOnceRef.current = upgradeCode;

      closeSePayPopup(popupHolder.current);
      popupHolder.current = null;

      if (updatedUser) {
        updateCachedUser(updatedUser);
      } else {
        try {
          const freshMe = await apiFetch<any>('/api/users/me');
          if (freshMe) updateCachedUser(freshMe);
        } catch {
          // ignore
        }
      }

      setSyncNotice(null);
      setAutoCloseModal({
        planTier,
        upgradeCode,
        secondsLeft: SUCCESS_AUTO_CLOSE_SEC,
      });
    },
    [popupHolder],
  );

  useEffect(() => {
    if (!autoCloseModal) return;
    if (autoCloseModal.secondsLeft <= 0) {
      const targetPlan = autoCloseModal.planTier;
      setAutoCloseModal(null);
      Promise.resolve(onOrderCompleted(targetPlan)).finally(() => {
        router.refresh();
      });
      return;
    }

    const t = window.setTimeout(() => {
      setAutoCloseModal((prev) =>
        prev ? { ...prev, secondsLeft: prev.secondsLeft - 1 } : null,
      );
    }, 1000);
    return () => window.clearTimeout(t);
  }, [autoCloseModal, onOrderCompleted, router]);

  const verifyOrderViaSepayApi = useCallback(
    async (codeToVerify: string, options?: { silent?: boolean }) => {
      const clean = codeToVerify.trim();
      if (!clean) return;
      const silent = Boolean(options?.silent);
      if (!silent) setCheckingNow(true);

      try {
        const res = await apiFetch<any>('/api/billing/upgrade-orders/sync', {
          method: 'POST',
          body: JSON.stringify({
            upgradeCode: activeOrder?.upgradeCode,
            transferCode: clean,
          }),
        });

        if (res?.user) updateCachedUser(res.user);

        if (res?.status === 'PAID' || res?.upgraded) {
          await finalizeUpgradeSuccess(
            res.targetPlan || activeOrder?.targetPlan || 'PRO',
            res.upgradeCode || clean,
            res.user,
          );
          return;
        }

        if (res?.status === 'CANCELLED') {
          await cancelAndPurgeDraftOrder(
            res.upgradeCode || clean,
            res?.message || `Đơn ${clean} đã quá hạn 15 phút và tự động hủy.`,
          );
          return;
        }

        if (!silent) {
          setSyncNotice({
            tone: 'info',
            text:
              res?.message ||
              `Chưa ghi nhận giao dịch hoàn tất cho mã "${clean}" trên SePay. Hệ thống vẫn tự động kiểm tra mỗi 5 giây.`,
          });
        }
      } catch (err: any) {
        if (!silent) {
          setSyncNotice({
            tone: 'error',
            text:
              err?.message ||
              'Không thể đối soát mã chuyển khoản lúc này. Vui lòng kiểm tra lại mã đơn.',
          });
        }
      } finally {
        if (!silent) setCheckingNow(false);
      }
    },
    [activeOrder?.targetPlan, activeOrder?.upgradeCode, cancelAndPurgeDraftOrder, finalizeUpgradeSuccess],
  );

  useEffect(() => {
    if (activeOrder?.upgradeCode) {
      setManualCode(activeOrder.upgradeCode);
      pollStartedRef.current = Date.now();
    }
  }, [activeOrder?.upgradeCode]);

  useEffect(() => {
    if (!activeOrder || activeOrder.status !== 'PENDING' || Boolean(autoCloseModal)) {
      return;
    }
    if (!pollStartedRef.current) pollStartedRef.current = Date.now();

    const code = activeOrder.upgradeCode;
    const interval = window.setInterval(() => {
      if (Date.now() - pollStartedRef.current >= SEPAY_MAX_POLL_MS) {
        window.clearInterval(interval);
        return;
      }
      void verifyOrderViaSepayApi(code, { silent: true });
    }, SEPAY_POLL_INTERVAL_MS);

    const onWindowFocus = () => void verifyOrderViaSepayApi(code, { silent: true });
    window.addEventListener('focus', onWindowFocus);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', onWindowFocus);
    };
  }, [activeOrder, autoCloseModal, verifyOrderViaSepayApi]);

  const handleOpenSepayGatewayPopup = async () => {
    if (!activeOrder) return;
    if (activeOrder.sepayPg?.enabled) {
      closeSePayPopup(popupHolder.current);
      popupHolder.current = submitSePayPgCheckoutForm(activeOrder.sepayPg, { openInPopup: true });
      return;
    }
    setReopeningPg(true);
    try {
      const res = await apiFetch<any>(
        `/api/billing/upgrade-orders/${encodeURIComponent(activeOrder.upgradeCode)}/checkout`,
        {
          method: 'POST',
          body: JSON.stringify({ returnPath: '/dashboard/billing' }),
        },
      );
      if (res?.sepayPg?.enabled) {
        closeSePayPopup(popupHolder.current);
        popupHolder.current = submitSePayPgCheckoutForm(res.sepayPg, { openInPopup: true });
      }
    } catch (err: any) {
      setSyncNotice({
        tone: 'error',
        text: err?.message || 'Không mở được cửa sổ cổng thanh toán SePay.',
      });
    } finally {
      setReopeningPg(false);
    }
  };

  const handleCopy = (value: string, field: 'CODE' | 'AMOUNT') => {
    navigator.clipboard.writeText(value);
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 1800);
  };

  const handleCloseSuccessNow = () => {
    if (!autoCloseModal) return;
    const plan = autoCloseModal.planTier;
    setAutoCloseModal(null);
    Promise.resolve(onOrderCompleted(plan)).finally(() => {
      router.refresh();
    });
  };

  if (autoCloseModal) {
    return (
      <UpgradeAutoCloseSuccessCard
        planTier={autoCloseModal.planTier}
        upgradeCode={autoCloseModal.upgradeCode}
        secondsLeft={autoCloseModal.secondsLeft}
        onCloseNow={handleCloseSuccessNow}
      />
    );
  }

  return (
    <div className="space-y-4">
      {activeOrder && activeOrder.status === 'PENDING' && (
        <div className="paper-sheet-elevated rounded-2xl border border-[#141413] bg-white p-5 ring-1 ring-[#141413] sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E2DA] pb-3.5">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#BBF7D0] bg-[#F0FDF4] px-3 py-1 text-xs font-semibold text-[#15803D]">
              <RefreshCw className="h-3.5 w-3.5 animate-spin" />
              <span>
                Đang tự động kiểm tra API SePay mỗi 5 giây cho mã{' '}
                <strong className="font-mono">{activeOrder.upgradeCode}</strong>
              </span>
            </div>

            <div className="flex items-center gap-2">
              <UpgradeCountdown15mBadge
                formattedTime={ttlFormatted}
                secondsLeft={ttlSecondsLeft}
                cancelling={cancellingOrder}
                onCancelNow={() =>
                  void cancelAndPurgeDraftOrder(
                    activeOrder.upgradeCode,
                    `Đã hủy và xóa đơn nháp ${activeOrder.upgradeCode} khỏi hệ thống.`,
                  )
                }
              />
              {onDismissOrder && (
                <button
                  type="button"
                  onClick={onDismissOrder}
                  aria-label="Thu gọn khung thanh toán"
                  className="rounded-lg p-1 text-[#7A766D] hover:bg-[#F5F3EE] hover:text-[#141413]"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          <div
            className={`mt-4 grid items-start gap-5 ${
              !compact &&
              !sepayPgEnabled &&
              !activeOrder.sepayPg?.enabled &&
              activeOrder.vietQrUrl
                ? 'md:grid-cols-[176px_1fr]'
                : ''
            }`}
          >
            {!compact &&
              !sepayPgEnabled &&
              !activeOrder.sepayPg?.enabled &&
              activeOrder.vietQrUrl && (
                <div className="mx-auto flex flex-col items-center rounded-xl border border-[#E5E2DA] bg-[#FAF9F6] p-2.5">
                  <img
                    src={activeOrder.vietQrUrl}
                    alt="Mã QR nâng cấp gói"
                    className="h-36 w-36 object-contain"
                  />
                  <span className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-[#5C5952]">
                    <QrCode className="h-3 w-3" />
                    VietQR
                  </span>
                </div>
              )}

            <div className="space-y-3">
              <div>
                <h3 className="font-editorial text-xl font-semibold text-[#141413] sm:text-2xl">
                  Thanh toán gói PactVault {activeOrder.targetPlan} (30 ngày không giới hạn)
                </h3>
                <p className="mt-0.5 text-xs text-[#5C5952]">
                  Quét mã QR trên cửa sổ <strong>SePay Payment Gateway</strong> vừa mở để nhận tiền và kích hoạt gói tự động chỉ sau <strong>2–5 giây</strong>.
                </p>
              </div>

              <div className="grid gap-2.5 rounded-xl border border-[#E5E2DA] bg-[#FAF9F6] p-3.5 text-xs sm:grid-cols-2">
                <div className="flex items-center justify-between gap-2 sm:justify-start">
                  <span className="text-[#5C5952]">Số tiền cần chuyển:</span>
                  <span className="inline-flex items-center gap-1.5 font-mono text-sm font-bold text-[#141413]">
                    {formatVnd(activeOrder.amount)}
                    <button
                      type="button"
                      onClick={() => handleCopy(String(activeOrder.amount), 'AMOUNT')}
                      title="Sao chép số tiền"
                      className="rounded p-0.5 text-[#6E6B63] hover:text-[#141413]"
                    >
                      {copiedField === 'AMOUNT' ? (
                        <Check className="h-3.5 w-3.5 text-[#15803D]" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 sm:justify-start">
                  <span className="text-[#5C5952]">Mã chuyển khoản:</span>
                  <span className="inline-flex items-center gap-1.5">
                    <code className="rounded border border-[#D2CEC3] bg-white px-2 py-0.5 font-mono text-xs font-bold text-[#141413]">
                      {activeOrder.upgradeCode}
                    </code>
                    <button
                      type="button"
                      onClick={() => handleCopy(activeOrder.upgradeCode, 'CODE')}
                      title="Sao chép mã chuyển khoản"
                      className="rounded p-0.5 text-[#6E6B63] hover:text-[#141413]"
                    >
                      {copiedField === 'CODE' ? (
                        <Check className="h-3.5 w-3.5 text-[#15803D]" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </span>
                </div>

                {platformBank && !sepayPgEnabled && !activeOrder.sepayPg?.enabled && (
                  <p className="text-[#5C5952] sm:col-span-2">
                    Tài khoản nhận:{' '}
                    <strong className="text-[#141413]">{platformBank.bankShortName}</strong> •{' '}
                    <span className="font-mono">{platformBank.bankAccountNo}</span> ({platformBank.bankAccountName})
                  </p>
                )}
              </div>

              <div
                role="note"
                className="flex items-start gap-2.5 rounded-xl border border-[#F59E0B]/45 bg-[#FFFBEB] p-3 text-xs leading-relaxed text-[#92400E]"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]" />
                <span>
                  <strong>Lưu ý quan trọng — Không chuyển khoản 2 lần:</strong> Tuyệt đối{' '}
                  <strong>không thực hiện chuyển khoản 2 lần liên tiếp</strong> trước khi hệ thống xác nhận để tránh bị trừ tiền trùng lặp. Vui lòng chờ{' '}
                  <strong>2–5 giây</strong> sau khi chuyển để hệ thống tự động gọi API SePay và mở khóa gói mới.
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleOpenSepayGatewayPopup}
                  disabled={reopeningPg}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#141413] px-4 py-2.5 text-xs font-semibold text-[#FAF9F6] transition hover:bg-[#2B2A27] disabled:opacity-50"
                >
                  {reopeningPg ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <ExternalLink className="h-3.5 w-3.5" />
                  )}
                  <span>Mở cổng thanh toán QR SePay</span>
                </button>

                <button
                  type="button"
                  onClick={() => void verifyOrderViaSepayApi(activeOrder.upgradeCode)}
                  disabled={checkingNow}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#141413] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#141413] transition hover:bg-[#F5F3EE] disabled:opacity-50"
                >
                  {checkingNow ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#15803D]" />
                  )}
                  <span>Tôi đã chuyển • Kiểm tra ngay</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <UpgradeManualCodeCheckBox
        manualCode={manualCode}
        onChangeCode={setManualCode}
        checkingNow={checkingNow}
        onSubmitCheck={() => void verifyOrderViaSepayApi(manualCode)}
        syncNotice={syncNotice}
        onDismissNotice={() => setSyncNotice(null)}
      />
    </div>
  );
}
