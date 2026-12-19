import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as crypto from 'crypto';
import { SubscriptionOrder } from '../entities/subscription-order.entity';
import { User } from '../entities/user.entity';
import { PaymentsService } from './payments.service';
import { AuthService } from '../auth/auth.service';

export interface SePayPgCheckoutBundle {
  enabled: boolean;
  env: 'sandbox' | 'production';
  merchantId: string;
  checkout_url: string;
  fields: Record<string, string | number>;
}

const SIGNED_CHECKOUT_FIELD_ALLOWLIST = new Set([
  'merchant',
  'env',
  'operation',
  'payment_method',
  'order_amount',
  'currency',
  'order_invoice_number',
  'order_description',
  'customer_id',
  'agreement_id',
  'agreement_name',
  'agreement_type',
  'agreement_payment_frequency',
  'agreement_amount_per_payment',
  'success_url',
  'error_url',
  'cancel_url',
  'order_id',
]);

const PAID_GATEWAY_STATUSES = new Set([
  'CAPTURED',
  'PAID',
  'COMPLETED',
  'SUCCESS',
]);

@Injectable()
export class SePayPgService {
  private readonly logger = new Logger(SePayPgService.name);

  constructor(
    @InjectRepository(SubscriptionOrder)
    private readonly orderRepo: Repository<SubscriptionOrder>,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    private readonly paymentsService: PaymentsService,
    private readonly authService: AuthService,
  ) {}

  private getPgConfig() {
    const merchantId = (process.env.SEPAY_PG_MERCHANT_ID || '').trim();
    const secretKey = (process.env.SEPAY_PG_SECRET_KEY || '').trim();
    const envRaw = (process.env.SEPAY_PG_ENV || 'production').trim().toLowerCase();
    const env: 'sandbox' | 'production' =
      envRaw === 'sandbox' ? 'sandbox' : 'production';

    const baseApiUrl =
      env === 'sandbox'
        ? 'https://pgapi-sandbox.sepay.vn/v1'
        : 'https://pgapi.sepay.vn/v1';
    const checkoutInitUrl =
      env === 'sandbox'
        ? 'https://pay-sandbox.sepay.vn/v1/checkout/init'
        : 'https://pay.sepay.vn/v1/checkout/init';

    return {
      enabled: Boolean(merchantId && secretKey),
      env,
      merchantId,
      secretKey,
      baseApiUrl,
      checkoutInitUrl,
    };
  }

  private getFrontendOrigin(): string {
    const raw = (process.env.FRONTEND_URL || 'http://localhost:3000')
      .split(',')[0]
      .trim();
    return raw.replace(/\/+$/, '') || 'http://localhost:3000';
  }

  /**
   * Ký HMAC-SHA256 chuẩn 100% theo đặc tả SePay Payment Gateway SDK (sepay-pg-node)
   */
  signCheckoutFields(
    fields: Record<string, string | number | undefined>,
    secretKey: string,
  ): string {
    const signedParts: string[] = [];
    for (const key of Object.keys(fields)) {
      if (!SIGNED_CHECKOUT_FIELD_ALLOWLIST.has(key)) continue;
      if (fields[key] === undefined) continue;
      signedParts.push(`${key}=${fields[key] ?? ''}`);
    }
    return crypto
      .createHmac('sha256', secretKey)
      .update(signedParts.join(','))
      .digest('base64');
  }

  buildCheckoutForOrder(
    order: SubscriptionOrder,
    returnPath = '/dashboard/billing',
  ): SePayPgCheckoutBundle | null {
    const cfg = this.getPgConfig();
    if (!cfg.enabled) return null;

    const cleanPath = returnPath.startsWith('/') ? returnPath : '/dashboard/billing';
    const baseReturnUrl = `${this.getFrontendOrigin()}${cleanPath}`;
    const encodedCode = encodeURIComponent(order.upgradeCode);
    const description = `Nang cap goi PactVault ${order.targetPlan} ${order.upgradeCode}`;

    // Giữ nguyên thứ tự khóa chuẩn như sepay-pg-node initOneTimePaymentFields
    const unsignedFields: Record<string, string | number> = {
      payment_method: 'BANK_TRANSFER',
      order_invoice_number: order.upgradeCode,
      order_amount: Math.round(Number(order.amount)),
      currency: 'VND',
      order_description: description,
      success_url: `${baseReturnUrl}?upgrade=success&code=${encodedCode}`,
      error_url: `${baseReturnUrl}?upgrade=error&code=${encodedCode}`,
      cancel_url: `${baseReturnUrl}?upgrade=cancel&code=${encodedCode}`,
      merchant: cfg.merchantId,
      operation: 'PURCHASE',
    };

    const signature = this.signCheckoutFields(unsignedFields, cfg.secretKey);
    return {
      enabled: true,
      env: cfg.env,
      merchantId: cfg.merchantId,
      checkout_url: cfg.checkoutInitUrl,
      fields: {
        ...unsignedFields,
        signature,
      },
    };
  }

