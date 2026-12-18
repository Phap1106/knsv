'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Loader2, Moon, Sun, X } from 'lucide-react';
import HomepagePillTabs from '@/components/ui/HomepagePillTabs';
import { apiFetch } from '@/lib/http';
import { linkNativeDeviceFaceId } from '@/lib/faceid-api.util';
import {
  detectDeviceBiometricSupport,
  DeviceBiometricCapability,
  getLocalPasskeyHints,
  LocalPasskeyHint,
  removeLocalPasskeyHint,
} from '@/lib/faceid-crypto-store';
import {
  getActiveClientRoomCodes,
  getRoomGuestToken,
  getSavedGuestName,
} from '@/lib/session';
import { emitClientFaceIdChanged } from './ClientFaceIdToast';

interface ClientRoomSettingsModalProps {
  open: boolean;
  onClose: () => void;
  roomCode: string;
  roomTitle?: string;
  roomToken: string | null;
  guestName: string;
  isDark: boolean;
  onToggleTheme: () => void;
}

type SettingsTabKey = 'security' | 'rooms' | 'display';

/**
 * Bảng cài đặt phòng giao dịch theo ngôn ngữ thiết kế Trang chủ & Linear/Vercel:
 * - Tối giản phẳng (Zero Nested Borders): không đóng khung hộp lồng hộp, chỉ phân tách bằng đường kẻ mảnh 1px.
 * - Thanh Tab viên thuốc trượt mượt (HomepagePillTabs) giữ chiều cao gọn gàng trên cả Mobile Bottom-Sheet và Desktop.
 */
