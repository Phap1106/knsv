'use client';

import React from 'react';
import { ArrowLeftRight, Lock, Pause, Play, Signal, Wifi } from 'lucide-react';
import IosDualPhoneClientScreen from './IosDualPhoneClientScreen';
import IosDualPhoneFreelancerScreen from './IosDualPhoneFreelancerScreen';
import type { LandingLocale } from './i18n/types';

interface IosSiliconPhoneShowcaseProps {
  role: 'CLIENT' | 'FREELANCER';
  activeStep: number;
  clientStepTitle: string;
  freelancerStepTitle: string;
  locale: LandingLocale;
  paused: boolean;
  onSelectStep: (idx: number) => void;
  onSelectRole?: (role: 'CLIENT' | 'FREELANCER') => void;
  onTogglePause: () => void;
}

interface SingleIphone18UnitProps {
  side: 'LEFT' | 'RIGHT';
  isFocused: boolean;
  badgeLabel: string;
  browserUrl: string;
  stepNumber: number;
  stepTitle: string;
  accentColor: 'blue' | 'green';
  onClick: () => void;
  children: React.ReactNode;
}

/**
 * Single elongated 19.5:9 (234×492, ratio 1:2.10) iPhone 18 Pro Titanium unit
 * with 3D angled side rail, ultra-narrow 5px OLED bezel, and next-gen Micro-Island.
 */
