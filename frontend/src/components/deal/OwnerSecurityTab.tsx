'use client';

import React, { useState } from 'react';
import { Ban, Loader2, RefreshCw, ShieldAlert, Users } from 'lucide-react';
import { apiFetch } from '@/lib/http';
import { formatDateShort } from '@/lib/format';
import { RoomParticipantItem } from '@/lib/types';

interface OwnerSecurityTabProps {
  deal: any;
  onRefreshed: () => Promise<void>;
  onToast: (msg: string) => void;
}

export default function OwnerSecurityTab({
  deal,
  onRefreshed,
  onToast,
}: OwnerSecurityTabProps) {
  const [capacityInput, setCapacityInput] = useState<number>(
    deal.maxParticipants || 2,
  );
  const [savingCapacity, setSavingCapacity] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [rotatingPin, setRotatingPin] = useState(false);
  const [customNewPin, setCustomNewPin] = useState('');

  const handleUpdateCapacity = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCapacity(true);
    try {
      await apiFetch(`/api/deals/${deal.id}/capacity`, {
        method: 'PATCH',
        body: JSON.stringify({ maxParticipants: Number(capacityInput) }),
      });
      onToast('Đã cập nhật giới hạn số người tối đa được vào phòng.');
      await onRefreshed();
    } catch (err: any) {
      onToast(err.message || 'Không thể cập nhật giới hạn người vào');
    } finally {
      setSavingCapacity(false);
    }
  };

  const handleToggleBlock = async (participant: RoomParticipantItem) => {
    setTogglingId(participant.id);
    try {
      await apiFetch(
        `/api/deals/${deal.id}/participants/${participant.id}/block`,
        {
          method: 'POST',
          body: JSON.stringify({ blocked: !participant.isBlocked }),
        },
      );
      onToast(
        !participant.isBlocked
          ? `Đã khóa quyền truy cập của ${participant.displayName}.`
          : `Đã mở lại quyền truy cập cho ${participant.displayName}.`,
      );
      await onRefreshed();
    } finally {
      setTogglingId(null);
    }
  };

  const handleRotateCredentials = async () => {
    setRotatingPin(true);
    try {
      await apiFetch(`/api/deals/${deal.id}/rotate-room-key`, {
        method: 'POST',
        body: JSON.stringify({
          customPin: customNewPin.trim() || undefined,
        }),
      });
      setCustomNewPin('');
      onToast('Đã cấp Mã PIN mới và vô hiệu hóa đường dẫn mời cũ.');
      await onRefreshed();
    } finally {
      setRotatingPin(false);
    }
  };

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[1.15fr_0.85fr]">
      <div className="paper-card mobile-flat-card overflow-hidden rounded-2xl">
        <div className="border-b border-[#E5E2DA] pb-3.5 sm:px-5 sm:py-4">
          <h3 className="text-sm font-semibold text-[#141413]">
            Thiết bị khách hàng đã tham gia phòng ({deal.activeParticipantCount}/
            {deal.maxParticipants})
          </h3>
          <p className="text-xs text-[#7A766D]">
            Khóa bất kỳ thiết bị lạ nào để giải phóng suất vào phòng và chặn spam tức thì.
          </p>
        </div>

        {(deal.participants || []).length === 0 ? (
          <div className="px-6 py-12 text-center text-xs text-[#7A766D]">
            Chưa có khách hàng nào mở phòng này.
          </div>
        ) : (
          <div className="divide-y divide-[#E5E2DA]">
            {deal.participants.map((p: RoomParticipantItem) => (
              <div
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-xs"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-[#141413]">
                      {p.displayName}
                    </span>
                    {p.isBlocked ? (
                      <span className="rounded border border-[#FECACA] bg-[#FEF2F2] px-2 py-0.5 text-[10px] font-semibold text-[#991B1B]">
                        Đã bị khóa
                      </span>
                    ) : (
                      <span className="rounded border border-[#BBF7D0] bg-[#F0FDF4] px-2 py-0.5 text-[10px] font-medium text-[#15803D]">
                        Đang có quyền
                      </span>
                    )}
                  </div>
                  <p className="font-mono text-[11px] text-[#7A766D]">
                    IP: {p.ipAddress || '—'} • Tham gia ngày{' '}
                    {formatDateShort(p.joinedAt)}
                  </p>
                </div>

                <button
                  onClick={() => handleToggleBlock(p)}
                  disabled={togglingId === p.id}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                    p.isBlocked
                      ? 'border-[#D2CEC3] bg-white text-[#141413] hover:bg-[#F5F3EE]'
                      : 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B] hover:bg-[#FEE2E2]'
                  }`}
                >
                  {togglingId === p.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Ban className="h-3.5 w-3.5" />
                  )}
                  <span>{p.isBlocked ? 'Mở lại quyền' : 'Khóa thiết bị'}</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-5">
        <form
          onSubmit={handleUpdateCapacity}
          className="paper-card mobile-flat-card space-y-3.5 rounded-2xl py-4 sm:p-5"
        >
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-[#141413]" />
            <h3 className="text-sm font-semibold text-[#141413]">
              Điều chỉnh số người tối đa được vào phòng
            </h3>
          </div>
          <p className="text-xs leading-relaxed text-[#6E6B63]">
            Khi số thiết bị đang hoạt động chạm ngưỡng này, mọi lượt truy cập mới sẽ bị chặn tự động (HTTP 403) kể cả khi có Mã PIN.
          </p>
          <div className="flex gap-2">
            <input
              type="number"
              min={1}
              max={50}
              value={capacityInput}
              onChange={(e) => setCapacityInput(Number(e.target.value))}
              className="w-28 rounded-lg border border-[#D2CEC3] bg-[#FAF9F6] px-3 py-2 font-mono text-sm text-[#141413] outline-none focus:border-[#141413] focus:bg-white"
            />
            <button
              type="submit"
              disabled={savingCapacity}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#141413] px-4 py-2 text-xs font-semibold text-[#FAF9F6] hover:bg-[#2B2A27] disabled:opacity-50"
            >
              {savingCapacity && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Lưu giới hạn người vào</span>
            </button>
          </div>
        </form>

        <div className="paper-card mobile-flat-card mobile-flat-card-last space-y-3.5 rounded-2xl py-4 sm:p-5">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-[#B45309]" />
            <h3 className="text-sm font-semibold text-[#141413]">
              Đổi Mã PIN & Thu hồi đường dẫn mời cũ
            </h3>
          </div>
          <p className="text-xs leading-relaxed text-[#6E6B63]">
            Nếu nghi ngờ đường dẫn mời bị chia sẻ nhầm ra bên ngoài, hãy cấp lại Mã PIN mới để thu hồi toàn bộ phiên truy cập cũ ngay lập tức.
          </p>
          <div className="flex gap-2">
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={customNewPin}
              onChange={(e) =>
                setCustomNewPin(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))
              }
              placeholder="PIN mới (để trống tự sinh)"
              className="flex-1 rounded-lg border border-[#D2CEC3] bg-[#FAF9F6] px-3 py-2 font-mono text-xs outline-none focus:border-[#141413] focus:bg-white"
            />
            <button
              type="button"
              onClick={handleRotateCredentials}
              disabled={rotatingPin}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#141413] bg-white px-3.5 py-2 text-xs font-semibold text-[#141413] hover:bg-[#F5F3EE]"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${rotatingPin ? 'animate-spin' : ''}`}
              />
              <span>Cấp lại PIN</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
