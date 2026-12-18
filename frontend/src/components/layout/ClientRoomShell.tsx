'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  FileText,
  FolderOpen,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Settings,
  ShieldCheck,
  Sun,
  X,
} from 'lucide-react';
import BrandLogo from '@/components/brand/BrandLogo';
import ClientFaceIdToast, {
  CLIENT_FACEID_CHANGED_EVENT,
} from '@/components/auth/ClientFaceIdToast';
import ClientRoomSettingsModal from '@/components/auth/ClientRoomSettingsModal';
import SimpleNotificationBell from '@/components/notifications/SimpleNotificationBell';
import PublicHeader from './PublicHeader';
import ClientPinGateCard from '@/components/deal/ClientPinGateCard';
import { getLocalPasskeyHints } from '@/lib/faceid-crypto-store';
import { getInitials } from '@/lib/format';
import { useSystemTheme } from '@/lib/theme.util';

interface ClientRoomShellProps {
  roomCode: string;
  room: any;
  roomToken: string | null;
  guestName: string;
  lobbyMeta: any;
  loading: boolean;
  joining: boolean;
  gateError: string;
  fullBleedMain?: boolean;
  onJoinWithPin: (pin: string, displayName: string) => Promise<void>;
  onLeaveRoom: () => void;
  children: React.ReactNode;
}

