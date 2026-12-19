'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { fetchVerifiedBackendSession } from '@/lib/session';

export const MORI_SVG_PATHS = {
  email: 'M5 4h14q3 0 3 3v10q0 3-3 3H5q-3 0-3-3V7q0-3 3-3M3 6l9 7 9-7',
  password:
    'M6 10h12q2 0 2 2v8q0 2-2 2H6q-2 0-2-2v-8q0-2 2-2M7 10V7a5 5 0 0 1 10 0v3M12 15v2',
  text: 'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-2a8 6 0 0 1 16 0v2',
  code: 'M15 7a4 4 0 1 0-4 4l-7 7v3h3v-2h2v-2h2l2.3-2.3A4 4 0 0 0 15 7Zm0 0h.01',
  eye: 'M1 12Q12 -4 23 12Q12 28 1 12M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  eyeOff:
    'M1 12Q12 -4 23 12Q12 28 1 12M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0M3 3L21 21',
  next: 'M3 12h17m-7-7 7 7-7 7',
  back: 'M21 12H4m7-7-7 7 7 7',
  ok: 'M3 12l6 6L21 5',
};

export function MoriStrokeIcon({
  d,
  className = 'h-5 w-5 shrink-0',
}: {
  d: string;
  className?: string;
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={d} />
    </svg>
  );
}

export function MoriAuthHeading({ children }: { children: React.ReactNode }) {
  return (
    <h1 className="pv-mori-h1 relative z-0 m-0 w-fit text-[clamp(32px,3vw,42px)] font-extrabold tracking-[-1.4px] text-[#10284b]">
      {children}
    </h1>
  );
}

export function MoriAuthField({
  id,
  label,
  type = 'text',
  iconType,
  value,
  onChange,
  placeholder,
  required = true,
  minLength,
  maxLength,
  inputMode,
  autoComplete = 'off',
  compact = false,
}: {
  id: string;
  label: string;
  type?: 'text' | 'email' | 'password';
  iconType?: 'text' | 'email' | 'password' | 'code';
  value: string;
  onChange: (val: string) => void;
  placeholder: string;
  required?: boolean;
  minLength?: number;
  maxLength?: number;
  inputMode?: React.HTMLAttributes<HTMLInputElement>['inputMode'];
  autoComplete?: string;
  compact?: boolean;
}) {
  const [showPass, setShowPass] = useState(false);
  const isPass = type === 'password';
  const effectiveType = isPass ? (showPass ? 'text' : 'password') : type;
  const resolvedIcon =
    MORI_SVG_PATHS[iconType || (type === 'email' ? 'email' : isPass ? 'password' : 'text')];

  return (
    <div>
      <label
        htmlFor={id}
        className="block text-[14px] font-semibold text-[#10284b]"
      >
        {label}
      </label>
      <div
        className={`flex items-center gap-3 rounded-[12px] border border-[#cedbeb] bg-white pl-4 text-[#7288a5] transition focus-within:border-[#2375ef] focus-within:shadow-[0_0_0_3px_#eaf4ff] ${
          compact
            ? 'mb-2.5 mt-1 h-[45px]'
            : 'mb-[16px] mt-[7px] h-[50px] sm:h-[52px]'
        }`}
      >
        <MoriStrokeIcon d={resolvedIcon} />
        <input
          id={id}
          type={effectiveType}
          required={required}
          minLength={minLength}
          maxLength={maxLength}
          inputMode={inputMode}
          autoComplete={autoComplete}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="h-full min-w-0 flex-1 border-none bg-transparent pr-2 text-[15.5px] text-[#10284b] outline-none placeholder:text-[14.5px] placeholder:text-[#72849e]"
        />
        {isPass && (
          <button
            type="button"
            onClick={() => setShowPass((v) => !v)}
            aria-label={showPass ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
            className="flex h-full items-center justify-center px-3.5 text-[#7288a5] transition hover:text-[#10284b]"
          >
            <MoriStrokeIcon
              d={showPass ? MORI_SVG_PATHS.eyeOff : MORI_SVG_PATHS.eye}
            />
          </button>
        )}
      </div>
    </div>
  );
}

export function MoriAuthPrimaryButton({
  children,
  loading = false,
  disabled = false,
  type = 'submit',
  onClick,
}: {
  children: React.ReactNode;
  loading?: boolean;
  disabled?: boolean;
  type?: 'submit' | 'button';
  onClick?: () => void;
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={loading || disabled}
      className="flex h-[54px] w-full items-center justify-center gap-3 whitespace-nowrap rounded-[12px] bg-[#1464df] px-5 text-[16px] font-bold text-white shadow-[0_8px_18px_#1264dc35] transition hover:bg-[#104cb9] disabled:cursor-not-allowed disabled:opacity-55"
    >
      {loading ? (
        <Loader2 className="h-5 w-5 animate-spin" />
      ) : (
        <>
          <span>{children}</span>
          <MoriStrokeIcon d={MORI_SVG_PATHS.next} />
        </>
      )}
    </button>
  );
}

export function MoriAuthDoneStatus({
  icon = 'email',
  title,
  description,
  children,
}: {
  icon?: 'email' | 'ok';
  title: string;
  description: string;
  children?: React.ReactNode;
}) {
  return (
    <div role="status">
      <div className="mb-6 grid h-16 w-16 place-items-center rounded-full bg-[#eaf4ff] text-[#1264d8]">
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="h-8 w-8"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.6}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d={icon === 'ok' ? MORI_SVG_PATHS.ok : MORI_SVG_PATHS.email} />
        </svg>
      </div>
      <MoriAuthHeading>{title}</MoriAuthHeading>
      <p className="mb-7 mt-3.5 text-[15px] leading-[1.58] text-[#526783]">
        {description}
      </p>
      {children}
    </div>
  );
}

