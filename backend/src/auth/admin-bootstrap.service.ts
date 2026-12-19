import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';
import { User } from '../entities/user.entity';
import { SubscriptionOrder } from '../entities/subscription-order.entity';
import { stripVietnameseDiacritics } from '../common/shared.util';

const REF_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function buildRandomReferralCode(): string {
  let code = 'PV';
  for (let i = 0; i < 6; i += 1) {
    code += REF_ALPHABET[crypto.randomInt(0, REF_ALPHABET.length)];
  }
  return code;
}

@Injectable()
export class AdminBootstrapService implements OnModuleInit {
  private readonly logger = new Logger(AdminBootstrapService.name);

  constructor(
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    @InjectRepository(SubscriptionOrder)
    private readonly orderRepo: Repository<SubscriptionOrder>,
  ) {}

  async onModuleInit() {
    await this.bootstrapAdminFromEnv();
    await this.backfillUserReferralCodesAndPlanSources();
  }

  private async generateUniqueRefCode(): Promise<string> {
    let candidate = buildRandomReferralCode();
    while (await this.userRepo.findOne({ where: { referralCode: candidate } })) {
      candidate = buildRandomReferralCode();
    }
    return candidate;
  }

  private async bootstrapAdminFromEnv() {
    const adminEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
    const adminPassword = (process.env.ADMIN_PASSWORD || '').trim();
    const adminFullName =
      (process.env.ADMIN_FULL_NAME || 'Quản Trị Viên PactVault').trim();

    if (!adminEmail || !adminPassword || adminPassword.length < 8) {
      this.logger.warn(
        'Chưa cấu hình đầy đủ ADMIN_EMAIL / ADMIN_PASSWORD (>= 8 ký tự) trong .env.',
      );
      return;
    }

    const existing = await this.userRepo.findOne({ where: { email: adminEmail } });
    if (!existing) {
      const passwordHash = await bcrypt.hash(adminPassword, 10);
      const referralCode = await this.generateUniqueRefCode();
      const adminUser = this.userRepo.create({
        id: crypto.randomUUID(),
        email: adminEmail,
        passwordHash,
        fullName: adminFullName,
        brandName: 'PactVault System Admin',
        role: 'ADMIN',
        accountStatus: 'ACTIVE',
        sessionVersion: 1,
        planTier: 'STUDIO',
        planSource: 'ADMIN_GRANT',
        planGrantNote: 'Tài khoản Quản trị hệ thống cấu hình từ .env',
        planExpiresAt: null,
        freeRoomsLimit: 99,
        roomsCreatedCount: 0,
        freeAiLimit: 999,
        aiCallsUsedCount: 0,
        bankBin: process.env.PLATFORM_BANK_BIN || '970422',
        bankShortName: process.env.PLATFORM_BANK_SHORT_NAME || 'MBBank',
        bankAccountNo: process.env.PLATFORM_BANK_ACCOUNT_NO || null,
        bankAccountName:
          process.env.PLATFORM_BANK_ACCOUNT_NAME ||
          stripVietnameseDiacritics(adminFullName).toUpperCase(),
        userWebhookKey: 'whk_' + crypto.randomBytes(14).toString('hex'),
        sepayApiToken: null,
        referralCode,
      });
      await this.userRepo.save(adminUser);
      this.logger.log(`Đã khởi tạo tài khoản Admin hệ thống từ .env (${adminEmail}).`);
      return;
    }

    let changed = false;
    if (existing.role !== 'ADMIN') {
      existing.role = 'ADMIN';
      changed = true;
    }
    if (existing.accountStatus !== 'ACTIVE') {
      existing.accountStatus = 'ACTIVE';
      changed = true;
    }
    if (!(await bcrypt.compare(adminPassword, existing.passwordHash))) {
      existing.passwordHash = await bcrypt.hash(adminPassword, 10);
      existing.sessionVersion = Number(existing.sessionVersion || 1) + 1;
      changed = true;
    }
    if (!existing.referralCode) {
      existing.referralCode = await this.generateUniqueRefCode();
      changed = true;
    }
    if (changed) {
      await this.userRepo.save(existing);
      this.logger.log(`Đã đồng bộ quyền & mật khẩu Admin từ .env (${adminEmail}).`);
    }
  }

  private async backfillUserReferralCodesAndPlanSources() {
    const usersWithoutRef = await this.userRepo.find({
      where: { referralCode: IsNull() },
    });
    for (const u of usersWithoutRef) {
      u.referralCode = await this.generateUniqueRefCode();
      if (u.planTier !== 'FREE' && u.planSource === 'DEFAULT') {
        const hasPaidOrder = await this.orderRepo.count({
          where: { userId: u.id, status: 'PAID', isRevenueCounted: true },
        });
        u.planSource = hasPaidOrder > 0 ? 'PAID' : 'ADMIN_GRANT';
      }
      await this.userRepo.save(u);
    }
  }
}
