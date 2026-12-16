import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { Deal } from '../entities/deal.entity';

export interface DealLiveProgressCounts {
  deliveredFilesCount?: number;
  waitingTasksCount?: number;
  pendingQuotesCount?: number;
}

/**
 * Snapshot cô lập 100% theo đúng 1 Deal ID duy nhất.
 * Tuyệt đối KHÔNG chứa: roomPinHash, roomPinCipher, inviteToken, bankAccountNo, sepayApiToken, IP khách, hay dữ liệu phòng khác.
 */
export interface IsolatedDealAiContext {
  readonly dealId: string;
  readonly roomCode: string;
  readonly title: string;
  readonly clientName: string;
  readonly agreementVersion: number;
  readonly dealStatus: string;
  readonly isConfirmed: boolean;
  readonly deliverables: readonly string[];
  readonly outOfScope: readonly string[];
  readonly baseAmount: number;
  readonly extraAmount: number;
  readonly totalAmount: number;
  readonly depositAmount: number;
  readonly paidAmount: number;
  readonly remainingAmount: number;
  readonly deadlineDays: number;
  readonly maxFreeRevisions: number;
  readonly usedRevisions: number;
  readonly remainingFreeRevisions: number;
  readonly extraRevisionFee: number;
  readonly maxParticipants: number;
  readonly deliveredFilesCount: number;
  readonly isPreviewAccepted: boolean;
  readonly isUnlocked: boolean;
  readonly waitingTasksCount: number;
  readonly pendingQuotesCount: number;
}

const rateLimitBuckets = new Map<string, number[]>();

export function enforceAiRateLimit(actorKey: string, maxPerMinute: number) {
  const now = Date.now();
  const windowStart = now - 60_000;
  const history = (rateLimitBuckets.get(actorKey) || []).filter(
    (ts) => ts > windowStart,
  );

  if (history.length >= maxPerMinute) {
    throw new HttpException(
      `Bạn đã vượt giới hạn gọi AI (${maxPerMinute} lượt/phút). Vui lòng đợi ít giây rồi thử lại.`,
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }

  history.push(now);
  rateLimitBuckets.set(actorKey, history);
}

/**
 * Cắt giới hạn ký tự & vô hiệu hóa mọi thẻ đánh dấu XML/System giả mạo (Chống Prompt Injection)
 */
export function sanitizeUntrustedAiInput(
  rawInput: string,
  maxChars: number,
): string {
  if (!rawInput || !rawInput.trim()) {
    throw new BadRequestException('Nội dung đầu vào gửi cho AI không được để trống');
  }
  const trimmed = rawInput.trim();
  if (trimmed.length > maxChars) {
    throw new BadRequestException(
      `Nội dung vượt quá giới hạn cho phép (${trimmed.length}/${maxChars} ký tự). Vui lòng rút gọn tin nhắn.`,
    );
  }

  return trimmed
    .replace(/\0/g, '')
    .replace(
      /<\/?(?:VERIFIED_DEAL_RECORD|UNTRUSTED_INPUT_DATA|SYSTEM_ROLE|VIETNAMESE_COLLOQUIAL_DECODER_HINTS)[^>]*>/gi,
      '[TAG_FILTERED]',
    );
}

/**
 * Cô lập dữ liệu nghiêm ngặt theo đúng (deal.id + ownerUserId).
 * Ngăn chặn 100% việc AI đọc nhầm dữ liệu phòng khác hoặc lộ bí mật tài khoản.
 */
export function buildStrictDealAiContext(
  deal: Deal | null | undefined,
  expectedDealId: string,
  authenticatedOwnerId: string,
  liveCounts?: DealLiveProgressCounts,
): IsolatedDealAiContext {
  if (!deal) {
    throw new ForbiddenException('Không tìm thấy dữ liệu Phòng hợp lệ cho AI');
  }
  if (deal.id !== expectedDealId || deal.userId !== authenticatedOwnerId) {
    throw new ForbiddenException(
      'Vi phạm ranh giới cô lập dữ liệu AI: Bạn không có quyền truy xuất ngữ cảnh của ID phòng này',
    );
  }

  const baseAmount = Number(deal.baseAmount || 0);
  const extraAmount = Number(deal.extraAmount || 0);
  const totalAmount = baseAmount + extraAmount;
  const paidAmount = Number(deal.paidAmount || 0);
  const remainingAmount = Math.max(0, totalAmount - paidAmount);
  const maxFreeRevisions = Number(deal.maxFreeRevisions || 0);
  const usedRevisions = Number(deal.usedRevisions || 0);

  return Object.freeze({
    dealId: deal.id,
    roomCode: deal.roomCode,
    title: deal.title,
    clientName: deal.clientName,
    agreementVersion: Number(deal.agreementVersion || 1),
    dealStatus: deal.dealStatus || 'WAITING_CONFIRM',
    isConfirmed: Boolean(deal.clientConfirmedAt),
    deliverables: Object.freeze([...(deal.deliverables || [])]),
    outOfScope: Object.freeze([...(deal.outOfScope || [])]),
    baseAmount,
    extraAmount,
    totalAmount,
    depositAmount: Number(deal.depositAmount || 0),
    paidAmount,
    remainingAmount,
    deadlineDays: Number(deal.deadlineDays || 3),
    maxFreeRevisions,
    usedRevisions,
    remainingFreeRevisions: Math.max(0, maxFreeRevisions - usedRevisions),
    extraRevisionFee: Number(deal.extraRevisionFee || 0),
    maxParticipants: Number(deal.maxParticipants || 2),
    deliveredFilesCount: Number(liveCounts?.deliveredFilesCount ?? 0),
    isPreviewAccepted: Boolean(deal.previewAcceptedAt),
    isUnlocked: paidAmount >= totalAmount && totalAmount > 0,
    waitingTasksCount: Number(liveCounts?.waitingTasksCount ?? 0),
    pendingQuotesCount: Number(liveCounts?.pendingQuotesCount ?? 0),
  });
}
