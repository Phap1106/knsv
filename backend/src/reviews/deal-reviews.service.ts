import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import sharp from 'sharp';
import { DealReview } from '../entities/deal-review.entity';
import { ReviewAppeal } from '../entities/review-appeal.entity';
import { Deal } from '../entities/deal.entity';
import { DeliverableFile } from '../entities/deliverable-file.entity';
import { RoomParticipant } from '../entities/room-participant.entity';
import { User } from '../entities/user.entity';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { SmartNotificationService } from '../notifications/smart-notification.service';
import { verifyRoomGuestTokenForDeal } from '../deals/room-security.util';

@Injectable()
export class DealReviewsService {
  private readonly reviewMediaDir: string;

  constructor(
    @InjectRepository(DealReview)
    private readonly reviewRepo: Repository<DealReview>,
    @InjectRepository(ReviewAppeal)
    private readonly appealRepo: Repository<ReviewAppeal>,
    @InjectRepository(Deal)
    private readonly dealRepo: Repository<Deal>,
    @InjectRepository(DeliverableFile)
    private readonly fileRepo: Repository<DeliverableFile>,
    @InjectRepository(RoomParticipant)
    private readonly participantRepo: Repository<RoomParticipant>,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    private readonly jwtService: JwtService,
    private readonly realtimeGateway: RealtimeGateway,
    private readonly smartNotificationService: SmartNotificationService,
  ) {
    this.reviewMediaDir = path.join(process.cwd(), 'storage', 'review-media');
    fs.mkdirSync(this.reviewMediaDir, { recursive: true });
  }

  getReviewMediaFilePath(fileName: string): string {
    const clean = path.basename(fileName || '');
    const full = path.join(this.reviewMediaDir, clean);
    if (!fs.existsSync(full)) {
      throw new NotFoundException('Không tìm thấy ảnh đánh giá');
    }
    return full;
  }

