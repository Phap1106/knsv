import { Deal } from '../entities/deal.entity';
import { RoomMessage } from '../entities/room-message.entity';
import { ScopeRequest } from '../entities/scope-request.entity';
import { RealtimeGateway } from '../realtime/realtime.gateway';

export type DiscordBotTriggerMode = 'MENTION' | 'REPLY' | 'AUTO';

export interface DiscordBotTriggerDecision {
  shouldInvokeBrain: boolean;
  triggerMode: DiscordBotTriggerMode | null;
  autoReason:
    | 'EXPLICIT_TAG'
    | 'DIRECT_REPLY_TO_BOT'
    | 'PROJECT_DATA_QUERY'
    | 'CONTRACT_PAYMENT_FAQ'
    | 'OUT_OF_SCOPE_SIGNAL'
    | 'DISPUTE_DEFECT_SIGNAL'
    | 'COUNTERPART_OFFLINE_QUESTION'
    | null;
  cleanPrompt: string;
}

const roomAutoReplyCooldownMap = new Map<string, number>();
const AUTO_COOLDOWN_MS = 8_000;

const CASUAL_HUMAN_ONLY_RE =
  /^(ok|oke|okay|okie|da|dạ|vang|vâng|thanks|thank you|tks|cam on|cám ơn|cảm ơn|alo|hi|hello|chao|chào|uh|ừ|ờ|oki|tot qua|tốt quá|dep qua|đẹp quá|xinh qua|nhan duoc roi|nhận được rồi|de em xem|để em xem|de chi xem|để chị xem|de anh xem|để anh xem)[!.,~\s]*(em|anh|chi|chị|ban|bạn|shop|studio|nha|nhe|nhé|ạ|a)*[!.,~\s]*$/i;

const PAYMENT_OR_CONTRACT_FAQ_RE =
  /\b(bao nhieu tien|bnh tien|con thieu|còn thiếu|con lai bao nhieu|còn lại bao nhiêu|thanh toan|thanh toán|chuyen khoan|chuyển khoản|vietqr|ma qr|mã qr|stk|so tai khoan|số tài khoản|noi dung ck|nội dung ck|ma chuyen khoan|mã chuyển khoản|lich su thanh toan|lịch sử thanh toán|tai file goc|tải file gốc|tai tep goc|tải tệp gốc|mo khoa file|mở khóa file|mo khoa tep|mở khóa tệp|sao chua tai duoc|sao chưa tải được|luot sua|lượt sửa|sua mien phi|sửa miễn phí|fix free|hop dong|hợp đồng|tien do|tiến độ|khi nao xong|khi nào xong|bao gio giao|bao giờ giao|han ban giao|hạn bàn giao|han giao|hạn giao)\b/i;

const PROJECT_DATA_LOOKUP_RE =
  /\b(ten file|tên file|ten tep|tên tệp|file nao|file nào|tep nao|tệp nào|up file gi|đã up file|da tai len|đã tải lên|dung luong|dung lượng|do phan giai|độ phân giải|kich thuoc file|kích thước file|sha256|sha-256|ma bam|mã băm|trong file zip|phu luc|phụ lục|danh sach task|danh sách task|task nao|task nào|hang muc|hạng mục|ngoai pham vi|ngoài phạm vi|brief goc|brief gốc|yeu cau ban dau|yêu cầu ban đầu|thanh vien|thành viên|ai tham gia|nguoi tham gia|studio nao|studio nào|chu phong|chủ phòng|ngan hang gi|ngân hàng gì|danh gia|đánh giá|tom tat du an|tóm tắt dự án|thong tin du an|thông tin dự án|du lieu du an|dữ liệu dự án|data du an|data dự án)\b/i;

const EXTRA_SCOPE_REQUEST_RE =
  /\b(lam them|làm thêm|thiet ke them|thiết kế thêm|dung them|dựng thêm|quay them|quay thêm|viet them|viết thêm|bo sung them|bổ sung thêm|xuat them|xuất thêm|cat them|cắt thêm|resize them|xin file goc psd|xin file project|xin source code|ban giao them file tho|gửi kèm file project|gui kem file psd|phat sinh them|phát sinh thêm)\b/i;

const DISPUTE_OR_DEFECT_RE =
  /\b(0kb|file rong|file rỗng|file loi|file lỗi|khong mo duoc|không mở được|khong giai nen duoc|không giải nén được|vo net|vỡ nét|sai cam ket|sai cam kết|giao sai|khieu nai|khiếu nại|lua dao|lừa đảo|tru luot sua|trừ lượt sửa|het luot sua|hết lượt sửa|bat tinh phi|bắt tính phí)\b/i;

