'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  Bot,
  FilePlus2,
  ImagePlus,
  Loader2,
  X,
} from 'lucide-react';
import ChatQuickActionsBar from './ChatQuickActionsBar';
import {
  DISCORD_MENTION_COMMANDS,
  DiscordMentionAutocompleteMenu,
  DiscordReplyingToBanner,
} from './DiscordBotUiBits';
import { RoomMessageReplyPreview } from '@/lib/types';

interface ChatComposerDockProps {
  viewerRole: 'OWNER' | 'CLIENT';
  agreementVersion: number;
  dealId?: string;
  draft: string;
  sending: boolean;
  chatError: string;
  replyTarget?: RoomMessageReplyPreview | null;
  textareaRef: React.RefObject<HTMLTextAreaElement>;
  onDraftChange: (value: string) => void;
  onSendMessage: (overrideText?: string) => void;
  onSendImageAttachment: (file: File, caption: string) => Promise<void>;
  onToggleBotTag: () => void;
  onCancelReply?: () => void;
  onOpenManualModal: () => void;
}

/** Khung nhập liệu thông minh ghim sát Footer với tone xanh băng mát dịu, không dùng nền đen. */
export default function ChatComposerDock({
  viewerRole,
  agreementVersion,
  dealId,
  draft,
  sending,
  chatError,
  replyTarget = null,
  textareaRef,
  onDraftChange,
  onSendMessage,
  onSendImageAttachment,
  onToggleBotTag,
  onCancelReply,
  onOpenManualModal,
}: ChatComposerDockProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [pendingImage, setPendingImage] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const hasBotDraftTag =
    /(?:^|\s)@(bot|ai|pactvault)\b/i.test(draft) ||
    replyTarget?.senderRole === 'BOT';
  const showMentionMenu = Boolean(draft.match(/(?:^|\s)@(b|bo|bot|a|ai)?$/i));
  const canSubmit = Boolean(draft.trim() || pendingImage) && !sending;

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
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(136, Math.max(40, el.scrollHeight))}px`;
  }, [draft, textareaRef]);

  const clearPendingImage = () => {
    setPendingImage(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSubmit = async () => {
    if (!canSubmit) return;
    if (pendingImage) {
      const fileToSend = pendingImage;
      clearPendingImage();
      await onSendImageAttachment(fileToSend, draft);
      return;
    }
    onSendMessage();
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i += 1) {
      if (items[i].type.startsWith('image/')) {
        const blob = items[i].getAsFile();
        if (blob) {
          e.preventDefault();
          setPendingImage(blob);
        }
        break;
      }
    }
  };

  return (
    <footer className="shrink-0 border-t border-[#E2E8F0] bg-white px-3 pt-2.5 pb-2.5 dark:border-[#23273A] dark:bg-[#0B0C10] sm:px-6 sm:pb-3">
      <div className="mx-auto w-full max-w-3xl">
        {chatError && (
          <p className="mb-2 rounded-lg border border-[#FECDCA] bg-[#FEF3F2] px-3 py-1.5 text-xs font-medium text-[#B42318]">
            {chatError}
          </p>
        )}

        <ChatQuickActionsBar
          viewerRole={viewerRole}
          agreementVersion={agreementVersion}
          sending={sending}
          onQuickSend={(txt) => onSendMessage(txt)}
          onPrefillDraft={(txt) => {
            onDraftChange(txt);
            setTimeout(() => textareaRef.current?.focus(), 20);
          }}
          onOpenManualModal={
            viewerRole === 'OWNER' && dealId ? onOpenManualModal : undefined
          }
        />

        <DiscordMentionAutocompleteMenu
          draft={draft}
          onSelectCommand={(nextTxt) => {
            onDraftChange(nextTxt);
            setTimeout(() => textareaRef.current?.focus(), 20);
          }}
        />

        {replyTarget && onCancelReply && (
          <DiscordReplyingToBanner
            replyTarget={replyTarget}
            onCancel={onCancelReply}
          />
        )}

        <div
          className={`rounded-2xl border px-3.5 py-2.5 transition ${
            hasBotDraftTag
              ? 'border-[#60A5FA] bg-[#F4FAFF] shadow-[0_2px_12px_rgba(37,99,235,0.1)] dark:border-[#2563EB] dark:bg-[#141A2C]'
              : 'border-[#CBD5E1] bg-[#F8FAFC] focus-within:border-[#2563EB] focus-within:bg-white dark:border-[#262D42] dark:bg-[#151824] dark:focus-within:border-[#3B82F6] dark:focus-within:bg-[#171C2B]'
          }`}
        >
          {/(?:^|\s)@(bot|ai|pactvault)\b/i.test(draft) && (
            <div className="mb-2 flex items-center justify-between gap-2 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF]/90 px-2.5 py-1 text-[11px] font-medium text-[#1D4ED8] dark:border-[#1E3A8A] dark:bg-[#172554]/60 dark:text-[#93C5FD]">
              <span className="flex items-center gap-1.5">
                <Bot className="h-3.5 w-3.5 shrink-0 text-[#2563EB] dark:text-[#60A5FA]" />
                <span>
                  Đang gọi trực tiếp @bot — giải đáp thông minh hoặc tạo Task chờ báo giá.
                </span>
              </span>
              <button
                type="button"
                onClick={onToggleBotTag}
                className="shrink-0 text-[11px] font-semibold text-[#2563EB] hover:underline dark:text-[#60A5FA]"
              >
                Bỏ thẻ
              </button>
            </div>
          )}

          {pendingImage && previewUrl && (
            <div className="mb-2 inline-flex items-center gap-2 rounded-xl border border-[#DCE7F2] bg-white p-1.5 pr-2.5">
              <img
                src={previewUrl}
                alt="Xem trước ảnh đính kèm"
                className="h-11 w-11 rounded-lg object-cover"
              />
              <div className="min-w-0 text-[11px]">
                <p className="max-w-[160px] truncate font-medium text-[#0F172A]">
                  {pendingImage.name || 'Ảnh dán từ clipboard'}
                </p>
                <p className="text-[#64748B]">Nhập chú thích hoặc bấm Gửi</p>
              </div>
              <button
                type="button"
                onClick={clearPendingImage}
                aria-label="Gỡ ảnh đính kèm"
                className="rounded-md p-1 text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <textarea
            ref={textareaRef}
            rows={1}
            value={draft}
            onChange={(e) => onDraftChange(e.target.value)}
            onPaste={handlePaste}
            onKeyDown={(e) => {
              if (e.key === 'Tab' && showMentionMenu) {
                e.preventDefault();
                const replaced = draft.replace(
                  /(?:^|\s)@(b|bo|bot|a|ai)?$/i,
                  (m) =>
                    m.startsWith(' ')
                      ? ` ${DISCORD_MENTION_COMMANDS[0].insertText}`
                      : DISCORD_MENTION_COMMANDS[0].insertText,
                );
                onDraftChange(replaced);
                return;
              }
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSubmit();
              }
            }}
            placeholder={
              viewerRole === 'CLIENT'
                ? 'Nhắn tin tự nhiên (Bot tự hỗ trợ khi cần) hoặc gõ @bot để gọi trực tiếp...'
                : 'Nhập tin nhắn cho khách hoặc gõ @bot để tra cứu / ghi Task...'
            }
            className="max-h-[136px] min-h-[40px] w-full resize-none bg-transparent py-1 text-[14px] leading-relaxed text-[#0F172A] outline-none placeholder:text-[#94A3B8] dark:text-[#F8FAFC]"
          />

          <div className="mt-1.5 flex items-center justify-between gap-2 border-t border-[#E2E8F0]/80 pt-2 dark:border-[#23273A]">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={onToggleBotTag}
                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border px-2.5 py-1 text-xs font-semibold transition ${
                  /(?:^|\s)@(bot|ai|pactvault)\b/i.test(draft)
                    ? 'border-[#60A5FA] bg-[#EFF6FF] text-[#2563EB] dark:border-[#3B82F6] dark:bg-[#172554] dark:text-[#93C5FD]'
                    : 'border-[#DCE7F2] bg-white text-[#334155] hover:border-[#BFDBFE] hover:bg-[#EFF6FF] hover:text-[#2563EB] dark:border-[#262D42] dark:bg-[#1B1F30] dark:text-[#CBD5E1] dark:hover:border-[#3B82F6]'
                }`}
              >
                <Bot className="h-3.5 w-3.5 text-[#2563EB] dark:text-[#60A5FA]" />
                <span>@bot</span>
              </button>

              <label className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#DCE7F2] bg-white px-2.5 py-1 text-xs font-medium text-[#334155] transition hover:border-[#BFDBFE] hover:bg-[#EFF6FF] hover:text-[#2563EB] dark:border-[#262D42] dark:bg-[#1B1F30] dark:text-[#CBD5E1]">
                <ImagePlus className="h-3.5 w-3.5 text-[#475569] dark:text-[#94A3B8]" />
                <span>Ảnh</span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const picked = e.target.files?.[0];
                    if (picked) setPendingImage(picked);
                  }}
                />
              </label>

              {viewerRole === 'OWNER' && dealId && (
                <button
                  type="button"
                  onClick={onOpenManualModal}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-[#DCE7F2] bg-white px-2.5 py-1 text-xs font-medium text-[#334155] transition hover:border-[#BFDBFE] hover:bg-[#EFF6FF] hover:text-[#2563EB] dark:border-[#262D42] dark:bg-[#1B1F30] dark:text-[#CBD5E1]"
                >
                  <FilePlus2 className="h-3.5 w-3.5 text-[#475569] dark:text-[#94A3B8]" />
                  <span className="hidden sm:inline">+ Thêm Task</span>
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={handleSubmit}
              disabled={!canSubmit}
              aria-label={hasBotDraftTag ? 'Gửi cho @bot' : 'Gửi tin nhắn'}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl bg-[#2563EB] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#1D4ED8] disabled:bg-[#E2E8F0] disabled:text-[#94A3B8] dark:disabled:bg-[#1E2436] dark:disabled:text-[#64748B]"
            >
              {sending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <ArrowUp className="h-3.5 w-3.5" />
              )}
              <span>{hasBotDraftTag ? 'Hỏi @bot' : 'Gửi'}</span>
            </button>
          </div>
        </div>

        <p className="mt-2 text-center text-[11px] leading-tight text-[#64748B]">
          AI có thể sai sót, hãy kiểm tra kĩ trước khi dùng nội dung
        </p>
      </div>
    </footer>
  );
}
