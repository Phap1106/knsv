'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { MessageSquare, Plus } from 'lucide-react';
import WorkspaceShell from '@/components/layout/WorkspaceShell';
import OwnerMessengerWorkspace from '@/components/chat/OwnerMessengerWorkspace';
import QuotaPaywallModal from '@/components/billing/QuotaPaywallModal';
import { apiFetch } from '@/lib/http';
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

  const fetchDealsList = useCallback(async () => {
    try {
      const res = await apiFetch('/api/deals');
      const list = res.deals || [];
      setDeals(list);
      return list;
    } catch {
      return [];
    }
  }, []);

  useEffect(() => {
    fetchDealsList()
      .then((list) => {
        if (dealIdParam && list.some((d: any) => d.id === dealIdParam)) {
          setSelectedDealId(dealIdParam);
        } else if (list.length > 0) {
          setSelectedDealId((prev) => prev || list[0].id);
        }
      })
      .finally(() => setLoadingList(false));
  }, [dealIdParam, fetchDealsList]);

  const fetchSelectedDealDetail = useCallback(async () => {
    if (!selectedDealId) return;
    try {
      const [detail] = await Promise.all([
        apiFetch(`/api/deals/${selectedDealId}`),
        fetchDealsList(),
      ]);
      setActiveDeal(detail);
    } catch {
      // handled
    }
  }, [fetchDealsList, selectedDealId]);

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
      chatThreads={deals}
      selectedDealId={selectedDealId}
      onSelectChatDeal={selectDeal}
    >
      <QuotaPaywallModal
        open={paywall.open}
        reasonMessage={paywall.message}
        errorCode={paywall.errorCode}
        onClose={() => setPaywall({ open: false, message: '' })}
      />

      {loadingList ? (
        <div className="flex flex-1 items-center justify-center py-20 text-xs text-[#64748B] dark:text-[#858BA0]">
          Đang tải hội thoại...
        </div>
      ) : deals.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center px-6 py-20 text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-full border border-[#E2E8F0] bg-[#F8FAFC] text-[#2563EB] dark:border-[#2A3045] dark:bg-[#161925] dark:text-[#60A5FA]">
            <MessageSquare className="h-5 w-5" />
          </div>
          <h2 className="mt-4 text-base font-bold text-[#0F172A] dark:text-[#F5F6FA]">
            Chưa có phòng trò chuyện nào
          </h2>
          <p className="mt-1 max-w-sm text-xs leading-relaxed text-[#64748B] dark:text-[#858BA0]">
            Hãy tạo phòng giao dịch đầu tiên để có kênh trò chuyện Messenger riêng cho từng khách hàng.
          </p>
          <Link
            href="/dashboard/deals/new"
            className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Tạo phòng mới</span>
          </Link>
        </div>
      ) : (
        <OwnerMessengerWorkspace
          deals={deals}
          selectedDealId={selectedDealId}
          activeDeal={activeDeal}
          typingNotice={typingNotice}
          onSelectDeal={selectDeal}
          onEmitTyping={emitTyping}
          onMessagesUpdated={fetchSelectedDealDetail}
        />
      )}
    </WorkspaceShell>
  );
}

export default function OwnerMessagesInboxPage() {
  return (
    <Suspense
      fallback={
        <div className="py-24 text-center text-xs text-[#64748B]">
          Đang tải tin nhắn...
        </div>
      }
    >
      <OwnerMessagesInboxInner />
    </Suspense>
  );
}