const QUESTION_INTERROGATIVE_RE =
  /(\?|\b(sao nhi|sao nhỉ|nhu the nao|như thế nào|bao gio|bao giờ|khi nao|khi nào|o dau|ở đâu|may ngay|mấy ngày|may luot|mấy lượt|co duoc khong|có được không|duoc ko|được không|xong chua|xong chưa|up file chua|tới đâu rồi|toi dau roi)\b)/i;

export function parseExplicitBotTag(rawContent: string): {
  isMentioned: boolean;
  cleanPrompt: string;
} {
  const text = (rawContent || '').trim();
  const match = text.match(/(?:^|\s)@(bot|ai|pactvault)\b/i);
  if (!match) {
    return { isMentioned: false, cleanPrompt: text };
  }
  const cleanPrompt = text
    .replace(/(?:^|\s)@(bot|ai|pactvault)\b[:,.!\-]?\s*/gi, ' ')
    .trim();
  return { isMentioned: true, cleanPrompt };
}

/**
 * Bộ phân tích kích hoạt kép kiểu Discord Bot (Clyde AI):
 * 1) Gọi trực tiếp @bot hoặc bấm Trả lời (Reply) vào tin nhắn của Bot -> LUÔN phản hồi 100%.
 * 2) Chế độ Tự động thông minh (AUTO): Chỉ tự động lên tiếng khi phát hiện câu hỏi về thanh toán/mở khóa file/hợp đồng,
 *    yêu cầu phát sinh ngoài phạm vi, khiếu nại lỗi tệp 0KB/vỡ nét, hoặc khách hỏi khi đối tác đang offline.
 *    Tuyệt đối im lặng khi hai người đang trò chuyện xã giao bình thường.
 */
export function evaluateDiscordBotTrigger(params: {
  dealId: string;
  senderRole: 'OWNER' | 'CLIENT';
  rawContent: string;
  repliedToMessage?: RoomMessage | null;
  autoBotEnabled?: boolean;
  counterpartOnline?: boolean;
}): DiscordBotTriggerDecision {
  const text = (params.rawContent || '').trim();
  if (!text || text === '[Đính kèm hình ảnh]') {
    return {
      shouldInvokeBrain: false,
      triggerMode: null,
      autoReason: null,
      cleanPrompt: '',
    };
  }

  // 1. Gọi trực tiếp qua thẻ @bot / @ai / @pactvault
  const explicit = parseExplicitBotTag(text);
  if (explicit.isMentioned) {
    return {
      shouldInvokeBrain: true,
      triggerMode: 'MENTION',
      autoReason: 'EXPLICIT_TAG',
      cleanPrompt: explicit.cleanPrompt,
    };
  }

  // 2. Bấm Trả lời (Reply) trực tiếp vào một tin nhắn của PactVault Bot (giống Discord Clyde)
  if (params.repliedToMessage && params.repliedToMessage.senderRole === 'BOT') {
    return {
      shouldInvokeBrain: true,
      triggerMode: 'REPLY',
      autoReason: 'DIRECT_REPLY_TO_BOT',
      cleanPrompt: text,
    };
  }

  // 3. Chế độ Tự động (AUTO) khi người dùng không gõ @bot
  if (params.autoBotEnabled === false) {
    return {
      shouldInvokeBrain: false,
      triggerMode: null,
      autoReason: null,
      cleanPrompt: text,
    };
  }

  // Bỏ qua các câu xã giao ngắn gọn giữa 2 người
  if (text.length < 6 || CASUAL_HUMAN_ONLY_RE.test(text)) {
    return {
      shouldInvokeBrain: false,
      triggerMode: null,
      autoReason: null,
      cleanPrompt: text,
    };
  }

  const now = Date.now();
  const lastAutoTs = roomAutoReplyCooldownMap.get(params.dealId) || 0;
  if (now - lastAutoTs < AUTO_COOLDOWN_MS) {
    return {
      shouldInvokeBrain: false,
      triggerMode: null,
      autoReason: null,
      cleanPrompt: text,
    };
  }

  let autoReason: DiscordBotTriggerDecision['autoReason'] = null;

  const hasInquiryTone =
    QUESTION_INTERROGATIVE_RE.test(text) ||
    /\b(cho chi hoi|cho anh hoi|cho minh hoi|cho chị hỏi|cho anh hỏi|cho mình hỏi|chi muon hoi|chị muốn hỏi|sao chua|sao chưa|con thieu|còn thiếu|bao nhieu|bao nhiêu|chua tai duoc|chưa tải được|lam sao|làm sao|cach tai|cách tải|may luot|mấy lượt|liet ke|liệt kê|kiem tra|kiểm tra|cho xem|xem giup|xem giúp|tom tat|tóm tắt|la gi|là gì|gồm những gì|gom nhung gi)\b/i.test(
      text,
    );

  if (DISPUTE_OR_DEFECT_RE.test(text)) {
    autoReason = 'DISPUTE_DEFECT_SIGNAL';
  } else if (
    params.senderRole === 'CLIENT' &&
    EXTRA_SCOPE_REQUEST_RE.test(text)
  ) {
    autoReason = 'OUT_OF_SCOPE_SIGNAL';
  } else if (PROJECT_DATA_LOOKUP_RE.test(text) && hasInquiryTone) {
    autoReason = 'PROJECT_DATA_QUERY';
  } else if (
    params.senderRole === 'CLIENT' &&
    PAYMENT_OR_CONTRACT_FAQ_RE.test(text) &&
    hasInquiryTone
  ) {
    autoReason = 'CONTRACT_PAYMENT_FAQ';
  } else if (
    params.senderRole === 'CLIENT' &&
    !params.counterpartOnline &&
    text.length >= 12 &&
    QUESTION_INTERROGATIVE_RE.test(text)
  ) {
    autoReason = 'COUNTERPART_OFFLINE_QUESTION';
  }

  if (!autoReason) {
    return {
      shouldInvokeBrain: false,
      triggerMode: null,
      autoReason: null,
      cleanPrompt: text,
    };
  }

  roomAutoReplyCooldownMap.set(params.dealId, now);
  return {
    shouldInvokeBrain: true,
    triggerMode: 'AUTO',
    autoReason,
    cleanPrompt: text,
  };
}

