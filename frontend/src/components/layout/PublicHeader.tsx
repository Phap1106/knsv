'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowUpRight, KeyRound, LogOut, Moon, Sun } from 'lucide-react';
import BrandLogo from '@/components/brand/BrandLogo';
import SimpleNotificationBell from '@/components/notifications/SimpleNotificationBell';
import {
  fetchVerifiedBackendSession,
  getActiveCookieSessionSummary,
  getCachedUser,
  logoutCurrentSession,
  SESSION_CHANGED_EVENT,
} from '@/lib/session';
import { useSystemTheme } from '@/lib/theme.util';
import { UserProfile } from '@/lib/types';

export default function PublicHeader({
  rightExtra,
}: {
  rightExtra?: React.ReactNode;
}) {
  const pathname = usePathname();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [hasActiveCookieSession, setHasActiveCookieSession] = useState(false);
  const { isDark, toggleTheme } = useSystemTheme();

  useEffect(() => {
    const sync = () => {
      setUser(getCachedUser());
      setHasActiveCookieSession(
        getActiveCookieSessionSummary().hasAnyActiveSession,
      );
    };
    sync();
    void fetchVerifiedBackendSession();
    window.addEventListener(SESSION_CHANGED_EVENT, sync);
    return () => window.removeEventListener(SESSION_CHANGED_EVENT, sync);
  }, []);

  return (
    <header className="sticky top-0 z-40 border-b border-[#EAECF0] bg-white/95 backdrop-blur-md dark:border-[#23273A] dark:bg-[#0B0C10]/95">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-3 sm:gap-4 sm:px-6">
        <Link href="/" className="min-w-0 shrink transition opacity-95 hover:opacity-100">
          <BrandLogo size="md" hideSubtitleOnMobile />
        </Link>

        <nav className="flex shrink-0 items-center gap-1 sm:gap-3">
          {rightExtra}

          {hasActiveCookieSession && (
            <div className={user ? 'inline-flex' : 'hidden sm:inline-flex'}>
              <SimpleNotificationBell />
            </div>
          )}

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Giao diện sáng' : 'Giao diện tối'}
            title={isDark ? 'Chuyển giao diện sáng' : 'Chuyển giao diện tối'}
            className="inline-flex shrink-0 items-center justify-center rounded-lg p-1.5 text-[#475467] transition hover:bg-[#F9FAFB] hover:text-[#111318] dark:text-[#94A3B8] dark:hover:bg-[#1B1F30] dark:hover:text-[#F5F6FA] sm:p-2"
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          <Link
            href="/room"
            aria-label="Vào phòng bằng mã"
            title="Vào phòng bằng mã"
            className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg p-1.5 text-xs font-medium transition sm:px-3 sm:py-2 sm:text-sm ${
              pathname === '/room'
                ? 'bg-[#F2F4F7] text-[#111318] dark:bg-[#1B1F30] dark:text-[#F5F6FA]'
                : 'text-[#475467] hover:bg-[#F9FAFB] hover:text-[#111318] dark:text-[#94A3B8] dark:hover:bg-[#1B1F30] dark:hover:text-[#F5F6FA]'
            }`}
          >
            <KeyRound className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Vào phòng bằng mã</span>
          </Link>

          {user ? (
            <>
              <Link
                href={user.role === 'ADMIN' ? '/admin' : '/dashboard'}
                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#111318] px-3 py-1.5 text-xs font-medium text-white transition hover:bg-[#262932] sm:px-4 sm:py-2 sm:text-sm"
              >
                <span>Không gian của tôi</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
              <button
                type="button"
                onClick={() => void logoutCurrentSession()}
                title="Đăng xuất"
                className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-[#B91C1C] hover:bg-[#FEF2F2] sm:px-2.5 sm:py-2"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Đăng xuất</span>
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="shrink-0 whitespace-nowrap rounded-lg px-2 py-1.5 text-xs font-medium text-[#475467] transition hover:bg-[#F9FAFB] hover:text-[#111318] dark:text-[#94A3B8] dark:hover:bg-[#1B1F30] dark:hover:text-[#F5F6FA] sm:px-3 sm:py-2 sm:text-sm"
              >
                Đăng nhập
              </Link>
              <Link
                href="/register"
                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#111318] px-2.5 py-1.5 text-xs font-medium text-white transition hover:bg-[#262932] sm:px-4 sm:py-2 sm:text-sm"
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
