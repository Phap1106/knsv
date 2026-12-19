'use client';

import React from 'react';
import Link from 'next/link';
import { CheckCircle2, Sparkles } from 'lucide-react';
import { UserProfile } from '@/lib/types';

export default function SidebarQuotaCard({
  user,
}: {
  user: UserProfile | null;
}) {
  if (user?.isUnlimited) {
    return (
      <Link
        href="/dashboard/billing"
        className="block rounded-xl border border-[#DBEAFE] bg-white p-3 shadow-2xs transition hover:border-[#93C5FD] dark:border-[#1E3A8A]/60 dark:bg-[#161925] dark:hover:border-[#3B82F6]/60"
      >
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-[#1D4ED8] dark:text-[#60A5FA]">
            <CheckCircle2 className="h-3.5 w-3.5 text-[#2563EB] dark:text-[#60A5FA]" />
            Gói {user.planTier}
          </span>
          <span className="rounded-full bg-[#EFF6FF] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#2563EB] dark:bg-[#1E293B] dark:text-[#93C5FD]">
            {user.planSource === 'ADMIN_GRANT' ? 'Admin Free' : 'Unlimited'}
          </span>
        </div>
        <p className="mt-1 text-[11px] leading-snug text-[#64748B] dark:text-[#94A3B8]">
          {user.planSource === 'ADMIN_GRANT'
            ? 'Gói do Quản trị viên cấp miễn phí.'
            : 'Không giới hạn số phòng & lượt gọi @bot.'}
        </p>
      </Link>
    );
  }

  const roomsUsed = user?.quota?.roomsCreatedCount ?? 0;
  const roomsMax = user?.quota?.freeRoomsLimit ?? 2;
  const aiUsed = user?.quota?.aiCallsUsedCount ?? 0;
  const aiMax = user?.quota?.freeAiLimit ?? 5;
  const roomPct = Math.min(100, Math.round((roomsUsed / Math.max(1, roomsMax)) * 100));
  const aiPct = Math.min(100, Math.round((aiUsed / Math.max(1, aiMax)) * 100));

  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-white p-3 shadow-2xs dark:border-[#23273A] dark:bg-[#161925]">
      <div className="flex items-center justify-between">
        <span className="text-[11.5px] font-semibold text-[#0F172A] dark:text-[#F5F6FA]">
          Hạn mức tài khoản
        </span>
        <span className="rounded-full bg-[#F1F5F9] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#475569] dark:bg-[#1E2436] dark:text-[#CBD5E1]">
          FREE
        </span>
      </div>

      <div className="mt-2.5 space-y-2">
        <div>
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-[#64748B] dark:text-[#94A3B8]">Phòng dự án</span>
            <span className="font-mono font-semibold text-[#0F172A] dark:text-[#F5F6FA]">
              {roomsUsed}/{roomsMax}
            </span>
          </div>
          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#EFF6FF] dark:bg-[#1E2436]">
            <div
              className={`h-full rounded-full transition-all ${
                roomsUsed >= roomsMax ? 'bg-[#F59E0B]' : 'bg-[#3B82F6]'
              }`}
              style={{ width: `${roomPct}%` }}
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-[#64748B] dark:text-[#94A3B8]">Lượt gọi AI/@bot</span>
            <span className="font-mono font-semibold text-[#0F172A] dark:text-[#F5F6FA]">
              {aiUsed}/{aiMax}
            </span>
          </div>
          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#EFF6FF] dark:bg-[#1E2436]">
            <div
              className={`h-full rounded-full transition-all ${
                aiUsed >= aiMax ? 'bg-[#F59E0B]' : 'bg-[#2563EB]'
              }`}
              style={{ width: `${aiPct}%` }}
            />
          </div>
        </div>
      </div>

      <Link
        href="/dashboard/billing"
        className="mt-2.5 flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[#2563EB] px-3 py-1.5 text-[11.5px] font-semibold text-white transition hover:bg-[#1D4ED8]"
      >
        <Sparkles className="h-3.5 w-3.5 shrink-0" />
        <span>Nâng cấp gói Pro</span>
      </Link>
    </div>
  );
}
