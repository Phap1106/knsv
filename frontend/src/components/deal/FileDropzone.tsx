'use client';

import React, { useRef, useState } from 'react';
import { Loader2, Upload } from 'lucide-react';

interface FileDropzoneProps {
  onUpload: (file: File) => Promise<void>;
  uploading: boolean;
}

export default function FileDropzone({ onUpload, uploading }: FileDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) await onUpload(file);
  };

  const handleChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      await onUpload(file);
      e.target.value = '';
    }
  };

  return (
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
      <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full border border-[#E5E2DA] bg-white text-[#141413]">
        {uploading ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Upload className="h-4 w-4" />
        )}
      </div>
      <p className="mt-3 text-sm font-medium text-[#141413]">
        {uploading
          ? 'Đang mã hóa vào két lưu trữ & tạo bản xem trước...'
          : 'Tải tệp bàn giao lên phòng (Kéo thả hoặc nhấn để chọn)'}
      </p>
      <p className="mt-1 text-xs text-[#7A766D]">
        Ảnh PNG/JPG/WebP tự động đóng dấu bảo vệ. Video MP4, PDF, ZIP được khóa tệp gốc tới khi khách thanh toán đủ.
      </p>
    </div>
  );
}
