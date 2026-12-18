import { API_BASE, apiFetch } from './http';

export function resolveAssetUrl(rawUrl?: string | null): string | null {
  if (!rawUrl) return null;
  if (rawUrl.startsWith('/')) return `${API_BASE}${rawUrl}`;
  return rawUrl;
}

export function computeDealFinancials(deal: any) {
  const baseAmount = Number(deal?.baseAmount || 0);
  const extraAmount = Number(deal?.extraAmount || 0);
  const totalAmount = Number(deal?.totalAmount ?? baseAmount + extraAmount);
  const paidAmount = Number(deal?.paidAmount || 0);
  const depositAmount = Number(deal?.depositAmount || 0);
  const remainingAmount = Math.max(
    0,
    Number(deal?.remainingAmount ?? totalAmount - paidAmount),
  );
  const isUnlocked =
    Boolean(deal?.isUnlocked) ||
    deal?.dealStatus === 'COMPLETED_UNLOCKED' ||
    (totalAmount > 0 && remainingAmount === 0);
  const maxFreeRevisions = Number(deal?.maxFreeRevisions ?? 2);
  const usedRevisions = Number(deal?.usedRevisions ?? 0);
  const remainingFreeRevisions = Math.max(0, maxFreeRevisions - usedRevisions);

  return {
    baseAmount,
    extraAmount,
    totalAmount,
    paidAmount,
    depositAmount,
    remainingAmount,
    isUnlocked,
    maxFreeRevisions,
    usedRevisions,
    remainingFreeRevisions,
  };
}

export function resolveIgnitionScopeBadges(deal: any, pendingCount = 0) {
  const version = Number(deal?.agreementVersion || 1);
  const hasScopeExpansion = version > 1 || pendingCount > 0;
  return [
    {
      key: 'scope',
      label: hasScopeExpansion ? 'Phạm vi mở rộng' : 'Phạm vi gốc chuẩn',
      active: hasScopeExpansion,
    },
    {
      key: 'version',
      label: `Hợp đồng v${version}.0`,
      active: Boolean(deal?.clientConfirmedAt),
    },
    {
      key: 'billing',
      label:
        pendingCount > 0
          ? `${pendingCount} báo giá chờ duyệt`
          : 'Đồng bộ hóa đơn QR',
      active: true,
    },
  ];
}

export async function triggerSignedOriginalDownload(
  roomCode: string,
  fileId: string,
  roomToken?: string | null,
): Promise<void> {
  const signed = await apiFetch(
    `/api/public/rooms/${roomCode}/files/${fileId}/sign-download`,
    {
      method: 'POST',
      headers: roomToken ? { 'x-room-token': roomToken } : {},
    },
  );
  if (typeof window !== 'undefined' && signed?.downloadUrl) {
    window.open(`${API_BASE}${signed.downloadUrl}`, '_blank');
  }
}

export async function approvePendingAddonQuote(
  addonToken: string,
): Promise<void> {
  await apiFetch(`/api/public/addons/${addonToken}/approve`, {
    method: 'POST',
  });
}
