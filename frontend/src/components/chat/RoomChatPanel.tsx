'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Bot,
  ClipboardList,
  ExternalLink,
  FilePlus2,
  Loader2,
  SendHorizontal,
} from 'lucide-react';
import ChatMessageItem from './ChatMessageItem';
import ChatQuickActionsBar from './ChatQuickActionsBar';
import FreelancerTaskQueuePanel from './FreelancerTaskQueuePanel';
import ChangeOrderModal from './ChangeOrderModal';
import { ApiError, apiFetch } from '@/lib/http';
import { formatVnd } from '@/lib/format';
import { RoomMessageItem, RoomTaskItem } from '@/lib/types';

interface RoomSummaryMeta {
  title: string;
  totalAmount: number;
  remainingAmount: number;
  usedRevisions: number;
  maxFreeRevisions: number;
  isConfirmed: boolean;
  detailHref?: string;
}

interface RoomChatPanelProps {
  viewerRole: 'OWNER' | 'CLIENT';
  roomCode: string;
  counterpartName: string;
  dealId?: string;
  roomGuestToken?: string;
  agreementVersion?: number;
  botWelcomeBriefing?: any;
  taskQueue?: RoomTaskItem[];
  messages: RoomMessageItem[];
  activeParticipants: number;
  maxParticipants: number;
  roomSummary?: RoomSummaryMeta;
  embeddedInRoomTab?: boolean;
  typingNotice?: string | null;
  onEmitTyping?: (isTyping: boolean) => void;
  onMessagesUpdated: () => void;
  onQuotaExceeded?: (err: ApiError) => void;
}

