'use client';

export type FaceIdActorRole = 'OWNER' | 'CLIENT';

export interface LocalPasskeyHint {
  credentialId: string;
  webauthnCredentialId: string;
  role: FaceIdActorRole;
  displayLabel: string;
  emailHint?: string;
  roomCode?: string;
  deviceHint?: string;
  createdAt: string;
}

export interface DeviceBiometricCapability {
  /** True CHỈ KHI thiết bị người dùng thực sự có sẵn Face ID / Touch ID / Sinh trắc học hệ điều hành (Platform Authenticator) */
  hasBuiltInBiometric: boolean;
  biometricLabel: string;
  deviceHint: string;
}

const PASSKEY_HINTS_KEY = 'pv_passkey_hints_v2';

export function bufferToBase64Url(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function base64UrlToUint8Array(b64url: string): Uint8Array {
  const padded = b64url
    .replace(/-/g, '+')
    .replace(/_/g, '/')
    .padEnd(Math.ceil(b64url.length / 4) * 4, '=');
  const bin = atob(padded);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

function detectPlatformLabel(): { biometricLabel: string; deviceHint: string } {
  if (typeof navigator === 'undefined') {
    return { biometricLabel: 'Face ID / Sinh trắc học', deviceHint: 'Thiết bị' };
  }
  const ua = navigator.userAgent || '';
  const isIPad =
    /iPad/i.test(ua) ||
    (/Macintosh/i.test(ua) && (navigator.maxTouchPoints || 0) > 1);
  if (/iPhone/i.test(ua)) {
    return { biometricLabel: 'Face ID', deviceHint: 'iPhone · Apple Face ID' };
  }
  if (isIPad) {
    return { biometricLabel: 'Face ID / Touch ID', deviceHint: 'iPad · Apple Biometrics' };
  }
  if (/Android/i.test(ua)) {
    return {
      biometricLabel: 'Face ID / Vân tay',
      deviceHint: 'Android · Sinh trắc học máy',
    };
  }
  if (/Mac/i.test(ua)) {
    return { biometricLabel: 'Touch ID / Passkey', deviceHint: 'Mac · Apple Passkey' };
  }
  if (/Win/i.test(ua)) {
    return { biometricLabel: 'Windows Hello (Face ID / PIN)', deviceHint: 'Windows Hello' };
  }
  return { biometricLabel: 'Face ID / Sinh trắc học', deviceHint: 'Thiết bị Passkey' };
}

/**
 * Kiểm tra chuẩn W3C xem thiết bị người dùng CÓ SẴN phần cứng sinh trắc học (Face ID / Touch ID / Android Biometric / Windows Hello) đã bật hay chưa.
 * Hệ thống KHÔNG tự mở webcam hay thu thập dữ liệu khuôn mặt.
 */
export async function detectDeviceBiometricSupport(): Promise<DeviceBiometricCapability> {
  const { biometricLabel, deviceHint } = detectPlatformLabel();
  if (typeof window === 'undefined') {
    return { hasBuiltInBiometric: false, biometricLabel, deviceHint };
  }

  let hasBuiltInBiometric = false;
  try {
    if (
      typeof window.PublicKeyCredential !== 'undefined' &&
      typeof window.PublicKeyCredential
        .isUserVerifyingPlatformAuthenticatorAvailable === 'function'
    ) {
      hasBuiltInBiometric =
        await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    }
  } catch {
    hasBuiltInBiometric = false;
  }

  return {
    hasBuiltInBiometric,
    biometricLabel,
    deviceHint,
  };
}

export function getLocalPasskeyHints(
  role?: FaceIdActorRole,
  roomCode?: string,
): LocalPasskeyHint[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(PASSKEY_HINTS_KEY);
    if (!raw) return [];
    const list = JSON.parse(raw) as LocalPasskeyHint[];
    if (!Array.isArray(list)) return [];
    return list.filter((item) => {
      if (role && item.role !== role) return false;
      if (roomCode && item.roomCode !== roomCode) return false;
      return Boolean(item.webauthnCredentialId);
    });
  } catch {
    return [];
  }
}

export function saveLocalPasskeyHint(hint: LocalPasskeyHint) {
  if (typeof window === 'undefined') return;
  const filtered = getLocalPasskeyHints().filter(
    (h) =>
      h.webauthnCredentialId !== hint.webauthnCredentialId &&
      h.credentialId !== hint.credentialId &&
      !(
        h.role === hint.role &&
        (hint.role === 'OWNER'
          ? h.emailHint && h.emailHint === hint.emailHint
          : h.roomCode && h.roomCode === hint.roomCode)
      ),
  );
  localStorage.setItem(
    PASSKEY_HINTS_KEY,
    JSON.stringify([hint, ...filtered].slice(0, 15)),
  );
}

export function removeLocalPasskeyHint(idOrWebauthnId: string) {
  if (typeof window === 'undefined') return;
  const next = getLocalPasskeyHints().filter(
    (h) =>
      h.credentialId !== idOrWebauthnId &&
      h.webauthnCredentialId !== idOrWebauthnId,
  );
  localStorage.setItem(PASSKEY_HINTS_KEY, JSON.stringify(next));
}
