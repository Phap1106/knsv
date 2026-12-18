'use client';

import { apiFetch } from './http';
import {
  base64UrlToUint8Array,
  bufferToBase64Url,
  FaceIdActorRole,
  getLocalPasskeyHints,
  LocalPasskeyHint,
  removeLocalPasskeyHint,
  saveLocalPasskeyHint,
} from './faceid-crypto-store';

async function deriveScopedUserHandle(
  role: FaceIdActorRole,
  accountName: string,
  roomCode?: string,
): Promise<Uint8Array> {
  const rawScope =
    role === 'CLIENT'
      ? `PACTVAULT_CLIENT_ROOM:${roomCode || 'NONE'}:${accountName}`
      : `PACTVAULT_OWNER:${accountName}`;
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(rawScope),
  );
  return new Uint8Array(digest);
}

/**
 * Kích hoạt hộp thoại Face ID / Sinh trắc học GỐC của thiết bị (Apple Secure Enclave / Android Keystore / Windows Hello).
 * Mỗi phòng của Khách hàng dùng một định danh userHandle SHA-256 độc lập để không bao giờ ghi đè hoặc dùng chéo giữa các phòng.
 */
export async function linkNativeDeviceFaceId(params: {
  role: FaceIdActorRole;
  deviceHint: string;
  accountName: string;
  displayLabel: string;
  roomCode?: string;
  roomToken?: string | null;
}): Promise<LocalPasskeyHint> {
  const ch = await apiFetch<{ challengeId: string; challenge: string }>(
    '/api/public/faceid/challenge',
    { method: 'POST' },
  );

  const challengeBytes = new TextEncoder().encode(ch.challenge);
  const userHandleBytes = await deriveScopedUserHandle(
    params.role,
    params.accountName,
    params.roomCode,
  );

  const rpAccountDisplay =
    params.role === 'CLIENT' && params.roomCode
      ? `${params.displayLabel} (Phòng #${params.roomCode})`
      : params.displayLabel;

  let cred: PublicKeyCredential | null = null;
  try {
    cred = (await navigator.credentials.create({
      publicKey: {
        challenge: challengeBytes,
        rp: {
          name: 'PactVault',
          id: window.location.hostname,
        },
        user: {
          id: userHandleBytes.buffer as ArrayBuffer,
          name:
            params.role === 'CLIENT' && params.roomCode
              ? `phong-${params.roomCode}-${params.accountName}`
              : params.accountName,
          displayName: rpAccountDisplay,
        },
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 }, // ES256
          { type: 'public-key', alg: -257 }, // RS256
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'required',
          residentKey: 'preferred',
        },
        timeout: 60000,
      },
    })) as PublicKeyCredential | null;
  } catch (err: any) {
    if (err?.name === 'NotAllowedError') {
      throw new Error('Bạn đã hủy xác nhận Face ID / Sinh trắc học trên thiết bị.');
    }
    throw new Error(
      'Thiết bị chưa bật sẵn Face ID / Sinh trắc học hệ điều hành để tạo Passkey.',
    );
  }

  if (!cred) {
    throw new Error('Không nhận được phản hồi Passkey từ thiết bị.');
  }

  const resp = cred.response as AuthenticatorAttestationResponse;
  const spki = resp.getPublicKey?.();
  if (!spki) {
    throw new Error('Trình duyệt hiện tại chưa hỗ trợ chuẩn khóa công khai WebAuthn Passkey.');
  }

  const payload = {
    challengeId: ch.challengeId,
    webauthnCredentialId: bufferToBase64Url(cred.rawId),
    publicKeySpkiB64: bufferToBase64Url(spki),
    clientDataJsonB64: bufferToBase64Url(resp.clientDataJSON),
    deviceHint: params.deviceHint,
  };

  const enrolled =
    params.role === 'OWNER'
      ? await apiFetch<any>('/api/faceid/owner/enroll', {
          method: 'POST',
          body: JSON.stringify(payload),
        })
      : await apiFetch<any>(
          `/api/public/rooms/${params.roomCode}/faceid/enroll`,
          {
            method: 'POST',
            headers: params.roomToken
              ? { 'x-room-token': params.roomToken }
              : undefined,
            body: JSON.stringify(payload),
          },
        );

  const hint: LocalPasskeyHint = {
    credentialId: enrolled.credentialId,
    webauthnCredentialId: enrolled.webauthnCredentialId,
    role: params.role,
    displayLabel: enrolled.displayLabel,
    emailHint: enrolled.emailHint,
    roomCode: enrolled.roomCode,
    deviceHint: enrolled.deviceHint,
    createdAt: new Date().toISOString(),
  };
  saveLocalPasskeyHint(hint);
  return hint;
}

