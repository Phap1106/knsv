import { Repository } from 'typeorm';
import { Deal } from '../entities/deal.entity';
import { User } from '../entities/user.entity';
import { PaymentClaim } from '../entities/payment-claim.entity';
import { PaymentTransaction } from '../entities/payment-transaction.entity';

export interface BankApiPollOutcome {
  apiErrorOrTimeout: boolean;
  matchedTx?: {
    gatewayTxId: string;
    amount: number;
    bankBrand: string;
    content: string;
    raw: any;
  };
}

export function isVietnamBankNightMaintenanceWindow(): boolean {
  const vnHour = (new Date().getUTCHours() + 7) % 24;
  const vnMin = new Date().getUTCMinutes();
  return (vnHour === 23 && vnMin >= 30) || (vnHour === 0 && vnMin <= 20);
}

export async function pollSepayTransactionsForClaim(params: {
  apiToken: string;
  deal: Deal;
  owner: User | null;
  claim: PaymentClaim;
  txRepo: Repository<PaymentTransaction>;
}): Promise<BankApiPollOutcome> {
  const baseUrl = (
    process.env.SEPAY_API_BASE_URL || 'https://userapi.sepay.vn/v2'
  ).replace(/\/+$/, '');
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5500);

  try {
    const resp = await fetch(`${baseUrl}/transactions?per_page=50`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${params.apiToken}`,
        'Content-Type': 'application/json',
      },
      signal: controller.signal,
    });

    if (resp.status >= 500 || resp.status === 429) {
      return { apiErrorOrTimeout: true };
    }
    if (!resp.ok) {
      return { apiErrorOrTimeout: false };
    }

    const json: any = await resp.json();
    const list: any[] = Array.isArray(json?.data)
      ? json.data
      : Array.isArray(json?.transactions)
        ? json.transactions
        : [];

    const expectedPayCode = params.deal.paymentCode.toUpperCase();
    const cleanClaimRef = (params.claim.bankRefCode || '').trim().toUpperCase();
    const totalDue = params.deal.baseAmount + params.deal.extraAmount;
    const remainingDue = Math.max(0, totalDue - (params.deal.paidAmount || 0));

    for (const item of list) {
      const amountIn = Math.floor(
        Number(item.amount_in ?? item.transferAmount ?? 0),
      );
      if (amountIn <= 0) continue;

      if (
        params.owner?.bankAccountNo &&
        item.account_number &&
        String(item.account_number).replace(/\D/g, '') !==
          params.owner.bankAccountNo.replace(/\D/g, '')
      ) {
        continue;
      }

      const content = String(
        item.transaction_content ?? item.content ?? '',
      ).trim();
      const codeField = String(item.code ?? '').trim();
      const refNum = String(
        item.reference_number ?? item.referenceCode ?? item.id ?? '',
      ).trim();
      if (!refNum) continue;

      const hasPaymentCode =
        content.toUpperCase().includes(expectedPayCode) ||
        codeField.toUpperCase().includes(expectedPayCode);

      const matchesExactClaimRef =
        cleanClaimRef.length >= 6 &&
        refNum.toUpperCase() === cleanClaimRef &&
        amountIn >= remainingDue;

      if (!hasPaymentCode && !matchesExactClaimRef) continue;

      const alreadyUsed = await params.txRepo.findOne({
        where: { gateway: 'SEPAY', gatewayTxId: refNum },
      });
      if (alreadyUsed) continue;

      return {
        apiErrorOrTimeout: false,
        matchedTx: {
          gatewayTxId: refNum,
          amount: amountIn,
          bankBrand: String(item.bank_brand_name ?? item.gateway ?? 'Bank API'),
          content: content || expectedPayCode,
          raw: item,
        },
      };
    }

    return { apiErrorOrTimeout: false };
  } catch {
    return { apiErrorOrTimeout: true };
  } finally {
    clearTimeout(timeout);
  }
}
