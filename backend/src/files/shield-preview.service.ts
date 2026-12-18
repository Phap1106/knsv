import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';
import sharp from 'sharp';
import { DeliverableFile } from '../entities/deliverable-file.entity';
import { Deal } from '../entities/deal.entity';
import { RoomParticipant } from '../entities/room-participant.entity';
import { verifyRoomGuestTokenForDeal } from '../deals/room-security.util';
import { BRAND_NAME } from '../common/shared.util';

export function escapeSvgXml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Sinh lớp vân sóng Guilloché đa tần số kháng AI Inpainting (LaMa / Diffusion Watermark Removers)
 * kết hợp lưới vi nhiễu cắt qua vùng trung tâm và thông tin định danh pháp lý.
 */
export function buildGuillocheAiResistantSvg(
  width: number,
  height: number,
  roomCode: string,
  paymentCode: string,
  brandName: string,
  buyerFingerprint?: string,
): Buffer {
  const safeBrand = escapeSvgXml((brandName || BRAND_NAME).slice(0, 24));
  const safeCode = escapeSvgXml(paymentCode);
  const safeRoom = escapeSvgXml(roomCode);
  const safeBuyer = buyerFingerprint
    ? escapeSvgXml(buyerFingerprint.slice(0, 52))
    : `ROOM #${safeRoom} • UNPAID PREVIEW`;
  const fontSize = Math.max(12, Math.round(width / 36));
  const badgeHeight = Math.max(40, Math.round(height * 0.08));

  // Tạo 7 đường sóng hình sin Guilloché đan chéo đa pha làm nhiễu gradient cục bộ của AI remover
  const wavePaths: string[] = [];
  for (let k = 0; k < 7; k++) {
    const baseY = Math.round(((k + 0.8) / 8) * (height - badgeHeight));
    const amp = 14 + (k % 3) * 7;
    const freq = 0.035 + (k % 2) * 0.018;
    const pts: string[] = [];
    for (let x = 0; x <= width; x += 16) {
      const y = Math.round(baseY + Math.sin(x * freq + k * 1.1) * amp);
      pts.push(x === 0 ? `M ${x} ${y}` : `L ${x} ${y}`);
    }
    wavePaths.push(
      `<path d="${pts.join(' ')}" fill="none" stroke="rgba(255,255,255,0.34)" stroke-width="1.25"/>`,
      `<path d="${pts.join(' ')}" fill="none" stroke="rgba(20,20,19,0.28)" stroke-width="0.9" stroke-dasharray="5,4"/>`,
    );
  }

  const svg = `
    <svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <pattern id="guillocheMesh" width="320" height="150" patternUnits="userSpaceOnUse" patternTransform="rotate(-26)">
          <line x1="0" y1="0" x2="320" y2="150" stroke="rgba(255,255,255,0.22)" stroke-width="0.8"/>
          <line x1="0" y1="150" x2="320" y2="0" stroke="rgba(17,19,24,0.20)" stroke-width="0.8"/>
          <text x="14" y="54" font-family="Arial, sans-serif" font-size="${fontSize}" font-weight="bold" fill="rgba(255,255,255,0.48)" stroke="rgba(17,19,24,0.46)" stroke-width="0.8">
            #${safeRoom} • ${safeBrand}
          </text>
          <text x="14" y="96" font-family="Arial, sans-serif" font-size="${Math.max(10, fontSize - 2)}" font-weight="bold" fill="rgba(255,255,255,0.42)" stroke="rgba(17,19,24,0.42)" stroke-width="0.7">
            ${safeBuyer}
          </text>
          <text x="14" y="130" font-family="monospace" font-size="${Math.max(9, fontSize - 3)}" font-weight="bold" fill="rgba(254,243,199,0.46)" stroke="rgba(17,19,24,0.38)" stroke-width="0.6">
            VIETQR ${safeCode} • DO NOT COPY
          </text>
        </pattern>
      </defs>
      ${wavePaths.join('\n')}
      <rect width="100%" height="100%" fill="url(#guillocheMesh)" />
      <rect x="0" y="${height - badgeHeight}" width="${width}" height="${badgeHeight}" fill="rgba(17,19,24,0.90)" />
      <text x="${Math.round(width / 2)}" y="${height - Math.round(badgeHeight / 2) + 4}" text-anchor="middle" font-family="Arial, sans-serif" font-size="${Math.max(11, Math.round(fontSize * 0.8))}" font-weight="bold" fill="#F8F7F4">
        SHIELDSTREAM PROTECTED • ${safeBuyer}
      </text>
    </svg>
  `;
  return Buffer.from(svg);
}

