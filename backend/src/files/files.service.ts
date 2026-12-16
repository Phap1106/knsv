import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';
import sharp from 'sharp';
import { DeliverableFile, DeliverableTechnicalMeta } from '../entities/deliverable-file.entity';
import { Deal } from '../entities/deal.entity';
import { RoomParticipant } from '../entities/room-participant.entity';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { verifyRoomGuestTokenForDeal } from '../deals/room-security.util';
import { BRAND_NAME, safeConstantTimeEqual } from '../common/shared.util';
import { inspectZipArchiveBuffer } from '../common/zip-inspector.util';

@Injectable()
export class FilesService {
  private readonly privateVaultDir: string;
  private readonly publicPreviewDir: string;

  constructor(
    @InjectRepository(DeliverableFile)
    private readonly fileRepo: Repository<DeliverableFile>,
    @InjectRepository(Deal)
    private readonly dealRepo: Repository<Deal>,
    @InjectRepository(RoomParticipant)
    private readonly participantRepo: Repository<RoomParticipant>,
    private readonly jwtService: JwtService,
    private readonly realtimeGateway: RealtimeGateway,
  ) {
    this.privateVaultDir = path.join(process.cwd(), 'storage', 'private-vault');
    this.publicPreviewDir = path.join(process.cwd(), 'storage', 'public-previews');
    fs.mkdirSync(this.privateVaultDir, { recursive: true });
    fs.mkdirSync(this.publicPreviewDir, { recursive: true });
  }

  private getSigningSecret(): string {
    return (
      process.env.VAULT_SIGNING_SECRET ||
      'keochuan_vault_hmac_secret_2026_anti_f12_32b'
    );
  }

