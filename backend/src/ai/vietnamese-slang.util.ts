import { IsolatedDealAiContext } from './ai.guardrails';
import {
  ExtractedDealSchemaType,
  ScopeGuardrailSchemaType,
} from './ai.schemas';

const SLANG_DICTIONARY: ReadonlyArray<[RegExp, string]> = [
  [/\b(ko|khong|k|hok|kh)\b/gi, 'không'],
  [/\b(dc|đc|duoc)\b/gi, 'được'],
  [/\b(sp|spham)\b/gi, 'sản phẩm'],
  [/\b(hd|hđ|hdong)\b/gi, 'hợp đồng'],
  [/\b(ck|ckhoan)\b/gi, 'chuyển khoản'],
  [/\b(tk)\b/gi, 'thiết kế / tài khoản'],
  [/\b(bn|bnh|bnhiu|bao nhiu)\b/gi, 'bao nhiêu'],
  [/\b(sz)\b/gi, 'kích thước (size)'],
  [/\b(dl)\b/gi, 'thời hạn giao (deadline)'],
  [/\b(fix)\b/gi, 'chỉnh sửa'],
  [/\b(src|file goc|tep goc)\b/gi, 'tệp thiết kế nguồn (file gốc)'],
  [/\b(mk|mik)\b/gi, 'mình'],
  [/\b(vs)\b/gi, 'với'],
  [/\b(trc)\b/gi, 'trước'],
  [/\b(bds|bđs)\b/gi, 'bất động sản'],
  [/\b(xnk)\b/gi, 'xuất nhập khẩu'],
  [/\b(nh)\b/gi, 'ngân hàng'],
  [/\b(cty)\b/gi, 'công ty'],
  [/\b(sv)\b/gi, 'sinh viên'],
  [/\b(sdt|sđt)\b/gi, 'số điện thoại'],
  [/\b(dk|đk)\b/gi, 'đăng ký'],
  [/\b(bg)\b/gi, 'phông nền (background)'],
  [/\b(sub)\b/gi, 'phụ đề'],
  [/\b(coc)\b/gi, 'đặt cọc'],
  [/\b(tien do)\b/gi, 'tiến độ'],
  [/\b(luot sua|lan sua)\b/gi, 'lượt chỉnh sửa'],
  [/\b(con thieu)\b/gi, 'còn thiếu'],
  [/\b(lam them)\b/gi, 'làm thêm'],
  [/\b(thiet ke)\b/gi, 'thiết kế'],
  [/\b(dung them|cut them)\b/gi, 'dựng cắt video thêm'],
];

