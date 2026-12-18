export type HeroStageKey =
  | 'pipeline'
  | 'brief'
  | 'contract'
  | 'proofing'
  | 'payment';

export interface BriefDemoPreset {
  id: string;
  badge: string;
  rawChat: string;
  slangHint: string;
  parsedTitle: string;
  clientName: string;
  baseAmount: string;
  depositAmount: string;
  deadline: string;
  revisions: string;
  deliverables: string[];
}

export const BRIEF_DEMO_PRESETS: BriefDemoPreset[] = [
  {
    id: 'tvc',
    badge: 'Video Editor · TikTok',
    rawChat:
      'Chị Hương mỹ phẩm thuê dựng 3 clip TikTok 9:16 giá 2tr4, cọc trước 30%, giao trong 3 ngày, hỗ trợ sửa free 2 lần nhé em',
    slangHint:
      'AI phân tích chính xác ngữ cảnh giao dịch tiếng Việt (“2tr4”, “cọc trước 30%”, “sửa miễn phí 2 lượt”)',
    parsedTitle: 'Sản xuất 03 Video TikTok 9:16 Thương Hiệu Mỹ Phẩm',
    clientName: 'Chị Hương Cosmetics',
    baseAmount: '2.400.000 ₫',
    depositAmount: '720.000 ₫ (30%)',
    deadline: '03 ngày làm việc',
    revisions: '02 lượt sửa miễn phí',
    deliverables: [
      '03 Video dọc 9:16 Full HD 1080×1920 đã chỉnh màu & phụ đề',
      'Không bao gồm bàn giao project gốc Premiere/CapCut thô',
    ],
  },
  {
    id: 'web',
    badge: 'Web / UIUX Designer',
    rawChat:
      'Anh Minh Vũ đặt làm landing page bán khoá học + UI kit Figma trọn gói 8tr5, cọc 2tr5, hạn 7 ngày chỉnh sửa tối đa 3 lượt',
    slangHint:
      'AI phân tích chính xác ngữ cảnh giao dịch tiếng Việt (“8tr5”, “cọc 2tr5”, “tối đa 3 lượt”)',
    parsedTitle: 'Thiết kế Landing Page Khóa Học & Hệ Thống UI Kit Figma',
    clientName: 'Anh Minh Vũ Edu',
    baseAmount: '8.500.000 ₫',
    depositAmount: '2.500.000 ₫',
    deadline: '07 ngày làm việc',
    revisions: '03 lượt sửa miễn phí',
    deliverables: [
      '01 Bản thiết kế Desktop & Mobile chuẩn Responsive trên Figma',
      '01 Bộ UI Kit Component & bàn giao mã nguồn chuẩn SEO',
    ],
  },
  {
    id: 'brand',
    badge: 'Graphic & Branding',
    rawChat:
      'Shop Kafa Coffee làm bộ logo + menu + thẻ tích điểm 4tr5, giao 5 ngày, sửa miễn phí 2 lần, vượt lượt +150k',
    slangHint:
      'AI phân tích chính xác ngữ cảnh giao dịch tiếng Việt (“4tr5”, “giao 5 ngày”, “vượt lượt +150k”)',
    parsedTitle: 'Thiết kế Bộ Nhận Diện Kafa Coffee (Logo, Menu, Thẻ)',
    clientName: 'Kafa Coffee Roastery',
    baseAmount: '4.500.000 ₫',
    depositAmount: '1.350.000 ₫',
    deadline: '05 ngày làm việc',
    revisions: '02 lượt (+150.000 ₫/lần vượt)',
    deliverables: [
      '01 Logo chính thức xuất chuẩn Vector AI/EPS/PNG nền trong',
      '01 Thiết kế Menu quầy & Thẻ tích điểm chuẩn hệ màu in CMYK',
    ],
  },
];

export interface HeroStageTabConfig {
  id: HeroStageKey;
  label: string;
  eyebrow: string;
  stepDurationMs: number;
  subStepsCount: number;
}

export const HERO_STAGE_TABS: HeroStageTabConfig[] = [
  {
    id: 'pipeline',
    label: 'Quản lý dự án',
    eyebrow: 'PROJECT PIPELINE',
    stepDurationMs: 2200,
    subStepsCount: 1,
  },
  {
    id: 'brief',
    label: 'AI Bóc tách Brief',
    eyebrow: 'SMART BRIEF CAPTURE',
    stepDurationMs: 1800,
    subStepsCount: BRIEF_DEMO_PRESETS.length,
  },
  {
    id: 'contract',
    label: 'Hợp đồng & @bot',
    eyebrow: 'SCOPE PROTECTION',
    stepDurationMs: 2400,
    subStepsCount: 1,
  },
  {
    id: 'proofing',
    label: 'Soi nét 1:1 & ZIP',
    eyebrow: 'ONLINE PROOFING',
    stepDurationMs: 1800,
    subStepsCount: 1,
  },
  {
    id: 'payment',
    label: 'Thanh toán VietQR',
    eyebrow: 'INSTANT UNLOCK',
    stepDurationMs: 1600,
    subStepsCount: 2,
  },
];

export type SplitShowcaseKey = 'payments' | 'contracts' | 'bot' | 'proofing';
