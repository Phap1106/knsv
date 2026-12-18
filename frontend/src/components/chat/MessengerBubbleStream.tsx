'use client';

import React from 'react';
import {
  Bot,
  Check,
  CheckCircle2,
  ClipboardList,
  Copy,
  CornerUpLeft,
  FilePlus2,
  Loader2,
  MessageSquareMore,
} from 'lucide-react';
import {
  DiscordBotVerifiedHeader,
  DiscordReplyReferenceSpine,
  RichDiscordMentionText,
} from './DiscordBotUiBits';
import { formatTimeShort, formatVnd, getInitials } from '@/lib/format';
import { resolveAssetUrl } from '@/lib/deal-ui.util';
import { RoomMessageItem, RoomMessageReplyPreview } from '@/lib/types';

interface MessengerBubbleStreamProps {
  messages: RoomMessageItem[];
  viewerRole: 'OWNER' | 'CLIENT';
  counterpartName: string;
  currentContractVersion: number;
  approvingToken: string | null;
  negotiatingTaskId: string | null;
  copiedAddonToken: string | null;
  convertingMsgId: string | null;
  onApproveInlineAddon: (addonToken: string) => void;
  onNegotiateTaskByClient: (taskId: string) => void;
  onOpenTaskQueue: () => void;
  onCopyAddonLink: (addonToken: string) => void;
  onConvertMessageToTask?: (messageId: string) => void;
  onReplyToMessage?: (target: RoomMessageReplyPreview) => void;
}

function getBubbleCornerClass(
  isMe: boolean,
  isFirst: boolean,
  isLast: boolean,
): string {
  if (isFirst && isLast) return 'rounded-2xl';
  if (isMe) {
    if (isFirst) return 'rounded-2xl rounded-br-[5px]';
    if (isLast) return 'rounded-2xl rounded-tr-[5px]';
    return 'rounded-l-2xl rounded-r-[5px]';
  }
  if (isFirst) return 'rounded-2xl rounded-bl-[5px]';
  if (isLast) return 'rounded-2xl rounded-tl-[5px]';
  return 'rounded-r-2xl rounded-l-[5px]';
}

