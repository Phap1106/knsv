import { safeConstantTimeEqual } from '../common/shared.util';

export interface SePayWebhookPayload {
  id: number | string;
  gateway: string;
  transactionDate?: string;
  accountNumber?: string;
  subAccount?: string | null;
  code?: string | null;
  content: string;
  transferType: 'in' | 'out' | string;
  transferAmount: number;
  accumulated?: number;
  referenceCode?: string;
  description?: string;
}

export function parseDealPaymentCodeFromText(
  codeField?: string | null,
  contentField?: string | null,
): string | null {
  const combined = `${codeField || ''} ${contentField || ''}`;
  const match = combined.match(/\b((?:PV|KC)\d{6})\b/i);
  return match ? match[1].toUpperCase() : null;
}

export function parseUpgradeOrderCodeFromText(
  codeField?: string | null,
  contentField?: string | null,
): string | null {
  const combined = `${codeField || ''} ${contentField || ''}`;
  const match = combined.match(/\b(UPG\d{6})\b/i);
  return match ? match[1].toUpperCase() : null;
}

export function compareSepayTokenConstantTime(
  authHeader: string | undefined,
  expected: string,
): boolean {
  if (!authHeader || !expected) return false;
  const cleaned = authHeader
    .replace(/^Apikey\s+/i, '')
    .replace(/^Bearer\s+/i, '')
    .trim();
  return safeConstantTimeEqual(cleaned, expected);
}

export function verifyGlobalSepayWebhookSecret(
  authHeader?: string,
  xSecretKey?: string,
): boolean {
  const candidates = [
    (process.env.SEPAY_PG_SECRET_KEY || '').trim(),
    (process.env.SEPAY_WEBHOOK_TOKEN || '').trim(),
  ].filter(Boolean);
  if (candidates.length === 0) {
    candidates.push('sepay_live_keochuan_2026');
  }

  for (const expected of candidates) {
    if (authHeader && compareSepayTokenConstantTime(authHeader, expected)) {
      return true;
    }
    if (xSecretKey && compareSepayTokenConstantTime(xSecretKey, expected)) {
      return true;
    }
  }
  return false;
}

/**
 * Chuẩn hóa payload IPN của SePay Payment Gateway ({ order, transaction }) về định dạng SePayWebhookPayload thống nhất
 */
export function normalizeIncomingSepayPayload(raw: any): SePayWebhookPayload {
  if (
    raw &&
    typeof raw === 'object' &&
    raw.order &&
    typeof raw.order === 'object' &&
    raw.order.order_invoice_number
  ) {
    const orderStatus = String(raw.order.order_status || '').toUpperCase();
    const txStatus = String(raw.transaction?.transaction_status || '').toUpperCase();
    const isPaid =
      ['CAPTURED', 'PAID', 'COMPLETED', 'SUCCESS'].includes(orderStatus) ||
      txStatus === 'APPROVED';
    const amt = Math.round(
      Number(
        raw.transaction?.transaction_amount ?? raw.order.order_amount ?? 0,
      ),
    );
    const inv = String(raw.order.order_invoice_number).trim();
    const txId = String(
      raw.transaction?.id ?? raw.order.id ?? `SEPAY-PG-IPN-${inv}`,
    ).trim();

    return {
      id: txId,
      referenceCode: txId,
      gateway: String(raw.transaction?.payment_method || 'SEPAY_PG'),
      code: inv,
      content: String(raw.order.order_description || inv),
      transferType: isPaid ? 'in' : 'pending_ignored',
      transferAmount: amt,
    };
  }
  return raw;
}

export function isMysqlDuplicateKeyError(err: any): boolean {
  const code = String(err?.code || err?.driverError?.code || '');
  const errno = Number(err?.errno || err?.driverError?.errno || 0);
  return code === 'ER_DUP_ENTRY' || errno === 1062;
}
