import { BadRequestException, HttpException, HttpStatus } from '@nestjs/common';
import * as path from 'path';

export type PlanTierId = 'FREE' | 'PRO' | 'STUDIO';

export interface PlanFilePolicy {
  tier: PlanTierId;
  displayName: string;
  tagline: string;
  maxParticipantsPerRoom: number;
  maxSingleFileBytes: number;
  maxSingleFileMb: number;
  maxRoomTotalBytes: number;
  maxRoomTotalMb: number;
  maxFilesPerRoom: number;
  vaultRetentionDays: number;
  allowedExtensions: Set<string>;
  allowedFormatsSummary: string;
}

const MB = 1024 * 1024;
export const SYSTEM_HARD_MAX_UPLOAD_BYTES = 250 * MB;

const DANGEROUS_EXTENSIONS = new Set([
  '.exe', '.bat', '.cmd', '.msi', '.scr', '.pif', '.com',
  '.vbs', '.vbe', '.js', '.jse', '.wsf', '.wsh', '.ps1',
  '.sh', '.bash', '.dll', '.sys', '.cpl', '.jar', '.hta',
]);

const STARTER_EXTS = [
  '.jpg', '.jpeg', '.png', '.webp', '.pdf', '.txt', '.zip',
];

const PRO_EXTS = [
  ...STARTER_EXTS,
  '.gif', '.svg',
  '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx', '.csv', '.md',
  '.mp4', '.mov', '.webm',
  '.mp3', '.wav', '.m4a',
];

const STUDIO_EXTS = [
  ...PRO_EXTS,
  '.rar', '.7z', '.tar', '.gz',
  '.psd', '.psb', '.ai', '.eps', '.fig', '.sketch', '.xd', '.indd',
  '.tiff', '.tif', '.bmp', '.heic', '.raw', '.cr2', '.nef', '.arw', '.dng',
  '.mkv', '.avi', '.prproj', '.aep', '.drp',
  '.blend', '.fbx', '.obj', '.stl', '.glb', '.gltf', '.dwg', '.dxf',
];

export const PLAN_FILE_POLICIES: Record<PlanTierId, PlanFilePolicy> = {
  FREE: {
    tier: 'FREE',
    displayName: 'Starter',
    tagline: 'Dành cho cá nhân trải nghiệm cơ bản',
    maxParticipantsPerRoom: 5,
    maxSingleFileBytes: 15 * MB,
    maxSingleFileMb: 15,
    maxRoomTotalBytes: 30 * MB,
    maxRoomTotalMb: 30,
    maxFilesPerRoom: 5,
    vaultRetentionDays: 7,
    allowedExtensions: new Set(STARTER_EXTS),
    allowedFormatsSummary: 'Ảnh (.JPG, .PNG, .WebP), Tài liệu (.PDF, .TXT) & Gói .ZIP nhỏ (≤ 15MB)',
  },
  PRO: {
    tier: 'PRO',
    displayName: 'Freelancer Pro',
    tagline: 'Dành cho Designer, Editor & Dev độc lập',
    maxParticipantsPerRoom: 20,
    maxSingleFileBytes: 80 * MB,
    maxSingleFileMb: 80,
    maxRoomTotalBytes: 400 * MB,
    maxRoomTotalMb: 400,
    maxFilesPerRoom: 25,
    vaultRetentionDays: 30,
    allowedExtensions: new Set(PRO_EXTS),
    allowedFormatsSummary:
      'Ảnh, Vector (.SVG), Bộ Office (.DOCX, .XLSX, .PPTX), Gói nén (.ZIP), Video/Audio (.MP4, .MOV, .MP3)',
  },
  STUDIO: {
    tier: 'STUDIO',
    displayName: 'Studio & Agency',
    tagline: 'Dành cho Team sáng tạo & Production House',
    maxParticipantsPerRoom: 50,
    maxSingleFileBytes: 250 * MB,
    maxSingleFileMb: 250,
    maxRoomTotalBytes: 1536 * MB,
    maxRoomTotalMb: 1536,
    maxFilesPerRoom: 100,
    vaultRetentionDays: 90,
    allowedExtensions: new Set(STUDIO_EXTS),
    allowedFormatsSummary:
      'Full Master Source (.PSD, .AI, .FIG, .INDD, .RAW, .TIFF), Video/3D (.MKV, .PRPROJ, .AEP, .BLEND, .FBX, .DWG) & Nén (.ZIP, .RAR, .7Z)',
  },
};

export function getPlanFilePolicy(tier?: string | null): PlanFilePolicy {
  if (tier === 'STUDIO') return PLAN_FILE_POLICIES.STUDIO;
  if (tier === 'PRO') return PLAN_FILE_POLICIES.PRO;
  return PLAN_FILE_POLICIES.FREE;
}

