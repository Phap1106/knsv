'use client';

import React, { useRef, useState } from 'react';
import { Loader2, Upload } from 'lucide-react';
import { getCachedUser } from '@/lib/session';

interface FileDropzoneProps {
  onUpload: (file: File) => Promise<void>;
  uploading: boolean;
}

const HARD_MAX_BYTES = 250 * 1024 * 1024;

export default function FileDropzone({ onUpload, uploading }: FileDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const cachedUser = getCachedUser();
  const tier = cachedUser?.planTier || 'FREE';
  const tierPolicyHint =
    tier === 'STUDIO'
      ? 'Gói Studio & Agency: Tối đa 250 MB/tệp (Két 1.5 GB/phòng) • Hỗ trợ Full Source (.PSD, .AI, .FIG, .RAW, .ZIP, .RAR, .MP4, 3D...)'
      : tier === 'PRO'
        ? 'Gói Freelancer Pro: Tối đa 80 MB/tệp (Két 400 MB/phòng) • Hỗ trợ Ảnh, PDF, Office (.DOCX/.XLSX/.PPTX), .ZIP, .SVG & Video .MP4'
        : 'Gói Starter: Tối đa 15 MB/tệp (Két 30 MB/phòng) • Hỗ trợ .JPG, .PNG, .WebP, .PDF, .TXT (Nâng cấp Pro/Studio để gửi .ZIP, Office, Video & File thiết kế)';

  const processSelectedFile = async (file?: File) => {
    if (!file) return;
    setLocalError(null);
    if (file.size <= 0) {
      setLocalError('Tệp rỗng (0 byte). Vui lòng chọn tệp hợp lệ.');
      return;
    }
    if (file.size > HARD_MAX_BYTES) {
      setLocalError(
        `Tệp nặng ${(file.size / (1024 * 1024)).toFixed(1)} MB vượt ngưỡng an toàn tối đa 250 MB/tệp của hệ thống.`,
      );
      return;
    }
    await onUpload(file);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    await processSelectedFile(e.dataTransfer.files?.[0]);
  };

  const handleChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    await processSelectedFile(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-2">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        onClick={() => !uploading && inputRef.current?.click()}
        className={`cursor-pointer rounded-xl border border-dashed p-6 text-center transition ${
          dragging
            ? 'border-[#141413] bg-[#F5F3EE]'
            : 'border-[#D2CEC3] bg-[#FAF9F6] hover:border-[#141413] hover:bg-[#F5F3EE]/60'
        }`}
      >
        <input ref={inputRef} type="file" onChange={handleChange} className="hidden" />
        <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#141413] shadow-2xs">
          {uploading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Upload className="h-4 w-4" />
          )}
        </div>
        <p className="mt-3 text-sm font-medium text-[#141413]">
          {uploading
            ? 'Đang quét dung lượng thực tế, mã hóa vào két & tạo bản xem trước...'
            : 'Tải tệp bàn giao lên phòng (Kéo thả hoặc nhấn để chọn)'}
        </p>
        <p className="mt-1 text-xs text-[#6E6B63]">{tierPolicyHint}</p>
      </div>

      {localError && (
        <p className="rounded-xl bg-[#FEF2F2] px-3.5 py-2 text-xs font-medium text-[#991B1B]">
          {localError}
        </p>
      )}
    </div>
  );
}
