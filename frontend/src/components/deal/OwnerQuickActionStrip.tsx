'use client';

import React from 'react';
import { Bot, ClipboardList, Eye, Sparkles } from 'lucide-react';

interface OwnerQuickActionStripProps {
  ownerBriefing: {
    totalClientVisits: number;
    lastClientSeenAt: string | null;
    waitingForQuoteCount: number;
    pendingClientApprovalCount: number;
    openDisputesCount: number;
    headline: string;
  } | null;
  onJumpToTasks: () => void;
  onOpenManualTaskModal: () => void;
}

export default function OwnerQuickActionStrip({
  ownerBriefing,
  onJumpToTasks,
  onOpenManualTaskModal,
}: OwnerQuickActionStripProps) {
  if (!ownerBriefing) return null;

  return (
    <div className="mb-4 flex flex-col justify-between gap-3 rounded-xl border border-[#EAECF0] bg-white px-4 py-3 sm:flex-row sm:items-center">
      <div className="flex min-w-0 items-start gap-2.5 sm:items-center">
        <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#F4F3FF] text-[#5925DC] sm:mt-0">
          <Bot className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-semibold text-[#111318]">
            {ownerBriefing.headline}
          </p>
          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-[#667085]">
            <span className="inline-flex items-center gap-1">
              <Eye className="h-3 w-3" />
              Khách mở link: <strong>{ownerBriefing.totalClientVisits} lượt</strong>
            </span>
            {ownerBriefing.pendingClientApprovalCount > 0 && (
              <span>
                • <strong>{ownerBriefing.pendingClientApprovalCount}</strong> báo giá đang chờ khách đồng ý
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-2">
        {ownerBriefing.waitingForQuoteCount > 0 ? (
          <button
            type="button"
            onClick={onJumpToTasks}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#5925DC] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#4A1FB8]"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Báo giá Task ngay ({ownerBriefing.waitingForQuoteCount})</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onOpenManualTaskModal}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D0D5DD] bg-white px-3 py-1.5 text-xs font-semibold text-[#344054] hover:bg-[#F9FAFB]"
          >
            <ClipboardList className="h-3.5 w-3.5" />
            <span>+ Thêm Task / Phụ lục nhanh</span>
          </button>
        )}
      </div>
    </div>
  );
}
