'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  QrCode,
  RefreshCw,
} from 'lucide-react';
import WorkspaceShell from '@/components/layout/WorkspaceShell';
import { apiFetch } from '@/lib/http';
import { formatDateShort, formatVnd } from '@/lib/format';
import { updateCachedUser } from '@/lib/session';
import { useUserAccountRealtime } from '@/lib/use-realtime';
import { UserProfile } from '@/lib/types';

export default function BillingQuotaPage() {
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<{
    user: UserProfile;
    plans: any[];
    platformBank: {
      bankBin: string;
      bankShortName: string;
      bankAccountNo: string;
      bankAccountName: string;
    };
    orders: any[];
  } | null>(null);

  const [creatingPlan, setCreatingPlan] = useState<'PRO' | 'STUDIO' | null>(null);
  const [activeOrder, setActiveOrder] = useState<any | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [upgradeBanner, setUpgradeBanner] = useState<string | null>(null);

  const loadBilling = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/api/billing/quota');
      setOverview(res);
      if (res.user) updateCachedUser(res.user);
      const pending = (res.orders || []).find((o: any) => o.status === 'PENDING');
      if (pending) setActiveOrder((prev: any) => prev || pending);
    } catch {
      // handled by WorkspaceShell
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBilling();
  }, [loadBilling]);

  useUserAccountRealtime(overview?.user?.id, (evt) => {
    setUpgradeBanner(
      `Thanh toán thành công! Tài khoản PactVault đã được nâng cấp lên gói ${evt.planTier} không giới hạn.`,
    );
    setActiveOrder(null);
    loadBilling();
  });

  const handleCreateOrder = async (targetPlan: 'PRO' | 'STUDIO') => {
    setCreatingPlan(targetPlan);
    try {
      const res = await apiFetch('/api/billing/upgrade-orders', {
        method: 'POST',
        body: JSON.stringify({ targetPlan }),
      });
      setActiveOrder({ ...res.order, vietQrUrl: res.vietQrUrl });
      await loadBilling();
    } finally {
      setCreatingPlan(null);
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
      subtitle="Theo dõi số lượt dùng miễn phí của tài khoản và nâng cấp gói PactVault không giới hạn qua VietQR"
      actions={
        <button
          onClick={loadBilling}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#D2CEC3] bg-white px-3 py-1.5 text-xs font-medium text-[#141413] hover:bg-[#F5F3EE]"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Làm mới trạng thái</span>
        </button>
      }
    >
      {upgradeBanner && (
        <div className="mb-6 flex items-center gap-2.5 rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] px-4 py-3.5 text-xs font-medium text-[#15803D]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{upgradeBanner}</span>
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
                  <h2 className="font-editorial text-xl text-[#141413] sm:text-2xl">
                    Gói {user?.planTier === 'FREE' ? 'Starter (Miễn phí có hạn)' : user?.planTier}
                  </h2>
                  {user?.isUnlimited ? (
                    <span className="whitespace-nowrap rounded-md border border-[#BBF7D0] bg-[#F0FDF4] px-2.5 py-0.5 text-xs font-semibold text-[#15803D]">
                      Không giới hạn lượt dùng
                    </span>
                  ) : (
                    <span className="whitespace-nowrap rounded-md border border-[#E5E2DA] bg-[#F5F3EE] px-2.5 py-0.5 font-mono text-xs text-[#5C5952]">
                      Giới hạn lượt miễn phí
                    </span>
                  )}
                </div>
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

          {activeOrder && activeOrder.status === 'PENDING' && (
            <div className="paper-sheet-elevated rounded-2xl border-[#141413] p-6 ring-1 ring-[#141413]">
              <div className="grid items-center gap-6 md:grid-cols-[200px_1fr]">
                <div className="mx-auto rounded-xl border border-[#E5E2DA] bg-white p-3">
                  <img
                    src={activeOrder.vietQrUrl}
                    alt="Mã VietQR nâng cấp gói"
                    className="h-44 w-44 object-contain"
                  />
                </div>
                <div className="space-y-3">
                  <div className="inline-flex items-center gap-1.5 rounded-md border border-[#FDE68A] bg-[#FFFBEB] px-2.5 py-0.5 text-xs font-medium text-[#B45309]">
                    <QrCode className="h-3.5 w-3.5" />
                    <span>Đơn nâng cấp đang chờ quét VietQR</span>
                  </div>
                  <h3 className="font-editorial text-2xl text-[#141413]">
                    Kích hoạt gói PactVault {activeOrder.targetPlan} — 30 ngày không giới hạn
                  </h3>
                  <div className="grid gap-2 text-xs text-[#4A4843] sm:grid-cols-2">
                    <p>
                      Ngân hàng nhận:{' '}
                      <strong className="text-[#141413]">
                        {overview?.platformBank.bankShortName}
                      </strong>{' '}
                      (<span className="font-mono">{overview?.platformBank.bankAccountNo}</span>)
                    </p>
                    <p>
                      Chủ tài khoản:{' '}
                      <strong className="font-mono text-[#141413]">
                        {overview?.platformBank.bankAccountName}
                      </strong>
                    </p>
                    <p>
                      Số tiền thanh toán:{' '}
                      <strong className="font-mono text-sm text-[#141413]">
                        {formatVnd(activeOrder.amount)}
                      </strong>
                    </p>
                    <div className="flex items-center gap-2">
                      <span>Nội dung bắt buộc:</span>
                      <code className="rounded border border-[#D2CEC3] bg-[#FAF9F6] px-2 py-0.5 font-mono font-semibold text-[#141413]">
                        {activeOrder.upgradeCode}
                      </code>
                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(activeOrder.upgradeCode);
                          setCopiedCode(true);
                          setTimeout(() => setCopiedCode(false), 1600);
                        }}
                        className="text-[#6E6B63] hover:text-[#141413]"
                      >
                        {copiedCode ? (
                          <Check className="h-3.5 w-3.5 text-[#15803D]" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                  <p className="text-xs text-[#15803D]">
                    Ngay khi ngân hàng báo giao dịch qua SePay, hệ thống sẽ mở khóa không giới hạn cho tài khoản của bạn theo thời gian thực.
                  </p>
                </div>
              </div>
            </div>
          )}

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
                      <h3 className="text-base font-semibold text-[#141413]">
                        {plan.name}
                      </h3>
                      {isCurrent && (
                        <span className="shrink-0 whitespace-nowrap rounded-md border border-[#BBF7D0] bg-[#F0FDF4] px-2 py-0.5 text-[11px] font-medium text-[#15803D]">
                          Đang dùng
                        </span>
                      )}
                    </div>
                    <p className="mt-3 font-mono text-2xl font-semibold text-[#141413]">
                      <span className="whitespace-nowrap">{formatVnd(plan.priceVnd)}</span>
                      {plan.durationDays && (
                        <span className="whitespace-nowrap text-xs font-normal text-[#7A766D]">
                          {' '}
                          / {plan.durationDays} ngày
                        </span>
                      )}
                    </p>
                    <ul className="mt-5 space-y-2.5 text-xs text-[#4A4843]">
                      {(plan.features || []).map((f: string, idx: number) => (
                        <li key={idx} className="flex items-start gap-2">
                          <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#15803D]" />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {plan.id === 'FREE' ? (
                    <div className="mt-6 rounded-xl border border-[#E5E2DA] bg-[#FAF9F6] py-2.5 text-center text-xs font-medium text-[#7A766D]">
                      Gói mặc định khi mở tài khoản
                    </div>
                  ) : (
                    <button
                      onClick={() => handleCreateOrder(plan.id)}
                      disabled={creatingPlan !== null}
                      className={`mt-6 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition disabled:opacity-50 ${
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
                            ? `Gia hạn thêm 30 ngày ${plan.id}`
                            : `Nâng cấp lên gói ${plan.id}`}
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
                    <div className="flex items-center gap-3">
                      <span className="font-mono font-semibold text-[#141413]">
                        {formatVnd(ord.amount)}
                      </span>
                      {ord.status === 'PAID' ? (
                        <span className="rounded-md border border-[#BBF7D0] bg-[#F0FDF4] px-2 py-0.5 font-medium text-[#15803D]">
                          Đã thanh toán
                        </span>
                      ) : (
                        <button
                          onClick={() => setActiveOrder(ord)}
                          className="rounded-md border border-[#D2CEC3] bg-white px-2.5 py-1 font-medium text-[#141413] hover:bg-[#F5F3EE]"
                        >
                          Xem mã QR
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