/**
 * Trích xuất thông tin kỹ thuật & dựng thẻ Preview trích đoạn cho PDF / Video / Audio / Văn bản / Code
 */
export async function generateSmartMultiFormatPreview(params: {
  previewPath: string;
  buffer: Buffer;
  fileName: string;
  mimeType: string;
  sha256Hash: string;
  roomCode: string;
  paymentCode: string;
  extraMeta?: Record<string, any>;
}): Promise<Record<string, any>> {
  const ext = path.extname(params.fileName || '').toLowerCase();
  const sizeMb = (params.buffer.length / (1024 * 1024)).toFixed(2);
  const safeName = escapeSvgXml(params.fileName.slice(0, 46));
  const safeHash = params.sha256Hash.slice(0, 18);
  const detectedMeta: Record<string, any> = { ...(params.extraMeta || {}) };

  let snippetLines: string[] = [];
  let subtitleLine = `Dung luong: ${sizeMb} MB • SHA-256: ${safeHash}...`;

  // 1. Tệp PDF: Đếm số trang thật từ cấu trúc đối tượng /Type /Page
  if (ext === '.pdf' || params.mimeType.includes('pdf')) {
    const rawLatin = params.buffer.toString('latin1');
    const pageMatches = rawLatin.match(/\/Type\s*\/Page\b/g);
    const pageCount = pageMatches ? pageMatches.length : 1;
    detectedMeta.format = 'PDF';
    detectedMeta.pageCount = pageCount;
    subtitleLine = `Tai lieu PDF (${pageCount} trang xac thuc) • ${sizeMb} MB`;
  }
  // 2. Tệp Video MP4/MOV: Đọc atom mvhd để lấy thời lượng giây thật mà không cần cài ffmpeg ngoài
  else if (
    params.mimeType.startsWith('video/') ||
    ['.mp4', '.mov', '.m4v'].includes(ext)
  ) {
    detectedMeta.format = ext.replace('.', '').toUpperCase() || 'VIDEO';
    const mvhdIdx = params.buffer.indexOf(Buffer.from('mvhd'));
    if (mvhdIdx > 0 && mvhdIdx + 24 < params.buffer.length) {
      const version = params.buffer[mvhdIdx + 4];
      const scale =
        version === 1
          ? params.buffer.readUInt32BE(mvhdIdx + 20)
          : params.buffer.readUInt32BE(mvhdIdx + 16);
      const durationUnits =
        version === 1
          ? Number(params.buffer.readBigUInt64BE(mvhdIdx + 24))
          : params.buffer.readUInt32BE(mvhdIdx + 20);
      if (scale > 0 && durationUnits > 0) {
        detectedMeta.durationSeconds = Math.round((durationUnits / scale) * 10) / 10;
      }
    }
    subtitleLine = detectedMeta.durationSeconds
      ? `Video ${detectedMeta.format} (${detectedMeta.durationSeconds}s xac thuc) • ${sizeMb} MB`
      : `Video ${detectedMeta.format} da niem phong • ${sizeMb} MB`;
  }
  // 3. Tệp Văn bản / Bài viết / Phụ đề / Source Code: Raster hóa 7 dòng đầu tiên làm bằng chứng
  else if (
    params.mimeType.startsWith('text/') ||
    ['.txt', '.md', '.csv', '.json', '.srt', '.ts', '.js', '.py', '.html'].includes(ext)
  ) {
    const utf8 = params.buffer.slice(0, 64 * 1024).toString('utf8');
    const allLines = utf8.split(/\r?\n/).filter((l) => l.trim().length > 0);
    const words = utf8.trim().split(/\s+/).filter(Boolean).length;
    detectedMeta.format = ext.replace('.', '').toUpperCase() || 'TEXT';
    detectedMeta.lineCount = allLines.length;
    detectedMeta.wordCount = words;
    subtitleLine = `Van ban/Code (${words} tu • ${allLines.length} dong) • ${sizeMb} MB`;
    snippetLines = allLines
      .slice(0, 6)
      .map((l) => escapeSvgXml(l.replace(/[^\x20-\x7EÀ-ỹ]/g, ' ').slice(0, 68)));
  }

  const snippetSvg =
    snippetLines.length > 0
      ? snippetLines
          .map(
            (line, i) =>
              `<text x="90" y="${262 + i * 22}" font-family="monospace" font-size="13" fill="rgba(17,19,24,${Math.max(0.22, 0.88 - i * 0.13).toFixed(2)})">${line}</text>`,
          )
          .join('\n')
      : `<text x="480" y="292" text-anchor="middle" font-family="Arial, sans-serif" font-size="14" fill="#667085">Da kiem dinh toan ven ma bam SHA-256: ${safeHash}...</text>`;

  const svg = `
    <svg width="960" height="520" xmlns="http://www.w3.org/2000/svg">
      <rect width="960" height="520" fill="#F8F7F4"/>
      <rect x="36" y="36" width="888" height="448" rx="14" fill="#FFFFFF" stroke="#E6E4DF" stroke-width="1.5"/>
      <text x="480" y="112" text-anchor="middle" font-family="Arial, sans-serif" font-size="13" font-weight="bold" letter-spacing="2" fill="#16A394">
        PACTVAULT SHIELDSTREAM v2 • ROOM #${escapeSvgXml(params.roomCode)}
      </text>
      <text x="480" y="172" text-anchor="middle" font-family="Arial, sans-serif" font-size="25" font-weight="bold" fill="#141413">
        ${safeName}
      </text>
      <text x="480" y="210" text-anchor="middle" font-family="Arial, sans-serif" font-size="14" font-weight="bold" fill="#475467">
        ${escapeSvgXml(subtitleLine)}
      </text>
      <rect x="70" y="232" width="820" height="154" rx="10" fill="#F8F9FB" stroke="#EAECF0"/>
      ${snippetSvg}
      <rect x="210" y="408" width="540" height="46" rx="10" fill="#141413"/>
      <text x="480" y="436" text-anchor="middle" font-family="Arial, sans-serif" font-size="13" font-weight="bold" fill="#FFFFFF">
        MO KHOA TEP GOC QUA VIETQR: ${escapeSvgXml(params.paymentCode)}
      </text>
    </svg>
  `;
  await sharp(Buffer.from(svg)).jpeg({ quality: 88 }).toFile(params.previewPath);
  return detectedMeta;
}

