'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import ClientRoomShell from '@/components/layout/ClientRoomShell';
import BotWelcomeBriefingCard from '@/components/deal/BotWelcomeBriefingCard';
import BotNotificationOptInBar from '@/components/notifications/BotNotificationOptInBar';
import DealSheet from '@/components/deal/DealSheet';
import PixiesetProofingGallery from '@/components/deal/PixiesetProofingGallery';
import ClientVaultSidebar from '@/components/deal/ClientVaultSidebar';
import HomepagePillTabs from '@/components/ui/HomepagePillTabs';
import { approvePendingAddonQuote } from '@/lib/deal-ui.util';
import { useClientRoomSession } from '@/lib/use-client-room';

type MobileRoomSegment = 'vault' | 'contract' | 'proofing';

function ClientRoomAgreementInner() {
  const router = useRouter();
  const params = useParams();
  const searchParams = useSearchParams();
  const session = useClientRoomSession(
    String(params?.code || ''),
    searchParams.get('invite'),
  );
  const { room, roomToken } = session;
  const [approvingQuoteId, setApprovingQuoteId] = useState<string | null>(null);
  const [mobileSegment, setMobileSegment] =
    useState<MobileRoomSegment>('contract');
  const [didInitSegment, setDidInitSegment] = useState(false);

  // Tự động chọn tab ưu tiên theo hành vi Khách hàng: chưa ký HĐ -> mở Hợp đồng; đã ký HĐ -> ưu tiên Thanh toán & Tải tệp gốc ngay trên màn đầu
  useEffect(() => {
    if (!room || didInitSegment) return;
    setMobileSegment(room.clientConfirmedAt ? 'vault' : 'contract');
    setDidInitSegment(true);
  }, [room, didInitSegment]);

  const handleApprovePendingQuote = async (addonToken: string, id: string) => {
    setApprovingQuoteId(id);
    try {
      await approvePendingAddonQuote(addonToken);
      await session.refreshCurrentRoom();
    } finally {
      setApprovingQuoteId(null);
    }
  };

  const dealSheetData = room
    ? {
        roomCode: room.roomCode,
        title: room.title,
        clientName: room.clientName,
        brandName: room.brandName,
        deliverables: room.deliverables,
        outOfScope: room.outOfScope,
        approvedAddons: room.approvedAddons,
        pendingQuotes: room.botWelcomeBriefing?.pendingQuotes || [],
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
      }
    : null;

  const fileCount = (room?.files || []).length;
  const version = room?.agreementVersion || 1;

  const mobileTabs = [
    {
      id: 'vault' as const,
      label: room?.isUnlocked ? 'Tất toán & Tệp' : 'Thanh toán',
    },
    {
      id: 'contract' as const,
      label: `Hợp đồng v${version}.0`,
    },
    {
      id: 'proofing' as const,
      label: 'Nghiệm thu',
      badge: fileCount > 0 ? fileCount : null,
    },
  ];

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
      {room && roomToken && dealSheetData && (
        <div>
          <BotNotificationOptInBar
            viewerRole="CLIENT"
            roomCode={room.roomCode}
            roomToken={roomToken}
          />
          <BotWelcomeBriefingCard
            room={room}
            roomToken={roomToken}
            confirmingDeal={session.confirmingDeal}
            onConfirmAgreement={session.handleConfirmAgreement}
            onRefreshed={session.refreshCurrentRoom}
          />

          {/* MOBILE & TABLET (< 1024px): Segmented Pill Architecture — Zero Endless Vertical Scrolling */}
          <div className="lg:hidden">
            <div className="mb-5">
              <HomepagePillTabs
                items={mobileTabs}
                activeId={mobileSegment}
                onChange={(id) => setMobileSegment(id)}
                fullWidth
              />
            </div>

            {mobileSegment === 'vault' && (
              <ClientVaultSidebar
                room={room}
                roomToken={roomToken}
                confirmingDeal={session.confirmingDeal}
                onConfirmAgreement={session.handleConfirmAgreement}
                onRefreshed={session.refreshCurrentRoom}
              />
            )}

            {mobileSegment === 'contract' && (
              <DealSheet
                deal={dealSheetData}
                confirmingDeal={session.confirmingDeal}
                approvingQuoteId={approvingQuoteId}
                onConfirmAgreement={session.handleConfirmAgreement}
                onApprovePendingQuote={handleApprovePendingQuote}
                onAddServiceClick={() =>
                  router.push(`/room/${room.roomCode}/chat`)
                }
                addServiceLabel="+ Yêu cầu thêm việc (@bot)"
              />
            )}

            {mobileSegment === 'proofing' && (
              <div className="space-y-4">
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

                {fileCount > 0 && (
                  <Link
                    href={`/room/${room.roomCode}/files`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-lp-ink hover:underline"
                  >
                    <span>Mở két quản lý toàn bộ tệp sản phẩm</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                )}
              </div>
            )}
          </div>

          {/* DESKTOP (>= 1024px): Open Two-Column Canvas Separated by a Single 1px Vertical Hairline */}
          <div className="hidden items-start lg:grid lg:grid-cols-[minmax(0,1fr)_336px] lg:gap-10">
            <DealSheet
              deal={dealSheetData}
              confirmingDeal={session.confirmingDeal}
              approvingQuoteId={approvingQuoteId}
              onConfirmAgreement={session.handleConfirmAgreement}
              onApprovePendingQuote={handleApprovePendingQuote}
              onAddServiceClick={() =>
                router.push(`/room/${room.roomCode}/chat`)
              }
              addServiceLabel="+ Yêu cầu thêm việc (@bot)"
            >
              <div className="space-y-3">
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

                {fileCount > 0 && (
                  <div className="pt-1">
                    <Link
                      href={`/room/${room.roomCode}/files`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-lp-ink hover:underline"
                    >
                      <span>Mở két quản lý toàn bộ tệp sản phẩm</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                )}
              </div>
            </DealSheet>

            <div className="min-w-0 lg:border-l lg:border-lp-line lg:pl-8">
              <ClientVaultSidebar
                room={room}
                roomToken={roomToken}
                confirmingDeal={session.confirmingDeal}
                onConfirmAgreement={session.handleConfirmAgreement}
                onRefreshed={session.refreshCurrentRoom}
              />
            </div>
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
        <div className="py-24 text-center text-xs text-lp-muted">
          Đang mở phòng...
        </div>
      }
    >
      <ClientRoomAgreementInner />
    </Suspense>
  );
}
