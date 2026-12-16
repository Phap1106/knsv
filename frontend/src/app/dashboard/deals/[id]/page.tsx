'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import {
  Check,
  CheckCircle2,
  ClipboardList,
  Copy,
  FilePlus2,
  FileText,
  Link2,
  MessageSquare,
  Users,
} from 'lucide-react';
import WorkspaceShell from '@/components/layout/WorkspaceShell';
import DealSheet from '@/components/deal/DealSheet';
import FileDropzone from '@/components/deal/FileDropzone';
import FileVerificationCard from '@/components/deal/FileVerificationCard';
import OwnerDeliverablesTab from '@/components/deal/OwnerDeliverablesTab';
import OwnerQuickActionStrip from '@/components/deal/OwnerQuickActionStrip';
import OwnerSecurityTab from '@/components/deal/OwnerSecurityTab';
import RoomChatPanel from '@/components/chat/RoomChatPanel';
import FreelancerTaskQueuePanel from '@/components/chat/FreelancerTaskQueuePanel';
import ChangeOrderModal from '@/components/chat/ChangeOrderModal';
import QuotaPaywallModal from '@/components/billing/QuotaPaywallModal';
import { ApiError, apiFetch } from '@/lib/http';
import { buildInviteShareText, formatTimeShort } from '@/lib/format';
import { useDealRoomRealtime } from '@/lib/use-realtime';

type OwnerTab = 'document' | 'tasks' | 'chat' | 'security';

