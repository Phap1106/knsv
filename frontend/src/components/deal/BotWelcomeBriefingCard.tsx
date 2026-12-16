'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Bot,
  CheckCircle2,
  Loader2,
  MessageSquarePlus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { apiFetch } from '@/lib/http';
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
      await apiFetch(`/api/public/addons/${addonToken}/approve`, {
        method: 'POST',
      });
      await onRefreshed();
    } finally {
      setBusyQuoteId(null);
    }
  };

  const handleQuickNegotiateQuote = async (taskId: string) => {
    setBusyQuoteId(taskId);
    try {
      await apiFetch(`/api/public/rooms/${room.roomCode}/tasks/${taskId}/negotiate`, {
        method: 'POST',
        headers: { 'x-room-token': roomToken },
        body: JSON.stringify({}),
      });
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
      className="paper-card mb-6 overflow-hidden rounded-xl border border-[#D9D6FE] bg-white"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F2F4F7] bg-[#F9F8FF] px-5 py-3">
        <div className="flex min-w-0 items-center gap-2">
          <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#5925DC] text-white">
            <Bot className="h-3.5 w-3.5" />
          </span>
          <p className="truncate text-xs font-bold text-[#111318] sm:text-[13.5px]">
            {briefing.greetingTitle}
          </p>
          {briefing.isReturningVisit && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#EDE9FE] px-2 py-0.5 font-mono text-[10.5px] font-semibold text-[#5925DC]">
              <RefreshCw className="h-2.5 w-2.5" />
              {`Lần mở #${briefing.visitCount}`}
            </span>
          )}
        </div>

        <span className="font-mono text-xs font-bold text-[#5925DC]">
          Tiến độ {briefing.progressPercent}%
        </span>
      </div>

      <div className="space-y-3.5 px-5 py-4">
        {/* 4-Step Visual Progress Bar */}
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          {STEPS.map((s) => {
            const done = briefing.stageStep > s.step || briefing.progressPercent === 100;
            const current = briefing.stageStep === s.step && briefing.progressPercent < 100;
            return (
              <div
                key={s.step}
                className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                  done
                    ? 'border-[#ABEFC6] bg-[#ECFDF3] text-[#15803D]'
                    : current
                      ? 'border-[#5925DC] bg-[#F4F3FF] text-[#5925DC]'
                      : 'border-[#EAECF0] bg-[#F8F9FB] text-[#98A2B3]'
                }`}
              >
                {s.label}
              </div>
            );
          })}
        </div>

        {/* Concise Bot Progress Headline */}
        <p className="text-[13px] leading-relaxed text-[#344054]">
          {briefing.progressHeadline}
        </p>

        {/* Quick Data Highlights */}
        <div className="flex flex-wrap gap-1.5">
          {(briefing.highlights || []).map((item: string, idx: number) => (
            <span
              key={idx}
              className="rounded-md border border-[#E4E7EC] bg-[#F8F9FB] px-2.5 py-1 text-[11.5px] font-medium text-[#344054]"
            >
              {item}
            </span>
          ))}
        </div>

        {/* 1-Click Inline Pending Quote Approval Banner */}
        {pendingQuotes.length > 0 && (
          <div className="space-y-2 rounded-xl border border-[#D9D6FE] bg-[#F9F8FF] p-3.5">
            {pendingQuotes.map((q: any) => {
              const busy = busyQuoteId === q.id;
              return (
                <div
                  key={q.id}
                  className="flex flex-col justify-between gap-2.5 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#111318]">
                      Báo giá Task chờ bạn xác nhận: {q.title}
                    </p>
                    <p className="mt-0.5 text-[11.5px] text-[#475467]">
                      Chi phí:{' '}
                      <strong className="font-mono text-[#15803D]">
                        +{formatVnd(q.fee)}
                      </strong>
                      {q.addedDeadlineDays > 0 ? ` • +${q.addedDeadlineDays} ngày` : ''}
                      {q.addedFreeRevisions > 0
                        ? ` • +${q.addedFreeRevisions} lượt sửa`
                        : ''}
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleQuickApproveQuote(q.addonToken, q.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#18B418] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#149E14] disabled:opacity-50"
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
                      className="rounded-lg border border-[#D0D5DD] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#344054] hover:bg-[#F9FAFB]"
                    >
                      Trao đổi lại
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Fast Action Bar */}
        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          {!room.clientConfirmedAt && onConfirmAgreement && (
            <button
              type="button"
              onClick={onConfirmAgreement}
              disabled={confirmingDeal}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#18B418] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#149E14] disabled:opacity-50"
            >
              {confirmingDeal ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <ShieldCheck className="h-3.5 w-3.5" />
              )}
              <span>Ký xác nhận điều khoản ngay</span>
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
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#18B418] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#149E14] disabled:opacity-50"
              >
                {acceptingPreview ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                )}
                <span>Nghiệm thu đạt • Mở mã QR</span>
              </button>
            )}

          <Link
            href={`/room/${room.roomCode}/chat`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D9D6FE] bg-[#F9F8FF] px-3 py-1.5 text-xs font-semibold text-[#5925DC] hover:bg-[#F4F3FF]"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Hỏi @bot tiến độ / Thêm việc mới</span>
          </Link>

          <Link
            href={`/room/${room.roomCode}/chat`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D0D5DD] bg-white px-3 py-1.5 text-xs font-medium text-[#344054] hover:bg-[#F9FAFB]"
          >
            <MessageSquarePlus className="h-3.5 w-3.5" />
            <span>Chat với {room.brandName}</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
