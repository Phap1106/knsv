'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, KeyRound, Play } from 'lucide-react';
import { AutoSlideTabBar } from './AutoSlideTabBar';
import { HERO_STAGE_TABS, HeroStageKey } from './HoneyBookLandingData';
import HoneyBookHeroInteractivePanels from './HoneyBookHeroInteractivePanels';
import AppleSiliconDemoPlayer from './AppleSiliconDemoPlayer';
import { useLandingI18n } from './i18n/LandingI18nContext';

const MANUAL_HOLD_MS = 3800;
const STAGE_COUNT = HERO_STAGE_TABS.length;

const INITIAL_SUB_STEPS: Record<HeroStageKey, number> = {
  pipeline: 0,
  brief: 0,
  contract: 0,
  proofing: 0,
  payment: 0,
};

export default function HoneyBookHeroStage() {
  const router = useRouter();
  const { t } = useLandingI18n();
  const showcaseRef = useRef<HTMLDivElement>(null);

  const [trackIdx, setTrackIdx] = useState(0);
  const [instantSnap, setInstantSnap] = useState(false);
  const [subSteps, setSubSteps] =
    useState<Record<HeroStageKey, number>>(INITIAL_SUB_STEPS);
  const [inView, setInView] = useState(true);
  const [tabVisible, setTabVisible] = useState(true);
  const [holdBoost, setHoldBoost] = useState(false);
  const [stepSeq, setStepSeq] = useState(0);
  const [stageBarSeq, setStageBarSeq] = useState(0);
  const [roomCode, setRoomCode] = useState('');

  const activeLogicalIdx = trackIdx % STAGE_COUNT;
  const activeConfig = HERO_STAGE_TABS[activeLogicalIdx];
  const activeStage = activeConfig.id;
  const currentSubStep = subSteps[activeStage] ?? 0;
  const running = inView && tabVisible;

  const stepDurationMs = holdBoost ? MANUAL_HOLD_MS : activeConfig.stepDurationMs;
  const remainingSubSteps = Math.max(
    1,
    activeConfig.subStepsCount - currentSubStep,
  );
  const stageTotalBarMs =
    stepDurationMs + (remainingSubSteps - 1) * activeConfig.stepDurationMs;

  const stageTabItems = useMemo(
    () =>
      HERO_STAGE_TABS.map((tab) => ({
        id: tab.id,
        label: t.stageTabs[tab.id],
      })),
    [t],
  );

  // Pause timers off-screen or in hidden tabs for zero background CPU/GPU usage.
  useEffect(() => {
    const node = showcaseRef.current;
    const onVisibility = () => {
      setTabVisible(document.visibilityState === 'visible');
    };
    document.addEventListener('visibilitychange', onVisibility);

    if (!node || typeof IntersectionObserver === 'undefined') {
      return () => document.removeEventListener('visibilitychange', onVisibility);
    }

    const observer = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { rootMargin: '200px 0px', threshold: 0.05 },
    );
    observer.observe(node);

    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  // Seamless forward-loop reset: after gliding 4 -> 5 (clone of 0), silently snap 5 -> 0.
  useEffect(() => {
    if (trackIdx !== STAGE_COUNT) return;
    const snapTimer = window.setTimeout(() => {
      setInstantSnap(true);
      setTrackIdx(0);
    }, 460);
    return () => window.clearTimeout(snapTimer);
  }, [trackIdx]);

  useEffect(() => {
    if (!instantSnap) return;
    let raf2 = 0;
    const raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        setInstantSnap(false);
      });
    });
    return () => {
      window.cancelAnimationFrame(raf1);
      if (raf2) window.cancelAnimationFrame(raf2);
    };
  }, [instantSnap]);

  // Unified data-driven sequencer driven solely by HERO_STAGE_TABS[i].{stepDurationMs, subStepsCount}.
  useEffect(() => {
    if (!running) return;
    const timer = window.setTimeout(() => {
      setHoldBoost(false);

      if (currentSubStep < activeConfig.subStepsCount - 1) {
        setSubSteps((prev) => ({
          ...prev,
          [activeStage]: (prev[activeStage] ?? 0) + 1,
        }));
        setStepSeq((s) => s + 1);
        return;
      }

      const nextTrack = trackIdx >= STAGE_COUNT ? 1 : trackIdx + 1;
      const nextLogicalIdx = nextTrack % STAGE_COUNT;
      const nextStage = HERO_STAGE_TABS[nextLogicalIdx].id;
      const twoBehindStage =
        HERO_STAGE_TABS[(nextLogicalIdx - 2 + STAGE_COUNT) % STAGE_COUNT].id;

      // Prime incoming stage & reset safely off-screen stages without mid-slide visual jumps.
      setSubSteps((prev) => ({
        ...prev,
        [nextStage]: 0,
        [twoBehindStage]: 0,
      }));
      setInstantSnap(false);
      setTrackIdx(nextTrack);
      setStepSeq((s) => s + 1);
      setStageBarSeq((s) => s + 1);
    }, stepDurationMs);

    return () => window.clearTimeout(timer);
  }, [
    running,
    stepSeq,
    stepDurationMs,
    activeConfig.subStepsCount,
    activeStage,
    currentSubStep,
    trackIdx,
  ]);

  const handleSelectStage = useCallback((stage: HeroStageKey) => {
    const targetIdx = HERO_STAGE_TABS.findIndex((item) => item.id === stage);
    if (targetIdx < 0) return;
    setSubSteps((prev) => ({ ...prev, [stage]: 0 }));
    setInstantSnap(false);
    setHoldBoost(true);
    setTrackIdx(targetIdx);
    setStepSeq((s) => s + 1);
    setStageBarSeq((s) => s + 1);
  }, []);

  const handleSelectSubStep = useCallback((stage: HeroStageKey, subIdx: number) => {
    setSubSteps((prev) => ({ ...prev, [stage]: subIdx }));
    setHoldBoost(true);
    setStepSeq((s) => s + 1);
    setStageBarSeq((s) => s + 1);
  }, []);

  const handleInnerInteract = useCallback(() => {
    setHoldBoost(true);
    setStepSeq((s) => s + 1);
    setStageBarSeq((s) => s + 1);
  }, []);

  const handleQuickEnterRoom = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = roomCode.replace(/[^0-9]/g, '').slice(0, 6);
    router.push(cleaned.length === 6 ? `/room/${cleaned}` : '/room');
  };

  return (
    <section className="relative overflow-hidden border-b border-lp-line bg-lp-bg pt-12 pb-16 sm:pt-16 sm:pb-24">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[720px] bg-[radial-gradient(ellipse_at_top,rgba(41,151,255,0.13),transparent_62%)] opacity-0 transition-opacity dark:opacity-100" />
      <div className="relative mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mx-auto max-w-3xl text-center">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-lp-accent">
            {t.hero.eyebrow}
          </p>

          <h1 className="mt-4 text-4xl font-semibold leading-[1.12] tracking-tight text-lp-ink sm:text-[54px]">
            {t.hero.title}
          </h1>

          <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-lp-body sm:text-[17px]">
            {t.hero.subtitleBefore}{' '}
            <strong className="font-semibold text-lp-ink">@bot</strong> {t.hero.subtitleAfter}
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/register"
              className="inline-flex items-center gap-2 rounded-full bg-lp-accent px-7 py-3.5 text-sm font-semibold text-white shadow-sm transition duration-200 hover:-translate-y-0.5 hover:opacity-95"
            >
              <span>{t.hero.cta}</span>
              <ArrowRight className="h-4 w-4" />
            </Link>

            <a
              href="#product-film"
              className="inline-flex items-center gap-2 rounded-full bg-lp-subtle px-5 py-3.5 text-sm font-semibold text-lp-ink ring-1 ring-lp-line transition hover:bg-lp-hover"
            >
              <Play className="h-3.5 w-3.5 fill-current text-lp-accent" />
              <span>{t.demoVideo.watchCta}</span>
            </a>

            <form
              onSubmit={handleQuickEnterRoom}
              className="inline-flex w-full max-w-[310px] items-center justify-between rounded-full border border-lp-ink/20 bg-lp-surface/95 p-1 pl-4 shadow-sm backdrop-blur-sm sm:w-auto sm:max-w-none"
            >
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={roomCode}
                onChange={(e) =>
                  setRoomCode(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))
                }
                placeholder={t.hero.roomPlaceholder}
                className="w-32 bg-transparent font-mono text-xs font-semibold tracking-wider text-lp-ink outline-none placeholder:font-sans placeholder:font-normal placeholder:tracking-normal placeholder:text-lp-muted sm:w-36"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-full bg-lp-beige px-4 py-2.5 text-xs font-semibold text-lp-ink transition hover:bg-lp-hover"
              >
                <KeyRound className="h-3.5 w-3.5" />
                <span className="whitespace-nowrap">{t.hero.roomButton}</span>
              </button>
            </form>
          </div>

          <p className="mt-3.5 text-xs text-lp-muted">
            {t.hero.note}
          </p>
        </div>

        <AppleSiliconDemoPlayer />

        <div ref={showcaseRef}>
          <p className="mt-14 text-center text-[11px] font-bold uppercase tracking-[0.2em] text-lp-muted">
            {t.hero.demoHint}
          </p>

          <div className="mt-4 flex justify-center">
            <AutoSlideTabBar
              items={stageTabItems}
              activeIndex={activeLogicalIdx}
              durationMs={stageTotalBarMs}
              progressKey={`stage-bar-${activeStage}-${stageBarSeq}`}
              running={running}
              onSelect={(_idx, id) => handleSelectStage(id)}
            />
          </div>

          <HoneyBookHeroInteractivePanels
            activeStage={activeStage}
            trackIdx={trackIdx}
            instantSnap={instantSnap}
            briefIdx={subSteps.brief}
            demoPaid={subSteps.payment > 0}
            running={running}
            stepDurationMs={stepDurationMs}
            stepSeq={stepSeq}
            onSelectStage={handleSelectStage}
            onSelectBrief={(idx) => handleSelectSubStep('brief', idx)}
            onToggleDemoPaid={(forced) =>
              handleSelectSubStep(
                'payment',
                typeof forced === 'boolean'
                  ? forced
                    ? 1
                    : 0
                  : subSteps.payment > 0
                    ? 0
                    : 1,
              )
            }
            onUserInteract={handleInnerInteract}
          />
        </div>
      </div>
    </section>
  );
}
