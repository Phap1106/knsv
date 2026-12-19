'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import {
  Check,
  CheckCircle2,
  Copy,
  FilePlus2,
  FileText,
  FolderOpen,
  Link2,
  MessageSquare,
  Shield,
} from 'lucide-react';
import WorkspaceShell from '@/components/layout/WorkspaceShell';
import DealSheet from '@/components/deal/DealSheet';
import FileDropzone from '@/components/deal/FileDropzone';
import PixiesetProofingGallery from '@/components/deal/PixiesetProofingGallery';
import OwnerSecurityTab from '@/components/deal/OwnerSecurityTab';
import WayfrontDealContextRail from '@/components/deal/WayfrontDealContextRail';
import RoomChatPanel from '@/components/chat/RoomChatPanel';
import FreelancerTaskQueuePanel from '@/components/chat/FreelancerTaskQueuePanel';
import ChangeOrderModal from '@/components/chat/ChangeOrderModal';
import QuotaPaywallModal from '@/components/billing/QuotaPaywallModal';
import BotNotificationOptInBar from '@/components/notifications/BotNotificationOptInBar';
import DealReviewAndAppealWidget from '@/components/reviews/DealReviewAndAppealWidget';
import { ApiError, apiFetch } from '@/lib/http';
import { buildInviteShareText, formatTimeShort } from '@/lib/format';
import { useDealRoomRealtime } from '@/lib/use-realtime';

type OwnerTab = 'overview' | 'document' | 'files' | 'security';

