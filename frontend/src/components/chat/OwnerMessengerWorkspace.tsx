'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Bot,
  ClipboardList,
  ExternalLink,
  Info,
  Loader2,
  Paperclip,
  Send,
  X,
} from 'lucide-react';
import MessengerBubbleStream from './MessengerBubbleStream';
import OwnerMessengerContextRail from './OwnerMessengerContextRail';
import FreelancerTaskQueuePanel from './FreelancerTaskQueuePanel';
import CenteredSelect from '@/components/ui/CenteredSelect';
import ChangeOrderModal from './ChangeOrderModal';
import { apiFetch } from '@/lib/http';
import {
  convertRoomMessageToTaskApi,
  uploadRoomChatImageApi,
} from '@/lib/chat-actions.util';
import { formatVnd, getInitials } from '@/lib/format';

interface OwnerMessengerWorkspaceProps {
  deals: any[];
  selectedDealId: string;
  activeDeal: any;
  typingNotice: string | null;
  onSelectDeal: (dealId: string) => void;
  onEmitTyping: (isTyping: boolean) => void;
  onMessagesUpdated: () => void;
}

/** Giao diện Messenger đồng bộ tone trắng hệ thống chính & Dark Mode (giữ nguyên bố cục 3 phần). */
export default function OwnerMessengerWorkspace({
  deals,
  selectedDealId,
  activeDeal,
  typingNotice,
  onSelectDeal,
  onEmitTyping,
  onMessagesUpdated,
}: OwnerMessengerWorkspaceProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const typingTimerRef = useRef<NodeJS.Timeout | null>(null);

  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [botProcessing, setBotProcessing] = useState(false);
  const [chatError, setChatError] = useState('');
  const [showInfoRail, setShowInfoRail] = useState(true);
  const [showTaskQueue, setShowTaskQueue] = useState(false);
  const [manualModalOpen, setManualModalOpen] = useState(false);
  const [copiedAddonToken, setCopiedAddonToken] = useState<string | null>(null);
  const [convertingMsgId, setConvertingMsgId] = useState<string | null>(null);
  const [pendingImage, setPendingImage] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const messages = activeDeal?.messages || [];
  const taskQueue = activeDeal?.taskQueue || [];
  const waitingCount = taskQueue.filter((t: any) =>
    ['WAITING_FREELANCER', 'NEGOTIATING', 'CLIENT_REQUESTED'].includes(t.addonStatus),
  ).length;
  const visibleTaskCount = waitingCount > 0 ? waitingCount : taskQueue.length;
  const hasBotTag = /(?:^|\s)@(bot|ai)\b/i.test(draft);

  useEffect(() => {
    if (!pendingImage) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(pendingImage);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [pendingImage]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages.length, selectedDealId, typingNotice, botProcessing]);

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(112, Math.max(24, el.scrollHeight))}px`;
  }, [draft]);

  const handleDraftChange = (val: string) => {
    setDraft(val);
    onEmitTyping(val.trim().length > 0);
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    typingTimerRef.current = setTimeout(() => onEmitTyping(false), 2200);
  };

  const toggleBotTag = () => {
    const trimmed = draft.trim();
    const nextVal = hasBotTag
      ? trimmed.replace(/(?:^|\s)@(bot|ai)\b[:,.!\-]?\s*/gi, ' ').trim()
      : `@bot ${trimmed}`.trimStart();
    setDraft(nextVal);
    setTimeout(() => inputRef.current?.focus(), 20);
  };

  const handleSend = async () => {
    if (!activeDeal || sending) return;
    if (pendingImage) {
      const fileToSend = pendingImage;
      setPendingImage(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      setSending(true);
      setChatError('');
      try {
        await uploadRoomChatImageApi({
          viewerRole: 'OWNER',
          dealId: activeDeal.id,
          roomCode: activeDeal.roomCode,
          file: fileToSend,
          caption: draft,
        });
        setDraft('');
        onMessagesUpdated();
      } catch (err: any) {
        setChatError(err.message || 'Không thể gửi ảnh đính kèm');
      } finally {
        setSending(false);
      }
      return;
    }

    const content = draft.trim();
    if (!content) return;
    const mentionsBot = /(?:^|\s)@(bot|ai)\b/i.test(content);
    setSending(true);
    setChatError('');
    if (mentionsBot) setBotProcessing(true);
    try {
      await apiFetch(`/api/deals/${activeDeal.id}/messages`, {
        method: 'POST',
        body: JSON.stringify({ content }),
      });
      setDraft('');
      onEmitTyping(false);
      onMessagesUpdated();
    } catch (err: any) {
      setChatError(err.message || 'Không thể gửi tin nhắn');
    } finally {
      setSending(false);
      setBotProcessing(false);
    }
  };

  const handleConvertMsgToTask = async (messageId: string) => {
    if (!activeDeal) return;
    setConvertingMsgId(messageId);
    try {
      await convertRoomMessageToTaskApi({
        viewerRole: 'OWNER',
        dealId: activeDeal.id,
        roomCode: activeDeal.roomCode,
        messageId,
      });
      onMessagesUpdated();
    } catch (err: any) {
      setChatError(err.message || 'Không thể chuyển tin nhắn thành Task');
    } finally {
      setConvertingMsgId(null);
    }
  };

  return (
    <div className="flex h-[calc(100dvh-64px)] min-h-[540px] w-full overflow-hidden border-t border-[#EAECF0] bg-white dark:border-[#23273A] dark:bg-[#0B0C10]">
      {activeDeal && (
        <ChangeOrderModal
          open={manualModalOpen}
          dealId={activeDeal.id}
          nextContractVersion={(activeDeal.agreementVersion || 1) + 1}
          onClose={() => setManualModalOpen(false)}
          onCreated={onMessagesUpdated}
        />
      )}

      {/* MAIN CHAT COLUMN */}
      <div className="flex min-w-0 flex-1 flex-col bg-white dark:bg-[#0B0C10]">
        {activeDeal ? (
          <>
            <div className="flex min-h-[58px] shrink-0 items-center justify-between gap-2 border-b border-[#EAECF0] bg-white px-3.5 py-2 dark:border-[#23273A] dark:bg-[#0B0C10] sm:h-[62px] sm:px-5 sm:py-0">
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#E2E8F0] bg-[#F8FAFC] text-xs font-bold text-[#334155] dark:border-[#2A3045] dark:bg-[#161925] dark:text-[#CBD5E1]">
                  {getInitials(activeDeal.clientName, 'KH')}
                  <span
                    className={`absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full ring-2 ring-white dark:ring-[#0B0C10] ${
                      (activeDeal.activeParticipantCount || 0) > 0
                        ? 'bg-[#22C55E]'
                        : 'bg-[#F59E0B]'
                    }`}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 sm:gap-2">
                    <h2 className="truncate text-[14px] font-bold text-[#0F172A] dark:text-[#F5F6FA]">
                      {activeDeal.clientName}
                    </h2>
                    <span className="shrink-0 whitespace-nowrap rounded border border-[#E2E8F0] bg-[#F8FAFC] px-1.5 py-0.5 font-mono text-[10.5px] font-semibold text-[#475569] dark:border-[#2A3045] dark:bg-[#161925] dark:text-[#CBD5E1]">
                      #{activeDeal.roomCode}
                    </span>
                  </div>
                  <p className="truncate text-[11.5px] text-[#64748B] dark:text-[#858BA0]">
                    {activeDeal.title} • <span className="whitespace-nowrap">{formatVnd(activeDeal.totalAmount)}</span>
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowTaskQueue((v) => !v)}
                  className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                    showTaskQueue
                      ? 'border-[#BFDBFE] bg-[#EFF6FF] text-[#2563EB] dark:border-[#3B82F6]/40 dark:bg-[#172554]/50 dark:text-[#60A5FA]'
                      : waitingCount > 0
                      ? 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309] dark:border-[#78350F] dark:bg-[#451A03]/60 dark:text-[#FBBF24]'
                      : 'border-[#E2E8F0] bg-white text-[#334155] hover:bg-[#F8FAFC] dark:border-[#2A3045] dark:bg-[#151824] dark:text-[#CBD5E1] dark:hover:bg-[#1B1F30]'
                  }`}
                >
                  <ClipboardList className="h-4 w-4" />
                  <span className="hidden sm:inline">Task ({visibleTaskCount})</span>
                </button>

                <Link
                  href={`/dashboard/deals/${activeDeal.id}`}
                  title="Mở chi tiết phòng & két bàn giao"
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#334155] hover:bg-[#F8FAFC] dark:border-[#2A3045] dark:bg-[#151824] dark:text-[#CBD5E1] dark:hover:bg-[#1B1F30]"
                >
                  <ExternalLink className="h-4 w-4" />
                  <span className="hidden sm:inline">Chi tiết</span>
                </Link>

                <button
                  type="button"
                  onClick={() => setShowInfoRail((v) => !v)}
                  title="Ẩn/hiện bảng thông tin bên phải"
                  className={`hidden min-h-[34px] items-center justify-center rounded-lg border px-2 py-1.5 transition lg:inline-flex ${
                    showInfoRail
                      ? 'border-[#BFDBFE] bg-[#EFF6FF] text-[#2563EB] dark:border-[#3B82F6]/40 dark:bg-[#172554]/50 dark:text-[#60A5FA]'
                      : 'border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F8FAFC] dark:border-[#2A3045] dark:bg-[#151824] dark:text-[#CBD5E1]'
                  }`}
                >
                  <Info className="h-4 w-4" />
                </button>
              </div>
            </div>

            {deals.length > 1 && (
              <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#EAECF0] bg-[#F8FAFC] px-4 py-1.5 text-xs dark:border-[#23273A] dark:bg-[#11131B] lg:hidden">
                <span className="shrink-0 font-medium text-[#64748B] dark:text-[#858BA0]">
                  Phòng chat:
                </span>
                <div className="min-w-0 flex-1">
                  <CenteredSelect
                    value={selectedDealId}
                    onChange={onSelectDeal}
                    ariaLabel="Chọn khách hàng"
                    options={deals.map((d) => ({
                      value: d.id,
                      label: `${d.clientName} (#${d.roomCode}) — ${d.title}`,
                    }))}
                    className="h-8 rounded-md border border-[#E2E8F0] bg-white px-2.5 text-xs font-semibold text-[#0F172A] dark:border-[#2A3045] dark:bg-[#161925] dark:text-[#F5F6FA]"
                    iconClassName="h-3.5 w-3.5 text-[#64748B]"
                  />
                </div>
              </div>
            )}

            {showTaskQueue && (
              <FreelancerTaskQueuePanel
                viewerRole="OWNER"
                dealId={activeDeal.id}
                roomCode={activeDeal.roomCode}
                currentContractVersion={activeDeal.agreementVersion || 1}
                tasks={taskQueue}
                onUpdated={onMessagesUpdated}
                onClose={() => setShowTaskQueue(false)}
              />
            )}

            <div
              ref={scrollRef}
              className="min-h-0 flex-1 overflow-y-auto bg-white px-4 py-4 dark:bg-[#0B0C10] sm:px-6"
            >
              <MessengerBubbleStream
                messages={messages}
                viewerRole="OWNER"
                counterpartName={activeDeal.clientName}
                currentContractVersion={activeDeal.agreementVersion || 1}
                approvingToken={null}
                negotiatingTaskId={null}
                copiedAddonToken={copiedAddonToken}
                convertingMsgId={convertingMsgId}
                onApproveInlineAddon={() => {}}
                onNegotiateTaskByClient={() => {}}
                onOpenTaskQueue={() => setShowTaskQueue(true)}
                onCopyAddonLink={(tok) => {
                  navigator.clipboard.writeText(`${window.location.origin}/addon/${tok}`);
                  setCopiedAddonToken(tok);
                  setTimeout(() => setCopiedAddonToken(null), 1600);
                }}
                onConvertMessageToTask={handleConvertMsgToTask}
              />
            </div>

            {(typingNotice || botProcessing) && (
              <div className="flex shrink-0 items-center gap-2 bg-white px-5 py-1 text-xs text-[#2563EB] dark:bg-[#0B0C10] dark:text-[#60A5FA]">
                <span className="inline-flex gap-0.5">
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#2563EB] dark:bg-[#60A5FA]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#2563EB] [animation-delay:120ms] dark:bg-[#60A5FA]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#2563EB] [animation-delay:240ms] dark:bg-[#60A5FA]" />
                </span>
                <span>
                  {botProcessing ? '@bot đang xử lý yêu cầu...' : typingNotice}
                </span>
              </div>
            )}

            <footer className="shrink-0 border-t border-[#EAECF0] bg-white px-4 py-2.5 dark:border-[#23273A] dark:bg-[#0B0C10] sm:px-5">
              {chatError && (
                <p className="mb-1.5 text-xs font-medium text-[#B42318] dark:text-[#FCA5A5]">
                  {chatError}
                </p>
              )}

              {pendingImage && previewUrl && (
                <div className="mb-2 inline-flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-1.5 pr-2.5 text-xs dark:border-[#2A3045] dark:bg-[#161925]">
                  <img
                    src={previewUrl}
                    alt="Ảnh đính kèm"
                    className="h-9 w-9 rounded-lg object-cover"
                  />
                  <span className="max-w-[180px] truncate font-medium text-[#0F172A] dark:text-[#F5F6FA]">
                    {pendingImage.name || 'Ảnh dán từ clipboard'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setPendingImage(null);
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }}
                    className="rounded p-0.5 text-[#64748B] hover:bg-[#E2E8F0] dark:text-[#94A3B8] dark:hover:bg-[#23273A]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              <div className="flex items-end gap-2">
                <label
                  title="Đính kèm ảnh"
                  className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] transition hover:bg-[#F1F5F9] hover:text-[#0F172A] dark:border-[#2A3045] dark:bg-[#161925] dark:text-[#CBD5E1] dark:hover:bg-[#1E2436]"
                >
                  <Paperclip className="h-4 w-4" />
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) setPendingImage(f);
                    }}
                  />
                </label>

                <button
                  type="button"
                  onClick={toggleBotTag}
                  title="Gắn thẻ @bot để hỏi trợ lý"
                  className={`flex h-9 shrink-0 items-center gap-1 rounded-full border px-2.5 text-xs font-semibold transition ${
                    hasBotTag
                      ? 'border-[#BFDBFE] bg-[#EFF6FF] text-[#2563EB] dark:border-[#3B82F6]/40 dark:bg-[#172554]/60 dark:text-[#60A5FA]'
                      : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A] dark:border-[#2A3045] dark:bg-[#161925] dark:text-[#CBD5E1] dark:hover:bg-[#1E2436]'
                  }`}
                >
                  <Bot className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">@bot</span>
                </button>

                <div className="flex min-h-[38px] flex-1 items-center rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-1.5 focus-within:border-[#2563EB] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#2563EB]/10 dark:border-[#2A3045] dark:bg-[#161925] dark:focus-within:border-[#3B82F6] dark:focus-within:bg-[#1B1F30]">
                  <textarea
                    ref={inputRef}
                    rows={1}
                    value={draft}
                    onChange={(e) => handleDraftChange(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSend();
                      }
                    }}
                    placeholder="Nhập tin nhắn trao đổi với khách hàng..."
                    className="max-h-[112px] min-h-[24px] w-full resize-none bg-transparent text-[13.5px] leading-snug text-[#0F172A] outline-none placeholder:text-[#94A3B8] dark:text-[#F5F6FA] dark:placeholder:text-[#64748B]"
                  />
                </div>

                <button
                  type="button"
                  onClick={handleSend}
                  disabled={sending || (!draft.trim() && !pendingImage)}
                  aria-label="Gửi tin nhắn"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#2563EB] text-white transition hover:bg-[#1D4ED8] disabled:bg-[#F1F5F9] disabled:text-[#94A3B8] dark:disabled:bg-[#1A1E2E] dark:disabled:text-[#475569]"
                >
                  {sending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                </button>
              </div>

              <p className="mt-1.5 text-center text-[10.5px] text-[#94A3B8] dark:text-[#64748B]">
                AI có thể sai sót, hãy kiểm tra kĩ trước khi dùng nội dung
              </p>
            </footer>
          </>
        ) : (
          <div className="flex h-full items-center justify-center text-xs text-[#64748B] dark:text-[#858BA0]">
            Chọn khách hàng ở mục Tin nhắn &amp; @bot trong thanh bên trái để trò chuyện.
          </div>
        )}
      </div>

      {showInfoRail && activeDeal && (
        <OwnerMessengerContextRail
          deal={activeDeal}
          onOpenManualTaskModal={() => setManualModalOpen(true)}
        />
      )}
    </div>
  );
}
