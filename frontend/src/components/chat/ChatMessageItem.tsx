'use client';

import React from 'react';
import {
  Bot,
  Check,
  CheckCircle2,
  ClipboardList,
  Copy,
  FilePlus2,
  Loader2,
  MessageSquareMore,
} from 'lucide-react';
import { formatTimeShort, formatVnd, getInitials } from '@/lib/format';
import { RoomMessageItem } from '@/lib/types';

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
}: ChatMessageItemProps) {
  if (msg.senderRole === 'SYSTEM' || msg.messageType === 'SYSTEM_EVENT') {
    return (
      <div className="py-1 text-center">
        <span className="inline-block rounded-full bg-[#F3F4F6] px-3 py-1 text-[11.5px] text-[#667085]">
          {msg.content} • {formatTimeShort(msg.createdAt)}
        </span>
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
          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10.5px] font-bold ${
            isBot
              ? 'bg-[#111318] text-white'
              : 'bg-[#E0E7FF] text-[#3730A3]'
          }`}
        >
          {isBot ? (
            <Bot className="h-3.5 w-3.5" />
          ) : (
            getInitials(msg.senderName, 'K')
          )}
        </div>
      )}

      <div
        className={`flex max-w-[88%] flex-col sm:max-w-[560px] ${
          isMe ? 'items-end' : 'items-start'
        }`}
      >
        <div
          className={`rounded-2xl px-4 py-2.5 text-[14px] leading-relaxed ${
            isMe
              ? 'bg-[#111318] text-white'
              : isBot
              ? 'border border-[#D9D6FE] bg-[#F9F8FF] text-[#111318]'
              : 'border border-[#EAECF0] bg-[#F8F9FB] text-[#111318]'
          }`}
        >
          {isBot && (
            <div className="mb-1 flex items-center gap-1.5 text-[11px] font-bold text-[#5925DC]">
              <span>PactVault Bot (@bot)</span>
            </div>
          )}
          <p className="whitespace-pre-wrap break-words">{msg.content}</p>
        </div>

        <div className="mt-1 flex items-center gap-2 px-1 text-[11px] text-[#98A2B3]">
          <span>
            {isMe ? 'Bạn' : msg.senderName} • {formatTimeShort(msg.createdAt)}
          </span>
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
                <span className="rounded-full bg-[#F4F3FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#5925DC]">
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
                  <span className="shrink-0 font-mono text-sm font-bold text-[#15803D]">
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
                    className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#111318] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#262932]"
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
                      Đồng ý (+{formatVnd(addon.suggestedFee)}) • Nâng HĐ v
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
