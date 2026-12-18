'use client';

import React, { useRef, useState } from 'react';
import { CheckCircle2, ImagePlus, Loader2, ShieldCheck, Upload } from 'lucide-react';
import { API_BASE, apiFetch } from '@/lib/http';
import { updateCachedUser } from '@/lib/session';
import { UserProfile } from '@/lib/types';

interface CustomQrUploaderProps {
  profile: UserProfile | null;
  paymentQrMode: 'DYNAMIC_VIETQR' | 'UPLOADED_QR';
  onChangeMode: (mode: 'DYNAMIC_VIETQR' | 'UPLOADED_QR') => void;
  onProfileUpdated: (updated: UserProfile) => void;
}

export default function CustomQrUploader({
  profile,
  paymentQrMode,
  onChangeMode,
  onProfileUpdated,
}: CustomQrUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadNotice, setUploadNotice] = useState('');
  const [uploadErr, setUploadErr] = useState('');

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadErr('');
    setUploadNotice('');
    try {
      const formData = new FormData();
      formData.append('file', file);
      const updated = await apiFetch<UserProfile>('/api/users/me/qr-image', {
        method: 'POST',
        body: formData,
      });
      onProfileUpdated(updated);
      onChangeMode(updated.paymentQrMode || 'UPLOADED_QR');
      updateCachedUser(updated);
      setUploadNotice(
        'Đã tải ảnh QR cá nhân lên thành công (đã tự động xóa siêu dữ liệu GPS/EXIF).',
      );
    } catch (err: any) {
      setUploadErr(err.message || 'Không thể tải ảnh QR lên.');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const uploadedQrSrc = profile?.customQrUrl
    ? `${API_BASE}${profile.customQrUrl}`
    : null;

  return (
    <div className="space-y-4 border-b border-lp-line pb-7">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-mono text-[10.5px] font-bold uppercase tracking-[0.18em] text-lp-muted">
            HYBRID VIETQR · EXIF SANITIZED
          </p>
          <h2 className="mt-1 font-serif text-xl font-semibold text-lp-ink">
            Chế độ Mã QR nhận thanh toán nhanh
          </h2>
          <p className="mt-1 text-xs text-lp-muted">
            Tải lên ảnh QR cá nhân (Ngân hàng, MoMo, ZaloPay) hoặc dùng VietQR tự điền sẵn số tiền.
          </p>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-lp-subtle px-3 py-1 text-[11px] font-semibold text-lp-success ring-1 ring-lp-line">
          <ShieldCheck className="h-3.5 w-3.5" />
          Tự xóa EXIF/GPS bảo mật
        </span>
      </div>

      <div className="grid gap-2.5 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => onChangeMode('UPLOADED_QR')}
          className={`rounded-xl border p-3.5 text-left transition ${
            paymentQrMode === 'UPLOADED_QR'
              ? 'border-[#141413] bg-[#FAF9F6]'
              : 'border-[#E5E2DA] bg-white hover:bg-[#FAF9F6]'
          }`}
        >
          <p className="text-xs font-bold text-[#141413]">
            Ưu tiên Ảnh QR tự tải lên
          </p>
          <p className="mt-1 text-[11.5px] leading-relaxed text-[#6E6B63]">
            Hiển thị chính xác ảnh QR Ngân hàng / Ví điện tử bạn tải lên kèm nút chép nhanh số tiền & mã phòng.
          </p>
        </button>

        <button
          type="button"
          onClick={() => onChangeMode('DYNAMIC_VIETQR')}
          className={`rounded-xl border p-3.5 text-left transition ${
            paymentQrMode === 'DYNAMIC_VIETQR'
              ? 'border-[#141413] bg-[#FAF9F6]'
              : 'border-[#E5E2DA] bg-white hover:bg-[#FAF9F6]'
          }`}
        >
          <p className="text-xs font-bold text-[#141413]">
            Ưu tiên VietQR động tự điền tiền
          </p>
          <p className="mt-1 text-[11.5px] leading-relaxed text-[#6E6B63]">
            Tự sinh mã NAPAS theo STK bên dưới (tự dự phòng sang Ảnh QR tải lên nếu VietQR lỗi mạng).
          </p>
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-4 rounded-xl border border-dashed border-[#D2CEC3] bg-[#FAF9F6] p-4">
        {uploadedQrSrc ? (
          <div className="shrink-0 rounded-xl border border-[#E5E2DA] bg-white p-2">
            <img
              src={uploadedQrSrc}
              alt="Ảnh QR cá nhân"
              className="h-28 w-28 object-contain"
            />
          </div>
        ) : (
          <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-xl border border-[#E5E2DA] bg-white text-[#98A2B3]">
            <ImagePlus className="h-7 w-7" />
          </div>
        )}

        <div className="min-w-[200px] flex-1 space-y-2">
          <p className="text-xs font-semibold text-[#141413]">
            {uploadedQrSrc
              ? 'Đã có ảnh QR thanh toán cá nhân'
              : 'Chưa tải lên ảnh QR cá nhân'}
          </p>
          <p className="text-[11.5px] leading-relaxed text-[#6E6B63]">
            Hỗ trợ PNG, JPG, WEBP (tối đa 5MB). Hệ thống chuẩn hóa sang WebP sắc nét và loại bỏ toàn bộ metadata thiết bị cá nhân.
          </p>
          <input
            ref={inputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#141413] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#2B2A27] disabled:opacity-50"
          >
            {uploading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Upload className="h-3.5 w-3.5" />
            )}
            <span>{uploadedQrSrc ? 'Đổi ảnh QR khác' : 'Tải ảnh QR cá nhân lên'}</span>
          </button>
        </div>
      </div>

      {uploadNotice && (
        <div className="flex items-center gap-2 rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] px-3.5 py-2.5 text-xs font-medium text-[#15803D]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{uploadNotice}</span>
        </div>
      )}

      {uploadErr && (
        <p className="text-xs font-medium text-[#D92D20]">{uploadErr}</p>
      )}
    </div>
  );
}
