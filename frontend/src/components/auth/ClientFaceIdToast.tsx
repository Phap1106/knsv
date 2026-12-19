'use client';

import React, { useEffect, useState } from 'react';
import { Check, Loader2, ScanFace, X } from 'lucide-react';
import { apiFetch } from '@/lib/http';
import { linkNativeDeviceFaceId } from '@/lib/faceid-api.util';
import {
  detectDeviceBiometricSupport,
  DeviceBiometricCapability,
  getLocalPasskeyHints,
} from '@/lib/faceid-crypto-store';
import {
  isFloatingDialogSlotActive,
  releaseFloatingDialogSlot,
  requestFloatingDialogSlot,
  subscribeFloatingDialogQueue,
} from '@/lib/ui-dialog-queue.util';

const PIN_TOAST_PREFIX = 'pv_pin_login_toast_';
const FACEID_SLOT_ID = 'client-room-faceid-invite';
export const CLIENT_FACEID_CHANGED_EVENT = 'pv-client-faceid-changed';

export function markRoomPinLoginJustSucceeded(roomCode: string) {
  if (typeof window === 'undefined' || !roomCode) return;
  try {
    sessionStorage.setItem(`${PIN_TOAST_PREFIX}${roomCode}`, '1');
  } catch {
    // ignore storage quota errors
  }
}

export function emitClientFaceIdChanged() {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event(CLIENT_FACEID_CHANGED_EVENT));
}

interface ClientFaceIdToastProps {
  roomCode: string;
  roomToken: string | null;
  guestName: string;
  onOpenSettings: () => void;
}

/**
 * Toast thông báo ngắn gọn phong cách Apple/Homepage xuất hiện ngay sau khi Khách hàng nhập đúng mã PIN vào phòng,
 * gợi ý bật Face ID / Sinh trắc học sẵn có của thiết bị để mở nhanh phòng từ lần sau.
 */
