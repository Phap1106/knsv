import { Deal } from '../entities/deal.entity';
import { DeliverableFile } from '../entities/deliverable-file.entity';
import { RoomMessage } from '../entities/room-message.entity';
import { ScopeRequest } from '../entities/scope-request.entity';
import { InAppBotFeedItem } from './smart-notification.service';

/**
 * Khôi phục danh sách thông báo tự động trực tiếp từ dữ liệu thực MySQL của dự án
 * để Chuông thông báo & Toast tự động luôn hoạt động chính xác ngay cả sau khi khởi động lại máy chủ.
 */
export function synthesizeDealNotificationsFromMysql(params: {
  deal: Deal;
  targetRole: 'OWNER' | 'CLIENT';
  files: DeliverableFile[];
  tasks: ScopeRequest[];
  recentMessages: RoomMessage[];
}): InAppBotFeedItem[] {
  const { deal, targetRole, files, tasks, recentMessages } = params;
  const items: InAppBotFeedItem[] = [];
  const projectLabel =
    (deal.title || '').length > 42
      ? `${deal.title.slice(0, 41).trim()}…`
      : deal.title || `Phòng #${deal.roomCode}`;

  const totalAmount = Number(deal.baseAmount || 0) + Number(deal.extraAmount || 0);
  const isUnlocked =
    deal.dealStatus === 'COMPLETED_UNLOCKED' ||
    (totalAmount > 0 && Number(deal.paidAmount || 0) >= totalAmount);

  if (targetRole === 'CLIENT') {
    const pendingQuote = tasks.find((t) => t.addonStatus === 'PENDING');
    if (pendingQuote) {
      items.push({
        id: `mysql-quote-${pendingQuote.id}`,
        dealId: deal.id,
        roomCode: deal.roomCode,
        targetRole: 'CLIENT',
        category: 'QUOTE_SENT',
        priority: 'CRITICAL',
        title: `Có báo giá phụ lục mới trong dự án "${projectLabel}"`,
        body: `Hạng mục "${pendingQuote.addedDeliverable || pendingQuote.requestedItemSummary}" (+${Number(pendingQuote.suggestedFee || 0).toLocaleString('vi-VN')}đ) đang chờ bạn xác nhận.`,
        deepLinkPath: `/room/${deal.roomCode}`,
        coalescedCount: 1,
        isRead: false,
        createdAt: new Date(pendingQuote.createdAt || Date.now()).toISOString(),
      });
    }

    if (isUnlocked && files.length > 0) {
      const latestFile = files[files.length - 1];
      items.push({
        id: `mysql-unlocked-${deal.id}-v${deal.agreementVersion || 1}-${files.length}`,
        dealId: deal.id,
        roomCode: deal.roomCode,
        targetRole: 'CLIENT',
        category: 'PAYMENT_UNLOCKED',
        priority: 'CRITICAL',
        title: `Đã mở khóa tệp gốc trong dự án "${projectLabel}"`,
        body: `Thanh toán hoàn tất 100% — tệp gốc "${latestFile.fileName}" đã mở khóa sẵn sàng để bạn tải về!`,
        deepLinkPath: `/room/${deal.roomCode}`,
        coalescedCount: 1,
        isRead: false,
        createdAt: new Date(
          deal.updatedAt || latestFile.createdAt || Date.now(),
        ).toISOString(),
      });
    } else if (files.length > 0 && !deal.previewAcceptedAt) {
      const latestFile = files[files.length - 1];
      items.push({
        id: `mysql-file-${latestFile.id}`,
        dealId: deal.id,
        roomCode: deal.roomCode,
        targetRole: 'CLIENT',
        category: 'FILE_UPLOADED',
        priority: 'NORMAL',
        title: `Có tệp bàn giao mới trong dự án "${projectLabel}"`,
        body: `Chủ phòng vừa tải tệp "${latestFile.fileName}" lên két nghiệm thu Phòng #${deal.roomCode}.`,
        deepLinkPath: `/room/${deal.roomCode}/files`,
        coalescedCount: 1,
        isRead: false,
        createdAt: new Date(latestFile.createdAt || Date.now()).toISOString(),
      });
    } else if (!deal.clientConfirmedAt) {
      items.push({
        id: `mysql-sign-${deal.id}`,
        dealId: deal.id,
        roomCode: deal.roomCode,
        targetRole: 'CLIENT',
        category: 'CONTRACT_APPROVED',
        priority: 'NORMAL',
        title: `Hợp đồng Phòng #${deal.roomCode} đang chờ bạn ký xác nhận`,
        body: `Kiểm tra các điều khoản dự án "${projectLabel}" để niêm phong thỏa thuận SHA-256.`,
        deepLinkPath: `/room/${deal.roomCode}`,
        coalescedCount: 1,
        isRead: false,
        createdAt: new Date(deal.createdAt || Date.now()).toISOString(),
      });
    }

    const latestOwnerOrBotMsg = [...recentMessages]
      .reverse()
      .find((m) => m.senderRole === 'OWNER' || m.senderRole === 'BOT');
    if (latestOwnerOrBotMsg) {
      items.push({
        id: `mysql-msg-${latestOwnerOrBotMsg.id}`,
        dealId: deal.id,
        roomCode: deal.roomCode,
        targetRole: 'CLIENT',
        category: 'CHAT_MESSAGE',
        priority: 'NORMAL',
        title:
          latestOwnerOrBotMsg.senderRole === 'BOT'
            ? `PactVault Bot ✓ AI cập nhật trong Phòng #${deal.roomCode}`
            : `Có tin nhắn từ "${latestOwnerOrBotMsg.senderName}"`,
        body: (latestOwnerOrBotMsg.content || '').slice(0, 110),
        deepLinkPath: `/room/${deal.roomCode}/chat`,
        coalescedCount: 1,
        isRead: false,
        createdAt: new Date(
          latestOwnerOrBotMsg.createdAt || Date.now(),
        ).toISOString(),
      });
    }
  } else {
    const waitingTasks = tasks.filter((t) =>
      ['WAITING_FREELANCER', 'NEGOTIATING', 'CLIENT_REQUESTED'].includes(
        t.addonStatus,
      ),
    );
    if (waitingTasks.length > 0) {
      const latestTask = waitingTasks[waitingTasks.length - 1];
      items.push({
        id: `mysql-owner-task-${latestTask.id}`,
        dealId: deal.id,
        roomCode: deal.roomCode,
        targetRole: 'OWNER',
        category: 'TASK_CAPTURED',
        priority: 'CRITICAL',
        title: `Có ${waitingTasks.length} Task mới chờ báo giá (#${deal.roomCode})`,
        body: `${deal.clientName}: "${latestTask.addedDeliverable || latestTask.requestedItemSummary}"`,
        deepLinkPath: `/dashboard/deals/${deal.id}`,
        coalescedCount: waitingTasks.length,
        isRead: false,
        createdAt: new Date(latestTask.createdAt || Date.now()).toISOString(),
      });
    }

    if (deal.clientTransferNotifiedAt && !isUnlocked) {
      items.push({
        id: `mysql-owner-transfer-${deal.id}`,
        dealId: deal.id,
        roomCode: deal.roomCode,
        targetRole: 'OWNER',
        category: 'PAYMENT_NOTIFIED',
        priority: 'CRITICAL',
        title: `"${deal.clientName}" vừa báo đã chuyển khoản (#${deal.roomCode})`,
        body: `Dự án "${projectLabel}" đang chờ kiểm tra mở khóa tệp gốc.`,
        deepLinkPath: `/dashboard/deals/${deal.id}`,
        coalescedCount: 1,
        isRead: false,
        createdAt: new Date(deal.clientTransferNotifiedAt).toISOString(),
      });
    }

    const latestClientMsg = [...recentMessages]
      .reverse()
      .find((m) => m.senderRole === 'CLIENT');
    if (latestClientMsg) {
      items.push({
        id: `mysql-owner-msg-${latestClientMsg.id}`,
        dealId: deal.id,
        roomCode: deal.roomCode,
        targetRole: 'OWNER',
        category: 'CHAT_MESSAGE',
        priority: 'NORMAL',
        title: `Có tin nhắn từ "${latestClientMsg.senderName}" (#${deal.roomCode})`,
        body: (latestClientMsg.content || '').slice(0, 110),
        deepLinkPath: `/dashboard/deals/${deal.id}`,
        coalescedCount: 1,
        isRead: false,
        createdAt: new Date(latestClientMsg.createdAt || Date.now()).toISOString(),
      });
    }
  }

  return items;
}