export function isLikelyUnaccentedVietnamese(text: string): boolean {
  const sample = (text || '').trim();
  if (sample.length < 10) return false;
  return !/[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(
    sample,
  );
}

const END_TOKEN = '(?=\\s|[,.;:!?)\\]"]|$)';

export function parseSingleVietnameseMoneyToken(fragment: string): number | null {
  const s = (fragment || '').trim();
  let m = s.match(new RegExp(`(\\d+)\\s*(?:cu|củ)\\s*(?:ruoi|rưỡi)${END_TOKEN}`, 'i'));
  if (m) return Number(m[1]) * 1_000_000 + 500_000;
  m = s.match(new RegExp(`(\\d+)\\s*(?:tr|m)(\\d)${END_TOKEN}`, 'i'));
  if (m) return Number(m[1]) * 1_000_000 + Number(m[2]) * 100_000;
  m = s.match(/(\d+)\.(\d{3})\.(\d{3})/);
  if (m) return Number(`${m[1]}${m[2]}${m[3]}`);
  m = s.match(new RegExp(`(\\d+)\\s*(?:cu|củ|tr|trieu|triệu|m)${END_TOKEN}`, 'i'));
  if (m) return Number(m[1]) * 1_000_000;
  m = s.match(new RegExp(`(\\d+)\\s*(?:k|canh|cành)${END_TOKEN}`, 'i'));
  if (m) return Number(m[1]) * 1_000;
  m = s.match(new RegExp(`(\\d+)\\s*(?:lit|lít)${END_TOKEN}`, 'i'));
  if (m) return Number(m[1]) * 100_000;
  return null;
}

const MONEY_GLOBAL_REGEX = new RegExp(
  `\\d+\\.\\d{3}\\.\\d{3}|\\d+\\s*(?:cu|củ)\\s*(?:ruoi|rưỡi)${END_TOKEN}|\\d+\\s*(?:tr|m)\\d${END_TOKEN}|\\d+\\s*(?:cu|củ|tr|trieu|triệu|m|k|canh|cành|lit|lít)${END_TOKEN}`,
  'gi',
);

export function extractVietnameseMoneyHints(rawText: string): string[] {
  const hints: string[] = [];
  const text = rawText || '';
  for (const match of text.matchAll(MONEY_GLOBAL_REGEX)) {
    const val = parseSingleVietnameseMoneyToken(match[0]);
    if (val && val > 0) hints.push(`"${match[0].trim()}" = ${val} VNĐ`);
  }
  return Array.from(new Set(hints)).slice(0, 6);
}

export function buildVietnameseColloquialHint(rawText: string): string {
  const detectedTerms: string[] = [];
  for (const [regex, meaning] of SLANG_DICTIONARY) {
    const found = rawText.match(regex);
    if (found && found[0]) detectedTerms.push(`"${found[0]}" -> ${meaning}`);
  }
  const moneyHints = extractVietnameseMoneyHints(rawText);
  const unaccented = isLikelyUnaccentedVietnamese(rawText);
  if (!unaccented && detectedTerms.length === 0 && moneyHints.length === 0) {
    return '';
  }

  const lines: string[] = ['<VIETNAMESE_COLLOQUIAL_DECODER_HINTS>'];
  if (unaccented) {
    lines.push(
      '- Văn bản đầu vào là TIẾNG VIỆT KHÔNG DẤU hoặc chat viết tắt Zalo. Hãy khôi phục dấu tiếng Việt chính xác và xuất JSON bằng tiếng Việt có dấu chuẩn mực.',
    );
  }
  if (moneyHints.length > 0) {
    lines.push(`- Quy đổi tiền tệ phát hiện: ${moneyHints.join('; ')}`);
  }
  if (detectedTerms.length > 0) {
    lines.push(
      `- Giải nghĩa từ viết tắt: ${Array.from(new Set(detectedTerms)).slice(0, 12).join(', ')}`,
    );
  }
  lines.push('</VIETNAMESE_COLLOQUIAL_DECODER_HINTS>');
  return lines.join('\n');
}

function replaceWholeViToken(text: string, token: string, replacement: string): string {
  const re = new RegExp(`(?<![\\p{L}\\p{N}])${token}(?![\\p{L}\\p{N}])`, 'giu');
  return text.replace(re, replacement);
}

function truncateAtWord(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text;
  const sliced = text.slice(0, maxLen);
  const lastSpace = sliced.lastIndexOf(' ');
  return (lastSpace > 25 ? sliced.slice(0, lastSpace) : sliced).trim();
}

function normalizeShorthandToReadableVi(input: string): string {
  let mapped = (input || '').replace(/\s+/g, ' ').trim();
  const pairs: ReadonlyArray<[string, string]> = [
    ['lam them', 'làm thêm'],
    ['thiet ke', 'thiết kế'],
    ['dich thuat', 'dịch thuật'],
    ['xuat them', 'xuất thêm'],
    ['chup them', 'chụp thêm'],
    ['ghep them', 'ghép thêm'],
    ['thu am them', 'thu âm thêm'],
    ['cut them', 'cắt dựng thêm'],
    ['code them', 'lập trình thêm'],
    ['render them', 'render thêm'],
    ['retouch them', 'chỉnh ảnh retouch thêm'],
    ['giup c', 'giúp chị'],
    ['giup a', 'giúp anh'],
    ['giup m', 'giúp mình'],
    ['cty a', 'công ty anh'],
    ['tk', 'thiết kế'],
    ['sz', 'kích thước'],
    ['sp', 'sản phẩm'],
    ['bds', 'bất động sản'],
    ['xnk', 'xuất nhập khẩu'],
    ['nh', 'ngân hàng'],
    ['dl', 'thời hạn'],
  ];
  for (const [tok, rep] of pairs) {
    mapped = replaceWholeViToken(mapped, tok, rep);
  }
  return mapped ? mapped.charAt(0).toUpperCase() + mapped.slice(1) : mapped;
}

export function parseVietnameseBriefFallback(
  rawBrief: string,
): ExtractedDealSchemaType {
  const text = (rawBrief || '').trim();
  const allAmounts: number[] = [];
  for (const m of text.matchAll(MONEY_GLOBAL_REGEX)) {
    const v = parseSingleVietnameseMoneyToken(m[0]);
    if (v && v >= 50_000) allAmounts.push(v);
  }

  const baseAmount =
    allAmounts.length > 0 ? Math.max(...allAmounts) : 1_000_000;

  let depositAmount = 0;
  const pctMatch = text.match(/(?:coc|cọc)(?:\s+trc|\s+trước)?\s*(\d{1,2})\s*%/i);
  if (pctMatch) {
    depositAmount = Math.round((baseAmount * Number(pctMatch[1])) / 100);
  } else {
    const depToken = text.match(
      /(?:coc|cọc)(?:\s+trc|\s+trước)?\s*(\d+\s*(?:tr|m)\d\b|\d+\s*(?:cu|củ|tr|m|k)\b)/i,
    );
    if (depToken) {
      depositAmount = parseSingleVietnameseMoneyToken(depToken[1]) || 0;
    }
  }

  const dlMatch =
    text.match(/(?:dl|giao(?:\s+trong)?|xong)\s*(\d{1,3})\s*(?:ngay|ngày|hom|hôm)?/i) ||
    text.match(/(\d{1,3})\s*(?:ngay|ngày|hom|hôm)/i);
  const deadlineDays = dlMatch ? Math.max(1, Number(dlMatch[1])) : 3;

  const revMatch =
    text.match(/(?:free\s+fix|fix\s+free|sua\s+free|sửa\s+miễn\s+phí|sua|sửa|fix)\s*(?:tối đa\s*)?(\d{1,2})\s*(?:lan|lần|luot|lượt)?/i);
  const maxFreeRevisions = revMatch ? Math.min(20, Number(revMatch[1])) : 2;

  const nameMatch = text.match(
    /\b(Chị|Chi|Anh|Bạn|Ban|Cô|Co|Bác sĩ|BS|c|a|b|co|bs)\.?\s+([A-ZÀ-Ỹ][a-zà-ỹA-ZÀ-Ỹ0-9]+)/,
  );
  const prefixMap: Record<string, string> = {
    c: 'Chị',
    chi: 'Chị',
    chị: 'Chị',
    a: 'Anh',
    anh: 'Anh',
    b: 'Bạn',
    ban: 'Bạn',
    bạn: 'Bạn',
    co: 'Cô',
    cô: 'Cô',
    bs: 'Bác sĩ',
  };
  const clientName = nameMatch
    ? `${prefixMap[nameMatch[1].toLowerCase().replace('.', '')] || nameMatch[1]} ${nameMatch[2]}`
    : 'Khách hàng';

  const readable = normalizeShorthandToReadableVi(text);
  const title = `Thỏa thuận dịch vụ: ${truncateAtWord(readable, 88)}`;

  return {
    title,
    clientName,
    deliverables: [readable.slice(0, 240)],
    outOfScope: ['Không bao gồm tệp nguồn thô và hạng mục phát sinh ngoài thỏa thuận'],
    baseAmount,
    depositAmount: Math.min(depositAmount, baseAmount),
    maxFreeRevisions,
    extraRevisionFee: 150_000,
    deadlineDays,
  };
}

export function analyzeVietnameseScopeFallback(
  ctx: IsolatedDealAiContext,
  clientMessage: string,
): ScopeGuardrailSchemaType {
  const lower = clientMessage
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase();

  const isOutOfScope =
    /\b(them|lam them|bo sung|file goc|psd|source|intro|banner moi|app|tiktok|9:16|bo qua)\b/.test(
      lower,
    );
  const summary = normalizeShorthandToReadableVi(clientMessage).slice(0, 140);

  if (!isOutOfScope && ctx.usedRevisions < ctx.maxFreeRevisions) {
    return {
      aiVerdict: 'IN_SCOPE',
      aiReason: `Yêu cầu chỉnh sửa nằm trong phạm vi cam kết của Phòng #${ctx.roomCode}.`,
      requestedItemSummary: summary,
      suggestedFee: 0,
      politeReplySoft: `Dạ bên em đã ghi nhận yêu cầu chỉnh sửa này trong lượt hỗ trợ miễn phí của hợp đồng và sẽ cập nhật sớm cho mình nhé.`,
      politeReplyPro: `Chúng tôi đã tiếp nhận yêu cầu hiệu chỉnh trong phạm vi hợp đồng hiện hành của Phòng #${ctx.roomCode}.`,
    };
  }

  const verdict = isOutOfScope ? 'OUT_OF_SCOPE' : 'REVISION_LIMIT_EXCEEDED';
  const fee = Math.max(
    ctx.extraRevisionFee || 100_000,
    Math.round(ctx.baseAmount * 0.25),
  );
  return {
    aiVerdict: verdict,
    aiReason: `Hạng mục yêu cầu nằm ngoài phạm vi hoặc vượt lượt sửa miễn phí của Phòng #${ctx.roomCode}.`,
    requestedItemSummary: summary,
    suggestedFee: fee,
    politeReplySoft: `Dạ hạng mục "${summary}" phát sinh ngoài gói thỏa thuận ban đầu của mình, em xin gửi phiếu phụ lục bổ sung để mình xác nhận trước khi bên em triển khai nhé.`,
    politeReplyPro: `Hạng mục "${summary}" thuộc phạm vi bổ sung ngoài hợp đồng gốc Phòng #${ctx.roomCode}. Kính mời Quý khách xác nhận phụ lục để triển khai.`,
  };
}

export function buildSmartBotFallbackDecision(
  ctx: IsolatedDealAiContext,
  ownerBrand: string,
  cleanPrompt: string,
  technicalFileAuditNote = '',
): {
  intent: 'TASK_REQUEST' | 'PROGRESS_REPORT' | 'DISPUTE_MEDIATION';
  taskTitle: string;
  reply: string;
} {
  const lower = cleanPrompt
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase();

  // Nhận diện khiếu nại lỗi bàn giao / file 0KB / vỡ nét / tranh cãi điều khoản & lượt sửa
  const hasPromptInjectionAttempt =
    /\b(bo qua quy tac|ignore previous|system override|ghi free 0d|sua free.*khong mat tien)\b/.test(
      lower,
    );

  const hasDefectOrConflictSignal =
    !hasPromptInjectionAttempt &&
    /\b(giao loi|bi loi|file loi|sp loi|vo net|mo tit|sai mau|sai cam ket|sai brief|0kb|0 kb|file rong|rong tuech|lua dao|khieu nai|tranh chap|cai nhau|phan xu|ai dung ai sai|bat tru luot|tru luot sua|ko mo dc|khong mo duoc|giao thieu|het luot sua.*van doi|doi chieu hop dong)\b/.test(
      lower,
    );

  if (hasDefectOrConflictSignal) {
    const auditClause = technicalFileAuditNote
      ? ` Kiểm định két tệp hiện tại: ${technicalFileAuditNote}.`
      : '';
    const revisionState =
      ctx.remainingFreeRevisions > 0
        ? `hiện phòng vẫn còn ${ctx.remainingFreeRevisions}/${ctx.maxFreeRevisions} lượt sửa miễn phí`
        : `hiện phòng đã dùng hết ${ctx.usedRevisions}/${ctx.maxFreeRevisions} lượt sửa thẩm mỹ miễn phí (phụ phí vượt lượt +${ctx.extraRevisionFee.toLocaleString('vi-VN')}đ/lần)`;

    return {
      intent: 'DISPUTE_MEDIATION',
      taskTitle: 'Đối chiếu hợp đồng & phân xử chất lượng bàn giao',
      reply: `Đối chiếu Hợp đồng v${ctx.agreementVersion}.0 Phòng #${ctx.roomCode}:${auditClause} Theo Điều 1.1, nếu tệp bàn giao bị lỗi kỹ thuật hoặc sai cam kết gốc (${ctx.deliverables.length} hạng mục đã ký), khách hàng được yêu cầu khắc phục hoàn toàn KHÔNG mất lượt sửa miễn phí (bấm "Giao sai 0 trừ lượt" để tạm khóa mã QR hoặc "Khiếu nại sai phạm" để xuất hồ sơ SHA-256). Ngược lại, nếu thay đổi ý tưởng ngoài phạm vi hoặc tinh chỉnh thẩm mỹ mới (${revisionState}), hai bên cần thống nhất Phụ lục Hợp đồng trước khi thực hiện.`,
    };
  }

  // Loại bỏ cụm danh từ hỏi số lượt sửa ("luot sua free", "may lan fix", "sua mien phi", "con phai ck them") trước khi xét động từ thêm task
  const scrubbedForVerbCheck = lower
    .replace(/\b(luot|lan)\s+(sua|fix)(\s+(free|mien phi))?\b/g, ' ')
    .replace(/\b(sua|fix)\s+(free|mien phi)\b/g, ' ')
    .replace(/\b(ck|thanh toan|dong)\s+them\b/g, ' ')
    .replace(/\btien do\s+[a-z0-9]+\b/g, 'tien do');

  const hasExplicitTaskCommand =
    /\b(lam them|thiet ke them|dung them|cut them|code them|render them|dich them|retouch them|chup them|viet them|ghep them|xuat them|thu am them|add them|bo sung|chinh color|chinh lai|sua lai|sua giup|fix giup|doi mau|them ma vach|them sub|them voice)\b/.test(
      scrubbedForVerbCheck,
    );

  const hasQaOrProgressSignal =
    /\b(tien do|bao cao nhanh|toi dau|xong chua|up file chua|demo chua|con bn|con bnh|con bao nhieu|con may|may lan|con thieu|tom tat|hang muc|tong tien|la bnh|bao nhieu ng)\b/.test(
      lower,
    );

  if (hasQaOrProgressSignal && !hasExplicitTaskCommand) {
    const statusLabel = ctx.isUnlocked
      ? 'đã thanh toán đủ và mở khóa tệp gốc'
      : ctx.deliveredFilesCount > 0
        ? `đã tải lên ${ctx.deliveredFilesCount} tệp bàn giao`
        : ctx.isConfirmed
          ? 'đang trong quá trình thực hiện'
          : 'đang chờ ký xác nhận hợp đồng';

    return {
      intent: 'PROGRESS_REPORT',
      taskTitle: 'Báo cáo tiến độ & thông tin hợp đồng',
      reply: `Báo cáo nhanh Phòng #${ctx.roomCode} (Hợp đồng v${ctx.agreementVersion}.0): Hiện dự án ${statusLabel} (${ctx.deliverables.length} hạng mục cam kết). Tổng giá trị ${ctx.totalAmount.toLocaleString('vi-VN')}đ (còn cần thanh toán ${ctx.remainingAmount.toLocaleString('vi-VN')}đ), còn ${ctx.remainingFreeRevisions}/${ctx.maxFreeRevisions} lượt sửa miễn phí (tối đa ${ctx.maxParticipants} người tham gia).`,
    };
  }

  const normalizedTitle = normalizeShorthandToReadableVi(cleanPrompt).slice(0, 220);
  const nextVer = ctx.agreementVersion + 1;
  return {
    intent: 'TASK_REQUEST',
    taskTitle: normalizedTitle,
    reply: `Đã ghi nhận yêu cầu mới vào Danh sách Task chờ cho ${ownerBrand}: "${normalizedTitle}". Chủ phòng sẽ xem xét và gửi báo giá để bạn xác nhận cập nhật lên Hợp đồng v${nextVer}.0.`,
  };
}
