import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as crypto from 'crypto';
import { User } from '../entities/user.entity';
import { SubscriptionOrder } from '../entities/subscription-order.entity';
import { Deal } from '../entities/deal.entity';
import { ReferralReward } from '../entities/referral-reward.entity';
import { ReferralPayout } from '../entities/referral-payout.entity';
import { PasswordResetService } from '../auth/password-reset.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { randomNumericString } from '../common/shared.util';

@Injectable()
export class AdminService {
  constructor(
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    @InjectRepository(SubscriptionOrder)
    private readonly orderRepo: Repository<SubscriptionOrder>,
    @InjectRepository(Deal)
    private readonly dealRepo: Repository<Deal>,
    @InjectRepository(ReferralReward)
    private readonly rewardRepo: Repository<ReferralReward>,
    @InjectRepository(ReferralPayout)
    private readonly payoutRepo: Repository<ReferralPayout>,
    private readonly passwordResetService: PasswordResetService,
    private readonly realtimeGateway: RealtimeGateway,
  ) {}

  private isPlanCurrentlyActive(u: User): boolean {
    if (u.planTier === 'FREE') return false;
    if (!u.planExpiresAt) return true;
    return new Date(u.planExpiresAt).getTime() > Date.now();
  }

  async getDashboardOverview() {
    const [users, paidOrders, allDeals, rewards, payouts] = await Promise.all([
      this.userRepo.find({ order: { createdAt: 'DESC' } }),
      this.orderRepo.find({
        where: { status: 'PAID' },
        relations: ['user'],
        order: { createdAt: 'DESC' },
      }),
      this.dealRepo.find({ order: { createdAt: 'DESC' } }),
      this.rewardRepo.find({ order: { createdAt: 'DESC' }, take: 50 }),
      this.payoutRepo.find({ where: { status: 'PENDING' } }),
    ]);

    const realPaidOrders = paidOrders.filter(
      (o) => o.isRevenueCounted && o.orderSource === 'SEPAY' && o.amount > 0,
    );
    const adminGrantOrders = paidOrders.filter(
      (o) => !o.isRevenueCounted && o.orderSource === 'ADMIN_GRANT',
    );

    const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
    const realRevenueVnd = realPaidOrders.reduce((s, o) => s + Number(o.amount || 0), 0);
    const revenue30dVnd = realPaidOrders
      .filter((o) => new Date(o.paidAt || o.createdAt).getTime() >= thirtyDaysAgo)
      .reduce((s, o) => s + Number(o.amount || 0), 0);

    const activePaidUsers = users.filter(
      (u) => this.isPlanCurrentlyActive(u) && u.planSource === 'PAID',
    ).length;
    const adminGrantedUsers = users.filter(
      (u) =>
        u.role !== 'ADMIN' &&
        this.isPlanCurrentlyActive(u) &&
        u.planSource === 'ADMIN_GRANT',
    ).length;

    const totalDealGmvVnd = allDeals.reduce(
      (s, d) => s + Number(d.baseAmount || 0) + Number(d.extraAmount || 0),
      0,
    );
    const unlockedDeals = allDeals.filter((d) => d.dealStatus === 'COMPLETED_UNLOCKED').length;
    const totalWalletLiabilityVnd = users.reduce(
      (s, u) => s + Number(u.commissionBalance || 0),
      0,
    );
    const totalCommissionEarnedVnd = users.reduce(
      (s, u) => s + Number(u.totalCommissionEarned || 0),
      0,
    );
    const pendingPayoutVnd = payouts.reduce((s, p) => s + Number(p.amount || 0), 0);

    return {
      kpis: {
        realRevenueVnd,
        revenue30dVnd,
        realPaidOrdersCount: realPaidOrders.length,
        adminFreeGrantsCount: adminGrantOrders.length,
        totalUsers: users.length,
        activePaidUsers,
        adminGrantedUsers,
        suspendedUsers: users.filter((u) => u.accountStatus === 'SUSPENDED').length,
        totalDeals: allDeals.length,
        unlockedDeals,
        totalDealGmvVnd,
        referredSignupsCount: rewards.filter(
          (r) => r.eventType === 'SIGNUP_BONUS' && r.status === 'CREDITED',
        ).length,
        totalCommissionEarnedVnd,
        totalWalletLiabilityVnd,
        pendingPayoutCount: payouts.length,
        pendingPayoutVnd,
      },
      recentRealOrders: realPaidOrders.slice(0, 8).map((o) => ({
        id: o.id,
        upgradeCode: o.upgradeCode,
        targetPlan: o.targetPlan,
        amount: o.amount,
        paidAt: o.paidAt || o.createdAt,
        userEmail: o.user?.email || '—',
        userName: o.user?.fullName || '—',
      })),
      recentDeals: allDeals.slice(0, 8).map((d) => ({
        id: d.id,
        roomCode: d.roomCode,
        title: d.title,
        clientName: d.clientName,
        totalValue: Number(d.baseAmount || 0) + Number(d.extraAmount || 0),
        paidAmount: Number(d.paidAmount || 0),
        dealStatus: d.dealStatus,
        createdAt: d.createdAt,
      })),
      mailWebhookConfigured: Boolean(process.env.ADMIN_EMAIL_WEBHOOK_URL?.trim()),
    };
  }