  async initCheckoutByOrderCode(
    userId: string,
    upgradeCodeInput: string,
    returnPath?: string,
  ) {
    const code = String(upgradeCodeInput || '').trim().toUpperCase();
    const order = await this.orderRepo.findOne({
      where: { upgradeCode: code, userId },
    });
    if (!order) {
      throw new NotFoundException(`Không tìm thấy đơn nâng cấp ${code}`);
    }
    if (order.status === 'PAID') {
      throw new BadRequestException('Đơn nâng cấp này đã được thanh toán hoàn tất');
    }
    if (order.status === 'CANCELLED' || this.isOrderExpired15m(order)) {
      if (order.status === 'PENDING') {
        order.status = 'CANCELLED';
        await this.orderRepo.save(order);
        this.cancelOrderOnGatewayBestEffort(order.upgradeCode).catch(() => null);
      }
      throw new BadRequestException(
        'Đơn nâng cấp này đã quá hạn 15 phút và tự động hủy. Vui lòng tạo đơn mới.',
      );
    }
    const sepayPg = this.buildCheckoutForOrder(order, returnPath);
    if (!sepayPg) {
      throw new ServiceUnavailableException(
        'Chưa cấu hình SEPAY_PG_MERCHANT_ID và SEPAY_PG_SECRET_KEY trong .env',
      );
    }
    return { order, sepayPg };
  }

  private isOrderExpired15m(order: SubscriptionOrder): boolean {
    const ttlMs =
      Math.max(1, Number(process.env.UPGRADE_ORDER_TTL_MINUTES || 15)) * 60 * 1000;
    const expMs = order.expiresAt
      ? new Date(order.expiresAt).getTime()
      : new Date(order.createdAt).getTime() + ttlMs;
    return expMs <= Date.now();
  }

