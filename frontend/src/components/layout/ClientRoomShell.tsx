'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  FileText,
  FolderOpen,
  LogOut,
  Menu,
  MessageSquare,
  ShieldCheck,
  X,
} from 'lucide-react';
import BrandLogo from '@/components/brand/BrandLogo';
import PublicHeader from './PublicHeader';
import ClientPinGateCard from '@/components/deal/ClientPinGateCard';
import { getInitials } from '@/lib/format';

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

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8F9FB]">
        <PublicHeader />
        <div className="py-24 text-center text-xs text-[#667085]">
          Đang mở phòng #{roomCode}...
        </div>
      </div>
    );
  }

  if (!room || !roomToken) {
    return (
      <div className="min-h-screen bg-[#F8F9FB]">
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
    <div className="flex min-h-screen bg-[#F8F9FB] text-[#111318]">
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-40 bg-[#111318]/30 backdrop-blur-[1px] md:hidden"
        />
      )}

      {/* Pinned sticky 220px Client Sidebar — visible from md (768px+) */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex h-screen w-[220px] shrink-0 flex-col border-r border-[#EAECF0] bg-white transition-transform duration-200 md:sticky md:top-0 md:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-14 items-center justify-between border-b border-[#EAECF0] px-4">
          <Link href="/" className="min-w-0">
            <BrandLogo size="sm" subtitle={room.brandName || null} />
          </Link>
          <button
            onClick={() => setSidebarOpen(false)}
            className="rounded-md p-1 text-[#667085] hover:bg-[#F2F4F7] md:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="border-b border-[#F2F4F7] px-4 py-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-mono font-bold text-[#111318]">
              Phòng #{room.roomCode}
            </span>
            <span className="text-[11px] text-[#667085]">
              {room.activeParticipants}/{room.maxParticipants} người
            </span>
          </div>
          {room.clientConfirmedAt && (
            <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-[#ECFDF3] px-2 py-0.5 text-[10.5px] font-semibold text-[#15803D]">
              <ShieldCheck className="h-3 w-3" />
              Đã niêm phong
            </span>
          )}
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
                {item.badge && (
                  <span className="rounded-full bg-[#EAECF0] px-2 py-0.5 font-mono text-[10.5px] font-semibold text-[#344054]">
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center justify-between border-t border-[#EAECF0] px-3.5 py-2.5">
          <div className="flex min-w-0 items-center gap-2">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#EDE9FE] text-[11px] font-semibold text-[#5B21B6]">
              {getInitials(guestName || room.clientName, 'KH')}
            </div>
            <p className="truncate text-xs font-semibold text-[#111318]">
              {guestName || room.clientName}
            </p>
          </div>
          <button
            onClick={onLeaveRoom}
            title="Rời phòng"
            className="rounded-md p-1.5 text-[#667085] hover:bg-[#F2F4F7] hover:text-[#111318]"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex h-14 items-center justify-between border-b border-[#EAECF0] bg-white px-4 md:hidden">
          <button
            onClick={() => setSidebarOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg border border-[#EAECF0] px-2.5 py-1.5 text-xs font-medium text-[#344054]"
          >
            <Menu className="h-4 w-4" />
            <span>Menu phòng</span>
          </button>
          <span className="font-mono text-xs font-bold text-[#111318]">
            Phòng #{room.roomCode}
          </span>
        </div>

        {fullBleedMain ? (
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
