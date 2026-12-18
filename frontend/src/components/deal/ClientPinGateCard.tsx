'use client';

import React, { useState } from 'react';
import { ArrowRight, KeyRound, Loader2, Users } from 'lucide-react';
import FaceIdQuickLoginButton from '@/components/auth/FaceIdQuickLoginButton';
import { setRoomGuestToken, setSavedGuestName } from '@/lib/session';

interface ClientPinGateCardProps {
  roomCode: string;
  lobbyMeta: any;
  initialName: string;
  gateError: string;
  joining: boolean;
  onJoinWithPin: (pin: string, displayName: string) => Promise<void>;
}

export default function ClientPinGateCard({
  roomCode,
  lobbyMeta,
  initialName,
  gateError,
  joining,
  onJoinWithPin,
}: ClientPinGateCardProps) {
  const [pinInput, setPinInput] = useState('');
  const [nameInput, setNameInput] = useState(initialName);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onJoinWithPin(pinInput, nameInput);
  };

  return (
    <div className="mx-auto max-w-md px-4 py-8 sm:py-20">
      <div className="paper-sheet-elevated mobile-flat-card mobile-flat-card-last rounded-2xl py-2 sm:p-8">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#EFF6FF] px-2.5 py-1 font-mono text-xs font-bold text-[#2563EB] dark:bg-[#172554]/60 dark:text-[#60A5FA]">
            <KeyRound className="h-3.5 w-3.5" />
            Phòng #{roomCode}
          </span>
          {lobbyMeta && (
            <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#64748B] dark:text-[#94A3B8]">
              <Users className="h-3.5 w-3.5" />
              {lobbyMeta.activeParticipants}/{lobbyMeta.maxParticipants} chỗ
            </span>
          )}
        </div>

        <h1 className="mt-4 text-2xl font-bold tracking-tight text-[#0F172A] dark:text-[#F8FAFC]">
          {lobbyMeta
            ? `Phòng làm việc cùng ${lobbyMeta.brandName}`
            : `Xác thực vào phòng #${roomCode}`}
        </h1>
        <p className="mt-1.5 text-xs leading-relaxed text-[#64748B] dark:text-[#94A3B8]">
          Nhập Mã PIN do Chủ phòng cung cấp để mở thỏa thuận và tệp bàn giao.
        </p>

        {gateError && (
          <div className="mt-4 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs leading-relaxed text-[#991B1B]">
            {gateError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]">
              Tên hiển thị của bạn
            </label>
            <input
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="VD: Chị Hương"
              className="mt-1.5 w-full rounded-xl border border-[#D8DEE9] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#0F172A] outline-none focus:border-[#2563EB] focus:bg-white dark:border-[#2A3046] dark:bg-[#11131B] dark:text-[#F8FAFC] dark:focus:border-[#3B82F6]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]">
              Mã PIN phòng *
            </label>
            <input
              type="password"
              inputMode="numeric"
              required
              maxLength={6}
              value={pinInput}
              onChange={(e) =>
                setPinInput(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))
              }
              placeholder="Nhập mã PIN 4–6 số"
              className="mt-1.5 w-full rounded-xl border border-[#D8DEE9] bg-[#F8FAFC] px-4 py-2.5 font-mono text-base tracking-[0.22em] text-[#0F172A] outline-none placeholder:font-sans placeholder:text-sm placeholder:tracking-normal focus:border-[#2563EB] focus:bg-white dark:border-[#2A3046] dark:bg-[#11131B] dark:text-[#F8FAFC] dark:focus:border-[#3B82F6]"
            />
          </div>

          <button
            type="submit"
            disabled={joining}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0F172A] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#1E293B] disabled:opacity-50 dark:bg-[#2563EB] dark:hover:bg-[#3B82F6]"
          >
            {joining ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                <span>Mở phòng giao dịch</span>
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </form>

        <FaceIdQuickLoginButton
          role="CLIENT"
          roomCode={roomCode}
          onVerifiedClient={(res) => {
            setRoomGuestToken(res.roomCode, res.roomAccessToken);
            if (res.displayName) setSavedGuestName(res.roomCode, res.displayName);
            window.location.assign(`/room/${res.roomCode}`);
          }}
        />
      </div>
    </div>
  );
}
