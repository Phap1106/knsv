'use client';

import React, { useState } from 'react';
import { ArrowRight, KeyRound, Loader2, Users } from 'lucide-react';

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
    <div className="mx-auto max-w-md px-4 py-14 sm:py-20">
      <div className="paper-sheet-elevated rounded-2xl p-7 sm:p-8">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E2DA] bg-[#F5F3EE] px-2.5 py-1 font-mono text-xs font-semibold text-[#141413]">
            <KeyRound className="h-3.5 w-3.5" />
            Phòng #{roomCode}
          </span>
          {lobbyMeta && (
            <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#6E6B63]">
              <Users className="h-3.5 w-3.5" />
              {lobbyMeta.activeParticipants}/{lobbyMeta.maxParticipants} chỗ
            </span>
          )}
        </div>

        <h1 className="mt-4 font-editorial text-2xl text-[#141413]">
          {lobbyMeta
            ? `Phòng làm việc cùng ${lobbyMeta.brandName}`
            : `Xác thực vào phòng #${roomCode}`}
        </h1>
        <p className="mt-1.5 text-xs leading-relaxed text-[#6E6B63]">
          Phòng này được giới hạn số lượng người tham gia để bảo mật thỏa thuận và tệp bàn giao. Vui lòng nhập Mã PIN để tiếp tục.
        </p>

        {gateError && (
          <div className="mt-4 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs leading-relaxed text-[#991B1B]">
            {gateError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#4A4843]">
              Tên hiển thị của bạn
            </label>
            <input
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="VD: Chị Lan"
              className="mt-1.5 w-full rounded-xl border border-[#D2CEC3] bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#141413] outline-none focus:border-[#141413] focus:bg-white"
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
              value={pinInput}
              onChange={(e) =>
                setPinInput(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))
              }
              placeholder="Nhập mã PIN 4–6 số"
              className="mt-1.5 w-full rounded-xl border border-[#D2CEC3] bg-[#FAF9F6] px-4 py-2.5 font-mono text-base tracking-[0.22em] text-[#141413] outline-none placeholder:font-sans placeholder:text-sm placeholder:tracking-normal focus:border-[#141413] focus:bg-white"
            />
          </div>

          <button
            type="submit"
            disabled={joining}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#141413] px-4 py-3 text-sm font-semibold text-[#FAF9F6] transition hover:bg-[#2B2A27] disabled:opacity-50"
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
      </div>
    </div>
  );
}
