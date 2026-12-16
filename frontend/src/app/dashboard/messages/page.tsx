'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { MessageSquare, Plus } from 'lucide-react';
import WorkspaceShell from '@/components/layout/WorkspaceShell';
import RoomChatPanel from '@/components/chat/RoomChatPanel';
import QuotaPaywallModal from '@/components/billing/QuotaPaywallModal';
import { ApiError, apiFetch } from '@/lib/http';
import { formatVnd, getInitials } from '@/lib/format';
import { useDealRoomRealtime } from '@/lib/use-realtime';

function OwnerMessagesInboxInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const dealIdParam = searchParams.get('dealId');

  const [deals, setDeals] = useState<any[]>([]);
  const [selectedDealId, setSelectedDealId] = useState<string>('');
  const [activeDeal, setActiveDeal] = useState<any>(null);
  const [loadingList, setLoadingList] = useState(true);
  const [paywall, setPaywall] = useState<{
    open: boolean;
    message: string;
    errorCode?: string;
  }>({ open: false, message: '' });

  useEffect(() => {
    apiFetch('/api/deals')
      .then((res) => {
        const list = res.deals || [];
        setDeals(list);
        if (dealIdParam && list.some((d: any) => d.id === dealIdParam)) {
          setSelectedDealId(dealIdParam);
        } else if (list.length > 0) {
          setSelectedDealId(list[0].id);
        }
      })
      .catch(() => {})
      .finally(() => setLoadingList(false));
  }, [dealIdParam]);

  const fetchSelectedDealDetail = useCallback(async () => {
    if (!selectedDealId) return;
    try {
      const detail = await apiFetch(`/api/deals/${selectedDealId}`);
      setActiveDeal(detail);
    } catch {
      // handled
    }
  }, [selectedDealId]);

  useEffect(() => {
    fetchSelectedDealDetail();
  }, [fetchSelectedDealDetail]);

  const { typingNotice, emitTyping } = useDealRoomRealtime({
    roomCode: activeDeal?.roomCode,
    slug: activeDeal?.publicSlug,
    viewerRole: 'OWNER',
    viewerName: activeDeal?.brandName || 'Chủ phòng',
    onDealEvent: fetchSelectedDealDetail,
  });

  const selectDeal = (id: string) => {
    setSelectedDealId(id);
    router.replace(`/dashboard/messages?dealId=${id}`);
  };

  return (
    <WorkspaceShell
      title="Tin nhắn khách hàng"
      fullBleed
      actions={
        deals.length > 1 ? (
          <select
            value={selectedDealId}
            onChange={(e) => selectDeal(e.target.value)}
            className="rounded-lg border border-[#D0D5DD] bg-white px-2.5 py-1.5 text-xs font-medium text-[#111318] outline-none xl:hidden"
          >
            {deals.map((d) => (
              <option key={d.id} value={d.id}>
                {d.clientName} — #{d.roomCode}
                {d.waitingTasksCount > 0 ? ` (${d.waitingTasksCount} task chờ)` : ''}
              </option>
            ))}
          </select>
        ) : undefined
      }
    >
      <QuotaPaywallModal
        open={paywall.open}
        reasonMessage={paywall.message}
        errorCode={paywall.errorCode}
        onClose={() => setPaywall({ open: false, message: '' })}
      />

      {loadingList ? (
        <div className="flex flex-1 items-center justify-center py-20 text-xs text-[#667085]">
          Đang tải hội thoại...
        </div>
      ) : deals.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center px-6 py-20 text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#F2F4F7] text-[#111318]">
            <MessageSquare className="h-5 w-5" />
          </div>
          <h2 className="mt-4 text-base font-bold text-[#111318]">
            Chưa có phòng trò chuyện nào
          </h2>
          <p className="mt-1 max-w-sm text-xs leading-relaxed text-[#667085]">
            Hãy tạo phòng giao dịch đầu tiên để có kênh trò chuyện và gửi phụ lục riêng cho khách hàng.
          </p>
          <Link
            href="/dashboard/deals/new"
            className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-[#111318] px-4 py-2 text-xs font-semibold text-white hover:bg-[#262932]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Tạo phòng mới</span>
          </Link>
        </div>
      ) : (
        <div className="flex h-[calc(100vh-56px)] min-h-[520px] w-full overflow-hidden bg-white">
          {/* Room List Column only on wide xl+ screens; on laptop split-screens (<1280px) the clean header dropdown saves 240px of width! */}
          <div className="hidden w-[240px] shrink-0 flex-col border-r border-[#EAECF0] bg-[#F8F9FB] xl:flex">
            <div className="border-b border-[#EAECF0] px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-[#667085]">
              Danh sách khách hàng ({deals.length})
            </div>
            <div className="flex-1 divide-y divide-[#EAECF0] overflow-y-auto">
              {deals.map((d) => {
                const selected = d.id === selectedDealId;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => selectDeal(d.id)}
                    className={`flex w-full items-start gap-2.5 px-3.5 py-3 text-left transition ${
                      selected ? 'bg-white font-semibold' : 'hover:bg-white/60'
                    }`}
                  >
                    <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#E0E7FF] text-[11px] font-bold text-[#3730A3]">
                      {getInitials(d.clientName, 'KH')}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="truncate text-xs font-bold text-[#111318]">
                          {d.clientName}
                        </span>
                        <span className="font-mono text-[10.5px] text-[#667085]">
                          #{d.roomCode}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-[#475467]">
                        {d.title}
                      </p>
                      <div className="mt-1 flex items-center justify-between gap-1">
                        <span className="font-mono text-[10.5px] text-[#98A2B3]">
                          {formatVnd(d.totalAmount)} • v{d.agreementVersion || 1}.0
                        </span>
                        {d.waitingTasksCount > 0 && (
                          <span className="rounded-full bg-[#FFFAEB] px-1.5 py-0.5 text-[10px] font-semibold text-[#B54708]">
                            {d.waitingTasksCount} task chờ
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Spacious Full-Width Smart Chat Area */}
          <div className="min-w-0 flex-1">
            {activeDeal ? (
              <RoomChatPanel
                viewerRole="OWNER"
                roomCode={activeDeal.roomCode}
                counterpartName={activeDeal.clientName}
                dealId={activeDeal.id}
                agreementVersion={activeDeal.agreementVersion || 1}
                taskQueue={activeDeal.taskQueue || []}
                messages={activeDeal.messages || []}
                activeParticipants={activeDeal.activeParticipantCount}
                maxParticipants={activeDeal.maxParticipants}
                roomSummary={{
                  title: activeDeal.title,
                  totalAmount: activeDeal.totalAmount,
                  remainingAmount: activeDeal.remainingAmount,
                  usedRevisions: activeDeal.usedRevisions,
                  maxFreeRevisions: activeDeal.maxFreeRevisions,
                  isConfirmed: Boolean(activeDeal.clientConfirmedAt),
                  detailHref: `/dashboard/deals/${activeDeal.id}`,
                }}
                typingNotice={typingNotice}
                onEmitTyping={emitTyping}
                onMessagesUpdated={fetchSelectedDealDetail}
                onQuotaExceeded={(err: ApiError) =>
                  setPaywall({
                    open: true,
                    message: err.message,
                    errorCode: err.errorCode,
                  })
                }
              />
            ) : (
              <div className="flex h-full items-center justify-center text-xs text-[#667085]">
                Đang mở hội thoại...
              </div>
            )}
          </div>
        </div>
      )}
    </WorkspaceShell>
  );
}

export default function OwnerMessagesInboxPage() {
  return (
    <Suspense
      fallback={
        <div className="py-24 text-center text-xs text-[#667085]">
          Đang tải tin nhắn...
        </div>
      }
    >
      <OwnerMessagesInboxInner />
    </Suspense>
  );
}
