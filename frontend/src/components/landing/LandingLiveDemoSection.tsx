'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Briefcase, UserCheck } from 'lucide-react';
import IosSiliconPhoneShowcase from './IosSiliconPhoneShowcase';
import { useLandingI18n } from './i18n/LandingI18nContext';

/** Snappy 2.1s per step auto-transition for iPhone 18 Dual 2-Screen showcase */
const STEP_DURATION_MS = 2100;

/** 15-second two-sided walkthrough (client vs freelancer) paired with live iOS Silicon Phone UI. */
export default function LandingLiveDemoSection() {
  const { locale, t } = useLandingI18n();
  const sectionRef = useRef<HTMLElement>(null);

  const [demoRole, setDemoRole] = useState<'CLIENT' | 'FREELANCER'>('CLIENT');
  const [activeStep, setActiveStep] = useState(0);
  const [inView, setInView] = useState(false);
  const [paused, setPaused] = useState(false);

  const steps =
    demoRole === 'CLIENT' ? t.liveDemo.clientSteps : t.liveDemo.freelancerSteps;

  const roleTabs = [
    { id: 'CLIENT' as const, label: t.liveDemo.clientTab, icon: UserCheck },
    {
      id: 'FREELANCER' as const,
      label: t.liveDemo.freelancerTab,
      icon: Briefcase,
    },
  ];

  useEffect(() => {
    const node = sectionRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const obs = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { threshold: 0.15 },
    );
    obs.observe(node);
    return () => obs.disconnect();
  }, []);

  const running = inView && !paused;

  useEffect(() => {
    if (!running) return;
    const timer = window.setTimeout(() => {
      setActiveStep((prev) => (prev + 1) % steps.length);
    }, STEP_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [running, activeStep, demoRole, steps.length]);

  const handleRoleChange = (nextRole: 'CLIENT' | 'FREELANCER') => {
    setDemoRole(nextRole);
    setActiveStep(0);
  };

  return (
    <section
      id="live-demo"
      ref={sectionRef}
      className="border-b border-lp-line bg-lp-subtle py-16 sm:py-20"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-lp-accent">
              {t.liveDemo.eyebrow}
            </p>
            <h2 className="mt-2 font-serif text-2xl font-semibold tracking-tight text-lp-ink sm:text-4xl">
              {t.liveDemo.title}
            </h2>
          </div>

          <div className="inline-flex rounded-full bg-lp-surface p-1 ring-1 ring-lp-line">
            {roleTabs.map((tab) => {
              const Icon = tab.icon;
              const isSelected = demoRole === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleRoleChange(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition ${
                    isSelected
                      ? 'bg-lp-ink text-lp-inverse shadow-sm'
                      : 'text-lp-body hover:text-lp-ink'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Two-column interactive layout: 4 synchronized steps + Dual 2-Screen iPhone 18 Pro */}
        <div className="mt-10 grid items-center gap-8 lg:grid-cols-[0.86fr_1.14fr] lg:gap-10">
          {/* Interactive 4-Step Cards */}
          <div className="order-2 grid min-w-0 gap-3.5 sm:grid-cols-2 lg:order-1 lg:grid-cols-1">
            {steps.map((card, idx) => {
              const isActive = idx === activeStep;
              return (
                <button
                  key={`${demoRole}-${card.step}`}
                  type="button"
                  onClick={() => setActiveStep(idx)}
                  aria-pressed={isActive}
                  className={`group relative overflow-hidden rounded-2xl border p-4 text-left transition-all duration-300 sm:p-5 ${
                    isActive
                      ? 'border-lp-accent/45 bg-lp-surface shadow-[0_12px_30px_-14px_rgba(0,113,227,0.22)] ring-1 ring-lp-accent/25'
                      : 'border-lp-line bg-lp-surface/75 hover:border-lp-accent/25 hover:bg-lp-surface'
                  }`}
                >
                  <div className="flex items-start gap-3.5">
                    <span
                      className={`mt-0.5 inline-flex h-7 min-w-[56px] shrink-0 items-center justify-center rounded-full px-2.5 font-mono text-[10.5px] font-bold uppercase transition-colors ${
                        isActive
                          ? 'bg-lp-accent text-white'
                          : 'bg-lp-subtle text-lp-muted group-hover:text-lp-ink'
                      }`}
                    >
                      {card.step}
                    </span>

                    <div className="min-w-0 flex-1">
                      <h3 className="text-[15.5px] font-bold leading-snug text-lp-ink">
                        {card.title}
                      </h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-lp-body sm:text-[13px]">
                        {card.desc}
                      </p>
                    </div>
                  </div>

                  {isActive && (
                    <span className="absolute inset-x-0 bottom-0 h-[2.5px] overflow-hidden bg-lp-line/60">
                      <span
                        key={`step-prog-${demoRole}-${activeStep}`}
                        className="lp-progress block h-full w-full bg-lp-accent"
                        style={{
                          animationDuration: `${STEP_DURATION_MS}ms`,
                          animationPlayState: running ? 'running' : 'paused',
                        }}
                      />
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Embedded Apple Silicon Dual 2-Screen iPhone 18 Pro Showcase */}
          <div className="order-1 min-w-0 lg:order-2">
            <IosSiliconPhoneShowcase
              role={demoRole}
              activeStep={activeStep}
              clientStepTitle={t.liveDemo.clientSteps[activeStep]?.title || ''}
              freelancerStepTitle={
                t.liveDemo.freelancerSteps[activeStep]?.title || ''
              }
              locale={locale}
              paused={paused}
              onSelectStep={setActiveStep}
              onSelectRole={setDemoRole}
              onTogglePause={() => setPaused((v) => !v)}
            />
          </div>
        </div>

        <div className="mt-9 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-lp-surface p-5 ring-1 ring-lp-line">
          <p className="text-xs text-lp-body sm:text-sm">{t.liveDemo.ctaText}</p>
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/room"
              className="rounded-full border border-lp-line px-4 py-2 text-xs font-semibold text-lp-ink transition hover:bg-lp-hover"
            >
              {t.liveDemo.ctaRoom}
            </Link>
            <Link
              href="/register"
              className="inline-flex items-center gap-1.5 rounded-full bg-lp-ink px-5 py-2 text-xs font-semibold text-lp-inverse transition hover:bg-lp-ink-hover"
            >
              <span>{t.liveDemo.ctaSignup}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
