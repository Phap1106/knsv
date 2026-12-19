'use client';

import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Check, CheckCircle2, Loader2, RefreshCw, ShieldCheck, X } from 'lucide-react';
import WorkspaceShell from '@/components/layout/WorkspaceShell';
import UpgradeCheckoutPanel, { ActiveUpgradeOrderView } from '@/components/billing/UpgradeCheckoutPanel';
import { apiFetch } from '@/lib/http';
import { formatDateShort, formatVnd } from '@/lib/format';
import { updateCachedUser } from '@/lib/session';
import { closeSePayPopup, submitSePayPgCheckoutForm } from '@/lib/sepay-pg.util';
import { useUserAccountRealtime } from '@/lib/use-realtime';
import { UserProfile } from '@/lib/types';

function BillingQuotaInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackState = searchParams.get('upgrade');
  const callbackCode = searchParams.get('code');

  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<{
    user: UserProfile;
    plans: any[];
    sepayPgEnabled?: boolean;
    platformBank: { bankBin: string; bankShortName: string; bankAccountNo: string; bankAccountName: string };
    orders: any[];
  } | null>(null);

  const [creatingPlan, setCreatingPlan] = useState<'PRO' | 'STUDIO' | null>(null);
  const [activeOrder, setActiveOrder] = useState<ActiveUpgradeOrderView | null>(null);
  const [upgradeToastBanner, setUpgradeToastBanner] = useState<string | null>(null);
  const sepayPopupRef = useRef<Window | null>(null);

  const loadBilling = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<any>('/api/billing/quota');
      setOverview(res);
      if (res.user) updateCachedUser(res.user);
      const planPriceMap = new Map((res.plans || []).map((p: any) => [p.id, Number(p.priceVnd)]));
      const pending = (res.orders || []).find(
        (o: any) => o.status === 'PENDING' && planPriceMap.get(o.targetPlan) === Number(o.amount),
      );
      setActiveOrder((prev) => {
        if (prev) {
          const m = (res.orders || []).find((o: any) => o.upgradeCode === prev.upgradeCode);
          return !m || m.status !== 'PENDING' ? pending || null : { ...prev, ...m, sepayPg: prev.sepayPg };
        }
        return pending || null;
      });
    } catch {
      // handled by WorkspaceShell
    } finally {
      setLoading(false);
    }
  }, []);

  // Xử lý callback khi SePay Payment Gateway redirect về ?upgrade=success&code=UPGxxxxxx
  useEffect(() => {
    if (callbackCode) {
      apiFetch<any>('/api/billing/upgrade-orders/sync', {
        method: 'POST',
        body: JSON.stringify({
          upgradeCode: callbackCode,
          transferCode: callbackCode,
          callbackHint: callbackState || undefined,
        }),
      })
        .then((res) => {
          if (res?.user) updateCachedUser(res.user);
          if (res?.status === 'PAID' || res?.upgraded) {
            setActiveOrder(null);
            setUpgradeToastBanner(
              `Thanh toán thành công đơn ${callbackCode}! Tài khoản đã được đồng bộ lên gói ${res.targetPlan} không giới hạn.`,
            );
          }
        })
        .catch(() => null)
        .finally(() => {
          if (typeof window !== 'undefined' && window.opener && !window.opener.closed) {
            window.close();
            return;
          }
          router.replace('/dashboard/billing');
          void loadBilling();
          router.refresh();
        });
      return;
    }
    void loadBilling();
  }, [callbackCode, callbackState, loadBilling, router]);

  useEffect(() => {
    return () => closeSePayPopup(sepayPopupRef.current);
  }, []);

  // Thông báo thành công tự đóng sau 4.5 giây
  useEffect(() => {
    if (!upgradeToastBanner) return;
    const timer = window.setTimeout(() => setUpgradeToastBanner(null), 4500);
    return () => window.clearTimeout(timer);
  }, [upgradeToastBanner]);

  const handleOrderCompleted = useCallback(
    async (planTier: string) => {
      closeSePayPopup(sepayPopupRef.current);
      sepayPopupRef.current = null;
      setActiveOrder(null);
      setUpgradeToastBanner(
        `Đã kích hoạt thành công gói PactVault ${planTier} (30 ngày không giới hạn) và đồng bộ hạn mức mới!`,
      );
      await loadBilling();
      router.refresh();
    },
    [loadBilling, router],
  );

  useUserAccountRealtime(overview?.user?.id, (evt) => {
    void handleOrderCompleted(evt.planTier || 'PRO');
  });

  const handleCreateOrder = async (targetPlan: 'PRO' | 'STUDIO') => {
    setCreatingPlan(targetPlan);
    try {
      const res = await apiFetch<any>('/api/billing/upgrade-orders', {
        method: 'POST',
        body: JSON.stringify({ targetPlan, returnPath: '/dashboard/billing' }),
      });

      const nextOrder: ActiveUpgradeOrderView = {
        ...res.order,
        vietQrUrl: res.vietQrUrl,
        sepayPg: res.sepayPg || null,
      };
      setActiveOrder(nextOrder);

      if (res.sepayPg?.enabled) {
        closeSePayPopup(sepayPopupRef.current);
        sepayPopupRef.current = submitSePayPgCheckoutForm(res.sepayPg, {
          openInPopup: true,
        });
      }
      await loadBilling();
    } finally {
      setCreatingPlan(null);
    }
  };

  const handleResumeExistingOrder = async (ord: any) => {
    try {
      const res = await apiFetch<any>(
        `/api/billing/upgrade-orders/${encodeURIComponent(ord.upgradeCode)}/checkout`,
        {
          method: 'POST',
          body: JSON.stringify({ returnPath: '/dashboard/billing' }),
        },
      );
      const nextOrder: ActiveUpgradeOrderView = {
        ...ord,
        sepayPg: res.sepayPg || null,
      };
      setActiveOrder(nextOrder);
      if (res.sepayPg?.enabled) {
        closeSePayPopup(sepayPopupRef.current);
        sepayPopupRef.current = submitSePayPgCheckoutForm(res.sepayPg, {
          openInPopup: true,
        });
      }
    } catch {
      setActiveOrder(ord);
    }
  };

  const user = overview?.user;
  const roomsUsed = user?.quota.roomsCreatedCount ?? 0;
  const roomsLimit = user?.quota.freeRoomsLimit ?? 2;
  const aiUsed = user?.quota.aiCallsUsedCount ?? 0;
  const aiLimit = user?.quota.freeAiLimit ?? 5;

  return (
    <WorkspaceShell
      title="Gói cước & Hạn mức"
      subtitle="Theo dõi hạn mức tài khoản và nâng cấp gói không giới hạn qua cổng thanh toán SePay (tự động mở gói sau 2–5 giây)"
      actions={
        <button
          onClick={() => {
            void loadBilling();
            router.refresh();
          }}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#D2CEC3] bg-white px-3 py-1.5 text-xs font-medium text-[#141413] hover:bg-[#F5F3EE]"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Làm mới trạng thái</span>
        </button>
      }
    >
      {upgradeToastBanner && (
        <div
          role="status"
          className="mb-6 flex items-center justify-between gap-2.5 rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] px-4 py-3.5 text-xs font-medium text-[#15803D] shadow-sm"
        >
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{upgradeToastBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setUpgradeToastBanner(null)}
            aria-label="Đóng thông báo nâng cấp"
            className="rounded p-1 text-[#15803D]/75 hover:bg-[#DCFCE7] hover:text-[#15803D]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {loading && !overview ? (
        <div className="paper-card rounded-2xl p-10 text-center text-xs text-[#7A766D]">
          Đang tải thông tin gói cước và hạn mức...
        </div>
      ) : (
        <div className="space-y-6 sm:space-y-8">
          <div className="paper-card mobile-flat-card rounded-2xl py-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E2DA] pb-5">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-[0.07em] text-[#7A766D]">
                  Trạng thái tài khoản PactVault
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-2.5">
                  <h2 className="whitespace-nowrap font-editorial text-xl text-[#141413] sm:text-2xl">
                    {user?.planTier === 'STUDIO'
                      ? 'Gói Studio & Agency'
                      : user?.planTier === 'PRO'
                        ? 'Gói Freelancer Pro'
                        : 'Gói Starter'}
                  </h2>
                  {user?.isUnlimited ? (
                    <span className="whitespace-nowrap rounded-md bg-[#F0FDF4] px-2.5 py-0.5 text-xs font-semibold text-[#15803D]">
                      {user?.planSource === 'ADMIN_GRANT'
                        ? 'Admin cấp miễn phí • Không giới hạn'
                        : 'Không giới hạn lượt dùng'}
                    </span>
                  ) : (
                    <span className="whitespace-nowrap rounded-md bg-[#F5F3EE] px-2.5 py-0.5 font-mono text-xs text-[#5C5952]">
                      Giới hạn lượt miễn phí
                    </span>
                  )}
                </div>
                {user?.isUnlimited && user?.planSource === 'ADMIN_GRANT' && (
                  <p className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-[#FFF7ED] px-3 py-1.5 text-xs text-[#9A3412]">
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      <strong>Thông báo tài khoản:</strong> Bạn đang sử dụng Gói {user.planTier} do Quản trị viên cấp miễn phí
                      {user.planGrantNote ? ` (${user.planGrantNote})` : ''}. Gói này không phát sinh phí thanh toán.
                    </span>
                  </p>
                )}
              </div>

              {user?.planExpiresAt && user.isUnlimited && (
                <div className="text-xs text-[#5C5952]">
                  Hiệu lực tới ngày:{' '}
                  <strong className="font-mono text-[#141413]">
                    {formatDateShort(user.planExpiresAt)}
                  </strong>
                </div>
              )}
            </div>

            <div className="mt-5 grid gap-6 sm:grid-cols-2">
              {[
                {
                  label: 'Số lượng Phòng giao dịch đã khởi tạo',
                  used: roomsUsed,
                  limit: roomsLimit,
                  unit: 'phòng',
                },
                {
                  label: 'Số lượt gọi AI cấu trúc & đối chiếu phạm vi',
                  used: aiUsed,
                  limit: aiLimit,
                  unit: 'lượt',
                },
              ].map((meter) => (
                <div
                  key={meter.label}
                  className="rounded-xl border border-[#E5E2DA] bg-[#FAF9F6] p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-[#4A4843]">{meter.label}</span>
                    <span className="shrink-0 whitespace-nowrap font-mono font-semibold text-[#141413]">
                      {user?.isUnlimited
                        ? `${meter.used} ${meter.unit} (Không giới hạn)`
                        : `${meter.used} / ${meter.limit} ${meter.unit} miễn phí`}
                    </span>
                  </div>
                  {!user?.isUnlimited && (
                    <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[#E5E2DA]">
                      <div
                        className={`h-full rounded-full ${
                          meter.used >= meter.limit ? 'bg-[#B45309]' : 'bg-[#141413]'
                        }`}
                        style={{
                          width: `${Math.min(
                            100,
                            (meter.used / Math.max(1, meter.limit)) * 100,
                          )}%`,
                        }}
                      />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Khung thanh toán SePay PG tự động quét 5s + Đối soát Mã chuyển khoản + Cảnh báo không chuyển 2 lần */}
          <UpgradeCheckoutPanel
            activeOrder={activeOrder}
            sepayPgEnabled={Boolean(overview?.sepayPgEnabled)}
            platformBank={overview?.platformBank || null}
            sepayPopupRef={sepayPopupRef}
            onOrderCompleted={handleOrderCompleted}
            onOrderCancelled={async () => {
              setActiveOrder(null);
              await loadBilling();
            }}
            onDismissOrder={() => setActiveOrder(null)}
          />

          <div className="grid gap-6 lg:grid-cols-3">
            {(overview?.plans || []).map((plan: any) => {
              const isCurrent = user?.planTier === plan.id;
              const isPro = plan.id === 'PRO';
              return (
                <div
                  key={plan.id}
                  className={`flex flex-col justify-between rounded-2xl p-6 ${
                    isPro
                      ? 'paper-sheet-elevated border-[#141413] ring-1 ring-[#141413]'
                      : 'paper-card'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="whitespace-nowrap text-lg font-semibold text-[#141413]">
                        {plan.name}
                      </h3>
                      {isCurrent && (
                        <span className="shrink-0 whitespace-nowrap rounded-md bg-[#F0FDF4] px-2 py-0.5 text-[11px] font-semibold text-[#15803D]">
                          Đang dùng
                        </span>
                      )}
                    </div>
                    {plan.tagline && (
                      <p className="mt-0.5 text-xs text-[#6E6B63]">{plan.tagline}</p>
                    )}
                    <p className="mt-3 font-mono text-2xl font-semibold text-[#141413]">
                      <span className="whitespace-nowrap">{formatVnd(plan.priceVnd)}</span>
                      {plan.durationDays && (
                        <span className="whitespace-nowrap text-xs font-normal text-[#7A766D]">
                          {' '}/ {plan.durationDays} ngày
                        </span>
                      )}
                    </p>
                    {plan.fileLimits && (
                      <p className="mt-2.5 inline-block rounded-md bg-[#F5F3EE] px-2.5 py-1 font-mono text-[11px] font-medium text-[#4A4843]">
                        Tối đa {plan.fileLimits.maxSingleFileMb} MB/tệp • Két{' '}
                        {plan.fileLimits.maxRoomTotalMb >= 1024
                          ? '1.5 GB'
                          : `${plan.fileLimits.maxRoomTotalMb} MB`}
                        /phòng
                      </p>
                    )}
                    <ul className="mt-4 space-y-2 text-xs leading-relaxed text-[#4A4843]">
                      {(plan.features || []).map((f: string, idx: number) => (
                        <li key={idx} className="flex items-start gap-2">
                          <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#15803D]" />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {plan.id === 'FREE' ? (
                    <div className="mt-6 whitespace-nowrap rounded-xl bg-[#F5F3EE] py-2.5 text-center text-xs font-medium text-[#6E6B63]">
                      Gói mặc định
                    </div>
                  ) : (
                    <button
                      onClick={() => handleCreateOrder(plan.id)}
                      disabled={creatingPlan !== null}
                      className={`mt-6 flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl px-4 py-2.5 text-xs font-semibold transition disabled:opacity-50 ${
                        isPro
                          ? 'bg-[#141413] text-[#FAF9F6] hover:bg-[#2B2A27]'
                          : 'border border-[#141413] bg-white text-[#141413] hover:bg-[#F5F3EE]'
                      }`}
                    >
                      {creatingPlan === plan.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <span>
                          {isCurrent
                            ? `Gia hạn gói ${plan.id === 'PRO' ? 'Pro' : 'Studio'}`
                            : `Nâng cấp gói ${plan.id === 'PRO' ? 'Pro' : 'Studio'}`}
                        </span>
                      )}
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {overview && overview.orders.length > 0 && (
            <div className="paper-card overflow-hidden rounded-2xl">
              <div className="border-b border-[#E5E2DA] px-5 py-3.5">
                <h3 className="text-sm font-semibold text-[#141413]">
                  Lịch sử đơn nâng cấp tài khoản
                </h3>
              </div>
              <div className="divide-y divide-[#E5E2DA] text-xs">
                {overview.orders.map((ord: any) => (
                  <div
                    key={ord.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
                  >
                    <div className="flex items-center gap-3">
                      <code className="rounded bg-[#F5F3EE] px-2 py-0.5 font-mono font-semibold text-[#141413]">
                        {ord.upgradeCode}
                      </code>
                      <span className="font-medium text-[#141413]">
                        Gói {ord.targetPlan}
                      </span>
                      <span className="text-[#7A766D]">
                        {formatDateShort(ord.createdAt)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono font-semibold text-[#141413]">
                        {ord.orderSource === 'ADMIN_GRANT' ? '0 đ (Cấp Free)' : formatVnd(ord.amount)}
                      </span>
                      {ord.orderSource === 'ADMIN_GRANT' ? (
                        <span className="rounded-md bg-[#FFF7ED] px-2 py-0.5 font-medium text-[#9A3412]">
                          Admin cấp miễn phí
                        </span>
                      ) : ord.orderSource === 'COMMISSION_WALLET' ? (
                        <span className="rounded-md bg-[#EFF6FF] px-2 py-0.5 font-medium text-[#1D4ED8]">
                          Đổi từ Ví hoa hồng
                        </span>
                      ) : ord.status === 'PAID' ? (
                        <span className="rounded-md bg-[#F0FDF4] px-2 py-0.5 font-medium text-[#15803D]">
                          Đã thanh toán
                        </span>
                      ) : ord.status === 'CANCELLED' ? (
                        <span className="rounded-md bg-[#FFF7ED] px-2 py-0.5 font-medium text-[#C2410C]">
                          Đã hủy (Quá 15p)
                        </span>
                      ) : (
                        <button
                          onClick={() => void handleResumeExistingOrder(ord)}
                          className="rounded-md border border-[#D2CEC3] bg-white px-2.5 py-1 font-medium text-[#141413] hover:bg-[#F5F3EE]"
                        >
                          Thanh toán / Kiểm tra
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </WorkspaceShell>
  );
}

export default function BillingQuotaPage() {
  return (
    <Suspense
      fallback={
        <div className="py-24 text-center text-xs text-[#7A766D]">
          Đang tải trang gói cước...
        </div>
      }
    >
      <BillingQuotaInner />
    </Suspense>
  );
}
