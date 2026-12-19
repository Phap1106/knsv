import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, MoreThan, Repository } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';
import { User } from '../entities/user.entity';
import { PasswordResetToken } from '../entities/password-reset-token.entity';
import { EmailDeliveryService } from './email-delivery.service';

const RESET_TTL_MINUTES = 15;
const MAX_VERIFY_ATTEMPTS = 5;
const SHORT_TOKEN_CHARS =
  'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';

// Chống bot dò/crack mã hoặc link khôi phục theo IP (tối đa 12 lượt kiểm tra / 5 phút / IP)
const ipResetVerifyWindow = new Map<string, number[]>();

function sha256Hex(input: string): string {
  return crypto.createHash('sha256').update(input).digest('hex');
}

function timingSafeEqualHex(hexA: string, hexB: string): boolean {
  const a = Buffer.from(String(hexA || ''), 'utf8');
  const b = Buffer.from(String(hexB || ''), 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function generateShortResetToken(len = 16): string {
  let out = '';
  for (let i = 0; i < len; i += 1) {
    out += SHORT_TOKEN_CHARS[crypto.randomInt(0, SHORT_TOKEN_CHARS.length)];
  }
  return out;
}

export function extractCleanResetToken(rawInput?: string | null): string {
  let candidate = String(rawInput || '').trim();
  if (!candidate) return '';

  // Hỗ trợ bóc tách cả Link rút gọn /r/<16-ký-tự>, Link ?token=..., hoặc Link bọc qua https://www.google.com/url?q=...
  for (let i = 0; i < 3; i += 1) {
    const shortRouteMatch = candidate.match(
      /\/r\/([A-Za-z0-9]{14,24})(?:[?&#/\s]|$)/,
    );
    if (shortRouteMatch?.[1]) return shortRouteMatch[1];

    const tokenParamMatch = candidate.match(
      /(?:[?&]token=|^)([A-Za-z0-9]{14,64})(?:[&#\s]|$)/,
    );
    if (
      tokenParamMatch?.[1] &&
      (tokenParamMatch[1].length === 16 || tokenParamMatch[1].length === 64)
    ) {
      return tokenParamMatch[1];
    }

    try {
      const decoded = decodeURIComponent(candidate);
      if (decoded === candidate) break;
      candidate = decoded;
    } catch {
      break;
    }
  }

  const anyHex64 = candidate.match(/\b([a-f0-9]{64})\b/i);
  if (anyHex64?.[1]) return anyHex64[1].toLowerCase();

  if (/^[A-Za-z0-9]{14,24}$/.test(candidate)) return candidate;
  return '';
}

@Injectable()
export class PasswordResetService {
  constructor(
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    @InjectRepository(PasswordResetToken)
    private readonly resetRepo: Repository<PasswordResetToken>,
    private readonly emailDeliveryService: EmailDeliveryService,
  ) {}

  private getFrontendOrigin(): string {
    const raw = (process.env.FRONTEND_URL || 'http://localhost:3000')
      .split(',')[0]
      .trim();
    return raw.replace(/\/+$/, '') || 'http://localhost:3000';
  }

  private generate8DigitCode(): string {
    return String(crypto.randomInt(10_000_000, 100_000_000));
  }

  private enforceIpAntiCrackLimit(rawIp = '127.0.0.1'): void {
    const ip = String(rawIp || '127.0.0.1').split(',')[0].trim() || '127.0.0.1';
    const now = Date.now();
    const hits = (ipResetVerifyWindow.get(ip) || []).filter(
      (t) => now - t < 5 * 60 * 1000,
    );
    if (hits.length >= 12) {
      throw new HttpException(
        'Phát hiện quá nhiều lượt thử khôi phục liên tiếp từ IP này. Mật khẩu hiện tại của tài khoản vẫn được giữ nguyên an toàn; vui lòng thử lại sau 5 phút.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    hits.push(now);
    ipResetVerifyWindow.set(ip, hits);
  }

  /**
   * QUY TẮC BẢO MẬT CHỐNG CRACK:
   * Việc tạo hoặc mở Link/Mã khôi phục TUYỆT ĐỐI KHÔNG làm thay đổi passwordHash,
   * KHÔNG tăng sessionVersion và KHÔNG khóa mật khẩu cũ của người dùng.
   * Nếu người dùng có Link nhưng không bấm đặt mật khẩu mới, mật khẩu cũ vẫn dùng bình thường 100%.
   */
  private async createAndSendForUser(
    user: User,
    requestedIp: string,
    triggeredBy: 'USER' | 'ADMIN',
  ) {
    if (triggeredBy === 'USER') {
      const tenMinAgo = new Date(Date.now() - 10 * 60 * 1000);
      const recentCount = await this.resetRepo.count({
        where: {
          userId: user.id,
          createdAt: MoreThan(tenMinAgo),
        },
      });
      if (recentCount >= 3) {
        throw new HttpException(
          'Bạn đã yêu cầu gửi mã khôi phục quá 3 lần trong 10 phút. Mật khẩu cũ của bạn vẫn hoạt động bình thường; vui lòng kiểm tra hộp thư.',
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
    }

    // Hủy hiệu lực các phiên khôi phục chưa dùng trước đó (KHÔNG đụng chạm tới mật khẩu cũ của User)
    await this.resetRepo.update(
      { userId: user.id, usedAt: IsNull() },
      { usedAt: new Date() },
    );

    const shortToken = generateShortResetToken(16);
    const code8 = this.generate8DigitCode();
    const expiresAt = new Date(Date.now() + RESET_TTL_MINUTES * 60 * 1000);
    const id = crypto.randomUUID();

    const record = this.resetRepo.create({
      id,
      userId: user.id,
      email: user.email,
      tokenHash: sha256Hex(shortToken),
      codeHash: sha256Hex(code8),
      triggeredBy,
      attempts: 0,
      requestedIp,
      expiresAt,
      usedAt: null,
    });
    await this.resetRepo.save(record);

    // Đường dẫn rút gọn sạch gọn (/r/<16-ký-tự>), không lộ email trên URL
    const resetUrl = `${this.getFrontendOrigin()}/r/${shortToken}`;

    const mailResult = await this.emailDeliveryService.sendPasswordResetEmail({
      toEmail: user.email,
      toName: user.fullName,
      sessionId: id,
      code8,
      resetUrl,
      expiresInMinutes: RESET_TTL_MINUTES,
      expiresAt,
      triggeredBy,
    });

    return { record, mailResult, resetUrl };
  }

  async requestPublicPasswordReset(rawEmail: string, ip = '127.0.0.1') {
    const email = String(rawEmail || '').trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new BadRequestException('Vui lòng nhập địa chỉ Email hợp lệ.');
    }

    const user = await this.userRepo.findOne({ where: { email } });
    if (user && user.accountStatus === 'ACTIVE') {
      await this.createAndSendForUser(user, ip, 'USER');
    }

    return {
      sent: true,
      oldPasswordRemainsActive: true,
      expiresInMinutes: RESET_TTL_MINUTES,
      message:
        'Nếu Email tồn tại, mã 8 chữ số kèm link rút gọn đã được gửi vào hộp thư (hiệu lực 15 phút). Nếu bạn không hoàn tất đổi mật khẩu mới, mật khẩu cũ vẫn được giữ nguyên 100%.',
    };
  }

  async requestAdminPasswordResetForUser(targetUserId: string, ip = '127.0.0.1') {
    const user = await this.userRepo.findOne({ where: { id: targetUserId } });
    if (!user) {
      throw new NotFoundException('Không tìm thấy người dùng cần cấp mật khẩu mới.');
    }

    const { mailResult } = await this.createAndSendForUser(user, ip, 'ADMIN');
    return {
      sent: true,
      oldPasswordRemainsActive: true,
      toEmail: user.email,
      deliveryMode: mailResult.mode,
      expiresInMinutes: RESET_TTL_MINUTES,
      message: `Đã gửi Email khôi phục (Link rút gọn + Mã 8 số) tới ${user.email}. Mật khẩu hiện tại của người dùng vẫn giữ nguyên cho tới khi họ xác nhận mật khẩu mới.`,
    };
  }

  async validateResetLinkToken(rawTokenInput?: string, ip = '127.0.0.1') {
    this.enforceIpAntiCrackLimit(ip);
    const cleanToken = extractCleanResetToken(rawTokenInput);
    if (!cleanToken) {
      throw new BadRequestException(
        'Đường dẫn khôi phục không hợp lệ hoặc bị thiếu mã bảo mật.',
      );
    }

    const record = await this.resetRepo.findOne({
      where: { tokenHash: sha256Hex(cleanToken) },
      order: { createdAt: 'DESC' },
    });
    if (!record) {
      throw new BadRequestException('Đường dẫn khôi phục không tồn tại trên hệ thống.');
    }
    if (record.usedAt) {
      throw new BadRequestException(
        'Phiên khôi phục này đã được sử dụng hoặc đã có Email mới hơn. Mật khẩu hiện tại của bạn vẫn an toàn.',
      );
    }
    const remainingMs = new Date(record.expiresAt).getTime() - Date.now();
    if (remainingMs <= 0) {
      throw new BadRequestException(
        'Đường dẫn khôi phục đã hết hạn 15 phút. Mật khẩu cũ của bạn vẫn hoạt động bình thường.',
      );
    }

    return {
      valid: true,
      oldPasswordRemainsActive: true,
      token: cleanToken,
      email: record.email,
      expiresAt: record.expiresAt,
      remainingSeconds: Math.ceil(remainingMs / 1000),
    };
  }

  async confirmPasswordReset(
    dto: {
      email?: string;
      token?: string;
      code?: string;
      newPassword: string;
    },
    ip = '127.0.0.1',
  ) {
    this.enforceIpAntiCrackLimit(ip);
    const newPassword = String(dto?.newPassword || '');
    if (newPassword.length < 8) {
      throw new BadRequestException('Mật khẩu mới cần tối thiểu 8 ký tự.');
    }

    const extractedFromCode =
      dto?.code && dto.code.length >= 14 ? extractCleanResetToken(dto.code) : '';
    const cleanToken = extractCleanResetToken(dto?.token) || extractedFromCode;
    const rawCode = String(dto?.code || '').replace(/\s+/g, '').trim();
    const email = String(dto?.email || '').trim().toLowerCase();

    let resetRecord: PasswordResetToken | null = null;

    if (cleanToken) {
      const targetHash = sha256Hex(cleanToken);
      const matchedByToken = await this.resetRepo.findOne({
        where: { tokenHash: targetHash },
        order: { createdAt: 'DESC' },
      });
      if (!matchedByToken || !timingSafeEqualHex(matchedByToken.tokenHash, targetHash)) {
        throw new BadRequestException('Đường dẫn khôi phục không hợp lệ.');
      }
      if (matchedByToken.usedAt) {
        throw new BadRequestException(
          'Đường dẫn khôi phục này đã được sử dụng (mỗi mã/link chỉ dùng 1 lần duy nhất).',
        );
      }
      if (new Date(matchedByToken.expiresAt).getTime() <= Date.now()) {
        throw new BadRequestException(
          'Đường dẫn khôi phục đã hết hạn 15 phút. Mật khẩu cũ của bạn vẫn được giữ nguyên.',
        );
      }
      resetRecord = matchedByToken;
    } else if (rawCode) {
      if (!/^\d{8}$/.test(rawCode)) {
        throw new BadRequestException('Mã xác thực khôi phục phải gồm đúng 8 chữ số.');
      }
      if (!email) {
        throw new BadRequestException('Vui lòng nhập Email tài khoản kèm mã 8 chữ số.');
      }
      const activeForEmail = await this.resetRepo.findOne({
        where: { email, usedAt: IsNull() },
        order: { createdAt: 'DESC' },
      });
      if (
        !activeForEmail ||
        new Date(activeForEmail.expiresAt).getTime() <= Date.now()
      ) {
        throw new BadRequestException(
          'Mã khôi phục không tồn tại hoặc đã quá hạn 15 phút. Mật khẩu cũ vẫn giữ nguyên.',
        );
      }

      if (!timingSafeEqualHex(activeForEmail.codeHash, sha256Hex(rawCode))) {
        activeForEmail.attempts += 1;
        if (activeForEmail.attempts >= MAX_VERIFY_ATTEMPTS) {
          activeForEmail.usedAt = new Date();
        }
        await this.resetRepo.save(activeForEmail);
        throw new BadRequestException(
          activeForEmail.attempts >= MAX_VERIFY_ATTEMPTS
            ? 'Bạn đã nhập sai mã quá 5 lần. Mã này đã bị hủy để chống dò mật khẩu; mật khẩu cũ của bạn vẫn giữ nguyên an toàn.'
            : `Mã xác thực 8 chữ số không chính xác (còn ${
                MAX_VERIFY_ATTEMPTS - activeForEmail.attempts
              } lần thử).`,
        );
      }
      resetRecord = activeForEmail;
    } else {
      throw new BadRequestException(
        'Vui lòng sử dụng đường dẫn từ Email hoặc nhập đầy đủ mã xác thực 8 chữ số.',
      );
    }

    const user = await this.userRepo.findOne({ where: { id: resetRecord.userId } });
    if (!user) {
      throw new NotFoundException('Tài khoản liên kết không còn tồn tại.');
    }

    // CHỈ TẠI BƯỚC NÀY mật khẩu mới chính thức được cập nhật và thu hồi phiên cũ
    user.passwordHash = await bcrypt.hash(newPassword, 10);
    user.sessionVersion = Number(user.sessionVersion || 1) + 1;
    await this.userRepo.save(user);

    resetRecord.usedAt = new Date();
    await this.resetRepo.save(resetRecord);

    return {
      success: true,
      email: user.email,
      message:
        'Đặt lại mật khẩu thành công. Bạn có thể đăng nhập bằng mật khẩu mới ngay bây giờ.',
    };
  }
}
