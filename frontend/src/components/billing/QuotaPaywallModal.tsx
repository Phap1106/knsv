'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Check, Loader2, X } from 'lucide-react';
import UpgradeCheckoutPanel, {
  ActiveUpgradeOrderView,
} from '@/components/billing/UpgradeCheckoutPanel';
import { apiFetch } from '@/lib/http';
import { formatVnd } from '@/lib/format';
import {
  closeSePayPopup,
  submitSePayPgCheckoutForm,
} from '@/lib/sepay-pg.util';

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
  const router = useRouter();
  const [creatingPlan, setCreatingPlan] = useState<'PRO' | 'STUDIO' | null>(null);
  const [activeOrder, setActiveOrder] = useState<ActiveUpgradeOrderView | null>(null);
  const [bankInfo, setBankInfo] = useState<{
    bankShortName: string;
    bankAccountNo: string;
    bankAccountName: string;
  } | null>(null);
  const [planPrices, setPlanPrices] = useState<{ PRO: number; STUDIO: number }>({
    PRO: 69000,
    STUDIO: 199000,
  });
  const sepayPopupRef = useRef<Window | null>(null);

  useEffect(() => {
    if (!open) {
      closeSePayPopup(sepayPopupRef.current);
      sepayPopupRef.current = null;
      setActiveOrder(null);
      return;
    }
    apiFetch<any>('/api/billing/quota')
      .then((res) => {
        const pro = (res?.plans || []).find((p: any) => p.id === 'PRO');
        const studio = (res?.plans || []).find((p: any) => p.id === 'STUDIO');
        setPlanPrices({
          PRO: Number(pro?.priceVnd || 69000),
          STUDIO: Number(studio?.priceVnd || 199000),
        });
      })
      .catch(() => null);
  }, [open]);

  if (!open) return null;

  const handleQuickOrder = async (plan: 'PRO' | 'STUDIO') => {
    setCreatingPlan(plan);
    try {
      const res = await apiFetch<any>('/api/billing/upgrade-orders', {
        method: 'POST',
        body: JSON.stringify({ targetPlan: plan, returnPath: '/dashboard/billing' }),
      });
      setBankInfo(res.bankInfo || null);
      setActiveOrder({
        ...res.order,
        vietQrUrl: res.vietQrUrl,
        sepayPg: res.sepayPg || null,
      });
      if (res.sepayPg?.enabled) {
        closeSePayPopup(sepayPopupRef.current);
        sepayPopupRef.current = submitSePayPgCheckoutForm(res.sepayPg, {
          openInPopup: true,
        });
      }
    } finally {
      setCreatingPlan(null);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#141413]/45 p-4 backdrop-blur-[2px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="my-auto w-full max-w-2xl rounded-2xl border border-[#E5E2DA] bg-white p-6 shadow-xl sm:p-7"
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#E5E2DA] pb-4">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-wider text-[#B45309]">
              {errorCode === 'ROOM_QUOTA_EXCEEDED'
                ? 'Đã đạt giới hạn phòng miễn phí'
                : errorCode === 'FILE_SIZE_LIMIT_EXCEEDED' ||
                    errorCode === 'ROOM_STORAGE_QUOTA_EXCEEDED'
                  ? 'Vượt giới hạn dung lượng tệp của gói hiện tại'
                  : errorCode === 'FILE_FORMAT_REQUIRES_UPGRADE'
                    ? 'Định dạng tệp chuyên nghiệp cần nâng cấp gói'
                    : 'Đã dùng hết lượt AI miễn phí'}
            </p>
            <h3 className="mt-1 font-editorial text-2xl font-medium text-[#141413]">
              Mở khóa không gian PactVault không giới hạn
            </h3>
          </div>
          <button
            onClick={onClose}
            aria-label="Đóng hộp thoại nâng cấp"
            className="rounded-lg p-1.5 text-[#7A766D] hover:bg-[#F5F3EE] hover:text-[#141413]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-4 rounded-xl border border-[#F3E8D2] bg-[#FFFDF7] px-4 py-3 text-xs leading-relaxed text-[#785315]">
          {reasonMessage}
        </p>

        {activeOrder ? (
          <div className="mt-5">
            <UpgradeCheckoutPanel
              activeOrder={activeOrder}
              sepayPgEnabled={Boolean(activeOrder.sepayPg?.enabled)}
              platformBank={bankInfo}
              sepayPopupRef={sepayPopupRef}
              compact
              onOrderCompleted={() => {
                onClose();
                router.refresh();
              }}
            />
          </div>
        ) : (
          <div className="mt-5 grid gap-3.5 sm:grid-cols-2">
            {[
              {
                id: 'PRO' as const,
                title: 'Freelancer Pro',
                cta: 'Nâng cấp gói Pro',
                price: formatVnd(planPrices.PRO),
                primary: true,
                perks: [
                  'Không giới hạn phòng & lượt AI @bot (20 người/phòng)',
                  'Tải tệp tới 80 MB/tệp • Tổng két 400 MB/phòng',
                  'Hỗ trợ .ZIP, bộ Office (.DOCX/.XLSX/.PPTX), .SVG & Video .MP4',
                ],
              },
              {
                id: 'STUDIO' as const,
                title: 'Studio & Agency',
                cta: 'Nâng cấp Studio',
                price: formatVnd(planPrices.STUDIO),
                primary: false,
                perks: [
                  'Mọi quyền lợi Pro + Mở rộng 50 thành viên/phòng',
                  'Tải tệp lớn 250 MB/tệp • Tổng két 1.5 GB/phòng (lưu 90 ngày)',
                  'Full Master Source: .PSD, .AI, .FIG, .RAW, .RAR/.7Z, 3D & Video',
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
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="whitespace-nowrap text-sm font-semibold text-[#141413]">
                      {plan.title}
                    </span>
                    <span className="whitespace-nowrap font-mono text-base font-semibold text-[#141413]">
                      {plan.price}
                      <span className="text-[11px] font-normal text-[#7A766D]">/30 ngày</span>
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
                  className={`mt-4 flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-xs font-semibold transition disabled:opacity-50 ${
                    plan.primary
                      ? 'bg-[#141413] text-[#FAF9F6] hover:bg-[#2A2927]'
                      : 'border border-[#141413] bg-white text-[#141413] hover:bg-[#F5F3EE]'
                  }`}
                >
                  {creatingPlan === plan.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <>
                      <span>{plan.cta}</span>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0" />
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
            Mở trang Quản lý gói cước &amp; đối soát mã chuyển khoản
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
