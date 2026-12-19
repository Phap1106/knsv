'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Check, KeyRound, LogOut, Sparkles } from 'lucide-react';
import BrandLogo from '@/components/brand/BrandLogo';
import PublicFooter from '@/components/layout/PublicFooter';
import {
  fetchVerifiedBackendSession,
  logoutCurrentSession,
} from '@/lib/session';
import HoneyBookHeroStage from './HoneyBookHeroStage';
import HoneyBookSplitShowcase from './HoneyBookSplitShowcase';
import LandingLiveDemoSection from './LandingLiveDemoSection';
import LandingLanguageSwitcher from './LandingLanguageSwitcher';
import LandingThemeFab, { useLandingTheme } from './LandingThemeFab';
import { LandingI18nProvider, useLandingI18n } from './i18n/LandingI18nContext';

function LandingShell() {
  const { t } = useLandingI18n();
  const { theme, isDark, setTheme } = useLandingTheme();
  const [sessionRole, setSessionRole] = useState<'USER' | 'ADMIN' | null>(null);

  useEffect(() => {
    let active = true;
    fetchVerifiedBackendSession().then((u) => {
      if (active) setSessionRole(u ? (u.role === 'ADMIN' ? 'ADMIN' : 'USER') : null);
    });
    return () => {
      active = false;
    };
  }, []);

  const navLinks = [
    { href: '#features', label: t.nav.features },
    { href: '#live-demo', label: t.nav.demo },
    { href: '#use-cases', label: t.nav.useCases },
    { href: '#pricing', label: t.nav.pricing },
  ];

  return (
    <div
      className={`${isDark ? 'dark ' : ''}min-h-screen bg-lp-bg text-lp-ink transition-colors duration-300`}
    >
      {/* Top announcement strip */}
      <div className="border-b border-lp-line bg-lp-beige px-4 py-2 text-center text-xs text-lp-ink">
        <span className="font-medium">
          {t.strip.before} <strong>{t.strip.strong}</strong> {t.strip.after}
        </span>{' '}
        <Link
          href="/register"
          className="ml-1.5 inline-flex items-center font-bold underline underline-offset-4 hover:opacity-80"
        >
          {t.strip.cta}
        </Link>
      </div>

      {/* Sticky navigation header */}
      <header className="sticky top-0 z-40 border-b border-lp-line bg-lp-surface/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-3.5 sm:gap-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-4 lg:gap-8">
            <Link href="/" className="min-w-0 transition hover:opacity-90">
              <BrandLogo size="md" hideSubtitleOnMobile />
            </Link>

            <nav className="hidden items-center gap-6 text-[13.5px] font-medium text-lp-body lg:flex">
              {navLinks.map((l) => (
                <a key={l.href} href={l.href} className="whitespace-nowrap transition hover:text-lp-ink">
                  {l.label}
                </a>
              ))}
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3.5">
            <LandingLanguageSwitcher />

            <Link
              href="/room"
              className="hidden items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold text-lp-body transition hover:bg-lp-hover hover:text-lp-ink xl:inline-flex"
            >
              <KeyRound className="h-3.5 w-3.5" />
              <span>{t.nav.enterRoom}</span>
            </Link>

            {sessionRole ? (
              <>
                <Link
                  href={sessionRole === 'ADMIN' ? '/admin' : '/dashboard'}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-lp-ink px-3.5 py-2 text-xs font-semibold text-lp-inverse transition hover:bg-lp-ink-hover sm:px-5 sm:py-2.5 sm:text-[13px]"
                >
                  <span>{t.nav.workspace}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <button
                  type="button"
                  onClick={async () => {
                    await logoutCurrentSession();
                    setSessionRole(null);
                  }}
                  title="Đăng xuất tài khoản"
                  className="inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-2 text-xs font-semibold text-[#B91C1C] transition hover:bg-[#FEF2F2]"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Đăng xuất</span>
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="hidden whitespace-nowrap border-b-2 border-lp-ink pb-0.5 text-xs font-bold text-lp-ink transition hover:opacity-75 sm:inline sm:text-[13.5px]"
                >
                  {t.nav.login}
                </Link>
                <Link
                  href="/register"
                  className="inline-flex items-center whitespace-nowrap rounded-full bg-lp-ink px-3.5 py-2 text-xs font-semibold text-lp-inverse transition hover:bg-lp-ink-hover sm:px-5 sm:py-2.5 sm:text-[13px]"
                >
                  {t.nav.signup}
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <HoneyBookHeroStage />
      <HoneyBookSplitShowcase />
      <LandingLiveDemoSection />

      {/* Creative professions grid */}
      <section id="use-cases" className="border-b border-lp-line bg-lp-surface py-18 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-lp-muted">
              {t.useCases.eyebrow}
            </p>
            <h2 className="mt-2.5 font-serif text-3xl font-semibold tracking-tight text-lp-ink sm:text-4xl">
              {t.useCases.title}
            </h2>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {t.useCases.roles.map((item) => (
              <div
                key={item.role}
                className="flex flex-col justify-between rounded-xl bg-lp-subtle p-6 ring-1 ring-lp-line transition hover:bg-lp-hover"
              >
                <div>
                  <h3 className="font-serif text-lg font-semibold text-lp-ink">{item.role}</h3>
                  <p className="mt-2.5 text-xs leading-relaxed text-lp-body">{item.pain}</p>
                </div>
                <p className="mt-5 border-t border-lp-line pt-3 text-[11.5px] font-semibold text-lp-ink">
                  ✦ {item.stat}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Zero-commission pricing */}
      <section id="pricing" className="bg-lp-surface py-18 sm:py-22">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-lp-muted">
              {t.pricing.eyebrow}
            </p>
            <h2 className="mt-2.5 font-serif text-3xl font-semibold text-lp-ink sm:text-4xl">
              {t.pricing.title}
            </h2>
            <p className="mt-3 text-sm text-lp-body">{t.pricing.desc}</p>
          </div>

          <div className="mt-11 grid gap-6 lg:grid-cols-3">
            {t.pricing.tiers.map((tier) => (
              <div
                key={tier.name}
                className={`flex flex-col justify-between rounded-2xl p-7 ${
                  tier.featured
                    ? 'bg-lp-subtle ring-2 ring-lp-ink'
                    : 'border border-lp-line bg-lp-surface'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-serif text-xl font-semibold text-lp-ink">{tier.name}</h3>
                    <span
                      className={`whitespace-nowrap rounded-full px-3 py-0.5 text-[11px] font-semibold ${
                        tier.featured ? 'bg-lp-ink text-lp-inverse' : 'bg-lp-beige text-lp-ink'
                      }`}
                    >
                      {tier.badge}
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-lp-muted">{tier.desc}</p>
                  <p className="mt-5 text-3xl font-bold text-lp-ink tabular-nums">
                    {tier.price}
                    {tier.period && (
                      <span className="text-xs font-normal text-lp-muted">{tier.period}</span>
                    )}
                  </p>

                  <ul className="mt-6 space-y-2.5 border-t border-lp-line pt-5 text-xs text-lp-body">
                    {tier.perks.map((perk) => (
                      <li key={perk} className="flex items-start gap-2">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-lp-success" />
                        <span>{perk}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Link
                  href="/register"
                  className={`mt-8 flex w-full items-center justify-center rounded-full px-5 py-3 text-xs font-semibold transition ${
                    tier.featured
                      ? 'bg-lp-ink text-lp-inverse hover:bg-lp-ink-hover'
                      : 'border border-lp-ink bg-lp-surface text-lp-ink hover:bg-lp-hover'
                  }`}
                >
                  {tier.cta}
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Closing banner */}
      <section className="border-t border-lp-line bg-lp-beige py-16">
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-lp-surface/80 px-3.5 py-1 text-xs font-semibold text-lp-ink">
            <Sparkles className="h-3.5 w-3.5" />
            {t.closing.badge}
          </span>
          <h2 className="mt-4 font-serif text-3xl font-semibold text-lp-ink sm:text-4xl">
            {t.closing.title}
          </h2>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/register"
              className="inline-flex items-center gap-2 rounded-full bg-lp-ink px-7 py-3.5 text-sm font-semibold text-lp-inverse transition hover:bg-lp-ink-hover"
            >
              <span>{t.closing.primary}</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center rounded-full bg-lp-surface px-6 py-3.5 text-sm font-semibold text-lp-ink transition hover:bg-lp-hover"
            >
              {t.closing.secondary}
            </Link>
          </div>
        </div>
      </section>

      <PublicFooter labels={t.footer} />

      <LandingThemeFab theme={theme} onChange={setTheme} />
    </div>
  );
}

export default function HoneyBookShowcaseLanding() {
  return (
    <LandingI18nProvider>
      <LandingShell />
    </LandingI18nProvider>
  );
}