  async submitClientDealReview(
    roomCode: string,
    roomToken: string | undefined,
    dto: {
      starRating: number;
      quickTags?: string[] | string;
      commentText?: string;
    },
    uploadedImages: Express.Multer.File[] = [],
  ) {
    const cleanCode = String(roomCode || '').replace(/[^0-9]/g, '');
    const deal = await this.dealRepo.findOne({ where: { roomCode: cleanCode } });
    if (!deal) throw new NotFoundException('Không tìm thấy Phòng giao dịch');

    const guest = await verifyRoomGuestTokenForDeal(
      this.jwtService,
      roomToken,
      deal,
    );
    const participant = await this.participantRepo.findOne({
      where: { dealId: deal.id, participantKey: guest.participantKey },
    });
    if (!participant || participant.isBlocked) {
      throw new ForbiddenException('Quyền tham gia phòng đã bị khóa');
    }

    const totalDue = deal.baseAmount + deal.extraAmount;
    if ((deal.paidAmount || 0) < totalDue && deal.dealStatus !== 'COMPLETED_UNLOCKED') {
      throw new ForbiddenException(
        'Chỉ đơn hàng đã hoàn tất thanh toán và mở khóa tệp gốc mới có thể gửi đánh giá xác thực.',
      );
    }

    const existing = await this.reviewRepo.findOne({ where: { dealId: deal.id } });
    if (existing) {
      throw new BadRequestException('Đơn hàng này đã được đánh giá trước đó.');
    }

    const stars = Math.round(Number(dto?.starRating || 0));
    if (stars < 1 || stars > 5) {
      throw new BadRequestException('Số sao đánh giá phải nằm trong khoảng từ 1 đến 5 sao.');
    }

    let parsedTags: string[] = [];
    if (Array.isArray(dto?.quickTags)) {
      parsedTags = dto.quickTags.map((t) => String(t).trim()).filter(Boolean).slice(0, 6);
    } else if (typeof dto?.quickTags === 'string' && dto.quickTags.trim()) {
      try {
        const maybeArr = JSON.parse(dto.quickTags);
        if (Array.isArray(maybeArr)) {
          parsedTags = maybeArr.map((t) => String(t).trim()).filter(Boolean).slice(0, 6);
        } else {
          parsedTags = dto.quickTags.split(',').map((t) => t.trim()).filter(Boolean).slice(0, 6);
        }
      } catch {
        parsedTags = dto.quickTags.split(',').map((t) => t.trim()).filter(Boolean).slice(0, 6);
      }
    }

    const comment = String(dto?.commentText || '').trim().slice(0, 600);
    if (!comment && parsedTags.length === 0) {
      throw new BadRequestException('Vui lòng chọn ít nhất 1 nhận xét nhanh hoặc viết đánh giá ngắn gọn.');
    }

    const imageUrls: string[] = [];
    for (const img of (uploadedImages || []).slice(0, 3)) {
      if (!img?.buffer || !String(img.mimetype || '').startsWith('image/')) continue;
      const outName = `rev-${crypto.randomUUID()}.webp`;
      await sharp(img.buffer)
        .rotate()
        .resize({ width: 960, withoutEnlargement: true })
        .webp({ quality: 82 })
        .toFile(path.join(this.reviewMediaDir, outName));
      imageUrls.push(`/api/public/review-media/${outName}`);
    }

    // Tự động ghi nhận sự thật khách quan từ DB tại thời điểm đánh giá
    const files = await this.fileRepo.find({
      where: { dealId: deal.id },
      order: { createdAt: 'ASC' },
    });
    const startAnchor = new Date(deal.clientConfirmedAt || deal.createdAt).getTime();
    const firstDeliveryMs = files.length > 0 ? new Date(files[0].createdAt).getTime() : Date.now();
    const allowedMs = Math.max(1, deal.deadlineDays || 1) * 86_400_000 + 2 * 3_600_000;
    const verifiedOnTime = firstDeliveryMs - startAnchor <= allowedMs;
    const verifiedCompletedDeliverables =
      files.length > 0 &&
      !files.some(
        (f) =>
          f.fileSizeBytes === 0 ||
          f.technicalMeta?.hasZeroByteFile ||
          f.technicalMeta?.isSuspiciousEmptyArchive,
      );

    const review = this.reviewRepo.create({
      id: crypto.randomUUID(),
      dealId: deal.id,
      roomCode: deal.roomCode,
      freelancerUserId: deal.userId,
      participantKey: participant.participantKey,
      reviewerName: participant.displayName,
      starRating: stars,
      quickTags: parsedTags,
      commentText: comment || parsedTags.join(' • '),
      imageUrls,
      verifiedOnTime,
      verifiedCompletedDeliverables,
      reviewStatus: 'PUBLISHED',
      systemVerificationNote: null,
    });
    await this.reviewRepo.save(review);

    const updatedStats = await this.recalculateAndRestoreFreelancerRating(
      deal.userId,
    );

    this.realtimeGateway.emitRoomEvent(
      deal.roomCode,
      deal.publicSlug,
      'DEAL_REVIEW_UPDATED',
      {
        reviewId: review.id,
        starRating: review.starRating,
        ratingAvg: updatedStats.ratingAvg,
        ratingCount: updatedStats.ratingCount,
      },
    );

    await this.smartNotificationService.notifyCounterpart({
      dealId: deal.id,
      roomCode: deal.roomCode,
      ownerUserId: deal.userId,
      targetRole: 'OWNER',
      category: 'REVIEW_POSTED',
      priority: stars <= 3 ? 'CRITICAL' : 'NORMAL',
      senderName: participant.displayName,
      title: `⭐ @bot [Phòng #${deal.roomCode}] Khách hàng vừa đánh giá ${stars}/5 sao`,
      body: `"${review.commentText.slice(0, 140)}"${
        stars <= 3 ? ' • Bạn có quyền bấm Kháng cáo với Trọng tài @bot nếu nội dung sai sự thật.' : ''
      }`,
      deepLinkPath: `/dashboard/deals/${deal.id}`,
    });

    return {
      review,
      freelancerRating: updatedStats,
    };
  }