/**
 * Gọi trực tiếp Face ID / Sinh trắc học có sẵn của thiết bị.
 * Đối với Khách hàng (CLIENT), bắt buộc khóa đúng theo từng mã phòng (targetRoomCode / specificWebauthnCredId) —
 * tuyệt đối không dùng chéo khóa của phòng A để mở phòng B.
 */
export async function authenticateWithNativeDeviceFaceId(params: {
  role: FaceIdActorRole;
  expectedRoomCode?: string;
  specificWebauthnCredId?: string;
}): Promise<any> {
  const ch = await apiFetch<{ challengeId: string; challenge: string }>(
    '/api/public/faceid/challenge',
    { method: 'POST' },
  );

  let targetIds: string[] = [];
  if (params.specificWebauthnCredId) {
    targetIds = [params.specificWebauthnCredId];
  } else if (params.role === 'CLIENT') {
    if (!params.expectedRoomCode) {
      throw new Error('Vui lòng chọn đúng phòng giao dịch muốn mở bằng Face ID.');
    }
    const roomHints = getLocalPasskeyHints('CLIENT', params.expectedRoomCode);
    if (roomHints.length === 0) {
      throw new Error(
        `Phòng #${params.expectedRoomCode} chưa được kích hoạt Face ID trên thiết bị này. Vui lòng nhập mã PIN ở lần đầu tiên.`,
      );
    }
    targetIds = roomHints.map((h) => h.webauthnCredentialId);
  } else {
    targetIds = getLocalPasskeyHints('OWNER').map(
      (h) => h.webauthnCredentialId,
    );
  }

  const allowCredentials: PublicKeyCredentialDescriptor[] = targetIds.map(
    (id) => ({
      type: 'public-key',
      id: base64UrlToUint8Array(id).buffer as ArrayBuffer,
      transports: ['internal'],
    }),
  );

  let assertion: PublicKeyCredential | null = null;
  try {
    assertion = (await navigator.credentials.get({
      publicKey: {
        challenge: new TextEncoder().encode(ch.challenge),
        rpId: window.location.hostname,
        ...(allowCredentials.length > 0 ? { allowCredentials } : {}),
        userVerification: 'required',
        timeout: 60000,
      },
    })) as PublicKeyCredential | null;
  } catch (err: any) {
    if (err?.name === 'NotAllowedError') {
      throw new Error('Đã hủy xác thực Face ID / Sinh trắc học trên thiết bị.');
    }
    throw new Error('Không thể gọi Face ID / Sinh trắc học của thiết bị.');
  }

  if (!assertion) {
    throw new Error('Đã hủy đăng nhập bằng Face ID thiết bị.');
  }

  const resp = assertion.response as AuthenticatorAssertionResponse;
  const webauthnCredentialId = bufferToBase64Url(assertion.rawId);

  const endpoint =
    params.role === 'OWNER'
      ? '/api/public/faceid/owner/verify'
      : '/api/public/faceid/client/verify';

  try {
    return await apiFetch<any>(endpoint, {
      method: 'POST',
      body: JSON.stringify({
        webauthnCredentialId,
        challengeId: ch.challengeId,
        authenticatorDataB64: bufferToBase64Url(resp.authenticatorData),
        clientDataJsonB64: bufferToBase64Url(resp.clientDataJSON),
        signatureB64: bufferToBase64Url(resp.signature),
        expectedRoomCode: params.expectedRoomCode,
      }),
    });
  } catch (err: any) {
    const msg = err?.message || '';
    if (msg.includes('gỡ') || msg.includes('chưa lưu') || msg.includes('chưa được liên kết')) {
      removeLocalPasskeyHint(webauthnCredentialId);
    }
    throw err;
  }
}