export default function OwnerDealRoomDetailPage() {
  const params = useParams();
  const dealId = String(params?.id || '');

  const [deal, setDeal] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<OwnerTab>('document');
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
      showToast(err.message || 'Tải tệp thất bại');
    } finally {
      setUploading(false);
    }
  };

  if (loading || !deal) {
    return (
      <WorkspaceShell title="Đang mở phòng...">
        <div className="paper-card rounded-xl p-12 text-center text-xs text-[#667085]">
          Đang tải dữ liệu phòng...
        </div>
      </WorkspaceShell>
    );
  }

  const isUnlocked = deal.dealStatus === 'COMPLETED_UNLOCKED';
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

  const humanMsgCount = (deal.messages || []).filter(
    (m: any) => m.senderRole !== 'SYSTEM' && m.messageType !== 'SYSTEM_EVENT',
  ).length;

  return (
    <WorkspaceShell
      title={`Phòng #${deal.roomCode} — ${deal.title}`}
      actions={
        <div className="flex items-center gap-2">
          <button
            onClick={() => handleCopyInvite('LINK')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D0D5DD] bg-white px-3 py-1.5 text-xs font-medium text-[#111318] transition hover:bg-[#F9FAFB]"
          >
            {copiedMode === 'LINK' ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#15803D]" />
                <span>Đã chép Link</span>
              </>
            ) : (
              <>
                <Link2 className="h-3.5 w-3.5" />
                <span>Copy Link mời</span>
              </>
            )}
          </button>

          <button
            onClick={() => handleCopyInvite('PIN')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#111318] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#262932]"
          >
            {copiedMode === 'PIN' ? (
              <>
                <Check className="h-3.5 w-3.5" />
                <span>Đã chép</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>PIN: {deal.roomPin}</span>
              </>
            )}
          </button>
        </div>
      }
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

      {actionToast && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-[#D1FADF] bg-[#ECFDF3] px-4 py-3 text-xs font-medium text-[#15803D]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{actionToast}</span>
        </div>
      )}

      {deal.clientTransferNotifiedAt && !isUnlocked && (
        <div className="mb-4 rounded-xl border border-[#FEC84B] bg-[#FFFAEB] px-4 py-3 text-xs text-[#B54708]">
          Khách vừa báo đã chuyển khoản lúc{' '}
          <strong>{formatTimeShort(deal.clientTransferNotifiedAt)}</strong>. Kiểm tra số dư rồi bấm mở khóa tệp gốc bên phải.
        </div>
      )}

      {/* Smart Owner Action & Client Visit Strip */}
      <OwnerQuickActionStrip
        ownerBriefing={deal.ownerBriefing || null}
        onJumpToTasks={() => setActiveTab('tasks')}
        onOpenManualTaskModal={() => setManualTaskModalOpen(true)}
      />

      {/* Room Navigation Tabs */}
      <div className="mb-5 flex flex-wrap gap-1.5 rounded-xl border border-[#EAECF0] bg-white p-1 w-fit">
        <button
          onClick={() => setActiveTab('document')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
            activeTab === 'document'
              ? 'bg-[#111318] text-white'
              : 'text-[#475467] hover:bg-[#F9FAFB] hover:text-[#111318]'
          }`}
        >
          <FileText className="h-3.5 w-3.5" />
          <span>Hợp đồng v{deal.agreementVersion || 1}.0 & Bàn giao</span>
        </button>

        <button
          onClick={() => setActiveTab('tasks')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
            activeTab === 'tasks'
              ? 'bg-[#111318] text-white'
              : waitingTaskCount > 0
              ? 'bg-[#FFFAEB] text-[#B54708]'
              : 'text-[#475467] hover:bg-[#F9FAFB] hover:text-[#111318]'
          }`}
        >
          <ClipboardList className="h-3.5 w-3.5" />
          <span>
            Danh sách Task chờ ({waitingTaskCount}/{taskQueue.length})
          </span>
        </button>

        <button
          onClick={() => setActiveTab('chat')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
            activeTab === 'chat'
              ? 'bg-[#111318] text-white'
              : 'text-[#475467] hover:bg-[#F9FAFB] hover:text-[#111318]'
          }`}
        >
          <MessageSquare className="h-3.5 w-3.5" />
          <span>Trò chuyện & @bot ({humanMsgCount})</span>
        </button>

        <button
          onClick={() => setActiveTab('security')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
            activeTab === 'security'
              ? 'bg-[#111318] text-white'
              : 'text-[#475467] hover:bg-[#F9FAFB] hover:text-[#111318]'
          }`}
        >
          <Users className="h-3.5 w-3.5" />
          <span>
            Người vào phòng ({deal.activeParticipantCount}/{deal.maxParticipants})
          </span>
        </button>
      </div>

      {activeTab === 'document' && (
        <div className="grid items-start gap-6 lg:grid-cols-[1.35fr_0.85fr]">
          <DealSheet
            deal={{
              roomCode: deal.roomCode,
              title: deal.title,
              clientName: deal.clientName,
              brandName: deal.brandName,
              deliverables: deal.deliverables,
              outOfScope: deal.outOfScope,
              approvedAddons,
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
          >
            <div className="space-y-4">
              <p className="text-[13.5px] font-bold text-[#111318]">
                Tệp sản phẩm bàn giao ({(deal.files || []).length})
              </p>
              <FileDropzone
                onUpload={handleUploadDeliverable}
                uploading={uploading}
              />

              {(deal.files || []).length > 0 && (
                <div className="grid gap-4 sm:grid-cols-2">
                  {deal.files.map((f: any) => (
                    <FileVerificationCard key={f.id} file={f} />
                  ))}
                </div>
              )}
            </div>
          </DealSheet>

          <OwnerDeliverablesTab
            deal={deal}
            onRefreshed={fetchRoomDetail}
            onToast={showToast}
          />
        </div>
      )}

      {activeTab === 'tasks' && (
        <div className="paper-card overflow-hidden rounded-xl bg-white">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EAECF0] px-5 py-4">
            <div>
              <h2 className="text-sm font-bold text-[#111318]">
                Quản lý Task chờ từ @bot & Báo giá nâng cấp Hợp đồng
              </h2>
              <p className="mt-0.5 text-xs text-[#667085]">
                Đặt trạng thái Đang trao đổi hoặc nhập số tiền báo giá. Khi khách bấm Đồng ý, task tự động bổ sung vào Hợp đồng v{(deal.agreementVersion || 1) + 1}.0.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setManualTaskModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#111318] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#262932]"
            >
              <FilePlus2 className="h-3.5 w-3.5" />
              <span>+ Thêm Task thủ công</span>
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
      )}

      {activeTab === 'chat' && (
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

      {activeTab === 'security' && (
        <OwnerSecurityTab
          deal={deal}
          onRefreshed={fetchRoomDetail}
          onToast={showToast}
        />
      )}
    </WorkspaceShell>
  );
}
