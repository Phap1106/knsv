import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as crypto from 'crypto';
import { Deal } from '../entities/deal.entity';
import { DeliverableFile } from '../entities/deliverable-file.entity';
import { RoomMessage } from '../entities/room-message.entity';
import { ScopeRequest } from '../entities/scope-request.entity';
import { RealtimeGateway } from '../realtime/realtime.gateway';

function formatBytesShort(bytes: number): string {
  const b = Math.max(0, Number(bytes || 0));
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Trợ lý PactVault Bot [✓ AI] tự động đăng thông báo trạng thái dự án vào khung chat (như Discord Webhook/Auto-Bot)
 * mỗi khi dự án chuyển sang cột mốc mới hoặc chưa có bản tin tự động cho trạng thái hiện tại.
 * Cam kết chống spam: Mỗi chữ ký trạng thái dự án chỉ đăng tối đa 1 thông báo tự động duy nhất.
 */
@Injectable()
export class BotProactiveNotifierService {
  private readonly checkedCache = new Map<
    string,
    { sig: string; checkedAt: number }
  >();

  constructor(
    @InjectRepository(DeliverableFile)
    private readonly fileRepo: Repository<DeliverableFile>,
    @InjectRepository(ScopeRequest)
    private readonly scopeRepo: Repository<ScopeRequest>,
    @InjectRepository(RoomMessage)
    private readonly messageRepo: Repository<RoomMessage>,
    private readonly realtimeGateway: RealtimeGateway,
  ) {}

  async ensureProactiveMilestoneNoticeInChat(deal: Deal): Promise<RoomMessage | null> {
    if (!deal?.id) return null;

    const dealSig = `${deal.dealStatus}:v${deal.agreementVersion || 1}:p${deal.paidAmount || 0}:c${Boolean(deal.clientConfirmedAt)}:a${Boolean(deal.previewAcceptedAt)}`;
    const cached = this.checkedCache.get(deal.id);
    if (cached && cached.sig === dealSig && Date.now() - cached.checkedAt < 15_000) {
      return null;
    }
    this.checkedCache.set(deal.id, { sig: dealSig, checkedAt: Date.now() });

    const [files, tasks, existingBotMsgs] = await Promise.all([
      this.fileRepo.find({
        where: { dealId: deal.id },
        order: { createdAt: 'ASC' },
      }),
      this.scopeRepo.find({
        where: { dealId: deal.id },
        order: { createdAt: 'ASC' },
      }),
      this.messageRepo.find({
        where: { dealId: deal.id, senderRole: 'BOT' },
        order: { createdAt: 'DESC' },
        take: 15,
      }),
    ]);

    const totalAmount =
      Number(deal.baseAmount || 0) + Number(deal.extraAmount || 0);
    const remainingAmount = Math.max(0, totalAmount - Number(deal.paidAmount || 0));
    const isUnlocked =
      deal.dealStatus === 'COMPLETED_UNLOCKED' ||
      (totalAmount > 0 && remainingAmount === 0);
    const pendingQuote = tasks.find((t) => t.addonStatus === 'PENDING');
    const version = Number(deal.agreementVersion || 1);

    let milestoneTag = '';
    let autoText = '';

    if (pendingQuote) {
      milestoneTag = `[AUTO:QUOTE:${pendingQuote.id}]`;
      autoText = `Thông báo tự động Phòng #${deal.roomCode}: Chủ phòng vừa gửi báo giá phụ lục "${pendingQuote.addedDeliverable || pendingQuote.requestedItemSummary}" (+${Number(pendingQuote.suggestedFee || 0).toLocaleString('vi-VN')}đ) để nâng cấp lên Hợp đồng v${version + 1}.0. Khách hàng có thể bấm xác nhận hoặc trao đổi lại ngay tại phòng.`;
    } else if (isUnlocked && files.length > 0) {
      const f = files[files.length - 1];
      const resInfo =
        f.technicalMeta?.width && f.technicalMeta?.height
          ? ` · ${f.technicalMeta.width}x${f.technicalMeta.height}px`
          : '';
      milestoneTag = `[AUTO:UNLOCKED:v${version}:f${files.length}]`;
      autoText = `Thông báo tự động Phòng #${deal.roomCode}: Hợp đồng v${version}.0 (${totalAmount.toLocaleString('vi-VN')}đ) đã tất toán hoàn tất 100%. Toàn bộ ${files.length} tệp gốc trong két (${f.fileName} · ${formatBytesShort(f.fileSizeBytes)}${resInfo}) đã mở khóa sẵn sàng để tải về, còn ${Math.max(0, Number(deal.maxFreeRevisions || 0) - Number(deal.usedRevisions || 0))}/${deal.maxFreeRevisions} lượt sửa miễn phí.`;
    } else if (files.length > 0 && !deal.previewAcceptedAt) {
      const f = files[files.length - 1];
      milestoneTag = `[AUTO:PREVIEW:${f.id}]`;
      autoText = `Thông báo tự động Phòng #${deal.roomCode}: Đã có tệp bàn giao mới "${f.fileName}" (${formatBytesShort(f.fileSizeBytes)}) trong két nghiệm thu kèm mẫu soi nét 1:1. Mời khách hàng kiểm tra sản phẩm trước khi mở mã thanh toán VietQR (${remainingAmount.toLocaleString('vi-VN')}đ, nội dung ${deal.paymentCode}).`;
    } else if (!deal.clientConfirmedAt) {
      milestoneTag = `[AUTO:SIGN:v${version}]`;
      autoText = `Thông báo tự động Phòng #${deal.roomCode}: Hợp đồng v${version}.0 ("${deal.title}", giá trị ${totalAmount.toLocaleString('vi-VN')}đ, hạn giao ${deal.deadlineDays} ngày, ${deal.maxFreeRevisions} lượt sửa miễn phí) đã sẵn sàng chờ khách hàng ký xác nhận điện tử SHA-256.`;
    }

    if (!milestoneTag || !autoText) return null;

    // Kiểm tra xem đúng thông báo cột mốc này đã đăng chưa (Chống lặp 100%, nhưng tự đăng mới khi sang cột mốc mới)
    const alreadyAnnounced = existingBotMsgs.some(
      (m) => m.botTriggerMode === 'PROACTIVE' && m.content === autoText,
    );
    if (alreadyAnnounced) return null;

    const botMsg = this.messageRepo.create({
      id: crypto.randomUUID(),
      dealId: deal.id,
      senderRole: 'BOT',
      senderName: 'PactVault Bot',
      messageType: 'TEXT',
      content: autoText,
      addonScopeRequestId: null,
      replyToMessageId: null,
      botTriggerMode: 'PROACTIVE',
    });
    await this.messageRepo.save(botMsg);

    this.realtimeGateway.emitRoomEvent(
      deal.roomCode,
      deal.publicSlug,
      'NEW_ROOM_MESSAGE',
      {
        message: {
          id: botMsg.id,
          senderRole: botMsg.senderRole,
          senderName: botMsg.senderName,
          messageType: botMsg.messageType,
          content: botMsg.content,
          attachmentUrl: null,
          botTriggerMode: 'PROACTIVE',
          replyTo: null,
          createdAt: botMsg.createdAt,
          addon: null,
        },
      },
    );

    return botMsg;
  }
}
