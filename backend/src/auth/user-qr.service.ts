import {
  Injectable,
  BadRequestException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';
import sharp from 'sharp';
import { User } from '../entities/user.entity';

@Injectable()
export class UserQrService {
  private readonly qrDir: string;

  constructor(
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
  ) {
    this.qrDir = path.join(process.cwd(), 'storage', 'user-qrs');
    fs.mkdirSync(this.qrDir, { recursive: true });
  }

  /**
   * Chuẩn hóa ảnh QR do User upload: tự động xoay đúng chiều, xóa sạch 100% metadata EXIF/GPS
   * để bảo vệ dữ liệu cá nhân (PDPL) và xuất ra định dạng WebP sắc nét.
   */
  async uploadAndSanitizeCustomQr(userId: string, uploaded: Express.Multer.File) {
    if (!uploaded || !uploaded.buffer) {
      throw new BadRequestException('Vui lòng chọn tệp ảnh mã QR để tải lên');
    }

    const mime = (uploaded.mimetype || '').toLowerCase();
    if (!mime.startsWith('image/')) {
      throw new BadRequestException('Tệp tải lên phải là định dạng hình ảnh (PNG, JPG, WebP)');
    }

    const user = await this.userRepo.findOne({ where: { id: userId } });
    if (!user) throw new UnauthorizedException('Không tìm thấy tài khoản');

    let sanitizedWebp: Buffer;
    try {
      // Sharp mặc định loại bỏ toàn bộ EXIF / GPS / IPTC khi không gọi .withMetadata()
      sanitizedWebp = await sharp(uploaded.buffer)
        .rotate()
        .resize({ width: 720, height: 720, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 88 })
        .toBuffer();
    } catch {
      throw new BadRequestException('Không thể đọc dữ liệu ảnh mã QR, vui lòng chọn ảnh rõ nét');
    }

    // Xóa ảnh QR cũ của User nếu có để tiết kiệm ổ đĩa
    if (user.customQrFileName) {
      const oldPath = path.join(this.qrDir, path.basename(user.customQrFileName));
      if (fs.existsSync(oldPath)) {
        try {
          fs.unlinkSync(oldPath);
        } catch {
          // ignore
        }
      }
    }

    const fileName = `uqr_${user.id.slice(0, 8)}_${crypto.randomBytes(6).toString('hex')}.webp`;
    fs.writeFileSync(path.join(this.qrDir, fileName), sanitizedWebp);

    user.customQrFileName = fileName;
    user.paymentQrMode = 'UPLOADED_QR';
    await this.userRepo.save(user);

    return user;
  }

  getCustomQrFilePath(fileName: string): string {
    const clean = path.basename(fileName);
    const fullPath = path.join(this.qrDir, clean);
    if (!fs.existsSync(fullPath)) {
      throw new NotFoundException('Không tìm thấy ảnh mã QR');
    }
    return fullPath;
  }
}
