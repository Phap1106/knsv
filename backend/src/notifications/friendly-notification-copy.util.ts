import { BotNotificationEventInput } from './smart-notification.service';

function clip(text: string | undefined | null, maxLen: number): string {
  const clean = String(text || '')
    .replace(/\s+/g, ' ')
    .trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, Math.max(10, maxLen - 1)).trim()}…`;
}

/**
 * Chuẩn hóa toàn bộ tiêu đề & nội dung thông báo sang văn phong ngắn gọn, thân thiện,
 * dễ quét nhanh trên cả Mobile lẫn Desktop.
 */
export function formatFriendlyNotificationCopy(
  input: BotNotificationEventInput,
  dealTitle: string | null | undefined,
  coalescedCount = 1,
): { title: string; body: string } {
  const sender = clip(input.senderName || 'Đối tác', 34);
  const project = clip(dealTitle || `Phòng #${input.roomCode}`, 42);
  const snippet = clip(input.body, 96);

  switch (input.category) {
    case 'CHAT_MESSAGE': {
      const title =
        coalescedCount > 1
          ? `Có ${coalescedCount} tin nhắn chưa đọc từ "${sender}"`
          : `Có tin nhắn chưa đọc từ "${sender}"`;
      const body = snippet
        ? `Dự án "${project}": "${snippet}"`
        : `Có tin nhắn mới trong dự án "${project}".`;
      return { title, body };
    }

    case 'FILE_UPLOADED':
      return {
        title: `Có cập nhật tiến độ mới trong dự án "${project}"`,
        body: `${sender} vừa tải tệp bàn giao mới lên phòng #${input.roomCode}.`,
      };

    case 'QUOTE_SENT':
      return {
        title: `Có báo giá bổ sung mới từ "${sender}"`,
        body: `Dự án "${project}" có hạng mục mới chờ bạn xác nhận.`,
      };

    case 'TASK_CAPTURED':
      return {
        title: `Có yêu cầu công việc mới từ "${sender}"`,
        body: snippet
          ? `Dự án "${project}": ${snippet}`
          : `Có hạng mục phát sinh mới trong dự án "${project}".`,
      };

    case 'CONTRACT_APPROVED':
      return {
        title: `Có cập nhật tiến độ mới trong dự án "${project}"`,
        body: `${sender} đã xác nhận thỏa thuận trong phòng #${input.roomCode}.`,
      };

    case 'PREVIEW_ACCEPTED':
      return {
        title: `Có cập nhật tiến độ mới trong dự án "${project}"`,
        body: `${sender} đã nghiệm thu đạt sản phẩm xem trước.`,
      };

    case 'REVISION_REQUESTED':
      return {
        title: `Có góp ý chỉnh sửa mới từ "${sender}"`,
        body: snippet
          ? `Dự án "${project}": ${snippet}`
          : `${sender} vừa gửi ghi chú chỉnh sửa cho dự án "${project}".`,
      };

    case 'PAYMENT_NOTIFIED':
    case 'SLA_ALERT':
      return {
        title: `"${sender}" vừa báo đã chuyển khoản`,
        body: `Dự án "${project}" (#${input.roomCode}) đang chờ kiểm tra mở khóa tệp gốc.`,
      };

    case 'PAYMENT_UNLOCKED':
      return {
        title: `Đã mở khóa tệp gốc trong dự án "${project}"`,
        body: 'Thanh toán hoàn tất 100% — bạn có thể tải tệp gốc chất lượng cao ngay!',
      };

    case 'REVIEW_POSTED':
      return {
        title: `Có đánh giá dịch vụ mới từ "${sender}"`,
        body: snippet
          ? `Dự án "${project}": ${snippet}`
          : `${sender} vừa gửi đánh giá cho dự án "${project}".`,
      };

    case 'APPEAL_RESOLVED':
      return {
        title: `Có kết quả đối chiếu đánh giá dự án "${project}"`,
        body: snippet || `Phòng #${input.roomCode} đã cập nhật kết quả trọng tài.`,
      };

    default:
      return {
        title: clip(input.title, 72) || `Có cập nhật mới trong dự án "${project}"`,
        body: snippet || `Phòng #${input.roomCode} vừa có hoạt động mới.`,
      };
  }
}