@Injectable()
export class ShieldPreviewService {
  private readonly privateVaultDir: string;
  private readonly loupeProbesByViewerFile = new Map<string, Set<string>>();
  private readonly maxLoupeProbesPerFile = 5;

  constructor(
    @InjectRepository(DeliverableFile)
    private readonly fileRepo: Repository<DeliverableFile>,
    @InjectRepository(Deal)
    private readonly dealRepo: Repository<Deal>,
    @InjectRepository(RoomParticipant)
    private readonly participantRepo: Repository<RoomParticipant>,
    private readonly jwtService: JwtService,
  ) {
    this.privateVaultDir = path.join(process.cwd(), 'storage', 'private-vault');
  }

  private async verifyViewerIdentity(
    roomCode: string,
    roomToken?: string,
    authHeader?: string,
    clientIp = '127.0.0.1',
  ): Promise<{ deal: Deal; viewerKey: string; buyerFingerprint: string }> {
    const cleanCode = String(roomCode || '').replace(/[^0-9]/g, '');
    const deal = await this.dealRepo.findOne({ where: { roomCode: cleanCode } });
    if (!deal) throw new NotFoundException('Không tìm thấy Phòng giao dịch');

    if (authHeader?.startsWith('Bearer ')) {
      try {
        const payload: any = await this.jwtService.verifyAsync(
          authHeader.replace(/^Bearer\s+/i, '').trim(),
        );
        if (payload?.sub === deal.userId) {
          return {
            deal,
            viewerKey: `owner:${deal.userId}`,
            buyerFingerprint: `CHU PHONG KIEM TRA • #${deal.roomCode}`,
          };
        }
      } catch {
        // fallback to guest token below
      }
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
      throw new ForbiddenException('Quyền xem trước của thiết bị này đã bị khóa');
    }

    const maskedIp = clientIp.slice(0, 15);
    return {
      deal,
      viewerKey: `guest:${participant.participantKey}`,
      buyerFingerprint: `KHACH: ${participant.displayName} • IP ${maskedIp}`,
    };
  }

