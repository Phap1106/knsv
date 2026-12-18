'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Eye, Loader2, Lock, Search, X } from 'lucide-react';
import { apiFetch } from '@/lib/http';

interface ShieldLoupeModalProps {
  open: boolean;
  onClose: () => void;
  roomCode?: string;
  roomToken?: string | null;
  file: any | null;
}

export default function ShieldLoupeModal({
  open,
  onClose,
  roomCode,
  roomToken,
  file,
}: ShieldLoupeModalProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [tilesMeta, setTilesMeta] = useState<any>(null);
  const [loadingTiles, setLoadingTiles] = useState(false);
  const [loupeLoading, setLoupeLoading] = useState(false);
  const [loupePatch, setLoupePatch] = useState<any>(null);
  const [loupeErr, setLoupeErr] = useState('');

  useEffect(() => {
    if (!open || !file || !roomCode || file.fileKind !== 'IMAGE') return;
    let cancelled = false;
    setLoadingTiles(true);
    setLoupePatch(null);
    setLoupeErr('');

    apiFetch<any>(
      `/api/public/rooms/${roomCode}/files/${file.id}/shield-tiles`,
      {
        headers: roomToken ? { 'x-room-token': roomToken } : {},
      },
    )
      .then((res) => {
        if (!cancelled) setTilesMeta(res);
      })
      .catch((err: any) => {
        if (!cancelled) setLoupeErr(err.message || 'Không thể tải bản xem trước');
      })
      .finally(() => {
        if (!cancelled) setLoadingTiles(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, file, roomCode, roomToken]);

  useEffect(() => {
    if (!tilesMeta || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const img = new Image();
    img.onload = () => {
      const { gridCols, tileWidth, tileHeight, canvasWidth, canvasHeight, tileOrder } =
        tilesMeta;
      canvas.width = canvasWidth;
      canvas.height = canvasHeight;

      for (let scrambledPos = 0; scrambledPos < tileOrder.length; scrambledPos++) {
        const origIdx = tileOrder[scrambledPos];
        const srcCol = scrambledPos % gridCols;
        const srcRow = Math.floor(scrambledPos / gridCols);
        const dstCol = origIdx % gridCols;
        const dstRow = Math.floor(origIdx / gridCols);

        ctx.drawImage(
          img,
          srcCol * tileWidth,
          srcRow * tileHeight,
          tileWidth,
          tileHeight,
          dstCol * tileWidth,
          dstRow * tileHeight,
          tileWidth,
          tileHeight,
        );
      }
    };
    img.src = tilesMeta.scrambledDataUrl;
  }, [tilesMeta]);

  if (!open || !file) return null;

  const handleCanvasClick = async (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!roomCode || !canvasRef.current || loupeLoading) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const nx = Math.max(0.05, Math.min(0.95, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0.05, Math.min(0.95, (e.clientY - rect.top) / rect.height));

    setLoupeLoading(true);
    setLoupeErr('');
    try {
      const res = await apiFetch<any>(
        `/api/public/rooms/${roomCode}/files/${file.id}/loupe`,
        {
          method: 'POST',
          headers: roomToken ? { 'x-room-token': roomToken } : {},
          body: JSON.stringify({ nx, ny }),
        },
      );
      setLoupePatch(res);
    } catch (err: any) {
      setLoupeErr(err.message || 'Đã đạt giới hạn 5 vùng kiểm tra trên tệp này.');
    } finally {
      setLoupeLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Kiểm tra độ nét gốc 1:1"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#111318]/55 p-4 backdrop-blur-[2px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-[#EAECF0] bg-white text-[#111318] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[#EAECF0] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Search className="h-4 w-4 text-[#111318]" />
            <span className="text-sm font-semibold text-[#111318]">
              Kiểm tra độ nét gốc 1:1
            </span>
            <span className="truncate font-mono text-xs text-[#667085]">
              · {file.fileName}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cửa sổ kiểm tra độ nét"
            title="Đóng"
            className="rounded-md p-1 text-[#667085] hover:bg-[#F2F4F7] hover:text-[#111318]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid flex-1 gap-5 overflow-y-auto p-5 md:grid-cols-[1.35fr_0.85fr]">
          <div
            onContextMenu={(e) => e.preventDefault()}
            className="flex flex-col items-center justify-center rounded-lg border border-[#EAECF0] bg-[#F8F9FB] p-3"
          >
            {loadingTiles ? (
              <div className="flex items-center gap-2 py-20 text-xs text-[#667085]">
                <Loader2 className="h-4 w-4 animate-spin text-[#111318]" />
                <span>Đang tải bản xem trước bảo mật...</span>
              </div>
            ) : (
              <>
                <canvas
                  ref={canvasRef}
                  onClick={handleCanvasClick}
                  title="Chạm vào vị trí bất kỳ trên ảnh để soi nét gốc 1:1"
                  className="max-h-[48vh] w-auto max-w-full cursor-crosshair rounded-md border border-[#EAECF0]"
                />
                <p className="mt-2.5 inline-flex items-center gap-1.5 text-[11px] text-[#667085]">
                  <Eye className="h-3.5 w-3.5 text-[#667085]" />
                  <span>Chạm vào vị trí bất kỳ trên ảnh để kiểm tra điểm ảnh gốc 1:1</span>
                </p>
              </>
            )}
          </div>

          <div className="flex flex-col justify-between rounded-lg border border-[#EAECF0] bg-white p-4 text-xs">
            <div className="space-y-3">
              <div className="flex items-center justify-between border-b border-[#EAECF0] pb-2.5">
                <span className="font-semibold text-[#111318]">Mẫu điểm ảnh 1:1</span>
                <span className="rounded bg-[#F2F4F7] px-2 py-0.5 font-mono text-[10.5px] font-medium text-[#344054]">
                  {loupePatch
                    ? `${loupePatch.probesUsed}/${loupePatch.maxProbes} điểm (${loupePatch.exposedAreaPercent}%)`
                    : 'Tối đa 5 điểm (< 8%)'}
                </span>
              </div>

              {loupeErr && (
                <div className="rounded-md border border-[#EAECF0] bg-[#F8F9FB] p-2.5 text-[11.5px] leading-relaxed text-[#475467]">
                  {loupeErr}
                </div>
              )}

              <div className="flex min-h-[185px] flex-col items-center justify-center rounded-lg border border-[#EAECF0] bg-[#F8F9FB] p-3">
                {loupeLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin text-[#111318]" />
                ) : loupePatch?.loupeDataUrl ? (
                  <>
                    <img
                      src={loupePatch.loupeDataUrl}
                      alt="1:1 Micro Loupe"
                      onContextMenu={(e) => e.preventDefault()}
                      className="protected-preview-img h-40 w-40 rounded-md border border-[#D0D5DD] object-contain"
                    />
                    <span className="mt-2 font-mono text-[11px] text-[#475467]">
                      {loupePatch.patchWidth}×{loupePatch.patchHeight}px · Gốc{' '}
                      {loupePatch.originalWidth}×{loupePatch.originalHeight}px
                    </span>
                  </>
                ) : (
                  <p className="px-3 text-center text-[11.5px] leading-relaxed text-[#667085]">
                    Chọn một điểm trên ảnh bên trái để trích xuất vùng điểm ảnh gốc không đóng dấu.
                  </p>
                )}
              </div>
            </div>

            <div className="mt-4 border-t border-[#EAECF0] pt-3 text-[11px] leading-relaxed text-[#667085]">
              <p className="flex items-center gap-1.5 font-medium text-[#111318]">
                <Lock className="h-3 w-3 text-[#667085]" />
                <span>Bảo vệ tệp bàn giao</span>
              </p>
              <p className="mt-0.5">
                Ảnh tổng quan được phân mảnh chống sao chép; vùng kiểm tra 1:1 giới hạn dưới 8% diện tích tới khi hoàn tất thanh toán.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
