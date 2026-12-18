'use client';

import React from 'react';
import { ClipboardList, Eye, FileText } from 'lucide-react';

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
    <div className="mb-4 flex flex-col justify-between gap-3 rounded-lg border border-[#EAECF0] bg-[#F8F9FB] px-4 py-3 sm:flex-row sm:items-center">
      <div className="flex min-w-0 items-start gap-2.5 sm:items-center">
        <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[#EAECF0] bg-white text-[#111318] sm:mt-0">
          <FileText className="h-3.5 w-3.5" />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-semibold text-[#111318]">
            {ownerBriefing.headline}
          </p>
          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-[#667085]">
            <span className="inline-flex items-center gap-1">
              <Eye className="h-3 w-3 text-[#667085]" />
              Khách mở link: <strong>{ownerBriefing.totalClientVisits} lượt</strong>
            </span>
            {ownerBriefing.pendingClientApprovalCount > 0 && (
              <span>
                · <strong>{ownerBriefing.pendingClientApprovalCount}</strong> báo giá chờ khách đồng ý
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
            className="inline-flex items-center gap-1.5 rounded-md bg-[#111318] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#262932]"
          >
            <ClipboardList className="h-3.5 w-3.5" />
            <span>Báo giá Task ({ownerBriefing.waitingForQuoteCount})</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onOpenManualTaskModal}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#D0D5DD] bg-white px-3 py-1.5 text-xs font-medium text-[#344054] transition hover:bg-[#F9FAFB] hover:text-[#111318]"
          >
            <ClipboardList className="h-3.5 w-3.5 text-[#667085]" />
            <span>+ Thêm Task / Phụ lục</span>
          </button>
        )}
      </div>
    </div>
  );
}
