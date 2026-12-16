'use client';

import React from 'react';
import Link from 'next/link';
import { CheckCircle2 } from 'lucide-react';
import { UserProfile } from '@/lib/types';

export default function SidebarQuotaCard({
  user,
}: {
  user: UserProfile | null;
}) {
  if (user?.isUnlimited) {
    return (
      <div className="rounded-xl border border-[#D1FADF] bg-[#ECFDF3] p-3.5">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#15803D]">
          <CheckCircle2 className="h-3.5 w-3.5" />
          Gói {user.planTier} đang hoạt động
        </span>
        <p className="mt-1 text-[11px] leading-relaxed text-[#067647]">
          Không giới hạn số phòng giao dịch và số lượt đối chiếu phạm vi bằng AI.
        </p>
        <Link
          href="/dashboard/billing"
          className="mt-2 inline-block text-[11px] font-semibold text-[#15803D] underline underline-offset-2"
        >
          Xem chi tiết thời hạn
        </Link>
      </div>
    );
  }

  const roomsUsed = user?.quota?.roomsCreatedCount ?? 0;
  const roomsMax = user?.quota?.freeRoomsLimit ?? 2;
  const aiUsed = user?.quota?.aiCallsUsedCount ?? 0;
  const aiMax = user?.quota?.freeAiLimit ?? 5;
  const roomPct = Math.min(100, Math.round((roomsUsed / Math.max(1, roomsMax)) * 100));
  const aiPct = Math.min(100, Math.round((aiUsed / Math.max(1, aiMax)) * 100));

  return (
    <div className="rounded-xl border border-[#EAECF0] bg-[#F8F9FB] p-3.5">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-[#111318]">
          Hạn mức miễn phí
        </span>
        <span className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#475467] border border-[#EAECF0]">
          FREE
        </span>
      </div>

      <div className="mt-3 space-y-2.5">
        <div>
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-[#667085]">Phòng đã tạo</span>
            <span className="font-mono font-semibold text-[#111318]">
              {roomsUsed} / {roomsMax}
            </span>
          </div>
          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#EAECF0]">
            <div
              className={`h-full rounded-full transition-all ${
                roomsUsed >= roomsMax ? 'bg-[#F79009]' : 'bg-[#111318]'
              }`}
              style={{ width: `${roomPct}%` }}
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-[#667085]">Lượt phân tích AI</span>
            <span className="font-mono font-semibold text-[#111318]">
              {aiUsed} / {aiMax}
            </span>
          </div>
          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#EAECF0]">
            <div
              className={`h-full rounded-full transition-all ${
                aiUsed >= aiMax ? 'bg-[#F79009]' : 'bg-[#111318]'
              }`}
              style={{ width: `${aiPct}%` }}
            />
          </div>
        </div>
      </div>

      <Link
        href="/dashboard/billing"
        className="mt-3 flex w-full items-center justify-center rounded-lg bg-[#18B418] px-3 py-1.5 text-[11px] font-semibold text-white transition hover:bg-[#149E14]"
      >
        Nâng cấp không giới hạn — 69.000 đ
      </Link>
    </div>
  );
}