export function emitDiscordBotTyping(
  gateway: RealtimeGateway,
  deal: Deal,
  isTyping: boolean,
  mode: DiscordBotTriggerMode,
) {
  gateway.emitRoomEvent(deal.roomCode, deal.publicSlug, 'BOT_TYPING', {
    isTyping,
    mode,
  });
}

export function resolveContextualPromptWithRecentMessages(
  cleanPrompt: string,
  recentMessages: Array<{ senderRole: string; senderName: string; content: string }>,
): { resolvedPrompt: string; contextTranscript: string } {
  const lower = cleanPrompt.toLowerCase();
  const refersToPrevious =
    /\b(task tren|yeu cau tren|cau tren|tin nhan tren|vua nhan|o tren|task trên|yêu cầu trên|câu trên|tin nhắn trên|vừa nhắn|ở trên)\b/i.test(
      lower,
    );
  const humanOnly = recentMessages.filter(
    (m) =>
      (m.senderRole === 'CLIENT' || m.senderRole === 'OWNER') &&
      !/(?:^|\s)@(bot|ai|pactvault)\b/i.test(m.content),
  );
  const latestPrior = humanOnly.length > 0 ? humanOnly[humanOnly.length - 1] : null;

  const resolvedPrompt =
    refersToPrevious && latestPrior
      ? `${cleanPrompt} — Nội dung tham chiếu ngay trước đó của ${latestPrior.senderName}: "${latestPrior.content}"`
      : cleanPrompt;

  const contextTranscript = recentMessages
    .slice(-6)
    .map((m) => `[${m.senderRole}] ${m.senderName}: ${m.content.slice(0, 260)}`)
    .join('\n');

  return { resolvedPrompt, contextTranscript };
}

export function buildBotSocketMessagePayload(
  botMsg: RoomMessage,
  attachedTask: ScopeRequest | null,
  sourceMessage?: RoomMessage | null,
) {
  return {
    id: botMsg.id,
    senderRole: botMsg.senderRole,
    senderName: botMsg.senderName,
    messageType: botMsg.messageType,
    content: botMsg.content,
    attachmentUrl: null,
    botTriggerMode: botMsg.botTriggerMode,
    replyTo: sourceMessage
      ? {
          id: sourceMessage.id,
          senderRole: sourceMessage.senderRole,
          senderName: sourceMessage.senderName,
          contentPreview: (sourceMessage.content || '').slice(0, 110),
        }
      : null,
    createdAt: botMsg.createdAt,
    addon: attachedTask
      ? {
          id: attachedTask.id,
          addonToken: attachedTask.addonToken,
          creationMode: attachedTask.creationMode,
          requestedItemSummary: attachedTask.requestedItemSummary,
          addedDeliverable: attachedTask.addedDeliverable,
          aiReason: attachedTask.aiReason,
          suggestedFee: attachedTask.suggestedFee,
          addedDeadlineDays: attachedTask.addedDeadlineDays || 0,
          addedFreeRevisions: attachedTask.addedFreeRevisions || 0,
          addonStatus: attachedTask.addonStatus,
          approvedContractVersion: attachedTask.approvedContractVersion || null,
          approvedAt: attachedTask.approvedAt,
        }
      : null,
  };
}
