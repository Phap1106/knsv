'use client';

import React from 'react';
import Link from 'next/link';
import { ClipboardList, ExternalLink, Sparkles } from 'lucide-react';
import { formatVnd } from '@/lib/format';

export interface RoomChatSummaryMeta {
  title: string;
  totalAmount: number;
  remainingAmount: number;
  usedRevisions: number;
  maxFreeRevisions: number;
  isConfirmed: boolean;
  detailHref?: string;
}

interface RoomChatHeaderBarProps {
  viewerRole: 'OWNER' | 'CLIENT';
  roomCode: string;
  counterpartName: string;
  agreementVersion: number;
  embeddedInRoomTab: boolean;
  autoBotEnabled: boolean;
  showTaskQueue: boolean;
  waitingForOwnerCount: number;
  waitingForClientCount: number;
  taskQueueCount: number;
  activeParticipants: number;
  maxParticipants: number;
  roomSummary?: RoomChatSummaryMeta;
  onToggleAutoBot: () => void;
  onToggleTaskQueue: () => void;
}

export default function RoomChatHeaderBar({
  viewerRole,
  roomCode,
  counterpartName,
  agreementVersion,
  embeddedInRoomTab,
  autoBotEnabled,
  showTaskQueue,
  waitingForOwnerCount,
  waitingForClientCount,
  taskQueueCount,
  activeParticipants,
  maxParticipants,
  roomSummary,
  onToggleAutoBot,
  onToggleTaskQueue,
}: RoomChatHeaderBarProps) {
  return (
    <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-2 gap-y-1.5 border-b border-[#E2E8F0] bg-white px-3.5 py-2 dark:border-[#23273A] dark:bg-[#11131B] sm:flex-nowrap sm:px-5 sm:py-2.5">
      {embeddedInRoomTab ? (
        <div className="flex min-w-0 items-center gap-2 text-xs text-[#64748B] dark:text-[#94A3B8]">
          <span className="h-2 w-2 shrink-0 rounded-full bg-[#22C55E]" />
          <span className="font-medium text-[#0F172A] dark:text-[#F8FAFC]">
            Trò chuyện &amp; @bot
          </span>
          {waitingForOwnerCount > 0 && (
            <span className="shrink-0 whitespace-nowrap text-[11px] text-[#B54708] dark:text-[#FBBF24]">
              · {waitingForOwnerCount} chờ giá
            </span>
          )}
        </div>
      ) : (
        <div className="flex min-w-[160px] flex-1 items-center gap-1.5 sm:gap-2">
          <span className="h-2 w-2 shrink-0 rounded-full bg-[#22C55E]" />
          <h2 className="truncate text-[13.5px] font-bold text-[#0F172A] dark:text-[#F8FAFC] sm:text-sm">
            {counterpartName}
          </h2>
          <span className="shrink-0 whitespace-nowrap rounded bg-[#F1F5F9] px-1.5 py-0.5 font-mono text-[11px] text-[#475569] dark:bg-[#1D2130] dark:text-[#CBD5E1]">
            #{roomCode}
          </span>
          <span className="hidden shrink-0 whitespace-nowrap rounded bg-[#ECFDF3] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#15803D] dark:bg-[#14532D]/40 dark:text-[#86EFAC] sm:inline-block">
            HĐ v{agreementVersion}.0
          </span>
          {roomSummary && (
            <span className="hidden text-xs text-[#64748B] dark:text-[#94A3B8] lg:inline">
              · {roomSummary.usedRevisions}/{roomSummary.maxFreeRevisions} lượt sửa
            </span>
          )}
        </div>
      )}

      <div className="flex shrink-0 items-center gap-1.5 text-xs sm:gap-2">
        <button
          type="button"
          onClick={onToggleAutoBot}
          title={
            autoBotEnabled
              ? 'Bot tự động trả lời thông minh khi cần thiết & luôn gọi được qua @bot (Bấm để chỉ bật khi gọi @bot)'
              : 'Đang tắt tự động — chỉ trả lời khi gõ @bot hoặc bấm Trả lời Bot (Bấm để bật tự động)'
          }
          className={`inline-flex min-h-[32px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border px-2 py-1 text-[11.5px] font-semibold transition sm:px-2.5 ${
            autoBotEnabled
              ? 'border-[#BFDBFE] bg-[#EFF6FF] text-[#2563EB] dark:border-[#1E3A8A] dark:bg-[#172554]/70 dark:text-[#93C5FD]'
              : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B] dark:border-[#23273A] dark:bg-[#151824] dark:text-[#94A3B8]'
          }`}
        >
          <Sparkles className="h-3 w-3 shrink-0" />
          <span>{autoBotEnabled ? 'Auto @bot' : 'Chỉ @bot'}</span>
        </button>

        <button
          type="button"
          onClick={onToggleTaskQueue}
          className={`inline-flex min-h-[32px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2 py-1 text-xs font-semibold transition sm:px-2.5 ${
            showTaskQueue
              ? 'border-[#7DD3FC] bg-[#E0F2FE] text-[#0369A1] dark:border-[#2563EB]/50 dark:bg-[#1D4ED8]/20 dark:text-[#93C5FD]'
              : (viewerRole === 'OWNER' && waitingForOwnerCount > 0) ||
                  (viewerRole === 'CLIENT' && waitingForClientCount > 0)
                ? 'border-[#FEC84B] bg-[#FFFAEB] text-[#B54708] dark:border-[#B45309]/50 dark:bg-[#78350F]/30 dark:text-[#FCD34D]'
                : 'border-[#DCE7F2] bg-[#F8FAFC] text-[#334155] hover:border-[#BAE6FD] hover:bg-[#F0F9FF] hover:text-[#0369A1] dark:border-[#23273A] dark:bg-[#151824] dark:text-[#CBD5E1] dark:hover:border-[#3B82F6]/40 dark:hover:text-[#93C5FD]'
          }`}
        >
          <ClipboardList className="h-3.5 w-3.5" />
          <span>
            {viewerRole === 'OWNER'
              ? waitingForOwnerCount > 0
                ? `Phát sinh (${waitingForOwnerCount})`
                : 'Phát sinh'
              : `Task (${taskQueueCount})`}
          </span>
        </button>

        {roomSummary?.detailHref && (
          <Link
            href={roomSummary.detailHref}
            className="inline-flex min-h-[32px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-[#DCE7F2] bg-white px-2 py-1 text-xs font-semibold text-[#334155] hover:border-[#BAE6FD] hover:bg-[#F0F9FF] hover:text-[#0369A1] dark:border-[#23273A] dark:bg-[#151824] dark:text-[#CBD5E1] sm:px-2.5"
          >
            <span className="hidden whitespace-nowrap sm:inline">
              {formatVnd(roomSummary.totalAmount)} •
            </span>
            <span className="sm:hidden">HĐ &amp; QR</span>
            <span className="hidden sm:inline">Hợp đồng &amp; QR</span>
            <ExternalLink className="h-3 w-3" />
          </Link>
        )}

        {!roomSummary && !embeddedInRoomTab && (
          <span className="hidden whitespace-nowrap text-[11.5px] text-[#64748B] dark:text-[#94A3B8] sm:inline">
            {activeParticipants}/{maxParticipants} người
          </span>
        )}
      </div>
    </div>
  );
}
