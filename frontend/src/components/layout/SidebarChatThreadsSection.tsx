'use client';

import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { getInitials } from '@/lib/format';

export interface SidebarChatThread {
  id: string;
  roomCode: string;
  clientName: string;
  title: string;
  activeParticipants?: number;
  waitingTasksCount?: number;
  dealStatus?: string;
  clientTransferNotifiedAt?: string | null;
  lastMessageText?: string | null;
  lastMessageSenderName?: string | null;
}

interface SidebarChatThreadsSectionProps {
  threads: SidebarChatThread[];
  selectedDealId?: string;
  loading?: boolean;
  onSelectThread: (dealId: string) => void;
}

/** Danh sách chọn khách hàng lồng trong Sidebar đồng bộ tone trắng & Dark Mode của hệ thống. */
export default function SidebarChatThreadsSection({
  threads,
  selectedDealId,
  loading = false,
  onSelectThread,
}: SidebarChatThreadsSectionProps) {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return threads;
    return threads.filter(
      (t) =>
        t.clientName.toLowerCase().includes(q) ||
        t.roomCode.toLowerCase().includes(q) ||
        t.title.toLowerCase().includes(q),
    );
  }, [query, threads]);

  return (
    <div className="mt-1 ml-2.5 space-y-1.5 border-l border-[#E2E8F0] pl-2.5 dark:border-[#23273A]">
      {threads.length > 2 && (
        <div className="flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 text-[11px] text-[#0F172A] dark:border-[#2A3045] dark:bg-[#161925] dark:text-[#F5F6FA]">
          <Search className="h-3 w-3 shrink-0 text-[#64748B] dark:text-[#858BA0]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm khách..."
            className="w-full bg-transparent text-[11px] text-[#0F172A] outline-none placeholder:text-[#94A3B8] dark:text-[#F5F6FA] dark:placeholder:text-[#64748B]"
          />
        </div>
      )}

      {loading ? (
        <p className="px-2 py-1 text-[11px] text-[#64748B] dark:text-[#858BA0]">
          Đang tải phòng...
        </p>
      ) : filtered.length === 0 ? (
        <p className="px-2 py-1 text-[11px] text-[#64748B] dark:text-[#858BA0]">
          Không có khách hàng phù hợp
        </p>
      ) : (
        <div className="max-h-56 space-y-0.5 overflow-y-auto pr-0.5">
          {filtered.map((t) => {
            const active = t.id === selectedDealId;
            const online = (t.activeParticipants || 0) > 0;
            const hasWaiting = (t.waitingTasksCount || 0) > 0;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onSelectThread(t.id)}
                className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left transition ${
                  active
                    ? 'bg-white text-[#0F172A] shadow-2xs ring-1 ring-[#E2E8F0] dark:bg-[#1B1F30] dark:text-[#F5F6FA] dark:ring-[#2E344E]'
                    : 'text-[#475569] hover:bg-white/75 hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:bg-[#161925] dark:hover:text-[#F5F6FA]'
                }`}
              >
                <div className="relative flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#F1F5F9] text-[9.5px] font-bold text-[#334155] dark:bg-[#1E2436] dark:text-[#CBD5E1]">
                  {getInitials(t.clientName, 'KH')}
                  <span
                    className={`absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full ring-1 ring-white dark:ring-[#11131B] ${
                      online
                        ? 'bg-[#22C55E]'
                        : t.dealStatus === 'COMPLETED_UNLOCKED'
                        ? 'bg-[#94A3B8]'
                        : 'bg-[#F59E0B]'
                    }`}
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className={`truncate text-[12px] ${
                        active ? 'font-semibold' : 'font-medium'
                      }`}
                    >
                      {t.clientName}
                    </span>
                    {hasWaiting ? (
                      <span className="flex h-3.5 min-w-[14px] items-center justify-center rounded bg-[#EF4444] px-1 text-[9px] font-bold text-white">
                        {t.waitingTasksCount}
                      </span>
                    ) : (
                      <span className="font-mono text-[9.5px] text-[#64748B] dark:text-[#858BA0]">
                        #{t.roomCode}
                      </span>
                    )}
                  </div>
                  {t.lastMessageText && (
                    <p
                      className={`truncate text-[10.5px] ${
                        active
                          ? 'text-[#2563EB] dark:text-[#60A5FA]'
                          : 'text-[#64748B] dark:text-[#858BA0]'
                      }`}
                    >
                      {t.lastMessageText}
                    </p>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
