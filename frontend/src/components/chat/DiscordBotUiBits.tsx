'use client';

import React from 'react';
import { BellRing, Bot, Check, CornerUpLeft, Sparkles, X } from 'lucide-react';
import { RoomMessageReplyPreview } from '@/lib/types';

/**
 * Huy hiệu định danh PactVault Bot [✓ AI] kiểu Discord Clyde + nhãn chế độ kích hoạt (Thông báo tự động / Tự động hỗ trợ / @bot / Trả lời).
 */
export function DiscordBotVerifiedHeader({
  triggerMode,
}: {
  triggerMode?: 'MENTION' | 'REPLY' | 'AUTO' | 'PROACTIVE' | null;
}) {
  return (
    <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
      <span className="text-xs font-bold tracking-tight text-[#0F172A] dark:text-[#F8FAFC]">
        PactVault Bot
      </span>
      <span className="inline-flex items-center gap-0.5 rounded bg-[#10B981] px-1.5 py-0.5 font-mono text-[9.5px] font-bold uppercase leading-none text-white shadow-2xs">
        <Check className="h-2.5 w-2.5 stroke-[3]" />
        <span>AI</span>
      </span>
      {triggerMode === 'PROACTIVE' ? (
        <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF3] px-2 py-0.5 text-[10px] font-semibold text-[#15803D] ring-1 ring-[#BBF7D0]/80 dark:bg-[#10B981]/15 dark:text-[#34D399] dark:ring-[#10B981]/30">
          <BellRing className="h-2.5 w-2.5" />
          <span>Thông báo tự động</span>
        </span>
      ) : triggerMode === 'AUTO' ? (
        <span className="inline-flex items-center gap-1 rounded-full bg-[#EFF6FF] px-2 py-0.5 text-[10px] font-semibold text-[#2563EB] ring-1 ring-[#BFDBFE]/80 dark:bg-[#172554]/70 dark:text-[#93C5FD] dark:ring-[#3B82F6]/30">
          <Sparkles className="h-2.5 w-2.5" />
          <span>Tự động hỗ trợ</span>
        </span>
      ) : triggerMode === 'REPLY' ? (
        <span className="rounded-full bg-[#F1F5F9] px-2 py-0.5 text-[10px] font-medium text-[#475569] dark:bg-[#1E2436] dark:text-[#94A3B8]">
          Phản hồi nối tiếp
        </span>
      ) : (
        <span className="rounded-full bg-[#EFF6FF] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#2563EB] dark:bg-[#172554]/70 dark:text-[#93C5FD]">
          @bot
        </span>
      )}
    </div>
  );
}

/**
 * Đường nối cong tham chiếu tin nhắn gốc (╭── Avatar Tên: nội dung...) đúng phong cách Discord.
 */
export function DiscordReplyReferenceSpine({
  replyTo,
  alignRight = false,
}: {
  replyTo?: RoomMessageReplyPreview | null;
  alignRight?: boolean;
}) {
  if (!replyTo) return null;
  const isRefBot = replyTo.senderRole === 'BOT';

  return (
    <div
      className={`mb-1 flex max-w-full items-center gap-1.5 text-[11px] text-[#64748B] dark:text-[#94A3B8] ${
        alignRight ? 'justify-end pr-2' : 'justify-start pl-1'
      }`}
    >
      {!alignRight && (
        <span
          aria-hidden="true"
          className="mt-1.5 inline-block h-2.5 w-4 shrink-0 rounded-tl-md border-l-2 border-t-2 border-[#CBD5E1] dark:border-[#334155]"
        />
      )}
      <span className="inline-flex min-w-0 items-center gap-1 truncate rounded-md bg-[#F1F5F9]/80 px-2 py-0.5 dark:bg-[#161B28]">
        {isRefBot ? (
          <Bot className="h-3 w-3 shrink-0 text-[#2563EB] dark:text-[#60A5FA]" />
        ) : (
          <CornerUpLeft className="h-2.5 w-2.5 shrink-0 text-[#64748B] dark:text-[#94A3B8]" />
        )}
        <strong
          className={`shrink-0 font-semibold ${
            isRefBot
              ? 'text-[#2563EB] dark:text-[#60A5FA]'
              : 'text-[#334155] dark:text-[#CBD5E1]'
          }`}
        >
          {isRefBot ? 'PactVault Bot' : replyTo.senderName}
        </strong>
        {isRefBot && (
          <span className="shrink-0 rounded bg-[#10B981] px-1 py-0.2 font-mono text-[8.5px] font-bold text-white">
            AI
          </span>
        )}
        <span className="truncate opacity-85">{replyTo.contentPreview}</span>
      </span>
    </div>
  );
}

