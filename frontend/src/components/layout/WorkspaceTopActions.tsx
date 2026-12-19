'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  CreditCard,
  Landmark,
  Loader2,
  LogOut,
  Moon,
  ScanFace,
  Search,
  Sparkles,
  Sun,
  Zap,
} from 'lucide-react';
import SimpleNotificationBell from '@/components/notifications/SimpleNotificationBell';
import { linkNativeDeviceFaceId } from '@/lib/faceid-api.util';
import {
  detectDeviceBiometricSupport,
  DeviceBiometricCapability,
  getLocalPasskeyHints,
} from '@/lib/faceid-crypto-store';
import { getInitials } from '@/lib/format';
import { logoutCurrentSession } from '@/lib/session';
import { useSystemTheme } from '@/lib/theme.util';
import { UserProfile } from '@/lib/types';

interface WorkspaceTopActionsProps {
  user: UserProfile | null;
  actions?: React.ReactNode;
}

export default function WorkspaceTopActions({
  user,
  actions,
}: WorkspaceTopActionsProps) {
  const router = useRouter();
  const { isDark, toggleTheme } = useSystemTheme();
  const needsBankNotice = Boolean(user && !user.isBankConfigured);
  const [capability, setCapability] =
    useState<DeviceBiometricCapability | null>(null);
  const [faceEnrolled, setFaceEnrolled] = useState(false);
  const [linkingFace, setLinkingFace] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    detectDeviceBiometricSupport().then(setCapability);
    setFaceEnrolled(getLocalPasskeyHints('OWNER').length > 0);
  }, []);

  useEffect(() => {
    if (!profileMenuOpen) return;
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setProfileMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [profileMenuOpen]);

  const handleQuickLinkNativeFaceId = async () => {
    if (!capability?.hasBuiltInBiometric || linkingFace) return;
    setLinkingFace(true);
    try {
      await linkNativeDeviceFaceId({
        role: 'OWNER',
        deviceHint: capability.deviceHint,
        accountName: user?.email || 'freelancer@pactvault.vn',
        displayLabel:
          user?.brandName || user?.fullName || 'Freelancer PactVault',
      });
      setFaceEnrolled(true);
    } catch {
      // Người dùng hủy hộp thoại Face ID hệ điều hành
    } finally {
      setLinkingFace(false);
    }
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    await logoutCurrentSession();
    setProfileMenuOpen(false);
    router.replace('/login');
  };

  return (
    <div className="flex shrink-0 items-center gap-1 sm:gap-2">
      {actions && (
        <div className="mr-1 hidden items-center gap-2 sm:flex">{actions}</div>
      )}

      <Link
        href="/dashboard?focus=search"
        title="Tìm nhanh dự án & khách hàng"
        aria-label="Tìm nhanh dự án và khách hàng"
        className="hidden rounded-lg p-2 text-[#64748B] transition hover:bg-[#F1F5F9] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:bg-[#1B1F30] dark:hover:text-[#F5F6FA] md:inline-flex"
      >
        <Search className="h-4 w-4" />
      </Link>

      <Link
        href="/dashboard/deals/new"
        title="Tạo phòng nhanh bằng AI"
        aria-label="Tạo phòng nhanh bằng AI"
        className="hidden rounded-lg p-2 text-[#64748B] transition hover:bg-[#EFF6FF] hover:text-[#2563EB] dark:text-[#94A3B8] dark:hover:bg-[#172554]/50 dark:hover:text-[#60A5FA] md:inline-flex"
      >
        <Sparkles className="h-4 w-4" />
      </Link>

      <Link
        href="/dashboard/bank"
        title="Cấu hình VietQR & SePay Webhook"
        aria-label="Cấu hình VietQR và SePay Webhook"
        className="hidden rounded-lg p-2 text-[#64748B] transition hover:bg-[#F1F5F9] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:bg-[#1B1F30] dark:hover:text-[#F5F6FA] md:inline-flex"
      >
        <Zap className="h-4 w-4" />
      </Link>

      {capability?.hasBuiltInBiometric && (
        <button
          type="button"
          disabled={linkingFace}
          onClick={handleQuickLinkNativeFaceId}
          title={
            faceEnrolled
              ? `Đã cho phép đăng nhập bằng ${capability.biometricLabel} của thiết bị`
              : `Cho phép đăng nhập nhanh bằng ${capability.biometricLabel} có sẵn của thiết bị`
          }
          aria-label="Cho phép đăng nhập nhanh bằng Face ID của thiết bị"
          className={`rounded-lg p-1.5 transition sm:p-2 ${
            faceEnrolled
              ? 'text-[#15803D] hover:bg-[#ECFDF3] dark:text-[#4ADE80] dark:hover:bg-[#14532D]/40'
              : 'text-[#64748B] hover:bg-[#EFF6FF] hover:text-[#2563EB] dark:text-[#94A3B8] dark:hover:bg-[#172554]/50 dark:hover:text-[#60A5FA]'
          }`}
        >
          {linkingFace ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <ScanFace className="h-4 w-4" />
          )}
        </button>
      )}

      <button
        type="button"
        onClick={toggleTheme}
        aria-label={
          isDark ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'
        }
        title={
          isDark ? 'Giao diện sáng (Light Mode)' : 'Giao diện tối (Dark Mode)'
        }
        className="rounded-lg p-1.5 text-[#64748B] transition hover:bg-[#F1F5F9] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:bg-[#1B1F30] dark:hover:text-[#F5F6FA] sm:p-2"
      >
        {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
      </button>

      <SimpleNotificationBell
        extraDotAlert={needsBankNotice}
        extraAlertNode={
          needsBankNotice ? (
            <Link
              href="/dashboard/bank"
              className="block rounded-lg bg-[#FFFBEB] p-2 text-[11.5px] font-medium text-[#B45309] dark:bg-[#451A03]/60 dark:text-[#FBBF24]"
            >
              Chưa cấu hình tài khoản hoặc mã QR nhận tiền. Bấm để cài đặt ngay.
            </Link>
          ) : undefined
        }
      />

      <div ref={menuRef} className="relative ml-1">
        <button
          type="button"
          onClick={() => setProfileMenuOpen((v) => !v)}
          aria-label="Mở menu tài khoản"
          title={`${user?.fullName || 'Tài khoản'} (${user?.email || ''})`}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#DBEAFE] text-xs font-bold text-[#1D4ED8] ring-2 ring-white transition hover:bg-[#BFDBFE] dark:bg-[#1E3A8A]/70 dark:text-[#93C5FD] dark:ring-[#0B0C10]"
        >
          {getInitials(user?.fullName)}
        </button>

        {profileMenuOpen && (
          <div className="absolute right-0 top-10 z-50 w-64 rounded-xl border border-[#E2E8F0] bg-white p-2 shadow-lg dark:border-[#23273A] dark:bg-[#151824]">
            <div className="border-b border-[#F1F5F9] px-2.5 py-2 dark:border-[#23273A]">
              <p className="truncate text-xs font-semibold text-[#0F172A] dark:text-[#F5F6FA]">
                {user?.fullName || 'Chủ phòng PactVault'}
              </p>
              <p className="truncate font-mono text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                {user?.email || ''}
              </p>
            </div>

            <div className="py-1 text-xs">
              <Link
                href="/dashboard/billing"
                onClick={() => setProfileMenuOpen(false)}
                className="flex items-center gap-2 rounded-lg px-2.5 py-2 font-medium text-[#334155] hover:bg-[#F8FAFC] dark:text-[#CBD5E1] dark:hover:bg-[#1B1F30]"
              >
                <CreditCard className="h-3.5 w-3.5 text-[#64748B]" />
                <span>Gói cước & Hạn mức</span>
              </Link>
              <Link
                href="/dashboard/bank"
                onClick={() => setProfileMenuOpen(false)}
                className="flex items-center gap-2 rounded-lg px-2.5 py-2 font-medium text-[#334155] hover:bg-[#F8FAFC] dark:text-[#CBD5E1] dark:hover:bg-[#1B1F30]"
              >
                <Landmark className="h-3.5 w-3.5 text-[#64748B]" />
                <span>Tài khoản & Mã QR</span>
              </Link>
            </div>

            <div className="border-t border-[#F1F5F9] pt-1 dark:border-[#23273A]">
              <button
                type="button"
                disabled={loggingOut}
                onClick={handleLogout}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-[#DC2626] transition hover:bg-[#FEF2F2] disabled:opacity-50 dark:text-[#F87171] dark:hover:bg-[#450A0A]/40"
              >
                {loggingOut ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <LogOut className="h-3.5 w-3.5" />
                )}
                <span>Đăng xuất tài khoản</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
