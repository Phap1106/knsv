'use client';

import { useCallback, useEffect, useState } from 'react';

export type SystemThemeMode = 'light' | 'dark';

const THEME_KEY = 'pv_theme';
const LEGACY_LANDING_KEY = 'pv_landing_theme';
const THEME_EVENT = 'pv-theme-change';

export function resolveInitialTheme(): SystemThemeMode {
  if (typeof window === 'undefined') return 'light';
  const saved =
    window.localStorage.getItem(THEME_KEY) ||
    window.localStorage.getItem(LEGACY_LANDING_KEY);
  if (saved === 'light' || saved === 'dark') return saved;
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light';
}

export function applySystemTheme(mode: SystemThemeMode, persist = true) {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.toggle('dark', mode === 'dark');
  if (persist && typeof window !== 'undefined') {
    window.localStorage.setItem(THEME_KEY, mode);
    window.localStorage.setItem(LEGACY_LANDING_KEY, mode);
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(THEME_EVENT, { detail: mode }));
  }
}

/** Hook đồng bộ Dark/Light Mode theo hệ điều hành và nút chuyển đổi trên toàn PactVault. */
export function useSystemTheme() {
  const [theme, setThemeState] = useState<SystemThemeMode>('light');

  useEffect(() => {
    const initial = resolveInitialTheme();
    setThemeState(initial);
    document.documentElement.classList.toggle('dark', initial === 'dark');

    const onCustom = (e: Event) => {
      const next = (e as CustomEvent<SystemThemeMode>).detail;
      if (next === 'light' || next === 'dark') setThemeState(next);
    };

    const media = window.matchMedia?.('(prefers-color-scheme: dark)');
    const onMedia = (e: MediaQueryListEvent) => {
      const hasOverride = window.localStorage.getItem(THEME_KEY);
      if (!hasOverride) {
        const next: SystemThemeMode = e.matches ? 'dark' : 'light';
        setThemeState(next);
        document.documentElement.classList.toggle('dark', e.matches);
      }
    };

    window.addEventListener(THEME_EVENT, onCustom);
    media?.addEventListener?.('change', onMedia);
    return () => {
      window.removeEventListener(THEME_EVENT, onCustom);
      media?.removeEventListener?.('change', onMedia);
    };
  }, []);

  const setTheme = useCallback((next: SystemThemeMode) => {
    setThemeState(next);
    applySystemTheme(next, true);
  }, []);

  const toggleTheme = useCallback(() => {
    const currentlyDark =
      typeof document !== 'undefined'
        ? document.documentElement.classList.contains('dark')
        : theme === 'dark';
    const next: SystemThemeMode = currentlyDark ? 'light' : 'dark';
    setThemeState(next);
    applySystemTheme(next, true);
  }, [theme]);

  return { theme, isDark: theme === 'dark', setTheme, toggleTheme };
}
