import * as crypto from 'crypto';
import { BadRequestException, UnauthorizedException } from '@nestjs/common';

interface FaceIdChallengeEntry {
  challenge: string;
  expiresAt: number;
}

const challengeVault = new Map<string, FaceIdChallengeEntry>();
const CHALLENGE_TTL_MS = 90_000;

function pruneExpiredChallenges() {
  const now = Date.now();
  for (const [id, item] of challengeVault.entries()) {
    if (item.expiresAt <= now) {
      challengeVault.delete(id);
    }
  }
}

export function issueFaceIdChallenge(): {
  challengeId: string;
  challenge: string;
  expiresInMs: number;
} {
  pruneExpiredChallenges();
  const challengeId = crypto.randomUUID();
  const challenge = crypto.randomBytes(32).toString('base64url');
  challengeVault.set(challengeId, {
    challenge,
    expiresAt: Date.now() + CHALLENGE_TTL_MS,
  });
  return {
    challengeId,
    challenge,
    expiresInMs: CHALLENGE_TTL_MS,
  };
}

export function consumeFaceIdChallenge(challengeId?: string): string {
  pruneExpiredChallenges();
  if (!challengeId) {
    throw new BadRequestException('Thiếu mã phiên xác thực Passkey (challengeId).');
  }
  const found = challengeVault.get(challengeId);
  challengeVault.delete(challengeId);
  if (!found || found.expiresAt <= Date.now()) {
    throw new UnauthorizedException(
      'Phiên xác thực Face ID thiết bị đã hết hạn. Vui lòng thử lại.',
    );
  }
  return found.challenge;
}

export function decodeBase64Flexible(input: string): Buffer {
  const clean = String(input || '').trim();
  if (!clean) return Buffer.alloc(0);
  if (clean.includes('-') || clean.includes('_')) {
    return Buffer.from(clean, 'base64url');
  }
  return Buffer.from(clean, 'base64');
}

export function importSpkiPublicKey(publicKeySpkiB64: string): crypto.KeyObject {
  try {
    const der = decodeBase64Flexible(publicKeySpkiB64);
    if (der.length < 32) {
      throw new Error('SPKI key too short');
    }
    return crypto.createPublicKey({
      key: der,
      format: 'der',
      type: 'spki',
    });
  } catch {
    throw new BadRequestException('Khóa công khai Passkey của thiết bị không hợp lệ.');
  }
}

/**
 * Xác thực chữ ký chuẩn W3C WebAuthn Assertion từ chip bảo mật của thiết bị (Face ID / Touch ID / Windows Hello).
 * Kiểm tra bắt buộc cờ UP (User Present = 0x01) và UV (User Verified = 0x04 — thiết bị đã xác thực sinh trắc học thật).
 */
export function verifyWebAuthnAssertionSignature(params: {
  publicKeySpkiB64: string;
  expectedChallenge: string;
  authenticatorDataB64: string;
  clientDataJsonB64: string;
  signatureB64: string;
}): boolean {
  try {
    const keyObj = importSpkiPublicKey(params.publicKeySpkiB64);
    const authData = decodeBase64Flexible(params.authenticatorDataB64);
    const clientDataRaw = decodeBase64Flexible(params.clientDataJsonB64);
    const sigBuf = decodeBase64Flexible(params.signatureB64);

    if (authData.length < 37) return false;
    const flags = authData[32];
    const userPresent = (flags & 0x01) !== 0;
    const userVerifiedByDeviceBiometrics = (flags & 0x04) !== 0;
    if (!userPresent || !userVerifiedByDeviceBiometrics) return false;

    const clientData = JSON.parse(clientDataRaw.toString('utf8')) as {
      type?: string;
      challenge?: string;
    };
    if (clientData.type !== 'webauthn.get') return false;

    const expectedChallengeB64Url = Buffer.from(
      params.expectedChallenge,
      'utf8',
    ).toString('base64url');
    if (
      clientData.challenge !== expectedChallengeB64Url &&
      clientData.challenge !== params.expectedChallenge
    ) {
      return false;
    }

    const clientDataHash = crypto
      .createHash('sha256')
      .update(clientDataRaw)
      .digest();
    const signedPayload = Buffer.concat([authData, clientDataHash]);

    return crypto.verify('sha256', signedPayload, keyObj, sigBuf);
  } catch {
    return false;
  }
}
