'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  Download,
  Eye,
  Loader2,
  SearchCheck,
} from 'lucide-react';
import { API_BASE } from '@/lib/http';
import { formatKilobytes } from '@/lib/format';
import { DeliverableTechnicalMeta } from '@/lib/types';

interface DeliverableFileItem {
  id: string;
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  fileKind: string;
  sha256Hash?: string;
  previewUrl: string;
  cropSampleUrl?: string | null;
  technicalMeta?: DeliverableTechnicalMeta | null;
}

interface FileVerificationCardProps {
  file: DeliverableFileItem;
  isUnlocked?: boolean;
  downloading?: boolean;
  onDownloadOriginal?: (fileId: string) => void;
}

export default function FileVerificationCard({
  file,
  isUnlocked = false,
  downloading = false,
  onDownloadOriginal,
}: FileVerificationCardProps) {
  const [viewCrop, setViewCrop] = useState(false);
  const meta = file.technicalMeta;
  const hasCrop = Boolean(file.cropSampleUrl);
  const isZip =
    file.fileName.toLowerCase().endsWith('.zip') ||
    Boolean(meta?.zipFileCount !== undefined);

  const imgSrc =
    viewCrop && file.cropSampleUrl
      ? `${API_BASE}${file.cropSampleUrl}`
      : `${API_BASE}${file.previewUrl}`;

  return (
    <div
      onContextMenu={(e) => !isUnlocked && e.preventDefault()}
      className="overflow-hidden rounded-xl border border-[#EAECF0] bg-white shadow-sm"
    >
      <div className="relative aspect-[16/10] overflow-hidden border-b border-[#EAECF0] bg-[#F9FAFB]">
        <img
          src={imgSrc}
          alt={file.fileName}
          className="protected-preview-img h-full w-full object-cover"
        />

        {meta?.width && meta?.height && (
          <span className="absolute left-2.5 top-2.5 rounded-md bg-black/75 px-2 py-0.5 font-mono text-[10.5px] font-semibold text-white">
            Gốc: {meta.width}×{meta.height}px
          </span>
        )}

        {hasCrop && (
          <button
            type="button"
            onClick={() => setViewCrop((v) => !v)}
            className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-lg bg-[#111318]/90 px-2.5 py-1.5 text-[11px] font-semibold text-white transition hover:bg-[#111318]"
          >
            {viewCrop ? (
              <>
                <Eye className="h-3 w-3" />
                <span>Xem toàn cảnh đóng dấu</span>
              </>
            ) : (
              <>
                <SearchCheck className="h-3 w-3" />
                <span>Soi nét gốc 1:1 (Không mờ)</span>
              </>
            )}
          </button>
        )}
      </div>

      <div className="space-y-2.5 p-3.5 text-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate font-semibold text-[#111318]">
            {file.fileName}
          </span>
          <span className="shrink-0 font-mono text-[11px] text-[#667085]">
            {formatKilobytes(file.fileSizeBytes)}
          </span>
        </div>

        {/* ZIP Archive Manifest Proof */}
        {isZip && meta && (
          <div
            className={`rounded-lg border p-2.5 text-[11px] ${
              meta.isSuspiciousEmptyArchive || meta.hasZeroByteFile
                ? 'border-[#FDA29B] bg-[#FEF3F2] text-[#B42318]'
                : 'border-[#EAECF0] bg-[#F9FAFB] text-[#344054]'
            }`}
          >
            <div className="flex items-center justify-between font-semibold">
              <span className="inline-flex items-center gap-1">
                <Archive className="h-3.5 w-3.5" />
                Kiểm định gói nén ZIP ({meta.zipFileCount || 0} tệp)
              </span>
              {meta.isSuspiciousEmptyArchive || meta.hasZeroByteFile ? (
                <span className="inline-flex items-center gap-1 text-[#D92D20]">
                  <AlertTriangle className="h-3 w-3" />
                  Cảnh báo tệp 0KB
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[#15803D]">
                  <CheckCircle2 className="h-3 w-3" />
                  Hợp lệ
                </span>
              )}
            </div>
            {(meta.zipEntries || []).length > 0 && (
              <ul className="mt-1.5 max-h-20 space-y-0.5 overflow-y-auto font-mono text-[10.5px] text-[#667085]">
                {meta.zipEntries!.slice(0, 5).map((entry, idx) => (
                  <li key={idx} className="flex justify-between gap-2">
                    <span className="truncate">{entry.name}</span>
                    <span className="shrink-0">
                      {formatKilobytes(entry.sizeBytes)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {isUnlocked && onDownloadOriginal && (
          <button
            type="button"
            onClick={() => onDownloadOriginal(file.id)}
            disabled={downloading}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#18B418] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#149E14] disabled:opacity-50"
          >
            {downloading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
            <span>Tải tệp gốc chất lượng 100%</span>
          </button>
        )}
      </div>
    </div>
  );
}
