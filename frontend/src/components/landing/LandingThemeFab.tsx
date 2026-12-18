'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Moon, Sun, X } from 'lucide-react';
import { useLandingI18n } from './i18n/LandingI18nContext';
import { SystemThemeMode, useSystemTheme } from '@/lib/theme.util';

export type LandingTheme = SystemThemeMode;

/** Persisted light/dark preference synced globally across PactVault. */
export function useLandingTheme() {
  return useSystemTheme();
}

interface LandingThemeFabProps {
  theme: LandingTheme;
  onChange: (theme: LandingTheme) => void;
}

/** Bottom-right floating button that fans out two round Light / Dark options. */
export default function LandingThemeFab({ theme, onChange }: LandingThemeFabProps) {
  const { t } = useLandingI18n();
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

  const options: { id: LandingTheme; label: string; icon: typeof Sun }[] = [
    { id: 'dark', label: t.theme.dark, icon: Moon },
    { id: 'light', label: t.theme.light, icon: Sun },
  ];

  return (
    <div ref={wrapRef} className="fixed bottom-6 right-6 z-50 flex flex-col items-end gap-3">
      {options.map((opt, idx) => {
        const Icon = opt.icon;
        const active = theme === opt.id;
        return (
          <div
            key={opt.id}
            className={`flex items-center gap-2.5 transition-all duration-300 ease-out ${
              open
                ? 'pointer-events-auto translate-y-0 scale-100 opacity-100'
                : 'pointer-events-none translate-y-6 scale-50 opacity-0'
            }`}
            style={{ transitionDelay: open ? `${(options.length - 1 - idx) * 60}ms` : '0ms' }}
          >
            <span className="whitespace-nowrap rounded-md bg-lp-ink px-2.5 py-1 text-[11px] font-semibold text-lp-inverse shadow-md">
              {opt.label}
            </span>
            <button
              type="button"
              tabIndex={open ? 0 : -1}
              aria-label={opt.label}
              aria-pressed={active}
              onClick={() => {
                onChange(opt.id);
                setOpen(false);
              }}
              className={`flex h-11 w-11 items-center justify-center rounded-full border shadow-lg transition hover:scale-105 ${
                active
                  ? 'border-transparent bg-lp-ink text-lp-inverse'
                  : 'border-lp-line bg-lp-surface text-lp-ink hover:bg-lp-hover'
              }`}
            >
              <Icon className="h-[18px] w-[18px]" />
            </button>
          </div>
        );
      })}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={t.theme.toggle}
        aria-expanded={open}
        title={t.theme.toggle}
        className="flex h-14 w-14 items-center justify-center rounded-full border border-lp-line bg-lp-surface text-lp-ink shadow-xl transition duration-300 hover:scale-105"
      >
        <span className={`transition-transform duration-300 ${open ? 'rotate-90' : 'rotate-0'}`}>
          {open ? (
            <X className="h-5 w-5" />
          ) : theme === 'dark' ? (
            <Moon className="h-5 w-5" />
          ) : (
            <Sun className="h-5 w-5" />
          )}
        </span>
      </button>
    </div>
  );
}
