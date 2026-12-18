'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';

export interface HomepagePillTabItem<T extends string> {
  id: T;
  label: string;
  badge?: string | number | null;
}

interface HomepagePillTabsProps<T extends string> {
  items: readonly HomepagePillTabItem<T>[];
  activeId: T;
  onChange: (id: T) => void;
  fullWidth?: boolean;
  className?: string;
}

/**
 * Thanh chuyển Tab viên thuốc trượt mượt (GPU glider) đồng bộ 100% ngôn ngữ thiết kế Trang chủ PactVault.
 * Hỗ trợ vuốt ngang mượt trên Mobile giúp chia nhỏ nội dung, triệt tiêu tình trạng cuộn dọc quá dài.
 */
export default function HomepagePillTabs<T extends string>({
  items,
  activeId,
  onChange,
  fullWidth = false,
  className = '',
}: HomepagePillTabsProps<T>) {
  const barRef = useRef<HTMLDivElement>(null);
  const btnRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [glider, setGlider] = useState<{
    ready: boolean;
    left: number;
    top: number;
    width: number;
    height: number;
  }>({ ready: false, left: 0, top: 0, width: 0, height: 0 });

  const activeIndex = Math.max(
    0,
    items.findIndex((i) => i.id === activeId),
  );

  const syncGlider = useCallback(() => {
    const btn = btnRefs.current[activeIndex];
    if (!btn) return;
    setGlider({
      ready: true,
      left: btn.offsetLeft,
      top: btn.offsetTop,
      width: btn.offsetWidth,
      height: btn.offsetHeight,
    });
  }, [activeIndex]);

  useEffect(() => {
    syncGlider();
  }, [syncGlider, items]);

  useEffect(() => {
    const bar = barRef.current;
    if (!bar || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => syncGlider());
    ro.observe(bar);
    return () => ro.disconnect();
  }, [syncGlider]);

  return (
    <div
      ref={barRef}
      role="tablist"
      className={`relative inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-full bg-lp-subtle p-1 ring-1 ring-lp-line [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
        fullWidth ? 'flex w-full' : ''
      } ${className}`}
    >
      {glider.ready && (
        <span
          aria-hidden="true"
          className="lp-tab-glider pointer-events-none absolute left-0 top-0 z-10 rounded-full bg-lp-surface shadow-xs ring-1 ring-lp-line"
          style={{
            width: `${glider.width}px`,
            height: `${glider.height}px`,
            transform: `translate3d(${glider.left}px, ${glider.top}px, 0)`,
          }}
        />
      )}

      {items.map((item, idx) => {
        const active = idx === activeIndex;
        return (
          <button
            key={item.id}
            ref={(el) => {
              btnRefs.current[idx] = el;
            }}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.id)}
            className={`relative z-20 inline-flex shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1.5 text-[11.5px] font-semibold outline-none transition-colors duration-200 sm:gap-1.5 sm:px-3.5 sm:py-2 sm:text-xs ${
              fullWidth ? 'flex-1' : ''
            } ${
              active
                ? glider.ready
                  ? 'text-lp-ink'
                  : 'bg-lp-surface text-lp-ink shadow-xs ring-1 ring-lp-line'
                : 'text-lp-muted hover:text-lp-ink'
            }`}
          >
            <span>{item.label}</span>
            {item.badge !== undefined && item.badge !== null && (
              <span
                className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] leading-none ${
                  active
                    ? 'bg-lp-ink text-lp-inverse'
                    : 'bg-lp-hover text-lp-body'
                }`}
              >
                {item.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