  async listUsers(filters?: {
    search?: string;
    role?: string;
    planTier?: string;
    planSource?: string;
    status?: string;
  }) {
    const users = await this.userRepo.find({ order: { createdAt: 'DESC' } });
    const q = String(filters?.search || '').trim().toLowerCase();

    return users
      .map((u) => {
        const activePlan = this.isPlanCurrentlyActive(u);
        const effectivePlanTier = activePlan ? u.planTier : 'FREE';
        return {
          id: u.id,
          email: u.email,
          fullName: u.fullName,
          brandName: u.brandName,
          role: u.role || 'USER',
          accountStatus: u.accountStatus || 'ACTIVE',
          planTier: effectivePlanTier,
          rawPlanTier: u.planTier,
          planSource: activePlan ? u.planSource || 'DEFAULT' : 'DEFAULT',
          planGrantNote: activePlan ? u.planGrantNote : null,
          planExpiresAt: u.planExpiresAt,
          freeRoomsLimit: u.freeRoomsLimit,
          roomsCreatedCount: u.roomsCreatedCount,
          freeAiLimit: u.freeAiLimit,
          aiCallsUsedCount: u.aiCallsUsedCount,
          referralCode: u.referralCode,
          commissionBalance: Number(u.commissionBalance || 0),
          totalCommissionEarned: Number(u.totalCommissionEarned || 0),
          completedDealsCount: u.completedDealsCount || 0,
          bankShortName: u.bankShortName,
          bankAccountNo: u.bankAccountNo,
          bankAccountName: u.bankAccountName,
          createdAt: u.createdAt,
        };
      })
      .filter((u) => {
        if (q) {
          const hay = `${u.fullName} ${u.email} ${u.brandName || ''} ${u.referralCode || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        if (filters?.role && filters.role !== 'ALL' && u.role !== filters.role) return false;
        if (filters?.planTier && filters.planTier !== 'ALL' && u.planTier !== filters.planTier) return false;
        if (filters?.planSource && filters.planSource !== 'ALL' && u.planSource !== filters.planSource) return false;
        if (filters?.status && filters.status !== 'ALL' && u.accountStatus !== filters.status) return false;
        return true;
      });
  }

  /**
   * Admin cấp hoặc điều chỉnh gói cho User.
   * Quy tắc bắt buộc: Gói do Admin cấp miễn phí có amount = 0, isRevenueCounted = false,
   * planSource = 'ADMIN_GRANT' -> Không bao giờ làm sai lệch doanh thu thực tế!
   */
  async grantOrUpdateUserPlan(
    adminId: string,
    targetUserId: string,
    dto: {
      planTier: 'FREE' | 'PRO' | 'STUDIO';
      durationDays?: number;
      freeRoomsLimit?: number;
      freeAiLimit?: number;
      note?: string;
    },
  ) {
    if (!['FREE', 'PRO', 'STUDIO'].includes(dto?.planTier)) {
      throw new BadRequestException('Gói cập nhật phải là FREE, PRO hoặc STUDIO.');
    }

    const user = await this.userRepo.findOne({ where: { id: targetUserId } });
    if (!user) throw new NotFoundException('Không tìm thấy tài khoản người dùng.');

    // Cố định chuẩn hạn mức gói Starter của hệ thống (02 Phòng & 05 lượt AI/@bot)
    if (user.role !== 'ADMIN') {
      user.freeRoomsLimit = 2;
      user.freeAiLimit = 5;
    }

    const cleanNote =
      dto.note?.trim().slice(0, 220) ||
      'Được Quản trị viên hệ thống cấp gói miễn phí (Không tính doanh thu)';

    if (dto.planTier === 'FREE') {
      user.planTier = 'FREE';
      user.planExpiresAt = null as any;
      user.planSource = 'DEFAULT';
      user.planGrantNote = dto.note?.trim() || null;
      await this.userRepo.save(user);
    } else {
      const days = Math.min(730, Math.max(1, Math.round(Number(dto.durationDays || 30))));
      user.planTier = dto.planTier;
      user.planSource = 'ADMIN_GRANT';
      user.planGrantNote = cleanNote;
      user.planExpiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
      await this.userRepo.save(user);

      const grantCode = `ADM${randomNumericString(6)}`;
      await this.orderRepo.save(
        this.orderRepo.create({
          id: crypto.randomUUID(),
          userId: user.id,
          targetPlan: dto.planTier,
          upgradeCode: grantCode,
          amount: 0,
          status: 'PAID',
          orderSource: 'ADMIN_GRANT',
          isRevenueCounted: false,
          adminNote: `${cleanNote} (${days} ngày • Admin #${adminId.slice(0, 8)})`,
          gatewayTxId: `ADMIN-FREE-${grantCode}`,
          paidAt: new Date(),
        }),
      );
    }

    this.realtimeGateway.emitUserEvent(user.id, 'SUBSCRIPTION_UPGRADED', {
      planTier: user.planTier,
      planExpiresAt: user.planExpiresAt,
      planSource: user.planSource,
    });

    return {
      updated: true,
      userId: user.id,
      planTier: user.planTier,
      planSource: user.planSource,
      planGrantNote: user.planGrantNote,
      planExpiresAt: user.planExpiresAt,
      revenueCounted: false,
      message:
        dto.planTier === 'FREE'
          ? `Đã chuyển tài khoản ${user.email} về gói FREE mặc định.`
          : `Đã cấp miễn phí gói ${dto.planTier} cho ${user.email} (0 đ • Không tính vào doanh thu thực tế).`,
    };
  }

