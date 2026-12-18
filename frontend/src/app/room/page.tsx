'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowRight, KeyRound, Loader2, ShieldCheck } from 'lucide-react';
import PublicHeader from '@/components/layout/PublicHeader';
import FaceIdQuickLoginButton from '@/components/auth/FaceIdQuickLoginButton';
import { markRoomPinLoginJustSucceeded } from '@/components/auth/ClientFaceIdToast';
import { apiFetch } from '@/lib/http';
import {
  getOrCreateParticipantKey,
  setRoomGuestToken,
  setSavedGuestName,
} from '@/lib/session';

function RoomLobbyForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [roomCode, setRoomCode] = useState('');
  const [pin, setPin] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const codeParam = searchParams.get('code');
    if (codeParam) {
      setRoomCode(codeParam.replace(/[^0-9]/g, '').slice(0, 6));
    }
  }, [searchParams]);

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = roomCode.replace(/[^0-9]/g, '').slice(0, 6);
    if (cleanCode.length !== 6) {
      setError('Mã phòng cần gồm đúng 6 chữ số.');
      return;
    }
    if (!pin.trim()) {
      setError('Vui lòng nhập Mã PIN bảo mật do Chủ phòng cung cấp.');
      return;
    }

    setError('');
    setLoading(true);
    try {
      const res = await apiFetch('/api/public/rooms/join', {
        method: 'POST',
        body: JSON.stringify({
          roomCode: cleanCode,
          pin: pin.trim(),
          participantKey: getOrCreateParticipantKey(),
          displayName: displayName.trim() || undefined,
        }),
      });
      setRoomGuestToken(res.roomCode, res.roomAccessToken);
      if (res.displayName) setSavedGuestName(res.roomCode, res.displayName);
      markRoomPinLoginJustSucceeded(res.roomCode);
      router.push(`/room/${res.roomCode}`);
    } catch (err: any) {
      setError(err.message || 'Không thể mở phòng giao dịch');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-8 sm:py-20">
      <div className="paper-sheet-elevated mobile-flat-card mobile-flat-card-last rounded-2xl py-2 sm:p-8">
        <div className="flex items-center justify-between">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#EFF6FF] text-[#2563EB] dark:border-[#23273A] dark:bg-[#172554]/60 dark:text-[#60A5FA]">
            <KeyRound className="h-4 w-4" />
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF3] px-2.5 py-0.5 text-[11px] font-semibold text-[#15803D] ring-1 ring-[#BBF7D0]/80 dark:bg-[#10B981]/15 dark:text-[#34D399] dark:ring-[#10B981]/30">
            <ShieldCheck className="h-3.5 w-3.5" />
            Bảo mật hai chiều
          </span>
        </div>

        <h1 className="mt-5 text-2xl font-bold tracking-tight text-[#0F172A] dark:text-[#F8FAFC]">
          Vào phòng làm việc với đối tác
        </h1>
        <p className="mt-1.5 text-xs leading-relaxed text-[#64748B] dark:text-[#94A3B8]">
          Nhập Mã phòng 6 chữ số và Mã PIN để xem thỏa thuận, trao đổi và nhận tệp bàn giao.
        </p>

        {error && (
          <div className="mt-4 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs leading-relaxed text-[#991B1B]">
            {error}
          </div>
        )}

        <form onSubmit={handleJoin} className="mt-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]">
              Mã phòng (6 chữ số) *
            </label>
            <input
              type="text"
              inputMode="numeric"
              required
              maxLength={6}
              value={roomCode}
              onChange={(e) =>
                setRoomCode(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))
              }
              placeholder="VD: 928827"
              className="mt-1.5 w-full rounded-xl border border-[#D8DEE9] bg-[#F8FAFC] px-4 py-2.5 font-mono text-base tracking-[0.22em] text-[#0F172A] outline-none placeholder:font-sans placeholder:text-sm placeholder:tracking-normal focus:border-[#2563EB] focus:bg-white dark:border-[#2A3046] dark:bg-[#11131B] dark:text-[#F8FAFC] dark:focus:border-[#3B82F6]"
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
              value={pin}
              onChange={(e) =>
                setPin(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))
              }
              placeholder="Nhập mã PIN 4–6 số"
              className="mt-1.5 w-full rounded-xl border border-[#D8DEE9] bg-[#F8FAFC] px-4 py-2.5 font-mono text-base tracking-[0.22em] text-[#0F172A] outline-none placeholder:font-sans placeholder:text-sm placeholder:tracking-normal focus:border-[#2563EB] focus:bg-white dark:border-[#2A3046] dark:bg-[#11131B] dark:text-[#F8FAFC] dark:focus:border-[#3B82F6]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]">
              Tên hiển thị trong phòng
            </label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="VD: Chị Hương"
              className="mt-1.5 w-full rounded-xl border border-[#D8DEE9] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#0F172A] outline-none focus:border-[#2563EB] focus:bg-white dark:border-[#2A3046] dark:bg-[#11131B] dark:text-[#F8FAFC] dark:focus:border-[#3B82F6]"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0F172A] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#1E293B] disabled:opacity-50 dark:bg-[#2563EB] dark:hover:bg-[#3B82F6]"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                <span>Xác thực & Mở phòng</span>
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </form>

        <FaceIdQuickLoginButton
          role="CLIENT"
          onVerifiedClient={(res) => {
            setRoomGuestToken(res.roomCode, res.roomAccessToken);
            if (res.displayName) setSavedGuestName(res.roomCode, res.displayName);
            router.push(`/room/${res.roomCode}`);
          }}
        />
      </div>
    </div>
  );
}

export default function RoomEntryPage() {
  return (
    <div className="min-h-screen bg-[#FAFBFD] text-[#0F172A] dark:bg-[#0B0C10] dark:text-[#F8FAFC]">
      <PublicHeader />
      <Suspense
        fallback={
          <div className="py-24 text-center text-xs text-[#64748B] dark:text-[#94A3B8]">
            Đang tải sảnh phòng...
          </div>
        }
      >
        <RoomLobbyForm />
      </Suspense>
    </div>
  );
}
