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

interface ChatMessageItemProps {
  msg: RoomMessageItem;
  viewerRole: 'OWNER' | 'CLIENT';
  currentContractVersion: number;
  approvingToken: string | null;
  negotiatingTaskId: string | null;
  copiedAddonToken: string | null;
  onApproveInlineAddon: (addonToken: string) => void;
  onNegotiateTaskByClient: (taskId: string) => void;
  onOpenTaskQueue: () => void;
  onCopyAddonLink: (addonToken: string) => void;
  onConvertMessageToTask?: (messageId: string) => void;
  onReplyToMessage?: (target: RoomMessageReplyPreview) => void;
  convertingMsgId?: string | null;
}

export default function ChatMessageItem({
  msg,
  viewerRole,
  currentContractVersion,
  approvingToken,
  negotiatingTaskId,
  copiedAddonToken,
  onApproveInlineAddon,
  onNegotiateTaskByClient,
  onOpenTaskQueue,
  onCopyAddonLink,
  onConvertMessageToTask,
  onReplyToMessage,
  convertingMsgId,
}: ChatMessageItemProps) {
  if (msg.senderRole === 'SYSTEM' || msg.messageType === 'SYSTEM_EVENT') {
    return (
      <div className="flex items-center justify-center gap-3 py-1">
        <span className="h-px flex-1 bg-[#E2E8F0] dark:bg-[#23273A]" />
        <span className="inline-block max-w-[85%] truncate rounded-full border border-[#DCE7F2] bg-white/90 px-3 py-0.5 text-[11px] text-[#64748B] dark:border-[#23273A] dark:bg-[#151824] dark:text-[#94A3B8]">
          {msg.content} • {formatTimeShort(msg.createdAt)}
        </span>
        <span className="h-px flex-1 bg-[#E2E8F0] dark:bg-[#23273A]" />
      </div>
    );
  }

  const isBot = msg.senderRole === 'BOT';
  const isMe = !isBot && msg.senderRole === viewerRole;
  const addon = msg.addon;

  return (
    <div
      className={`flex items-end gap-2.5 ${
        isMe ? 'justify-end' : 'justify-start'
      }`}
    >
      {!isMe && (
        <div
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-[10.5px] font-bold ${
            isBot
              ? 'border-[#BFDBFE] bg-[#EFF6FF] text-[#2563EB] dark:border-[#1E3A8A] dark:bg-[#172554] dark:text-[#60A5FA]'
              : 'border-[#DCE7F2] bg-white text-[#334155] dark:border-[#2A3045] dark:bg-[#161925] dark:text-[#CBD5E1]'
          }`}
        >
          {isBot ? (
            <Bot className="h-4 w-4" />
          ) : (
            getInitials(msg.senderName, 'K')
          )}
        </div>
      )}

      <div
        className={`flex max-w-[86%] flex-col sm:max-w-[540px] ${
          isMe ? 'items-end' : 'items-start'
        }`}
      >
        <DiscordReplyReferenceSpine replyTo={msg.replyTo} alignRight={isMe} />

        <div
          className={`rounded-2xl px-4 py-2.5 text-[14px] leading-relaxed ${
            isMe
              ? 'rounded-br-sm border border-[#BFDBFE] bg-[#EFF6FF] text-[#0F172A] dark:border-[#1D4ED8]/60 dark:bg-[#1E3A8A]/80 dark:text-[#F8FAFC]'
              : isBot
              ? 'rounded-bl-sm border border-[#DCE7F2] bg-white text-[#0F172A] shadow-2xs dark:border-[#262D42] dark:bg-[#151926] dark:text-[#F1F5F9]'
              : 'rounded-bl-sm border border-[#E2E8F0] bg-white text-[#0F172A] shadow-2xs dark:border-[#262D42] dark:bg-[#161925] dark:text-[#F1F5F9]'
          }`}
        >
          {isBot && (
            <DiscordBotVerifiedHeader triggerMode={msg.botTriggerMode} />
          )}
          <RichDiscordMentionText content={msg.content} />
          {msg.attachmentUrl && (
            <img
              src={resolveAssetUrl(msg.attachmentUrl) || ''}
              alt="Ảnh đính kèm hội thoại"
              className="mt-2 max-h-60 rounded-lg border border-black/10 object-contain dark:border-[#2A3045]"
            />
          )}
        </div>

        <div className="mt-1 flex flex-wrap items-center gap-2.5 px-1 text-[11px] text-[#94A3B8] dark:text-[#64748B]">
          <span>
            {isMe ? 'Bạn' : isBot ? 'PactVault Bot' : msg.senderName} •{' '}
            {formatTimeShort(msg.createdAt)}
          </span>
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
              className="inline-flex items-center gap-1 font-medium text-[#64748B] transition hover:text-[#2563EB] dark:text-[#94A3B8] dark:hover:text-[#60A5FA]"
            >
              <CornerUpLeft className="h-3 w-3" />
              <span>{isBot ? 'Trả lời @bot' : 'Trả lời'}</span>
            </button>
          )}
          {!isBot && !addon && onConvertMessageToTask && msg.senderRole === 'CLIENT' && (
            <button
              type="button"
              onClick={() => onConvertMessageToTask(msg.id)}
              disabled={convertingMsgId === msg.id}
              className="inline-flex items-center gap-1 font-medium text-[#475569] underline underline-offset-2 hover:text-[#2563EB] disabled:opacity-50 dark:text-[#94A3B8] dark:hover:text-[#60A5FA]"
            >
              <span>
                {convertingMsgId === msg.id ? 'Đang tạo Task...' : 'Chuyển thành Task'}
              </span>
            </button>
          )}
        </div>

        {/* Interactive Task / Contract v2 Card */}
        {addon && (
          <div className="mt-2 w-full max-w-[440px] rounded-xl border border-[#D0D5DD] bg-white p-4 text-left shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F2F4F7] pb-2.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#111318]">
                <FilePlus2 className="h-3.5 w-3.5" />
                {addon.creationMode === 'BOT_TAG'
                  ? 'Task ghi nhận qua @bot'
                  : 'Phụ lục bổ sung Task'}
              </span>

              {addon.addonStatus === 'APPROVED' ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF3] px-2.5 py-0.5 text-[11px] font-semibold text-[#15803D]">
                  <CheckCircle2 className="h-3 w-3" />
                  Đã gộp Hợp đồng v{addon.approvedContractVersion || 2}.0
                </span>
              ) : addon.addonStatus === 'WAITING_FREELANCER' ||
                addon.addonStatus === 'CLIENT_REQUESTED' ? (
                <span className="rounded-full bg-[#FFFAEB] px-2.5 py-0.5 text-[11px] font-semibold text-[#B54708]">
                  Trong Danh sách Task chờ
                </span>
              ) : addon.addonStatus === 'NEGOTIATING' ? (
                <span className="rounded-full bg-[#EFF8FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#175CD3]">
                  Đang trao đổi
                </span>
              ) : addon.addonStatus === 'DECLINED' ? (
                <span className="rounded-full bg-[#F2F4F7] px-2.5 py-0.5 text-[11px] font-semibold text-[#667085]">
                  Đã hủy
                </span>
              ) : (
                <span className="rounded-full bg-[#F2F4F7] px-2.5 py-0.5 text-[11px] font-semibold text-[#111318]">
                  Chờ khách đồng ý giá
                </span>
              )}
            </div>

            <div className="mt-2.5 flex items-baseline justify-between gap-3">
              <p className="text-sm font-semibold text-[#111318]">
                {addon.addedDeliverable || addon.requestedItemSummary}
              </p>
              {addon.addonStatus !== 'WAITING_FREELANCER' &&
                addon.addonStatus !== 'NEGOTIATING' && (
                  <span className="shrink-0 whitespace-nowrap font-mono text-sm font-bold text-[#15803D]">
                    +{formatVnd(addon.suggestedFee)}
                  </span>
                )}
            </div>

            {((addon.addedDeadlineDays || 0) > 0 ||
              (addon.addedFreeRevisions || 0) > 0) && (
              <div className="mt-1.5 flex flex-wrap gap-1.5 text-[11px]">
                {(addon.addedDeadlineDays || 0) > 0 && (
                  <span className="rounded bg-[#F2F4F7] px-2 py-0.5 font-medium text-[#344054]">
                    +{addon.addedDeadlineDays} ngày bàn giao
                  </span>
                )}
                {(addon.addedFreeRevisions || 0) > 0 && (
                  <span className="rounded bg-[#F2F4F7] px-2 py-0.5 font-medium text-[#344054]">
                    +{addon.addedFreeRevisions} lượt sửa miễn phí
                  </span>
                )}
              </div>
            )}

            <p className="mt-1.5 text-xs leading-relaxed text-[#667085]">
              {addon.aiReason}
            </p>

            <div className="mt-3 border-t border-[#F2F4F7] pt-2.5">
              {addon.addonStatus === 'APPROVED' ? (
                <p className="text-xs font-medium text-[#15803D]">
                  Đã bổ sung vào Hợp đồng v{addon.approvedContractVersion || 2}.0 và cộng tự động vào tổng thanh toán.
                </p>
              ) : addon.addonStatus === 'DECLINED' ? (
                <p className="text-xs text-[#667085]">Task này đã được đóng.</p>
              ) : addon.addonStatus === 'WAITING_FREELANCER' ||
                addon.addonStatus === 'NEGOTIATING' ? (
                viewerRole === 'OWNER' ? (
                  <button
                    type="button"
                    onClick={onOpenTaskQueue}
                    className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#0284C7] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0369A1]"
                  >
                    <ClipboardList className="h-3.5 w-3.5" />
                    <span>Mở Danh sách Task chờ để trao đổi & nhập giá</span>
                  </button>
                ) : (
                  <p className="text-xs text-[#667085]">
                    {addon.addonStatus === 'NEGOTIATING'
                      ? 'Đang ở trạng thái Trao đổi chi tiết với chủ phòng.'
                      : 'Đang chờ chủ phòng kiểm tra và gửi báo giá bổ sung.'}
                  </p>
                )
              ) : viewerRole === 'CLIENT' && addon.addonToken ? (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onApproveInlineAddon(addon.addonToken!)}
                    disabled={approvingToken === addon.addonToken}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#18B418] px-3.5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#149E14] disabled:opacity-50"
                  >
                    {approvingToken === addon.addonToken ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    )}
                    <span>
                      Đồng ý (<span className="whitespace-nowrap">+{formatVnd(addon.suggestedFee)}</span>) • Nâng HĐ v
                      {currentContractVersion + 1}.0
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={negotiatingTaskId === addon.id}
                    onClick={() => onNegotiateTaskByClient(addon.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#D0D5DD] bg-white px-3 py-2 text-xs font-semibold text-[#344054] hover:bg-[#F9FAFB]"
                  >
                    <MessageSquareMore className="h-3.5 w-3.5" />
                    <span>Trao đổi lại</span>
                  </button>
                </div>
              ) : (
                <div className="flex items-center justify-between text-xs text-[#667085]">
                  <span>Đang chờ khách hàng bấm đồng ý</span>
                  {addon.addonToken && (
                    <button
                      type="button"
                      onClick={() => onCopyAddonLink(addon.addonToken!)}
                      className="inline-flex items-center gap-1 font-semibold text-[#111318] hover:underline"
                    >
                      {copiedAddonToken === addon.addonToken ? (
                        <>
                          <Check className="h-3 w-3 text-[#15803D]" />
                          <span>Đã chép link</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          <span>Copy link báo giá</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
