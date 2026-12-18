'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Maximize2,
  Pause,
  Play,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useLandingI18n } from './i18n/LandingI18nContext';

export type DemoVoiceLang = 'vi' | 'en';

const CHAPTER_STARTS_BY_LANG: Record<DemoVoiceLang, number[]> = {
  vi: [0, 9.79, 20.46, 30.62, 41.07],
  en: [0, 11.7, 25.26, 36.67, 46.85],
};

const DEFAULT_DURATION_BY_LANG: Record<DemoVoiceLang, number> = {
  vi: 54.23,
  en: 62.02,
};

const VIDEO_SOURCES: Record<DemoVoiceLang, string> = {
  vi: '/demos/pactvault-demo-vi.mp4',
  en: '/demos/pactvault-demo-en.mp4',
};

function formatClock(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

/**
 * Apple Silicon / iOS keynote-style real screen-recorded product film player
 * with instant Vietnamese / English voiceover selector and chapter scrubbing.
 */
export default function AppleSiliconDemoPlayer() {
  const { locale, t } = useLandingI18n();
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const pendingSeekRef = useRef<{ time: number; unmute: boolean } | null>(null);
  const userManuallyPausedRef = useRef(false);

  const [voiceLang, setVoiceLang] = useState<DemoVoiceLang>('vi');
  const [userPickedVoice, setUserPickedVoice] = useState(false);
  const [playing, setPlaying] = useState(true);
  const [muted, setMuted] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(DEFAULT_DURATION_BY_LANG.vi);
  const chapterStarts = CHAPTER_STARTS_BY_LANG[voiceLang];

  // Follow page language initially until user explicitly chooses a voiceover language
  useEffect(() => {
    if (!userPickedVoice) {
      setVoiceLang(locale === 'vi' ? 'vi' : 'en');
    }
  }, [locale, userPickedVoice]);

  // Tự động dừng video ngay khi người dùng lướt qua khỏi khung hình hoặc chuyển tab để không gây khó chịu
  useEffect(() => {
    const container = containerRef.current;
    const pauseIfPlaying = () => {
      const vid = videoRef.current;
      if (vid && !vid.paused) {
        vid.pause();
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState !== 'visible') {
        pauseIfPlaying();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    if (!container || typeof IntersectionObserver === 'undefined') {
      return () =>
        document.removeEventListener('visibilitychange', onVisibilityChange);
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        const vid = videoRef.current;
        if (!vid) return;
        if (!entry.isIntersecting) {
          if (!vid.paused) {
            vid.pause();
          }
        } else if (vid.muted && !userManuallyPausedRef.current) {
          // Chỉ tự phát tiếp ở chế độ tắt tiếng khi người dùng cuộn quay lại (không tự phát tiếng gây giật mình)
          vid.play().catch(() => {});
        }
      },
      { threshold: 0.25 },
    );

    observer.observe(container);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  const activeChapter = chapterStarts.reduce(
    (acc, start, idx) => (currentTime >= start - 0.15 ? idx : acc),
    0,
  );

  const handleSelectVoice = useCallback(
    (nextLang: DemoVoiceLang) => {
      const vid = videoRef.current;
      const resumeAt = vid ? vid.currentTime : 0;
      setUserPickedVoice(true);
      if (nextLang === voiceLang) {
        if (vid) {
          vid.muted = false;
          setMuted(false);
          vid.play().catch(() => {});
        }
        return;
      }
      pendingSeekRef.current = { time: resumeAt, unmute: true };
      setVoiceLang(nextLang);
    },
    [voiceLang],
  );

  const handleLoadedMetadata = () => {
    const vid = videoRef.current;
    if (!vid) return;
    if (Number.isFinite(vid.duration) && vid.duration > 0) {
      setDuration(vid.duration);
    }
    if (pendingSeekRef.current) {
      const { time, unmute } = pendingSeekRef.current;
      pendingSeekRef.current = null;
      vid.currentTime = Math.min(
        time,
        Math.max(0, (vid.duration || DEFAULT_DURATION_BY_LANG[voiceLang]) - 0.5),
      );
      if (unmute) {
        vid.muted = false;
        setMuted(false);
      }
      vid.play().catch(() => {});
    }
  };

  const handleListenWithVoice = () => {
    const vid = videoRef.current;
    if (!vid) return;
    userManuallyPausedRef.current = false;
    if (vid.currentTime > (vid.duration || DEFAULT_DURATION_BY_LANG[voiceLang]) - 4) {
      vid.currentTime = 0;
    }
    vid.muted = false;
    setMuted(false);
    vid.play().catch(() => {});
  };

  const togglePlay = () => {
    const vid = videoRef.current;
    if (!vid) return;
    if (vid.paused) {
      userManuallyPausedRef.current = false;
      vid.play().catch(() => {});
    } else {
      userManuallyPausedRef.current = true;
      vid.pause();
    }
  };

  const toggleMute = () => {
    const vid = videoRef.current;
    if (!vid) return;
    const next = !vid.muted;
    vid.muted = next;
    setMuted(next);
    if (!next && vid.paused) {
      vid.play().catch(() => {});
    }
  };

  const jumpToChapter = (idx: number) => {
    const vid = videoRef.current;
    if (!vid) return;
    userManuallyPausedRef.current = false;
    vid.currentTime = chapterStarts[idx] || 0;
    setCurrentTime(vid.currentTime);
    vid.play().catch(() => {});
  };

  const handleScrub = (e: React.MouseEvent<HTMLDivElement>) => {
    const vid = videoRef.current;
    if (!vid || !duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    vid.currentTime = ratio * duration;
    setCurrentTime(vid.currentTime);
  };

  const handleFullscreen = () => {
    const vid = videoRef.current;
    if (!vid) return;
    if (vid.requestFullscreen) {
      vid.requestFullscreen().catch(() => {});
    }
  };

  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div id="product-film" ref={containerRef} className="mx-auto mt-11 max-w-5xl">
      {/* Apple Silicon Top Bar: Live Recording Status + Bilingual Voiceover Picker */}
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-3 px-1">
        <div className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-lp-muted">
          <span className="h-2 w-2 rounded-full bg-lp-go" />
          <span>{t.demoVideo.liveBadge}</span>
        </div>

        <div
          role="group"
          aria-label={t.demoVideo.voiceLabel}
          className="inline-flex items-center gap-1.5 rounded-full bg-lp-subtle p-1 ring-1 ring-lp-line"
        >
          <span className="hidden pl-2.5 pr-1 text-[11.5px] font-medium text-lp-muted sm:inline">
            {t.demoVideo.voiceLabel}
          </span>
          {(
            [
              { id: 'vi', label: t.demoVideo.viVoice },
              { id: 'en', label: t.demoVideo.enVoice },
            ] as const
          ).map((opt) => {
            const active = voiceLang === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                data-voice-lang={opt.id}
                aria-pressed={active}
                onClick={() => handleSelectVoice(opt.id)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-lp-accent text-white shadow-xs'
                    : 'text-lp-body hover:text-lp-ink'
                }`}
              >
                <Volume2 className="h-3.5 w-3.5" />
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Apple Studio Rounded Cinema Viewport */}
      <div className="group relative overflow-hidden rounded-[26px] bg-[#F5F5F7] shadow-[0_22px_60px_-15px_rgba(0,0,0,0.16)] ring-1 ring-lp-line">
        <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#111318]">
          <video
            ref={videoRef}
            key={voiceLang}
            src={VIDEO_SOURCES[voiceLang]}
            poster="/demos/pactvault-demo-poster.jpg"
            autoPlay
            muted={muted}
            loop
            playsInline
            preload="metadata"
            onLoadedMetadata={handleLoadedMetadata}
            onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onClick={togglePlay}
            className="block h-full w-full cursor-pointer object-cover"
          />

          {/* Apple.com-style Frosted Glass "Play with Voiceover" Pill when Muted */}
          {muted && (
            <button
              type="button"
              onClick={handleListenWithVoice}
              className="absolute right-3 top-3 inline-flex items-center gap-2 rounded-full bg-[#1D1D1F]/85 px-3.5 py-2 text-xs font-semibold text-white shadow-lg ring-1 ring-white/15 backdrop-blur-md transition hover:scale-[1.02] hover:bg-[#1D1D1F] sm:right-4 sm:top-4 sm:px-4"
            >
              <Volume2 className="h-3.5 w-3.5 text-[#30D158]" />
              <span>
                {t.demoVideo.listenWithSound} ({voiceLang === 'vi' ? 'VI' : 'EN'})
              </span>
            </button>
          )}
        </div>

        {/* Frosted iOS / macOS Floating Control Bar */}
        <div className="flex items-center gap-3 border-t border-black/5 bg-white/90 px-4 py-2.5 text-xs text-[#1D1D1F] backdrop-blur-md dark:border-white/10 dark:bg-[#151722]/92 dark:text-[#F5F6FA]">
          <button
            type="button"
            onClick={togglePlay}
            aria-label={playing ? 'Pause' : 'Play'}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-lp-subtle text-lp-ink transition hover:bg-lp-hover"
          >
            {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          </button>

          <div
            onClick={handleScrub}
            role="slider"
            aria-label="Video timeline"
            aria-valuemin={0}
            aria-valuemax={Math.round(duration)}
            aria-valuenow={Math.round(currentTime)}
            tabIndex={0}
            className="relative h-1.5 flex-1 cursor-pointer overflow-hidden rounded-full bg-black/10 dark:bg-white/15"
          >
            <div
              className="h-full rounded-full bg-lp-accent transition-[width] duration-150"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <span className="shrink-0 font-mono text-[11px] text-lp-muted tabular-nums">
            {formatClock(currentTime)} / {formatClock(duration)}
          </span>

          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? t.demoVideo.unmute : t.demoVideo.mute}
            title={muted ? t.demoVideo.unmute : t.demoVideo.mute}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-lp-subtle text-lp-ink transition hover:bg-lp-hover"
          >
            {muted ? (
              <VolumeX className="h-3.5 w-3.5 text-lp-muted" />
            ) : (
              <Volume2 className="h-3.5 w-3.5 text-lp-accent" />
            )}
          </button>

          <button
            type="button"
            onClick={handleFullscreen}
            aria-label={t.demoVideo.fullscreen}
            title={t.demoVideo.fullscreen}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-lp-subtle text-lp-ink transition hover:bg-lp-hover"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* 5 Interactive Apple Keynote Scene Chapters */}
      <div className="mt-3.5 flex flex-wrap items-center justify-center gap-1.5">
        {t.demoVideo.chapters.map((label, idx) => {
          const isCurrent = idx === activeChapter;
          return (
            <button
              key={label}
              type="button"
              onClick={() => jumpToChapter(idx)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                isCurrent
                  ? 'bg-lp-surface text-lp-accent shadow-2xs ring-1 ring-lp-accent/40'
                  : 'bg-lp-subtle text-lp-muted hover:bg-lp-hover hover:text-lp-ink'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