  async cancelOrderOnGatewayBestEffort(upgradeCode: string): Promise<void> {
    const cfg = this.getPgConfig();
    if (!cfg.enabled || !upgradeCode) return;
    const basic = Buffer.from(`${cfg.merchantId}:${cfg.secretKey}`).toString('base64');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    try {
      await fetch(`${cfg.baseApiUrl}/order/cancel`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Basic ${basic}`,
        },
        body: JSON.stringify({ order_invoice_number: upgradeCode }),
        signal: controller.signal,
      });
    } catch {
      // Bỏ qua nếu đơn chưa khởi tạo trên cổng SePay
    } finally {
      clearTimeout(timer);
    }
  }

  async cancelPendingOrderByUser(userId: string, upgradeCodeInput: string) {
    const code = String(upgradeCodeInput || '').trim().toUpperCase();
    const order = await this.orderRepo.findOne({
      where: { upgradeCode: code, userId },
    });
    if (!order) {
      throw new NotFoundException(`Không tìm thấy đơn nâng cấp ${code}`);
    }
    if (order.status === 'PAID') {
      throw new BadRequestException('Đơn đã thanh toán thành công, không thể hủy');
    }
    await this.cancelOrderOnGatewayBestEffort(order.upgradeCode);
    await this.orderRepo.delete({ id: order.id, status: 'PENDING' });
    await this.orderRepo.delete({ id: order.id, status: 'CANCELLED' });
    return {
      cancelled: true,
      purgedFromDb: true,
      upgradeCode: code,
      message: `Đã hủy và dọn sạch đơn chưa thanh toán ${code}.`,
    };
  }

  private async callSePayPgApi(endpoint: string): Promise<any | null> {
    const cfg = this.getPgConfig();
    if (!cfg.enabled) return null;

    const basic = Buffer.from(`${cfg.merchantId}:${cfg.secretKey}`).toString('base64');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    try {
      const res = await fetch(`${cfg.baseApiUrl}/${endpoint.replace(/^\/+/, '')}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Basic ${basic}`,
        },
        signal: controller.signal,
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (err: any) {
      this.logger.warn(`SePay PG API request failed (${endpoint}): ${err?.message || err}`);
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  private evaluateGatewayOrderPaid(pgOrder: any, requiredAmount: number): {
    isPaid: boolean;
    gatewayStatus: string;
    gatewayTxId: string;
    paidAmount: number;
  } {
    if (!pgOrder || typeof pgOrder !== 'object') {
      return { isPaid: false, gatewayStatus: 'NOT_FOUND', gatewayTxId: '', paidAmount: 0 };
    }
    const gatewayStatus = String(
      pgOrder.order_status ?? pgOrder.payment_status ?? pgOrder.status ?? 'PENDING',
    ).toUpperCase();

    const txs: any[] = Array.isArray(pgOrder.transactions) ? pgOrder.transactions : [];
    const approvedTx = txs.find(
      (t) =>
        String(t?.transaction_status || '').toUpperCase() === 'APPROVED' &&
        String(t?.transaction_type || 'PAYMENT').toUpperCase() === 'PAYMENT',
    );

    const rawAmount = Number(
      approvedTx?.transaction_amount ?? pgOrder.order_amount ?? 0,
    );
    const paidAmount = Number.isFinite(rawAmount) ? Math.round(rawAmount) : 0;
    const statusOk = PAID_GATEWAY_STATUSES.has(gatewayStatus) || Boolean(approvedTx);
    const amountOk = paidAmount <= 0 ? PAID_GATEWAY_STATUSES.has(gatewayStatus) : paidAmount >= requiredAmount;

    const gatewayTxId = String(
      approvedTx?.id ?? pgOrder.id ?? pgOrder.order_id ?? `SEPAY-PG-${pgOrder.order_invoice_number}`,
    ).trim();

    return {
      isPaid: statusOk && amountOk,
      gatewayStatus,
      gatewayTxId,
      paidAmount: paidAmount || requiredAmount,
    };
  }

  /**
   * Đối soát tức thì qua API SePay PG bằng Mã đơn (UPGxxxxxx) HOẶC Mã tham chiếu giao dịch chuyển khoản
   */
  async syncUpgradeOrderByCodeOrTransferRef(
    userId: string,
    input: {
      upgradeCode?: string;
      transferCode?: string;
      callbackHint?: string;
    },
  ) {
    const rawCode = String(input?.transferCode || input?.upgradeCode || '').trim();
    const extractedUpg = rawCode.match(/\b(UPG\d{6})\b/i)?.[1]?.toUpperCase() || null;

    let order: SubscriptionOrder | null = null;
    let matchedPgOrderFromRef: any | null = null;

    if (extractedUpg) {
      order = await this.orderRepo.findOne({
        where: { upgradeCode: extractedUpg, userId },
      });
      if (!order) {
        throw new NotFoundException(
          `Không tìm thấy mã đơn nâng cấp ${extractedUpg} thuộc tài khoản của bạn`,
        );
      }
    } else if (rawCode.length >= 4) {
      // Người dùng nhập Mã giao dịch chuyển khoản / Order ID của SePay
      order = await this.orderRepo.findOne({
        where: { gatewayTxId: rawCode, userId },
      });

      if (!order) {
        const userOrders = await this.orderRepo.find({
          where: { userId },
          order: { createdAt: 'DESC' },
          take: 20,
        });
        const userOrderMap = new Map(
          userOrders.map((o) => [o.upgradeCode.toUpperCase(), o]),
        );

        const listRes = await this.callSePayPgApi('order?per_page=25');
        const pgOrders: any[] = Array.isArray(listRes?.data) ? listRes.data : [];
        const needle = rawCode.toLowerCase();

        for (const item of pgOrders) {
          const inv = String(item?.order_invoice_number || '').toUpperCase();
          const candidateOrder = userOrderMap.get(inv);
          if (!candidateOrder) continue;

          const detailRes = await this.callSePayPgApi(
            `order/detail/${encodeURIComponent(inv)}`,
          );
          const detail = detailRes?.data || item;
          const txs: any[] = Array.isArray(detail?.transactions)
            ? detail.transactions
            : [];

          const matchesRef =
            String(detail?.id || '').toLowerCase().includes(needle) ||
            String(detail?.order_id || '').toLowerCase().includes(needle) ||
            String(detail?.order_description || '').toLowerCase().includes(needle) ||
            txs.some((t) => String(t?.id || '').toLowerCase().includes(needle));

          if (matchesRef) {
            order = candidateOrder;
            matchedPgOrderFromRef = detail;
            break;
          }
        }
      }

      if (!order) {
        throw new NotFoundException(
          `Không tìm thấy giao dịch SePay nào khớp với mã "${rawCode}" cho tài khoản của bạn. Vui lòng nhập đúng mã UPGxxxxxx hoặc mã giao dịch SePay.`,
        );
      }
    } else {
      order = await this.orderRepo.findOne({
        where: { userId, status: 'PENDING' },
        order: { createdAt: 'DESC' },
      });
      if (!order) {
        const profile = await this.authService.getProfile(userId);
        return {
          synced: false,
          alreadyPaid: false,
          status: 'NO_PENDING_ORDER',
          gatewayStatus: 'NONE',
          user: profile,
          message: 'Hiện không có đơn nâng cấp nào đang chờ thanh toán.',
        };
      }
    }

    if (order.status === 'PAID') {
      const profile = await this.authService.getProfile(userId);
      return {
        synced: false,
        alreadyPaid: true,
        upgraded: true,
        status: 'PAID',
        gatewayStatus: 'CAPTURED',
        upgradeCode: order.upgradeCode,
        targetPlan: order.targetPlan,
        amount: order.amount,
        gatewayTxId: order.gatewayTxId,
        paidAt: order.paidAt,
        user: profile,
        message: `Đơn ${order.upgradeCode} đã được xác nhận thanh toán trước đó. Gói ${order.targetPlan} đang hoạt động.`,
      };
    }

    const detailJson =
      matchedPgOrderFromRef
        ? { data: matchedPgOrderFromRef }
        : await this.callSePayPgApi(
            `order/detail/${encodeURIComponent(order.upgradeCode)}`,
          );
    const pgOrder = detailJson?.data ?? null;
    const check = this.evaluateGatewayOrderPaid(pgOrder, order.amount);

    if (!check.isPaid) {
      if (order.status === 'CANCELLED' || this.isOrderExpired15m(order)) {
        await this.cancelOrderOnGatewayBestEffort(order.upgradeCode);
        order.status = 'CANCELLED';
        await this.orderRepo.save(order);
        const profile = await this.authService.getProfile(userId);
        return {
          synced: false,
          alreadyPaid: false,
          upgraded: false,
          status: 'CANCELLED',
          gatewayStatus: 'EXPIRED_15M',
          upgradeCode: order.upgradeCode,
          targetPlan: order.targetPlan,
          amount: order.amount,
          user: profile,
          message: `Đơn ${order.upgradeCode} đã quá 15 phút chưa thanh toán và tự động hủy để tránh tồn đọng dữ liệu.`,
        };
      }

      const profile = await this.authService.getProfile(userId);
      return {
        synced: false,
        alreadyPaid: false,
        upgraded: false,
        status: 'PENDING',
        gatewayStatus: check.gatewayStatus,
        upgradeCode: order.upgradeCode,
        targetPlan: order.targetPlan,
        amount: order.amount,
        callbackHint: input?.callbackHint || null,
        user: profile,
        message:
          check.gatewayStatus === 'NOT_FOUND'
            ? `Đang chờ bạn hoàn tất chuyển khoản trên cổng SePay cho mã ${order.upgradeCode} (tự động kiểm tra mỗi 5 giây)...`
            : `Hệ thống SePay đang ghi nhận trạng thái ${check.gatewayStatus} cho mã ${order.upgradeCode} — tự động kiểm tra lại sau 5 giây...`,
      };
    }

    const upgradeRes = await this.paymentsService.activateSubscriptionUpgradeOrder({
      upgradeCode: order.upgradeCode,
      gatewayTxId: check.gatewayTxId,
      amount: Math.max(order.amount, check.paidAmount),
    });

    const refreshedProfile = await this.authService.getProfile(userId);
    const refreshedOrder = await this.orderRepo.findOne({ where: { id: order.id } });

    return {
      synced: !upgradeRes.duplicate,
      alreadyPaid: Boolean(upgradeRes.duplicate),
      upgraded: Boolean(upgradeRes.upgraded),
      status: 'PAID',
      gatewayStatus: check.gatewayStatus,
      upgradeCode: order.upgradeCode,
      targetPlan: order.targetPlan,
      amount: order.amount,
      gatewayTxId: refreshedOrder?.gatewayTxId || check.gatewayTxId,
      paidAt: refreshedOrder?.paidAt || new Date(),
      user: refreshedProfile,
      message: `Thanh toán thành công! Đã kích hoạt gói PactVault ${order.targetPlan} (30 ngày không giới hạn).`,
    };
  }
}
