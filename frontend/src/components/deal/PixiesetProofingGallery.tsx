'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  Download,
  Heart,
  Loader2,
  Maximize2,
  SearchCheck,
} from 'lucide-react';
import { formatKilobytes } from '@/lib/format';
import {
  resolveAssetUrl,
  triggerSignedOriginalDownload,
} from '@/lib/deal-ui.util';
import FrameIoStudioModal from './FrameIoStudioModal';
import ShieldLoupeModal from './ShieldLoupeModal';

interface PixiesetProofingGalleryProps {
  files: any[];
  viewerRole: 'CLIENT' | 'OWNER';
  roomCode?: string;
  roomToken?: string | null;
  isUnlocked?: boolean;
  previewAcceptedAt?: string | null;
  deliverableCompletenessHint?: string | null;
  disputes?: any[];
  onRefreshed?: () => Promise<void> | void;
}

export default function PixiesetProofingGallery({
  files,
  viewerRole,
  roomCode,
  roomToken,
  isUnlocked = false,
  previewAcceptedAt,
  deliverableCompletenessHint,
  disputes = [],
  onRefreshed,
}: PixiesetProofingGalleryProps) {
  const [globalCropOn, setGlobalCropOn] = useState(false);
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [studioOpenIndex, setStudioOpenIndex] = useState<number | null>(null);
  const [shieldLoupeFile, setShieldLoupeFile] = useState<any | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const hasAnyCrop = files.some((f) => Boolean(f.cropSampleUrl));

  const toggleFavorite = (id: string) => {
    setFavoriteIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handleDownloadOriginal = async (fileId: string) => {
    if (!roomCode) return;
    setDownloadingId(fileId);
    try {
      await triggerSignedOriginalDownload(roomCode, fileId, roomToken);
    } catch (err: any) {
      alert(err.message || 'Vui lòng hoàn tất thanh toán để tải tệp gốc.');
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div>
      <ShieldLoupeModal
        open={Boolean(shieldLoupeFile)}
        file={shieldLoupeFile}
        roomCode={roomCode}
        roomToken={roomToken}
        onClose={() => setShieldLoupeFile(null)}
      />
      <FrameIoStudioModal
        open={studioOpenIndex !== null}
        files={files}
        initialIndex={studioOpenIndex ?? 0}
        roomCode={roomCode}
        roomToken={roomToken}
        viewerRole={viewerRole}
        isUnlocked={isUnlocked}
        previewAcceptedAt={previewAcceptedAt}
        disputes={disputes}
        onClose={() => setStudioOpenIndex(null)}
        onRefreshed={onRefreshed}
      />

      {/* Pixieset Online Proofing Header + Clean Unified Controls */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-mono text-[10.5px] font-medium uppercase tracking-[0.14em] text-[#667085]">
            ONLINE PROOFING · KIỂM ĐỊNH TỆP THẬT
          </p>
          <h3 className="mt-1 text-base font-bold tracking-tight text-[#111318]">
            Nghiệm thu sản phẩm bàn giao ({files.length})
          </h3>
        </div>

        {files.length > 0 && (
          <div className="flex flex-wrap items-center gap-2.5">
            {hasAnyCrop && (
              <button
                type="button"
                onClick={() => setGlobalCropOn((v) => !v)}
                className="inline-flex items-center gap-2 rounded-md border border-[#EAECF0] bg-white px-3 py-1.5 text-xs font-semibold text-[#111318] transition hover:border-[#18B89A]"
              >
                <span
                  className={`relative inline-flex h-4 w-7 items-center rounded-full transition ${
                    globalCropOn ? 'bg-[#18B89A]' : 'bg-[#D0D5DD]'
                  }`}
                >
                  <span
                    className={`inline-block h-3 w-3 transform rounded-full bg-white transition ${
                      globalCropOn ? 'translate-x-3.5' : 'translate-x-0.5'
                    }`}
                  />
                </span>
                <span>Soi nét 1:1: {globalCropOn ? 'Bật' : 'Tắt'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setStudioOpenIndex(0)}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#111318] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#262932]"
            >
              <Maximize2 className="h-3.5 w-3.5 text-white" />
              <span>Studio Soi Nét &amp; Góp Ý</span>
            </button>
          </div>
        )}
      </div>

      {deliverableCompletenessHint && (
        <div className="mt-3 flex items-start gap-2 border-l-2 border-[#F59E0B] bg-[#FFFBEB] px-3.5 py-2.5 text-xs text-[#B45309]">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{deliverableCompletenessHint}</span>
        </div>
      )}

      {files.length === 0 ? (
        <p className="mt-3 text-xs leading-relaxed text-[#667085]">
          Khi đơn vị thực hiện tải sản phẩm lên, lưới ảnh xem trước chống sao chép cùng mẫu soi nét gốc 1:1 và cửa sổ Studio Review sẽ hiển thị tại đây.
        </p>
      ) : (
        <div className="mt-4">
          <div className="mb-3 flex items-center justify-between text-xs text-[#667085]">
            <span>Bấm vào ảnh bất kỳ để mở chế độ Studio Dark-Mode</span>
            <span className="inline-flex items-center gap-1 font-medium text-[#111318]">
              <Heart
                className={`h-3.5 w-3.5 ${
                  favoriteIds.length > 0
                    ? 'fill-[#18B89A] text-[#18B89A]'
                    : 'text-[#98A2B3]'
                }`}
              />
              <span>
                Đã đánh dấu đạt ({favoriteIds.length}/{files.length})
              </span>
            </span>
          </div>

          {/* Open Frameless Proofing Grid (Zero Heavy Card Borders) */}
          <div className="grid gap-5 sm:grid-cols-2">
            {files.map((file, idx) => {
              const meta = file.technicalMeta;
              const isFav = favoriteIds.includes(file.id);
              const isZip =
                String(file.fileName || '').toLowerCase().endsWith('.zip') ||
                meta?.zipFileCount !== undefined;
              const activeSrc = resolveAssetUrl(
                globalCropOn && file.cropSampleUrl
                  ? file.cropSampleUrl
                  : file.previewUrl,
              );

              return (
                <div
                  key={file.id}
                  onContextMenu={(e) => !isUnlocked && e.preventDefault()}
                  className="group"
                >
                  <div className="relative aspect-[16/10] overflow-hidden rounded-md bg-[#F2F4F7]">
                    {activeSrc && (
                      <img
                        src={activeSrc}
                        alt={file.fileName}
                        onClick={() => setStudioOpenIndex(idx)}
                        className="protected-preview-img h-full w-full cursor-zoom-in object-cover transition duration-300 group-hover:scale-[1.015]"
                      />
                    )}

                    {globalCropOn && file.cropSampleUrl ? (
                      <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-xs bg-[#18B89A] px-2 py-0.5 font-mono text-[10.5px] font-bold text-white">
                        <SearchCheck className="h-3 w-3" />
                        Nét gốc 1:1
                      </span>
                    ) : meta?.width && meta?.height ? (
                      <span className="absolute left-2 top-2 rounded-xs bg-black/70 px-2 py-0.5 font-mono text-[10.5px] font-semibold text-white">
                        {meta.width}×{meta.height}px
                      </span>
                    ) : null}

                    <button
                      type="button"
                      onClick={() => toggleFavorite(file.id)}
                      title="Đánh dấu sản phẩm ưng ý"
                      className="absolute right-2 top-2 rounded-xs bg-black/55 p-1.5 text-white transition hover:bg-black/80"
                    >
                      <Heart
                        className={`h-3.5 w-3.5 ${
                          isFav ? 'fill-[#18B89A] text-[#18B89A]' : ''
                        }`}
                      />
                    </button>

                    <button
                      type="button"
                      onClick={() => setStudioOpenIndex(idx)}
                      className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-xs bg-black/75 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-black"
                    >
                      <Maximize2 className="h-3 w-3 text-white" />
                      <span>Soi Studio</span>
                    </button>

                    {!isUnlocked && file.fileKind === 'IMAGE' && (
                      <button
                        type="button"
                        onClick={() => setShieldLoupeFile(file)}
                        className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-xs bg-black/75 px-2 py-1 text-[10.5px] font-medium text-white transition hover:bg-black"
                      >
                        <SearchCheck className="h-3 w-3 text-white" />
                        <span>Kính lúp 1:1</span>
                      </button>
                    )}
                  </div>

                  <div className="mt-2 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-semibold text-[#111318]">
                        {file.fileName}
                      </span>
                      <span className="shrink-0 font-mono text-[11px] text-[#667085]">
                        {formatKilobytes(file.fileSizeBytes)}
                      </span>
                    </div>

                    {isZip && meta && (
                      <div className="flex items-center justify-between text-[11px] text-[#475467]">
                        <span className="inline-flex items-center gap-1 font-medium">
                          <Archive className="h-3.5 w-3.5 text-[#16A394]" />
                          Gói ZIP ({meta.zipFileCount || 0} tệp)
                        </span>
                        {meta.isSuspiciousEmptyArchive || meta.hasZeroByteFile ? (
                          <span className="font-semibold text-[#DC2626]">
                            Cảnh báo 0KB
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 font-semibold text-[#15803D]">
                            <CheckCircle2 className="h-3 w-3" />
                            Hợp lệ
                          </span>
                        )}
                      </div>
                    )}

                    {isUnlocked && viewerRole === 'CLIENT' && (
                      <button
                        type="button"
                        onClick={() => handleDownloadOriginal(file.id)}
                        disabled={downloadingId === file.id}
                        className="flex w-full items-center justify-center gap-1.5 rounded-md bg-[#111318] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#262932] disabled:opacity-50"
                      >
                        {downloadingId === file.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Download className="h-3.5 w-3.5" />
                        )}
                        <span>Tải tệp gốc chất lượng cao</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
