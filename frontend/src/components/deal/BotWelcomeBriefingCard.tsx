'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Bot,
  CheckCircle2,
  Loader2,
  MessageSquarePlus,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { apiFetch } from '@/lib/http';
import { approvePendingAddonQuote } from '@/lib/deal-ui.util';
import { formatVnd } from '@/lib/format';

interface BotWelcomeBriefingCardProps {
  room: any;
  roomToken: string;
  confirmingDeal?: boolean;
  onConfirmAgreement?: () => Promise<void>;
  onRefreshed: () => Promise<void>;
}

const STEPS = [
  { step: 1, label: '1. Ký thỏa thuận' },
  { step: 2, label: '2. Thực hiện' },
  { step: 3, label: '3. Nghiệm thu' },
  { step: 4, label: '4. Mở khóa file gốc' },
];

export default function BotWelcomeBriefingCard({
  room,
  roomToken,
  confirmingDeal = false,
  onConfirmAgreement,
  onRefreshed,
}: BotWelcomeBriefingCardProps) {
  const briefing = room?.botWelcomeBriefing;
  const [busyQuoteId, setBusyQuoteId] = useState<string | null>(null);
  const [acceptingPreview, setAcceptingPreview] = useState(false);

  if (!briefing) return null;

  const handleQuickApproveQuote = async (addonToken: string, id: string) => {
    setBusyQuoteId(id);
    try {
      await approvePendingAddonQuote(addonToken);
      await onRefreshed();
    } finally {
      setBusyQuoteId(null);
    }
  };

  const handleQuickNegotiateQuote = async (taskId: string) => {
    setBusyQuoteId(taskId);
    try {
      await apiFetch(
        `/api/public/rooms/${room.roomCode}/tasks/${taskId}/negotiate`,
        {
          method: 'POST',
          headers: { 'x-room-token': roomToken },
          body: JSON.stringify({}),
        },
      );
      await onRefreshed();
    } finally {
      setBusyQuoteId(null);
    }
  };

  const handleQuickAcceptPreview = async () => {
    setAcceptingPreview(true);
    try {
      await apiFetch(`/api/public/rooms/${room.roomCode}/accept-preview`, {
        method: 'POST',
        headers: { 'x-room-token': roomToken },
      });
      await onRefreshed();
    } finally {
      setAcceptingPreview(false);
    }
  };

  const pendingQuotes = briefing.pendingQuotes || [];

  return (
    <div
      data-testid="bot-welcome-briefing-card"
      className="mb-5 border-b border-lp-line pb-4 sm:mb-7 sm:pb-5"
    >
      {/* Clean Single-Line Header + Thin Progress Bar (Zero Nested Boxes) */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[#2563EB] text-white">
            <Bot className="h-3 w-3" />
          </span>
          <p className="truncate text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC] sm:text-[13.5px]">
            {briefing.greetingTitle}
          </p>
        </div>

        <span className="font-mono text-xs font-semibold text-[#0F172A] dark:text-[#93C5FD]">
          Tiến độ {briefing.progressPercent}%
        </span>
      </div>

      {/* Minimalist 2px Progress Track + Open Text Steps */}
      <div className="mt-3">
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E2E8F0] dark:bg-[#1E2436]">
          <div
            className="h-full rounded-full bg-[#2563EB] transition-all duration-300"
            style={{ width: `${Math.max(8, briefing.progressPercent || 0)}%` }}
          />
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
          {STEPS.map((s) => {
            const done =
              briefing.stageStep > s.step || briefing.progressPercent === 100;
            const current =
              briefing.stageStep === s.step && briefing.progressPercent < 100;
            return (
              <span
                key={s.step}
                className={
                  done
                    ? 'font-semibold text-[#15803D] dark:text-[#34D399]'
                    : current
                      ? 'font-bold text-[#2563EB] dark:text-[#60A5FA]'
                      : 'text-[#94A3B8] dark:text-[#64748B]'
                }
              >
                {s.label}
              </span>
            );
          })}
        </div>
      </div>

      {/* Concise Progress Headline */}
      <p className="mt-2.5 text-[13px] leading-relaxed text-[#334155] dark:text-[#CBD5E1]">
        {briefing.progressHeadline}
      </p>

      {/* Flat Hairline Pending Quote Approval Row */}
      {pendingQuotes.length > 0 && (
        <div className="mt-3.5 divide-y divide-[#F2F4F7] border-t border-[#EAECF0] pt-3">
          {pendingQuotes.map((q: any) => {
            const busy = busyQuoteId === q.id;
            return (
              <div
                key={q.id}
                className="flex flex-col justify-between gap-2.5 py-1.5 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 text-xs">
                  <span className="font-bold text-[#111318]">
                    Báo giá chờ duyệt: {q.title}
                  </span>
                  <span className="ml-2 whitespace-nowrap font-mono font-semibold text-[#15803D]">
                    +{formatVnd(q.fee)}
                  </span>
                  {q.addedDeadlineDays > 0 && (
                    <span className="text-[#667085]">{` · +${q.addedDeadlineDays} ngày`}</span>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleQuickApproveQuote(q.addonToken, q.id)}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#18B418] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#149E14] disabled:opacity-50"
                  >
                    {busy ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    )}
                    <span>{`Đồng ý (HĐ v${q.nextContractVersion}.0)`}</span>
                  </button>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleQuickNegotiateQuote(q.id)}
                    className="rounded-md px-2.5 py-1.5 text-xs font-medium text-[#475467] underline underline-offset-4 hover:text-[#111318]"
                  >
                    Trao đổi lại
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Clean Minimal Action Strip */}
      <div className="mt-3.5 flex flex-wrap items-center gap-3 border-t border-[#F2F4F7] pt-3 text-xs">
        {!room.clientConfirmedAt && onConfirmAgreement && (
          <button
            type="button"
            onClick={onConfirmAgreement}
            disabled={confirmingDeal}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#111318] px-3.5 py-1.5 font-semibold text-white hover:bg-[#262932] disabled:opacity-50"
          >
            {confirmingDeal ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <ShieldCheck className="h-3.5 w-3.5" />
            )}
            <span>Ký xác nhận điều khoản</span>
          </button>
        )}

        {room.clientConfirmedAt &&
          (room.files || []).length > 0 &&
          !room.previewAcceptedAt &&
          !room.isUnlocked &&
          room.dealStatus !== 'DISPUTED' &&
          room.dealStatus !== 'REVISION_REQUESTED' && (
            <button
              type="button"
              onClick={handleQuickAcceptPreview}
              disabled={acceptingPreview}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#18B418] px-3.5 py-1.5 font-semibold text-white hover:bg-[#149E14] disabled:opacity-50"
            >
              {acceptingPreview ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5" />
              )}
              <span>Nghiệm thu đạt · Mở mã QR</span>
            </button>
          )}

        <Link
          href={`/room/${room.roomCode}/chat`}
          className="inline-flex items-center gap-1.5 font-semibold text-[#2563EB] transition hover:underline dark:text-[#60A5FA]"
        >
          <MessageSquarePlus className="h-3.5 w-3.5" />
          <span>Trao đổi &amp; @bot với {room.brandName}</span>
        </Link>
      </div>
    </div>
  );
}
