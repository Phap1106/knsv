import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import * as crypto from 'crypto';
import { User } from '../entities/user.entity';
import { SubscriptionOrder } from '../entities/subscription-order.entity';
import { ReferralReward } from '../entities/referral-reward.entity';
import { ReferralPayout } from '../entities/referral-payout.entity';
import { buildRandomReferralCode } from '../auth/admin-bootstrap.service';
import { randomNumericString } from '../common/shared.util';

export function maskEmailForPrivacy(email: string): string {
  const [local, domain] = String(email || '').split('@');
  if (!local || !domain) return '***';
  const keep = local.slice(0, Math.min(3, local.length));
  return `${keep}***@${domain}`;
}

function normalizeEmailRoot(email: string): string {
  const [local, domain] = String(email || '').toLowerCase().split('@');
  if (!local || !domain) return String(email || '').toLowerCase();
  const baseLocal = local.split('+')[0].replace(/\./g, '');
  return `${baseLocal}@${domain}`;
}

@Injectable()
export class ReferralsService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    @InjectRepository(ReferralReward)
    private readonly rewardRepo: Repository<ReferralReward>,
    @InjectRepository(ReferralPayout)
    private readonly payoutRepo: Repository<ReferralPayout>,
  ) {}

  getPolicyConfig() {
    const commissionPercent = Math.min(
      50,
      Math.max(5, parseInt(process.env.REFERRAL_COMMISSION_PERCENT || '20', 10)),
    );
    const minPayoutVnd = Math.max(
      10_000,
      parseInt(process.env.REFERRAL_MIN_PAYOUT_VND || '50000', 10),
    );
    const proPrice = parseInt(process.env.PRO_PLAN_PRICE_VND || '69000', 10);
    const studioPrice = parseInt(process.env.STUDIO_PLAN_PRICE_VND || '199000', 10);
    return {
      commissionPercent,
      minPayoutVnd,
      firstOrderDiscountPercent: 10,
      firstOrderBonusDays: 7,
      attributionMonths: 12,
      proPrice,
      studioPrice,
    };
  }

  private getFrontendOrigin(): string {
    const raw = (process.env.FRONTEND_URL || 'http://localhost:3000')
      .split(',')[0]
      .trim();
    return raw.replace(/\/+$/, '') || 'http://localhost:3000';
  }

  async ensureUserHasReferralCode(user: User): Promise<string> {
    if (user.referralCode) return user.referralCode;
    let code = buildRandomReferralCode();
    while (await this.userRepo.findOne({ where: { referralCode: code } })) {
      code = buildRandomReferralCode();
    }
    user.referralCode = code;
    await this.userRepo.save(user);
    return code;
  }

  async validatePublicReferralCode(rawCode: string) {
    const code = String(rawCode || '').trim().toUpperCase();
    if (!code) return { valid: false };
    const referrer = await this.userRepo.findOne({
      where: { referralCode: code },
    });
    if (!referrer || referrer.accountStatus !== 'ACTIVE') {
      return { valid: false };
    }
    const policy = this.getPolicyConfig();
    return {
      valid: true,
      referralCode: code,
      referrerDisplayName: referrer.brandName || referrer.fullName,
      inviteeGiftSummary: `Ưu đãi giảm ${policy.firstOrderDiscountPercent}% + tặng thêm 0${policy.firstOrderBonusDays} ngày (${30 + policy.firstOrderBonusDays} ngày) khi thanh toán nâng cấp gói Pro/Studio lần đầu.`,
    };
  }

  async applyReferralOnRegister(
    newUser: User,
    rawRefCode: string | undefined,
    signupIp: string,
  ): Promise<{ applied: boolean; flaggedReason?: string }> {
    const code = String(rawRefCode || '').trim().toUpperCase();
    if (!code) return { applied: false };

    const referrer = await this.userRepo.findOne({
      where: { referralCode: code },
    });
    if (!referrer || referrer.accountStatus !== 'ACTIVE' || referrer.id === newUser.id) {
      return { applied: false };
    }

    const policy = this.getPolicyConfig();
    let fraudReason: string | null = null;

    if (normalizeEmailRoot(referrer.email) === normalizeEmailRoot(newUser.email)) {
      fraudReason = 'Trùng gốc địa chỉ Email với người giới thiệu';
    } else if (
      newUser.bankAccountNo &&
      referrer.bankAccountNo &&
      newUser.bankAccountNo === referrer.bankAccountNo
    ) {
      fraudReason = 'Trùng số tài khoản ngân hàng thụ hưởng';
    } else if (
      signupIp &&
      referrer.signupIp &&
      signupIp !== '127.0.0.1' &&
      signupIp !== '::1' &&
      signupIp === referrer.signupIp
    ) {
      fraudReason = 'Trùng địa chỉ IP đăng ký với tài khoản giới thiệu';
    }

    if (fraudReason) {
      await this.rewardRepo.save(
        this.rewardRepo.create({
          id: crypto.randomUUID(),
          referrerUserId: referrer.id,
          referredUserId: newUser.id,
          referredEmailMasked: maskEmailForPrivacy(newUser.email),
          referredName: newUser.fullName,
          eventType: 'SIGNUP_BONUS',
          sourceOrderCode: null,
          orderAmount: 0,
          commissionAmount: 0,
          bonusAiGranted: 0,
          status: 'FLAGGED_SELF_REFERRAL',
          fraudReason,
        }),
      );
      return { applied: false, flaggedReason: fraudReason };
    }

    // Chống buff tài khoản ảo (Multi-email farming): KHÔNG cộng phòng hay lượt AI khi mới tạo email free.
    // Chỉ gắn liên kết đối tác để mở khóa ưu đãi -10% & +7 ngày cho người mua và 20% hoa hồng khi thanh toán thực qua SePay.
    newUser.referredByUserId = referrer.id;
    await this.userRepo.save(newUser);

    await this.rewardRepo.save(
      this.rewardRepo.create({
        id: crypto.randomUUID(),
        referrerUserId: referrer.id,
        referredUserId: newUser.id,
        referredEmailMasked: maskEmailForPrivacy(newUser.email),
        referredName: newUser.fullName,
        eventType: 'SIGNUP_BONUS',
        sourceOrderCode: null,
        orderAmount: 0,
        commissionAmount: 0,
        bonusAiGranted: 0,
        status: 'CREDITED',
        fraudReason: null,
      }),
    );

    return { applied: true };
  }

  /**
   * Cộng 20% hoa hồng tiền mặt khi người được giới thiệu thanh toán thực tế qua SePay.
   * Tuyệt đối KHÔNG cộng hoa hồng cho gói Admin cấp miễn phí (amount = 0 / isRevenueCounted = false).
   */
  async creditCommissionForPaidOrderInTx(
    manager: EntityManager,
    order: SubscriptionOrder,
    buyer: User,
  ): Promise<number> {
    if (
      !buyer?.referredByUserId ||
      !order.isRevenueCounted ||
      order.orderSource !== 'SEPAY' ||
      order.amount <= 0
    ) {
      return 0;
    }

    const policy = this.getPolicyConfig();
    const maxWindowMs = policy.attributionMonths * 30 * 24 * 60 * 60 * 1000;
    if (
      buyer.createdAt &&
      Date.now() - new Date(buyer.createdAt).getTime() > maxWindowMs
    ) {
      return 0;
    }

    const rewardRepo = manager.getRepository(ReferralReward);
    const existing = await rewardRepo.findOne({
      where: {
        sourceOrderCode: order.upgradeCode,
        eventType: 'PAID_COMMISSION',
      },
    });
    if (existing) return 0;

    const userRepo = manager.getRepository(User);
    const referrer = await userRepo.findOne({
      where: { id: buyer.referredByUserId },
      lock: { mode: 'pessimistic_write' },
    });
    if (!referrer || referrer.id === buyer.id || referrer.accountStatus !== 'ACTIVE') {
      return 0;
    }

    if (
      buyer.bankAccountNo &&
      referrer.bankAccountNo &&
      buyer.bankAccountNo === referrer.bankAccountNo
    ) {
      await rewardRepo.save(
        rewardRepo.create({
          id: crypto.randomUUID(),
          referrerUserId: referrer.id,
          referredUserId: buyer.id,
          referredEmailMasked: maskEmailForPrivacy(buyer.email),
          referredName: buyer.fullName,
          eventType: 'PAID_COMMISSION',
          sourceOrderCode: order.upgradeCode,
          orderAmount: order.amount,
          commissionAmount: 0,
          bonusAiGranted: 0,
          status: 'FLAGGED_SELF_REFERRAL',
          fraudReason: 'Trùng STK ngân hàng giữa người mua và người giới thiệu',
        }),
      );
      return 0;
    }

    const commission = Math.round((order.amount * policy.commissionPercent) / 100);
    if (commission <= 0) return 0;

    const priorPaidForBuyer = await rewardRepo.count({
      where: {
        referredUserId: buyer.id,
        eventType: 'PAID_COMMISSION',
        status: 'CREDITED',
      },
    });
    const isFirstPaidConversion = priorPaidForBuyer === 0;

    // Thưởng chuyển đổi thực đơn đầu tiên: Người mua được cộng thêm +7 ngày (37 ngày), Người giới thiệu nhận 20% hoa hồng tiền mặt (giữ nguyên hạn mức FREE cố định 2 phòng & 5 AI)
    if (isFirstPaidConversion && buyer.planExpiresAt) {
      buyer.planExpiresAt = new Date(
        new Date(buyer.planExpiresAt).getTime() +
          policy.firstOrderBonusDays * 24 * 60 * 60 * 1000,
      );
      await userRepo.save(buyer);
    }

    referrer.commissionBalance = Number(referrer.commissionBalance || 0) + commission;
    referrer.totalCommissionEarned =
      Number(referrer.totalCommissionEarned || 0) + commission;
    await userRepo.save(referrer);

    await rewardRepo.save(
      rewardRepo.create({
        id: crypto.randomUUID(),
        referrerUserId: referrer.id,
        referredUserId: buyer.id,
        referredEmailMasked: maskEmailForPrivacy(buyer.email),
        referredName: buyer.fullName,
        eventType: 'PAID_COMMISSION',
        sourceOrderCode: order.upgradeCode,
        orderAmount: order.amount,
        commissionAmount: commission,
        bonusAiGranted: 0,
        status: 'CREDITED',
        fraudReason: null,
      }),
    );

    return commission;
  }

  async getUserReferralOverview(userId: string) {
    const user = await this.userRepo.findOne({ where: { id: userId } });
    if (!user) throw new NotFoundException('Không tìm thấy tài khoản');

    const referralCode = await this.ensureUserHasReferralCode(user);
    const policy = this.getPolicyConfig();
    const referralLink = `${this.getFrontendOrigin()}/register?ref=${encodeURIComponent(
      referralCode,
    )}`;

    const rewards = await this.rewardRepo.find({
      where: { referrerUserId: userId },
      order: { createdAt: 'DESC' },
      take: 40,
    });
    const payouts = await this.payoutRepo.find({
      where: { userId },
      order: { createdAt: 'DESC' },
      take: 25,
    });

    const invitedSignups = rewards.filter(
      (r) => r.eventType === 'SIGNUP_BONUS' && r.status === 'CREDITED',
    ).length;
    const paidConversions = rewards.filter(
      (r) => r.eventType === 'PAID_COMMISSION' && r.status === 'CREDITED',
    ).length;

    return {
      referralCode,
      referralLink,
      commissionBalance: Number(user.commissionBalance || 0),
      totalCommissionEarned: Number(user.totalCommissionEarned || 0),
      invitedSignups,
      paidConversions,
      isBankConfigured: Boolean(
        user.bankBin && user.bankAccountNo && user.bankAccountName,
      ),
      bankSummary: user.bankAccountNo
        ? `${user.bankShortName || 'Bank'} • ${user.bankAccountNo} (${user.bankAccountName || ''})`
        : null,
      policy,
      rewards,
      payouts,
    };
  }

  async redeemCommissionForPlan(userId: string, targetPlan: 'PRO' | 'STUDIO') {
    if (targetPlan !== 'PRO' && targetPlan !== 'STUDIO') {
      throw new BadRequestException('Chỉ hỗ trợ đổi gói PRO hoặc STUDIO');
    }
    const policy = this.getPolicyConfig();
    const cost = targetPlan === 'STUDIO' ? policy.studioPrice : policy.proPrice;

    return this.dataSource.transaction(async (manager) => {
      const userRepo = manager.getRepository(User);
      const orderRepo = manager.getRepository(SubscriptionOrder);
      const payoutRepo = manager.getRepository(ReferralPayout);

      const user = await userRepo.findOne({
        where: { id: userId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!user) throw new NotFoundException('Không tìm thấy tài khoản');
      if (Number(user.commissionBalance || 0) < cost) {
        throw new BadRequestException(
          `Số dư hoa hồng (${Number(user.commissionBalance || 0).toLocaleString(
            'vi-VN',
          )} đ) chưa đủ để đổi gói ${targetPlan} (${cost.toLocaleString('vi-VN')} đ).`,
        );
      }

      user.commissionBalance -= cost;
      user.planTier = targetPlan;
      user.planSource = 'REFERRAL_REWARD';
      user.planGrantNote = `Đổi từ Ví hoa hồng giới thiệu (${cost.toLocaleString('vi-VN')} đ)`;
      const baseTime =
        user.planExpiresAt && new Date(user.planExpiresAt).getTime() > Date.now()
          ? new Date(user.planExpiresAt).getTime()
          : Date.now();
      user.planExpiresAt = new Date(baseTime + 30 * 24 * 60 * 60 * 1000);
      await userRepo.save(user);

      const upgradeCode = `REF${randomNumericString(6)}`;
      await orderRepo.save(
        orderRepo.create({
          id: crypto.randomUUID(),
          userId: user.id,
          targetPlan,
          upgradeCode,
          amount: cost,
          status: 'PAID',
          orderSource: 'COMMISSION_WALLET',
          isRevenueCounted: false,
          adminNote: 'Quy đổi trực tiếp từ số dư Ví hoa hồng giới thiệu',
          gatewayTxId: `WALLET-${upgradeCode}`,
          paidAt: new Date(),
        }),
      );

      await payoutRepo.save(
        payoutRepo.create({
          id: crypto.randomUUID(),
          userId: user.id,
          payoutType: 'PLAN_REDEMPTION',
          amount: cost,
          status: 'PAID',
          adminNote: `Đổi 30 ngày gói ${targetPlan} (${upgradeCode})`,
          processedAt: new Date(),
        }),
      );

      return {
        redeemed: true,
        targetPlan,
        cost,
        remainingBalance: user.commissionBalance,
        planExpiresAt: user.planExpiresAt,
        message: `Đã đổi thành công 30 ngày gói ${targetPlan} từ số dư Ví hoa hồng!`,
      };
    });
  }

  async requestBankWithdrawal(userId: string, rawAmount: number) {
    const policy = this.getPolicyConfig();
    const amount = Math.round(Number(rawAmount || 0));
    if (!Number.isFinite(amount) || amount < policy.minPayoutVnd) {
      throw new BadRequestException(
        `Số tiền rút tối thiểu là ${policy.minPayoutVnd.toLocaleString('vi-VN')} đ.`,
      );
    }

    return this.dataSource.transaction(async (manager) => {
      const userRepo = manager.getRepository(User);
      const payoutRepo = manager.getRepository(ReferralPayout);

      const user = await userRepo.findOne({
        where: { id: userId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!user) throw new NotFoundException('Không tìm thấy tài khoản');
      if (!user.bankBin || !user.bankAccountNo || !user.bankAccountName) {
        throw new BadRequestException(
          'Vui lòng cập nhật số tài khoản ngân hàng trong mục Tài khoản & Mã QR trước khi rút hoa hồng.',
        );
      }
      if (Number(user.commissionBalance || 0) < amount) {
        throw new BadRequestException('Số dư hoa hồng khả dụng không đủ.');
      }

      user.commissionBalance -= amount;
      await userRepo.save(user);

      const payout = payoutRepo.create({
        id: crypto.randomUUID(),
        userId: user.id,
        payoutType: 'BANK_WITHDRAWAL',
        amount,
        bankBin: user.bankBin,
        bankShortName: user.bankShortName,
        bankAccountNo: user.bankAccountNo,
        bankAccountName: user.bankAccountName,
        status: 'PENDING',
        adminNote: null,
        processedAt: null,
      });
      await payoutRepo.save(payout);

      return {
        requested: true,
        payout,
        remainingBalance: user.commissionBalance,
        message: `Đã gửi lệnh rút ${amount.toLocaleString(
          'vi-VN',
        )} đ về tài khoản ${user.bankShortName} • ${user.bankAccountNo}. Quản trị viên sẽ đối soát và chuyển khoản qua VietQR.`,
      };
    });
  }
}
