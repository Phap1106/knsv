'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Monitor, Pause, Play, Smartphone } from 'lucide-react';
import { SplitShowcaseKey } from './HoneyBookLandingData';
import StreamingTextReveal from './StreamingTextReveal';
import { useLandingI18n } from './i18n/LandingI18nContext';

const SLIDE_DURATION_MS = 6400;

const SLIDE_IMAGES: Record<SplitShowcaseKey, string> = {
  payments: '/landing/showcase-payments.jpg',
  contracts: '/landing/showcase-contracts.jpg',
  bot: '/landing/showcase-assistant.jpg',
  proofing: '/landing/showcase-proofing.jpg',
};

/**
 * Apple Silicon auto-advancing feature showcase with progressive word-by-word
 * streaming text reveal, directional depth image unveil, studio light sweep,
 * and a GPU-gliding segmented pill control.
 */
export default function HoneyBookSplitShowcase() {
  const { t } = useLandingI18n();
  const items = t.split;
  const sectionRef = useRef<HTMLElement>(null);
  const pillTrackRef = useRef<HTMLDivElement>(null);
  const pillRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const [active, setActive] = useState(0);
  const [prevActive, setPrevActive] = useState<number | null>(null);
  const [inView, setInView] = useState(false);
  const [pillsHovered, setPillsHovered] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const [primed, setPrimed] = useState(false);
  const [glider, setGlider] = useState<{
    ready: boolean;
    left: number;
    top: number;
    width: number;
    height: number;
  }>({ ready: false, left: 0, top: 0, width: 0, height: 0 });

  const elapsedRef = useRef(0);

  const syncPillGlider = useCallback(() => {
    const btn = pillRefs.current[active];
    if (!btn) return;
    setGlider({
      ready: true,
      left: btn.offsetLeft,
      top: btn.offsetTop,
      width: btn.offsetWidth,
      height: btn.offsetHeight,
    });
  }, [active]);

  useEffect(() => {
    syncPillGlider();
  }, [syncPillGlider, items]);

  useEffect(() => {
    const bar = pillTrackRef.current;
    if (!bar || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => syncPillGlider());
    ro.observe(bar);
    return () => ro.disconnect();
  }, [syncPillGlider]);

  useEffect(() => {
    const node = sectionRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setPrimed(true);
      setInView(true);
      return;
    }
    const preloader = new IntersectionObserver(
      ([entry]) => entry.isIntersecting && setPrimed(true),
      { rootMargin: '650px 0px' },
    );
    const visibility = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { threshold: 0.18 },
    );
    preloader.observe(node);
    visibility.observe(node);
    return () => {
      preloader.disconnect();
      visibility.disconnect();
    };
  }, []);

  const advanceTo = useCallback(
    (nextIndex: number) => {
      const normalized = (nextIndex + items.length) % items.length;
      setActive((curr) => {
        if (curr !== normalized) {
          setPrevActive(curr);
        }
        return normalized;
      });
    },
    [items.length],
  );

  const running = inView && !pillsHovered && !userPaused;
  const current = items[active];
  const slideKey = `${current.id}-${active}-${t.meta.htmlLang}`;

  useEffect(() => {
    elapsedRef.current = 0;
  }, [active]);

  useEffect(() => {
    if (!running) return;
    const startedAt = performance.now();
    const remaining = Math.max(0, SLIDE_DURATION_MS - elapsedRef.current);
    const timer = window.setTimeout(() => {
      setActive((curr) => {
        setPrevActive(curr);
        return (curr + 1) % items.length;
      });
    }, remaining);
    return () => {
      window.clearTimeout(timer);
      elapsedRef.current += performance.now() - startedAt;
    };
  }, [running, active, items.length]);

  return (
    <section
      id="features"
      ref={sectionRef}
      className="border-b border-lp-line bg-lp-bg py-20 sm:py-28"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mx-auto max-w-3xl text-center">
          <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-lp-accent">
            {t.showcase.eyebrow}
          </p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight text-lp-ink sm:text-5xl">
            {t.showcase.title}
          </h2>
        </div>

        <div className="mt-14 grid items-center gap-10 lg:grid-cols-[0.92fr_1.08fr] lg:gap-14">
          {/* Left: Progressive AI Streaming Copy (zero layout shift) */}
          <div key={slideKey} className="order-2 min-h-[320px] lg:order-1">
            <div className="lp-bullet-reveal inline-flex items-center gap-2 rounded-full bg-lp-subtle px-3 py-1 ring-1 ring-lp-line">
              <span className="h-1.5 w-1.5 rounded-full bg-lp-accent" />
              <span className="font-mono text-[10.5px] font-bold text-lp-accent">
                0{active + 1} / 0{items.length}
              </span>
              <span className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-lp-muted">
                · {current.eyebrow}
              </span>
            </div>

            <StreamingTextReveal
              text={current.headline}
              as="h3"
              baseDelayMs={55}
              stepDelayMs={34}
              maxTokens={24}
              showCaret
              className="mt-3.5 text-2xl font-semibold leading-[1.22] tracking-tight text-lp-ink sm:text-[33px]"
            />

            <StreamingTextReveal
              text={current.description}
              as="p"
              baseDelayMs={340}
              stepDelayMs={20}
              maxTokens={34}
              className="mt-4 text-[15.5px] leading-relaxed text-lp-body"
            />

            <ul className="mt-6 space-y-3 text-sm text-lp-body">
              {current.bullets.map((b, idx) => (
                <li
                  key={b}
                  className="lp-bullet-reveal flex items-start gap-3"
                  style={{ animationDelay: `${640 + idx * 145}ms` }}
                >
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-lp-go/15 ring-1 ring-lp-go/25">
                    <Check className="h-3 w-3 text-lp-go" strokeWidth={3} />
                  </span>
                  <StreamingTextReveal
                    text={b}
                    as="span"
                    baseDelayMs={660 + idx * 145}
                    stepDelayMs={18}
                    maxTokens={20}
                  />
                </li>
              ))}
            </ul>
          </div>

          {/* Right: Directional Progressive Image Unveil + Studio Light Sweep */}
          <div className="order-1 lg:order-2">
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[28px] bg-[#F5F5F7] shadow-[0_24px_60px_-20px_rgba(15,23,42,0.14)] ring-1 ring-black/[0.06] dark:ring-white/[0.08]">
              {items.map((item, idx) => {
                const isActive = idx === active;
                const isLeaving = idx === prevActive && idx !== active;
                return (
                  <img
                    key={item.id}
                    src={SLIDE_IMAGES[item.id]}
                    alt={
                      isActive
                        ? `${item.pill} — ${t.showcase.freelancer} / ${t.showcase.client}`
                        : ''
                    }
                    aria-hidden={!isActive}
                    decoding="async"
                    draggable={false}
                    className={`lp-slide absolute inset-0 h-full w-full select-none object-cover ${
                      isActive
                        ? 'z-10 translate-x-0 translate-y-0 scale-100 opacity-100 blur-0'
                        : isLeaving
                          ? 'z-[5] -translate-x-3 translate-y-0 scale-[0.985] opacity-100 blur-0'
                          : 'z-0 translate-x-5 translate-y-1.5 scale-[1.035] opacity-0 blur-[2px]'
                    }`}
                  />
                );
              })}

              {/* Subtle Apple Studio diagonal sheen on every slide reveal */}
              <div
                key={`sheen-${active}`}
                aria-hidden="true"
                className="lp-stage-sheen-sweep absolute inset-0 z-20 w-1/2 bg-gradient-to-r from-transparent via-white/35 to-transparent"
              />

              {/* Top-left live pill tag */}
              <span
                key={`pill-tag-${active}`}
                className="lp-bullet-reveal absolute left-4 top-4 z-20 inline-flex items-center gap-1.5 rounded-full bg-white/88 px-3 py-1 text-[11px] font-semibold text-[#1D1D1F] shadow-sm ring-1 ring-black/5 backdrop-blur-md sm:left-5 sm:top-5"
                style={{ animationDelay: '110ms' }}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#0071E3]" />
                <span>{current.pill}</span>
              </span>

              <span
                key={`fl-tag-${active}`}
                className="lp-bullet-reveal absolute bottom-4 left-4 z-20 inline-flex items-center gap-1.5 rounded-full bg-white/88 px-3 py-1 text-[11px] font-semibold text-[#1D1D1F] shadow-sm ring-1 ring-black/5 backdrop-blur-md sm:bottom-5 sm:left-5"
                style={{ animationDelay: '230ms' }}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#1D1D1F]/60" />
                <span>{t.showcase.freelancer}</span>
              </span>

              <span
                key={`cl-tag-${active}`}
                className="lp-bullet-reveal absolute bottom-4 right-4 z-20 inline-flex items-center gap-1.5 rounded-full bg-white/88 px-3 py-1 text-[11px] font-semibold text-[#1D1D1F] shadow-sm ring-1 ring-black/5 backdrop-blur-md sm:bottom-5 sm:right-5"
                style={{ animationDelay: '340ms' }}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#34C759]" />
                <span>{t.showcase.client}</span>
              </span>
            </div>

            <p className="mt-4 flex items-center justify-center gap-2 text-center text-xs text-lp-muted">
              <Monitor className="h-3.5 w-3.5 shrink-0" />
              <Smartphone className="h-3.5 w-3.5 shrink-0" />
              <span>{t.showcase.deviceNote}</span>
            </p>
          </div>
        </div>

        {/* Apple Silicon Gliding Segmented Control with synchronized progress fill */}
        <div
          className="mt-12 flex items-center justify-center gap-3"
          onMouseEnter={() => setPillsHovered(true)}
          onMouseLeave={() => setPillsHovered(false)}
        >
          <div
            ref={pillTrackRef}
            className="relative flex max-w-full flex-wrap items-center justify-center gap-1 rounded-2xl bg-lp-subtle p-1.5 ring-1 ring-lp-line sm:flex-nowrap sm:rounded-full"
          >
            {glider.ready && (
              <span
                aria-hidden="true"
                className="lp-tab-glider pointer-events-none absolute left-0 top-0 z-10 overflow-hidden rounded-full bg-lp-surface shadow-sm ring-1 ring-black/[0.05] dark:ring-white/10"
                style={{
                  width: `${glider.width}px`,
                  height: `${glider.height}px`,
                  transform: `translate3d(${glider.left}px, ${glider.top}px, 0)`,
                }}
              >
                <span className="absolute inset-x-3.5 bottom-1 h-[2px] overflow-hidden rounded-full bg-lp-line">
                  <span
                    key={`prog-${active}`}
                    className="lp-progress block h-full w-full rounded-full bg-lp-accent"
                    style={{
                      animationDuration: `${SLIDE_DURATION_MS}ms`,
                      animationPlayState: running ? 'running' : 'paused',
                    }}
                  />
                </span>
              </span>
            )}

            {items.map((item, idx) => {
              const isActive = idx === active;
              return (
                <button
                  key={item.id}
                  ref={(el) => {
                    pillRefs.current[idx] = el;
                  }}
                  type="button"
                  onClick={() => advanceTo(idx)}
                  aria-current={isActive}
                  className={`relative z-20 whitespace-nowrap rounded-full px-2.5 py-1.5 text-[11px] font-semibold transition-colors duration-300 sm:px-5 sm:py-2 sm:text-[13px] ${
                    isActive
                      ? glider.ready
                        ? 'text-lp-ink'
                        : 'bg-lp-surface text-lp-ink shadow-sm'
                      : 'text-lp-muted hover:text-lp-ink'
                  }`}
                >
                  {item.pill}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setUserPaused((v) => !v)}
            aria-label={userPaused ? t.showcase.play : t.showcase.pause}
            title={userPaused ? t.showcase.play : t.showcase.pause}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-lp-subtle text-lp-ink ring-1 ring-lp-line transition hover:bg-lp-hover"
          >
            {userPaused ? (
              <Play className="h-4 w-4" />
            ) : (
              <Pause className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>
    </section>
  );
}