/** Luồng tin nhắn Messenger 2 phía gom nhóm đồng bộ tone trắng hệ thống & Dark Mode. */
export default function MessengerBubbleStream({
  messages,
  viewerRole,
  counterpartName,
  currentContractVersion,
  approvingToken,
  negotiatingTaskId,
  copiedAddonToken,
  convertingMsgId,
  onApproveInlineAddon,
  onNegotiateTaskByClient,
  onOpenTaskQueue,
  onCopyAddonLink,
  onConvertMessageToTask,
  onReplyToMessage,
}: MessengerBubbleStreamProps) {
  if (messages.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center py-12 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full border border-[#E2E8F0] bg-[#F8FAFC] text-sm font-bold text-[#334155] dark:border-[#2A3045] dark:bg-[#161925] dark:text-[#CBD5E1]">
          {getInitials(counterpartName, 'KH')}
        </div>
        <p className="mt-3 text-sm font-semibold text-[#0F172A] dark:text-[#F5F6FA]">
          Bắt đầu trò chuyện với {counterpartName}
        </p>
        <p className="mt-1 max-w-sm text-xs leading-relaxed text-[#64748B] dark:text-[#858BA0]">
          Tin nhắn trao đổi tự nhiên như Messenger. Gắn thẻ{' '}
          <strong className="font-mono text-[#2563EB] dark:text-[#60A5FA]">@bot</strong> khi cần trợ lý tóm tắt hợp đồng hoặc chốt Task bổ sung.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col space-y-1">
      {messages.map((msg, idx) => {
        if (msg.senderRole === 'SYSTEM' || msg.messageType === 'SYSTEM_EVENT') {
          return (
            <div key={msg.id} className="flex items-center justify-center gap-3 py-3">
              <span className="h-px flex-1 bg-[#EAECF0] dark:bg-[#23273A]" />
              <span className="max-w-[85%] truncate rounded-full border border-[#EAECF0] bg-[#F8FAFC] px-3 py-0.5 text-[11px] text-[#64748B] dark:border-[#23273A] dark:bg-[#151824] dark:text-[#858BA0]">
                {msg.content} • {formatTimeShort(msg.createdAt)}
              </span>
              <span className="h-px flex-1 bg-[#EAECF0] dark:bg-[#23273A]" />
            </div>
          );
        }

        const prev = messages[idx - 1];
        const next = messages[idx + 1];
        const isBot = msg.senderRole === 'BOT';
        const isMe = !isBot && msg.senderRole === viewerRole;

        const sameAsPrev = Boolean(
          prev &&
            prev.senderRole !== 'SYSTEM' &&
            prev.messageType !== 'SYSTEM_EVENT' &&
            prev.senderRole === msg.senderRole &&
            prev.senderName === msg.senderName &&
            !prev.addon &&
            !msg.addon &&
            !msg.replyTo,
        );
        const sameAsNext = Boolean(
          next &&
            next.senderRole !== 'SYSTEM' &&
            next.messageType !== 'SYSTEM_EVENT' &&
            next.senderRole === msg.senderRole &&
            next.senderName === msg.senderName &&
            !next.addon &&
            !msg.addon,
        );

        const isFirst = !sameAsPrev;
        const isLast = !sameAsNext;
        const addon = msg.addon;
        const cornerCls = getBubbleCornerClass(isMe, isFirst, isLast);

        return (
          <div
            key={msg.id}
            className={`flex items-end gap-2 ${isMe ? 'justify-end' : 'justify-start'} ${
              isFirst ? 'mt-3' : 'mt-0.5'
            }`}
          >
            {!isMe && (
              <div className="w-8 shrink-0">
                {isLast && (
                  <div
                    className={`flex h-8 w-8 items-center justify-center rounded-full border text-[11px] font-bold ${
                      isBot
                        ? 'border-[#DBEAFE] bg-[#EFF6FF] text-[#2563EB] dark:border-[#1E3A8A]/60 dark:bg-[#172554]/50 dark:text-[#60A5FA]'
                        : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#334155] dark:border-[#2A3045] dark:bg-[#161925] dark:text-[#CBD5E1]'
                    }`}
                  >
                    {isBot ? (
                      <Bot className="h-4 w-4" />
                    ) : (
                      getInitials(msg.senderName, 'KH')
                    )}
                  </div>
                )}
              </div>
            )}

            <div
              className={`flex max-w-[78%] flex-col sm:max-w-[500px] ${
                isMe ? 'items-end' : 'items-start'
              }`}
            >
              <DiscordReplyReferenceSpine replyTo={msg.replyTo} alignRight={isMe} />

              <div
                className={`px-3.5 py-2 text-[13.5px] leading-relaxed ${cornerCls} ${
                  isMe
                    ? 'border border-[#DBEAFE] bg-[#EFF6FF] text-[#0F172A] dark:border-[#1D4ED8]/60 dark:bg-[#1E3A8A]/80 dark:text-[#F8FAFC]'
                    : isBot
                    ? 'border border-[#EAECF0] bg-white text-[#0F172A] shadow-2xs dark:border-[#2A3045] dark:bg-[#151824] dark:text-[#F5F6FA]'
                    : 'border border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A] dark:border-[#2A3045] dark:bg-[#161925] dark:text-[#F5F6FA]'
                }`}
              >
                {isBot && isFirst && (
                  <DiscordBotVerifiedHeader triggerMode={msg.botTriggerMode} />
                )}
                <RichDiscordMentionText content={msg.content} />
                {msg.attachmentUrl && (
                  <img
                    src={resolveAssetUrl(msg.attachmentUrl) || ''}
                    alt="Ảnh đính kèm hội thoại"
                    className="mt-2 max-h-56 rounded-lg border border-[#E2E8F0] bg-white object-contain dark:border-[#2A3045] dark:bg-[#0B0C10]"
                  />
                )}
              </div>

              {addon && (
                <div className="mt-1.5 w-full max-w-[420px] rounded-xl border border-[#EAECF0] bg-white p-3.5 text-left shadow-2xs dark:border-[#2A3045] dark:bg-[#151824]">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F1F5F9] pb-2 dark:border-[#23273A]">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F172A] dark:text-[#F5F6FA]">
                      <FilePlus2 className="h-3.5 w-3.5 text-[#2563EB] dark:text-[#60A5FA]" />
                      {addon.creationMode === 'BOT_TAG'
                        ? 'Task ghi nhận qua @bot'
                        : 'Phụ lục bổ sung Task'}
                    </span>
                    <span className="rounded-full bg-[#F1F5F9] px-2 py-0.5 text-[10.5px] font-semibold text-[#475569] dark:bg-[#1E2436] dark:text-[#CBD5E1]">
                      {addon.addonStatus === 'APPROVED'
                        ? `Đã gộp HĐ v${addon.approvedContractVersion || 2}.0`
                        : addon.addonStatus === 'PENDING'
                        ? 'Chờ khách đồng ý giá'
                        : 'Trong Danh sách Task chờ'}
                    </span>
                  </div>

                  <div className="mt-2 flex items-baseline justify-between gap-2">
                    <p className="text-[13px] font-semibold text-[#0F172A] dark:text-[#F5F6FA]">
                      {addon.addedDeliverable || addon.requestedItemSummary}
                    </p>
                    {addon.suggestedFee > 0 && (
                      <span className="shrink-0 whitespace-nowrap font-mono text-xs font-bold text-[#15803D] dark:text-[#4ADE80]">
                        +{formatVnd(addon.suggestedFee)}
                      </span>
                    )}
                  </div>

                  <p className="mt-1 text-xs leading-relaxed text-[#64748B] dark:text-[#94A3B8]">
                    {addon.aiReason}
                  </p>

                  {viewerRole === 'OWNER' &&
                    (addon.addonStatus === 'WAITING_FREELANCER' ||
                      addon.addonStatus === 'NEGOTIATING') && (
                      <button
                        type="button"
                        onClick={onOpenTaskQueue}
                        className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#2563EB] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
                      >
                        <ClipboardList className="h-3.5 w-3.5" />
                        <span>Mở Danh sách Task chờ &amp; Báo giá</span>
                      </button>
                    )}

                  {viewerRole === 'CLIENT' &&
                    addon.addonStatus === 'PENDING' &&
                    addon.addonToken && (
                      <div className="mt-2.5 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => onApproveInlineAddon(addon.addonToken!)}
                          disabled={approvingToken === addon.addonToken}
                          className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#18B418] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#149E14]"
                        >
                          {approvingToken === addon.addonToken ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          )}
                          <span>
                            Đồng ý (<span className="whitespace-nowrap">+{formatVnd(addon.suggestedFee)}</span>) • HĐ v
                            {currentContractVersion + 1}.0
                          </span>
                        </button>
                        <button
                          type="button"
                          disabled={negotiatingTaskId === addon.id}
                          onClick={() => onNegotiateTaskByClient(addon.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-xs font-semibold text-[#334155] dark:border-[#2A3045] dark:text-[#CBD5E1]"
                        >
                          <MessageSquareMore className="h-3.5 w-3.5" />
                          <span>Trao đổi lại</span>
                        </button>
                      </div>
                    )}

                  {viewerRole === 'OWNER' &&
                    addon.addonStatus === 'PENDING' &&
                    addon.addonToken && (
                      <div className="mt-2 flex items-center justify-between text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                        <span>Đang chờ khách bấm đồng ý</span>
                        <button
                          type="button"
                          onClick={() => onCopyAddonLink(addon.addonToken!)}
                          className="inline-flex items-center gap-1 font-semibold text-[#2563EB] hover:underline dark:text-[#60A5FA]"
                        >
                          {copiedAddonToken === addon.addonToken ? (
                            <>
                              <Check className="h-3 w-3 text-[#15803D] dark:text-[#4ADE80]" />
                              <span>Đã chép link</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" />
                              <span>Copy link báo giá</span>
                            </>
                          )}
                        </button>
                      </div>
                    )}
                </div>
              )}

              {isLast && (
                <div className="mt-0.5 flex flex-wrap items-center gap-2.5 px-1 text-[10.5px] text-[#94A3B8] dark:text-[#64748B]">
                  <span>{formatTimeShort(msg.createdAt)}</span>
                  {onReplyToMessage && (
                    <button
                      type="button"
                      onClick={() =>
                        onReplyToMessage({
                          id: msg.id,
                          senderRole: msg.senderRole,
                          senderName: isBot ? 'PactVault Bot' : msg.senderName,
                          contentPreview: (msg.content || '').slice(0, 90),
                        })
                      }
                      className="inline-flex items-center gap-1 font-medium text-[#64748B] hover:text-[#2563EB] dark:text-[#94A3B8] dark:hover:text-[#60A5FA]"
                    >
                      <CornerUpLeft className="h-3 w-3" />
                      <span>{isBot ? 'Trả lời @bot' : 'Trả lời'}</span>
                    </button>
                  )}
                  {!isBot &&
                    !addon &&
                    onConvertMessageToTask &&
                    msg.senderRole === 'CLIENT' && (
                      <button
                        type="button"
                        onClick={() => onConvertMessageToTask(msg.id)}
                        disabled={convertingMsgId === msg.id}
                        className="font-medium text-[#2563EB] hover:underline disabled:opacity-50 dark:text-[#60A5FA]"
                      >
                        {convertingMsgId === msg.id
                          ? 'Đang tạo Task...'
                          : 'Chuyển thành Task'}
                      </button>
                    )}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
