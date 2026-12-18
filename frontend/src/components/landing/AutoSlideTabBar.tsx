'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';

export interface AutoSlideTabItem<T extends string = string> {
  id: T;
  label: string;
}

interface AutoSlideTabBarProps<T extends string = string> {
  items: readonly AutoSlideTabItem<T>[];
  activeIndex: number;
  durationMs?: number;
  progressKey?: string | number;
  running?: boolean;
  align?: 'center' | 'start';
  onSelect: (index: number, id: T) => void;
}

/**
 * Shared auto-sliding pill strip matching the white/subtle Apple Silicon chapter tabs
 * (01 · Workspace ... 05 · iOS & QR Unlock): no blue wrapper background, no inner underline,
 * uniform border & sizing, with a white active pill gliding smoothly between items.
 */
export function AutoSlideTabBar<T extends string = string>({
  items,
  activeIndex,
  align = 'center',
  onSelect,
}: AutoSlideTabBarProps<T>) {
  const barRef = useRef<HTMLDivElement>(null);
  const btnRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [glider, setGlider] = useState<{
    ready: boolean;
    left: number;
    top: number;
    width: number;
    height: number;
  }>({ ready: false, left: 0, top: 0, width: 0, height: 0 });

  const safeIdx = Math.max(0, Math.min(items.length - 1, activeIndex));

  const syncGlider = useCallback(() => {
    const btn = btnRefs.current[safeIdx];
    if (!btn) return;
    setGlider({
      ready: true,
      left: btn.offsetLeft,
      top: btn.offsetTop,
      width: btn.offsetWidth,
      height: btn.offsetHeight,
    });
  }, [safeIdx]);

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
      className={`relative flex max-w-full flex-wrap items-center gap-1.5 ${
        align === 'start' ? 'justify-start' : 'justify-center'
      }`}
    >
      {glider.ready && (
        <span
          aria-hidden="true"
          className="lp-tab-glider pointer-events-none absolute left-0 top-0 z-10 rounded-full bg-lp-surface shadow-2xs ring-1 ring-lp-accent/40"
          style={{
            width: `${glider.width}px`,
            height: `${glider.height}px`,
            transform: `translate3d(${glider.left}px, ${glider.top}px, 0)`,
          }}
        />
      )}

      {items.map((item, idx) => {
        const active = idx === safeIdx;
        return (
          <button
            key={item.id}
            ref={(el) => {
              btnRefs.current[idx] = el;
            }}
            type="button"
            aria-pressed={active}
            onClick={() => onSelect(idx, item.id)}
            className={`relative rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors duration-200 ${
              active
                ? glider.ready
                  ? 'bg-transparent text-lp-accent'
                  : 'bg-lp-surface text-lp-accent shadow-2xs ring-1 ring-lp-accent/40'
                : 'bg-lp-subtle text-lp-muted hover:bg-lp-hover hover:text-lp-ink'
            }`}
          >
            <span className="relative z-20">{item.label}</span>
          </button>
        );
      })}
    </div>
  );
}

interface AutoSlideViewportProps {
  activeIndex: number;
  instantSnap?: boolean;
  children: React.ReactNode[];
}

/**
 * Shared GPU-accelerated horizontal slide viewport used for both outer stages and nested sub-slides.
 */
export function AutoSlideViewport({
  activeIndex,
  instantSnap = false,
  children,
}: AutoSlideViewportProps) {
  return (
    <div
      className="overflow-hidden"
      onScroll={(e) => {
        if (e.currentTarget.scrollLeft !== 0) {
          e.currentTarget.scrollLeft = 0;
        }
      }}
    >
      <div
        className={`lp-hero-track flex w-full ${
          instantSnap ? 'lp-hero-track-snap' : ''
        }`}
        style={{ transform: `translate3d(-${activeIndex * 100}%, 0, 0)` }}
      >
        {React.Children.map(children, (child, idx) => {
          const isCurrent = idx === activeIndex;
          return (
            <div
              key={idx}
              aria-hidden={!isCurrent}
              className={`w-full min-w-0 shrink-0 basis-full ${
                isCurrent ? '' : 'pointer-events-none select-none'
              }`}
            >
              {child}
            </div>
          );
        })}
      </div>
    </div>
  );
}
