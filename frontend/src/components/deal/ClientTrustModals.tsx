'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  Download,
  FileWarning,
  Loader2,
  ShieldAlert,
  X,
} from 'lucide-react';
import { apiFetch } from '@/lib/http';

interface RevisionRequestModalProps {
  open: boolean;
  roomCode: string;
  roomToken: string;
  onClose: () => void;
  onSubmitted: () => Promise<void>;
}

export function RevisionRequestModal({
  open,
  roomCode,
  roomToken,
  onClose,
  onSubmitted,
}: RevisionRequestModalProps) {
  const [issueType, setIssueType] = useState<
    'WRONG_DELIVERABLE' | 'CLIENT_REFINEMENT'
  >('WRONG_DELIVERABLE');
  const [reasonText, setReasonText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState('');

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (reasonText.trim().length < 5) {
      setErr('Vui lòng mô tả rõ điểm chưa đạt hoặc cần chỉnh sửa');
      return;
    }
    setSubmitting(true);
    setErr('');
    try {
      await apiFetch(`/api/public/rooms/${roomCode}/request-revision`, {
        method: 'POST',
        headers: { 'x-room-token': roomToken },
        body: JSON.stringify({ issueType, reasonText: reasonText.trim() }),
      });
      setReasonText('');
      await onSubmitted();
      onClose();
    } catch (error: any) {
      setErr(error.message || 'Không thể gửi yêu cầu chỉnh sửa');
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
            <FileWarning className="h-4 w-4 text-[#B54708]" />
            <h3 className="text-sm font-bold text-[#111318]">
              Báo sản phẩm chưa đạt / Yêu cầu sửa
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

        <div className="mt-4 space-y-3 text-xs">
          <button
            type="button"
            onClick={() => setIssueType('WRONG_DELIVERABLE')}
            className={`w-full rounded-xl border p-3 text-left transition ${
              issueType === 'WRONG_DELIVERABLE'
                ? 'border-[#111318] bg-[#F9FAFB]'
                : 'border-[#EAECF0] hover:bg-[#F9FAFB]'
            }`}
          >
            <p className="font-bold text-[#111318]">
              Sản phẩm sai cam kết hợp đồng / Tệp lỗi kỹ thuật
            </p>
            <p className="mt-0.5 text-[11px] text-[#15803D]">
              Bảo vệ khách hàng: KHÔNG trừ lượt sửa miễn phí của bạn & tạm khóa cổng thanh toán tới khi chủ phòng tải bản sửa đúng.
            </p>
          </button>

          <button
            type="button"
            onClick={() => setIssueType('CLIENT_REFINEMENT')}
            className={`w-full rounded-xl border p-3 text-left transition ${
              issueType === 'CLIENT_REFINEMENT'
                ? 'border-[#111318] bg-[#F9FAFB]'
                : 'border-[#EAECF0] hover:bg-[#F9FAFB]'
            }`}
          >
            <p className="font-bold text-[#111318]">
              Chỉnh sửa tinh chỉnh theo ý muốn (Trong phạm vi)
            </p>
            <p className="mt-0.5 text-[11px] text-[#667085]">
              Sử dụng 01 lượt sửa miễn phí theo hợp đồng đã ký.
            </p>
          </button>

          <div>
            <label className="font-semibold text-[#344054]">
              Chi tiết điểm cần khắc phục
            </label>
            <textarea
              rows={3}
              required
              value={reasonText}
              onChange={(e) => setReasonText(e.target.value)}
              placeholder="Mô tả cụ thể lỗi sai so với hợp đồng hoặc chi tiết cần sửa..."
              className="mt-1 w-full resize-none rounded-lg border border-[#D0D5DD] px-3 py-2 text-xs text-[#111318] outline-none focus:border-[#111318]"
            />
          </div>

          {err && <p className="font-medium text-[#D92D20]">{err}</p>}
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#D0D5DD] px-3.5 py-2 text-xs font-medium text-[#344054]"
          >
            Đóng
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#111318] px-4 py-2 text-xs font-semibold text-white hover:bg-[#262932] disabled:opacity-50"
          >
            {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>Gửi yêu cầu & Tạm khóa thanh toán</span>
          </button>
        </div>
      </form>
    </div>
  );
}

interface FormalDisputeModalProps {
  open: boolean;
  roomCode: string;
  roomToken: string;
  onClose: () => void;
  onDisputed: () => Promise<void>;
}

export function FormalDisputeModal({
  open,
  roomCode,
  roomToken,
  onClose,
  onDisputed,
}: FormalDisputeModalProps) {
  const [reasonText, setReasonText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [err, setErr] = useState('');

  if (!open) return null;

  const handleExportDossier = async () => {
    setExporting(true);
    setErr('');
    try {
      const dossier = await apiFetch(
        `/api/public/rooms/${roomCode}/dispute-dossier`,
        { headers: { 'x-room-token': roomToken } },
      );
      const blob = new Blob([JSON.stringify(dossier, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `pactvault-bang-chung-sha256-phong-${roomCode}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (error: any) {
      setErr(error.message || 'Không thể xuất hồ sơ bằng chứng');
    } finally {
      setExporting(false);
    }
  };

  const handleOpenDispute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (reasonText.trim().length < 10) {
      setErr('Vui lòng ghi rõ lý do khiếu nại sai phạm (tối thiểu 10 ký tự)');
      return;
    }
    setSubmitting(true);
    setErr('');
    try {
      await apiFetch(`/api/public/rooms/${roomCode}/disputes`, {
        method: 'POST',
        headers: { 'x-room-token': roomToken },
        body: JSON.stringify({ reasonText: reasonText.trim() }),
      });
      setReasonText('');
      await onDisputed();
      onClose();
    } catch (error: any) {
      setErr(error.message || 'Không thể gửi khiếu nại');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-[#EAECF0] bg-white p-6 shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-[#F2F4F7] pb-3.5">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-[#D92D20]" />
            <h3 className="text-sm font-bold text-[#111318]">
              Bảo vệ Khách hàng & Hồ sơ Bằng chứng SHA-256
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

        <div className="mt-4 space-y-4 text-xs">
          <div className="rounded-xl border border-[#EAECF0] bg-[#F9FAFB] p-3.5">
            <p className="font-semibold text-[#111318]">
              Tải Hồ sơ Bằng chứng Giao dịch Điện tử (SHA-256)
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-[#667085]">
              Bao gồm toàn bộ hợp đồng các phiên bản, lịch sử hội thoại, mã băm SHA-256 của các tệp đã giao và biên lai thanh toán.
            </p>
            <button
              type="button"
              onClick={handleExportDossier}
              disabled={exporting}
              className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg border border-[#D0D5DD] bg-white px-3 py-1.5 text-xs font-semibold text-[#111318] hover:bg-[#F2F4F7]"
            >
              {exporting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              <span>Tải hồ sơ bằng chứng (.JSON)</span>
            </button>
          </div>

          <form onSubmit={handleOpenDispute} className="space-y-3">
            <div className="flex items-start gap-2 rounded-lg bg-[#FEF3F2] p-2.5 text-[11px] text-[#B42318]">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                Mở khiếu nại chính thức sẽ đóng băng phòng giao dịch này và ghi nhận cảnh báo uy tín lên hồ sơ Chủ phòng cho đến khi được khắc phục.
              </span>
            </div>

            <textarea
              rows={3}
              value={reasonText}
              onChange={(e) => setReasonText(e.target.value)}
              placeholder="Mô tả hành vi giao sai sản phẩm, tệp rỗng hoặc vi phạm thỏa thuận..."
              className="w-full resize-none rounded-lg border border-[#D0D5DD] px-3 py-2 text-xs text-[#111318] outline-none focus:border-[#D92D20]"
            />

            {err && <p className="font-medium text-[#D92D20]">{err}</p>}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-[#D0D5DD] px-3.5 py-2 text-xs font-medium text-[#344054]"
              >
                Đóng
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#D92D20] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B42318] disabled:opacity-50"
              >
                {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Gửi khiếu nại & Đóng băng phòng</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
