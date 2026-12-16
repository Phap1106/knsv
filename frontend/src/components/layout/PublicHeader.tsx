'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowUpRight, KeyRound } from 'lucide-react';
import BrandLogo from '@/components/brand/BrandLogo';
import { getAuthToken, getCachedUser } from '@/lib/session';
import { UserProfile } from '@/lib/types';

export default function PublicHeader({
  rightExtra,
}: {
  rightExtra?: React.ReactNode;
}) {
  const pathname = usePathname();
  const [user, setUser] = useState<UserProfile | null>(null);

  useEffect(() => {
    if (getAuthToken()) setUser(getCachedUser());
  }, []);

  return (
    <header className="sticky top-0 z-40 border-b border-[#EAECF0] bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="transition opacity-95 hover:opacity-100">
          <BrandLogo size="md" />
        </Link>

        <nav className="flex items-center gap-2 sm:gap-3">
          {rightExtra}

          <Link
            href="/room"
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
              pathname === '/room'
                ? 'bg-[#F2F4F7] text-[#111318]'
                : 'text-[#475467] hover:bg-[#F9FAFB] hover:text-[#111318]'
            }`}
          >
            <KeyRound className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Vào phòng bằng mã</span>
          </Link>

          {user ? (
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#111318] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#262932]"
            >
              <span>Không gian của tôi</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          ) : (
            <>
              <Link
                href="/login"
                className="rounded-lg px-3 py-2 text-sm font-medium text-[#475467] transition hover:bg-[#F9FAFB] hover:text-[#111318]"
              >
                Đăng nhập
              </Link>
              <Link
                href="/register"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#111318] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#262932]"
              >
                <span>Mở tài khoản</span>
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
