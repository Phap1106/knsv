'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  CreditCard,
  FolderKanban,
  KeyRound,
  Landmark,
  LogOut,
  Menu,
  MessageSquare,
  Plus,
  X,
} from 'lucide-react';
import BrandLogo from '@/components/brand/BrandLogo';
import SidebarQuotaCard from './SidebarQuotaCard';
import { apiFetch } from '@/lib/http';
import { getInitials } from '@/lib/format';
import {
  clearAuthSession,
  getAuthToken,
  getCachedUser,
  updateCachedUser,
} from '@/lib/session';
import { useUserAccountRealtime } from '@/lib/use-realtime';
import { UserProfile } from '@/lib/types';

interface WorkspaceShellProps {
  children: React.ReactNode;
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  fullBleed?: boolean;
  onProfileRefreshed?: (user: UserProfile) => void;
}

export default function WorkspaceShell({
  children,
  title,
  actions,
  fullBleed = false,
  onProfileRefreshed,
}: WorkspaceShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);

  const refreshProfile = useCallback(async () => {
    try {
      const profile = await apiFetch<UserProfile>('/api/users/me');
      setUser(profile);
      updateCachedUser(profile);
      onProfileRefreshed?.(profile);
    } catch {
      clearAuthSession();
      router.replace('/login');
    }
  }, [onProfileRefreshed, router]);

  useEffect(() => {
    if (!getAuthToken()) {
      router.replace('/login');
      return;
    }
    const cached = getCachedUser();
    if (cached) setUser(cached);
    refreshProfile().finally(() => setCheckingAuth(false));
  }, [refreshProfile, router]);

  useUserAccountRealtime(user?.id, () => {
    refreshProfile();
  });

  if (checkingAuth && !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8F9FB] text-sm text-[#667085]">
        Đang tải không gian PactVault...
      </div>
    );
  }

  const navItems = [
    {
      label: 'Danh sách phòng',
      href: '/dashboard',
      icon: FolderKanban,
      active:
        pathname === '/dashboard' ||
        (pathname?.startsWith('/dashboard/deals/') &&
          pathname !== '/dashboard/deals/new'),
    },
    {
      label: 'Tin nhắn khách hàng',
      href: '/dashboard/messages',
      icon: MessageSquare,
      active: pathname?.startsWith('/dashboard/messages'),
    },
    {
      label: 'Tài khoản nhận tiền',
      href: '/dashboard/bank',
      icon: Landmark,
      active: pathname === '/dashboard/bank',
    },
    {
      label: 'Gói cước & Hạn mức',
      href: '/dashboard/billing',
      icon: CreditCard,
      active: pathname === '/dashboard/billing',
    },
  ];

  return (
    <div className="flex min-h-screen bg-[#F8F9FB] text-[#111318]">
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-40 bg-[#111318]/30 backdrop-blur-[1px] md:hidden"
        />
      )}

      {/* Slim 224px Sidebar — Always visible from md (768px+) so split-screen laptops never lose navigation */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[224px] shrink-0 flex-col border-r border-[#EAECF0] bg-white transition-transform duration-200 md:static md:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-14 items-center justify-between border-b border-[#EAECF0] px-4">
          <Link href="/dashboard" className="min-w-0">
            <BrandLogo size="sm" subtitle={user?.brandName || null} />
          </Link>
          <button
            onClick={() => setSidebarOpen(false)}
            className="rounded-md p-1 text-[#667085] hover:bg-[#F2F4F7] md:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-3 pt-3 pb-1">
          <Link
            href="/dashboard/deals/new"
            onClick={() => setSidebarOpen(false)}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#111318] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#262932]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Tạo phòng mới</span>
          </Link>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center justify-between rounded-lg px-2.5 py-2 text-[13px] transition ${
                  item.active
                    ? 'bg-[#F2F4F7] font-semibold text-[#111318]'
                    : 'font-medium text-[#475467] hover:bg-[#F9FAFB] hover:text-[#111318]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon
                    className={`h-4 w-4 ${
                      item.active ? 'text-[#111318]' : 'text-[#667085]'
                    }`}
                  />
                  <span>{item.label}</span>
                </span>
                {item.href === '/dashboard/bank' && user && !user.isBankConfigured && (
                  <span className="h-1.5 w-1.5 rounded-full bg-[#F79009]" />
                )}
              </Link>
            );
          })}

          <div className="pt-3">
            <Link
              href="/room"
              target="_blank"
              className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[12.5px] font-medium text-[#667085] transition hover:bg-[#F9FAFB] hover:text-[#111318]"
            >
              <KeyRound className="h-3.5 w-3.5" />
              <span>Cổng khách nhập mã</span>
            </Link>
          </div>
        </nav>

        <div className="px-3 pb-3">
          <SidebarQuotaCard user={user} />
        </div>

        <div className="flex items-center justify-between border-t border-[#EAECF0] px-3.5 py-2.5">
          <div className="flex min-w-0 items-center gap-2">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#F2F4F7] text-[11px] font-semibold text-[#111318]">
              {getInitials(user?.fullName)}
            </div>
            <p className="truncate text-xs font-semibold text-[#111318]">
              {user?.fullName || 'Tài khoản'}
            </p>
          </div>
          <button
            onClick={() => {
              clearAuthSession();
              router.push('/login');
            }}
            title="Đăng xuất"
            className="rounded-md p-1.5 text-[#667085] transition hover:bg-[#F2F4F7] hover:text-[#111318]"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
      </aside>

      {/* Main Content Area — Slim 56px single header */}
      <div className="flex min-w-0 flex-1 flex-col bg-[#F8F9FB]">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[#EAECF0] bg-white/95 px-4 backdrop-blur sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg border border-[#EAECF0] p-1.5 text-[#475467] hover:bg-[#F9FAFB] md:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <h1 className="truncate text-sm font-bold text-[#111318] sm:text-base">
              {title}
            </h1>
          </div>
          {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
        </header>

        {fullBleed ? (
          <main className="flex flex-1 flex-col bg-white">{children}</main>
        ) : (
          <main className="flex-1 px-4 py-6 sm:px-6">
            <div className="mx-auto max-w-5xl">{children}</div>
          </main>
        )}
      </div>
    </div>
  );
}
