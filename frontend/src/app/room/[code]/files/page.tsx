'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { AlertTriangle, FolderOpen, Lock, Unlock } from 'lucide-react';
import ClientRoomShell from '@/components/layout/ClientRoomShell';
import FileVerificationCard from '@/components/deal/FileVerificationCard';
import { API_BASE, apiFetch } from '@/lib/http';
import { formatVnd } from '@/lib/format';
import { useClientRoomSession } from '@/lib/use-client-room';

function ClientRoomFilesPageInner() {
  const params = useParams();
  const searchParams = useSearchParams();
  const session = useClientRoomSession(
    String(params?.code || ''),
    searchParams.get('invite'),
  );
  const { room, roomToken } = session;
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const handleDownloadOriginal = async (fileId: string) => {
    if (!roomToken || !room) return;
    setDownloadingId(fileId);
    try {
      const signed = await apiFetch(
        `/api/public/rooms/${room.roomCode}/files/${fileId}/sign-download`,
        {
          method: 'POST',
          headers: { 'x-room-token': roomToken },
        },
      );
      window.open(`${API_BASE}${signed.downloadUrl}`, '_blank');
    } catch (err: any) {
      alert(err.message || 'Vui lòng hoàn tất thanh toán để tải tệp gốc.');
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <ClientRoomShell
      roomCode={session.roomCode}
      room={room}
      roomToken={roomToken}
      guestName={session.guestName}
      lobbyMeta={session.lobbyMeta}
      loading={session.loading}
      joining={session.joining}
      gateError={session.gateError}
      onJoinWithPin={session.handleManualPinJoin}
      onLeaveRoom={session.leaveRoom}
    >
      {room && roomToken && (
        <div className="space-y-6">
          <div className="paper-card flex flex-wrap items-center justify-between gap-4 rounded-xl bg-white p-6">
            <div>
              <h1 className="text-lg font-bold text-[#111318]">
                Két tệp sản phẩm & Soi nét 1:1 ({(room.files || []).length})
              </h1>
              <p className="mt-1 text-xs text-[#667085]">
                {room.isUnlocked
                  ? 'Đã hoàn tất thanh toán — bạn có thể tải toàn bộ tệp gốc không đóng dấu.'
                  : `Kiểm tra độ nét 1:1 hoặc cấu trúc tệp ZIP bên dưới trước khi nghiệm thu & thanh toán ${formatVnd(
                      room.remainingAmount,
                    )}.`}
              </p>
            </div>

            {room.isUnlocked ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ECFDF3] px-3 py-1 text-xs font-semibold text-[#15803D]">
                <Unlock className="h-3.5 w-3.5" />
                Đã mở khóa 100%
              </span>
            ) : (
              <Link
                href={`/room/${room.roomCode}`}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#18B418] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#149E14]"
              >
                <Lock className="h-3.5 w-3.5" />
                <span>Nghiệm thu & Thanh toán mở khóa</span>
              </Link>
            )}
          </div>

          {room.deliverableCompletenessHint && (
            <div className="flex items-start gap-2 rounded-xl border border-[#FEC84B] bg-[#FFFAEB] p-3.5 text-xs text-[#B54708]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{room.deliverableCompletenessHint}</span>
            </div>
          )}

          {(room.files || []).length === 0 ? (
            <div className="paper-card rounded-xl bg-white p-14 text-center">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#F2F4F7] text-[#111318]">
                <FolderOpen className="h-5 w-5" />
              </div>
              <p className="mt-4 text-sm font-semibold text-[#111318]">
                Chưa có tệp bàn giao nào được tải lên
              </p>
              <p className="mt-1 text-xs text-[#667085]">
                Khi đối tác tải sản phẩm lên, bản xem trước và mẫu soi nét gốc 1:1 sẽ hiển thị tại đây.
              </p>
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2">
              {room.files.map((f: any) => (
                <FileVerificationCard
                  key={f.id}
                  file={f}
                  isUnlocked={room.isUnlocked}
                  downloading={downloadingId === f.id}
                  onDownloadOriginal={handleDownloadOriginal}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </ClientRoomShell>
  );
}

export default function ClientRoomFilesPage() {
  return (
    <Suspense
      fallback={
        <div className="py-24 text-center text-xs text-[#667085]">
          Đang mở két tệp bàn giao...
        </div>
      }
    >
      <ClientRoomFilesPageInner />
    </Suspense>
  );
}
