'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import PactVaultMoriAuthShell, {
  MORI_SVG_PATHS,
  MoriAuthDoneStatus,
  MoriAuthField,
  MoriAuthHeading,
  MoriAuthPrimaryButton,
  MoriStrokeIcon,
} from '@/components/auth/PactVaultMoriAuthShell';
import { apiFetch } from '@/lib/http';
import { clearAuthSession } from '@/lib/session';

function parseTokenAndEmailFromAnyString(raw: string): {
  token: string;
  email: string;
} {
  let text = String(raw || '').trim();
  if (!text) return { token: '', email: '' };

  for (let i = 0; i < 3; i += 1) {
    const shortMatch = text.match(/\/r\/([A-Za-z0-9]{14,24})(?:[?&#/\s]|$)/);
    const tokenMatch = text.match(
      /(?:[?&]token=|^)([A-Za-z0-9]{14,64})(?:[&#\s]|$)/,
    );
    const emailMatch = text.match(/[?&]email=([^&#\s]+)/i);
    const picked =
      shortMatch?.[1] ||
      (tokenMatch?.[1] &&
      (tokenMatch[1].length === 16 || tokenMatch[1].length === 64)
        ? tokenMatch[1]
        : '');

    if (picked) {
      let parsedEmail = '';
      if (emailMatch?.[1]) {
        try {
          parsedEmail = decodeURIComponent(emailMatch[1]);
        } catch {
          parsedEmail = emailMatch[1];
        }
      }
      return { token: picked, email: parsedEmail };
    }
    try {
      const decoded = decodeURIComponent(text);
      if (decoded === text) break;
      text = decoded;
    } catch {
      break;
    }
  }
  return { token: '', email: '' };
}

function isValidTokenShape(tok: string): boolean {
  return /^[A-Za-z0-9]{14,24}$/.test(tok) || /^[a-f0-9]{64}$/i.test(tok);
}

function formatMmSs(sec: number): string {
  const s = Math.max(0, sec);
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

function ResetPasswordInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const autoCopyRequested = searchParams.get('copy') === '1';

  const initialParsed = useMemo(() => {
    const directToken = (searchParams.get('token') || '').trim();
    const directEmail = (searchParams.get('email') || '').trim();
    const wrappedQ = (searchParams.get('q') || '').trim();
    if (isValidTokenShape(directToken)) {
      return { token: directToken, email: directEmail };
    }
    const fromParam = parseTokenAndEmailFromAnyString(directToken || wrappedQ);
    return {
      token: fromParam.token,
      email: directEmail || fromParam.email,
    };
  }, [searchParams]);

  const [activeToken, setActiveToken] = useState(initialParsed.token);
  const [email, setEmail] = useState(initialParsed.email);
  const [codeOrLinkInput, setCodeOrLinkInput] = useState('');
  const [validatingLink, setValidatingLink] = useState(
    Boolean(initialParsed.token),
  );
  const [linkStatusError, setLinkStatusError] = useState<string | null>(null);
  const [expiresAtIso, setExpiresAtIso] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(0);
  const [copiedLink, setCopiedLink] = useState(false);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [completedMsg, setCompletedMsg] = useState('');

  useEffect(() => {
    if (initialParsed.token) setActiveToken(initialParsed.token);
    if (initialParsed.email) setEmail(initialParsed.email);
  }, [initialParsed.email, initialParsed.token]);

  const shortShareUrl = useMemo(() => {
    if (!activeToken || typeof window === 'undefined') return '';
    return `${window.location.origin}/r/${activeToken}`;
  }, [activeToken]);

  const handleCopyShortLink = () => {
    if (!shortShareUrl) return;
    navigator.clipboard?.writeText(shortShareUrl).catch(() => null);
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 2000);
  };

  useEffect(() => {
    if (autoCopyRequested && shortShareUrl) {
      handleCopyShortLink();
    }
  }, [autoCopyRequested, shortShareUrl]);

  useEffect(() => {
    if (!isValidTokenShape(activeToken)) {
      setValidatingLink(false);
      setLinkStatusError(null);
      return;
    }

    let cancelled = false;
    setValidatingLink(true);
    setLinkStatusError(null);

    apiFetch<any>('/api/auth/reset-password/validate', {
      method: 'POST',
      body: JSON.stringify({ token: activeToken }),
    })
      .then((res) => {
        if (cancelled) return;
        if (res?.email) setEmail(res.email);
        if (res?.expiresAt) setExpiresAtIso(res.expiresAt);
        setSecondsLeft(Number(res?.remainingSeconds || 0));
      })
      .catch((err: any) => {
        if (cancelled) return;
        setLinkStatusError(
          err?.message || 'Đường dẫn khôi phục không còn hiệu lực.',
        );
      })
      .finally(() => {
        if (!cancelled) setValidatingLink(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeToken]);

  useEffect(() => {
    if (!expiresAtIso || linkStatusError) return;
    const tick = () => {
      const rem = Math.max(
        0,
        Math.ceil((new Date(expiresAtIso).getTime() - Date.now()) / 1000),
      );
      setSecondsLeft(rem);
      if (rem <= 0) {
        setLinkStatusError(
          'Đường dẫn khôi phục đã hết hạn 15 phút. Mật khẩu cũ của bạn vẫn được giữ nguyên.',
        );
      }
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [expiresAtIso, linkStatusError]);

  const handleCodeOrLinkChange = (val: string) => {
    if (val.length >= 14) {
      const extracted = parseTokenAndEmailFromAnyString(val);
      if (extracted.token) {
        setCodeOrLinkInput('');
        setError('');
        if (extracted.email) setEmail(extracted.email);
        setActiveToken(extracted.token);
        return;
      }
    }
    setCodeOrLinkInput(val.replace(/[^\d\s]/g, '').slice(0, 9));
  };

  const hasValidLinkMode =
    isValidTokenShape(activeToken) && !validatingLink && !linkStatusError;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (newPassword.length < 8) {
      setError('Mật khẩu mới cần tối thiểu 8 ký tự.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Xác nhận mật khẩu mới không trùng khớp.');
      return;
    }

    setLoading(true);
    try {
      const res = await apiFetch('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({
          email: email.trim() || undefined,
          token: hasValidLinkMode ? activeToken : undefined,
          code: hasValidLinkMode
            ? undefined
            : codeOrLinkInput.replace(/\s+/g, ''),
          newPassword,
        }),
      });
      clearAuthSession();
      setCompletedMsg(
        res.message || 'Đặt lại mật khẩu thành công. Vui lòng đăng nhập lại.',
      );
    } catch (err: any) {
      setError(err.message || 'Không thể đặt lại mật khẩu.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <PactVaultMoriAuthShell variant="forgot" enforceGuestOnly={false}>
      {completedMsg ? (
        <MoriAuthDoneStatus
          icon="ok"
          title="Đặt lại thành công"
          description={completedMsg}
        >
          <MoriAuthPrimaryButton
            type="button"
            onClick={() => router.push('/login')}
          >
            Đăng nhập ngay
          </MoriAuthPrimaryButton>
        </MoriAuthDoneStatus>
      ) : (
        <>
          <MoriAuthHeading>Đặt lại mật khẩu</MoriAuthHeading>
          <p className="pv-mori-subtitle mb-6 mt-3 text-[15px] leading-[1.58] text-[#526783]">
            {hasValidLinkMode
              ? `Liên kết khôi phục đã xác thực cho ${email}.`
              : 'Nhập mã xác thực 8 chữ số hoặc dán liên kết rút gọn /r/... từ email.'}
          </p>

          {error && (
            <div
              role="alert"
              className="mb-4 rounded-[12px] bg-[#fef2f2] px-4 py-3 text-[13.5px] font-medium text-[#b91c1c]"
            >
              {error}
            </div>
          )}

          {validatingLink ? (
            <div className="my-8 flex items-center gap-2.5 text-[14px] text-[#526783]">
              <Loader2 className="h-5 w-5 animate-spin text-[#1464df]" />
              <span>Đang kiểm tra liên kết khôi phục...</span>
            </div>
          ) : linkStatusError && activeToken ? (
            <div className="space-y-4">
              <div className="rounded-[12px] bg-[#fff7ed] p-4 text-[13.5px] leading-relaxed text-[#9a3412]">
                <div className="flex items-center gap-2 font-semibold">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>Liên kết không còn hiệu lực</span>
                </div>
                <p className="mt-1.5">{linkStatusError}</p>
              </div>

              <div className="flex flex-wrap gap-2.5">
                <Link
                  href="/forgot-password"
                  className="inline-flex h-[48px] flex-1 items-center justify-center whitespace-nowrap rounded-[12px] bg-[#1464df] px-4 text-[14.5px] font-bold text-white hover:bg-[#104cb9]"
                >
                  Gửi liên kết mới
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setActiveToken('');
                    setLinkStatusError(null);
                  }}
                  className="inline-flex h-[48px] items-center justify-center whitespace-nowrap rounded-[12px] border border-[#cedbeb] bg-white px-4 text-[14px] font-semibold text-[#10284b] hover:bg-[#f2f8ff]"
                >
                  Nhập mã 8 số
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit}>
              {hasValidLinkMode ? (
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-[12px] bg-[#eaf4ff] px-3.5 py-2.5 text-[13px] text-[#105acb]">
                  <span className="inline-flex items-center gap-1.5 font-semibold">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>Liên kết hợp lệ ({email})</span>
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 font-mono font-bold">
                      <Clock className="h-3.5 w-3.5" />
                      <span>{formatMmSs(secondsLeft)}</span>
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyShortLink}
                      className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg bg-white px-2.5 py-1 text-[11.5px] font-semibold text-[#10284b] shadow-2xs hover:bg-[#f2f8ff]"
                    >
                      {copiedLink ? (
                        <>
                          <Check className="h-3 w-3 text-[#15803D]" />
                          <span>Đã chép</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          <span>Copy Link</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <MoriAuthField
                    id="pv-reset-email"
                    label="Email"
                    type="email"
                    autoComplete="email"
                    compact
                    value={email}
                    onChange={setEmail}
                    placeholder="ban@example.com"
                  />

                  <MoriAuthField
                    id="pv-reset-code"
                    label="Mã 8 chữ số (hoặc dán Link /r/...)"
                    type="text"
                    iconType="code"
                    compact
                    value={codeOrLinkInput}
                    onChange={handleCodeOrLinkChange}
                    placeholder="1234 5678 hoặc dán link /r/..."
                  />
                </>
              )}

              <MoriAuthField
                id="pv-reset-newpass"
                label="Mật khẩu mới"
                type="password"
                autoComplete="new-password"
                minLength={8}
                compact
                value={newPassword}
                onChange={setNewPassword}
                placeholder="Tối thiểu 8 ký tự"
              />

              <MoriAuthField
                id="pv-reset-confirm"
                label="Xác nhận mật khẩu"
                type="password"
                autoComplete="new-password"
                minLength={8}
                compact
                value={confirmPassword}
                onChange={setConfirmPassword}
                placeholder="Nhập lại mật khẩu mới"
              />

              <p className="mb-4 flex items-center gap-1.5 text-[12.5px] text-[#526783]">
                <ShieldCheck className="h-4 w-4 shrink-0 text-[#1464df]" />
                <span>
                  Mật khẩu cũ vẫn giữ nguyên 100% nếu bạn không nhấn Lưu mật khẩu mới.
                </span>
              </p>

              <MoriAuthPrimaryButton loading={loading}>
                Lưu mật khẩu mới
              </MoriAuthPrimaryButton>
            </form>
          )}

          <p className="mt-6 text-center text-[14.5px] text-[#526783]">
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 font-semibold text-[#105acb] hover:underline"
            >
              <MoriStrokeIcon d={MORI_SVG_PATHS.back} className="h-4 w-4" />
              <span>Quay lại đăng nhập</span>
            </Link>
          </p>
        </>
      )}
    </PactVaultMoriAuthShell>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-white" />}>
      <ResetPasswordInner />
    </Suspense>
  );
}