export default function PactVaultMoriAuthShell({
  variant = 'login',
  enforceGuestOnly = true,
  children,
}: {
  variant?: 'login' | 'register' | 'forgot';
  enforceGuestOnly?: boolean;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [redirectingAuthed, setRedirectingAuthed] = useState(false);

  useEffect(() => {
    let active = true;
    fetchVerifiedBackendSession().then((verifiedUser) => {
      if (!active) return;
      if (enforceGuestOnly && verifiedUser) {
        setRedirectingAuthed(true);
        router.replace(
          verifiedUser.role === 'ADMIN' ? '/admin' : '/dashboard',
        );
      }
    });
    return () => {
      active = false;
    };
  }, [enforceGuestOnly, router]);

  return (
    <div className={`pv-mori-root pv-mori-${variant}`}>
      <style>{`
        .pv-mori-root {
          position: relative;
          background: #ffffff;
          color: #10284b;
          min-height: 100svh;
          display: grid;
          grid-template-columns: 49% 51%;
        }
        .pv-mori-aside {
          position: relative;
          background: linear-gradient(165deg, #2673e5, #83caff 43%, #e0f6ff 65%);
          overflow: hidden;
        }
        @media (min-width: 761px) {
          .pv-mori-aside { position: sticky; top: 0; height: 100svh; }
        }
        .pv-mori-scene {
          position: absolute;
          width: 100%;
          height: 83%;
          bottom: 0;
          left: 0;
        }
        .pv-mori-logo {
          position: absolute;
          left: 7%;
          top: 5.5%;
          display: inline-flex;
          align-items: center;
          gap: 10px;
          color: #ffffff;
          font-weight: 800;
          font-size: clamp(25px, 2.2vw, 31px);
          letter-spacing: -1.1px;
          text-decoration: none;
          z-index: 2;
        }
        .pv-mori-dash-btn {
          position: absolute;
          right: 6%;
          top: 5.8%;
          z-index: 3;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          height: 35px;
          padding: 0 12px;
          border-radius: 10px;
          border: 1px solid rgba(255, 255, 255, 0.86);
          background: rgba(255, 255, 255, 0.94);
          color: #10284b;
          font-size: 13px;
          font-weight: 600;
          text-decoration: none;
          white-space: nowrap;
          box-shadow: 0 4px 14px rgba(16, 40, 75, 0.14);
          transition: 0.18s;
        }
        .pv-mori-dash-btn:hover {
          background: #ffffff;
          color: #1464df;
          transform: translateY(-1px);
        }
        .pv-mori-wave { display: none; }
        .pv-mori-main {
          display: grid;
          place-items: center;
          padding: 24px 8%;
          background: #ffffff;
        }
        .pv-mori-register .pv-mori-main {
          padding: 18px 8%;
        }
        .pv-mori-panel {
          position: relative;
          width: min(418px, 100%);
          min-width: 0;
        }
        .pv-mori-section {
          width: 100%;
          min-width: 0;
        }
        .pv-mori-h1::after {
          content: "";
          position: absolute;
          background: #9fd8ff;
          height: 8px;
          left: 1px;
          width: 46%;
          bottom: 3px;
          z-index: -1;
          border-radius: 90% 20%;
          transform: rotate(-2deg);
        }
        .pv-mori-team {
          position: absolute;
          pointer-events: none;
          user-select: none;
          width: clamp(104px, 10.5vw, 132px);
          right: -10px;
          top: -26px;
        }
        .pv-mori-forgot .pv-mori-team {
          width: clamp(96px, 9.5vw, 114px);
          top: -22px;
        }
        .pv-mori-h1,
        .pv-mori-subtitle {
          max-width: calc(100% - 110px);
        }
        @media (min-width: 761px) and (max-width: 1100px) {
          .pv-mori-h1 { font-size: 32px; }
          .pv-mori-team { width: 104px; right: -6px; top: -20px; }
          .pv-mori-dash-btn { padding: 0 10px; font-size: 12px; height: 32px; right: 5%; }
          .pv-mori-logo { left: 6%; font-size: 24px; }
          .pv-mori-logo-mark { width: 34px; height: 34px; }
        }
        @media (max-width: 760px) {
          .pv-mori-root { display: block; }
          .pv-mori-scene g[fill="#164b90"] { transform: translate(72px, -38px); }
          .pv-mori-aside { height: clamp(175px, 27svh, 260px); }
          .pv-mori-register .pv-mori-aside { height: 158px; }
          .pv-mori-scene { height: 116%; bottom: -18%; }
          .pv-mori-logo { top: 15%; left: 6.5%; font-size: 23px; gap: 8px; }
          .pv-mori-logo-mark { width: 33px; height: 33px; }
          .pv-mori-dash-btn { top: 16%; right: 6%; height: 33px; padding: 0 11px; font-size: 12px; }
          .pv-mori-wave {
            display: block;
            position: absolute;
            width: 100%;
            height: 25%;
            bottom: 0;
            left: 0;
          }
          .pv-mori-main,
          .pv-mori-register .pv-mori-main { padding: 16px 6.5% 32px; }
          .pv-mori-panel { width: min(440px, 100%); }
          .pv-mori-team {
            width: 96px;
            right: -2px;
            top: -18px;
            background: #ffffff;
            border-radius: 50%;
          }
          .pv-mori-register .pv-mori-team { width: 88px; top: -16px; }
        }
      `}</style>

      <aside className="pv-mori-aside">
        <svg className="pv-mori-scene" viewBox="0 0 700 800" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id="pvMoriHill" x2="0" y2="1">
              <stop stopColor="#3587ee" />
              <stop offset="1" stopColor="#1a58ac" />
            </linearGradient>
            <path id="pvMoriPine" d="M0 0l-11 39 6-3-14 31 9-4-16 34 12-5-18 37 29-6v18h6v-18l29 6-18-37 12 5-16-34 9 4-14-31 6 3Z" />
            <path id="pvMoriBird" d="M0 0q12 -2 18 9Q25 -5 39 -6Q24 1 19 15Q10 4 0 0" />
          </defs>
          <svg x="0" y="0" width="700" height="600" viewBox="0 0 700 600" preserveAspectRatio="xMidYMid slice">
            <circle cx="405" cy="278" r="120" fill="#f8fdff" />
            <g fill="#164b90">
              <use href="#pvMoriBird" transform="translate(175 185) rotate(-10)" />
              <use href="#pvMoriBird" transform="translate(230 137) scale(.74)" />
              <use href="#pvMoriBird" transform="translate(236 202) scale(.55)" />
            </g>
          </svg>
          <path fill="#a3d9ff" d="M0 316Q70 264 186 344T398 340T700 243V800H0" />
          <path fill="#75b9fa" d="M0 257C120 266 180 437 384 392S570 260 700 302V800H0" />
          <path fill="#539ff4" d="M0 381C135 265 296 491 481 423S607 351 700 343V800H0" />
          <path fill="#3086eb" d="M0 400C170 377 291 543 492 451Q640 383 700 400V800H0" />
          <path fill="#d9f6ff" d="M0 479Q350 465 700 479V800H0" />
          <path fill="url(#pvMoriHill)" d="M0 439Q190 469 359 496C518 527 110 558 275 602S559 664 522 800H0" />
          <path fill="#226bca" d="M700 430Q642 468 425 500C590 527 222 552 389 581S661 602 700 715Z" />
          <g fill="#205aab">
            <use href="#pvMoriPine" transform="translate(617 370) scale(1.2)" />
            <use href="#pvMoriPine" transform="translate(670 315) scale(1.6)" />
            <use href="#pvMoriPine" transform="translate(580 418) scale(.8)" />
            <path d="M700 482Q618 513 433 558Q617 572 700 661Z" />
          </g>
          <g fill="#174780">
            <path d="M0 507C126 555 145 655 314 678Q470 695 480 800H0" />
            <use href="#pvMoriPine" transform="translate(42 314) scale(2.1)" />
            <use href="#pvMoriPine" transform="translate(125 412) scale(1.65)" />
            <use href="#pvMoriPine" transform="translate(179 510) scale(1.1)" />
            <use href="#pvMoriPine" transform="translate(232 570) scale(.9)" />
          </g>
          <path fill="#103564" d="M0 626Q162 674 230 800H0M700 617Q552 688 295 800H700" />
        </svg>

        <Link href="/" className="pv-mori-logo" aria-label="Trang chủ PactVault">
          <svg width="42" height="42" viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" className="pv-mori-logo-mark shrink-0 drop-shadow-sm">
            <rect width="36" height="36" rx="10" fill="#FFFFFF" />
            <path d="M10.5 8.5H20.2C23.6794 8.5 26.5 11.3206 26.5 14.8C26.5 18.2794 23.6794 21.1 20.2 21.1H14.5V27.5H10.5V8.5Z" fill="#10284B" />
            <path d="M14.5 12.3V17.3H19.9C21.2807 17.3 22.4 16.1807 22.4 14.8C22.4 13.4193 21.2807 12.3 19.9 12.3H14.5Z" fill="#FFFFFF" />
            <circle cx="23.4" cy="24.8" r="3.6" fill="#16A34A" />
            <path d="M21.9 24.85L22.9 25.85L24.95 23.8" stroke="#FFFFFF" strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span>PactVault</span>
        </Link>

        <Link href="/" className="pv-mori-dash-btn">
          <MoriStrokeIcon d={MORI_SVG_PATHS.back} className="h-3.5 w-3.5 shrink-0" />
          <span>Quay về Trang chủ</span>
        </Link>

        <svg className="pv-mori-wave" viewBox="0 0 400 60" preserveAspectRatio="none" aria-hidden="true">
          <path fill="#ffffff" d="M0 23Q96 -18 212 23T400 28V68H0" />
        </svg>
      </aside>

      <main className="pv-mori-main">
        <div className="pv-mori-panel">
          <img className="pv-mori-team" src="/team.svg" alt="" aria-hidden="true" />
          <section className="pv-mori-section">
            {redirectingAuthed ? (
              <div className="flex items-center gap-2.5 py-12 text-[14px] font-medium text-[#526783]">
                <Loader2 className="h-5 w-5 animate-spin text-[#1464df]" />
                <span>Đang chuyển vào không gian tài khoản đã đăng nhập...</span>
              </div>
            ) : (
              children
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