  /**
   * Cắt ảnh Preview thành lưới 4x4 (16 ô) bị xáo trộn vị trí theo phiên xem để chống F12 / cào ảnh hàng loạt,
   * đồng thời khắc dấu định danh người đang xem (Buyer Fingerprint) trực tiếp lên vân Guilloché.
   */
  async buildScrambledCanvasTiles(
    roomCode: string,
    fileId: string,
    roomToken?: string,
    authHeader?: string,
    clientIp = '127.0.0.1',
  ) {
    const { deal, viewerKey, buyerFingerprint } = await this.verifyViewerIdentity(
      roomCode,
      roomToken,
      authHeader,
      clientIp,
    );

    const file = await this.fileRepo.findOne({
      where: { id: fileId, dealId: deal.id },
    });
    if (!file) throw new NotFoundException('Không tìm thấy tệp bàn giao');

    const vaultPath = path.join(
      this.privateVaultDir,
      path.basename(file.originalVaultKey),
    );
    if (file.fileKind !== 'IMAGE' || !fs.existsSync(vaultPath)) {
      throw new BadRequestException('Chế độ lưới ShieldTiles chỉ áp dụng cho tệp hình ảnh');
    }

    const gridCols = 4;
    const gridRows = 4;
    const resizedBuf = await sharp(vaultPath)
      .rotate()
      .resize({ width: 560, withoutEnlargement: true })
      .toBuffer();
    const meta = await sharp(resizedBuf).metadata();
    const tileW = Math.max(32, Math.floor((meta.width || 560) / gridCols));
    const tileH = Math.max(32, Math.floor((meta.height || 360) / gridRows));
    const canvasW = tileW * gridCols;
    const canvasH = tileH * gridRows;

    const wmSvg = buildGuillocheAiResistantSvg(
      canvasW,
      canvasH,
      deal.roomCode,
      deal.paymentCode,
      BRAND_NAME,
      buyerFingerprint,
    );

    const protectedCanvasBuf = await sharp(resizedBuf)
      .resize(canvasW, canvasH, { fit: 'cover' })
      .composite([{ input: wmSvg, top: 0, left: 0 }])
      .jpeg({ quality: 72 })
      .toBuffer();

    // Sinh thứ tự xáo trộn 16 mảnh bằng seed phiên xem
    const totalTiles = gridCols * gridRows;
    const tileOrder = Array.from({ length: totalTiles }, (_, i) => i);
    const seedBuf = crypto
      .createHash('sha256')
      .update(`${file.id}:${viewerKey}:${Math.floor(Date.now() / 60000)}`)
      .digest();
    for (let i = totalTiles - 1; i > 0; i--) {
      const j = seedBuf[i % seedBuf.length] % (i + 1);
      [tileOrder[i], tileOrder[j]] = [tileOrder[j], tileOrder[i]];
    }

    // Cắt 16 mảnh và ghép lại theo thứ tự đã xáo trộn
    const composites: sharp.OverlayOptions[] = [];
    for (let scrambledPos = 0; scrambledPos < totalTiles; scrambledPos++) {
      const origIdx = tileOrder[scrambledPos];
      const srcCol = origIdx % gridCols;
      const srcRow = Math.floor(origIdx / gridCols);
      const dstCol = scrambledPos % gridCols;
      const dstRow = Math.floor(scrambledPos / gridCols);

      const tileBuf = await sharp(protectedCanvasBuf)
        .extract({
          left: srcCol * tileW,
          top: srcRow * tileH,
          width: tileW,
          height: tileH,
        })
        .toBuffer();

      composites.push({
        input: tileBuf,
        left: dstCol * tileW,
        top: dstRow * tileH,
      });
    }

    const scrambledSheet = await sharp({
      create: {
        width: canvasW,
        height: canvasH,
        channels: 3,
        background: { r: 17, g: 19, b: 24 },
      },
    })
      .composite(composites)
      .webp({ quality: 74 })
      .toBuffer();

    return {
      fileId: file.id,
      gridCols,
      gridRows,
      tileWidth: tileW,
      tileHeight: tileH,
      canvasWidth: canvasW,
      canvasHeight: canvasH,
      tileOrder,
      buyerFingerprint,
      scrambledDataUrl: `data:image/webp;base64,${scrambledSheet.toString('base64')}`,
    };
  }

