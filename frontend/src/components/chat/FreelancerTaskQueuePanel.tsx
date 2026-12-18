'use client';

import React, { useEffect, useState } from 'react';
import {
  Bot,
  CheckCircle2,
  ClipboardList,
  Loader2,
  MessageSquareMore,
  Send,
  X,
} from 'lucide-react';
import { apiFetch } from '@/lib/http';
import { formatVnd } from '@/lib/format';
import { RoomTaskItem } from '@/lib/types';

interface FreelancerTaskQueuePanelProps {
  viewerRole: 'OWNER' | 'CLIENT';
  dealId?: string;
  roomCode: string;
  roomGuestToken?: string;
  currentContractVersion: number;
  tasks: RoomTaskItem[];
  onUpdated: () => void;
  onClose?: () => void;
}

function statusMeta(status: RoomTaskItem['addonStatus'], version?: number | null) {
  switch (status) {
    case 'WAITING_FREELANCER':
    case 'CLIENT_REQUESTED':
      return {
        label: 'Đang chờ xử lý',
        cls: 'bg-[#FFFAEB] text-[#B54708] border-[#FEC84B]',
      };
    case 'NEGOTIATING':
      return {
        label: 'Đang trao đổi',
        cls: 'bg-[#EFF8FF] text-[#175CD3] border-[#B2DDFF]',
      };
    case 'PENDING':
      return {
        label: 'Đã báo giá • Chờ khách đồng ý',
        cls: 'bg-[#F4F3FF] text-[#5925DC] border-[#D9D6FE]',
      };
    case 'APPROVED':
      return {
        label: `Đã gộp Hợp đồng v${version || 2}.0`,
        cls: 'bg-[#ECFDF3] text-[#15803D] border-[#ABEFC6]',
      };
    case 'DECLINED':
      return {
        label: 'Đã hủy',
        cls: 'bg-[#F2F4F7] text-[#667085] border-[#E4E7EC]',
      };
    default:
      return {
        label: status,
        cls: 'bg-[#F2F4F7] text-[#475467] border-[#E4E7EC]',
      };
  }
}

