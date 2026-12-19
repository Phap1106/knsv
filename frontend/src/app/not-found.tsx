'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  MORI_SVG_PATHS,
  MoriStrokeIcon,
} from '@/components/auth/PactVaultMoriAuthShell';
import { fetchVerifiedBackendSession } from '@/lib/session';

export default function NotFoundPage() {
  const pathname = usePathname();
  const router = useRouter();
  const [workspaceHref, setWorkspaceHref] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchVerifiedBackendSession().then((user) => {
      if (!active) return;
      if (user) {
        setWorkspaceHref(user.role === 'ADMIN' ? '/admin' : '/dashboard');
      } else {
        setWorkspaceHref(null);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="relative flex min-h-[100svh] flex-col justify-between overflow-hidden bg-white text-[#10284b]">
      {/* Thanh đầu trang tối giản — không viền lồng nhau */}
      <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between px-5 pt-5 sm:px-8 sm:pt-7">
        <Link
          href="/"
          className="inline-flex items-center gap-2.5 text-[23px] font-extrabold tracking-[-0.9px] text-[#10284b] transition hover:opacity-90 sm:text-[26px]"
          aria-label="Trang chủ PactVault"
        >
          <svg
            width="38"
            height="38"
            viewBox="0 0 36 36"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
            className="h-9 w-9 shrink-0"
          >
            <rect width="36" height="36" rx="10" fill="#10284B" />
            <path
              d="M10.5 8.5H20.2C23.6794 8.5 26.5 11.3206 26.5 14.8C26.5 18.2794 23.6794 21.1 20.2 21.1H14.5V27.5H10.5V8.5Z"
              fill="#FFFFFF"
            />
            <path
              d="M14.5 12.3V17.3H19.9C21.2807 17.3 22.4 16.1807 22.4 14.8C22.4 13.4193 21.2807 12.3 19.9 12.3H14.5Z"
              fill="#10284B"
            />
            <circle cx="23.4" cy="24.8" r="3.6" fill="#16A34A" />
            <path
              d="M21.9 24.85L22.9 25.85L24.95 23.8"
              stroke="#FFFFFF"
              strokeWidth="1.45"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span>PactVault</span>
        </Link>

        <Link
          href="/room"
          className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-[10px] bg-[#f2f8ff] px-3.5 text-[13px] font-semibold text-[#105acb] transition hover:bg-[#e3f0ff]"
        >
          <span>Vào phòng mã 6 số</span>
          <MoriStrokeIcon d={MORI_SVG_PATHS.next} className="h-3.5 w-3.5" />
        </Link>
      </header>

      {/* Nội dung trung tâm 404 kèm icon 3 nhân vật dùng chung từ trang Đăng ký */}
      <main className="relative z-10 mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center px-5 py-8 text-center">
        <div className="relative mb-3 flex items-center justify-center gap-2 sm:gap-4">
          <span
            aria-hidden="true"
            className="select-none text-[84px] font-black leading-none tracking-[-5px] text-[#dceeff] sm:text-[118px]"
          >
            404
          </span>
          <img
            src="/team.svg"
            alt="Minh họa đội ngũ PactVault"
            className="h-auto w-[132px] select-none sm:w-[162px]"
          />
        </div>

        <h1 className="relative z-0 m-0 w-fit text-[clamp(28px,3.2vw,38px)] font-extrabold tracking-[-1.2px] text-[#10284b]">
          <span>Không tìm thấy trang này</span>
          <span
            aria-hidden="true"
            className="absolute bottom-1 left-1 -z-10 h-2.5 w-[52%] -rotate-1 rounded-[90%_20%] bg-[#9fd8ff]"
          />
        </h1>

        <p className="mt-3.5 max-w-md text-[15px] leading-[1.6] text-[#526783]">
          Đường dẫn{' '}
          {pathname ? (
            <code className="rounded bg-[#f2f8ff] px-1.5 py-0.5 font-mono text-[13px] font-semibold text-[#105acb]">
              {pathname.length > 38 ? `${pathname.slice(0, 38)}...` : pathname}
            </code>
          ) : (
            'bạn vừa mở'
          )}{' '}
          không tồn tại, đã được đổi địa chỉ hoặc liên kết chia sẻ không còn hiệu lực.
        </p>

        <div className="mt-7 flex w-full max-w-md flex-col items-center justify-center gap-3 sm:flex-row">
          {workspaceHref ? (
            <>
              <Link
                href={workspaceHref}
                className="flex h-[50px] w-full items-center justify-center gap-2.5 whitespace-nowrap rounded-[12px] bg-[#1464df] px-6 text-[15px] font-bold text-white shadow-[0_8px_18px_#1264dc30] transition hover:bg-[#104cb9] sm:w-auto sm:flex-1"
              >
                <span>Về Không gian làm việc</span>
                <MoriStrokeIcon d={MORI_SVG_PATHS.next} className="h-4 w-4" />
              </Link>
              <Link
                href="/"
                className="flex h-[50px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-[12px] border border-[#cedbeb] bg-white px-5 text-[14.5px] font-semibold text-[#10284b] transition hover:border-[#2375ef] hover:bg-[#f2f8ff] hover:text-[#1464df] sm:w-auto"
              >
                <span>Trang chủ</span>
              </Link>
            </>
          ) : (
            <>
              <Link
                href="/"
                className="flex h-[50px] w-full items-center justify-center gap-2.5 whitespace-nowrap rounded-[12px] bg-[#1464df] px-6 text-[15px] font-bold text-white shadow-[0_8px_18px_#1264dc30] transition hover:bg-[#104cb9] sm:w-auto sm:flex-1"
              >
                <span>Về Trang chủ PactVault</span>
                <MoriStrokeIcon d={MORI_SVG_PATHS.next} className="h-4 w-4" />
              </Link>
              <Link
                href="/login"
                className="flex h-[50px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-[12px] border border-[#cedbeb] bg-white px-5 text-[14.5px] font-semibold text-[#10284b] transition hover:border-[#2375ef] hover:bg-[#f2f8ff] hover:text-[#1464df] sm:w-auto"
              >
                <span>Đăng nhập</span>
              </Link>
            </>
          )}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[13.5px] text-[#526783]">
          <button
            type="button"
            onClick={() => router.back()}
            className="inline-flex items-center gap-1.5 font-semibold text-[#105acb] hover:underline"
          >
            <MoriStrokeIcon d={MORI_SVG_PATHS.back} className="h-3.5 w-3.5" />
            <span>Quay lại trang trước</span>
          </button>
          <span aria-hidden="true" className="text-[#cedbeb]">
            •
          </span>
          <Link
            href="/room"
            className="font-semibold text-[#105acb] hover:underline"
          >
            Khách hàng nhập mã phòng 6 số
          </Link>
        </div>
      </main>

      {/* Đường chân trời sóng núi xanh đồng bộ bộ nhận diện Auth */}
      <div className="pointer-events-none relative h-[84px] w-full sm:h-[112px]" aria-hidden="true">
        <svg
          viewBox="0 0 1440 160"
          preserveAspectRatio="none"
          className="h-full w-full"
        >
          <path
            fill="#e6f4ff"
            d="M0 78Q240 18 520 74T1060 66T1440 38V160H0Z"
          />
          <path
            fill="#b8dfff"
            d="M0 104C260 52 510 138 840 96S1230 58 1440 88V160H0Z"
          />
          <path
            fill="#75b9fa"
            d="M0 128Q380 86 760 126T1440 108V160H0Z"
          />
        </svg>
      </div>
    </div>
  );
}