export default function ClientRoomShell({
  roomCode,
  room,
  roomToken,
  guestName,
  lobbyMeta,
  loading,
  joining,
  gateError,
  fullBleedMain = false,
  onJoinWithPin,
  onLeaveRoom,
  children,
}: ClientRoomShellProps) {
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [roomFaceIdActive, setRoomFaceIdActive] = useState(false);
  const { isDark, toggleTheme } = useSystemTheme();

  const syncFaceIdBadge = useCallback(() => {
    if (!roomCode) return;
    setRoomFaceIdActive(getLocalPasskeyHints('CLIENT', roomCode).length > 0);
  }, [roomCode]);

  useEffect(() => {
    syncFaceIdBadge();
    if (typeof window === 'undefined') return;
    window.addEventListener(CLIENT_FACEID_CHANGED_EVENT, syncFaceIdBadge);
    return () =>
      window.removeEventListener(CLIENT_FACEID_CHANGED_EVENT, syncFaceIdBadge);
  }, [syncFaceIdBadge]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8F9FB] dark:bg-[#0B0C10]">
        <PublicHeader />
        <div className="py-24 text-center text-xs text-[#667085] dark:text-[#94A3B8]">
          Đang mở phòng #{roomCode}...
        </div>
      </div>
    );
  }

  if (!room || !roomToken) {
    return (
      <div className="min-h-screen bg-[#F8F9FB] dark:bg-[#0B0C10]">
        <PublicHeader />
        <ClientPinGateCard
          roomCode={roomCode}
          lobbyMeta={lobbyMeta}
          initialName={lobbyMeta?.clientNameHint || ''}
          gateError={gateError}
          joining={joining}
          onJoinWithPin={onJoinWithPin}
        />
      </div>
    );
  }

  const humanMsgCount = (room.messages || []).filter(
    (m: any) => m.senderRole !== 'SYSTEM' && m.messageType !== 'SYSTEM_EVENT',
  ).length;
  const fileCount = (room.files || []).length;

  const navItems = [
    {
      label: 'Thỏa thuận & Thanh toán',
      href: `/room/${roomCode}`,
      icon: FileText,
      badge: null,
      active: pathname === `/room/${roomCode}`,
    },
    {
      label: 'Trò chuyện',
      href: `/room/${roomCode}/chat`,
      icon: MessageSquare,
      badge: humanMsgCount > 0 ? String(humanMsgCount) : null,
      active: pathname === `/room/${roomCode}/chat`,
    },
    {
      label: 'Tệp bàn giao',
      href: `/room/${roomCode}/files`,
      icon: FolderOpen,
      badge: fileCount > 0 ? String(fileCount) : null,
      active: pathname === `/room/${roomCode}/files`,
    },
  ];

  return (
    <div
      className={`flex bg-[#FAFBFD] text-[#111318] dark:bg-[#0B0C10] dark:text-[#F5F6FA] ${
        fullBleedMain ? 'h-dvh overflow-hidden' : 'min-h-screen'
      }`}
    >
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-40 bg-[#0F172A]/45 backdrop-blur-[1px] lg:hidden"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex h-screen w-[236px] shrink-0 flex-col border-r border-[#E6EAF0] bg-[#F7F9FC] transition-transform duration-200 dark:border-[#23273A] dark:bg-[#11131B] lg:sticky lg:top-0 lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-14 items-center justify-between border-b border-[#E6EAF0] px-4 dark:border-[#23273A]">
          <Link href="/" className="min-w-0">
            <BrandLogo size="sm" subtitle={room.brandName || null} />
          </Link>
          <button
            type="button"
            aria-label="Đóng menu phòng"
            onClick={() => setSidebarOpen(false)}
            className="rounded-md p-1 text-[#64748B] hover:bg-[#EDF1F7] dark:text-[#94A3B8] dark:hover:bg-[#1B1F30] lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="border-b border-[#E6EAF0] px-4 py-3 dark:border-[#23273A]">
          <div className="flex items-center justify-between text-xs">
            <span className="font-mono font-bold text-[#0F172A] dark:text-[#F8FAFC]">
              Phòng #{room.roomCode}
            </span>
            <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
              {room.activeParticipants}/{room.maxParticipants} người
            </span>
          </div>
          {room.clientConfirmedAt && (
            <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-[#ECFDF3] px-2 py-0.5 text-[10.5px] font-semibold text-[#15803D] ring-1 ring-[#BBF7D0]/80 dark:bg-[#10B981]/15 dark:text-[#34D399] dark:ring-[#10B981]/30">
              <ShieldCheck className="h-3 w-3" />
              Đã niêm phong
            </span>
          )}
        </div>

        <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center justify-between rounded-lg px-2.5 py-2 text-[13px] transition ${
                  item.active
                    ? 'bg-white font-semibold text-[#0F172A] shadow-2xs ring-1 ring-[#E2E8F0] dark:bg-[#1B1F30] dark:text-[#F5F6FA] dark:ring-[#2E344E]'
                    : 'font-medium text-[#475569] hover:bg-[#EDF1F7]/80 hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:bg-[#181B29] dark:hover:text-[#F5F6FA]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon
                    className={`h-4 w-4 ${
                      item.active
                        ? 'text-[#2563EB] dark:text-[#60A5FA]'
                        : 'text-[#64748B] dark:text-[#7E8AA0]'
                    }`}
                  />
                  <span>{item.label}</span>
                </span>
                {item.badge && (
                  <span className="rounded-full bg-[#E2E8F0] px-1.5 py-0.5 font-mono text-[10.5px] font-semibold text-[#334155] dark:bg-[#23283B] dark:text-[#CBD5E1]">
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}

          <button
            type="button"
            onClick={() => {
              setSidebarOpen(false);
              setSettingsOpen(true);
            }}
            className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-[13px] font-medium text-[#475569] transition hover:bg-[#EDF1F7]/80 hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:bg-[#181B29] dark:hover:text-[#F5F6FA]"
          >
            <span className="flex items-center gap-2.5">
              <Settings className="h-4 w-4 text-[#64748B] dark:text-[#7E8AA0]" />
              <span>Cài đặt & Face ID</span>
            </span>
            {roomFaceIdActive && (
              <span className="rounded-full bg-[#ECFDF3] px-2 py-0.5 text-[10px] font-semibold text-[#15803D] ring-1 ring-[#BBF7D0]/80 dark:bg-[#10B981]/15 dark:text-[#34D399] dark:ring-[#10B981]/30">
                Bật
              </span>
            )}
          </button>
        </nav>

        <div className="flex items-center justify-between border-t border-[#E6EAF0] px-3.5 py-2.5 dark:border-[#23273A]">
          <div className="flex min-w-0 items-center gap-2">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#DBEAFE] text-[11px] font-bold text-[#1D4ED8] dark:bg-[#1E3A8A]/60 dark:text-[#93C5FD]">
              {getInitials(guestName || room.clientName, 'KH')}
            </div>
            <p className="truncate text-xs font-semibold text-[#0F172A] dark:text-[#F5F6FA]">
              {guestName || room.clientName}
            </p>
          </div>
          <div className="flex items-center gap-1">
            <SimpleNotificationBell align="left" />
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              title="Cài đặt phòng & Face ID"
              aria-label="Cài đặt phòng và Face ID"
              className="rounded-md p-1.5 text-[#64748B] hover:bg-[#EDF1F7] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:bg-[#1B1F30] dark:hover:text-[#F5F6FA]"
            >
              <Settings className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              title={isDark ? 'Chế độ sáng' : 'Chế độ tối'}
              className="rounded-md p-1.5 text-[#64748B] hover:bg-[#EDF1F7] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:bg-[#1B1F30] dark:hover:text-[#F5F6FA]"
            >
              {isDark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>
            <button
              onClick={() => {
                setSidebarOpen(false);
                onLeaveRoom();
              }}
              title="Rời phòng"
              className="rounded-md p-1.5 text-[#64748B] hover:bg-[#EDF1F7] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:bg-[#1B1F30] dark:hover:text-[#F5F6FA]"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </aside>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="relative z-40 flex h-14 shrink-0 items-center justify-between gap-2 border-b border-[#E6EAF0] bg-white/95 px-3.5 backdrop-blur dark:border-[#23273A] dark:bg-[#0B0C10]/95 lg:hidden">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="inline-flex min-h-[34px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-semibold text-[#334155] transition hover:bg-[#F1F5F9] dark:border-[#23273A] dark:bg-[#151824] dark:text-[#E2E8F0] dark:hover:bg-[#1C2132]"
          >
            <Menu className="h-4 w-4" />
            <span>Menu phòng</span>
          </button>
          <div className="flex min-w-0 items-center gap-1.5 text-right">
            <span className="truncate text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
              {guestName || room.clientName}
            </span>
            <span className="shrink-0 whitespace-nowrap font-mono text-[11px] font-bold text-[#64748B] dark:text-[#94A3B8]">
              · #{room.roomCode}
            </span>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="Cài đặt phòng & Face ID"
              title="Cài đặt phòng & Face ID"
              className="rounded-lg p-1.5 text-[#64748B] transition hover:bg-[#F1F5F9] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:bg-[#1B1F30] dark:hover:text-[#F8FAFC]"
            >
              <Settings className="h-4 w-4" />
            </button>
            <SimpleNotificationBell />
          </div>
        </div>

        {fullBleedMain ? (
          <main className="flex min-h-0 flex-1 flex-col bg-[#FAFBFD] dark:bg-[#0B0C10]">
            {children}
          </main>
        ) : (
          <main className="flex-1 bg-[#FAFBFD] px-4 py-4 dark:bg-[#0B0C10] sm:px-8 sm:py-7 lg:px-10">
            <div className="mx-auto max-w-5xl">{children}</div>
          </main>
        )}
      </div>

      <ClientFaceIdToast
        roomCode={room.roomCode}
        roomToken={roomToken}
        guestName={guestName || room.clientName || 'Khách hàng'}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <ClientRoomSettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        roomCode={room.roomCode}
        roomTitle={room.title}
        roomToken={roomToken}
        guestName={guestName || room.clientName || 'Khách hàng'}
        isDark={isDark}
        onToggleTheme={toggleTheme}
      />
    </div>
  );
}
