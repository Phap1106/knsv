import * as crypto from 'crypto';

export const BRAND_NAME = 'PactVault';

export function stripVietnameseDiacritics(str: string): string {
  return (str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

export function safeConstantTimeEqual(a?: string | null, b?: string | null): boolean {
  if (!a || !b) return false;
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function randomNumericString(digits: number): string {
  const min = Math.pow(10, digits - 1);
  const max = Math.pow(10, digits) - 1;
  return String(crypto.randomInt(min, max + 1));
}

export function buildVietQrImageUrl(params: {
  bankBin?: string | null;
  accountNo?: string | null;
  accountName?: string | null;
  amount: number;
  addInfo: string;
}): string {
  const bin = (params.bankBin || '970422').trim();
  const acc = (params.accountNo || '').trim();
  if (!acc) return '';
  const name = (params.accountName || BRAND_NAME).trim();
  const amt = Math.max(0, Math.floor(Number(params.amount || 0)));
  return `https://img.vietqr.io/image/${encodeURIComponent(bin)}-${encodeURIComponent(acc)}-compact2.png?amount=${amt}&addInfo=${encodeURIComponent(params.addInfo)}&accountName=${encodeURIComponent(name)}`;
}

export function resolveHybridQrBundle(
  user: {
    bankBin?: string | null;
    bankShortName?: string | null;
    bankAccountNo?: string | null;
    bankAccountName?: string | null;
    fullName?: string | null;
    paymentQrMode?: 'DYNAMIC_VIETQR' | 'UPLOADED_QR' | null;
    customQrFileName?: string | null;
    paymentNote?: string | null;
    completedDealsCount?: number;
    openDisputesCount?: number;
  } | null,
  remainingAmount: number,
  paymentCode: string,
) {
  const vietQrUrl = buildVietQrImageUrl({
    bankBin: user?.bankBin,
    accountNo: user?.bankAccountNo,
    accountName: user?.bankAccountName || user?.fullName,
    amount: remainingAmount,
    addInfo: paymentCode,
  });
  const customQrUrl = user?.customQrFileName
    ? `/api/public/user-qrs/${user.customQrFileName}`
    : null;
  const mode = user?.paymentQrMode || 'DYNAMIC_VIETQR';
  const preferUploaded = mode === 'UPLOADED_QR' && Boolean(customQrUrl);

  return {
    vietQrUrl,
    customQrUrl,
    paymentQrMode: mode,
    paymentNote: user?.paymentNote || null,
    effectiveQrUrl: preferUploaded ? customQrUrl : vietQrUrl || customQrUrl || '',
    isUsingUploadedQr: preferUploaded || (!vietQrUrl && Boolean(customQrUrl)),
    ownerTrust: {
      completedDealsCount: user?.completedDealsCount || 0,
      openDisputesCount: user?.openDisputesCount || 0,
    },
    bankInfo: {
      bankShortName: user?.bankShortName || '',
      bankBin: user?.bankBin || '',
      bankAccountNo: user?.bankAccountNo || '',
      bankAccountName: user?.bankAccountName || '',
      isConfigured: Boolean(user?.bankAccountNo || customQrUrl),
    },
  };
}
