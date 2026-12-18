'use client';

import React, { useState } from 'react';
import { FilePlus2, Loader2, X } from 'lucide-react';
import { apiFetch } from '@/lib/http';

interface ChangeOrderModalProps {
  open: boolean;
  dealId: string;
  nextContractVersion: number;
  onClose: () => void;
  onCreated: () => void;
}

export default function ChangeOrderModal({
  open,
  dealId,
  nextContractVersion,
  onClose,
  onCreated,
}: ChangeOrderModalProps) {
  const [addedDeliverable, setAddedDeliverable] = useState('');
  const [suggestedFee, setSuggestedFee] = useState<number>(200000);
  const [addedDeadlineDays, setAddedDeadlineDays] = useState<number>(0);
  const [addedFreeRevisions, setAddedFreeRevisions] = useState<number>(0);
  const [initialStatus, setInitialStatus] = useState<'PENDING' | 'NEGOTIATING'>(
    'PENDING',
  );
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState('');

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (addedDeliverable.trim().length < 3) {
      setErr('Vui lòng nhập nội dung Task bổ sung');
      return;
    }
    setSubmitting(true);
    setErr('');
    try {
      await apiFetch(`/api/deals/${dealId}/change-orders`, {
        method: 'POST',
        body: JSON.stringify({
          addedDeliverable: addedDeliverable.trim(),
          suggestedFee: Math.max(0, Number(suggestedFee) || 0),
          addedDeadlineDays: Math.max(0, Number(addedDeadlineDays) || 0),
          addedFreeRevisions: Math.max(0, Number(addedFreeRevisions) || 0),
          initialStatus,
          note: note.trim() || undefined,
        }),
      });
      setAddedDeliverable('');
      setNote('');
      onCreated();
      onClose();
    } catch (error: any) {
      setErr(error.message || 'Không thể tạo Task bổ sung');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
    >
      <form
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-2xl border border-[#EAECF0] bg-white p-6 shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-[#F2F4F7] pb-3.5">
          <div className="flex items-center gap-2">
            <FilePlus2 className="h-4 w-4 text-[#111318]" />
            <h3 className="text-sm font-bold text-[#111318]">
              Thêm Task / Phụ lục thủ công (Hợp đồng v{nextContractVersion}.0)
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-[#667085] hover:bg-[#F2F4F7]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-3.5 text-xs">
          <div>
            <label className="font-semibold text-[#344054]">
              Tên hạng mục Task bổ sung
            </label>
            <input
              type="text"
              required
              value={addedDeliverable}
              onChange={(e) => setAddedDeliverable(e.target.value)}
              placeholder="VD: Thiết kế thêm 02 banner dọc TikTok 9:16"
              className="mt-1 w-full rounded-lg border border-[#D0D5DD] px-3 py-2 text-xs text-[#111318] outline-none focus:border-[#111318]"
            />
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="font-semibold text-[#344054]">
                Chi phí thêm (đ)
              </label>
              <input
                type="number"
                min={0}
                step={1000}
                value={suggestedFee}
                onChange={(e) => setSuggestedFee(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-[#D0D5DD] px-2.5 py-2 font-mono text-xs text-[#111318] outline-none focus:border-[#111318]"
              />
            </div>
            <div>
              <label className="font-semibold text-[#344054]">
                + Ngày thêm
              </label>
              <input
                type="number"
                min={0}
                max={90}
                value={addedDeadlineDays}
                onChange={(e) => setAddedDeadlineDays(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-[#D0D5DD] px-2.5 py-2 font-mono text-xs text-[#111318] outline-none focus:border-[#111318]"
              />
            </div>
            <div>
              <label className="font-semibold text-[#344054]">
                + Lượt sửa
              </label>
              <input
                type="number"
                min={0}
                max={20}
                value={addedFreeRevisions}
                onChange={(e) => setAddedFreeRevisions(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-[#D0D5DD] px-2.5 py-2 font-mono text-xs text-[#111318] outline-none focus:border-[#111318]"
              />
            </div>
          </div>

          <div>
            <label className="font-semibold text-[#344054]">
              Trạng thái xử lý
            </label>
            <div className="mt-1 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setInitialStatus('PENDING')}
                className={`rounded-lg border px-2.5 py-2 font-medium ${
                  initialStatus === 'PENDING'
                    ? 'border-[#111318] bg-[#111318] text-white'
                    : 'border-[#D0D5DD] text-[#344054]'
                }`}
              >
                Gửi báo giá cho khách
              </button>
              <button
                type="button"
                onClick={() => setInitialStatus('NEGOTIATING')}
                className={`rounded-lg border px-2.5 py-2 font-medium ${
                  initialStatus === 'NEGOTIATING'
                    ? 'border-[#111318] bg-[#111318] text-white'
                    : 'border-[#D0D5DD] text-[#344054]'
                }`}
              >
                Đặt là Đang trao đổi
              </button>
            </div>
          </div>

          <div>
            <label className="font-semibold text-[#344054]">
              Ghi chú gửi khách (Tùy chọn)
            </label>
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ghi chú chi tiết về hạng mục bổ sung..."
              className="mt-1 w-full resize-none rounded-lg border border-[#D0D5DD] px-3 py-2 text-xs text-[#111318] outline-none focus:border-[#111318]"
            />
          </div>

          {err && <p className="font-medium text-[#D92D20]">{err}</p>}
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#D0D5DD] px-3.5 py-2 text-xs font-medium text-[#344054] hover:bg-[#F9FAFB]"
          >
            Đóng
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#111318] px-4 py-2 text-xs font-semibold text-white hover:bg-[#262932] disabled:opacity-50"
          >
            {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>
              {initialStatus === 'PENDING'
                ? 'Gửi báo giá cho khách'
                : 'Lưu vào Đang trao đổi'}
            </span>
          </button>
        </div>
      </form>
    </div>
  );
}
