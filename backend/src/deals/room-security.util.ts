import * as crypto from 'crypto';
import { HttpException, HttpStatus, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Deal } from '../entities/deal.entity';

const pinBruteForceMap = new Map<
  string,
  { failures: number; lockedUntil: number }
>();

const chatSpamMap = new Map<string, number[]>();

function getAesKey(): Buffer {
  const raw =
    process.env.VAULT_SIGNING_SECRET ||
    'keochuan_vault_hmac_secret_2026_anti_f12_32b';
  return crypto.createHash('sha256').update(raw).digest();
}

export function getRoomJwtSecret(): string {
  return (
    process.env.ROOM_TOKEN_SECRET ||
    'keochuan_room_guest_jwt_secret_2026_dual_safe'
  );
}

export function encryptRoomPin(plainPin: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getAesKey(), iv);
  const enc = Buffer.concat([cipher.update(plainPin, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${enc.toString('hex')}`;
}

export function decryptRoomPin(cipherText: string): string {
  try {
    const [ivHex, tagHex, dataHex] = (cipherText || '').split(':');
    if (!ivHex || !tagHex || !dataHex) return '****';
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      getAesKey(),
      Buffer.from(ivHex, 'hex'),
    );
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    const dec = Buffer.concat([
      decipher.update(Buffer.from(dataHex, 'hex')),
      decipher.final(),
    ]);
    return dec.toString('utf8');
  } catch {
    return '****';
  }
}

export function computeRoomKeyFingerprint(deal: Deal): string {
  return crypto
    .createHash('sha256')
    .update(`${deal.id}:${deal.inviteToken}:${deal.roomPinHash}`)
    .digest('hex')
    .slice(0, 20);
}

export function computeCanonicalAgreementHash(deal: Deal): string {
  const payload = JSON.stringify({
    dealId: deal.id,
    roomCode: deal.roomCode,
    title: deal.title,
    deliverables: deal.deliverables || [],
    outOfScope: deal.outOfScope || [],
    baseAmount: deal.baseAmount,
    depositAmount: deal.depositAmount,
    maxFreeRevisions: deal.maxFreeRevisions,
    extraRevisionFee: deal.extraRevisionFee,
    deadlineDays: deal.deadlineDays,
  });
  return crypto.createHash('sha256').update(payload).digest('hex');
}

export function checkPinRateLimit(ip: string, roomCode: string) {
  const maxAttempts = parseInt(process.env.ROOM_PIN_MAX_ATTEMPTS || '5', 10);
  const key = `${ip}:${roomCode}`;
  const entry = pinBruteForceMap.get(key);
  if (entry && entry.lockedUntil > Date.now()) {
    const remainSec = Math.ceil((entry.lockedUntil - Date.now()) / 1000);
    throw new HttpException(
      `Nhập sai mã khóa quá ${maxAttempts} lần. Phòng tạm khóa xác thực trong ${remainSec} giây.`,
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }
}

export function recordPinFailure(ip: string, roomCode: string) {
  const maxAttempts = parseInt(process.env.ROOM_PIN_MAX_ATTEMPTS || '5', 10);
  const lockoutMs = parseInt(process.env.ROOM_PIN_LOCKOUT_MS || '300000', 10);
  const key = `${ip}:${roomCode}`;
  const prev = pinBruteForceMap.get(key)?.failures || 0;
  const next = prev + 1;
  pinBruteForceMap.set(key, {
    failures: next,
    lockedUntil: next >= maxAttempts ? Date.now() + lockoutMs : 0,
  });
}

export function clearPinFailures(ip: string, roomCode: string) {
  pinBruteForceMap.delete(`${ip}:${roomCode}`);
}

export function enforceChatAntiSpam(actorKey: string, maxPerMinute = 18) {
  const now = Date.now();
  const recent = (chatSpamMap.get(actorKey) || []).filter(
    (t) => t > now - 60_000,
  );
  if (recent.length >= maxPerMinute) {
    throw new HttpException(
      'Bạn gửi tin nhắn quá nhanh. Vui lòng đợi vài giây để tránh spam phòng.',
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }
  recent.push(now);
  chatSpamMap.set(actorKey, recent);
}

export interface RoomGuestJwtPayload {
  role: 'ROOM_GUEST';
  dealId: string;
  roomCode: string;
  participantKey: string;
  displayName: string;
  fp: string;
}

export function issueRoomGuestToken(
  jwtService: JwtService,
  deal: Deal,
  participantKey: string,
  displayName: string,
): string {
  return jwtService.sign(
    {
      role: 'ROOM_GUEST',
      dealId: deal.id,
      roomCode: deal.roomCode,
      participantKey,
      displayName,
      fp: computeRoomKeyFingerprint(deal),
    } satisfies RoomGuestJwtPayload,
    {
      secret: getRoomJwtSecret(),
      expiresIn: '24h',
    },
  );
}

export async function verifyRoomGuestTokenForDeal(
  jwtService: JwtService,
  roomToken: string | undefined,
  deal: Deal,
): Promise<RoomGuestJwtPayload> {
  if (!roomToken) {
    throw new UnauthorizedException(
      'Phòng giao dịch yêu cầu xác thực Mã PIN hoặc Link Mời hợp lệ.',
    );
  }
  let payload: RoomGuestJwtPayload;
  try {
    payload = await jwtService.verifyAsync(roomToken, {
      secret: getRoomJwtSecret(),
    });
  } catch {
    throw new UnauthorizedException(
      'Phiên truy cập Phòng đã hết hạn. Vui lòng xác thực lại Mã Phòng.',
    );
  }

  if (
    payload?.role !== 'ROOM_GUEST' ||
    payload?.dealId !== deal.id ||
    payload?.fp !== computeRoomKeyFingerprint(deal)
  ) {
    throw new UnauthorizedException(
      'Khóa truy cập Phòng đã được Chủ phòng làm mới hoặc không khớp với Phòng này.',
    );
  }

  return payload;
}
