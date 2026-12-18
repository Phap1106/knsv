import {
  Injectable,
  BadRequestException,
  UnauthorizedException,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';
import { User } from '../entities/user.entity';
import { SubscriptionOrder } from '../entities/subscription-order.entity';
import {
  buildVietQrImageUrl,
  randomNumericString,
  stripVietnameseDiacritics,
} from '../common/shared.util';

const loginAttemptMap = new Map<string, { count: number; lockedUntil: number }>();

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    @InjectRepository(SubscriptionOrder)
    private readonly subOrderRepo: Repository<SubscriptionOrder>,
    private readonly jwtService: JwtService,
  ) {}

  private generateUserWebhookKey(): string {
    return 'whk_' + crypto.randomBytes(14).toString('hex');
  }

  isPaidPlanActive(user: User): boolean {
    if (user.planTier === 'FREE') return false;
    if (!user.planExpiresAt) return true;
    return new Date(user.planExpiresAt).getTime() > Date.now();
  }

  sanitizeUser(user: User) {
    const activePaid = this.isPaidPlanActive(user);
    const effectiveTier = activePaid ? user.planTier : 'FREE';
    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      brandName: user.brandName,
      planTier: effectiveTier,
      planExpiresAt: user.planExpiresAt,
      isUnlimited: activePaid,
      quota: {
        freeRoomsLimit: user.freeRoomsLimit,
        roomsCreatedCount: user.roomsCreatedCount,
        roomsRemaining: activePaid
          ? null
          : Math.max(0, user.freeRoomsLimit - user.roomsCreatedCount),
        freeAiLimit: user.freeAiLimit,
        aiCallsUsedCount: user.aiCallsUsedCount,
        aiCallsRemaining: activePaid
          ? null
          : Math.max(0, user.freeAiLimit - user.aiCallsUsedCount),
      },
      bankBin: user.bankBin,
      bankShortName: user.bankShortName,
      bankAccountNo: user.bankAccountNo,
      bankAccountName: user.bankAccountName,
      paymentQrMode: user.paymentQrMode || 'DYNAMIC_VIETQR',
      customQrUrl: user.customQrFileName
        ? `/api/public/user-qrs/${user.customQrFileName}`
        : null,
      paymentNote: user.paymentNote || null,
      isBankConfigured: Boolean(
        (user.bankBin && user.bankAccountNo && user.bankAccountName) ||
          user.customQrFileName,
      ),
      trustProfile: {
        completedDealsCount: user.completedDealsCount || 0,
        openDisputesCount: user.openDisputesCount || 0,
      },
      userWebhookKey: user.userWebhookKey,
      personalSepayWebhookPath: `/api/webhooks/sepay/u/${user.userWebhookKey}`,
    };
  }

  private signToken(user: User) {
    return this.jwtService.sign(
      { sub: user.id, email: user.email, fullName: user.fullName, role: 'FREELANCER' },
      {
        secret: process.env.JWT_SECRET || 'keochuan_jwt_prod_secret_2026_mysql_real',
        expiresIn: '7d',
      },
    );
  }

  async register(dto: {
    email: string;
    password: string;
    fullName: string;
    brandName?: string;
    bankShortName?: string;
    bankBin?: string;
    bankAccountNo?: string;
    bankAccountName?: string;
  }) {
    if (!dto?.email || !dto?.password || !dto?.fullName) {
      throw new BadRequestException('Vui lòng điền đầy đủ Họ tên, Email và Mật khẩu');
    }
    const email = dto.email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new BadRequestException('Định dạng Email không hợp lệ');
    }
    if (String(dto.password).length < 8) {
      throw new BadRequestException('Mật khẩu cần tối thiểu 8 ký tự để bảo mật');
    }

    const exists = await this.userRepo.findOne({ where: { email } });
    if (exists) {
      throw new BadRequestException('Email này đã được đăng ký trên hệ thống');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const cleanFullName = dto.fullName.trim();
    const cleanAccNo = dto.bankAccountNo
      ? dto.bankAccountNo.replace(/\s+/g, '').trim()
      : null;

    const freeRoomsLimit = Math.max(
      1,
      parseInt(process.env.FREE_PLAN_MAX_ROOMS || '2', 10),
    );
    const freeAiLimit = Math.max(
      1,
      parseInt(process.env.FREE_PLAN_MAX_AI_CALLS || '5', 10),
    );

    const user = this.userRepo.create({
      id: crypto.randomUUID(),
      email,
      passwordHash,
      fullName: cleanFullName,
      brandName: dto.brandName?.trim() || `${cleanFullName} Studio`,
      planTier: 'FREE',
      planExpiresAt: null,
      freeRoomsLimit,
      roomsCreatedCount: 0,
      freeAiLimit,
      aiCallsUsedCount: 0,
      bankBin: dto.bankBin || '970422',
      bankShortName: dto.bankShortName || 'MBBank',
      bankAccountNo: cleanAccNo || null,
      bankAccountName: dto.bankAccountName
        ? stripVietnameseDiacritics(dto.bankAccountName).toUpperCase().trim()
        : stripVietnameseDiacritics(cleanFullName).toUpperCase(),
      userWebhookKey: this.generateUserWebhookKey(),
      sepayApiToken: null,
    });
    await this.userRepo.save(user);

    return {
      accessToken: this.signToken(user),
      user: this.sanitizeUser(user),
    };
  }

  async login(dto: { email: string; password: string }, ip = '0.0.0.0') {
    if (!dto?.email || !dto?.password) {
      throw new BadRequestException('Vui lòng nhập đầy đủ Email và Mật khẩu');
    }
    const email = dto.email.trim().toLowerCase();
    const lockKey = `${ip}:${email}`;
    const lockInfo = loginAttemptMap.get(lockKey);
    if (lockInfo && lockInfo.lockedUntil > Date.now()) {
      const waitSec = Math.ceil((lockInfo.lockedUntil - Date.now()) / 1000);
      throw new HttpException(
        `Tài khoản tạm khóa đăng nhập do nhập sai quá 5 lần. Thử lại sau ${waitSec} giây.`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const user = await this.userRepo.findOne({ where: { email } });
    if (!user || !(await bcrypt.compare(dto.password, user.passwordHash))) {
      const prevCount = lockInfo ? lockInfo.count : 0;
      const nextCount = prevCount + 1;
      loginAttemptMap.set(lockKey, {
        count: nextCount,
        lockedUntil: nextCount >= 5 ? Date.now() + 3 * 60 * 1000 : 0,
      });
      throw new UnauthorizedException('Email hoặc mật khẩu không chính xác');
    }

    loginAttemptMap.delete(lockKey);
    return {
      accessToken: this.signToken(user),
      user: this.sanitizeUser(user),
    };
  }

  async issueSessionForUserId(userId: string) {
    const user = await this.userRepo.findOne({ where: { id: userId } });
    if (!user) {
      throw new UnauthorizedException('Tài khoản liên kết Face ID không còn tồn tại.');
    }
    return {
      accessToken: this.signToken(user),
      user: this.sanitizeUser(user),
    };
  }

  async getProfile(userId: string) {
    const user = await this.userRepo.findOne({ where: { id: userId } });
    if (!user) {
      throw new UnauthorizedException('Không tìm thấy tài khoản');
    }
    return this.sanitizeUser(user);
  }

  async updateBankConfig(
    userId: string,
    dto: {
      brandName?: string;
      bankBin?: string;
      bankShortName?: string;
      bankAccountNo?: string;
      bankAccountName?: string;
      paymentQrMode?: 'DYNAMIC_VIETQR' | 'UPLOADED_QR';
      paymentNote?: string;
      sepayApiToken?: string;
    },
  ) {
    const user = await this.userRepo.findOne({ where: { id: userId } });
    if (!user) {
      throw new UnauthorizedException('Không tìm thấy người dùng');
    }
    if (dto.brandName !== undefined) user.brandName = dto.brandName.trim();
    if (dto.bankBin !== undefined) user.bankBin = dto.bankBin.trim();
    if (dto.bankShortName !== undefined) user.bankShortName = dto.bankShortName.trim();
    if (dto.bankAccountNo !== undefined) {
      user.bankAccountNo = dto.bankAccountNo.replace(/\s+/g, '').trim() || null;
    }
    if (dto.bankAccountName !== undefined) {
      user.bankAccountName = stripVietnameseDiacritics(dto.bankAccountName)
        .toUpperCase()
        .trim();
    }
    if (dto.paymentQrMode === 'DYNAMIC_VIETQR' || dto.paymentQrMode === 'UPLOADED_QR') {
      user.paymentQrMode = dto.paymentQrMode;
    }
    if (dto.paymentNote !== undefined) {
      user.paymentNote = dto.paymentNote.trim().slice(0, 240) || null;
    }
    if (dto.sepayApiToken !== undefined) {
      user.sepayApiToken = dto.sepayApiToken.trim() || null;
    }
    await this.userRepo.save(user);
    return this.sanitizeUser(user);
  }

  async rotateUserWebhookKey(userId: string) {
    const user = await this.userRepo.findOne({ where: { id: userId } });
    if (!user) {
      throw new UnauthorizedException('Không tìm thấy người dùng');
    }
    user.userWebhookKey = this.generateUserWebhookKey();
    await this.userRepo.save(user);
    return this.sanitizeUser(user);
  }

  // ===== QUẢN LÝ QUOTA MIỄN PHÍ & TẠO ĐƠN NÂNG CẤP TRẢ PHÍ QUA SEPAY VIETQR =====

  async getBillingOverview(userId: string) {
    const user = await this.userRepo.findOne({ where: { id: userId } });
    if (!user) throw new UnauthorizedException('Không tìm thấy người dùng');

    const orders = await this.subOrderRepo.find({
      where: { userId },
      order: { createdAt: 'DESC' },
      take: 10,
    });

    const proPrice = parseInt(process.env.PRO_PLAN_PRICE_VND || '69000', 10);
    const studioPrice = parseInt(process.env.STUDIO_PLAN_PRICE_VND || '199000', 10);
    const platBin = process.env.PLATFORM_BANK_BIN || '970422';
    const platShort = process.env.PLATFORM_BANK_SHORT_NAME || 'MBBank';
    const platAcc = process.env.PLATFORM_BANK_ACCOUNT_NO || '0999888777';
    const platName = process.env.PLATFORM_BANK_ACCOUNT_NAME || 'CONG TY PACTVAULT';

    return {
      user: this.sanitizeUser(user),
      plans: [
        {
          id: 'FREE',
          name: 'Khởi đầu (Miễn phí có hạn)',
          priceVnd: 0,
          features: [
            `Tối đa ${user.freeRoomsLimit} Phòng giao dịch miễn phí`,
            `Tối đa ${user.freeAiLimit} lượt gọi AI cấu trúc & đối chiếu phạm vi`,
            'Bảo vệ mã PIN phòng & đóng băng thỏa thuận SHA-256',
          ],
        },
        {
          id: 'PRO',
          name: 'Nghề Tự Do (Pro)',
          priceVnd: proPrice,
          durationDays: 30,
          features: [
            'Không giới hạn số Phòng giao dịch & số người tham gia tối đa 20 người/phòng',
            'Không giới hạn số lượt gọi AI cấu trúc & đối chiếu phạm vi trong khung chat',
            'Tự động mở khóa file gốc 3 giây qua SePay VietQR cá nhân',
          ],
        },
        {
          id: 'STUDIO',
          name: 'Studio & Agency',
          priceVnd: studioPrice,
          durationDays: 30,
          features: [
            'Mọi quyền lợi gói Pro + Mở rộng tối đa 50 người tham gia/phòng',
            'Hỗ trợ tệp dung lượng lớn & thương hiệu Studio riêng',
            'Ưu tiên tốc độ xử lý Watermark & báo cáo đối soát',
          ],
        },
      ],
      platformBank: {
        bankBin: platBin,
        bankShortName: platShort,
        bankAccountNo: platAcc,
        bankAccountName: platName,
      },
      orders: orders.map((o) => ({
        ...o,
        vietQrUrl: buildVietQrImageUrl({
          bankBin: platBin,
          accountNo: platAcc,
          accountName: platName,
          amount: o.amount,
          addInfo: o.upgradeCode,
        }),
      })),
    };
  }

  async createUpgradeOrder(userId: string, targetPlan: 'PRO' | 'STUDIO') {
    if (targetPlan !== 'PRO' && targetPlan !== 'STUDIO') {
      throw new BadRequestException('Gói nâng cấp chỉ nhận giá trị PRO hoặc STUDIO');
    }
    const user = await this.userRepo.findOne({ where: { id: userId } });
    if (!user) throw new UnauthorizedException('Không tìm thấy người dùng');

    const amount =
      targetPlan === 'STUDIO'
        ? parseInt(process.env.STUDIO_PLAN_PRICE_VND || '199000', 10)
        : parseInt(process.env.PRO_PLAN_PRICE_VND || '69000', 10);

    let upgradeCode = `UPG${randomNumericString(6)}`;
    while (await this.subOrderRepo.findOne({ where: { upgradeCode } })) {
      upgradeCode = `UPG${randomNumericString(6)}`;
    }

    const order = this.subOrderRepo.create({
      id: crypto.randomUUID(),
      userId,
      targetPlan,
      upgradeCode,
      amount,
      status: 'PENDING',
    });
    await this.subOrderRepo.save(order);

    const platBin = process.env.PLATFORM_BANK_BIN || '970422';
    const platShort = process.env.PLATFORM_BANK_SHORT_NAME || 'MBBank';
    const platAcc = process.env.PLATFORM_BANK_ACCOUNT_NO || '0999888777';
    const platName = process.env.PLATFORM_BANK_ACCOUNT_NAME || 'CONG TY PACTVAULT';

    return {
      order,
      bankInfo: {
        bankShortName: platShort,
        bankAccountNo: platAcc,
        bankAccountName: platName,
      },
      vietQrUrl: buildVietQrImageUrl({
        bankBin: platBin,
        accountNo: platAcc,
        accountName: platName,
        amount,
        addInfo: upgradeCode,
      }),
    };
  }
}
