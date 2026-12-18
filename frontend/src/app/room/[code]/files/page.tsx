'use client';

import React, { Suspense } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { Lock, Unlock } from 'lucide-react';
import ClientRoomShell from '@/components/layout/ClientRoomShell';
import PixiesetProofingGallery from '@/components/deal/PixiesetProofingGallery';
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
        <div className="bg-white py-2 sm:rounded-lg sm:border sm:border-[#EAECF0] sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#EAECF0] pb-5">
            <div>
              <h1 className="text-lg font-bold text-[#111318]">
                Két tệp sản phẩm &amp; Studio Soi Nét ({(room.files || []).length})
              </h1>
              <p className="mt-1 text-xs text-[#667085]">
                {room.isUnlocked
                  ? 'Đã hoàn tất thanh toán — bạn có thể tải toàn bộ tệp gốc không đóng dấu.'
                  : `Bật công tắc Soi nét 1:1 hoặc mở Studio Dark-Mode để kiểm định trước khi thanh toán ${formatVnd(
                      room.remainingAmount,
                    )}.`}
              </p>
            </div>

            {room.isUnlocked ? (
              <span className="inline-flex items-center gap-1.5 rounded-xs bg-[#ECFDF3] px-2.5 py-1 text-xs font-semibold text-[#15803D]">
                <Unlock className="h-3.5 w-3.5" />
                Đã mở khóa 100%
              </span>
            ) : (
              <Link
                href={`/room/${room.roomCode}`}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#111318] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#262932]"
              >
                <Lock className="h-3.5 w-3.5 text-[#18B89A]" />
                <span>Về trang Hợp đồng &amp; Thanh toán QR</span>
              </Link>
            )}
          </div>

          <div className="pt-6">
            <PixiesetProofingGallery
              viewerRole="CLIENT"
              files={room.files || []}
              roomCode={room.roomCode}
              roomToken={roomToken}
              isUnlocked={room.isUnlocked}
              previewAcceptedAt={room.previewAcceptedAt}
              deliverableCompletenessHint={room.deliverableCompletenessHint}
              disputes={room.disputes || []}
              onRefreshed={session.refreshCurrentRoom}
            />
          </div>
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