  private escapeXml(str: string): string {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  private buildBurnInWatermarkSvg(
    width: number,
    height: number,
    roomCode: string,
    paymentCode: string,
    brandName: string,
  ): Buffer {
    const clippedBrand = (brandName || BRAND_NAME).slice(0, 24);
    const safeBrand = this.escapeXml(clippedBrand);
    const safeCode = this.escapeXml(paymentCode);
    const fontSize = Math.max(14, Math.round(width / 38));
    const badgeHeight = Math.max(44, Math.round(height * 0.075));

    const svg = `
      <svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <pattern id="wmGrid" width="560" height="230" patternUnits="userSpaceOnUse" patternTransform="rotate(-24)">
            <text x="24" y="84" font-family="Arial, sans-serif" font-size="${fontSize}" font-weight="bold" fill="rgba(255,255,255,0.46)" stroke="rgba(20,20,19,0.45)" stroke-width="0.8">
              ROOM #${this.escapeXml(roomCode)} — ${safeBrand}
            </text>
            <text x="24" y="136" font-family="Arial, sans-serif" font-size="${Math.max(12, fontSize - 2)}" font-weight="bold" fill="rgba(255,255,255,0.38)" stroke="rgba(20,20,19,0.4)" stroke-width="0.7">
              PREVIEW COPY • VIETQR ${safeCode}
            </text>
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#wmGrid)" />
        <rect x="0" y="${height - badgeHeight}" width="${width}" height="${badgeHeight}" fill="rgba(20,20,19,0.88)" />
        <text x="${Math.round(width / 2)}" y="${height - Math.round(badgeHeight / 2) + 5}" text-anchor="middle" font-family="Arial, sans-serif" font-size="${Math.max(12, Math.round(fontSize * 0.82))}" font-weight="bold" fill="#F8F7F4">
          PACTVAULT PROTECTED PREVIEW — HOAN TAT THANH TOAN VIETQR DE MO KHOA TEP GOC
        </text>
      </svg>
    `;
    return Buffer.from(svg);
  }

  private async generateLockedCardPreview(
    previewPath: string,
    fileName: string,
    fileSizeBytes: number,
    sha256Hash: string,
    roomCode: string,
    paymentCode: string,
  ): Promise<void> {
    const sizeMb = (fileSizeBytes / (1024 * 1024)).toFixed(2);
    const safeName = this.escapeXml(fileName.slice(0, 48));
    const safeHash = sha256Hash.slice(0, 18);
    const svg = `
      <svg width="960" height="520" xmlns="http://www.w3.org/2000/svg">
        <rect width="960" height="520" fill="#F8F7F4"/>
        <rect x="36" y="36" width="888" height="448" rx="14" fill="#FFFFFF" stroke="#E6E4DF" stroke-width="1.5"/>
        <text x="480" y="160" text-anchor="middle" font-family="Arial, sans-serif" font-size="14" font-weight="bold" letter-spacing="2" fill="#737068">
          PACTVAULT ROOM #${this.escapeXml(roomCode)} • PRIVATE VAULT
        </text>
        <text x="480" y="235" text-anchor="middle" font-family="Arial, sans-serif" font-size="28" font-weight="bold" fill="#141413">
          ${safeName}
        </text>
        <text x="480" y="280" text-anchor="middle" font-family="Arial, sans-serif" font-size="15" fill="#737068">
          Dung luong: ${sizeMb} MB • SHA-256: ${safeHash}...
        </text>
        <rect x="230" y="340" width="500" height="50" rx="10" fill="#141413"/>
        <text x="480" y="371" text-anchor="middle" font-family="Arial, sans-serif" font-size="14" font-weight="bold" fill="#FFFFFF">
          MA THANH TOAN VIETQR: ${this.escapeXml(paymentCode)}
        </text>
      </svg>
    `;
    await sharp(Buffer.from(svg)).jpeg({ quality: 90 }).toFile(previewPath);
  }

  async uploadAndProtectFile(
    userId: string,
    dealId: string,
    uploaded: Express.Multer.File,
    brandName?: string,
  ) {
    if (!uploaded || !uploaded.buffer) {
      throw new BadRequestException('Không tìm thấy dữ liệu tệp tải lên');
    }

    const deal = await this.dealRepo.findOne({ where: { id: dealId, userId } });
    if (!deal) {
      throw new NotFoundException('Không tìm thấy Phòng này hoặc bạn không có quyền');
    }

    const fileId = crypto.randomUUID();
    const sha256Hash = crypto
      .createHash('sha256')
      .update(uploaded.buffer)
      .digest('hex');

    const safeExt =
      path.extname(uploaded.originalname || '').slice(0, 12) || '.bin';
    const vaultKey = `${fileId}-original${safeExt}`;
    const vaultPath = path.join(this.privateVaultDir, vaultKey);

    fs.writeFileSync(vaultPath, uploaded.buffer);

    const previewFileName = `${fileId}-preview.jpg`;
    const previewPath = path.join(this.publicPreviewDir, previewFileName);
    let cropSampleFileName: string | null = null;
    let technicalMeta: DeliverableTechnicalMeta = {
      verifiedNonEmpty: uploaded.size > 0,
    };

    const mime = (uploaded.mimetype || '').toLowerCase();
    let fileKind: 'IMAGE' | 'VIDEO' | 'DOCUMENT' | 'ARCHIVE' = 'DOCUMENT';

    if (mime.startsWith('image/') && !mime.includes('svg')) {
      fileKind = 'IMAGE';
      const meta = await sharp(uploaded.buffer).metadata();
      const origW = meta.width || 960;
      const origH = meta.height || 640;
      technicalMeta = {
        width: origW,
        height: origH,
        format: (meta.format || 'image').toUpperCase(),
        verifiedNonEmpty: uploaded.size > 0,
      };

      // Trích xuất 1 ô Kính lúp 1:1 (không làm mờ) từ vùng trung tâm ảnh gốc để khách kiểm chứng độ nét thật
      const cropW = Math.min(240, origW);
      const cropH = Math.min(240, origH);
      const cropLeft = Math.max(0, Math.floor((origW - cropW) / 2));
      const cropTop = Math.max(0, Math.floor((origH - cropH) / 2));
      cropSampleFileName = `${fileId}-crop1x1.jpg`;
      await sharp(uploaded.buffer)
        .extract({ left: cropLeft, top: cropTop, width: cropW, height: cropH })
        .jpeg({ quality: 92 })
        .toFile(path.join(this.publicPreviewDir, cropSampleFileName));

      const targetWidth = Math.min(origW, 1024);
      const resizedBuf = await sharp(uploaded.buffer)
        .resize({ width: targetWidth, withoutEnlargement: true })
        .toBuffer();
      const resizedMeta = await sharp(resizedBuf).metadata();
      const w = resizedMeta.width || targetWidth;
      const h = resizedMeta.height || 640;

      const watermarkSvg = this.buildBurnInWatermarkSvg(
        w,
        h,
        deal.roomCode,
        deal.paymentCode,
        brandName || BRAND_NAME,
      );

      await sharp(resizedBuf)
        .composite([{ input: watermarkSvg, top: 0, left: 0 }])
        .jpeg({ quality: 75 })
        .toFile(previewPath);
    } else {
      const isZip =
        mime.includes('zip') || /\.zip$/i.test(uploaded.originalname || '');
      if (mime.startsWith('video/')) fileKind = 'VIDEO';
      else if (
        isZip ||
        mime.includes('rar') ||
        uploaded.originalname.match(/\.(zip|rar|7z|psd|ai|fig)$/i)
      ) {
        fileKind = 'ARCHIVE';
      }

      if (isZip) {
        const zipInfo = inspectZipArchiveBuffer(uploaded.buffer);
        technicalMeta = {
          format: 'ZIP',
          ...zipInfo,
        };
      }

      await this.generateLockedCardPreview(
        previewPath,
        uploaded.originalname,
        uploaded.size,
        sha256Hash,
        deal.roomCode,
        deal.paymentCode,
      );
    }

    const autoDeleteAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
    const entity = this.fileRepo.create({
      id: fileId,
      dealId: deal.id,
      fileName: uploaded.originalname,
      mimeType: uploaded.mimetype || 'application/octet-stream',
      fileSizeBytes: uploaded.size,
      fileKind,
      previewFileName,
      cropSampleFileName,
      originalVaultKey: vaultKey,
      sha256Hash,
      technicalMeta,
      watermarkStatus: 'READY',
      autoDeleteAt,
    });
    await this.fileRepo.save(entity);

    const totalDue = deal.baseAmount + deal.extraAmount;
    if (deal.paidAmount < totalDue) {
      deal.previewAcceptedAt = null;
      deal.dealStatus = 'DELIVERED_LOCKED';
    } else {
      deal.dealStatus = 'COMPLETED_UNLOCKED';
    }
    await this.dealRepo.save(deal);

    this.realtimeGateway.emitRoomEvent(
      deal.roomCode,
      deal.publicSlug,
      'FILE_UPLOADED',
      {
        dealStatus: deal.dealStatus,
        fileId: entity.id,
        fileName: entity.fileName,
      },
    );

    return {
      id: entity.id,
      fileName: entity.fileName,
      mimeType: entity.mimeType,
      fileSizeBytes: entity.fileSizeBytes,
      fileKind: entity.fileKind,
      sha256Hash: entity.sha256Hash,
      previewUrl: `/api/public/previews/${entity.previewFileName}`,
      cropSampleUrl: entity.cropSampleFileName
        ? `/api/public/previews/${entity.cropSampleFileName}`
        : null,
      technicalMeta: entity.technicalMeta,
      dealStatus: deal.dealStatus,
    };
  }

  getPublicPreviewPath(previewFileName: string): string {
    const clean = path.basename(previewFileName);
    const fullPath = path.join(this.publicPreviewDir, clean);
    if (!fs.existsSync(fullPath)) {
      throw new NotFoundException('Không tìm thấy bản xem trước');
    }
    return fullPath;
  }

  async createSignedRoomOriginalDownload(
    roomCode: string,
    fileId: string,
    roomToken?: string,
  ) {
    const cleanCode = String(roomCode || '').replace(/[^0-9]/g, '');
    const deal = await this.dealRepo.findOne({ where: { roomCode: cleanCode } });
    if (!deal) {
      throw new NotFoundException('Không tìm thấy Phòng giao dịch này');
    }

    const guest = await verifyRoomGuestTokenForDeal(
      this.jwtService,
      roomToken,
      deal,
    );
    const participant = await this.participantRepo.findOne({
      where: { dealId: deal.id, participantKey: guest.participantKey },
    });
    if (!participant || participant.isBlocked) {
      throw new ForbiddenException('Quyền tham gia phòng của bạn đã bị khóa.');
    }

    const file = await this.fileRepo.findOne({
      where: { id: fileId, dealId: deal.id },
    });
    if (!file) {
      throw new NotFoundException('Không tìm thấy tệp bàn giao trong Phòng này');
    }

    const totalDue = deal.baseAmount + deal.extraAmount;
    if (deal.paidAmount < totalDue) {
      const remaining = totalDue - deal.paidAmount;
      throw new ForbiddenException(
        `Tệp gốc đang được niêm phong. Vui lòng thanh toán đủ số tiền còn lại (${remaining.toLocaleString('vi-VN')}đ) qua VietQR để mở khóa.`,
      );
    }

    const expires = Math.floor(Date.now() / 1000) + 15 * 60;
    const payload = `${file.id}:${deal.id}:${expires}`;
    const sig = crypto
      .createHmac('sha256', this.getSigningSecret())
      .update(payload)
      .digest('hex');

    return {
      downloadUrl: `/api/public/download/${file.id}?expires=${expires}&sig=${sig}`,
      expiresAt: new Date(expires * 1000).toISOString(),
      fileName: file.fileName,
      sha256Hash: file.sha256Hash,
    };
  }

  async verifyAndGetOriginalVaultFile(
    fileId: string,
    expiresStr: string,
    sig: string,
  ): Promise<{ vaultPath: string; file: DeliverableFile }> {
    const expires = parseInt(expiresStr || '0', 10);
    const nowSec = Math.floor(Date.now() / 1000);
    if (!expires || !sig || nowSec > expires) {
      throw new ForbiddenException(
        'Đường dẫn tải tệp gốc đã hết hạn (15 phút) hoặc không hợp lệ',
      );
    }

    const file = await this.fileRepo.findOne({ where: { id: fileId } });
    if (!file) {
      throw new NotFoundException('Không tìm thấy tệp gốc');
    }
    const deal = await this.dealRepo.findOne({ where: { id: file.dealId } });
    if (!deal) {
      throw new NotFoundException('Không tìm thấy Phòng giao dịch liên kết');
    }

    const expectedPayload = `${file.id}:${deal.id}:${expires}`;
    const expectedSig = crypto
      .createHmac('sha256', this.getSigningSecret())
      .update(expectedPayload)
      .digest('hex');

    if (!safeConstantTimeEqual(sig, expectedSig)) {
      throw new ForbiddenException(
        'Chữ ký bảo mật (HMAC-SHA256) không hợp lệ — Từ chối truy cập Private Vault',
      );
    }

    const totalDue = deal.baseAmount + deal.extraAmount;
    if (deal.paidAmount < totalDue) {
      throw new ForbiddenException('Phòng giao dịch chưa hoàn tất thanh toán');
    }

    const vaultPath = path.join(
      this.privateVaultDir,
      path.basename(file.originalVaultKey),
    );
    if (!fs.existsSync(vaultPath)) {
      throw new NotFoundException('Tệp gốc không còn tồn tại trong kho lưu trữ');
    }

    return { vaultPath, file };
  }
}