export default function RoomChatPanel({
  viewerRole,
  roomCode,
  counterpartName,
  dealId,
  roomGuestToken,
  agreementVersion = 1,
  botWelcomeBriefing,
  taskQueue = [],
  messages,
  activeParticipants,
  maxParticipants,
  roomSummary,
  embeddedInRoomTab = false,
  typingNotice,
  onEmitTyping,
  onMessagesUpdated,
}: RoomChatPanelProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const typingTimerRef = useRef<NodeJS.Timeout | null>(null);

  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [botProcessing, setBotProcessing] = useState(false);
  const [approvingToken, setApprovingToken] = useState<string | null>(null);
  const [negotiatingTaskId, setNegotiatingTaskId] = useState<string | null>(null);
  const [copiedAddonToken, setCopiedAddonToken] = useState<string | null>(null);
  const [chatError, setChatError] = useState('');
  const [showTaskQueue, setShowTaskQueue] = useState(false);
  const [manualModalOpen, setManualModalOpen] = useState(false);

  const waitingForOwnerCount = taskQueue.filter(
    (t) =>
      t.addonStatus === 'WAITING_FREELANCER' ||
      t.addonStatus === 'NEGOTIATING' ||
      t.addonStatus === 'CLIENT_REQUESTED',
  ).length;

  const waitingForClientCount = taskQueue.filter(
    (t) => t.addonStatus === 'PENDING',
  ).length;

  useEffect(() => {
    if (viewerRole === 'OWNER' && waitingForOwnerCount > 0) {
      setShowTaskQueue(true);
    }
  }, [viewerRole, waitingForOwnerCount, roomCode]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages.length, typingNotice, botProcessing]);

  const handleDraftChange = (val: string) => {
    setDraft(val);
    if (!onEmitTyping) return;
    onEmitTyping(val.trim().length > 0);
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    typingTimerRef.current = setTimeout(() => onEmitTyping(false), 2200);
  };

  const insertBotTag = () => {
    const trimmed = draft.trim();
    const nextVal = trimmed.toLowerCase().includes('@bot')
      ? draft
      : `@bot ${trimmed}`;
    setDraft(nextVal);
    setTimeout(() => textareaRef.current?.focus(), 20);
  };

  const sendMessage = async (overrideText?: string) => {
    const content = (overrideText ?? draft).trim();
    if (!content || sending) return;
    const mentionsBot = /(?:^|\s)@(bot|ai)\b/i.test(content);

    setChatError('');
    setSending(true);
    if (mentionsBot) setBotProcessing(true);

    try {
      if (viewerRole === 'OWNER' && dealId) {
        await apiFetch(`/api/deals/${dealId}/messages`, {
          method: 'POST',
          body: JSON.stringify({ content }),
        });
      } else {
        await apiFetch(`/api/public/rooms/${roomCode}/messages`, {
          method: 'POST',
          headers: roomGuestToken ? { 'x-room-token': roomGuestToken } : {},
          body: JSON.stringify({ content }),
        });
      }
      if (!overrideText) setDraft('');
      onEmitTyping?.(false);
      onMessagesUpdated();
    } catch (err: any) {
      setChatError(err.message || 'Không thể gửi tin nhắn');
    } finally {
      setSending(false);
      setBotProcessing(false);
    }
  };

  const handleApproveInlineAddon = async (addonToken: string) => {
    setApprovingToken(addonToken);
    setChatError('');
    try {
      await apiFetch(`/api/public/addons/${addonToken}/approve`, {
        method: 'POST',
      });
      onMessagesUpdated();
    } catch (err: any) {
      setChatError(err.message || 'Không thể xác nhận Task bổ sung');
    } finally {
      setApprovingToken(null);
    }
  };

  const handleNegotiateTaskByClient = async (taskId: string) => {
    setNegotiatingTaskId(taskId);
    setChatError('');
    try {
      await apiFetch(`/api/public/rooms/${roomCode}/tasks/${taskId}/negotiate`, {
        method: 'POST',
        headers: roomGuestToken ? { 'x-room-token': roomGuestToken } : {},
        body: JSON.stringify({}),
      });
      onMessagesUpdated();
    } catch (err: any) {
      setChatError(err.message || 'Không thể chuyển trạng thái trao đổi');
    } finally {
      setNegotiatingTaskId(null);
    }
  };

  const handleCopyAddonLink = (addonToken: string) => {
    navigator.clipboard.writeText(`${window.location.origin}/addon/${addonToken}`);
    setCopiedAddonToken(addonToken);
    setTimeout(() => setCopiedAddonToken(null), 1800);
  };

  const hasBotDraftTag = /(?:^|\s)@(bot|ai)\b/i.test(draft);

  return (
    <div
      className={`flex w-full flex-col overflow-hidden bg-white ${
        embeddedInRoomTab
          ? 'paper-card h-[650px] rounded-xl'
          : 'h-[calc(100vh-56px)] min-h-[520px]'
      }`}
    >
      {viewerRole === 'OWNER' && dealId && (
        <ChangeOrderModal
          open={manualModalOpen}
          dealId={dealId}
          nextContractVersion={agreementVersion + 1}
          onClose={() => setManualModalOpen(false)}
          onCreated={onMessagesUpdated}
        />
      )}

      {/* Top Context & Task Queue Toggle Bar */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#EAECF0] bg-white px-4 py-2.5 sm:px-5">
        <div className="flex min-w-0 items-center gap-2">
          <span className="h-2 w-2 shrink-0 rounded-full bg-[#22C55E]" />
          <h2 className="truncate text-sm font-bold text-[#111318]">
            {counterpartName}
          </h2>
          <span className="rounded bg-[#F2F4F7] px-2 py-0.5 font-mono text-xs text-[#475467]">
            #{roomCode}
          </span>
          <span className="rounded bg-[#ECFDF3] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#15803D]">
            HĐ v{agreementVersion}.0
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => setShowTaskQueue((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
              showTaskQueue
                ? 'border-[#111318] bg-[#111318] text-white'
                : (viewerRole === 'OWNER' && waitingForOwnerCount > 0) ||
                  (viewerRole === 'CLIENT' && waitingForClientCount > 0)
                ? 'border-[#FEC84B] bg-[#FFFAEB] text-[#B54708]'
                : 'border-[#D0D5DD] bg-white text-[#111318] hover:bg-[#F9FAFB]'
            }`}
          >
            <ClipboardList className="h-3.5 w-3.5" />
            <span>
              {viewerRole === 'OWNER'
                ? `Danh sách Task chờ (${waitingForOwnerCount})`
                : `Task & Phụ lục (${taskQueue.length})`}
            </span>
          </button>

          {roomSummary?.detailHref && (
            <Link
              href={roomSummary.detailHref}
              className="inline-flex items-center gap-1 rounded-lg border border-[#D0D5DD] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#111318] hover:bg-[#F9FAFB]"
            >
              <span className="hidden sm:inline">
                {formatVnd(roomSummary.totalAmount)} •
              </span>
              <span>Hợp đồng & QR</span>
              <ExternalLink className="h-3 w-3" />
            </Link>
          )}

          {!roomSummary && (
            <span className="text-[11.5px] text-[#667085]">
              {activeParticipants}/{maxParticipants} người
            </span>
          )}
        </div>
      </div>

      {/* Collapsible Task Queue Panel (Waiting -> Negotiating -> Quote -> Contract v2) */}
      {showTaskQueue && (
        <FreelancerTaskQueuePanel
          viewerRole={viewerRole}
          dealId={dealId}
          roomCode={roomCode}
          roomGuestToken={roomGuestToken}
          currentContractVersion={agreementVersion}
          tasks={taskQueue}
          onUpdated={onMessagesUpdated}
          onClose={() => setShowTaskQueue(false)}
        />
      )}

      {/* Clean Message Stream */}
      <div
        ref={scrollRef}
        className="flex-1 space-y-4 overflow-y-auto bg-white px-4 py-5 sm:px-6"
      >
        {viewerRole === 'CLIENT' && botWelcomeBriefing && (
          <div className="rounded-xl border border-[#D9D6FE] bg-[#F9F8FF] px-4 py-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-bold text-[#5925DC]">
                <Bot className="h-3.5 w-3.5" />
                {botWelcomeBriefing.greetingTitle}
              </span>
              <span className="font-mono text-[11px] font-semibold text-[#5925DC]">
                Tiến độ {botWelcomeBriefing.progressPercent}%
              </span>
            </div>
            <p className="mt-1 leading-relaxed text-[#344054]">
              {botWelcomeBriefing.progressHeadline}
            </p>
          </div>
        )}

        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <p className="text-sm font-semibold text-[#111318]">
              Bắt đầu trao đổi trong phòng #{roomCode}
            </p>
            <p className="mt-1 max-w-md text-xs leading-relaxed text-[#667085]">
              Trò chuyện trực tiếp hoặc gõ{' '}
              <strong className="font-mono text-[#111318]">
                @bot nội dung task
              </strong>{' '}
              để PactVault Bot tự động ghi nhận yêu cầu mới vào Danh sách Task chờ báo giá.
            </p>
          </div>
        ) : (
          messages.map((msg) => (
            <ChatMessageItem
              key={msg.id}
              msg={msg}
              viewerRole={viewerRole}
              currentContractVersion={agreementVersion}
              approvingToken={approvingToken}
              negotiatingTaskId={negotiatingTaskId}
              copiedAddonToken={copiedAddonToken}
              onApproveInlineAddon={handleApproveInlineAddon}
              onNegotiateTaskByClient={handleNegotiateTaskByClient}
              onOpenTaskQueue={() => setShowTaskQueue(true)}
              onCopyAddonLink={handleCopyAddonLink}
            />
          ))
        )}

        {botProcessing && (
          <div className="flex items-center gap-2 pl-2 text-xs font-medium text-[#5925DC]">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            <span>
              PactVault Bot (@bot) đang phân loại yêu cầu và cập nhật Danh sách Task chờ...
            </span>
          </div>
        )}

        {typingNotice && (
          <div className="flex items-center gap-2 pl-2 text-xs text-[#667085]">
            <span className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-[#667085]" />
            <span>{typingNotice}</span>
          </div>
        )}
      </div>

      {/* ONE SINGLE SMART COMPOSER WITH @bot AUTO-TAG */}
      <div className="border-t border-[#EAECF0] bg-[#F8F9FB] px-4 py-3 sm:px-6">
        {chatError && (
          <p className="mb-2 text-xs font-medium text-[#D92D20]">{chatError}</p>
        )}

        <ChatQuickActionsBar
          viewerRole={viewerRole}
          agreementVersion={agreementVersion}
          sending={sending}
          onQuickSend={(txt) => sendMessage(txt)}
          onPrefillDraft={(txt) => {
            setDraft(txt);
            setTimeout(() => textareaRef.current?.focus(), 20);
          }}
          onOpenManualModal={
            viewerRole === 'OWNER' && dealId
              ? () => setManualModalOpen(true)
              : undefined
          }
        />

        <div
          className={`rounded-xl border bg-white p-3 transition ${
            hasBotDraftTag
              ? 'border-[#5925DC] ring-1 ring-[#5925DC]/20'
              : 'border-[#D0D5DD] focus-within:border-[#111318]'
          }`}
        >
          {hasBotDraftTag && (
            <div className="mb-2 flex items-center gap-1.5 rounded-lg bg-[#F9F8FF] px-2.5 py-1 text-[11px] font-medium text-[#5925DC]">
              <Bot className="h-3.5 w-3.5 shrink-0" />
              <span>
                Đang gọi PactVault Bot (@bot) — nếu là công việc mới, bot sẽ tự chuyển vào Danh sách Task chờ cho Freelancer báo giá.
              </span>
            </div>
          )}

          <textarea
            ref={textareaRef}
            rows={2}
            value={draft}
            onChange={(e) => handleDraftChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                sendMessage();
              }
            }}
            placeholder={
              viewerRole === 'CLIENT'
                ? 'Nhắn tin bình thường, hoặc gõ "@bot nội dung task mới" để bot ghi vào danh sách chờ...'
                : 'Nhập tin nhắn trao đổi với khách hàng... (Có thể gõ @bot để hỏi bot)'
            }
            className="w-full resize-none bg-transparent text-[14px] leading-relaxed text-[#111318] outline-none placeholder:text-[#98A2B3]"
          />

          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={insertBotTag}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D9D6FE] bg-[#F9F8FF] px-2.5 py-1.5 text-xs font-semibold text-[#5925DC] transition hover:bg-[#F4F3FF]"
              >
                <Bot className="h-3.5 w-3.5" />
                <span>
                  {viewerRole === 'CLIENT'
                    ? 'Gọi @bot thêm Task mới'
                    : 'Gắn thẻ @bot'}
                </span>
              </button>

              {viewerRole === 'OWNER' && dealId && (
                <button
                  type="button"
                  onClick={() => setManualModalOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E7EC] bg-[#F8F9FB] px-2.5 py-1.5 text-xs font-medium text-[#344054] transition hover:bg-[#F2F4F7] hover:text-[#111318]"
                >
                  <FilePlus2 className="h-3.5 w-3.5" />
                  <span>+ Thêm Task thủ công</span>
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => sendMessage()}
              disabled={sending || !draft.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#111318] px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-[#262932] disabled:bg-[#EAECF0] disabled:text-[#98A2B3]"
            >
              {sending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <SendHorizontal className="h-3.5 w-3.5" />
              )}
              <span>{hasBotDraftTag ? 'Gửi cho @bot' : 'Gửi'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
