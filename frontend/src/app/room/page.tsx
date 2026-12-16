'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowRight, KeyRound, Loader2, ShieldCheck } from 'lucide-react';
import PublicHeader from '@/components/layout/PublicHeader';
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
      router.push(`/room/${res.roomCode}`);
    } catch (err: any) {
      setError(err.message || 'Không thể mở phòng giao dịch');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-16 sm:py-24">
      <div className="paper-sheet-elevated rounded-2xl p-7 sm:p-8">
        <div className="flex items-center justify-between">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E5E2DA] bg-[#F5F3EE] text-[#141413]">
            <KeyRound className="h-4 w-4" />
          </span>
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#15803D]">
            <ShieldCheck className="h-3.5 w-3.5" />
            PactVault • Bảo mật hai chiều
          </span>
        </div>

        <h1 className="mt-5 font-editorial text-2xl text-[#141413] sm:text-3xl">
          Vào phòng làm việc với đối tác
        </h1>
        <p className="mt-2 text-xs leading-relaxed text-[#6E6B63]">
          Nhập Mã phòng 6 chữ số và Mã PIN do người thực hiện gửi cho bạn để xem văn bản thỏa thuận, trao đổi chỉnh sửa và nhận tệp bàn giao.
        </p>

        {error && (
          <div className="mt-4 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs leading-relaxed text-[#991B1B]">
            {error}
          </div>
        )}

        <form onSubmit={handleJoin} className="mt-6 space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#4A4843]">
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
              placeholder="VD: 482910"
              className="mt-1.5 w-full rounded-xl border border-[#D2CEC3] bg-[#FAF9F6] px-4 py-2.5 font-mono text-base tracking-[0.22em] text-[#141413] outline-none placeholder:font-sans placeholder:text-sm placeholder:tracking-normal focus:border-[#141413] focus:bg-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#4A4843]">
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
              className="mt-1.5 w-full rounded-xl border border-[#D2CEC3] bg-[#FAF9F6] px-4 py-2.5 font-mono text-base tracking-[0.22em] text-[#141413] outline-none placeholder:font-sans placeholder:text-sm placeholder:tracking-normal focus:border-[#141413] focus:bg-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#4A4843]">
              Tên hiển thị của bạn trong khung chat
            </label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="VD: Chị Lan (Tiệm bánh Mộc)"
              className="mt-1.5 w-full rounded-xl border border-[#D2CEC3] bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#141413] outline-none focus:border-[#141413] focus:bg-white"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#141413] px-4 py-3 text-sm font-semibold text-[#FAF9F6] transition hover:bg-[#2B2A27] disabled:opacity-50"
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
      </div>
    </div>
  );
}

export default function RoomEntryPage() {
  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#141413]">
      <PublicHeader />
      <Suspense
        fallback={
          <div className="py-24 text-center text-xs text-[#7A766D]">
            Đang tải sảnh phòng...
          </div>
        }
      >
        <RoomLobbyForm />
      </Suspense>
    </div>
  );
}
