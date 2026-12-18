'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Globe } from 'lucide-react';
import {
  LANDING_DICTIONARIES,
  LANDING_LOCALES,
  useLandingI18n,
} from './i18n/LandingI18nContext';

/** Header language picker: Tiếng Việt / English / 中文 / 日本語. */
export default function LandingLanguageSwitcher() {
  const { locale, t, setLocale } = useLandingI18n();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const handleEsc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={t.nav.language}
        className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full border border-lp-line px-3 text-xs font-semibold text-lp-body transition hover:bg-lp-hover hover:text-lp-ink"
      >
        <Globe className="h-3.5 w-3.5" />
        <span>{t.meta.short}</span>
        <ChevronDown className={`h-3 w-3 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      <div
        role="listbox"
        aria-label={t.nav.language}
        className={`absolute right-0 top-full z-50 mt-2 w-48 origin-top-right rounded-lg border border-lp-line bg-lp-surface p-1.5 shadow-xl transition duration-150 ${
          open ? 'visible scale-100 opacity-100' : 'invisible scale-95 opacity-0'
        }`}
      >
        <p className="px-2.5 pb-1.5 pt-1 text-[10.5px] font-semibold uppercase tracking-wider text-lp-muted">
          {t.nav.language}
        </p>
        {LANDING_LOCALES.map((code) => {
          const meta = LANDING_DICTIONARIES[code].meta;
          const active = code === locale;
          return (
            <button
              key={code}
              type="button"
              role="option"
              aria-selected={active}
              onClick={() => {
                setLocale(code);
                setOpen(false);
              }}
              className={`flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left text-[13px] transition ${
                active
                  ? 'bg-lp-subtle font-semibold text-lp-ink'
                  : 'text-lp-body hover:bg-lp-hover hover:text-lp-ink'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <span className="w-9 font-mono text-[10.5px] font-bold uppercase text-lp-muted">
                  {code}
                </span>
                <span>{meta.nativeName}</span>
              </span>
              {active && <Check className="h-3.5 w-3.5 text-lp-success" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
