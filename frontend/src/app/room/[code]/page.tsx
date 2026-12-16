'use client';

import React, { Suspense } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { AlertTriangle, ArrowRight, Lock, Unlock } from 'lucide-react';
import ClientRoomShell from '@/components/layout/ClientRoomShell';
import BotWelcomeBriefingCard from '@/components/deal/BotWelcomeBriefingCard';
import DealSheet from '@/components/deal/DealSheet';
import FileVerificationCard from '@/components/deal/FileVerificationCard';
import ClientVaultSidebar from '@/components/deal/ClientVaultSidebar';
import { useClientRoomSession } from '@/lib/use-client-room';

function ClientRoomAgreementInner() {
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
        <div>
          <BotWelcomeBriefingCard
            room={room}
            roomToken={roomToken}
            confirmingDeal={session.confirmingDeal}
            onConfirmAgreement={session.handleConfirmAgreement}
            onRefreshed={session.refreshCurrentRoom}
          />
          <div className="grid items-start gap-7 lg:grid-cols-[1.35fr_0.85fr]">
          <DealSheet
            deal={{
              roomCode: room.roomCode,
              title: room.title,
              clientName: room.clientName,
              brandName: room.brandName,
              deliverables: room.deliverables,
              outOfScope: room.outOfScope,
              approvedAddons: room.approvedAddons,
              maxFreeRevisions: room.maxFreeRevisions,
              usedRevisions: room.usedRevisions,
              extraRevisionFee: room.extraRevisionFee,
              baseAmount: room.baseAmount,
              extraAmount: room.extraAmount,
              depositAmount: room.depositAmount,
              paidAmount: room.paidAmount,
              deadlineDays: room.deadlineDays,
              maxParticipants: room.maxParticipants,
              activeParticipants: room.activeParticipants,
              dealStatus: room.dealStatus,
              agreementVersion: room.agreementVersion || 1,
              agreementHash: room.agreementHash,
              clientConfirmedAt: room.clientConfirmedAt,
              ownerTrust: room.ownerTrust,
            }}
          >
            <div>
              <div className="flex items-center justify-between">
                <p className="text-[13.5px] font-bold text-[#111318]">
                  Tệp bàn giao & Soi nét kiểm định ({(room.files || []).length})
                </p>
                {room.isUnlocked ? (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#15803D]">
                    <Unlock className="h-3.5 w-3.5" />
                    Đã mở khóa tệp gốc
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs text-[#667085]">
                    <Lock className="h-3.5 w-3.5" />
                    Bản xem trước + Soi nét 1:1
                  </span>
                )}
              </div>

              {room.deliverableCompletenessHint && (
                <div className="mt-3 flex items-start gap-2 rounded-xl border border-[#FEC84B] bg-[#FFFAEB] p-3 text-xs text-[#B54708]">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{room.deliverableCompletenessHint}</span>
                </div>
              )}

              {(room.files || []).length === 0 ? (
                <p className="mt-3 rounded-xl bg-[#F9FAFB] p-4 text-xs leading-relaxed text-[#667085]">
                  Đơn vị thực hiện sẽ tải bản xem trước sản phẩm lên đây ngay khi hoàn thiện. Bạn có thể chuyển sang mục{' '}
                  <Link
                    href={`/room/${room.roomCode}/chat`}
                    className="font-semibold text-[#111318] underline"
                  >
                    Trò chuyện trực tiếp
                  </Link>{' '}
                  và gõ <code className="font-mono text-[#111318]">@bot</code> nếu muốn yêu cầu thêm Task mới.
                </p>
              ) : (
                <div className="mt-4 space-y-3">
                  <div className="grid gap-4 sm:grid-cols-2">
                    {room.files.slice(0, 2).map((f: any) => (
                      <FileVerificationCard
                        key={f.id}
                        file={f}
                        isUnlocked={room.isUnlocked}
                      />
                    ))}
                  </div>
                  <Link
                    href={`/room/${room.roomCode}/files`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#111318] hover:underline"
                  >
                    <span>Mở trang quản lý toàn bộ tệp bàn giao</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              )}
            </div>
          </DealSheet>

          <ClientVaultSidebar
            room={room}
            roomToken={roomToken}
            confirmingDeal={session.confirmingDeal}
            onConfirmAgreement={session.handleConfirmAgreement}
            onRefreshed={session.refreshCurrentRoom}
          />
          </div>
        </div>
      )}
    </ClientRoomShell>
  );
}

export default function ClientRoomPage() {
  return (
    <Suspense
      fallback={
        <div className="py-24 text-center text-xs text-[#667085]">
          Đang mở phòng...
        </div>
      }
    >
      <ClientRoomAgreementInner />
    </Suspense>
  );
}