function findMinimumRequiredTierForExt(ext: string): PlanTierId | null {
  if (PLAN_FILE_POLICIES.FREE.allowedExtensions.has(ext)) return 'FREE';
  if (PLAN_FILE_POLICIES.PRO.allowedExtensions.has(ext)) return 'PRO';
  if (PLAN_FILE_POLICIES.STUDIO.allowedExtensions.has(ext)) return 'STUDIO';
  return null;
}

export function scanAndEnforcePlanUploadLimits(params: {
  tier: PlanTierId;
  fileName: string;
  actualBytes: number;
  existingRoomBytes: number;
  existingRoomFilesCount: number;
}): PlanFilePolicy {
  const policy = getPlanFilePolicy(params.tier);
  const ext = path.extname(String(params.fileName || '').trim()).toLowerCase();

  if (!params.actualBytes || params.actualBytes <= 0) {
    throw new BadRequestException('Tệp tải lên rỗng (0 byte). Vui lòng kiểm tra lại tệp sản phẩm.');
  }

  if (!ext || DANGEROUS_EXTENSIONS.has(ext)) {
    throw new BadRequestException(
      `Định dạng tệp "${ext || 'không xác định'}" bị chặn để bảo vệ an toàn hệ thống.`,
    );
  }

  if (params.actualBytes > SYSTEM_HARD_MAX_UPLOAD_BYTES) {
    throw new HttpException(
      `Dung lượng tệp vượt ngưỡng bảo vệ máy chủ tối đa (250 MB/tệp). Vui lòng chia nhỏ gói nén trước khi tải lên.`,
      HttpStatus.PAYLOAD_TOO_LARGE,
    );
  }

  if (!policy.allowedExtensions.has(ext)) {
    const minTier = findMinimumRequiredTierForExt(ext);
    if (minTier) {
      const reqPolicy = getPlanFilePolicy(minTier);
      throw new HttpException(
        {
          statusCode: HttpStatus.PAYMENT_REQUIRED,
          errorCode: 'FILE_FORMAT_REQUIRES_UPGRADE',
          requiredTier: minTier,
          message: `Gói ${policy.displayName} chưa hỗ trợ bàn giao định dạng "${ext.toUpperCase()}". Nâng cấp lên gói ${reqPolicy.displayName} để mở khóa định dạng này.`,
        },
        HttpStatus.PAYMENT_REQUIRED,
      );
    }
    throw new BadRequestException(
      `Định dạng "${ext}" chưa nằm trong danh mục tệp bàn giao được hỗ trợ.`,
    );
  }

  const sizeMbText = (params.actualBytes / MB).toFixed(1);
  if (params.actualBytes > policy.maxSingleFileBytes) {
    const suggested = params.actualBytes <= PLAN_FILE_POLICIES.PRO.maxSingleFileBytes ? 'PRO' : 'STUDIO';
    const nextPolicy = getPlanFilePolicy(suggested);
    throw new HttpException(
      {
        statusCode: HttpStatus.PAYMENT_REQUIRED,
        errorCode: 'FILE_SIZE_LIMIT_EXCEEDED',
        requiredTier: suggested,
        message: `Tệp nặng ${sizeMbText} MB vượt giới hạn gói ${policy.displayName} (tối đa ${policy.maxSingleFileMb} MB/tệp). Vui lòng nâng cấp gói ${nextPolicy.displayName} (tối đa ${nextPolicy.maxSingleFileMb} MB/tệp).`,
      },
      HttpStatus.PAYMENT_REQUIRED,
    );
  }

  if (params.existingRoomFilesCount >= policy.maxFilesPerRoom) {
    throw new HttpException(
      {
        statusCode: HttpStatus.PAYMENT_REQUIRED,
        errorCode: 'ROOM_STORAGE_QUOTA_EXCEEDED',
        message: `Phòng này đã đạt giới hạn ${policy.maxFilesPerRoom} tệp bàn giao của gói ${policy.displayName}. Nâng cấp gói cao hơn để tải thêm tệp.`,
      },
      HttpStatus.PAYMENT_REQUIRED,
    );
  }

  if (params.existingRoomBytes + params.actualBytes > policy.maxRoomTotalBytes) {
    const usedMb = ((params.existingRoomBytes + params.actualBytes) / MB).toFixed(1);
    throw new HttpException(
      {
        statusCode: HttpStatus.PAYMENT_REQUIRED,
        errorCode: 'ROOM_STORAGE_QUOTA_EXCEEDED',
        message: `Tổng dung lượng két phòng (${usedMb} MB) vượt hạn mức ${policy.maxRoomTotalMb} MB/phòng của gói ${policy.displayName}. Vui lòng nâng cấp gói cước để mở rộng két lưu trữ.`,
      },
      HttpStatus.PAYMENT_REQUIRED,
    );
  }

  return policy;
}

