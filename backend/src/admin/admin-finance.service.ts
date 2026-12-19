import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { User } from '../entities/user.entity';
import { SubscriptionOrder } from '../entities/subscription-order.entity';
import { ReferralReward } from '../entities/referral-reward.entity';
import { ReferralPayout } from '../entities/referral-payout.entity';
import { EmailDeliveryService } from '../auth/email-delivery.service';
import { ReferralsService } from '../referrals/referrals.service';
import { buildVietQrImageUrl } from '../common/shared.util';

@Injectable()
export class AdminFinanceService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    @InjectRepository(SubscriptionOrder)
    private readonly orderRepo: Repository<SubscriptionOrder>,
    @InjectRepository(ReferralReward)
    private readonly rewardRepo: Repository<ReferralReward>,
    @InjectRepository(ReferralPayout)
    private readonly payoutRepo: Repository<ReferralPayout>,
    private readonly emailDeliveryService: EmailDeliveryService,
    private readonly referralsService: ReferralsService,
  ) {}

  async getFinanceOverview() {
    const [orders, payouts, users] = await Promise.all([
      this.orderRepo.find({
        relations: ['user'],
        order: { createdAt: 'DESC' },
        take: 100,
      }),
      this.payoutRepo.find({ order: { createdAt: 'DESC' }, take: 80 }),
      this.userRepo.find({ order: { commissionBalance: 'DESC' } }),
    ]);

    const userMap = new Map(users.map((u) => [u.id, u]));
    const realRevenueVnd = orders
      .filter(
        (o) =>
          o.status === 'PAID' &&
          o.isRevenueCounted &&
          o.orderSource === 'SEPAY',
      )
      .reduce((s, o) => s + Number(o.amount || 0), 0);
    const adminFreeGrantsCount = orders.filter(
      (o) => o.orderSource === 'ADMIN_GRANT',
    ).length;
    const walletRedemptionsVnd = orders
      .filter((o) => o.orderSource === 'COMMISSION_WALLET')
      .reduce((s, o) => s + Number(o.amount || 0), 0);

    const totalWalletBalancesVnd = users.reduce(
      (s, u) => s + Number(u.commissionBalance || 0),
      0,
    );
    const paidOutBankVnd = payouts
      .filter((p) => p.payoutType === 'BANK_WITHDRAWAL' && p.status === 'PAID')
      .reduce((s, p) => s + Number(p.amount || 0), 0);

    return {
      summary: {
        realRevenueVnd,
        adminFreeGrantsCount,
        walletRedemptionsVnd,
        totalWalletBalancesVnd,
        paidOutBankVnd,
        pendingWithdrawalsCount: payouts.filter(
          (p) => p.payoutType === 'BANK_WITHDRAWAL' && p.status === 'PENDING',
        ).length,
      },
      payoutRequests: payouts.map((p) => {
        const u = userMap.get(p.userId);
        return {
          ...p,
          userEmail: u?.email || '—',
          userName: u?.fullName || '—',
          vietQrUrl:
            p.payoutType === 'BANK_WITHDRAWAL' &&
            p.bankBin &&
            p.bankAccountNo &&
            p.bankAccountName
              ? buildVietQrImageUrl({
                  bankBin: p.bankBin,
                  accountNo: p.bankAccountNo,
                  accountName: p.bankAccountName,
                  amount: p.amount,
                  addInfo: `PACTVAULT REF ${p.id.slice(0, 6).toUpperCase()}`,
                })
              : null,
        };
      }),
      orderLedger: orders.map((o) => ({
        id: o.id,
        upgradeCode: o.upgradeCode,
        targetPlan: o.targetPlan,
        amount: o.amount,
        status: o.status,
        orderSource: o.orderSource || 'SEPAY',
        isRevenueCounted: Boolean(o.isRevenueCounted),
        adminNote: o.adminNote,
        paidAt: o.paidAt,
        createdAt: o.createdAt,
        userEmail: o.user?.email || '—',
        userName: o.user?.fullName || '—',
      })),
      userBalances: users
        .filter((u) => u.commissionBalance > 0 || u.totalCommissionEarned > 0)
        .map((u) => ({
          id: u.id,
          email: u.email,
          fullName: u.fullName,
          referralCode: u.referralCode,
          commissionBalance: u.commissionBalance,
          totalCommissionEarned: u.totalCommissionEarned,
          bankShortName: u.bankShortName,
          bankAccountNo: u.bankAccountNo,
        })),
    };
  }

  async processPayoutRequest(
    payoutId: string,
    dto: { action: 'APPROVE_PAID' | 'REJECT_REFUND'; adminNote?: string },
  ) {
    if (dto?.action !== 'APPROVE_PAID' && dto?.action !== 'REJECT_REFUND') {
      throw new BadRequestException(
        'Hành động duyệt phải là APPROVE_PAID hoặc REJECT_REFUND',
      );
    }

    return this.dataSource.transaction(async (manager) => {
      const payoutRepo = manager.getRepository(ReferralPayout);
      const userRepo = manager.getRepository(User);

      const payout = await payoutRepo.findOne({
        where: { id: payoutId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!payout) throw new NotFoundException('Không tìm thấy yêu cầu rút hoa hồng');
      if (payout.status !== 'PENDING') {
        throw new BadRequestException('Yêu cầu này đã được xử lý trước đó');
      }

      if (dto.action === 'APPROVE_PAID') {
        payout.status = 'PAID';
        payout.adminNote =
          dto.adminNote?.trim() || 'Đã chuyển khoản thanh toán hoa hồng';
        payout.processedAt = new Date();
        await payoutRepo.save(payout);
        return {
          processed: true,
          status: 'PAID',
          message: 'Đã xác nhận thanh toán lệnh rút hoa hồng.',
        };
      }

      const user = await userRepo.findOne({
        where: { id: payout.userId },
        lock: { mode: 'pessimistic_write' },
      });
      if (user) {
        user.commissionBalance =
          Number(user.commissionBalance || 0) + payout.amount;
        await userRepo.save(user);
      }
      payout.status = 'REJECTED';
      payout.adminNote =
        dto.adminNote?.trim() ||
        'Từ chối lệnh rút & hoàn lại số dư vào Ví hoa hồng';
      payout.processedAt = new Date();
      await payoutRepo.save(payout);

      return {
        processed: true,
        status: 'REJECTED',
        message:
          'Đã từ chối lệnh rút và hoàn trả toàn bộ số dư về Ví người dùng.',
      };
    });
  }

  async adjustUserBalance(
    targetUserId: string,
    dto: { deltaAmount: number; reason: string },
  ) {
    const delta = Math.round(Number(dto?.deltaAmount || 0));
    const reason = String(dto?.reason || '').trim();
    if (!Number.isFinite(delta) || delta === 0) {
      throw new BadRequestException('Số tiền điều chỉnh phải khác 0.');
    }
    if (reason.length < 4) {
      throw new BadRequestException('Vui lòng nhập lý do điều chỉnh số dư.');
    }

    return this.dataSource.transaction(async (manager) => {
      const userRepo = manager.getRepository(User);
      const user = await userRepo.findOne({
        where: { id: targetUserId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!user) throw new NotFoundException('Không tìm thấy tài khoản.');
      const next = Number(user.commissionBalance || 0) + delta;
      if (next < 0) {
        throw new BadRequestException('Số dư sau điều chỉnh không được âm.');
      }
      user.commissionBalance = next;
      if (delta > 0) {
        user.totalCommissionEarned =
          Number(user.totalCommissionEarned || 0) + delta;
      }
      await userRepo.save(user);
      return {
        adjusted: true,
        userId: user.id,
        commissionBalance: user.commissionBalance,
        message: `Đã điều chỉnh số dư của ${user.email} thành ${user.commissionBalance.toLocaleString('vi-VN')} đ (${reason}).`,
      };
    });
  }

  async getReferralsAdminOverview() {
    const [rewards, users] = await Promise.all([
      this.rewardRepo.find({ order: { createdAt: 'DESC' }, take: 100 }),
      this.userRepo.find({ order: { totalCommissionEarned: 'DESC' } }),
    ]);
    const userMap = new Map(users.map((u) => [u.id, u]));

    return {
      policy: this.referralsService.getPolicyConfig(),
      stats: {
        totalSignupsViaRef: rewards.filter(
          (r) => r.eventType === 'SIGNUP_BONUS' && r.status === 'CREDITED',
        ).length,
        totalPaidCommissionsCount: rewards.filter(
          (r) => r.eventType === 'PAID_COMMISSION' && r.status === 'CREDITED',
        ).length,
        flaggedSelfReferralsCount: rewards.filter(
          (r) => r.status === 'FLAGGED_SELF_REFERRAL',
        ).length,
      },
      topReferrers: users
        .filter((u) => u.totalCommissionEarned > 0 || u.referralCode)
        .slice(0, 15)
        .map((u) => ({
          id: u.id,
          fullName: u.fullName,
          email: u.email,
          referralCode: u.referralCode,
          commissionBalance: u.commissionBalance,
          totalCommissionEarned: u.totalCommissionEarned,
        })),
      recentRewards: rewards.map((r) => ({
        ...r,
        referrerEmail: userMap.get(r.referrerUserId)?.email || '—',
        referrerName: userMap.get(r.referrerUserId)?.fullName || '—',
      })),
      recentOutbox: this.emailDeliveryService.getRecentOutboxLogs(),
    };
  }
}