/**
 * Hiển thị văn bản tin nhắn với thẻ @bot / @ai được tô nổi bật như mention pill trên Discord.
 */
export function RichDiscordMentionText({ content }: { content: string }) {
  const parts = (content || '').split(/(@(?:bot|ai|pactvault)\b)/gi);
  return (
    <p className="whitespace-pre-wrap break-words">
      {parts.map((part, idx) => {
        if (/^@(?:bot|ai|pactvault)$/i.test(part)) {
          return (
            <span
              key={idx}
              className="mx-0.5 inline-flex items-center rounded bg-[#2563EB]/15 px-1.5 py-0.2 font-mono text-[12.5px] font-bold text-[#2563EB] ring-1 ring-[#2563EB]/25 dark:bg-[#3B82F6]/25 dark:text-[#93C5FD] dark:ring-[#60A5FA]/35"
            >
              {part}
            </span>
          );
        }
        return <React.Fragment key={idx}>{part}</React.Fragment>;
      })}
    </p>
  );
}

/**
 * Thanh báo đang trả lời tin nhắn cụ thể gắn ngay trên ô nhập chat (Bấm trả lời Bot -> Bot tự hiểu không cần gõ lại @bot).
 */
export function DiscordReplyingToBanner({
  replyTarget,
  onCancel,
}: {
  replyTarget: RoomMessageReplyPreview | null;
  onCancel: () => void;
}) {
  if (!replyTarget) return null;
  const isBot = replyTarget.senderRole === 'BOT';

  return (
    <div className="mb-2 flex items-center justify-between gap-2 rounded-xl border border-[#DBEAFE] bg-[#EFF6FF]/90 px-3 py-1.5 text-xs dark:border-[#1E3A8A]/70 dark:bg-[#172554]/50">
      <div className="flex min-w-0 items-center gap-1.5">
        <CornerUpLeft className="h-3.5 w-3.5 shrink-0 text-[#2563EB] dark:text-[#60A5FA]" />
        <span className="truncate text-[#334155] dark:text-[#CBD5E1]">
          Đang trả lời{' '}
          <strong className="font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
            {isBot ? 'PactVault Bot' : replyTarget.senderName}
          </strong>
          {isBot && (
            <span className="ml-1 inline-flex items-center rounded bg-[#10B981] px-1 py-0.2 font-mono text-[9px] font-bold text-white">
              ✓ AI
            </span>
          )}
          {isBot
            ? ' — Bot sẽ tự động phản hồi nối tiếp'
            : `: "${replyTarget.contentPreview}"`}
        </span>
      </div>
      <button
        type="button"
        onClick={onCancel}
        aria-label="Hủy trả lời"
        className="rounded-full p-1 text-[#64748B] transition hover:bg-white/60 hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:bg-[#1E293B] dark:hover:text-white"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

export interface DiscordMentionCommandOption {
  id: string;
  insertText: string;
  label: string;
  desc: string;
}

export const DISCORD_MENTION_COMMANDS: DiscordMentionCommandOption[] = [
  {
    id: 'ask',
    insertText: '@bot ',
    label: '@bot',
    desc: 'Gọi trực tiếp trợ lý AI — hỏi đáp thông minh, tiến độ & hợp đồng',
  },
  {
    id: 'task',
    insertText: '@bot Làm thêm giúp mình: ',
    label: '@bot thêm việc',
    desc: 'Ghi nhận hạng mục phát sinh vào Danh sách Task chờ báo giá',
  },
  {
    id: 'scope',
    insertText: '@bot Đối chiếu điều khoản giúp mình: ',
    label: '@bot phân xử phạm vi',
    desc: 'Kiểm tra công tâm phạm vi hợp đồng & lượt sửa miễn phí',
  },
];

/**
 * Menu gợi ý lệnh nổi kiểu Discord khi người dùng gõ ký tự "@" trong khung chat.
 */
export function DiscordMentionAutocompleteMenu({
  draft,
  onSelectCommand,
}: {
  draft: string;
  onSelectCommand: (newDraft: string) => void;
}) {
  const match = draft.match(/(?:^|\s)@(b|bo|bot|a|ai)?$/i);
  if (!match) return null;

  const applyOption = (insertText: string) => {
    const replaced = draft.replace(/(?:^|\s)@(b|bo|bot|a|ai)?$/i, (m) =>
      m.startsWith(' ') ? ` ${insertText}` : insertText,
    );
    onSelectCommand(replaced);
  };

  return (
    <div
      data-testid="discord-mention-menu"
      className="mb-2 overflow-hidden rounded-xl border border-[#DCE7F2] bg-white shadow-lg dark:border-[#262D42] dark:bg-[#151926]"
    >
      <div className="border-b border-[#F1F5F9] px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#64748B] dark:border-[#23273A] dark:text-[#94A3B8]">
        Trợ lý AI trong phòng · Gọi nhanh như Discord
      </div>
      <div className="divide-y divide-[#F1F5F9] dark:divide-[#1E2436]">
        {DISCORD_MENTION_COMMANDS.map((cmd) => (
          <button
            key={cmd.id}
            type="button"
            onClick={() => applyOption(cmd.insertText)}
            className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left transition hover:bg-[#EFF6FF]/70 dark:hover:bg-[#1C2336]"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#EFF6FF] text-[#2563EB] ring-1 ring-[#BFDBFE] dark:bg-[#172554] dark:text-[#60A5FA] dark:ring-[#1E3A8A]">
                <Bot className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-mono text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                    {cmd.label}
                  </span>
                  <span className="inline-flex items-center gap-0.5 rounded bg-[#10B981] px-1 py-0.2 font-mono text-[8.5px] font-bold text-white">
                    ✓ AI
                  </span>
                </div>
                <p className="truncate text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                  {cmd.desc}
                </p>
              </div>
            </div>
            <span className="hidden shrink-0 rounded bg-[#F1F5F9] px-1.5 py-0.5 font-mono text-[10px] text-[#64748B] dark:bg-[#23283B] dark:text-[#94A3B8] sm:inline">
              Chạm để chọn
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * Dòng trạng thái "PactVault Bot [✓ AI] đang phân tích..." kiểu Discord khi Bot đang xử lý tự động hoặc qua @bot.
 */
export function DiscordBotTypingIndicator({
  mode,
}: {
  mode?: 'MENTION' | 'REPLY' | 'AUTO' | null;
}) {
  return (
    <div className="flex items-center gap-2.5 pl-1 pt-1 text-xs text-[#475569] dark:text-[#94A3B8]">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#EFF6FF] text-[#2563EB] ring-1 ring-[#BFDBFE] dark:bg-[#172554] dark:text-[#60A5FA] dark:ring-[#1E3A8A]">
        <Bot className="h-3.5 w-3.5 animate-pulse" />
      </span>
      <div className="inline-flex items-center gap-1.5 rounded-2xl border border-[#E2E8F0] bg-white px-3 py-1.5 shadow-2xs dark:border-[#262D42] dark:bg-[#151926]">
        <span className="font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
          PactVault Bot
        </span>
        <span className="rounded bg-[#10B981] px-1 py-0.2 font-mono text-[8.5px] font-bold text-white">
          ✓ AI
        </span>
        <span>
          {mode === 'AUTO'
            ? 'đang tự động đối chiếu hỗ trợ...'
            : 'đang trả lời...'}
        </span>
      </div>
    </div>
  );
}
