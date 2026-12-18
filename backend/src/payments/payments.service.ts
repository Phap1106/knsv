import {
  Injectable,
  UnauthorizedException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { DataSource, Repository } from 'typeorm';
import { InjectRepository } from '@nestjs/typeorm';
import * as crypto from 'crypto';
import { Deal } from '../entities/deal.entity';
import { PaymentTransaction } from '../entities/payment-transaction.entity';
import { SubscriptionOrder } from '../entities/subscription-order.entity';
import { RoomMessage } from '../entities/room-message.entity';
import { User } from '../entities/user.entity';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { safeConstantTimeEqual } from '../common/shared.util';
import { SmartNotificationService } from '../notifications/smart-notification.service';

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

@Injectable()
export class PaymentsService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(Deal)
    private readonly dealRepo: Repository<Deal>,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    private readonly realtimeGateway: RealtimeGateway,
    private readonly smartNotificationService: SmartNotificationService,
  ) {}

  extractDealPaymentCode(
    codeField?: string | null,
    contentField?: string | null,
  ): string | null {
    const combined = `${codeField || ''} ${contentField || ''}`;
    const match = combined.match(/\b((?:PV|KC)\d{6})\b/i);
    return match ? match[1].toUpperCase() : null;
  }

  extractUpgradeOrderCode(
    codeField?: string | null,
    contentField?: string | null,
  ): string | null {
    const combined = `${codeField || ''} ${contentField || ''}`;
    const match = combined.match(/\b(UPG\d{6})\b/i);
    return match ? match[1].toUpperCase() : null;
  }

  private safeCompareToken(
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

  /**
   * 1. Webhook SePay Cá Nhân Cô Lập Theo Từng User (POST /api/webhooks/sepay/u/:userWebhookKey)
   */
  async handlePersonalSepayWebhook(
    userWebhookKey: string,
    payload: SePayWebhookPayload,
    authHeader?: string,
  ) {
    if (!userWebhookKey) {
      throw new UnauthorizedException('Thiếu khóa định danh Webhook người dùng');
    }
    const user = await this.userRepo.findOne({ where: { userWebhookKey } });
    if (!user) {
      throw new UnauthorizedException('Đường dẫn SePay Webhook người dùng không hợp lệ');
    }

    if (
      user.sepayApiToken &&
      !this.safeCompareToken(authHeader, user.sepayApiToken)
    ) {
      const globalExpected =
        process.env.SEPAY_WEBHOOK_TOKEN || 'sepay_live_keochuan_2026';
      if (!this.safeCompareToken(authHeader, globalExpected)) {
        throw new UnauthorizedException('Sai SePay Apikey của tài khoản người dùng');
      }
    }

    return this.validateAndDispatchSepay(payload, user.id);
  }

  /**
   * 2. Webhook SePay Hệ Thống (Xử lý cả Nâng cấp tài khoản UPGxxxxxx & Thanh toán Phòng KCxxxxxx)
   */
  async handleGlobalSepayWebhook(
    payload: SePayWebhookPayload,
    authHeader?: string,
  ) {
    const expected =
      process.env.SEPAY_WEBHOOK_TOKEN || 'sepay_live_keochuan_2026';
    if (!this.safeCompareToken(authHeader, expected)) {
      throw new UnauthorizedException(
        'Xác thực SePay Webhook thất bại (Sai hoặc thiếu Header Authorization: Apikey)',
      );
    }

    return this.validateAndDispatchSepay(payload, undefined);
  }

  private async validateAndDispatchSepay(
    payload: SePayWebhookPayload,
    scopedOwnerUserId?: string,
  ) {
    if (!payload || typeof payload !== 'object') {
      throw new BadRequestException('Payload SePay không hợp lệ');
    }

    if (String(payload.transferType || '').toLowerCase() !== 'in') {
      return {
        success: true,
        ignored: true,
        reason: 'Bỏ qua giao dịch tiền ra (transferType != in)',
      };
    }

    const amount = Math.floor(Number(payload.transferAmount || 0));
    if (amount <= 0) {
      throw new BadRequestException('Số tiền giao dịch phải lớn hơn 0');
    }

    const gatewayTxId = String(
      payload.referenceCode || payload.id || '',
    ).trim();
    if (!gatewayTxId) {
      throw new BadRequestException(
        'Thiếu mã tham chiếu giao dịch (id / referenceCode)',
      );
    }

    // Kiểm tra xem đây có phải giao dịch Nâng cấp Gói Trả Phí (UPGxxxxxx) không
    if (!scopedOwnerUserId) {
      const upgradeCode = this.extractUpgradeOrderCode(
        payload.code,
        payload.content,
      );
      if (upgradeCode) {
        return this.processSubscriptionUpgradeTransaction({
          upgradeCode,
          gatewayTxId,
          amount,
        });
      }
    }

    const paymentCode = this.extractDealPaymentCode(
      payload.code,
      payload.content,
    );
    if (!paymentCode) {
      return {
        success: true,
        matched: false,
        reason:
          'Không tìm thấy mã thanh toán Phòng (PVxxxxxx / KCxxxxxx) hoặc mã Nâng cấp (UPGxxxxxx)',
      };
    }

    return this.processDealPaymentTransaction({
      gateway: 'SEPAY',
      gatewayTxId,
      paymentCode,
      scopedOwnerUserId,
      amount,
      bankBrand: payload.gateway || 'Bank',
      transferContent: payload.content || paymentCode,
      rawPayload: payload,
    });
  }

  /**
   * Xử lý tự động Nâng cấp gói PRO / STUDIO cho tài khoản khi nhận đủ tiền VietQR UPGxxxxxx
   */
  private async processSubscriptionUpgradeTransaction(params: {
    upgradeCode: string;
    gatewayTxId: string;
    amount: number;
  }) {
    const res = await this.dataSource.transaction(async (manager) => {
      const orderRepo = manager.getRepository(SubscriptionOrder);
      const userRepo = manager.getRepository(User);

      const order = await orderRepo.findOne({
        where: { upgradeCode: params.upgradeCode },
      });
      if (!order) {
        return {
          success: true,
          matched: false,
          reason: `Không tìm thấy đơn nâng cấp ${params.upgradeCode}`,
        };
      }

      if (order.status === 'PAID') {
        return {
          success: true,
          duplicate: true,
          upgraded: true,
          userId: order.userId,
          planTier: order.targetPlan,
        };
      }

      if (params.amount < order.amount) {
        return {
          success: true,
          matched: true,
          upgraded: false,
          reason: `Số tiền chuyển (${params.amount}đ) nhỏ hơn giá gói (${order.amount}đ)`,
        };
      }

      order.status = 'PAID';
      order.gatewayTxId = params.gatewayTxId;
      order.paidAt = new Date();
      await orderRepo.save(order);

      const user = await userRepo.findOne({ where: { id: order.userId } });
      let expiresAt: Date | null = null;
      if (user) {
        user.planTier = order.targetPlan;
        const baseTime =
          user.planExpiresAt && new Date(user.planExpiresAt).getTime() > Date.now()
            ? new Date(user.planExpiresAt).getTime()
            : Date.now();
        expiresAt = new Date(baseTime + 30 * 24 * 60 * 60 * 1000);
        user.planExpiresAt = expiresAt;
        await userRepo.save(user);
      }

      return {
        success: true,
        duplicate: false,
        matched: true,
        upgraded: true,
        userId: order.userId,
        planTier: order.targetPlan,
        planExpiresAt: expiresAt,
      };
    });

    if (res.upgraded && !res.duplicate && res.userId) {
      this.realtimeGateway.emitUserEvent(res.userId, 'SUBSCRIPTION_UPGRADED', {
        planTier: res.planTier,
        planExpiresAt: res.planExpiresAt,
      });
    }

    return res;
  }

  /**
   * 3. Chủ phòng xác nhận trực tiếp đã nhận tiền chuyển khoản ngân hàng (Dành cho tài khoản chưa gắn SePay)
   */
  async confirmDirectBankReceiptByOwner(
    userId: string,
    dealId: string,
    receivedAmount?: number,
    bankReference?: string,
  ) {
    const deal = await this.dealRepo.findOne({ where: { id: dealId, userId } });
    if (!deal) {
      throw new NotFoundException('Không tìm thấy Phòng giao dịch này');
    }
    const totalDue = deal.baseAmount + deal.extraAmount;
    const remaining = Math.max(0, totalDue - deal.paidAmount);
    if (remaining <= 0 && !receivedAmount) {
      throw new BadRequestException('Phòng này đã được thanh toán đủ');
    }

    const amount =
      receivedAmount && receivedAmount > 0
        ? Math.floor(receivedAmount)
        : remaining;
    const refCode =
      bankReference?.trim() || `OWNER_CONF_${Date.now()}_${deal.roomCode}`;

    return this.processDealPaymentTransaction({
      gateway: 'SEPAY',
      gatewayTxId: refCode,
      paymentCode: deal.paymentCode,
      scopedOwnerUserId: userId,
      amount,
      bankBrand: 'Xác nhận trực tiếp từ Chủ phòng',
      transferContent: `XAC NHAN CHUYEN KHOAN ${deal.paymentCode}`,
      rawPayload: { confirmedByOwnerId: userId, amount, refCode },
    });
  }

  async processVerifiedBankApiPollMatch(params: {
    dealId: string;
    paymentCode: string;
    gatewayTxId: string;
    amount: number;
    bankBrand: string;
    transferContent: string;
    rawPayload: any;
  }) {
    return this.processDealPaymentTransaction({
      gateway: 'SEPAY',
      gatewayTxId: params.gatewayTxId,
      paymentCode: params.paymentCode,
      amount: params.amount,
      bankBrand: params.bankBrand,
      transferContent: params.transferContent,
      rawPayload: params.rawPayload,
    });
  }

  private async processDealPaymentTransaction(params: {
    gateway: 'SEPAY' | 'PAYOS';
    gatewayTxId: string;
    paymentCode: string;
    scopedOwnerUserId?: string;
    amount: number;
    bankBrand: string;
    transferContent: string;
    rawPayload: any;
  }) {
    const txResult = await this.dataSource.transaction(async (manager) => {
      const dealRepo = manager.getRepository(Deal);
      const txRepo = manager.getRepository(PaymentTransaction);
      const msgRepo = manager.getRepository(RoomMessage);

      const existingTx = await txRepo.findOne({
        where: {
          gateway: params.gateway,
          gatewayTxId: params.gatewayTxId,
        },
      });

      if (existingTx) {
        const existingDeal = await dealRepo.findOne({
          where: { id: existingTx.dealId },
        });
        return {
          success: true,
          duplicate: true,
          unlocked: existingDeal
            ? existingDeal.paidAmount >=
              existingDeal.baseAmount + existingDeal.extraAmount
            : false,
          roomCode: existingDeal?.roomCode,
          dealSlug: existingDeal?.publicSlug,
          paidAmount: existingDeal?.paidAmount || 0,
        };
      }

      const whereClause: any = { paymentCode: params.paymentCode };
      if (params.scopedOwnerUserId) {
        whereClause.userId = params.scopedOwnerUserId;
      }

      const deal = await dealRepo.findOne({ where: whereClause });
      if (!deal) {
        return {
          success: true,
          matched: false,
          reason: `Không tìm thấy Phòng khớp mã ${params.paymentCode}`,
        };
      }

      const paymentTx = txRepo.create({
        id: crypto.randomUUID(),
        dealId: deal.id,
        gateway: params.gateway,
        gatewayTxId: params.gatewayTxId,
        amount: params.amount,
        transferContent: params.transferContent.slice(0, 250),
        bankBrand: params.bankBrand.slice(0, 50),
        rawWebhookJson: JSON.stringify(params.rawPayload),
      });
      await txRepo.save(paymentTx);

      const wasAlreadyUnlocked =
        deal.dealStatus === 'COMPLETED_UNLOCKED' ||
        (deal.paidAmount || 0) >= deal.baseAmount + deal.extraAmount;

      deal.paidAmount = (deal.paidAmount || 0) + params.amount;
      const totalAmount = deal.baseAmount + deal.extraAmount;
      const remainingAmount = Math.max(0, totalAmount - deal.paidAmount);
      const unlocked = deal.paidAmount >= totalAmount;

      if (unlocked) {
        deal.dealStatus = 'COMPLETED_UNLOCKED';
        if (!wasAlreadyUnlocked) {
          const userRepo = manager.getRepository(User);
          const owner = await userRepo.findOne({ where: { id: deal.userId } });
          if (owner) {
            owner.completedDealsCount = (owner.completedDealsCount || 0) + 1;
            await userRepo.save(owner);
          }
        }
      }
      await dealRepo.save(deal);

      await msgRepo.save(
        msgRepo.create({
          id: crypto.randomUUID(),
          dealId: deal.id,
          senderRole: 'SYSTEM',
          senderName: 'PactVault',
          messageType: 'SYSTEM_EVENT',
          content: unlocked
            ? `Đã ghi nhận thanh toán +${params.amount.toLocaleString('vi-VN')}đ (${params.gatewayTxId}). Phòng đã nhận đủ 100% và tự động mở khóa tệp gốc.`
            : `Đã ghi nhận thanh toán một phần +${params.amount.toLocaleString('vi-VN')}đ. Số dư còn lại để mở khóa: ${remainingAmount.toLocaleString('vi-VN')}đ.`,
        }),
      );

      return {
        success: true,
        duplicate: false,
        matched: true,
        unlocked,
        dealId: deal.id,
        roomCode: deal.roomCode,
        dealSlug: deal.publicSlug,
        dealStatus: deal.dealStatus,
        receivedAmount: params.amount,
        paidAmount: deal.paidAmount,
        totalAmount,
        remainingAmount,
        transactionId: paymentTx.id,
      };
    });

    if (txResult.matched && !txResult.duplicate && txResult.roomCode) {
      this.realtimeGateway.emitRoomEvent(
        txResult.roomCode,
        txResult.dealSlug,
        txResult.unlocked ? 'PAYMENT_CONFIRMED' : 'PARTIAL_PAYMENT_RECEIVED',
        {
          unlocked: txResult.unlocked,
          dealStatus: txResult.dealStatus,
          receivedAmount: txResult.receivedAmount,
          paidAmount: txResult.paidAmount,
          totalAmount: txResult.totalAmount,
          remainingAmount: txResult.remainingAmount,
        },
      );

      if (txResult.unlocked && txResult.dealId) {
        const unlockedDeal = await this.dealRepo.findOne({
          where: { id: txResult.dealId },
        });
        if (unlockedDeal) {
          await this.smartNotificationService.notifyCounterpart({
            dealId: unlockedDeal.id,
            roomCode: unlockedDeal.roomCode,
            ownerUserId: unlockedDeal.userId,
            targetRole: 'CLIENT',
            category: 'PAYMENT_UNLOCKED',
            priority: 'CRITICAL',
            senderName: 'PactVault @bot',
            title: `🎉 @bot [Phòng #${unlockedDeal.roomCode}] Đã mở khóa 100% tệp gốc!`,
            body: `Đã xác nhận thanh toán đủ ${txResult.totalAmount.toLocaleString('vi-VN')}đ. Mời bạn vào tải tệp gốc chất lượng cao và đánh giá dịch vụ!`,
            deepLinkPath: `/room/${unlockedDeal.roomCode}`,
          });
        }
      }
    }

    return txResult;
  }
}
