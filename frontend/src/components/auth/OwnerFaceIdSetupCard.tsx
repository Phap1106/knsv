'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Check, Loader2, ScanFace } from 'lucide-react';
import { apiFetch } from '@/lib/http';
import { linkNativeDeviceFaceId } from '@/lib/faceid-api.util';
import {
  detectDeviceBiometricSupport,
  DeviceBiometricCapability,
  getLocalPasskeyHints,
  removeLocalPasskeyHint,
} from '@/lib/faceid-crypto-store';
import { UserProfile } from '@/lib/types';

interface OwnerFaceIdSetupCardProps {
  profile: UserProfile | null;
}

/**
 * Cài đặt Passkey / Face ID của Freelancer theo chuẩn thiết kế phẳng Linear / Trang chủ (không lồng hộp border thừa).
 */
export default function OwnerFaceIdSetupCard({
  profile,
}: OwnerFaceIdSetupCardProps) {
  const [capability, setCapability] =
    useState<DeviceBiometricCapability | null>(null);
  const [serverCreds, setServerCreds] = useState<any[]>([]);
  const [localWebauthnIds, setLocalWebauthnIds] = useState<string[]>([]);
  const [linking, setLinking] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(
    null,
  );

  const loadCredentials = useCallback(async () => {
    setLocalWebauthnIds(
      getLocalPasskeyHints('OWNER').map((r) => r.webauthnCredentialId),
    );
    try {
      const list = await apiFetch<any[]>('/api/faceid/owner/credentials');
      setServerCreds(Array.isArray(list) ? list : []);
    } catch {
      setServerCreds([]);
    }
  }, []);

  useEffect(() => {
    detectDeviceBiometricSupport().then(setCapability);
    loadCredentials();
  }, [loadCredentials]);

  const handleLinkDevice = async () => {
    if (!capability?.hasBuiltInBiometric) return;
    setFeedback(null);
    setLinking(true);
    try {
      await linkNativeDeviceFaceId({
        role: 'OWNER',
        deviceHint: capability.deviceHint,
        accountName: profile?.email || 'freelancer@pactvault.vn',
        displayLabel:
          profile?.brandName || profile?.fullName || 'Freelancer PactVault',
      });
      await loadCredentials();
      setFeedback({
        ok: true,
        text: `Đã cho phép đăng nhập nhanh bằng ${capability.biometricLabel} sẵn có của thiết bị này.`,
      });
    } catch (err: any) {
      setFeedback({
        ok: false,
        text: err?.message || 'Không thể liên kết Passkey với thiết bị.',
      });
    } finally {
      setLinking(false);
    }
  };

  const handleRevoke = async (credId: string, webauthnId?: string) => {
    setRemovingId(credId);
    try {
      await apiFetch(`/api/faceid/owner/credentials/${credId}`, {
        method: 'DELETE',
      });
      removeLocalPasskeyHint(credId);
      if (webauthnId) removeLocalPasskeyHint(webauthnId);
      await loadCredentials();
    } finally {
      setRemovingId(null);
    }
  };

  const hasActiveOnThisDevice = serverCreds.some((c) =>
    localWebauthnIds.includes(c.webauthnCredentialId),
  );

  return (
    <div className="divide-y divide-lp-line">
      <div className="pb-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-xl">
            <p className="font-mono text-[10.5px] font-bold uppercase tracking-[0.18em] text-lp-muted">
              DEVICE PASSKEY · W3C WEBAUTHN
            </p>
            <h3 className="mt-1 font-serif text-xl font-semibold text-lp-ink">
              Đăng nhập nhanh bằng Face ID có sẵn trên thiết bị
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-lp-body">
              Sử dụng trực tiếp Face ID, Touch ID hoặc Windows Hello của máy bạn. Hệ thống không mở camera và tuyệt đối không lưu dữ liệu sinh trắc học của người dùng.
            </p>
          </div>

          {hasActiveOnThisDevice && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-lp-subtle px-3 py-1 text-xs font-semibold text-lp-success ring-1 ring-lp-line">
              <span className="h-1.5 w-1.5 rounded-full bg-lp-go" />
              Đã bật trên máy này
            </span>
          )}
        </div>

        {feedback && (
          <p
            className={`mt-3 flex items-center gap-1.5 text-xs font-medium ${
              feedback.ok ? 'text-lp-success' : 'text-lp-warn'
            }`}
          >
            <Check className="h-3.5 w-3.5 shrink-0" />
            <span>{feedback.text}</span>
          </p>
        )}

        <div className="mt-5">
          {capability?.hasBuiltInBiometric ? (
            <button
              type="button"
              disabled={linking}
              onClick={handleLinkDevice}
              className="inline-flex items-center gap-2 rounded-full bg-lp-ink px-5 py-2.5 text-xs font-semibold text-lp-inverse transition hover:bg-lp-ink-hover disabled:opacity-55"
            >
              {linking ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ScanFace className="h-4 w-4" />
              )}
              <span>
                {hasActiveOnThisDevice
                  ? `Làm mới liên kết ${capability.biometricLabel} trên máy này`
                  : `Cho phép đăng nhập bằng ${capability.biometricLabel} của máy`}
              </span>
            </button>
          ) : (
            <p className="text-xs leading-relaxed text-lp-muted">
              Trạng thái thiết bị hiện tại: <strong className="font-medium text-lp-ink">Chưa bật sẵn Face ID / Sinh trắc học hệ điều hành</strong>. Khi đăng nhập trên iPhone, iPad, Android hoặc máy có Touch ID / Windows Hello, nút liên kết 1 chạm sẽ tự động kích hoạt.
            </p>
          )}
        </div>
      </div>

      {serverCreds.length > 0 && (
        <div className="pt-5">
          <p className="text-xs font-semibold text-lp-ink">
            Thiết bị đã cấp quyền đăng nhập nhanh ({serverCreds.length})
          </p>
          <div className="mt-2 divide-y divide-lp-line border-t border-lp-line">
            {serverCreds.map((c) => {
              const isThisDevice = localWebauthnIds.includes(
                c.webauthnCredentialId,
              );
              return (
                <div
                  key={c.id}
                  className="flex items-center justify-between gap-4 py-3.5 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-lp-ink">
                      {c.deviceHint || 'Thiết bị Passkey'}
                      {isThisDevice && (
                        <span className="ml-1.5 font-normal text-lp-accent">
                          · Thiết bị hiện tại
                        </span>
                      )}
                    </p>
                    <p className="mt-0.5 text-[11px] text-lp-muted">
                      Khóa công khai phần cứng · Không lưu dữ liệu sinh trắc học
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={removingId === c.id}
                    onClick={() => handleRevoke(c.id, c.webauthnCredentialId)}
                    className="shrink-0 text-xs font-semibold text-[#DC2626] underline underline-offset-4 hover:opacity-80"
                  >
                    Gỡ quyền
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
