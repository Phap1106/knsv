'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  ArrowLeftRight,
  BarChart3,
  Gift,
  LogOut,
  Menu,
  Shield,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import BrandLogo from '@/components/brand/BrandLogo';
import { apiFetch } from '@/lib/http';
import {
  clearAuthSession,
  logoutCurrentSession,
  updateCachedUser,
} from '@/lib/session';
import { UserProfile } from '@/lib/types';

interface AdminShellProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}

export default function AdminShell({
  title,
  subtitle,
  actions,
  children,
}: AdminShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [adminUser, setAdminUser] = useState<UserProfile | null>(null);
  const [checking, setChecking] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const verifyAdmin = useCallback(async () => {
    try {
      const profile = await apiFetch<UserProfile>('/api/users/me');
      updateCachedUser(profile);
      if (profile.role !== 'ADMIN') {
        router.replace('/dashboard');
        return;
      }
      setAdminUser(profile);
    } catch {
      clearAuthSession();
      router.replace('/login');
    } finally {
      setChecking(false);
    }
  }, [router]);

  useEffect(() => {
    void verifyAdmin();
  }, [verifyAdmin]);

  if (checking || !adminUser) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF9F6] text-xs text-[#6E6B63]">
        Đang xác thực quyền Quản trị viên hệ thống...
      </div>
    );
  }

  const navItems = [
    {
      label: 'Tổng quan Kinh doanh',
      href: '/admin',
      icon: BarChart3,
      active: pathname === '/admin',
    },
    {
      label: 'Quản lý Người dùng',
      href: '/admin/users',
      icon: Users,
      active: Boolean(pathname?.startsWith('/admin/users')),
    },
    {
      label: 'Số dư & Doanh thu',
      href: '/admin/finance',
      icon: Wallet,
      active: Boolean(pathname?.startsWith('/admin/finance')),
    },
    {
      label: 'Chiến dịch Affiliate',
      href: '/admin/referrals',
      icon: Gift,
      active: Boolean(pathname?.startsWith('/admin/referrals')),
    },
  ];

  return (
    <div className="flex min-h-screen bg-white text-[#141413]">
      {drawerOpen && (
        <div
          onClick={() => setDrawerOpen(false)}
          className="fixed inset-0 z-40 bg-black/25 lg:hidden"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[232px] shrink-0 flex-col border-r border-[#E5E2DA] bg-[#FAF9F6] transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
          drawerOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between px-5">
          <Link href="/admin" className="min-w-0">
            <BrandLogo size="sm" subtitle="System Admin" />
          </Link>
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            aria-label="Đóng menu quản trị"
            className="rounded-md p-1 text-[#6E6B63] hover:bg-[#EDEAE2] lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-4 pb-2">
          <span className="inline-flex items-center gap-1.5 rounded-md bg-[#141413] px-2.5 py-1 font-mono text-[10.5px] font-semibold text-[#FAF9F6]">
            <Shield className="h-3 w-3 text-[#4ADE80]" />
            <span>QUẢN TRỊ HỆ THỐNG</span>
          </span>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setDrawerOpen(false)}
                className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] transition ${
                  item.active
                    ? 'bg-white font-semibold text-[#141413] shadow-2xs'
                    : 'font-medium text-[#5C5952] hover:bg-white/70 hover:text-[#141413]'
                }`}
              >
                <Icon
                  className={`h-4 w-4 ${
                    item.active ? 'text-[#141413]' : 'text-[#7A766D]'
                  }`}
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="space-y-1.5 border-t border-[#E5E2DA] p-3.5 text-xs">
          <Link
            href="/dashboard"
            className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 font-medium text-[#5C5952] hover:bg-white hover:text-[#141413]"
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
            <span>Không gian Chủ phòng</span>
          </Link>
          <div className="flex items-center justify-between px-2.5 pt-1 text-[11px] text-[#7A766D]">
            <span className="truncate">{adminUser?.email}</span>
            <button
              type="button"
              onClick={async () => {
                await logoutCurrentSession();
                router.replace('/login');
              }}
              title="Đăng xuất"
              className="inline-flex items-center gap-1 rounded px-1.5 py-1 text-[#5C5952] hover:bg-[#FEE2E2] hover:text-[#B91C1C]"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Thoát</span>
            </button>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex min-h-[60px] items-center justify-between gap-3 border-b border-[#EDEAE2] bg-white/95 px-4 py-2.5 backdrop-blur sm:px-8">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Mở menu quản trị"
              className="rounded-lg p-1.5 text-[#5C5952] hover:bg-[#F5F3EE] lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-base font-semibold text-[#141413] sm:text-xl">
                {title}
              </h1>
              {subtitle && (
                <p className="hidden truncate text-xs text-[#6E6B63] sm:block">
                  {subtitle}
                </p>
              )}
            </div>
          </div>
          {actions && <div className="shrink-0">{actions}</div>}
        </header>

        <main className="flex-1 px-4 py-6 sm:px-8">
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