export default function OwnerDealRoomDetailPage() {
  const params = useParams();
  const dealId = String(params?.id || '');

  const [deal, setDeal] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<OwnerTab>('overview');
  const [uploading, setUploading] = useState(false);
  const [manualTaskModalOpen, setManualTaskModalOpen] = useState(false);
  const [copiedMode, setCopiedMode] = useState<'LINK' | 'PIN' | null>(null);
  const [actionToast, setActionToast] = useState<string | null>(null);
  const [paywall, setPaywall] = useState<{
    open: boolean;
    message: string;
    errorCode?: string;
  }>({ open: false, message: '' });

  const showToast = (msg: string) => {
    setActionToast(msg);
    setTimeout(() => setActionToast(null), 3200);
  };

  const fetchRoomDetail = useCallback(async () => {
    if (!dealId) return;
    try {
      const res = await apiFetch(`/api/deals/${dealId}`);
      setDeal(res);
    } catch {
      // handled by WorkspaceShell
    } finally {
      setLoading(false);
    }
  }, [dealId]);

  useEffect(() => {
    fetchRoomDetail();
  }, [fetchRoomDetail]);

  const { typingNotice, emitTyping } = useDealRoomRealtime({
    roomCode: deal?.roomCode,
    slug: deal?.publicSlug,
    viewerRole: 'OWNER',
    viewerName: deal?.brandName || 'Chủ phòng',
    onDealEvent: fetchRoomDetail,
  });

  const handleCopyInvite = (mode: 'LINK' | 'PIN') => {
    if (!deal) return;
    navigator.clipboard.writeText(buildInviteShareText(deal, mode));
    setCopiedMode(mode);
    setTimeout(() => setCopiedMode(null), 1800);
  };

  const handleUploadDeliverable = async (file: File) => {
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      await apiFetch(`/api/deals/${deal.id}/files`, {
        method: 'POST',
        body: formData,
      });
      showToast(
        'Đã mã hóa tệp gốc vào két, trích xuất mẫu soi nét 1:1 và tạo bản xem trước.',
      );
      await fetchRoomDetail();
    } catch (err: any) {
      if (err instanceof ApiError && err.statusCode === 402) {
        setPaywall({
          open: true,
          message: err.message,
          errorCode: err.errorCode || 'FILE_SIZE_LIMIT_EXCEEDED',
        });
      } else {
        showToast(err.message || 'Tải tệp thất bại');
      }
    } finally {
      setUploading(false);
    }
  };

  if (loading || !deal) {
    return (
      <WorkspaceShell title="Đang mở dự án...">
        <div className="py-16 text-center text-xs text-[#64748B]">
          Đang đồng bộ dữ liệu phòng công việc...
        </div>
      </WorkspaceShell>
    );
  }

  const isUnlocked = deal.dealStatus === 'COMPLETED_UNLOCKED' || deal.remainingAmount === 0;
  const taskQueue = deal.taskQueue || [];
  const waitingTaskCount = taskQueue.filter(
    (t: any) =>
      t.addonStatus === 'WAITING_FREELANCER' ||
      t.addonStatus === 'NEGOTIATING' ||
      t.addonStatus === 'CLIENT_REQUESTED',
  ).length;

  const approvedAddons = (deal.scopeRequests || [])
    .filter((sr: any) => sr.addonStatus === 'APPROVED')
    .map((sr: any) => ({
      id: sr.id,
      summary: sr.addedDeliverable || sr.requestedItemSummary,
      fee: sr.suggestedFee,
      approvedContractVersion: sr.approvedContractVersion,
    }));

  const pendingQuotes = (deal.scopeRequests || [])
    .filter((sr: any) => sr.addonStatus === 'QUOTED')
    .map((sr: any) => ({
      id: sr.id,
      title: sr.addedDeliverable || sr.requestedItemSummary,
      fee: sr.suggestedFee,
      addedDeadlineDays: sr.addedDeadlineDays,
      addedFreeRevisions: sr.addedFreeRevisions,
      addonToken: sr.approvalToken,
      nextContractVersion: (deal.agreementVersion || 1) + 1,
    }));

  const humanMsgCount = (deal.messages || []).filter(
    (m: any) => m.senderRole !== 'SYSTEM' && m.messageType !== 'SYSTEM_EVENT',
  ).length;

  const navTabs: {
    id: OwnerTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number | string;
    alert?: boolean;
  }[] = [
    {
      id: 'overview',
      label: 'Trao đổi & @bot',
      icon: MessageSquare,
      badge: humanMsgCount > 0 ? humanMsgCount : undefined,
    },
    {
      id: 'document',
      label: `Hợp đồng v${deal.agreementVersion || 1}.0 & Phát sinh`,
      icon: FileText,
      badge: waitingTaskCount > 0 ? `${waitingTaskCount} chờ` : undefined,
      alert: waitingTaskCount > 0,
    },
    {
      id: 'files',
      label: 'Tệp bàn giao',
      icon: FolderOpen,
      badge: (deal.files || []).length > 0 ? (deal.files || []).length : undefined,
    },
  ];

  return (
    <WorkspaceShell
      breadcrumb={`Dự án & Công việc > #${deal.roomCode}`}
      title={`${deal.clientName} · ${deal.title}`}
    >
      <QuotaPaywallModal
        open={paywall.open}
        reasonMessage={paywall.message}
        errorCode={paywall.errorCode}
        onClose={() => setPaywall({ open: false, message: '' })}
      />

      <ChangeOrderModal
        open={manualTaskModalOpen}
        dealId={deal.id}
        nextContractVersion={(deal.agreementVersion || 1) + 1}
        onClose={() => setManualTaskModalOpen(false)}
        onCreated={fetchRoomDetail}
      />

      {/* Minimal 3-Tab Navigation + Invite Actions */}
      <div className="mb-4 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-3 sm:border-b sm:border-[#EAECF0] dark:sm:border-[#23273A]">
        <div className="-mx-3.5 flex items-center gap-4 overflow-x-auto border-b border-[#EAECF0] px-3.5 dark:border-[#23273A] sm:mx-0 sm:gap-5 sm:border-b-0 sm:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {navTabs.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`relative inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap py-2.5 text-[13px] transition ${
                  active
                    ? 'font-semibold text-[#111318] after:absolute after:inset-x-0 after:-bottom-[1px] after:h-[2px] after:bg-[#111318] dark:text-[#F8FAFC] dark:after:bg-[#60A5FA]'
                    : 'font-medium text-[#667085] hover:text-[#111318] dark:text-[#94A3B8] dark:hover:text-[#F8FAFC]'
                }`}
              >
                <Icon
                  className={`h-3.5 w-3.5 shrink-0 ${
                    active
                      ? 'text-[#111318] dark:text-[#60A5FA]'
                      : 'text-[#98A2B3] dark:text-[#64748B]'
                  }`}
                />
                <span>{t.label}</span>
                {t.badge !== undefined && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 font-mono text-[10.5px] font-semibold ${
                      t.alert
                        ? 'bg-[#FFFBEB] text-[#B45309] dark:bg-[#78350F]/40 dark:text-[#FCD34D]'
                        : 'bg-[#F1F5F9] text-[#475569] dark:bg-[#1D2130] dark:text-[#CBD5E1]'
                    }`}
                  >
                    {t.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-[#EAECF0] bg-[#F8F9FB] px-2.5 py-1 text-xs font-medium text-[#344054] dark:border-[#23273A] dark:bg-[#151824] dark:text-[#CBD5E1]">
            <span
              className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                isUnlocked ? 'bg-[#15803D]' : 'bg-[#2563EB]'
              }`}
            />
            {isUnlocked ? 'Đã tất toán' : 'Đang triển khai'}
          </span>

          <button
            type="button"
            onClick={() => handleCopyInvite('LINK')}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-[#D0D5DD] bg-white px-2.5 py-1 text-xs font-semibold text-[#111318] transition hover:bg-[#F9FAFB] dark:border-[#23273A] dark:bg-[#151824] dark:text-[#F8FAFC] dark:hover:bg-[#1D2130]"
          >
            {copiedMode === 'LINK' ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#16A34A]" />
                <span>Đã chép Link</span>
              </>
            ) : (
              <>
                <Link2 className="h-3.5 w-3.5" />
                <span>Link mời</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => handleCopyInvite('PIN')}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-[#D8DEE9] bg-[#F8FAFC] px-2.5 py-1 font-mono text-xs font-semibold text-[#334155] hover:bg-[#F1F5F9] dark:border-[#23273A] dark:bg-[#151824] dark:text-[#CBD5E1] dark:hover:bg-[#1D2130]"
          >
            {copiedMode === 'PIN' ? (
              <Check className="h-3.5 w-3.5 text-[#16A34A]" />
            ) : (
              <Copy className="h-3.5 w-3.5 text-[#64748B]" />
            )}
            <span>PIN: {deal.roomPin}</span>
          </button>

          <button
            type="button"
            onClick={() =>
              setActiveTab((prev) => (prev === 'security' ? 'overview' : 'security'))
            }
            title="Giới hạn người vào phòng & đổi PIN"
            className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md border px-2 py-1 text-xs font-medium transition ${
              activeTab === 'security'
                ? 'border-[#2563EB] bg-[#EFF6FF] text-[#2563EB] dark:bg-[#1D4ED8]/20 dark:text-[#93C5FD]'
                : 'border-[#EAECF0] bg-white text-[#64748B] hover:text-[#111318] dark:border-[#23273A] dark:bg-[#151824] dark:text-[#94A3B8] dark:hover:text-[#F8FAFC]'
            }`}
          >
            <Shield className="h-3.5 w-3.5" />
            <span className="font-mono text-[11px]">
              {deal.activeParticipantCount}/{deal.maxParticipants}
            </span>
          </button>
        </div>
      </div>

      {actionToast && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-[#BBF7D0] bg-[#ECFDF3] px-4 py-3 text-xs font-medium text-[#15803D] dark:border-[#14532D] dark:bg-[#14532D]/30 dark:text-[#86EFAC]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{actionToast}</span>
        </div>
      )}

      {deal.clientTransferNotifiedAt && !isUnlocked && (
        <div className="mb-4 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-xs text-[#B45309] dark:border-[#92400E] dark:bg-[#78350F]/30 dark:text-[#FCD34D]">
          Khách hàng vừa báo đã chuyển khoản lúc{' '}
          <strong>{formatTimeShort(deal.clientTransferNotifiedAt)}</strong>. Kiểm tra số dư rồi bấm nút mở khóa tệp gốc ở cột Thanh toán bên phải.
        </div>
      )}

      <BotNotificationOptInBar
        viewerRole="OWNER"
        roomCode={deal.roomCode}
        hideAcceptedStrip
      />

      {/* Wayfront Asymmetric 2-Pane Workspace: Center Work Area + Sticky Right Context Rail */}
      {activeTab === 'security' ? (
        <OwnerSecurityTab
          deal={deal}
          onRefreshed={fetchRoomDetail}
          onToast={showToast}
        />
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[1fr_290px]">
          <div className="min-w-0">
            {activeTab === 'overview' && (
              <RoomChatPanel
                viewerRole="OWNER"
                roomCode={deal.roomCode}
                counterpartName={deal.clientName}
                dealId={deal.id}
                agreementVersion={deal.agreementVersion || 1}
                taskQueue={taskQueue}
                messages={deal.messages || []}
                activeParticipants={deal.activeParticipantCount}
                maxParticipants={deal.maxParticipants}
                embeddedInRoomTab
                roomSummary={{
                  title: deal.title,
                  totalAmount: deal.totalAmount,
                  remainingAmount: deal.remainingAmount,
                  usedRevisions: deal.usedRevisions,
                  maxFreeRevisions: deal.maxFreeRevisions,
                  isConfirmed: Boolean(deal.clientConfirmedAt),
                }}
                typingNotice={typingNotice}
                onEmitTyping={emitTyping}
                onMessagesUpdated={fetchRoomDetail}
                onQuotaExceeded={(err: ApiError) =>
                  setPaywall({
                    open: true,
                    message: err.message,
                    errorCode: err.errorCode,
                  })
                }
              />
            )}

            {activeTab === 'document' && (
              <div className="space-y-5">
                <DealSheet
                  deal={{
                    roomCode: deal.roomCode,
                    title: deal.title,
                    clientName: deal.clientName,
                    brandName: deal.brandName,
                    deliverables: deal.deliverables,
                    outOfScope: deal.outOfScope,
                    approvedAddons,
                    pendingQuotes,
                    maxFreeRevisions: deal.maxFreeRevisions,
                    usedRevisions: deal.usedRevisions,
                    extraRevisionFee: deal.extraRevisionFee,
                    baseAmount: deal.baseAmount,
                    extraAmount: deal.extraAmount,
                    depositAmount: deal.depositAmount,
                    paidAmount: deal.paidAmount,
                    deadlineDays: deal.deadlineDays,
                    maxParticipants: deal.maxParticipants,
                    activeParticipants: deal.activeParticipantCount,
                    dealStatus: deal.dealStatus,
                    agreementVersion: deal.agreementVersion || 1,
                    agreementHash: deal.agreementHash,
                    clientConfirmedAt: deal.clientConfirmedAt,
                    ownerTrust: deal.ownerTrust,
                  }}
                  onAddServiceClick={() => setManualTaskModalOpen(true)}
                  addServiceLabel="+ Thêm hạng mục"
                />

                <div className="border-t border-[#EAECF0] pt-4 dark:border-[#23273A] sm:overflow-hidden sm:rounded-xl sm:border sm:bg-white sm:pt-0 dark:sm:bg-[#11131B]">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EAECF0] pb-3.5 dark:border-[#23273A] sm:px-5 sm:py-3.5">
                    <div>
                      <h2 className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                        Phát sinh &amp; Task từ @bot ({taskQueue.length})
                      </h2>
                      <p className="mt-0.5 text-xs text-[#64748B] dark:text-[#94A3B8]">
                        Nhập báo giá để khách xác nhận nâng cấp lên Hợp đồng v
                        {(deal.agreementVersion || 1) + 1}.0.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setManualTaskModalOpen(true)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
                    >
                      <FilePlus2 className="h-3.5 w-3.5" />
                      <span>+ Thêm phát sinh</span>
                    </button>
                  </div>
                  <FreelancerTaskQueuePanel
                    viewerRole="OWNER"
                    dealId={deal.id}
                    roomCode={deal.roomCode}
                    currentContractVersion={deal.agreementVersion || 1}
                    tasks={taskQueue}
                    onUpdated={fetchRoomDetail}
                  />
                </div>
              </div>
            )}

            {activeTab === 'files' && (
              <div className="space-y-4 sm:space-y-5 sm:rounded-xl sm:border sm:border-[#EAECF0] sm:bg-white sm:p-5 dark:sm:border-[#23273A] dark:sm:bg-[#11131B]">
                <div>
                  <h2 className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                    Két tệp sản phẩm bàn giao ({(deal.files || []).length})
                  </h2>
                  <p className="mt-0.5 text-xs text-[#64748B] dark:text-[#94A3B8]">
                    Hệ thống tự động đóng dấu Watermark, cắt mẫu soi nét 1:1 và khóa tệp gốc tới khi khách thanh toán đủ.
                  </p>
                </div>
                <FileDropzone
                  onUpload={handleUploadDeliverable}
                  uploading={uploading}
                />
                <PixiesetProofingGallery
                  viewerRole="OWNER"
                  files={deal.files || []}
                  roomCode={deal.roomCode}
                  isUnlocked={isUnlocked}
                  disputes={deal.disputes || []}
                  onRefreshed={fetchRoomDetail}
                />
              </div>
            )}
          </div>

          <div className="space-y-4">
            <WayfrontDealContextRail
              deal={deal}
              onRefreshed={fetchRoomDetail}
              onToast={showToast}
            />
            <DealReviewAndAppealWidget
              viewerRole="OWNER"
              roomCode={deal.roomCode}
              dealId={deal.id}
              isUnlocked={isUnlocked}
              onUpdated={fetchRoomDetail}
            />
          </div>
        </div>
      )}
    </WorkspaceShell>
  );
}