export default function ClientFaceIdToast({
  roomCode,
  roomToken,
  guestName,
  onOpenSettings,
}: ClientFaceIdToastProps) {
  const [capability, setCapability] =
    useState<DeviceBiometricCapability | null>(null);
  const [showInviteToast, setShowInviteToast] = useState(false);
  const [linking, setLinking] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(
    null,
  );
  const [, setQueueTick] = useState(0);

  useEffect(() => {
    return subscribeFloatingDialogQueue(() => setQueueTick((n) => n + 1));
  }, []);

  useEffect(() => {
    if (showInviteToast) {
      requestFloatingDialogSlot(FACEID_SLOT_ID, 'FACEID_PROMPT');
    } else {
      releaseFloatingDialogSlot(FACEID_SLOT_ID);
    }
    return () => {
      releaseFloatingDialogSlot(FACEID_SLOT_ID);
    };
  }, [showInviteToast]);

  const canRenderInviteToast =
    showInviteToast && isFloatingDialogSlotActive(FACEID_SLOT_ID);

  useEffect(() => {
    detectDeviceBiometricSupport().then(setCapability);
  }, []);

  useEffect(() => {
    if (!roomCode || !roomToken || typeof window === 'undefined') return;
    const flagKey = `${PIN_TOAST_PREFIX}${roomCode}`;
    const shouldPrompt = sessionStorage.getItem(flagKey) === '1';
    if (!shouldPrompt) return;

    let active = true;
    const checkNotYetEnrolled = async () => {
      if (getLocalPasskeyHints('CLIENT', roomCode).length > 0) {
        if (active) sessionStorage.removeItem(flagKey);
        return;
      }
      try {
        const serverList = await apiFetch<any[]>(
          `/api/public/rooms/${roomCode}/faceid/credentials`,
          { headers: { 'x-room-token': roomToken } },
        );
        if (Array.isArray(serverList) && serverList.length > 0) {
          if (active) sessionStorage.removeItem(flagKey);
          return;
        }
      } catch {
        // ignore check failure
      }
      if (active) {
        sessionStorage.removeItem(flagKey);
        setShowInviteToast(true);
      }
    };

    checkNotYetEnrolled();
    return () => {
      active = false;
    };
  }, [roomCode, roomToken]);

  useEffect(() => {
    if (!canRenderInviteToast) return;
    const timer = setTimeout(() => setShowInviteToast(false), 14000);
    return () => clearTimeout(timer);
  }, [canRenderInviteToast]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 3600);
    return () => clearTimeout(timer);
  }, [notice]);

  const handleEnableNow = async () => {
    if (!roomToken) return;
    if (!capability?.hasBuiltInBiometric) {
      setShowInviteToast(false);
      setNotice({
        ok: false,
        text: 'Máy chưa bật sẵn Face ID / Windows Hello. Xem chi tiết tại mục Cài đặt.',
      });
      return;
    }

    setLinking(true);
    try {
      await linkNativeDeviceFaceId({
        role: 'CLIENT',
        deviceHint: capability.deviceHint,
        accountName: guestName || `khach-${roomCode}`,
        displayLabel: guestName || `Khách phòng #${roomCode}`,
        roomCode,
        roomToken,
      });
      emitClientFaceIdChanged();
      setShowInviteToast(false);
      setNotice({
        ok: true,
        text: `Đã bật ${capability.biometricLabel} mở nhanh cho Phòng #${roomCode}.`,
      });
    } catch (err: any) {
      setNotice({
        ok: false,
        text: err?.message || 'Đã hủy kích hoạt Face ID.',
      });
    } finally {
      setLinking(false);
    }
  };

  return (
    <>
      {canRenderInviteToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed inset-x-3 bottom-4 z-[85] mx-auto max-w-[360px] rounded-2xl bg-lp-surface/95 p-4 text-lp-ink shadow-[0_18px_45px_-12px_rgba(15,23,42,0.26)] ring-1 ring-lp-line backdrop-blur-md sm:inset-x-auto sm:bottom-5 sm:right-5 sm:mx-0"
        >
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-lp-subtle text-lp-accent ring-1 ring-lp-line">
              <ScanFace className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <p className="text-[13px] font-semibold leading-snug text-lp-ink">
                  Bật Face ID cho Phòng #{roomCode}?
                </p>
                <button
                  type="button"
                  onClick={() => setShowInviteToast(false)}
                  aria-label="Đóng gợi ý Face ID"
                  className="rounded-full p-0.5 text-lp-muted transition hover:bg-lp-hover hover:text-lp-ink"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <p className="mt-0.5 text-xs leading-snug text-lp-muted">
                Mở nhanh phòng này lần sau, không cần nhập lại PIN.
              </p>

              <div className="mt-3 flex items-center gap-2">
                <button
                  type="button"
                  disabled={linking}
                  onClick={handleEnableNow}
                  className="inline-flex items-center gap-1.5 rounded-full bg-lp-ink px-3.5 py-1.5 text-xs font-semibold text-lp-inverse transition hover:bg-lp-ink-hover disabled:opacity-60"
                >
                  {linking && <Loader2 className="h-3 w-3 animate-spin" />}
                  <span>Bật ngay</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowInviteToast(false);
                    onOpenSettings();
                  }}
                  className="rounded-full px-3 py-1.5 text-xs font-semibold text-lp-body ring-1 ring-lp-line transition hover:bg-lp-hover hover:text-lp-ink"
                >
                  Cài đặt
                </button>
                <button
                  type="button"
                  onClick={() => setShowInviteToast(false)}
                  className="px-1.5 py-1 text-xs font-medium text-lp-muted hover:text-lp-ink"
                >
                  Để sau
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="fixed inset-x-3 bottom-4 z-[90] mx-auto flex max-w-[356px] items-center gap-2.5 rounded-full bg-lp-ink px-4 py-2.5 text-xs font-medium text-lp-inverse shadow-lg sm:inset-x-auto sm:bottom-5 sm:right-5 sm:mx-0"
        >
          <Check className="h-3.5 w-3.5 shrink-0 text-lp-go" />
          <span className="flex-1 truncate">{notice.text}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Đóng thông báo"
          >
            <X className="h-3.5 w-3.5 opacity-70" />
          </button>
        </div>
      )}
    </>
  );
}
