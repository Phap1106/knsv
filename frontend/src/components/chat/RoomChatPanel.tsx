'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Bot } from 'lucide-react';
import ChatMessageItem from './ChatMessageItem';
import MessengerBubbleStream from './MessengerBubbleStream';
import ChatComposerDock from './ChatComposerDock';
import RoomChatHeaderBar, { RoomChatSummaryMeta } from './RoomChatHeaderBar';
import { DiscordBotTypingIndicator } from './DiscordBotUiBits';
import FreelancerTaskQueuePanel from './FreelancerTaskQueuePanel';
import ChangeOrderModal from './ChangeOrderModal';
import { ApiError, apiFetch } from '@/lib/http';
import {
  convertRoomMessageToTaskApi,
  uploadRoomChatImageApi,
} from '@/lib/chat-actions.util';
import {
  RoomMessageItem,
  RoomMessageReplyPreview,
  RoomTaskItem,
} from '@/lib/types';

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
  roomSummary?: RoomChatSummaryMeta;
  embeddedInRoomTab?: boolean;
  typingNotice?: string | null;
  onEmitTyping?: (isTyping: boolean) => void;
  onMessagesUpdated: () => void;
  onQuotaExceeded?: (err: ApiError) => void;
}

/** Khung trò chuyện phòng giao dịch & trợ lý @bot theo chuẩn Silicon tối giản, ghim sát Footer. */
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
  const [botTypingMode, setBotTypingMode] = useState<
    'MENTION' | 'REPLY' | 'AUTO' | null
  >(null);
  const [replyTarget, setReplyTarget] =
    useState<RoomMessageReplyPreview | null>(null);
  const [autoBotEnabled, setAutoBotEnabled] = useState(true);
  const [approvingToken, setApprovingToken] = useState<string | null>(null);
  const [negotiatingTaskId, setNegotiatingTaskId] = useState<string | null>(null);
  const [copiedAddonToken, setCopiedAddonToken] = useState<string | null>(null);
  const [chatError, setChatError] = useState('');
  const [showTaskQueue, setShowTaskQueue] = useState(false);
  const [manualModalOpen, setManualModalOpen] = useState(false);
  const [convertingMsgId, setConvertingMsgId] = useState<string | null>(null);

  const waitingForOwnerCount = taskQueue.filter((t) =>
    ['WAITING_FREELANCER', 'NEGOTIATING', 'CLIENT_REQUESTED'].includes(t.addonStatus),
  ).length;
  const waitingForClientCount = taskQueue.filter(
    (t) => t.addonStatus === 'PENDING',
  ).length;

  useEffect(() => {
    setShowTaskQueue(false);
    setReplyTarget(null);
    if (typeof window !== 'undefined') {
      const saved = window.localStorage.getItem('pv_discord_autobot_enabled');
      if (saved === '0') setAutoBotEnabled(false);
    }
  }, [roomCode]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onBotTyping = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail?.roomCode && detail.roomCode !== roomCode) return;
      setBotTypingMode(detail?.isTyping ? detail.mode || 'MENTION' : null);
    };
    window.addEventListener('pv:discord-bot-typing', onBotTyping);
    return () => window.removeEventListener('pv:discord-bot-typing', onBotTyping);
  }, [roomCode]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages.length, typingNotice, botProcessing, botTypingMode]);

  const toggleAutoBotMode = () => {
    setAutoBotEnabled((prev) => {
      const next = !prev;
      if (typeof window !== 'undefined') {
        window.localStorage.setItem('pv_discord_autobot_enabled', next ? '1' : '0');
      }
      return next;
    });
  };

  const handleDraftChange = (val: string) => {
    setDraft(val);
    if (!onEmitTyping) return;
    onEmitTyping(val.trim().length > 0);
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    typingTimerRef.current = setTimeout(() => onEmitTyping(false), 2200);
  };

  const toggleBotTag = () => {
    const trimmed = draft.trim();
    const hasTag = /(?:^|\s)@(bot|ai)\b/i.test(trimmed);
    const nextVal = hasTag
      ? trimmed.replace(/(?:^|\s)@(bot|ai)\b[:,.!\-]?\s*/gi, ' ').trim()
      : `@bot ${trimmed}`.trimStart();
    setDraft(nextVal);
    setTimeout(() => textareaRef.current?.focus(), 20);
  };

  const sendMessage = async (overrideText?: string) => {
    const content = (overrideText ?? draft).trim();
    if (!content || sending) return;
    const mentionsBot =
      /(?:^|\s)@(bot|ai|pactvault)\b/i.test(content) ||
      replyTarget?.senderRole === 'BOT';

    setChatError('');
    setSending(true);
    if (mentionsBot) setBotProcessing(true);

    const payloadBody = JSON.stringify({
      content,
      replyToMessageId: replyTarget?.id || null,
      autoBotEnabled,
    });

    try {
      if (viewerRole === 'OWNER' && dealId) {
        await apiFetch(`/api/deals/${dealId}/messages`, {
          method: 'POST',
          body: payloadBody,
        });
      } else {
        await apiFetch(`/api/public/rooms/${roomCode}/messages`, {
          method: 'POST',
          headers: roomGuestToken ? { 'x-room-token': roomGuestToken } : {},
          body: payloadBody,
        });
      }
      if (!overrideText) setDraft('');
      setReplyTarget(null);
      onEmitTyping?.(false);
      onMessagesUpdated();
    } catch (err: any) {
      setChatError(err.message || 'Không thể gửi tin nhắn');
    } finally {
      setSending(false);
      setBotProcessing(false);
      setBotTypingMode(null);
    }
  };

  const handleSendImageAttachment = async (file: File, caption: string) => {
    setSending(true);
    setChatError('');
    try {
      await uploadRoomChatImageApi({
        viewerRole,
        dealId,
        roomCode,
        file,
        caption,
        roomGuestToken,
      });
      setDraft('');
      onMessagesUpdated();
    } catch (err: any) {
      setChatError(err.message || 'Không thể gửi ảnh đính kèm');
    } finally {
      setSending(false);
    }
  };

  const handleApproveInlineAddon = async (addonToken: string) => {
    setApprovingToken(addonToken);
    setChatError('');
    try {
      await apiFetch(`/api/public/addons/${addonToken}/approve`, { method: 'POST' });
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

  const handleConvertMsgToTask = async (messageId: string) => {
    setConvertingMsgId(messageId);
    try {
      await convertRoomMessageToTaskApi({
        viewerRole,
        dealId,
        roomCode,
        messageId,
        roomGuestToken,
      });
      onMessagesUpdated();
    } catch (err: any) {
      setChatError(err.message || 'Không thể chuyển tin nhắn thành Task');
    } finally {
      setConvertingMsgId(null);
    }
  };

  return (
    <div
      className={`flex flex-col overflow-hidden bg-white dark:bg-[#11131B] ${
        embeddedInRoomTab
          ? '-mx-3.5 h-[calc(100dvh-210px)] min-h-[480px] w-[calc(100%+1.75rem)] border-y border-[#EAECF0] dark:border-[#23273A] sm:mx-0 sm:h-[680px] sm:min-h-[540px] sm:w-full sm:rounded-xl sm:border sm:shadow-[0_1px_2px_rgba(16,24,40,0.03)]'
          : 'min-h-0 w-full flex-1'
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

      <RoomChatHeaderBar
        viewerRole={viewerRole}
        roomCode={roomCode}
        counterpartName={counterpartName}
        agreementVersion={agreementVersion}
        embeddedInRoomTab={embeddedInRoomTab}
        autoBotEnabled={autoBotEnabled}
        showTaskQueue={showTaskQueue}
        waitingForOwnerCount={waitingForOwnerCount}
        waitingForClientCount={waitingForClientCount}
        taskQueueCount={taskQueue.length}
        activeParticipants={activeParticipants}
        maxParticipants={maxParticipants}
        roomSummary={roomSummary}
        onToggleAutoBot={toggleAutoBotMode}
        onToggleTaskQueue={() => setShowTaskQueue((v) => !v)}
      />

      {/* Collapsible Task Queue Panel */}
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

      {/* Centered Cool Ice-Slate Message Stream */}
      <div
        ref={scrollRef}
        className="min-h-0 flex-1 overflow-y-auto bg-[#F6F9FC] px-4 py-5 dark:bg-[#0B0C10] sm:px-6"
      >
        <div className="mx-auto flex w-full max-w-3xl flex-col space-y-4">
          {viewerRole === 'CLIENT' && botWelcomeBriefing && (
            <div className="rounded-xl border border-[#DCE7F2] bg-[#F0F9FF]/80 px-4 py-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#0F172A]">
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded border border-[#BAE6FD] bg-[#E0F2FE] text-[#0369A1]">
                    <Bot className="h-3 w-3" />
                  </span>
                  {botWelcomeBriefing.greetingTitle}
                </span>
                <span className="rounded-full border border-[#BAE6FD] bg-white px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#0369A1]">
                  Tiến độ {botWelcomeBriefing.progressPercent}%
                </span>
              </div>
              <p className="mt-1.5 leading-relaxed text-[#475569]">
                {botWelcomeBriefing.progressHeadline}
              </p>
            </div>
          )}

          {viewerRole === 'OWNER' ? (
            <MessengerBubbleStream
              messages={messages}
              viewerRole={viewerRole}
              counterpartName={counterpartName}
              currentContractVersion={agreementVersion}
              approvingToken={approvingToken}
              negotiatingTaskId={negotiatingTaskId}
              copiedAddonToken={copiedAddonToken}
              convertingMsgId={convertingMsgId}
              onApproveInlineAddon={handleApproveInlineAddon}
              onNegotiateTaskByClient={handleNegotiateTaskByClient}
              onOpenTaskQueue={() => setShowTaskQueue(true)}
              onCopyAddonLink={handleCopyAddonLink}
              onConvertMessageToTask={handleConvertMsgToTask}
              onReplyToMessage={(target) => {
                setReplyTarget(target);
                setTimeout(() => textareaRef.current?.focus(), 20);
              }}
            />
          ) : messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-14 text-center">
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl border border-[#BAE6FD] bg-[#F0F9FF] text-[#0284C7]">
                <Bot className="h-5 w-5" />
              </div>
              <p className="text-sm font-semibold text-[#0F172A]">
                Trao đổi trực tiếp trong Phòng #{roomCode}
              </p>
              <p className="mt-1 max-w-md text-xs leading-relaxed text-[#64748B]">
                Nhắn tin trao đổi bình thường hoặc gõ{' '}
                <strong className="font-mono text-[#0369A1]">@bot</strong> để trợ lý AI kiểm tra tiến độ, hợp đồng và ghi nhận Task bổ sung.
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
                onConvertMessageToTask={handleConvertMsgToTask}
                onReplyToMessage={(target) => {
                  setReplyTarget(target);
                  setTimeout(() => textareaRef.current?.focus(), 20);
                }}
                convertingMsgId={convertingMsgId}
              />
            ))
          )}

          {(botProcessing || Boolean(botTypingMode)) && (
            <DiscordBotTypingIndicator mode={botTypingMode} />
          )}

          {typingNotice && (
            <div className="flex items-center gap-2 pl-2 text-xs text-[#667085]">
              <span className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-[#667085]" />
              <span>{typingNotice}</span>
            </div>
          )}
        </div>
      </div>

      {/* Footer-Docked Smart Composer */}
      <ChatComposerDock
        viewerRole={viewerRole}
        agreementVersion={agreementVersion}
        dealId={dealId}
        draft={draft}
        sending={sending}
        chatError={chatError}
        replyTarget={replyTarget}
        textareaRef={textareaRef}
        onDraftChange={handleDraftChange}
        onSendMessage={sendMessage}
        onSendImageAttachment={handleSendImageAttachment}
        onToggleBotTag={toggleBotTag}
        onCancelReply={() => setReplyTarget(null)}
        onOpenManualModal={() => setManualModalOpen(true)}
      />
    </div>
  );
}