  /**
   * Kính lúp soi nét gốc 1:1 theo tọa độ chạm (nx, ny thuộc [0..1]) nhưng bị khóa chặt ngân sách không gian:
   * Mỗi mảnh <= 1.5% diện tích ảnh gốc, tối đa 5 vùng soi khác nhau => Tổng diện tích lộ ra luôn <= 7.5% (< 8%)!
   */
  async inspectMicroLoupePatch(
    roomCode: string,
    fileId: string,
    nxRaw: number,
    nyRaw: number,
    roomToken?: string,
    authHeader?: string,
  ) {
    const { deal } = await this.verifyViewerIdentity(
      roomCode,
      roomToken,
      authHeader,
    );
    const file = await this.fileRepo.findOne({
      where: { id: fileId, dealId: deal.id },
    });
    if (!file) throw new NotFoundException('Không tìm thấy tệp bàn giao');
    if (file.fileKind !== 'IMAGE') {
      throw new BadRequestException('Kính lúp soi pixel 1:1 chỉ áp dụng cho tệp hình ảnh');
    }

    const vaultPath = path.join(
      this.privateVaultDir,
      path.basename(file.originalVaultKey),
    );
    if (!fs.existsSync(vaultPath)) {
      throw new NotFoundException('Không tìm thấy tệp gốc trong két');
    }

    const meta = await sharp(vaultPath).metadata();
    const origW = meta.width || 960;
    const origH = meta.height || 640;

    // Lượng tử hóa sang lưới 6x6 để chống dịch chuyển vi mô quét cạn ảnh
    const nx = Math.max(0.05, Math.min(0.95, Number(nxRaw ?? 0.5)));
    const ny = Math.max(0.05, Math.min(0.95, Number(nyRaw ?? 0.5)));
    const cellX = Math.min(5, Math.floor(nx * 6));
    const cellY = Math.min(5, Math.floor(ny * 6));
    const cellKey = `${cellX}:${cellY}`;

    // Quota tính chung trên toàn phòng đối với mỗi tệp để chống nhiều thiết bị hợp sức ghép ảnh!
    const quotaKey = `${deal.id}:${file.id}`;
    const usedCells = this.loupeProbesByViewerFile.get(quotaKey) || new Set<string>();

    if (!usedCells.has(cellKey) && usedCells.size >= this.maxLoupeProbesPerFile) {
      throw new HttpException(
        {
          statusCode: HttpStatus.TOO_MANY_REQUESTS,
          errorCode: 'LOUPE_BUDGET_REACHED',
          message: `Đã đạt giới hạn bảo mật tối đa ${this.maxLoupeProbesPerFile} vùng soi nét gốc 1:1 (< 8% tổng diện tích ảnh) để chống ghép trộm tệp gốc. Bạn vẫn có thể xem lại ${this.maxLoupeProbesPerFile} vùng đã soi hoặc hoàn tất thanh toán để tải tệp gốc 100%.`,
          probesUsed: usedCells.size,
          maxProbes: this.maxLoupeProbesPerFile,
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    usedCells.add(cellKey);
    this.loupeProbesByViewerFile.set(quotaKey, usedCells);

    // Diện tích mỗi ô <= 1.5% tổng diện tích ảnh gốc => 5 ô <= 7.5% (< 8.0%)
    const patchSide = Math.max(
      24,
      Math.min(
        180,
        Math.min(origW, origH),
        Math.floor(Math.sqrt(origW * origH * 0.015)),
      ),
    );

    const centerX = Math.round(((cellX + 0.5) / 6) * origW);
    const centerY = Math.round(((cellY + 0.5) / 6) * origH);
    const left = Math.max(0, Math.min(origW - patchSide, centerX - Math.floor(patchSide / 2)));
    const top = Math.max(0, Math.min(origH - patchSide, centerY - Math.floor(patchSide / 2)));

    const patchBuf = await sharp(vaultPath)
      .extract({ left, top, width: patchSide, height: patchSide })
      .webp({ quality: 95 })
      .toBuffer();

    const exposedRatioPercent =
      Math.round(
        ((usedCells.size * patchSide * patchSide) / (origW * origH)) * 1000,
      ) / 10;

    return {
      fileId: file.id,
      cellKey,
      patchWidth: patchSide,
      patchHeight: patchSide,
      originalWidth: origW,
      originalHeight: origH,
      probesUsed: usedCells.size,
      maxProbes: this.maxLoupeProbesPerFile,
      exposedAreaPercent: exposedRatioPercent,
      loupeDataUrl: `data:image/webp;base64,${patchBuf.toString('base64')}`,
    };
  }
}