export default function FreelancerTaskQueuePanel({
  viewerRole,
  dealId,
  roomCode,
  roomGuestToken,
  currentContractVersion,
  tasks,
  onUpdated,
  onClose,
}: FreelancerTaskQueuePanelProps) {
  const [drafts, setDrafts] = useState<
    Record<string, { title: string; fee: number; days: number; revs: number }>
  >({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [panelErr, setPanelErr] = useState('');

  useEffect(() => {
    const next: Record<
      string,
      { title: string; fee: number; days: number; revs: number }
    > = {};
    for (const t of tasks) {
      next[t.id] = {
        title: t.addedDeliverable || t.requestedItemSummary || '',
        fee: t.suggestedFee || 0,
        days: t.addedDeadlineDays || 0,
        revs: t.addedFreeRevisions || 0,
      };
    }
    setDrafts(next);
  }, [tasks]);

  const setField = (
    id: string,
    field: 'title' | 'fee' | 'days' | 'revs',
    val: string | number,
  ) => {
    setDrafts((prev) => ({
      ...prev,
      [id]: {
        ...(prev[id] || { title: '', fee: 0, days: 0, revs: 0 }),
        [field]: val,
      },
    }));
  };

  const handleOwnerSetNegotiating = async (taskId: string) => {
    if (!dealId) return;
    setBusyId(taskId);
    setPanelErr('');
    try {
      await apiFetch(`/api/deals/${dealId}/tasks/${taskId}/negotiate`, {
        method: 'PATCH',
        body: JSON.stringify({}),
      });
      onUpdated();
    } catch (err: any) {
      setPanelErr(err.message || 'Không thể cập nhật trạng thái trao đổi');
    } finally {
      setBusyId(null);
    }
  };

  const handleOwnerSendQuote = async (taskId: string) => {
    if (!dealId) return;
    const d = drafts[taskId];
    if (!d || d.title.trim().length < 3) {
      setPanelErr('Tên hạng mục Task không được để trống');
      return;
    }
    setBusyId(taskId);
    setPanelErr('');
    try {
      await apiFetch(`/api/deals/${dealId}/tasks/${taskId}/quote`, {
        method: 'PATCH',
        body: JSON.stringify({
          addedDeliverable: d.title.trim(),
          suggestedFee: Math.max(0, Number(d.fee) || 0),
          addedDeadlineDays: Math.max(0, Number(d.days) || 0),
          addedFreeRevisions: Math.max(0, Number(d.revs) || 0),
        }),
      });
      onUpdated();
    } catch (err: any) {
      setPanelErr(err.message || 'Không thể gửi báo giá Task');
    } finally {
      setBusyId(null);
    }
  };

  const handleClientApprove = async (addonToken: string, taskId: string) => {
    setBusyId(taskId);
    setPanelErr('');
    try {
      await apiFetch(`/api/public/addons/${addonToken}/approve`, {
        method: 'POST',
      });
      onUpdated();
    } catch (err: any) {
      setPanelErr(err.message || 'Không thể xác nhận Task');
    } finally {
      setBusyId(null);
    }
  };

  const handleClientNegotiate = async (taskId: string) => {
    setBusyId(taskId);
    setPanelErr('');
    try {
      await apiFetch(`/api/public/rooms/${roomCode}/tasks/${taskId}/negotiate`, {
        method: 'POST',
        headers: roomGuestToken ? { 'x-room-token': roomGuestToken } : {},
        body: JSON.stringify({}),
      });
      onUpdated();
    } catch (err: any) {
      setPanelErr(err.message || 'Không thể chuyển trạng thái trao đổi');
    } finally {
      setBusyId(null);
    }
  };

  const handleDecline = async (taskId: string) => {
    setBusyId(taskId);
    setPanelErr('');
    try {
      if (viewerRole === 'OWNER' && dealId) {
        await apiFetch(`/api/deals/${dealId}/tasks/${taskId}/decline`, {
          method: 'PATCH',
        });
      } else {
        await apiFetch(`/api/public/rooms/${roomCode}/tasks/${taskId}/decline`, {
          method: 'POST',
          headers: roomGuestToken ? { 'x-room-token': roomGuestToken } : {},
        });
      }
      onUpdated();
    } catch (err: any) {
      setPanelErr(err.message || 'Không thể hủy Task');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="border-b border-[#EAECF0] bg-[#F8F9FB] px-4 py-3.5 dark:border-[#23273A] dark:bg-[#151824] sm:px-6">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ClipboardList className="h-4 w-4 text-[#2563EB] dark:text-[#60A5FA]" />
          <h3 className="text-xs font-bold text-[#0F172A] dark:text-[#F5F6FA]">
            Danh sách Task chờ & Phụ lục Hợp đồng (Hiện tại: v
            {currentContractVersion}.0)
          </h3>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-[#64748B] hover:bg-[#EAECF0] dark:text-[#858BA0] dark:hover:bg-[#1E2436]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {panelErr && (
        <p className="mt-1.5 text-xs font-medium text-[#D92D20]">{panelErr}</p>
      )}

      {tasks.length === 0 ? (
        <p className="mt-2 rounded-lg border border-[#EAECF0] bg-white px-3.5 py-3 text-xs text-[#667085]">
          Chưa có Task phát sinh nào. Khi khách hàng nhắn{' '}
          <code className="rounded bg-[#F2F4F7] px-1.5 py-0.5 font-mono text-[#111318]">
            @bot nội dung task
          </code>{' '}
          trong khung chat, PactVault Bot sẽ tự động ghi nhận vào danh sách chờ tại đây.
        </p>
      ) : (
        <div className="mt-2.5 max-h-[270px] space-y-2.5 overflow-y-auto pr-1">
          {tasks.map((task) => {
            const badge = statusMeta(
              task.addonStatus,
              task.approvedContractVersion,
            );
            const d = drafts[task.id] || {
              title: task.addedDeliverable || task.requestedItemSummary || '',
              fee: task.suggestedFee || 0,
              days: task.addedDeadlineDays || 0,
              revs: task.addedFreeRevisions || 0,
            };
            const isEditableByOwner =
              viewerRole === 'OWNER' &&
              task.addonStatus !== 'APPROVED' &&
              task.addonStatus !== 'DECLINED';
            const busy = busyId === task.id;

            return (
              <div
                key={task.id}
                className="rounded-xl border border-[#D0D5DD] bg-white p-3.5 text-xs shadow-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {task.creationMode === 'BOT_TAG' && (
                      <span className="inline-flex items-center gap-1 rounded bg-[#111318] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white">
                        <Bot className="h-2.5 w-2.5" />
                        @bot
                      </span>
                    )}
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10.5px] font-semibold ${badge.cls}`}
                    >
                      {badge.label}
                    </span>
                  </div>

                  {task.addonStatus !== 'APPROVED' &&
                    task.addonStatus !== 'DECLINED' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleDecline(task.id)}
                        className="text-[11px] text-[#98A2B3] hover:text-[#D92D20]"
                      >
                        Hủy task
                      </button>
                    )}
                </div>

                {isEditableByOwner ? (
                  <div className="mt-2.5 space-y-2">
                    <input
                      type="text"
                      value={d.title}
                      onChange={(e) => setField(task.id, 'title', e.target.value)}
                      className="w-full rounded-lg border border-[#D0D5DD] bg-[#F9FAFB] px-2.5 py-1.5 text-xs font-semibold text-[#111318] outline-none focus:border-[#111318] focus:bg-white"
                    />
                    <p className="text-[11px] text-[#667085]">{task.aiReason}</p>

                    <div className="flex flex-wrap items-end gap-2 pt-1">
                      <div className="w-36">
                        <label className="block text-[10.5px] font-medium text-[#475467]">
                          Số tiền báo giá (VNĐ)
                        </label>
                        <input
                          type="number"
                          min={0}
                          step={1000}
                          value={d.fee}
                          onChange={(e) =>
                            setField(task.id, 'fee', Number(e.target.value))
                          }
                          className="mt-0.5 w-full rounded-lg border border-[#D0D5DD] px-2.5 py-1.5 font-mono text-xs font-bold text-[#111318] outline-none focus:border-[#111318]"
                        />
                      </div>

                      <div className="w-20">
                        <label className="block text-[10.5px] font-medium text-[#475467]">
                          + Ngày
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={d.days}
                          onChange={(e) =>
                            setField(task.id, 'days', Number(e.target.value))
                          }
                          className="mt-0.5 w-full rounded-lg border border-[#D0D5DD] px-2 py-1.5 font-mono text-xs text-[#111318] outline-none focus:border-[#111318]"
                        />
                      </div>

                      <div className="w-20">
                        <label className="block text-[10.5px] font-medium text-[#475467]">
                          + Lượt sửa
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={d.revs}
                          onChange={(e) =>
                            setField(task.id, 'revs', Number(e.target.value))
                          }
                          className="mt-0.5 w-full rounded-lg border border-[#D0D5DD] px-2 py-1.5 font-mono text-xs text-[#111318] outline-none focus:border-[#111318]"
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {task.addonStatus !== 'NEGOTIATING' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleOwnerSetNegotiating(task.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#B2DDFF] bg-[#EFF8FF] px-2.5 py-1.5 text-xs font-semibold text-[#175CD3] hover:bg-[#D1E9FF]"
                          >
                            <MessageSquareMore className="h-3.5 w-3.5" />
                            <span>Trao đổi</span>
                          </button>
                        )}

                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleOwnerSendQuote(task.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#111318] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#262932] disabled:opacity-50"
                        >
                          {busy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Send className="h-3.5 w-3.5" />
                          )}
                          <span>
                            {task.addonStatus === 'PENDING'
                              ? 'Cập nhật lại giá'
                              : `Gửi giá (HĐ v${currentContractVersion + 1})`}
                          </span>
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold text-[#111318]">
                        {task.addedDeliverable || task.requestedItemSummary}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#667085]">
                        {task.aiReason}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <span className="whitespace-nowrap font-mono text-xs font-bold text-[#15803D]">
                        {task.addonStatus === 'WAITING_FREELANCER' ||
                        task.addonStatus === 'NEGOTIATING'
                          ? 'Đang chờ chốt giá'
                          : `+${formatVnd(task.suggestedFee)}`}
                      </span>
                    </div>
                  </div>
                )}

                {viewerRole === 'CLIENT' &&
                  task.addonStatus === 'PENDING' &&
                  task.addonToken && (
                    <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-[#F2F4F7] pt-2.5">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          handleClientApprove(task.addonToken!, task.id)
                        }
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#18B418] px-3 py-2 text-xs font-semibold text-white hover:bg-[#149E14]"
                      >
                        {busy ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        )}
                        <span>
                          Đồng ý (<span className="whitespace-nowrap">+{formatVnd(task.suggestedFee)}</span>) • Cập nhật Hợp đồng v
                          {currentContractVersion + 1}.0
                        </span>
                      </button>

                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleClientNegotiate(task.id)}
                        className="rounded-lg border border-[#D0D5DD] bg-white px-3 py-2 text-xs font-semibold text-[#344054] hover:bg-[#F9FAFB]"
                      >
                        Trao đổi lại giá
                      </button>
                    </div>
                  )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