export default function ClientRoomSettingsModal({
  open,
  onClose,
  roomCode,
  roomTitle,
  roomToken,
  guestName,
  isDark,
  onToggleTheme,
}: ClientRoomSettingsModalProps) {
  const [mounted, setMounted] = useState(false);
  const [activeTab, setActiveTab] = useState<SettingsTabKey>('security');
  const [capability, setCapability] =
    useState<DeviceBiometricCapability | null>(null);
  const [currentRoomCreds, setCurrentRoomCreds] = useState<any[]>([]);
  const [allDeviceHints, setAllDeviceHints] = useState<LocalPasskeyHint[]>([]);
  const [knownRoomCodes, setKnownRoomCodes] = useState<string[]>([]);
  const [toggling, setToggling] = useState(false);
  const [unlinkingCode, setUnlinkingCode] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<{ ok: boolean; text: string } | null>(
    null,
  );

  useEffect(() => {
    setMounted(true);
    detectDeviceBiometricSupport().then(setCapability);
  }, []);

  const refreshState = useCallback(async () => {
    const hints = getLocalPasskeyHints('CLIENT');
    setAllDeviceHints(hints);

    const activeRooms = getActiveClientRoomCodes();
    const hintRooms = hints
      .map((h) => h.roomCode || '')
      .filter((c) => /^\d{6}$/.test(c));
    const mergedCodes = Array.from(
      new Set([roomCode, ...activeRooms, ...hintRooms]),
    );
    setKnownRoomCodes(mergedCodes);

    if (roomCode && roomToken) {
      try {
        const list = await apiFetch<any[]>(
          `/api/public/rooms/${roomCode}/faceid/credentials`,
          { headers: { 'x-room-token': roomToken } },
        );
        setCurrentRoomCreds(Array.isArray(list) ? list : []);
      } catch {
        setCurrentRoomCreds([]);
      }
    }
  }, [roomCode, roomToken]);

  useEffect(() => {
    if (open) {
      setToastMsg(null);
      refreshState();
    }
  }, [open, refreshState]);

  const localHintForCurrentRoom = allDeviceHints.find(
    (h) => h.roomCode === roomCode,
  );
  const isCurrentRoomEnabled =
    Boolean(localHintForCurrentRoom) || currentRoomCreds.length > 0;

  const handleToggleCurrentRoomFaceId = async () => {
    if (!roomToken || toggling) return;
    setToastMsg(null);
    setToggling(true);
    try {
      if (isCurrentRoomEnabled) {
        for (const cred of currentRoomCreds) {
          await apiFetch(
            `/api/public/rooms/${roomCode}/faceid/credentials/${cred.id}`,
            {
              method: 'DELETE',
              headers: { 'x-room-token': roomToken },
            },
          ).catch(() => {});
          removeLocalPasskeyHint(cred.id);
          if (cred.webauthnCredentialId) {
            removeLocalPasskeyHint(cred.webauthnCredentialId);
          }
        }
        if (localHintForCurrentRoom) {
          removeLocalPasskeyHint(localHintForCurrentRoom.credentialId);
          removeLocalPasskeyHint(localHintForCurrentRoom.webauthnCredentialId);
        }
        emitClientFaceIdChanged();
        await refreshState();
        setToastMsg({
          ok: true,
          text: `Đã tắt mở nhanh Face ID cho Phòng #${roomCode}.`,
        });
      } else {
        if (!capability?.hasBuiltInBiometric) {
          setToastMsg({
            ok: false,
            text: 'Thiết bị này chưa bật sẵn Face ID / Windows Hello trong cài đặt hệ điều hành.',
          });
          return;
        }
        await linkNativeDeviceFaceId({
          role: 'CLIENT',
          deviceHint: capability.deviceHint,
          accountName: guestName || `khach-${roomCode}`,
          displayLabel: guestName || `Khách phòng #${roomCode}`,
          roomCode,
          roomToken,
        });
        emitClientFaceIdChanged();
        await refreshState();
        setToastMsg({
          ok: true,
          text: `Đã bật ${capability.biometricLabel} cho riêng Phòng #${roomCode}.`,
        });
      }
    } catch (err: any) {
      setToastMsg({
        ok: false,
        text: err?.message || 'Không thể thay đổi cài đặt Face ID.',
      });
    } finally {
      setToggling(false);
    }
  };

  const handleTurnOffOtherRoom = async (targetCode: string) => {
    setUnlinkingCode(targetCode);
    try {
      const hint = allDeviceHints.find((h) => h.roomCode === targetCode);
      const otherToken = getRoomGuestToken(targetCode);
      if (hint && otherToken) {
        await apiFetch(
          `/api/public/rooms/${targetCode}/faceid/credentials/${hint.credentialId}`,
          {
            method: 'DELETE',
            headers: { 'x-room-token': otherToken },
          },
        ).catch(() => {});
      }
      if (hint) {
        removeLocalPasskeyHint(hint.credentialId);
        removeLocalPasskeyHint(hint.webauthnCredentialId);
      }
      emitClientFaceIdChanged();
      await refreshState();
      setToastMsg({
        ok: true,
        text: `Đã gỡ khóa Face ID của Phòng #${targetCode}.`,
      });
    } finally {
      setUnlinkingCode(null);
    }
  };

  if (!mounted || !open) return null;

  const biometricName = capability?.biometricLabel || 'Face ID';
  const tabs = [
    { id: 'security' as const, label: 'Face ID & Bảo mật' },
    {
      id: 'rooms' as const,
      label: 'Phòng trên máy',
      badge: knownRoomCodes.length,
    },
    { id: 'display' as const, label: 'Giao diện' },
  ];

  return createPortal(
    <div
      onClick={onClose}
      className="fixed inset-0 z-[115] flex items-end justify-center bg-black/40 backdrop-blur-[2px] sm:items-center sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[460px] rounded-t-3xl bg-lp-surface px-5 pb-7 pt-3.5 text-lp-ink shadow-[0_24px_70px_-15px_rgba(15,23,42,0.28)] ring-1 ring-lp-line sm:rounded-2xl sm:p-7"
      >
        {/* Mobile subtle sheet handle */}
        <div className="mx-auto mb-3 h-1 w-9 rounded-full bg-lp-line sm:hidden" />

        {/* Editorial Header matching Homepage */}
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="font-mono text-[10.5px] font-bold uppercase tracking-[0.18em] text-lp-muted">
              CÀI ĐẶT PHÒNG · #{roomCode}
            </p>
            <h3 className="mt-1 font-serif text-xl font-semibold tracking-tight text-lp-ink">
              Tùy chọn &amp; Khóa thiết bị
            </h3>
            <p className="mt-0.5 truncate text-xs text-lp-muted">
              Tham gia với tên <span className="font-medium text-lp-ink">{guestName}</span>
              {roomTitle ? ` · ${roomTitle}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cài đặt phòng"
            className="rounded-full p-1.5 text-lp-muted transition hover:bg-lp-hover hover:text-lp-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Homepage Sliding Pill Switcher */}
        <div className="mt-5">
          <HomepagePillTabs
            items={tabs}
            activeId={activeTab}
            onChange={(id) => setActiveTab(id)}
            fullWidth
          />
        </div>

        {/* Inline Quiet Status Line (No heavy alert border box) */}
        {toastMsg && (
          <div
            className={`mt-4 flex items-center gap-2 text-xs font-medium ${
              toastMsg.ok ? 'text-lp-success' : 'text-lp-warn'
            }`}
          >
            <Check className="h-3.5 w-3.5 shrink-0" />
            <span>{toastMsg.text}</span>
          </div>
        )}

        {/* TAB 1: FACE ID & BẢO MẬT (Flat Linear/Vercel Hairline Rows — Zero Nested Boxes) */}
        {activeTab === 'security' && (
          <div className="mt-5 divide-y divide-lp-line border-t border-lp-line">
            <div className="flex items-center justify-between gap-5 py-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-[13.5px] font-semibold text-lp-ink">
                    Đăng nhập nhanh Face ID
                  </p>
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-medium ${
                      isCurrentRoomEnabled ? 'text-lp-success' : 'text-lp-muted'
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        isCurrentRoomEnabled ? 'bg-lp-go' : 'bg-lp-muted/50'
                      }`}
                    />
                    {isCurrentRoomEnabled ? 'Đang bật' : 'Đang tắt'}
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-lp-muted">
                  Mở nhanh riêng <strong className="font-medium text-lp-ink">Phòng #{roomCode}</strong> ở những lần sau mà không cần nhập lại PIN.
                </p>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={isCurrentRoomEnabled}
                aria-label={`Bật hoặc tắt Face ID cho Phòng #${roomCode}`}
                disabled={toggling}
                onClick={handleToggleCurrentRoomFaceId}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-200 ${
                  isCurrentRoomEnabled ? 'bg-lp-accent' : 'bg-[#D0D5DD] dark:bg-[#33384E]'
                } disabled:opacity-50`}
              >
                {toggling ? (
                  <Loader2 className="mx-auto h-3.5 w-3.5 animate-spin text-white" />
                ) : (
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition-transform duration-200 ${
                      isCurrentRoomEnabled ? 'translate-x-5' : 'translate-x-0.5'
                    }`}
                  />
                )}
              </button>
            </div>

            <div className="py-4 text-xs leading-relaxed text-lp-muted">
              Sử dụng trực tiếp <span className="font-medium text-lp-ink">{biometricName}</span> có sẵn trên thiết bị (chuẩn W3C Passkey). Hệ thống không mở camera và không lưu dữ liệu sinh trắc học. Lần đầu mở link phòng mới luôn yêu cầu mã PIN.
            </div>
          </div>
        )}

        {/* TAB 2: PHÂN BIỆT ĐA PHÒNG (Clean Borderless Hairline List) */}
        {activeTab === 'rooms' && (
          <div className="mt-5 border-t border-lp-line">
            <p className="py-3 text-xs leading-relaxed text-lp-muted">
              Mỗi mã phòng dùng một cặp khóa SHA-256 độc lập — bật Face ID ở phòng này không bao giờ mở được phòng khác.
            </p>

            <div className="divide-y divide-lp-line border-t border-lp-line">
              {knownRoomCodes.map((code) => {
                const isCurrent = code === roomCode;
                const hint = allDeviceHints.find((h) => h.roomCode === code);
                const enabled = isCurrent ? isCurrentRoomEnabled : Boolean(hint);
                const memberLabel = isCurrent
                  ? guestName
                  : getSavedGuestName(code) || hint?.displayLabel || 'Khách hàng';

                return (
                  <div
                    key={code}
                    className="flex items-center justify-between gap-4 py-3.5 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[13px] font-semibold text-lp-ink">
                          Phòng #{code}
                        </span>
                        {isCurrent && (
                          <span className="text-[11px] font-medium text-lp-accent">
                            · Đang mở
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-[11.5px] text-lp-muted">
                        {memberLabel}
                      </p>
                    </div>

                    {isCurrent ? (
                      <span
                        className={`shrink-0 text-[11.5px] font-semibold ${
                          enabled ? 'text-lp-success' : 'text-lp-muted'
                        }`}
                      >
                        {enabled ? 'Face ID: Bật' : 'Chỉ dùng PIN'}
                      </span>
                    ) : enabled ? (
                      <button
                        type="button"
                        disabled={unlinkingCode === code}
                        onClick={() => handleTurnOffOtherRoom(code)}
                        className="shrink-0 text-[11.5px] font-semibold text-[#DC2626] underline underline-offset-4 hover:opacity-80"
                      >
                        Tắt khóa
                      </button>
                    ) : (
                      <span className="shrink-0 text-[11.5px] text-lp-muted">
                        Yêu cầu PIN
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 3: GIAO DIỆN HIỂN THỊ (Clean Flat Row + Pill Switcher) */}
        {activeTab === 'display' && (
          <div className="mt-5 border-t border-lp-line">
            <div className="flex items-center justify-between gap-4 py-4">
              <div>
                <p className="text-[13.5px] font-semibold text-lp-ink">
                  Chế độ nền
                </p>
                <p className="mt-0.5 text-xs text-lp-muted">
                  Đồng bộ không gian đọc hợp đồng và nghiệm thu tệp.
                </p>
              </div>

              <div className="inline-flex rounded-full bg-lp-subtle p-1 ring-1 ring-lp-line">
                <button
                  type="button"
                  onClick={() => {
                    if (isDark) onToggleTheme();
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                    !isDark
                      ? 'bg-lp-surface text-lp-ink shadow-2xs ring-1 ring-lp-line'
                      : 'text-lp-muted hover:text-lp-ink'
                  }`}
                >
                  <Sun className="h-3.5 w-3.5" />
                  <span>Sáng</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!isDark) onToggleTheme();
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                    isDark
                      ? 'bg-lp-surface text-lp-ink shadow-2xs ring-1 ring-lp-line'
                      : 'text-lp-muted hover:text-lp-ink'
                  }`}
                >
                  <Moon className="h-3.5 w-3.5" />
                  <span>Tối</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