function Iphone18TitaniumUnit({
  side,
  isFocused,
  badgeLabel,
  browserUrl,
  stepNumber,
  stepTitle,
  accentColor,
  onClick,
  children,
}: SingleIphone18UnitProps) {
  const isLeft = side === 'LEFT';

  return (
    <div
      onClick={onClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick();
        }
      }}
      className={`group relative w-[234px] shrink-0 cursor-pointer select-none transition-all duration-300 ${
        isLeft
          ? '[transform:perspective(1350px)_rotateY(6.5deg)]'
          : '[transform:perspective(1350px)_rotateY(-6.5deg)]'
      } ${
        isFocused
          ? 'z-20 -translate-y-1.5 opacity-100'
          : 'z-10 translate-y-1 opacity-92 hover:opacity-100'
      }`}
    >
      {/* 3D Sculpted Titanium Side Depth Rail */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute bottom-7 top-7 w-[4.5px] bg-gradient-to-b from-[#ECECF0] via-[#8F9099] to-[#D6D6DE] dark:from-[#525972] dark:via-[#232738] dark:to-[#454C63] ${
          isLeft
            ? '-left-[3.5px] rounded-l-full shadow-[-2px_0_4px_rgba(0,0,0,0.12)]'
            : '-right-[3.5px] rounded-r-full shadow-[2px_0_4px_rgba(0,0,0,0.12)]'
        }`}
      />

      {/* Physical Titanium Hardware Buttons */}
      {isLeft ? (
        <>
          <span
            aria-hidden="true"
            className="absolute -left-[5px] top-[84px] h-5 w-[2.5px] rounded-l-sm bg-[#8A8B94] dark:bg-[#5A627D]"
          />
          <span
            aria-hidden="true"
            className="absolute -left-[5px] top-[118px] h-9 w-[2.5px] rounded-l-sm bg-[#8A8B94] dark:bg-[#5A627D]"
          />
          <span
            aria-hidden="true"
            className="absolute -left-[5px] top-[164px] h-9 w-[2.5px] rounded-l-sm bg-[#8A8B94] dark:bg-[#5A627D]"
          />
        </>
      ) : (
        <>
          <span
            aria-hidden="true"
            className="absolute -right-[5px] top-[128px] h-12 w-[2.5px] rounded-r-sm bg-[#8A8B94] dark:bg-[#5A627D]"
          />
          <span
            aria-hidden="true"
            className="absolute -right-[5px] top-[288px] h-8 w-[2px] rounded-r-sm bg-[#9D9EA7] dark:bg-[#5A627D]"
          />
        </>
      )}

      {/* Grade-5 Brushed Titanium Outer Chassis (234 × 492 elongated flagship ratio) */}
      <div
        className={`rounded-[44px] bg-gradient-to-br from-[#EAEAEF] via-[#9B9CA6] to-[#DADAE2] p-[2.5px] transition-shadow duration-300 dark:from-[#4C536B] dark:via-[#232738] dark:to-[#3E455B] ${
          isFocused
            ? 'shadow-[0_28px_55px_-14px_rgba(15,23,42,0.30),0_0_0_2px_rgba(0,113,227,0.22)]'
            : 'shadow-[0_20px_42px_-16px_rgba(15,23,42,0.22)]'
        }`}
      >
        {/* Ultra-slim 5px iPhone 18 Pro OLED Bezel */}
        <div className="rounded-[41.5px] bg-[#08090C] p-[5px]">
          {/* Tall 19.5:9 Retina OLED Canvas */}
          <div className="relative flex h-[477px] flex-col justify-between overflow-hidden rounded-[36.5px] bg-[#F3F5F9] dark:bg-[#0D1019]">
            {/* Subtle OLED glass specular corner reflection */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 z-20 h-28 bg-gradient-to-br from-white/35 via-transparent to-transparent dark:from-white/[0.06]"
            />

            <div>
              {/* iOS Status Bar + iPhone 18 Micro-Pill Dynamic Island */}
              <div className="flex items-center justify-between px-4 pt-2.5 text-[9.5px] font-bold text-[#111318] dark:text-[#F5F6FA]">
                <span className="w-8 tabular-nums">9:41</span>

                {/* Next-Gen Slim iPhone 18 Micro-Island */}
                <div className="flex h-[15px] w-[56px] items-center justify-between rounded-full bg-[#040507] px-2 ring-1 ring-white/10">
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      accentColor === 'green' ? 'bg-[#34C759]' : 'bg-[#0071E3]'
                    }`}
                  />
                  <span className="h-1.5 w-1.5 rounded-full bg-[#1C2133] ring-1 ring-white/20" />
                </div>

                <div className="flex w-8 items-center justify-end gap-0.5 text-[#111318] dark:text-[#F5F6FA]">
                  <Signal className="h-2.5 w-2.5" />
                  <Wifi className="h-2.5 w-2.5" />
                </div>
              </div>

              {/* Role Pill + Compact Safari URL Bar */}
              <div className="mx-3 mt-1.5 flex items-center justify-between gap-1 rounded-full bg-white/90 px-2.5 py-1 text-[8.5px] shadow-sm ring-1 ring-black/[0.05] dark:bg-[#171B29] dark:ring-white/10">
                <span className="inline-flex min-w-0 items-center gap-1 truncate font-medium text-[#475467] dark:text-[#CBD5E1]">
                  <Lock className="h-2.5 w-2.5 shrink-0 text-[#16A34A]" />
                  <span className="truncate">{browserUrl}</span>
                </span>
                <span
                  className={`shrink-0 rounded-full px-1.5 py-[1px] font-bold ${
                    accentColor === 'green'
                      ? 'bg-[#ECFDF3] text-[#15803D] dark:bg-emerald-500/20 dark:text-emerald-300'
                      : 'bg-[#EFF6FF] text-[#0071E3] dark:bg-blue-500/20 dark:text-blue-300'
                  }`}
                >
                  {badgeLabel}
                </span>
              </div>

              {/* Step Title inside Screen */}
              <div className="mx-3 mt-2 flex items-center gap-1.5">
                <span
                  className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full font-mono text-[8.5px] font-bold text-white ${
                    accentColor === 'green' ? 'bg-[#16A34A]' : 'bg-[#0071E3]'
                  }`}
                >
                  {stepNumber}
                </span>
                <p className="truncate text-[10px] font-bold tracking-tight text-[#111318] dark:text-[#F5F6FA]">
                  {stepTitle}
                </p>
              </div>

              {/* Animated Step Body */}
              <div className="lp-phone-snap px-3 pt-2">{children}</div>
            </div>

            {/* Bottom Sync Strip + iOS Home Bar */}
            <div className="px-3 pb-2 pt-1.5">
              <div className="mb-2 flex items-center justify-between rounded-xl bg-white/80 px-2.5 py-1 text-[8px] font-semibold text-[#667085] ring-1 ring-black/[0.04] dark:bg-[#151926] dark:text-[#94A3B8] dark:ring-white/5">
                <span>SHA-256 Dual-Safe</span>
                <span className="font-mono text-[#16A34A]">● LIVE</span>
              </div>
              <div className="mx-auto h-[3.5px] w-20 rounded-full bg-black/22 dark:bg-white/25" />
            </div>
          </div>
        </div>
      </div>

      {/* Studio Floor Contact Shadow */}
      <div
        aria-hidden="true"
        className="mx-auto -mt-1.5 h-3.5 w-44 rounded-full bg-black/[0.13] blur-md dark:bg-black/55"
      />
    </div>
  );
}

/**
 * Apple Silicon Dual 2-Screen iPhone 18 Pro Titanium Studio Stage:
 * Left = Freelancer iPhone 18 Pro · Right = Customer iPhone 18 Pro,
 * both elongated (1:2.10 aspect ratio) and synchronized live across all 4 steps.
 */
export default function IosSiliconPhoneShowcase({
  role,
  activeStep,
  clientStepTitle,
  freelancerStepTitle,
  locale,
  paused,
  onSelectStep,
  onSelectRole,
  onTogglePause,
}: IosSiliconPhoneShowcaseProps) {
  const isVi = locale === 'vi';

  return (
    <div className="relative w-full max-w-full overflow-hidden rounded-[28px] bg-[#F5F5F7] px-3 pb-5 pt-14 shadow-[0_24px_60px_-20px_rgba(15,23,42,0.14)] ring-1 ring-black/[0.06] dark:bg-[#131724] dark:ring-white/[0.08] sm:px-6 sm:pb-6 sm:pt-16">
      {/* Apple Studio Radial Spotlight (zero purple) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_22%,rgba(255,255,255,0.94),rgba(241,245,249,0.4)_60%,transparent_100%)] dark:bg-[radial-gradient(ellipse_at_50%_22%,rgba(37,99,235,0.15),transparent_68%)]"
      />

      {/* Top-left Dual-Screen Badge */}
      <span className="absolute left-3.5 top-3.5 z-30 inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1 text-[10.5px] font-semibold text-[#1D1D1F] shadow-sm ring-1 ring-black/5 backdrop-blur-md dark:bg-[#1D2233]/90 dark:text-[#F5F6FA] dark:ring-white/10 sm:left-5 sm:top-4 sm:text-[11px]">
        <span className="h-1.5 w-1.5 rounded-full bg-[#34C759]" />
        <span>
          {isVi
            ? 'iPhone 18 Dual · Đồng bộ 2 màn hình'
            : 'iPhone 18 Dual · Live 2-Screen Sync'}
        </span>
      </span>

      {/* Top-right Step Counter + Pause/Play */}
      <div className="absolute right-3.5 top-3.5 z-30 flex items-center gap-1.5 sm:right-5 sm:top-4">
        <span className="rounded-full bg-white/90 px-2.5 py-1 font-mono text-[10.5px] font-bold text-[#0071E3] shadow-sm ring-1 ring-black/5 backdrop-blur-md dark:bg-[#1D2233]/90 dark:text-[#60A5FA] dark:ring-white/10">
          0{activeStep + 1} / 04
        </span>
        <button
          type="button"
          onClick={onTogglePause}
          aria-label={paused ? 'Play 15s demo' : 'Pause 15s demo'}
          className="flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-[#1D1D1F] shadow-sm ring-1 ring-black/5 transition hover:bg-white dark:bg-[#1D2233]/90 dark:text-[#F5F6FA] dark:ring-white/10"
        >
          {paused ? (
            <Play className="h-3 w-3" />
          ) : (
            <Pause className="h-3 w-3" />
          )}
        </button>
      </div>

      {/* Responsive Stage Wrapper: 100% scale on >=560px, centered out-of-flow scale on <560px so 0 horizontal grid blow-out */}
      <div className="relative z-10 mx-auto mt-2 flex w-full justify-center max-[559px]:h-[346px] max-[395px]:h-[332px]">
        <div className="relative flex w-[484px] shrink-0 items-center justify-center gap-4 origin-top transition-transform max-[559px]:absolute max-[559px]:left-1/2 max-[559px]:top-0 max-[559px]:-translate-x-1/2 max-[559px]:scale-[0.68] max-[395px]:scale-[0.65]">
          {/* Left Unit: Freelancer iPhone 18 Pro */}
          <Iphone18TitaniumUnit
            key={`fl-unit-${activeStep}-${locale}`}
            side="LEFT"
            isFocused={role === 'FREELANCER'}
            badgeLabel="Freelancer"
            browserUrl="pactvault.vn/studio"
            stepNumber={activeStep + 1}
            stepTitle={freelancerStepTitle}
            accentColor="blue"
            onClick={() => onSelectRole?.('FREELANCER')}
          >
            <IosDualPhoneFreelancerScreen
              stepIndex={activeStep}
              locale={locale}
            />
          </Iphone18TitaniumUnit>

          {/* Center Floating Live Sync Bridge Pill */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-1/2 z-30 -translate-x-1/2 -translate-y-1/2"
          >
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/95 text-[#0071E3] shadow-lg ring-1 ring-black/10 backdrop-blur-md dark:bg-[#1E2438] dark:text-[#60A5FA] dark:ring-white/15">
              <ArrowLeftRight className="h-3.5 w-3.5" />
            </span>
          </div>

          {/* Right Unit: Customer iPhone 18 Pro */}
          <Iphone18TitaniumUnit
            key={`cl-unit-${activeStep}-${locale}`}
            side="RIGHT"
            isFocused={role === 'CLIENT'}
            badgeLabel={isVi ? 'Khách hàng' : 'Client'}
            browserUrl="pactvault.vn/room/928827"
            stepNumber={activeStep + 1}
            stepTitle={clientStepTitle}
            accentColor="green"
            onClick={() => onSelectRole?.('CLIENT')}
          >
            <IosDualPhoneClientScreen stepIndex={activeStep} locale={locale} />
          </Iphone18TitaniumUnit>
        </div>
      </div>

      {/* Bottom Frosted Studio Captions + 4 Quick Step Dots */}
      <div className="relative z-20 mt-3 flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/88 px-2.5 py-1 text-[10.5px] font-semibold text-[#1D1D1F] shadow-sm ring-1 ring-black/5 backdrop-blur-md dark:bg-[#1D2233]/90 dark:text-[#CBD5E1] dark:ring-white/10">
            <span className="h-1.5 w-1.5 rounded-full bg-[#0071E3]" />
            <span>{isVi ? 'Trái: Freelancer' : 'Left: Freelancer'}</span>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/88 px-2.5 py-1 text-[10.5px] font-semibold text-[#1D1D1F] shadow-sm ring-1 ring-black/5 backdrop-blur-md dark:bg-[#1D2233]/90 dark:text-[#CBD5E1] dark:ring-white/10">
            <span className="h-1.5 w-1.5 rounded-full bg-[#34C759]" />
            <span>{isVi ? 'Phải: Khách hàng (Không cài App)' : 'Right: Client (No App)'}</span>
          </span>
        </div>

        <div className="inline-flex items-center gap-1.5 rounded-full bg-white/88 px-2.5 py-1.5 shadow-sm ring-1 ring-black/5 backdrop-blur-md dark:bg-[#1D2233]/90 dark:ring-white/10">
          {[0, 1, 2, 3].map((idx) => {
            const isCurrent = idx === activeStep;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => onSelectStep(idx)}
                aria-label={`Step 0${idx + 1}`}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  isCurrent
                    ? 'w-5 bg-[#0071E3]'
                    : 'w-1.5 bg-black/20 hover:bg-black/40 dark:bg-white/25 dark:hover:bg-white/50'
                }`}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}
