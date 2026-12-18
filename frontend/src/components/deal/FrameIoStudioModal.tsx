'use client';

import React, { useState } from 'react';
import {
  Archive,
  CheckCircle2,
  Download,
  Eye,
  Globe,
  Loader2,
  SearchCheck,
  Send,
  X,
} from 'lucide-react';
import { apiFetch } from '@/lib/http';
import { formatKilobytes } from '@/lib/format';
import {
  resolveAssetUrl,
  triggerSignedOriginalDownload,
} from '@/lib/deal-ui.util';

interface FrameIoStudioModalProps {
  open: boolean;
  files: any[];
  initialIndex?: number;
  roomCode?: string;
  roomToken?: string | null;
  viewerRole: 'CLIENT' | 'OWNER';
  isUnlocked?: boolean;
  previewAcceptedAt?: string | null;
  disputes?: any[];
  onClose: () => void;
  onRefreshed?: () => Promise<void> | void;
}

export default function FrameIoStudioModal({
  open,
  files,
  initialIndex = 0,
  roomCode,
  roomToken,
  viewerRole,
  isUnlocked = false,
  previewAcceptedAt,
  disputes = [],
  onClose,
  onRefreshed,
}: FrameIoStudioModalProps) {
  const [activeIndex, setActiveIndex] = useState(initialIndex);
  const [panelTab, setPanelTab] = useState<'comments' | 'fields'>('comments');
  const [zoomMode, setZoomMode] = useState<'split' | 'preview' | 'crop'>('split');
  const [issueType, setIssueType] = useState<
    'WRONG_DELIVERABLE' | 'CLIENT_REFINEMENT'
  >('CLIENT_REFINEMENT');
  const [commentText, setCommentText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [accepting, setAccepting] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [feedbackErr, setFeedbackErr] = useState('');

  if (!open || files.length === 0) return null;
  const file = files[Math.min(activeIndex, files.length - 1)] || files[0];
  const meta = file.technicalMeta;
  const previewSrc = resolveAssetUrl(file.previewUrl);
  const cropSrc = resolveAssetUrl(file.cropSampleUrl);
  const isZip =
    String(file.fileName || '').toLowerCase().endsWith('.zip') ||
    meta?.zipFileCount !== undefined;

  const handleSubmitRevisionNote = async () => {
    if (!roomCode || !roomToken || commentText.trim().length < 5) {
      setFeedbackErr('Vui lòng nhập ghi chú góp ý chi tiết (tối thiểu 5 ký tự).');
      return;
    }
    setFeedbackErr('');
    setSubmitting(true);
    try {
      await apiFetch(`/api/public/rooms/${roomCode}/request-revision`, {
        method: 'POST',
        headers: { 'x-room-token': roomToken },
        body: JSON.stringify({
          issueType,
          reasonText: `[Tệp ${file.fileName}] ${commentText.trim()}`,
        }),
      });
      setCommentText('');
      await onRefreshed?.();
    } catch (err: any) {
      setFeedbackErr(err.message || 'Không thể gửi nhận xét chỉnh sửa');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAcceptInStudio = async () => {
    if (!roomCode || !roomToken) return;
    setAccepting(true);
    try {
      await apiFetch(`/api/public/rooms/${roomCode}/accept-preview`, {
        method: 'POST',
        headers: { 'x-room-token': roomToken },
      });
      await onRefreshed?.();
      onClose();
    } finally {
      setAccepting(false);
    }
  };

  const handleDownload = async () => {
    if (!roomCode) return;
    setDownloading(true);
    try {
      await triggerSignedOriginalDownload(roomCode, file.id, roomToken);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Studio Soi Nét & Góp Ý"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-2.5 backdrop-blur-sm sm:p-6"
    >
      {/* Frame.io Cinema Dark-Mode Studio Window */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex h-[90vh] max-h-[760px] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-[#25283D] bg-[#0B0C14] text-white shadow-2xl"
      >
        {/* Top Studio Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-[#1E2033] bg-[#111320] px-4 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="rounded bg-[#2563EB] px-2 py-0.5 font-mono text-[10.5px] font-bold uppercase text-white">
              Studio Review
            </span>
            <p className="truncate text-xs font-semibold text-white sm:text-sm">
              {file.fileName}
            </p>
            <span className="hidden font-mono text-[11px] text-[#9CA3AF] sm:inline">
              ({formatKilobytes(file.fileSizeBytes)})
            </span>
          </div>

          <div className="flex items-center gap-2">
            {cropSrc && (
              <div className="hidden rounded-lg bg-[#1A1D2E] p-0.5 text-[11px] sm:inline-flex">
                {[
                  ['split', 'Song song 1:1'],
                  ['preview', 'Toàn cảnh'],
                  ['crop', 'Kính lúp 1:1'],
                ].map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setZoomMode(val as any)}
                    className={`rounded-md px-2.5 py-1 font-medium transition ${
                      zoomMode === val
                        ? 'bg-[#2563EB] text-white'
                        : 'text-[#9CA3AF] hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng cửa sổ Studio"
              title="Đóng cửa sổ Studio"
              className="rounded-lg p-1.5 text-[#9CA3AF] hover:bg-[#1E2033] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Asymmetric Split: Cinema Visual Player + Frame.io Comments/Fields Sidebar */}
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto lg:flex-row lg:overflow-hidden">
          {/* Left Player Canvas */}
          <div
            onContextMenu={(e) => !isUnlocked && e.preventDefault()}
            className="flex min-h-0 flex-1 flex-col justify-between bg-[#06070D] p-3.5 sm:p-6"
          >
            {isZip && meta ? (
              <div className="my-auto mx-auto w-full max-w-lg rounded-xl border border-[#25283D] bg-[#121422] p-5">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 text-sm font-bold text-white">
                    <Archive className="h-4 w-4 text-[#6C63FF]" />
                    Cấu trúc ruột gói nén .ZIP ({meta.zipFileCount || 0} tệp)
                  </span>
                  <span className="rounded bg-[#3B3116] px-2 py-0.5 font-mono text-[10.5px] font-semibold text-[#FBBF24]">
                    {meta.isSuspiciousEmptyArchive || meta.hasZeroByteFile
                      ? 'CẢNH BÁO 0KB'
                      : 'VERIFIED'}
                  </span>
                </div>
                <ul className="mt-4 max-h-60 divide-y divide-[#1E2033] overflow-y-auto font-mono text-xs text-[#D1D5DB]">
                  {(meta.zipEntries || []).map((entry: any, idx: number) => (
                    <li key={idx} className="flex justify-between py-2">
                      <span className="truncate">{entry.name}</span>
                      <span className="text-[#9CA3AF]">
                        {formatKilobytes(entry.sizeBytes)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <div
                className={`grid min-h-0 flex-1 items-center gap-3 sm:gap-4 ${
                  cropSrc && zoomMode === 'split' ? 'sm:grid-cols-2' : 'grid-cols-1'
                }`}
              >
                {zoomMode !== 'crop' && previewSrc && (
                  <div className="flex flex-col items-center justify-center rounded-xl border border-[#1E2033] bg-[#0D0F1A] p-2.5">
                    <img
                      src={previewSrc}
                      alt={file.fileName}
                      className="protected-preview-img max-h-[23vh] w-auto object-contain sm:max-h-[42vh]"
                    />
                    <span className="mt-2 inline-flex shrink-0 items-center gap-1 text-center text-[11px] text-[#9CA3AF]">
                      <Eye className="h-3 w-3 shrink-0" />
                      <span>Bản xem trước bảo vệ Watermark</span>
                    </span>
                  </div>
                )}

                {cropSrc && zoomMode !== 'preview' && (
                  <div className="flex flex-col items-center justify-center rounded-xl border border-[#2D314D] bg-[#0D0F1A] p-2.5">
                    <img
                      src={cropSrc}
                      alt="1:1 Pixel Crop"
                      className="protected-preview-img max-h-[23vh] w-auto rounded-lg object-contain ring-1 ring-[#3B82F6]/40 sm:max-h-[42vh]"
                    />
                    <span className="mt-2 inline-flex shrink-0 items-center gap-1 text-center text-[11px] font-semibold text-[#60A5FA]">
                      <SearchCheck className="h-3.5 w-3.5 shrink-0 text-[#22C55E]" />
                      <span>Mẫu soi nét gốc 1:1 (100% Pixel không làm mờ)</span>
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Frame.io Bottom File Switcher Timeline */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#1A1C2B] pt-3 text-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                {files.map((item, i) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveIndex(i)}
                    title={item.fileName}
                    className={`max-w-[220px] truncate rounded-md px-2.5 py-1 font-mono text-[11px] transition ${
                      i === activeIndex
                        ? 'bg-[#2563EB] font-semibold text-white'
                        : 'bg-[#151726] text-[#9CA3AF] hover:text-white'
                    }`}
                  >
                    #{i + 1} {item.fileName}
                  </button>
                ))}
              </div>

              {isUnlocked && viewerRole === 'CLIENT' && (
                <button
                  type="button"
                  onClick={handleDownload}
                  disabled={downloading}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#22C55E] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#16A34A]"
                >
                  {downloading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Download className="h-3.5 w-3.5" />
                  )}
                  <span>Tải tệp gốc 100%</span>
                </button>
              )}
            </div>
          </div>

          {/* Right Frame.io Comments / Fields Panel */}
          <div className="flex w-full shrink-0 flex-col border-t border-[#1E2033] bg-[#151726] lg:w-[330px] lg:border-l lg:border-t-0">
            <div className="grid grid-cols-2 gap-1 border-b border-[#23263B] p-2 text-xs">
              <button
                type="button"
                onClick={() => setPanelTab('comments')}
                className={`rounded-lg py-1.5 font-semibold transition ${
                  panelTab === 'comments'
                    ? 'bg-[#252942] text-white'
                    : 'text-[#9CA3AF] hover:text-white'
                }`}
              >
                Comments ({disputes.length + 1})
              </button>
              <button
                type="button"
                onClick={() => setPanelTab('fields')}
                className={`rounded-lg py-1.5 font-semibold transition ${
                  panelTab === 'fields'
                    ? 'bg-[#252942] text-white'
                    : 'text-[#9CA3AF] hover:text-white'
                }`}
              >
                Fields · Kiểm định
              </button>
            </div>

            {panelTab === 'comments' ? (
              <>
                <div className="flex-1 space-y-2.5 overflow-y-auto p-3.5 text-xs">
                  {/* System Automated Quality Card */}
                  <div className="rounded-xl border border-[#262A42] bg-[#1C1F33] p-3">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-white">
                        PactVault Inspector
                      </span>
                      <span className="inline-flex items-center gap-1 text-[10.5px] text-[#9CA3AF]">
                        #1 <Globe className="h-3 w-3" />
                      </span>
                    </div>
                    <p className="mt-1.5 leading-relaxed text-[#D1D5DB]">
                      <span className="mr-1.5 rounded bg-[#3B3116] px-1.5 py-0.5 font-mono text-[10.5px] font-semibold text-[#FBBF24]">
                        1:1 PROOF
                      </span>
                      {meta?.width && meta?.height
                        ? `Đã xác thực tệp gốc kích thước thật ${meta.width}×${meta.height}px trong két bảo mật.`
                        : 'Đã niêm phong mã băm SHA-256 của tệp gốc trong két bảo mật.'}
                    </p>
                  </div>

                  {disputes.map((d: any, idx: number) => (
                    <div
                      key={d.id || idx}
                      className="rounded-xl border border-[#262A42] bg-[#1C1F33] p-3"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-white">
                          {d.reporterName || 'Khách hàng'}
                        </span>
                        <span className="text-[10.5px] text-[#9CA3AF]">
                          #{idx + 2}
                        </span>
                      </div>
                      <p className="mt-1.5 leading-relaxed text-[#D1D5DB]">
                        <span className="mr-1.5 rounded bg-[#3B3116] px-1.5 py-0.5 font-mono text-[10.5px] font-semibold text-[#FBBF24]">
                          {d.issueType === 'WRONG_DELIVERABLE'
                            ? '0 TRỪ LƯỢT'
                            : 'GÓP Ý SỬA'}
                        </span>
                        {d.reasonText}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Sticky Frame.io Dark Composer for Client */}
                {viewerRole === 'CLIENT' && !isUnlocked && (
                  <div className="space-y-2.5 border-t border-[#23263B] bg-[#111320] p-3.5 text-xs">
                    {feedbackErr && (
                      <p className="text-[11px] text-[#F87171]">{feedbackErr}</p>
                    )}

                    <div className="flex gap-1.5 text-[10.5px]">
                      <button
                        type="button"
                        onClick={() => setIssueType('CLIENT_REFINEMENT')}
                        className={`flex-1 rounded-md py-1 font-medium ${
                          issueType === 'CLIENT_REFINEMENT'
                            ? 'bg-[#1D253B] text-white ring-1 ring-[#3B82F6]'
                            : 'bg-[#191C2E] text-[#9CA3AF]'
                        }`}
                      >
                        Tinh chỉnh thẩm mỹ
                      </button>
                      <button
                        type="button"
                        onClick={() => setIssueType('WRONG_DELIVERABLE')}
                        className={`flex-1 rounded-md py-1 font-medium ${
                          issueType === 'WRONG_DELIVERABLE'
                            ? 'bg-[#3B3116] text-[#FBBF24] ring-1 ring-[#FBBF24]/50'
                            : 'bg-[#191C2E] text-[#9CA3AF]'
                        }`}
                      >
                        Giao sai (0 trừ lượt)
                      </button>
                    </div>

                    <div className="flex items-center gap-2 rounded-lg border border-[#2A2E47] bg-[#181B2C] px-2.5 py-2">
                      <span className="rounded bg-[#3B3116] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#FBBF24]">
                        #{activeIndex + 1}
                      </span>
                      <input
                        type="text"
                        value={commentText}
                        onChange={(e) => setCommentText(e.target.value)}
                        placeholder="Nhập ghi chú chỉnh sửa..."
                        className="min-w-0 flex-1 bg-transparent text-xs text-white outline-none placeholder:text-[#6B7280]"
                      />
                      <button
                        type="button"
                        disabled={submitting || !commentText.trim()}
                        onClick={handleSubmitRevisionNote}
                        className="rounded-md bg-[#2563EB] p-1.5 text-white hover:bg-[#1D4ED8] disabled:opacity-40"
                      >
                        {submitting ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Send className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>

                    {!previewAcceptedAt && (
                      <button
                        type="button"
                        onClick={handleAcceptInStudio}
                        disabled={accepting}
                        className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#22C55E] py-2 text-xs font-semibold text-white hover:bg-[#16A34A]"
                      >
                        {accepting ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        )}
                        <span>Nghiệm thu đạt yêu cầu · Mở QR</span>
                      </button>
                    )}
                  </div>
                )}
              </>
            ) : (
              <div className="space-y-3 p-4 text-xs text-[#D1D5DB]">
                <div className="flex justify-between border-b border-[#23263B] pb-2">
                  <span className="text-[#9CA3AF]">Tên tệp gốc</span>
                  <span className="truncate pl-3 font-mono text-white">
                    {file.fileName}
                  </span>
                </div>
                <div className="flex justify-between border-b border-[#23263B] pb-2">
                  <span className="text-[#9CA3AF]">Dung lượng thật</span>
                  <span className="font-mono text-white">
                    {formatKilobytes(file.fileSizeBytes)}
                  </span>
                </div>
                {meta?.width && meta?.height && (
                  <div className="flex justify-between border-b border-[#23263B] pb-2">
                    <span className="text-[#9CA3AF]">Độ phân giải</span>
                    <span className="font-mono text-[#22C55E]">
                      {meta.width} × {meta.height} px
                    </span>
                  </div>
                )}
                <div className="border-b border-[#23263B] pb-2">
                  <span className="block text-[#9CA3AF]">Mã băm SHA-256</span>
                  <span className="mt-1 block break-all font-mono text-[10.5px] text-[#60A5FA]">
                    {file.sha256Hash || 'Đã niêm phong trong Private Vault'}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
