'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Check, Loader2, X } from 'lucide-react';
import { apiFetch } from '@/lib/http';
import { formatVnd } from '@/lib/format';

interface QuotaPaywallModalProps {
  open: boolean;
  reasonMessage: string;
  errorCode?: string;
  onClose: () => void;
}

export default function QuotaPaywallModal({
  open,
  reasonMessage,
  errorCode,
  onClose,
}: QuotaPaywallModalProps) {
  const [creatingPlan, setCreatingPlan] = useState<'PRO' | 'STUDIO' | null>(null);
  const [orderData, setOrderData] = useState<{
    upgradeCode: string;
    amount: number;
    targetPlan: string;
    vietQrUrl: string;
    bankShortName: string;
    bankAccountNo: string;
  } | null>(null);

  if (!open) return null;

  const handleQuickOrder = async (plan: 'PRO' | 'STUDIO') => {
    setCreatingPlan(plan);
    try {
      const res = await apiFetch('/api/billing/upgrade-orders', {
        method: 'POST',
        body: JSON.stringify({ targetPlan: plan }),
      });
      setOrderData({
        upgradeCode: res.order.upgradeCode,
        amount: res.order.amount,
        targetPlan: res.order.targetPlan,
        vietQrUrl: res.vietQrUrl,
        bankShortName: res.bankInfo.bankShortName,
        bankAccountNo: res.bankInfo.bankAccountNo,
      });
    } finally {
      setCreatingPlan(null);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#141413]/45 p-4 backdrop-blur-[2px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl rounded-2xl border border-[#E5E2DA] bg-white p-6 shadow-xl sm:p-7"
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#E5E2DA] pb-4">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-wider text-[#B45309]">
              {errorCode === 'ROOM_QUOTA_EXCEEDED'
                ? 'Đã dùng hết số phòng miễn phí'
                : 'Đã dùng hết lượt AI miễn phí'}
            </p>
            <h3 className="mt-1 font-editorial text-2xl font-medium text-[#141413]">
              Mở khóa không gian PactVault không giới hạn
            </h3>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#7A766D] hover:bg-[#F5F3EE] hover:text-[#141413]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-4 rounded-xl border border-[#F3E8D2] bg-[#FFFDF7] px-4 py-3 text-xs leading-relaxed text-[#785315]">
          {reasonMessage}
        </p>

        {orderData ? (
          <div className="mt-5 rounded-xl border border-[#E5E2DA] bg-[#FAF9F6] p-5">
            <div className="grid items-center gap-5 sm:grid-cols-[164px_1fr]">
              <div className="mx-auto rounded-xl border border-[#E5E2DA] bg-white p-2.5">
                <img
                  src={orderData.vietQrUrl}
                  alt="VietQR nâng cấp tài khoản"
                  className="h-36 w-36 object-contain"
                />
              </div>
              <div className="space-y-1.5 text-xs">
                <p className="font-semibold text-[#141413]">
                  Quét mã VietQR kích hoạt gói {orderData.targetPlan} (30 ngày)
                </p>
                <p className="text-[#5C5952]">
                  Ngân hàng: <strong className="text-[#141413]">{orderData.bankShortName}</strong> —{' '}
                  <span className="font-mono">{orderData.bankAccountNo}</span>
                </p>
                <p className="text-[#5C5952]">
                  Số tiền:{' '}
                  <strong className="font-mono text-[#141413]">
                    {formatVnd(orderData.amount)}
                  </strong>
                </p>
                <p className="text-[#5C5952]">
                  Nội dung:{' '}
                  <strong className="rounded border border-[#E5E2DA] bg-white px-1.5 py-0.5 font-mono text-[#141413]">
                    {orderData.upgradeCode}
                  </strong>
                </p>
                <p className="pt-1 text-[11px] text-[#15803D]">
                  Tài khoản tự động nâng cấp ngay khi SePay ghi nhận giao dịch.
                </p>
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-5 grid gap-3.5 sm:grid-cols-2">
            {[
              {
                id: 'PRO' as const,
                title: 'Gói Pro',
                price: '69.000 đ',
                primary: true,
                perks: [
                  'Không giới hạn số phòng giao dịch',
                  'Không giới hạn lượt AI bóc tách & đối chiếu phạm vi',
                  'Tối đa 20 người tham gia / phòng',
                ],
              },
              {
                id: 'STUDIO' as const,
                title: 'Gói Studio',
                price: '199.000 đ',
                primary: false,
                perks: [
                  'Mọi quyền lợi không giới hạn của gói Pro',
                  'Mở rộng tối đa 50 người tham gia / phòng',
                  'Dành cho nhóm thiết kế & Production House',
                ],
              },
            ].map((plan) => (
              <div
                key={plan.id}
                className={`flex flex-col justify-between rounded-xl border p-4 ${
                  plan.primary
                    ? 'border-[#141413] bg-[#FAF9F6]'
                    : 'border-[#E5E2DA] bg-white'
                }`}
              >
                <div>
                  <div className="flex items-baseline justify-between">
                    <span className="text-sm font-semibold text-[#141413]">
                      {plan.title}
                    </span>
                    <span className="font-mono text-base font-semibold text-[#141413]">
                      {plan.price}
                      <span className="text-[11px] font-normal text-[#7A766D]">/tháng</span>
                    </span>
                  </div>
                  <ul className="mt-3 space-y-1.5 text-xs text-[#4A4843]">
                    {plan.perks.map((perk, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#15803D]" />
                        <span>{perk}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <button
                  onClick={() => handleQuickOrder(plan.id)}
                  disabled={creatingPlan !== null}
                  className={`mt-4 flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition disabled:opacity-50 ${
                    plan.primary
                      ? 'bg-[#141413] text-[#FAF9F6] hover:bg-[#2A2927]'
                      : 'border border-[#141413] bg-white text-[#141413] hover:bg-[#F5F3EE]'
                  }`}
                >
                  {creatingPlan === plan.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <>
                      <span>Chọn {plan.title}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </>
                  )}
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="mt-5 flex items-center justify-between border-t border-[#E5E2DA] pt-4 text-xs">
          <Link
            href="/dashboard/billing"
            onClick={onClose}
            className="font-medium text-[#4A4843] underline underline-offset-4 hover:text-[#141413]"
          >
            Mở trang Quản lý gói cước & lịch sử đơn
          </Link>
          <button
            onClick={onClose}
            className="rounded-lg px-3 py-1.5 font-medium text-[#6E6B63] hover:bg-[#F5F3EE]"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
}
