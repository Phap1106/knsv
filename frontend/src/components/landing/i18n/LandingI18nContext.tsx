'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import en from './en';
import ja from './ja';
import type { LandingDict, LandingLocale } from './types';
import vi from './vi';
import zh from './zh';

const STORAGE_KEY = 'pv_landing_locale';

export const LANDING_DICTIONARIES: Record<LandingLocale, LandingDict> = {
  vi,
  en,
  zh,
  ja,
};

export const LANDING_LOCALES = Object.keys(LANDING_DICTIONARIES) as LandingLocale[];

interface LandingI18nValue {
  locale: LandingLocale;
  t: LandingDict;
  setLocale: (locale: LandingLocale) => void;
}

const LandingI18nContext = createContext<LandingI18nValue>({
  locale: 'vi',
  t: vi,
  setLocale: () => {},
});

function isLandingLocale(value: unknown): value is LandingLocale {
  return typeof value === 'string' && value in LANDING_DICTIONARIES;
}

export function LandingI18nProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<LandingLocale>('vi');

  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (isLandingLocale(saved)) setLocaleState(saved);
  }, []);

  const setLocale = useCallback((next: LandingLocale) => {
    setLocaleState(next);
    window.localStorage.setItem(STORAGE_KEY, next);
  }, []);

  useEffect(() => {
    document.documentElement.lang = LANDING_DICTIONARIES[locale].meta.htmlLang;
  }, [locale]);

  const value = useMemo(
    () => ({ locale, t: LANDING_DICTIONARIES[locale], setLocale }),
    [locale, setLocale],
  );

  return (
    <LandingI18nContext.Provider value={value}>{children}</LandingI18nContext.Provider>
  );
}

export function useLandingI18n() {
  return useContext(LandingI18nContext);
}
