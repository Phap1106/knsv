import { BRAND_NAME } from './constants';

export function formatVnd(amount: number | undefined | null): string {
  return Number(amount || 0).toLocaleString('vi-VN') + '\u00A0đ';
}

export function formatTimeShort(iso?: string | null): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleTimeString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export function formatDateShort(iso?: string | null): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleDateString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  } catch {
    return '';
  }
}

export function formatKilobytes(bytes?: number | null): string {
  return (Number(bytes || 0) / 1024).toFixed(1) + '\u00A0KB';
}

export function getInitials(name?: string | null, fallback = 'PV'): string {
  const parts = (name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return fallback;
  return parts
    .slice(-2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('');
}

export function buildInviteShareText(
  deal: {
    title: string;
    roomCode: string;
    roomPin: string;
    inviteToken: string;
    directInviteUrl?: string;
  },
  mode: 'LINK' | 'PIN',
): string {
  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
  if (mode === 'LINK') {
    return (
      deal.directInviteUrl ||
      `${origin}/room/${deal.roomCode}?invite=${deal.inviteToken}`
    );
  }
  return [
    `Mời bạn vào Phòng thỏa thuận ${BRAND_NAME}: "${deal.title}"`,
    `- Sảnh vào phòng: ${origin}/room`,
    `- Mã phòng: ${deal.roomCode}`,
    `- Mã PIN bảo mật: ${deal.roomPin}`,
  ].join('\n');
}
