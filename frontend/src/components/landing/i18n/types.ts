import type { HeroStageKey, SplitShowcaseKey } from '../HoneyBookLandingData';

export type LandingLocale = 'vi' | 'en' | 'zh' | 'ja';

export interface LandingStep {
  step: string;
  title: string;
  desc: string;
}

export interface LandingSplitItem {
  id: SplitShowcaseKey;
  pill: string;
  eyebrow: string;
  headline: string;
  description: string;
  bullets: string[];
}

export interface LandingPricingTier {
  name: string;
  badge: string;
  price: string;
  period: string;
  desc: string;
  featured: boolean;
  cta: string;
  perks: string[];
}

export interface LandingDict {
  meta: { htmlLang: string; short: string; nativeName: string };
  strip: { before: string; strong: string; after: string; cta: string };
  nav: {
    features: string;
    demo: string;
    useCases: string;
    pricing: string;
    enterRoom: string;
    login: string;
    signup: string;
    workspace: string;
    language: string;
  };
  theme: { toggle: string; light: string; dark: string };
  hero: {
    eyebrow: string;
    title: string;
    subtitleBefore: string;
    subtitleAfter: string;
    cta: string;
    roomPlaceholder: string;
    roomButton: string;
    note: string;
    demoHint: string;
    windowLabel: string;
    windowHint: string;
    imageAlt: string;
  };
  stageTabs: Record<HeroStageKey, string>;
  chips: { title: string; sub: string }[];
  demoVideo: {
    watchCta: string;
    liveBadge: string;
    voiceLabel: string;
    viVoice: string;
    enVoice: string;
    listenWithSound: string;
    mute: string;
    unmute: string;
    fullscreen: string;
    chapters: string[];
  };
  showcase: {
    eyebrow: string;
    title: string;
    freelancer: string;
    client: string;
    deviceNote: string;
    pause: string;
    play: string;
  };
  split: LandingSplitItem[];
  liveDemo: {
    eyebrow: string;
    title: string;
    clientTab: string;
    freelancerTab: string;
    clientSteps: LandingStep[];
    freelancerSteps: LandingStep[];
    ctaText: string;
    ctaRoom: string;
    ctaSignup: string;
  };
  useCases: {
    eyebrow: string;
    title: string;
    roles: { role: string; pain: string; stat: string }[];
  };
  pricing: { eyebrow: string; title: string; desc: string; tiers: LandingPricingTier[] };
  closing: { badge: string; title: string; primary: string; secondary: string };
  footer: { tagline: string; enterRoom: string; login: string; register: string };
}
