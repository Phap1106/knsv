'use client';

import React, { Suspense } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import ClientRoomShell from '@/components/layout/ClientRoomShell';
import RoomChatPanel from '@/components/chat/RoomChatPanel';
import { useClientRoomSession } from '@/lib/use-client-room';

function ClientRoomChatPageInner() {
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
      fullBleedMain
      onJoinWithPin={session.handleManualPinJoin}
      onLeaveRoom={session.leaveRoom}
    >
      {room && roomToken && (
        <RoomChatPanel
          viewerRole="CLIENT"
          roomCode={room.roomCode}
          counterpartName={room.brandName}
          roomGuestToken={roomToken}
          agreementVersion={room.agreementVersion || 1}
          botWelcomeBriefing={room.botWelcomeBriefing}
          taskQueue={room.taskQueue || []}
          messages={room.messages || []}
          activeParticipants={room.activeParticipants}
          maxParticipants={room.maxParticipants}
          roomSummary={{
            title: room.title,
            totalAmount: room.totalAmount,
            remainingAmount: room.remainingAmount,
            usedRevisions: room.usedRevisions,
            maxFreeRevisions: room.maxFreeRevisions,
            isConfirmed: Boolean(room.clientConfirmedAt),
            detailHref: `/room/${room.roomCode}`,
          }}
          typingNotice={session.typingNotice}
          onEmitTyping={session.emitTyping}
          onMessagesUpdated={session.refreshCurrentRoom}
        />
      )}
    </ClientRoomShell>
  );
}

export default function ClientRoomChatPage() {
  return (
    <Suspense
      fallback={
        <div className="py-24 text-center text-xs text-[#667085]">
          Đang mở trang trò chuyện...
        </div>
      }
    >
      <ClientRoomChatPageInner />
    </Suspense>
  );
}