  async updateUserStatusOrRole(
    adminId: string,
    targetUserId: string,
    dto: { accountStatus?: 'ACTIVE' | 'SUSPENDED'; role?: 'USER' | 'ADMIN' },
  ) {
    const user = await this.userRepo.findOne({ where: { id: targetUserId } });
    if (!user) throw new NotFoundException('Không tìm thấy tài khoản.');
    if (user.id === adminId) {
      throw new BadRequestException(
        'Không thể tự khóa hoặc hạ quyền tài khoản Admin đang đăng nhập.',
      );
    }

    if (dto.accountStatus === 'ACTIVE' || dto.accountStatus === 'SUSPENDED') {
      user.accountStatus = dto.accountStatus;
      if (dto.accountStatus === 'SUSPENDED') {
        user.sessionVersion = Number(user.sessionVersion || 1) + 1;
      }
    }
    if (dto.role === 'USER' || dto.role === 'ADMIN') {
      user.role = dto.role;
    }
    await this.userRepo.save(user);

    return {
      updated: true,
      userId: user.id,
      accountStatus: user.accountStatus,
      role: user.role,
      message: `Đã cập nhật trạng thái tài khoản ${user.email}.`,
    };
  }

  async sendPasswordResetToUser(targetUserId: string, ip: string) {
    return this.passwordResetService.requestAdminPasswordResetForUser(
      targetUserId,
      ip,
    );
  }
}
