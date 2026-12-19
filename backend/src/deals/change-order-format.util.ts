import * as crypto from 'crypto';
import { Deal } from '../entities/deal.entity';
import { ScopeRequest } from '../entities/scope-request.entity';
import { computeCanonicalAgreementHash } from './room-security.util';

export function formatChangeOrderSummaryTags(
  fee: number,
  extraDays: number,
  extraRevs: number,
  zeroLabel = '0đ',
): string[] {
  return [
    fee > 0 ? `+${fee.toLocaleString('vi-VN')}đ` : zeroLabel,
    extraDays > 0 ? `+${extraDays} ngày` : '',
    extraRevs > 0 ? `+${extraRevs} lượt sửa` : '',
  ].filter(Boolean);
}

export function applyApprovedAddonMutationToDeal(
  deal: Deal,
  sr: ScopeRequest,
  nextVersion: number,
): { taskLabel: string; detailTags: string; totalDue: number } {
  sr.addonStatus = 'APPROVED';
  sr.approvedContractVersion = nextVersion;
  sr.approvedAt = new Date();

  const taskLabel = (sr.addedDeliverable || sr.requestedItemSummary || '').trim();
  if (taskLabel) {
    const currentList = Array.isArray(deal.deliverables) ? [...deal.deliverables] : [];
    const formattedEntry = `[Hợp đồng v${nextVersion}] ${taskLabel}`;
    if (!currentList.includes(formattedEntry)) {
      currentList.push(formattedEntry);
      deal.deliverables = currentList;
    }
  }

  deal.extraAmount = (deal.extraAmount || 0) + (sr.suggestedFee || 0);
  deal.deadlineDays = (deal.deadlineDays || 3) + (sr.addedDeadlineDays || 0);
  deal.maxFreeRevisions = (deal.maxFreeRevisions || 0) + (sr.addedFreeRevisions || 0);
  deal.agreementVersion = nextVersion;

  if (deal.clientConfirmedAt) {
    const prevSeed = deal.agreementHash || '';
    const baseCanonical = computeCanonicalAgreementHash(deal);
    deal.agreementHash = crypto
      .createHash('sha256')
      .update(`${prevSeed}:${deal.agreementVersion}:${baseCanonical}`)
      .digest('hex');
  }

  const totalDue = deal.baseAmount + deal.extraAmount;
  if (deal.dealStatus === 'COMPLETED_UNLOCKED' && deal.paidAmount < totalDue) {
    deal.dealStatus = 'DELIVERED_LOCKED';
  }

  const detailTags = formatChangeOrderSummaryTags(
    sr.suggestedFee || 0,
    sr.addedDeadlineDays || 0,
    sr.addedFreeRevisions || 0,
    '0đ',
  ).join(', ');

  return { taskLabel, detailTags, totalDue };
}
