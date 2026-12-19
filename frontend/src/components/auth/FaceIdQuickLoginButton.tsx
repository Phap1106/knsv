'use client';

import React, { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, Lock, ScanFace } from 'lucide-react';
import { authenticateWithNativeDeviceFaceId } from '@/lib/faceid-api.util';
import {
  detectDeviceBiometricSupport,
  DeviceBiometricCapability,
  FaceIdActorRole,
  getLocalPasskeyHints,
  LocalPasskeyHint,
} from '@/lib/faceid-crypto-store';

interface FaceIdQuickLoginButtonProps {
  role: FaceIdActorRole;
  roomCode?: string;
  onVerifiedOwner?: (res: { accessToken: string; user: any }) => void;
  onVerifiedClient?: (res: {
    roomCode: string;
    roomAccessToken: string;
    displayName: string;
    participantKey: string;
  }) => void;
}

/**
 * Nút mở khóa nhanh bằng Face ID / Sinh trắc học sẵn có của thiết bị:
 * - Với Khách hàng tại link phòng `/room/[code]`: CHỈ xuất hiện sau khi khách đã từng nhập đúng PIN của CHÍNH phòng đó và bật Face ID (Bước 1 bắt buộc nhập PIN lần đầu, tuyệt đối không dùng chéo khóa phòng khác).
 * - Với Khách hàng tại sảnh `/room`: Nếu khách tham gia nhiều phòng đã bật Face ID, hiển thị tách biệt từng phòng để chọn mở đúng phòng.
 */
export default function FaceIdQuickLoginButton({
  role,
  roomCode,
  onVerifiedOwner,
  onVerifiedClient,
}: FaceIdQuickLoginButtonProps) {
  const [capability, setCapability] =
    useState<DeviceBiometricCapability | null>(null);
  const [hints, setHints] = useState<LocalPasskeyHint[]>([]);
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    const relevantHints =
      role === 'CLIENT'
        ? roomCode
          ? getLocalPasskeyHints('CLIENT', roomCode)
          : getLocalPasskeyHints('CLIENT')
        : getLocalPasskeyHints('OWNER');
    setHints(relevantHints);
    detectDeviceBiometricSupport().then(setCapability);
  }, [role, roomCode]);

  if (!capability?.hasBuiltInBiometric) return null;

  // Bảo mật Bước 1 cho Khách hàng: Nếu phòng này (hoặc thiết bị này) chưa từng nhập PIN & bật Face ID thì bắt buộc nhập mã phòng/PIN trước
  if (role === 'CLIENT' && hints.length === 0) {
    return null;
  }

  const handleTriggerOwner = async () => {
    setErrorMsg('');
    setVerifyingId('OWNER');
    try {
      const res = await authenticateWithNativeDeviceFaceId({ role: 'OWNER' });
      onVerifiedOwner?.(res);
    } catch (err: any) {
      setErrorMsg(
        err?.message || 'Không thể đăng nhập bằng Face ID của thiết bị.',
      );
    } finally {
      setVerifyingId(null);
    }
  };

  const handleTriggerClientRoom = async (hint: LocalPasskeyHint) => {
    if (!hint.roomCode) return;
    setErrorMsg('');
    setVerifyingId(hint.webauthnCredentialId);
    try {
      const res = await authenticateWithNativeDeviceFaceId({
        role: 'CLIENT',
        expectedRoomCode: hint.roomCode,
        specificWebauthnCredId: hint.webauthnCredentialId,
      });
      onVerifiedClient?.(res);
    } catch (err: any) {
      setErrorMsg(
        err?.message ||
          `Không thể mở Phòng #${hint.roomCode} bằng Face ID thiết bị.`,
      );
    } finally {
      setVerifyingId(null);
    }
  };

  return (
    <div className="mt-4">
      <div className="relative flex items-center py-1">
        <div className="flex-grow border-t border-[#d8e3f0]" />
        <span className="mx-3 shrink-0 text-[11.5px] font-medium text-[#687e9b]">
          {role === 'CLIENT' && hints.length > 1
            ? `chọn phòng đã bật ${capability.biometricLabel} trên máy này`
            : `hoặc mở nhanh bằng ${capability.biometricLabel} thiết bị`}
        </span>
        <div className="flex-grow border-t border-[#d8e3f0]" />
      </div>

      {role === 'OWNER' ? (
        <button
          type="button"
          disabled={Boolean(verifyingId)}
          onClick={handleTriggerOwner}
          className="mt-2.5 flex w-full items-center justify-between gap-2 rounded-[12px] border border-[#cedbeb] bg-[#f2f8ff] px-4 py-3 text-left text-xs font-semibold text-[#10284b] transition hover:border-[#2375ef] hover:bg-[#eaf4ff] disabled:opacity-60"
        >
          <span className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#1464df] text-white shadow-xs">
              {verifyingId === 'OWNER' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ScanFace className="h-4 w-4" />
              )}
            </span>
            <span className="min-w-0">
              <span className="block truncate text-[13px] font-semibold text-[#1E3A8A]">
                Đăng nhập nhanh bằng {capability.biometricLabel}
              </span>
              <span className="block truncate text-[11px] font-normal text-[#3B82F6]">
                {hints[0]
                  ? `Đã liên kết: ${hints[0].displayLabel}`
                  : 'Xác thực trực tiếp trên máy · Không lưu dữ liệu khuôn mặt'}
              </span>
            </span>
          </span>
          {hints[0] && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[10.5px] font-semibold text-[#15803D]">
              <CheckCircle2 className="h-3 w-3" />
              Sẵn sàng
            </span>
          )}
        </button>
      ) : (
        <div className="mt-2.5 space-y-2">
          {hints.map((hint) => {
            const isBusy = verifyingId === hint.webauthnCredentialId;
            return (
              <button
                key={hint.webauthnCredentialId}
                type="button"
                disabled={Boolean(verifyingId)}
                onClick={() => handleTriggerClientRoom(hint)}
                className="flex w-full items-center justify-between gap-2 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF]/85 px-3.5 py-2.5 text-left text-xs font-semibold text-[#1E3A8A] transition hover:border-[#93C5FD] hover:bg-[#DBEAFE]/80 disabled:opacity-60"
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#1D4ED8] text-white shadow-xs">
                    {isBusy ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <ScanFace className="h-4 w-4" />
                    )}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-[12.5px] font-semibold text-[#1E3A8A]">
                      Mở Phòng #{hint.roomCode} bằng {capability.biometricLabel}
                    </span>
                    <span className="flex items-center gap-1 truncate text-[11px] font-normal text-[#3B82F6]">
                      <Lock className="h-3 w-3 shrink-0" />
                      <span className="truncate">{hint.displayLabel}</span>
                    </span>
                  </span>
                </span>
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#DCFCE7] px-2 py-0.5 font-mono text-[10.5px] font-semibold text-[#15803D]">
                  #{hint.roomCode}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {errorMsg && (
        <p className="mt-2 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2 text-[11.5px] leading-relaxed text-[#92400E]">
          {errorMsg}
        </p>
      )}
    </div>
  );
}
