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
import {
  buildGuillocheAiResistantSvg,
  generateSmartMultiFormatPreview,
} from './shield-preview.service';
import {
  PlanTierId,
  scanAndEnforcePlanUploadLimits,
} from './plan-file-limits.util';
import { SmartNotificationService } from '../notifications/smart-notification.service';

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
    private readonly smartNotificationService: SmartNotificationService,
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

  async uploadAndProtectFile(
    userId: string,
    dealId: string,
    uploaded: Express.Multer.File,
    brandName?: string,
    effectivePlanTier: PlanTierId = 'FREE',
  ) {
    if (!uploaded || !uploaded.buffer) {
      throw new BadRequestException('Không tìm thấy dữ liệu tệp tải lên');
    }

    const deal = await this.dealRepo.findOne({ where: { id: dealId, userId } });
    if (!deal) {
      throw new NotFoundException('Không tìm thấy Phòng này hoặc bạn không có quyền');
    }

    // Quét dung lượng byte thực tế của buffer & định dạng tệp theo đúng giới hạn Gói cước (chống gửi file quá nặng gây quá tải hệ thống)
    const actualBytes = Math.max(Number(uploaded.buffer.byteLength || 0), Number(uploaded.size || 0));
    const existingFiles = await this.fileRepo.find({
      where: { dealId: deal.id },
      select: ['id', 'fileSizeBytes'],
    });
    const existingRoomBytes = existingFiles.reduce(
      (sum, f) => sum + Number(f.fileSizeBytes || 0),
      0,
    );
    const activePolicy = scanAndEnforcePlanUploadLimits({
      tier: effectivePlanTier,
      fileName: uploaded.originalname,
      actualBytes,
      existingRoomBytes,
      existingRoomFilesCount: existingFiles.length,
    });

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

      // Mẫu soi nét gốc 1:1 kích thước vi mô (<= 1.5% diện tích) ở trung tâm + hỗ trợ Kính lúp động < 8% theo điểm chạm
      const microSide = Math.max(
        32,
        Math.min(180, origW, origH, Math.floor(Math.sqrt(origW * origH * 0.015))),
      );
      const cropLeft = Math.max(0, Math.floor((origW - microSide) / 2));
      const cropTop = Math.max(0, Math.floor((origH - microSide) / 2));
      cropSampleFileName = `${fileId}-crop1x1.jpg`;
      await sharp(uploaded.buffer)
        .extract({ left: cropLeft, top: cropTop, width: microSide, height: microSide })
        .jpeg({ quality: 92 })
        .toFile(path.join(this.publicPreviewDir, cropSampleFileName));

      // Hạ độ phân giải tổng thể xuống tối đa 600px + phủ vân sóng Guilloché đa tần số chống AI Watermark Remover
      const targetWidth = Math.min(origW, 600);
      const resizedBuf = await sharp(uploaded.buffer)
        .resize({ width: targetWidth, withoutEnlargement: true })
        .toBuffer();
      const resizedMeta = await sharp(resizedBuf).metadata();
      const w = resizedMeta.width || targetWidth;
      const h = resizedMeta.height || 400;

      const watermarkSvg = buildGuillocheAiResistantSvg(
        w,
        h,
        deal.roomCode,
        deal.paymentCode,
        brandName || BRAND_NAME,
      );

      await sharp(resizedBuf)
        .composite([{ input: watermarkSvg, top: 0, left: 0 }])
        .jpeg({ quality: 68 })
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

      const detectedRichMeta = await generateSmartMultiFormatPreview({
        previewPath,
        buffer: uploaded.buffer,
        fileName: uploaded.originalname,
        mimeType: mime,
        sha256Hash,
        roomCode: deal.roomCode,
        paymentCode: deal.paymentCode,
        extraMeta: technicalMeta,
      });
      technicalMeta = { ...technicalMeta, ...detectedRichMeta };
    }

    const autoDeleteAt = new Date(
      Date.now() + activePolicy.vaultRetentionDays * 24 * 60 * 60 * 1000,
    );
    const entity = this.fileRepo.create({
      id: fileId,
      dealId: deal.id,
      fileName: uploaded.originalname,
      mimeType: uploaded.mimetype || 'application/octet-stream',
      fileSizeBytes: actualBytes,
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

    await this.smartNotificationService.notifyCounterpart({
      dealId: deal.id,
      roomCode: deal.roomCode,
      ownerUserId: deal.userId,
      targetRole: 'CLIENT',
      category: 'FILE_UPLOADED',
      priority: 'CRITICAL',
      senderName: brandName || BRAND_NAME,
      title: `🤖 @bot [Phòng #${deal.roomCode}] Sản phẩm mới đã được bàn giao vào Két!`,
      body: `${brandName || 'Chủ phòng'} vừa tải lên tệp "${entity.fileName}". Mời bạn vào soi nét 1:1 và nghiệm thu.`,
      deepLinkPath: `/room/${deal.roomCode}`,
    });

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
