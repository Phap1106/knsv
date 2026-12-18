'use client';

import React from 'react';
import Link from 'next/link';
import { Check, Link2, MessageSquare } from 'lucide-react';
import { formatVnd } from '@/lib/format';

export interface WayfrontStatusPill {
  label: string;
  dotCls: string;
  pillCls: string;
}

interface WayfrontDealMobileCardsProps {
  deals: any[];
  copiedId: string | null;
  resolveStatusPill: (deal: any) => WayfrontStatusPill;
  buildProgressMicrocopy: (deal: any) => string;
  onCopyLink: (deal: any) => void;
}

/** Dạng thẻ tối ưu cho màn hình Mobile & Tablet (< 1024px), hiển thị đủ 100% giá trị, trạng thái và nút thao tác không cần cuộn ngang. */
export default function WayfrontDealMobileCards({
  deals,
  copiedId,
  resolveStatusPill,
  buildProgressMicrocopy,
  onCopyLink,
}: WayfrontDealMobileCardsProps) {
  return (
    <div className="divide-y divide-[#EAECF0] dark:divide-[#1E2233] lg:hidden">
      {deals.map((deal) => {
        const pill = resolveStatusPill(deal);
        return (
          <div key={deal.id} className="space-y-2.5 py-3.5">
            <div className="flex items-start justify-between gap-2.5">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-semibold text-[#0F172A] dark:text-[#F5F6FA]">
                    {deal.clientName}
                  </span>
                  <span className="font-mono text-[11px] text-[#64748B] dark:text-[#858BA0]">
                    #{deal.roomCode} · PIN {deal.roomPin}
                  </span>
                </div>
                <Link
                  href={`/dashboard/deals/${deal.id}`}
                  className="mt-0.5 block text-[13.5px] font-semibold leading-snug text-[#0F172A] hover:text-[#2563EB] dark:text-[#F5F6FA] dark:hover:text-[#60A5FA]"
                >
                  {deal.title}
                </Link>
              </div>

              <span
                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${pill.pillCls}`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${pill.dotCls}`} />
                {pill.label}
              </span>
            </div>

            <p className="text-[11.5px] leading-relaxed text-[#64748B] dark:text-[#858BA0]">
              {buildProgressMicrocopy(deal)}
            </p>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
              <div className="flex items-baseline gap-2">
                <span className="whitespace-nowrap font-mono text-[13.5px] font-bold text-[#0F172A] dark:text-[#F5F6FA]">
                  {formatVnd(deal.totalAmount)}
                </span>
                {deal.extraAmount > 0 && (
                  <span className="whitespace-nowrap font-mono text-[11px] font-medium text-[#2563EB] dark:text-[#60A5FA]">
                    (+{formatVnd(deal.extraAmount)})
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onCopyLink(deal)}
                  className="inline-flex items-center gap-1 rounded-md border border-[#E2E8F0] bg-white px-2.5 py-1 text-[11.5px] font-medium text-[#475569] hover:bg-[#F1F5F9] dark:border-[#2A3045] dark:bg-[#151824] dark:text-[#CBD5E1]"
                >
                  {copiedId === deal.id ? (
                    <Check className="h-3.5 w-3.5 text-[#16A34A]" />
                  ) : (
                    <Link2 className="h-3.5 w-3.5" />
                  )}
                  <span>{copiedId === deal.id ? 'Đã chép' : 'Link mời'}</span>
                </button>

                <Link
                  href={`/dashboard/messages?dealId=${deal.id}`}
                  aria-label="Mở chat và @bot"
                  title="Mở chat & @bot"
                  className="inline-flex items-center rounded-md border border-[#E2E8F0] bg-white p-1.5 text-[#475569] hover:bg-[#F1F5F9] hover:text-[#2563EB] dark:border-[#2A3045] dark:bg-[#151824] dark:text-[#CBD5E1]"
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                </Link>

                <Link
                  href={`/dashboard/deals/${deal.id}`}
                  className="inline-flex items-center rounded-md border border-[#E2E8F0] bg-white px-2.5 py-1 text-[11.5px] font-semibold text-[#0F172A] hover:border-[#2563EB] hover:text-[#2563EB] dark:border-[#2A3045] dark:bg-[#151824] dark:text-[#F5F6FA]"
                >
                  Chi tiết
                </Link>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