  async recalculateAndRestoreFreelancerRating(freelancerUserId: string) {
    const validReviews = await this.reviewRepo.find({
      where: {
        freelancerUserId,
        reviewStatus: In(['PUBLISHED', 'PUBLISHED_WITH_VERIFIED_BADGE']),
      },
    });

    const count = validReviews.length;
    const sum = validReviews.reduce((acc, r) => acc + Number(r.starRating || 0), 0);
    const avg = count > 0 ? Math.round((sum / count) * 100) / 100 : 0;

    const user = await this.userRepo.findOne({ where: { id: freelancerUserId } });
    if (user) {
      user.ratingCount = count;
      user.ratingAvg = avg;
      await this.userRepo.save(user);
    }

    return {
      ratingAvg: avg,
      ratingCount: count,
    };
  }

  async getPublicRoomReviewsBundle(roomCode: string) {
    const cleanCode = String(roomCode || '').replace(/[^0-9]/g, '');
    const deal = await this.dealRepo.findOne({ where: { roomCode: cleanCode } });
    if (!deal) throw new NotFoundException('Không tìm thấy Phòng giao dịch');

    const [owner, roomReview, publicReviews] = await Promise.all([
      this.userRepo.findOne({ where: { id: deal.userId } }),
      this.reviewRepo.findOne({ where: { dealId: deal.id } }),
      this.reviewRepo.find({
        where: {
          freelancerUserId: deal.userId,
          reviewStatus: In(['PUBLISHED', 'PUBLISHED_WITH_VERIFIED_BADGE']),
        },
        order: { createdAt: 'DESC' },
        take: 30,
      }),
    ]);

    const appeal = roomReview
      ? await this.appealRepo.findOne({ where: { reviewId: roomReview.id } })
      : null;

    const starDistribution: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    for (const r of publicReviews) {
      const s = Math.max(1, Math.min(5, Number(r.starRating || 5)));
      starDistribution[s] = (starDistribution[s] || 0) + 1;
    }

    return {
      roomCode: deal.roomCode,
      freelancerSummary: {
        brandName: owner?.brandName || owner?.fullName || 'Studio',
        ratingAvg: Number(owner?.ratingAvg || 0),
        ratingCount: owner?.ratingCount || 0,
        completedDealsCount: owner?.completedDealsCount || 0,
        openDisputesCount: owner?.openDisputesCount || 0,
        slaLateConfirmCount: owner?.slaLateConfirmCount || 0,
        starDistribution,
      },
      currentRoomReview:
        roomReview && roomReview.reviewStatus !== 'REMOVED_BY_BOT_ARBITRATION'
          ? roomReview
          : null,
      wasCurrentRoomReviewRemovedByArbitration:
        roomReview?.reviewStatus === 'REMOVED_BY_BOT_ARBITRATION',
      currentRoomAppeal: appeal,
      recentVerifiedReviews: publicReviews.map((r) => ({
        id: r.id,
        roomCodeMasked: `#${r.roomCode.slice(0, 2)}***${r.roomCode.slice(-2)}`,
        reviewerName: r.reviewerName,
        starRating: r.starRating,
        quickTags: r.quickTags || [],
        commentText: r.commentText,
        imageUrls: r.imageUrls || [],
        verifiedOnTime: r.verifiedOnTime,
        ownerReplyText: r.ownerReplyText,
        reviewStatus: r.reviewStatus,
        systemVerificationNote: r.systemVerificationNote,
        createdAt: r.createdAt,
      })),
    };
  }

  async postOwnerReplyToReview(
    userId: string,
    reviewId: string,
    replyText: string,
  ) {
    const review = await this.reviewRepo.findOne({
      where: { id: reviewId, freelancerUserId: userId },
    });
    if (!review) throw new NotFoundException('Không tìm thấy đánh giá này');
    const clean = String(replyText || '').trim().slice(0, 500);
    if (clean.length < 3) {
      throw new BadRequestException('Nội dung phản hồi quá ngắn');
    }
    review.ownerReplyText = clean;
    await this.reviewRepo.save(review);
    return review;
  }
}
