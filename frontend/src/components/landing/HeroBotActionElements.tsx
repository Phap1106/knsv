'use client';

import React from 'react';

const BOT_EXPRESSION_STATES = [
  {
    src: '/icon_bot/smiling-emoji-svgrepo-com.svg',
    delay: '0s',
  },
  {
    src: '/icon_bot/laugh-emoji-svgrepo-com.svg',
    delay: '0.9s',
  },
  {
    src: '/icon_bot/sad-emoji-svgrepo-com.svg',
    delay: '1.8s',
  },
] as const;

/**
 * Continuously cycles through the 3 SVG expression states in /public/icon_bot
 * using pure GPU opacity + spring-scale keyframes (zero JS timers, zero reflow).
 */
export function AnimatedBotStatusIcon() {
  return (
    <span
      aria-hidden="true"
      className="relative inline-flex h-4 w-4 shrink-0 items-center justify-center align-middle"
    >
      {BOT_EXPRESSION_STATES.map((item) => (
        <img
          key={item.src}
          src={item.src}
          alt=""
          draggable={false}
          decoding="async"
          style={{ animationDelay: item.delay }}
          className="lp-bot-face pointer-events-none absolute inset-0 h-full w-full select-none object-contain dark:invert"
        />
      ))}
    </span>
  );
}

interface AppleSiliconBotTriggerButtonProps {
  botTriggered: boolean;
  onClick: () => void;
}

/**
 * Apple Silicon Ocean-Blue button with a continuous 360° bright-white orbiting border
 * and a precision SF-Symbols-inspired Neural Auto-Reply glyph.
 * Preserves exact original dimensions (rounded-md, total px-3 py-1.5, text-xs font-semibold, gap-1.5).
 */
export function AppleSiliconBotTriggerButton({
  botTriggered,
  onClick,
}: AppleSiliconBotTriggerButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="lp-apple-sky-btn group relative inline-flex items-center overflow-hidden rounded-md p-[2px] text-xs font-semibold transition-transform duration-150 active:scale-[0.99]"
    >
      <span
        aria-hidden="true"
        className="lp-apple-sky-border pointer-events-none absolute left-1/2 top-1/2 aspect-square w-[280%]"
      />
      <span className="lp-apple-sky-fill relative z-10 inline-flex items-center gap-1.5 rounded-[4px] px-[10px] py-[4px]">
        <svg
          viewBox="0 0 20 20"
          fill="none"
          aria-hidden="true"
          className="h-3.5 w-3.5 shrink-0 transition-transform duration-200 group-hover:scale-105"
        >
          <path
            d="M3.25 5.25A2.25 2.25 0 0 1 5.5 3h9a2.25 2.25 0 0 1 2.25 2.25v6.5A2.25 2.25 0 0 1 14.5 14H9.6l-3.35 2.6V14H5.5a2.25 2.25 0 0 1-2.25-2.25v-6.5Z"
            fill="currentColor"
            fillOpacity="0.16"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinejoin="round"
          />
          <path
            d="M6.4 8.5h1.55l1.05-2.1 1.9 4.2 1.1-2.1h1.6"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <span>
          {botTriggered
            ? 'Xem phản hồi tự động của @bot'
            : 'Kích hoạt @bot bóc tách Task'}
        </span>
      </span>
    </button>
  );
}

interface HeroBotContractSlideProps {
  botTriggered: boolean;
  onToggleBot: () => void;
}

export function HeroBotContractSlide({
  botTriggered,
  onToggleBot,
}: HeroBotContractSlideProps) {
  return (
    <div className="grid gap-6 p-5 sm:p-7 lg:grid-cols-[1fr_1fr]">
      <div className="space-y-3">
        <p className="text-xs font-bold text-lp-ink">
          Khung chat thông minh nhận diện việc phát sinh qua thẻ @bot
        </p>
        <div className="space-y-2.5 rounded-lg border border-lp-line bg-lp-subtle p-4 text-xs">
          <div className="rounded-md bg-lp-surface p-3 ring-1 ring-lp-line">
            <p className="font-semibold text-lp-ink">Khách hàng (viết không dấu):</p>
            <p className="mt-1 text-lp-body">
              &ldquo;<strong className="text-lp-indigo">@bot</strong> tk them giup chi 02 standee su kien kich thuoc 80x180cm luon nhe&rdquo;
            </p>
          </div>

          <AppleSiliconBotTriggerButton
            botTriggered={botTriggered}
            onClick={onToggleBot}
          />

          {botTriggered && (
            <div className="rounded-md border-l-2 border-[#2563EB] bg-lp-indigo-soft p-3 text-lp-ink">
              <p className="inline-flex items-center gap-1.5 font-bold">
                <AnimatedBotStatusIcon />
                PactVault @bot:
              </p>
              <p className="mt-1 leading-relaxed">
                Đã ghi nhận hạng mục bổ sung <strong>&ldquo;Thiết kế 02 Standee sự kiện 80×180cm&rdquo;</strong> vào Danh sách chờ báo giá để Chủ phòng gửi Phụ lục Hợp đồng v2.0.
              </p>
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-col justify-between rounded-lg bg-[#0F172A] p-5 text-white ring-1 ring-[#1E293B]">
        <div>
          <p className="text-[10.5px] font-bold uppercase tracking-widest text-[#60A5FA]">
            AUTO INVOICING · NÂNG CẤP HỢP ĐỒNG V2.0
          </p>
          <h4 className="mt-1.5 font-serif text-lg font-semibold">
            Thẻ Phụ Lục nổi ngay trên hợp đồng khách
          </h4>
          <div className="mt-4 rounded-lg bg-lp-surface p-4 text-lp-ink">
            <p className="text-xs font-bold">
              Phụ lục: Thiết kế thêm 02 Standee sự kiện 80×180cm
            </p>
            <p className="mt-1 font-mono text-xs font-semibold text-lp-indigo">
              +450.000 ₫ · +1 ngày làm việc · +1 lượt sửa
            </p>
            <div className="mt-3 flex items-center justify-between border-t border-lp-line pt-2.5 text-[11px]">
              <span className="text-lp-muted">Tự động cộng vào mã VietQR</span>
              <span className="rounded-md bg-[#16A34A] px-2.5 py-1 font-semibold text-white">
                Khách bấm Đồng ý → HĐ v2.0
              </span>
            </div>
          </div>
        </div>
        <p className="mt-3 text-[11.5px] text-[#93C5FD]">
          Giữ trọn sự lịch thiệp — không còn tranh cãi miệng về chi phí làm thêm.
        </p>
      </div>
    </div>
  );
}
