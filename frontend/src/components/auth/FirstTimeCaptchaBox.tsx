'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { apiFetch } from '@/lib/http';
import { HumanGuardSubmission } from '@/lib/human-guard.util';

interface FirstTimeCaptchaBoxProps {
  refreshSignal?: number;
  compact?: boolean;
  onChange: (payload: HumanGuardSubmission, isReady: boolean) => void;
}

export default function FirstTimeCaptchaBox({
  refreshSignal = 0,
  compact = false,
  onChange,
}: FirstTimeCaptchaBoxProps) {
  const [loading, setLoading] = useState(true);
  const [challengeId, setChallengeId] = useState<string | null>(null);
  const [svgDataUrl, setSvgDataUrl] = useState<string | null>(null);
  const [answer, setAnswer] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [loadFailed, setLoadFailed] = useState(false);

  const loadChallenge = useCallback(async () => {
    setLoading(true);
    setLoadFailed(false);
    try {
      const res = await apiFetch<{
        required: boolean;
        challengeId: string | null;
        svgDataUrl: string | null;
      }>('/api/auth/human-challenge');
      setChallengeId(res.challengeId);
      setSvgDataUrl(res.svgDataUrl);
      setAnswer('');
    } catch {
      setLoadFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadChallenge();
  }, [loadChallenge, refreshSignal]);

  useEffect(() => {
    onChange(
      {
        challengeId: challengeId || undefined,
        captchaAnswer: answer.trim(),
        honeypot,
      },
      !loading && Boolean(challengeId) && answer.trim().length > 0,
    );
  }, [answer, challengeId, honeypot, loading, onChange]);

  return (
    <div className={compact ? 'mb-3' : 'mb-5'}>
      <input
        type="text"
        name="company_website_ref"
        tabIndex={-1}
        autoComplete="off"
        value={honeypot}
        onChange={(e) => setHoneypot(e.target.value)}
        aria-hidden="true"
        className="pointer-events-none absolute -left-[9999px] h-0 w-0 opacity-0"
      />

      <div className="flex items-center justify-between text-[13.5px]">
        <label
          htmlFor="pv-human-captcha-input"
          className="font-semibold text-[#10284b]"
        >
          Mã xác thực chống spam
        </label>
        <button
          type="button"
          onClick={() => void loadChallenge()}
          className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#105acb] hover:underline"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Đổi phép tính</span>
        </button>
      </div>

      <div className="mt-1 flex items-center gap-2.5">
        {svgDataUrl ? (
          <img
            src={svgDataUrl}
            alt="Phép tính xác thực chống spam"
            className={`${compact ? 'h-[45px]' : 'h-[48px]'} w-[132px] shrink-0 select-none rounded-[12px] border border-[#cedbeb] bg-[#f2f8ff]`}
          />
        ) : (
          <div className={`flex ${compact ? 'h-[45px]' : 'h-[48px]'} w-[132px] shrink-0 items-center justify-center rounded-[12px] border border-[#cedbeb] bg-[#f2f8ff] text-[12px] font-medium text-[#526783]`}>
            {loadFailed ? 'Lỗi tải mã' : 'Đang tạo mã...'}
          </div>
        )}

        <div className={`flex ${compact ? 'h-[45px]' : 'h-[48px]'} min-w-0 flex-1 items-center rounded-[12px] border border-[#cedbeb] bg-white px-3.5 transition focus-within:border-[#2375ef] focus-within:shadow-[0_0_0_3px_#eaf4ff]`}>
          <input
            id="pv-human-captcha-input"
            type="text"
            inputMode="numeric"
            required
            autoComplete="off"
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            placeholder="Nhập kết quả"
            className="h-full w-full border-none bg-transparent font-mono text-[15px] text-[#10284b] outline-none placeholder:font-sans placeholder:text-[14px] placeholder:text-[#72849e]"
          />
        </div>
      </div>
    </div>
  );
}