export function buildBillingPlansCatalog(params: {
  freeRoomsLimit: number;
  freeAiLimit: number;
  proPrice: number;
  studioPrice: number;
}) {
  return [
    {
      id: 'FREE',
      name: 'Starter',
      tagline: PLAN_FILE_POLICIES.FREE.tagline,
      priceVnd: 0,
      fileLimits: {
        maxSingleFileMb: PLAN_FILE_POLICIES.FREE.maxSingleFileMb,
        maxRoomTotalMb: PLAN_FILE_POLICIES.FREE.maxRoomTotalMb,
        maxFilesPerRoom: PLAN_FILE_POLICIES.FREE.maxFilesPerRoom,
        allowedFormatsSummary: PLAN_FILE_POLICIES.FREE.allowedFormatsSummary,
      },
      features: [
        `Tối đa ${params.freeRoomsLimit} Phòng giao dịch & tối đa 5 người/phòng`,
        `Tối đa ${params.freeAiLimit} lượt gọi AI cấu trúc & đối chiếu phạm vi`,
        'Dung lượng tệp: tối đa 15 MB/tệp (tổng két 30 MB/phòng, tối đa 5 tệp)',
        'Định dạng hỗ trợ: Ảnh (.JPG, .PNG, .WebP), .PDF, .TXT & .ZIP nhỏ (≤ 15MB)',
        'Bảo vệ mã PIN phòng, đóng băng SHA-256 & lưu két tự dọn sau 7 ngày',
      ],
    },
    {
      id: 'PRO',
      name: 'Freelancer Pro',
      tagline: PLAN_FILE_POLICIES.PRO.tagline,
      priceVnd: params.proPrice,
      durationDays: 30,
      fileLimits: {
        maxSingleFileMb: PLAN_FILE_POLICIES.PRO.maxSingleFileMb,
        maxRoomTotalMb: PLAN_FILE_POLICIES.PRO.maxRoomTotalMb,
        maxFilesPerRoom: PLAN_FILE_POLICIES.PRO.maxFilesPerRoom,
        allowedFormatsSummary: PLAN_FILE_POLICIES.PRO.allowedFormatsSummary,
      },
      features: [
        'Không giới hạn số Phòng giao dịch & mở rộng tối đa 20 người/phòng',
        'Không giới hạn lượt gọi AI @bot bóc tách Brief & báo giá phát sinh',
        'Dung lượng nâng cao: tối đa 80 MB/tệp (tổng két 400 MB/phòng, 25 tệp)',
        'Mở khóa gói nén .ZIP, bộ Office (.DOCX, .XLSX, .PPTX), .SVG & Video .MP4/.MOV',
        'Khắc tên thương hiệu cá nhân lên vân Guilloché & soi nét Kính lúp 1:1',
        'Tự động mở khóa file gốc 3 giây qua SePay VietQR & lưu két 30 ngày',
      ],
    },
    {
      id: 'STUDIO',
      name: 'Studio & Agency',
      tagline: PLAN_FILE_POLICIES.STUDIO.tagline,
      priceVnd: params.studioPrice,
      durationDays: 30,
      fileLimits: {
        maxSingleFileMb: PLAN_FILE_POLICIES.STUDIO.maxSingleFileMb,
        maxRoomTotalMb: PLAN_FILE_POLICIES.STUDIO.maxRoomTotalMb,
        maxFilesPerRoom: PLAN_FILE_POLICIES.STUDIO.maxFilesPerRoom,
        allowedFormatsSummary: PLAN_FILE_POLICIES.STUDIO.allowedFormatsSummary,
      },
      features: [
        'Toàn bộ quyền lợi không giới hạn của Pro + Tối đa 50 thành viên/phòng',
        'Két sản xuất cỡ lớn: tối đa 250 MB/tệp & tổng dung lượng 1.5 GB/phòng (100 tệp)',
        'Hỗ trợ Full Master Source: .PSD, .AI, .FIG, .INDD, .RAW, .TIFF, .RAR, .7Z',
        'Hỗ trợ tệp Dựng phim & 3D/CAD chuyên sâu: .PRPROJ, .AEP, .MKV, .BLEND, .FBX, .DWG',
        'Quét kiểm định tự động cấu trúc gói .ZIP chống bàn giao tệp rỗng 0 KB',
        'Lưu trữ Két dài hạn 90 ngày, thương hiệu Studio riêng & báo cáo đối soát ưu tiên',
      ],
    },
  ];
}
