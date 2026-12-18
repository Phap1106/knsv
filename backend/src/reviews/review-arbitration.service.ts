import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as crypto from 'crypto';
import { generateText } from 'ai';
import { DealReview } from '../entities/deal-review.entity';
import {
  ReviewAppeal,
  AppealChatTurn,
  ReviewArbitrationStatus,
} from '../entities/review-appeal.entity';
import { Deal } from '../entities/deal.entity';
import { DeliverableFile } from '../entities/deliverable-file.entity';
import { ScopeRequest } from '../entities/scope-request.entity';
import { RoomMessage } from '../entities/room-message.entity';
import { DealDispute } from '../entities/deal-dispute.entity';
import { DealReviewsService } from './deal-reviews.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { SmartNotificationService } from '../notifications/smart-notification.service';
import { createConfiguredLanguageModel, loadAiConfigFromEnv } from '../ai/ai.config';

export interface ImmutableDealFactLedger {
  dealId: string;
  roomCode: string;
  agreementVersion: number;
  promisedDeadlineHours: number;
  actualFirstDeliveryHours: number | null;
  wasDeliveredOnTime: boolean;
  committedDeliverablesCount: number;
  validFilesDeliveredCount: number;
  anyZeroByteOrCorruptFile: boolean;
  clientExplicitlyAcceptedPreview: boolean;
  freeRevisionsUsed: number;
  maxFreeRevisions: number;
  unapprovedOutOfScopeDemandsCount: number;
  unresolvedFormalDisputesCount: number;
  chatExtortionOrAbuseDetected: boolean;
}

@Injectable()
export class ReviewArbitrationService {
  private readonly logger = new Logger(ReviewArbitrationService.name);

  constructor(
    @InjectRepository(DealReview)
    private readonly reviewRepo: Repository<DealReview>,
    @InjectRepository(ReviewAppeal)
    private readonly appealRepo: Repository<ReviewAppeal>,
    @InjectRepository(Deal)
    private readonly dealRepo: Repository<Deal>,
    @InjectRepository(DeliverableFile)
    private readonly fileRepo: Repository<DeliverableFile>,
    @InjectRepository(ScopeRequest)
    private readonly scopeRepo: Repository<ScopeRequest>,
    @InjectRepository(RoomMessage)
    private readonly msgRepo: Repository<RoomMessage>,
    @InjectRepository(DealDispute)
    private readonly disputeRepo: Repository<DealDispute>,
    private readonly dealReviewsService: DealReviewsService,
    private readonly realtimeGateway: RealtimeGateway,
    private readonly smartNotificationService: SmartNotificationService,
  ) {}

  async buildImmutableDealFactLedger(dealId: string): Promise<ImmutableDealFactLedger> {
    const deal = await this.dealRepo.findOne({ where: { id: dealId } });
    if (!deal) throw new NotFoundException('Không tìm thấy Phòng giao dịch');

    const [files, tasks, messages, disputes] = await Promise.all([
      this.fileRepo.find({ where: { dealId }, order: { createdAt: 'ASC' } }),
      this.scopeRepo.find({ where: { dealId } }),
      this.msgRepo.find({ where: { dealId }, order: { createdAt: 'ASC' } }),
      this.disputeRepo.find({ where: { dealId } }),
    ]);

    const startMs = new Date(deal.clientConfirmedAt || deal.createdAt).getTime();
    const promisedHours = Math.max(1, deal.deadlineDays || 1) * 24;
    const actualHours =
      files.length > 0
        ? Math.max(
            0,
            Math.round(((new Date(files[0].createdAt).getTime() - startMs) / 3_600_000) * 10) / 10,
          )
        : null;
    const wasDeliveredOnTime =
      actualHours !== null ? actualHours <= promisedHours + 2 : false;

    const anyZeroByte = files.some(
      (f) =>
        f.fileSizeBytes === 0 ||
        f.technicalMeta?.hasZeroByteFile ||
        f.technicalMeta?.isSuspiciousEmptyArchive,
    );
    const validFilesCount = files.filter((f) => f.fileSizeBytes > 0).length;

    const unapprovedOutOfScope = tasks.filter(
      (t) =>
        t.addonStatus !== 'APPROVED' &&
        t.addonStatus !== 'NONE' &&
        (t.aiVerdict === 'OUT_OF_SCOPE' ||
          t.creationMode === 'BOT_TAG' ||
          t.addonStatus === 'DECLINED'),
    ).length;

    const unresolvedFormalDisputes = disputes.filter(
      (d) => d.status === 'OPEN',
    ).length;

    const extortionRegex =
      /\b(danh 1 sao|đánh 1 sao|1 sao cho sap|review 1 sao|khong lam free|không làm free|ép làm thêm|lua dao ngu xuẩn|vô học|chửi|đm|dm|vcl)\b/i;
    const chatExtortionOrAbuseDetected = messages.some(
      (m) => m.senderRole === 'CLIENT' && extortionRegex.test(m.content),
    );

    return {
      dealId: deal.id,
      roomCode: deal.roomCode,
      agreementVersion: deal.agreementVersion || 1,
      promisedDeadlineHours: promisedHours,
      actualFirstDeliveryHours: actualHours,
      wasDeliveredOnTime,
      committedDeliverablesCount: (deal.deliverables || []).length,
      validFilesDeliveredCount: validFilesCount,
      anyZeroByteOrCorruptFile: anyZeroByte,
      clientExplicitlyAcceptedPreview: Boolean(deal.previewAcceptedAt),
      freeRevisionsUsed: deal.usedRevisions || 0,
      maxFreeRevisions: deal.maxFreeRevisions || 0,
      unapprovedOutOfScopeDemandsCount: unapprovedOutOfScope,
      unresolvedFormalDisputesCount: unresolvedFormalDisputes,
      chatExtortionOrAbuseDetected,
    };
  }

  async getOwnerDealReviewAndAppeal(userId: string, dealId: string) {
    const deal = await this.dealRepo.findOne({ where: { id: dealId, userId } });
    if (!deal) throw new NotFoundException('Không tìm thấy Phòng giao dịch');

    const review = await this.reviewRepo.findOne({ where: { dealId: deal.id } });
    const appeal = review
      ? await this.appealRepo.findOne({ where: { reviewId: review.id } })
      : null;

    return { review, appeal };
  }

  /**
   * Mở phiên hoặc tiếp tục chat với Chatbot Trọng tài @bot để kháng cáo đánh giá khách hàng
   */
  async startOrContinueAppealChat(
    userId: string,
    reviewId: string,
    dto: { message: string; finalizeVerdict?: boolean },
  ) {
    const review = await this.reviewRepo.findOne({
      where: { id: reviewId, freelancerUserId: userId },
    });
    if (!review) {
      throw new NotFoundException('Không tìm thấy đánh giá cần kháng cáo');
    }
    const deal = await this.dealRepo.findOne({ where: { id: review.dealId } });
    if (!deal) throw new NotFoundException('Không tìm thấy Phòng giao dịch');

    const freelancerMsg = String(dto?.message || '').trim().slice(0, 1200);
    if (freelancerMsg.length < 4) {
      throw new BadRequestException('Vui lòng nhập nội dung giải trình kháng cáo rõ ràng.');
    }

    const facts = await this.buildImmutableDealFactLedger(deal.id);
    let appeal = await this.appealRepo.findOne({ where: { reviewId: review.id } });

    if (appeal && appeal.arbitrationStatus !== 'CHATTING') {
      throw new BadRequestException(
        'Phiên kháng cáo cho đánh giá này đã được Trọng tài @bot kết luận chính thức.',
      );
    }

    const nowIso = new Date().toISOString();

    if (!appeal) {
      review.reviewStatus = 'UNDER_APPEAL';
      await this.reviewRepo.save(review);

      const initialTranscript: AppealChatTurn[] = [
        { role: 'FREELANCER', content: freelancerMsg, createdAt: nowIso },
      ];

      // Nếu Freelancer chưa yêu cầu chốt ngay ở lượt đầu -> Chatbot Trọng tài @bot phản hồi biên bản đối chiếu & hỏi xác nhận chốt!
      if (!dto.finalizeVerdict) {
        const botOpening = `Biên bản đối chiếu dữ liệu gốc (MySQL Telemetry) của Phòng #${facts.roomCode}:
• Tiến độ bàn giao: ${facts.wasDeliveredOnTime ? `Đúng hạn (${facts.actualFirstDeliveryHours}h / hạn ${facts.promisedDeadlineHours}h)` : `Trễ hạn (${facts.actualFirstDeliveryHours ?? 'chưa giao'}h / hạn ${facts.promisedDeadlineHours}h)`}
• Kiểm định tệp: ${facts.validFilesDeliveredCount}/${facts.committedDeliverablesCount} tệp hợp lệ (${facts.anyZeroByteOrCorruptFile ? 'Có lỗi 0KB' : '0 lỗi 0KB'}) · Nghiệm thu: ${facts.clientExplicitlyAcceptedPreview ? 'Khách đã ký đạt' : 'Chưa ký'}
• Lượt sửa đã phục vụ: ${facts.freeRevisionsUsed}/${facts.maxFreeRevisions} · Yêu cầu ngoài hợp đồng chưa duyệt: ${facts.unapprovedOutOfScopeDemandsCount}

Bạn có muốn bổ sung thêm chi tiết nào trước khi hệ thống ra phán quyết chính thức không?`;

        initialTranscript.push({
          role: 'BOT_ARBITRATOR',
          content: botOpening,
          createdAt: new Date().toISOString(),
        });

        appeal = this.appealRepo.create({
          id: crypto.randomUUID(),
          reviewId: review.id,
          dealId: deal.id,
          freelancerUserId: userId,
          appealReason: freelancerMsg,
          chatTranscript: initialTranscript,
          immutableFacts: facts,
          arbitrationStatus: 'CHATTING',
          botVerdictSummary: null,
          resolvedAt: null,
        });
        await this.appealRepo.save(appeal);
        return { appeal, review, freelancerRating: null };
      }

      appeal = this.appealRepo.create({
        id: crypto.randomUUID(),
        reviewId: review.id,
        dealId: deal.id,
        freelancerUserId: userId,
        appealReason: freelancerMsg,
        chatTranscript: initialTranscript,
        immutableFacts: facts,
        arbitrationStatus: 'CHATTING',
      });
    } else {
      appeal.chatTranscript = [
        ...(appeal.chatTranscript || []),
        { role: 'FREELANCER', content: freelancerMsg, createdAt: nowIso },
      ];
      appeal.immutableFacts = facts;
    }

    // Thực thi phán quyết trung thực dựa trên đối chiếu Dữ liệu Bất biến vs Nội dung đánh giá
    const decision = await this.evaluateImpartialVerdict(
      review,
      facts,
      appeal.chatTranscript,
    );

    appeal.chatTranscript.push({
      role: 'BOT_ARBITRATOR',
      content: decision.botReplyMessage,
      createdAt: new Date().toISOString(),
    });
    appeal.arbitrationStatus = decision.status;
    appeal.botVerdictSummary = decision.summary;
    appeal.resolvedAt = new Date();
    await this.appealRepo.save(appeal);

    if (decision.status === 'UPHELD_REVIEW_REMOVED') {
      review.reviewStatus = 'REMOVED_BY_BOT_ARBITRATION';
      review.systemVerificationNote = decision.summary.slice(0, 480);
    } else if (decision.status === 'PARTIAL_BADGE_ATTACHED') {
      review.reviewStatus = 'PUBLISHED_WITH_VERIFIED_BADGE';
      review.systemVerificationNote =
        '✓ Hệ thống xác thực: Dự án bàn giao đúng hạn, đủ tệp cam kết & đã qua cổng nghiệm thu';
    } else {
      review.reviewStatus = 'PUBLISHED';
    }
    await this.reviewRepo.save(review);

    const restoredStats =
      await this.dealReviewsService.recalculateAndRestoreFreelancerRating(
        userId,
      );

    this.realtimeGateway.emitRoomEvent(
      deal.roomCode,
      deal.publicSlug,
      'DEAL_REVIEW_ARBITRATED',
      {
        reviewId: review.id,
        arbitrationStatus: appeal.arbitrationStatus,
        reviewStatus: review.reviewStatus,
        ratingAvg: restoredStats.ratingAvg,
        ratingCount: restoredStats.ratingCount,
      },
    );

    await this.smartNotificationService.notifyCounterpart({
      dealId: deal.id,
      roomCode: deal.roomCode,
      ownerUserId: userId,
      targetRole: 'OWNER',
      category: 'APPEAL_RESOLVED',
      priority: 'CRITICAL',
      senderName: 'Trọng tài @bot',
      title:
        decision.status === 'UPHELD_REVIEW_REMOVED'
          ? `Phòng #${deal.roomCode} · Đã gỡ đánh giá sai lệch & khôi phục ${restoredStats.ratingAvg || 5}.0 sao`
          : `Phòng #${deal.roomCode} · Kết quả kháng cáo đánh giá`,
      body: decision.summary,
      deepLinkPath: `/dashboard/deals/${deal.id}`,
    });

    return {
      appeal,
      review,
      freelancerRating: restoredStats,
    };
  }

  private async evaluateImpartialVerdict(
    review: DealReview,
    facts: ImmutableDealFactLedger,
    transcript: AppealChatTurn[],
  ): Promise<{
    status: ReviewArbitrationStatus;
    summary: string;
    botReplyMessage: string;
  }> {
    const combinedReviewText = `${review.commentText} ${(review.quickTags || []).join(' ')}`.toLowerCase();

    const claimsLateDelivery =
      /\b(tre han|trễ hạn|tre deadline|trễ deadline|giao cham|giao chậm|ngam bai|ngâm bài|cham tien do|chậm tiến độ|quá hạn)\b/i.test(
        combinedReviewText,
      );
    const claimsMissingOrFakeFiles =
      /\b(thieu file|thiếu file|file rong|file rỗng|0kb|khong giao|không giao|quyt|quỵt|lua dao|lừa đảo|giao sai|khong chiu sua|không chịu sửa)\b/i.test(
        combinedReviewText,
      );
    const containsAbusiveInsult =
      /\b(lua dao|lừa đảo|vo hoc|vô học|ngu|rac ruoi|rác rưởi|dm|đm|vcl|ăn cắp)\b/i.test(
        combinedReviewText,
      );
    const claimsRefusedExtraFreeWork =
      /\b(nho them xiu|nhờ thêm xíu|lam them ti|làm thêm tí|tinh them tien|tính thêm tiền|keo kiet|keo kiệt|khong ho tro them)\b/i.test(
        combinedReviewText,
      );

    // 1. Nếu dữ liệu DB chứng minh Freelancer THẬT SỰ vi phạm khách quan (giao trễ thật, file 0KB, khiếu nại mở chưa giải quyết) -> Trung thực BÁC kháng cáo!
    if (
      (claimsLateDelivery && !facts.wasDeliveredOnTime) ||
      facts.anyZeroByteOrCorruptFile ||
      facts.unresolvedFormalDisputesCount > 0
    ) {
      const reason = !facts.wasDeliveredOnTime
        ? `Dữ liệu hệ thống ghi nhận tệp bàn giao đầu tiên tải lên lúc ${facts.actualFirstDeliveryHours ?? 'N/A'}h, vượt quá cam kết ${facts.promisedDeadlineHours}h của hợp đồng.`
        : 'Hồ sơ kỹ thuật ghi nhận tệp lỗi 0KB hoặc khiếu nại chưa khắc phục.';
      return {
        status: 'REJECTED_REVIEW_KEPT',
        summary: `Bác kháng cáo: Đánh giá của khách hàng phản ánh đúng dữ liệu thực tế (${reason})`,
        botReplyMessage: `⚖️ PHÁN QUYẾT TRỌNG TÀI @bot — GIỮ NGUYÊN ĐÁNH GIÁ:\nQua đối chiếu trung thực trên Sổ cái MySQL, ${reason} Vì vậy đánh giá ${review.starRating}★ của khách hàng là có cơ sở thực tế và được giữ nguyên để đảm bảo tính minh bạch. Bạn có thể sử dụng quyền "Phản hồi văn minh dưới đánh giá" để chia sẻ thiện chí cải thiện với các khách hàng sau.`,
      };
    }

    // 2. Nếu khách đánh giá <= 3 sao kèm cáo buộc SAI SỰ THẬT KHÁCH QUAN trái ngược 100% với biên bản DB hoặc trả đũa đòi việc free / xúc phạm
    const falseLateClaim = claimsLateDelivery && facts.wasDeliveredOnTime;
    const falseDefectClaim =
      claimsMissingOrFakeFiles &&
      facts.validFilesDeliveredCount >= Math.max(1, facts.committedDeliverablesCount) &&
      !facts.anyZeroByteOrCorruptFile &&
      facts.clientExplicitlyAcceptedPreview;
    const scopeCreepRetaliation =
      review.starRating <= 2 &&
      ((facts.unapprovedOutOfScopeDemandsCount > 0 && claimsRefusedExtraFreeWork) ||
        facts.chatExtortionOrAbuseDetected);
    const pureDefamationOnCleanDeal =
      review.starRating <= 2 &&
      containsAbusiveInsult &&
      facts.wasDeliveredOnTime &&
      facts.clientExplicitlyAcceptedPreview;

    if (
      falseLateClaim ||
      falseDefectClaim ||
      scopeCreepRetaliation ||
      pureDefamationOnCleanDeal
    ) {
      const contradictions: string[] = [];
      if (falseLateClaim) {
        contradictions.push(
          `Khách cáo buộc trễ hạn nhưng biên bản hệ thống chứng minh bàn giao lúc ${facts.actualFirstDeliveryHours}h (sớm hơn hạn ${facts.promisedDeadlineHours}h)`,
        );
      }
      if (falseDefectClaim) {
        contradictions.push(
          `Khách cáo buộc thiếu/lỗi sản phẩm nhưng hệ thống xác nhận đủ ${facts.validFilesDeliveredCount} tệp hợp lệ (0 lỗi 0KB) và chính khách đã bấm Ký nghiệm thu đạt yêu cầu`,
        );
      }
      if (scopeCreepRetaliation) {
        contradictions.push(
          `Phát hiện hành vi đánh giá thấp để trả đũa việc từ chối làm miễn phí hạng mục ngoài phạm vi Hợp đồng v${facts.agreementVersion}.0`,
        );
      }
      if (pureDefamationOnCleanDeal && contradictions.length === 0) {
        contradictions.push(
          'Đánh giá chứa ngôn từ xúc phạm/vu khống vô căn cứ trên dự án đã hoàn thành đúng hạn và nghiệm thu hợp lệ',
        );
      }

      const reasonSummary = contradictions.join('; ');
      return {
        status: 'UPHELD_REVIEW_REMOVED',
        summary: `Chấp thuận kháng cáo & Tự động gỡ đánh giá sai sự thật: ${reasonSummary}.`,
        botReplyMessage: `KẾT LUẬN ĐỐI CHIẾU — CHẤP THUẬN KHÁNG CÁO & KHÔI PHỤC UY TÍN:\nBiên bản Phòng #${facts.roomCode}: ${reasonSummary}.\n\nHệ thống đã tự động gỡ bỏ đánh giá ${review.starRating} sao không đúng sự thật và khôi phục 100% chỉ số đánh giá cho tài khoản của bạn.`,
      };
    }

    // 3. Thử tham vấn thêm Model AI (nếu còn hoạt động) cho các diễn đạt ẩn ý phức tạp, nhưng khoá chặt bằng luật chống bịa đặt!
    try {
      const cfg = loadAiConfigFromEnv();
      if (cfg.apiKey || cfg.provider === 'openai-compatible') {
        const model = createConfiguredLanguageModel(cfg);
        const aiRes = await generateText({
          model,
          temperature: 0.1,
          maxOutputTokens: 320,
          system:
            'Bạn là Trọng tài AI công tâm của PactVault. CHỈ trả về JSON {"verdict":"REMOVE"|"BADGE"|"KEEP","reason":"..."}. CHỈ chọn REMOVE nếu nội dung đánh giá của khách MÂU THUẪN TRỰC TIẾP với FACTS từ DB hoặc là trả đũa đòi làm miễn phí ngoài hợp đồng. Nếu khách chỉ nhận xét gu thẩm mỹ chủ quan lịch sự trên đơn giao đúng hạn, chọn BADGE.',
          prompt: `FACTS_DB=${JSON.stringify(facts)}\nREVIEW_STARS=${review.starRating}\nREVIEW_TEXT="${review.commentText}"\nAPPEAL_CHAT=${JSON.stringify(transcript.map((t) => `${t.role}: ${t.content}`))}`,
        });
        const match = aiRes.text.match(/\{[\s\S]*\}/);
        if (match) {
          const parsed = JSON.parse(match[0]);
          if (
            parsed.verdict === 'REMOVE' &&
            facts.wasDeliveredOnTime &&
            facts.clientExplicitlyAcceptedPreview &&
            review.starRating <= 2
          ) {
            return {
              status: 'UPHELD_REVIEW_REMOVED',
              summary: `Chấp thuận kháng cáo (Phân tích ngữ nghĩa AI đối chiếu DB): ${String(parsed.reason || '').slice(0, 280)}`,
              botReplyMessage: `⚖️ PHÁN QUYẾT TRỌNG TÀI @bot — CHẤP THUẬN KHÁNG CÁO:\n${parsed.reason}\n\n✅ Hệ thống đã tự động gỡ bỏ đánh giá sai lệch và khôi phục 100% chỉ số Uy tín cho bạn.`,
            };
          }
        }
      }
    } catch (e: any) {
      this.logger.debug(`AI arbitration enrichment skipped: ${e?.message || e}`);
    }

    // 4. Cảm quan thẩm mỹ chủ quan hợp lệ trên đơn hàng giao đúng cam kết -> Giữ minh bạch nhưng gắn Huy hiệu Xác thực Bảo vệ Freelancer!
    if (facts.wasDeliveredOnTime && facts.clientExplicitlyAcceptedPreview) {
      return {
        status: 'PARTIAL_BADGE_ATTACHED',
        summary:
          'Nhận xét thuộc cảm quan thẩm mỹ chủ quan (không chứa thông tin vu khống sai dữ liệu). Giữ minh bạch nhưng gắn Huy hiệu Hệ thống Xác thực Giao đúng hạn & Đủ cam kết bên dưới đánh giá.',
        botReplyMessage: `⚖️ PHÁN QUYẾT TRỌNG TÀI @bot — BẢO VỆ HAI CHIỀU:\nNội dung nhận xét của khách hàng mang tính cảm nhận thẩm mỹ chủ quan, không chứa cáo buộc sai sự thật nên hệ thống không xóa để giữ sự trung thực của nền tảng.\n\n🛡️ Tuy nhiên, vì dữ liệu chứng minh bạn đã làm rất trách nhiệm, @bot đã đính kèm nhãn bảo vệ **"✓ Hệ thống xác thực: Dự án bàn giao đúng hạn, đủ tệp cam kết & đã qua cổng nghiệm thu"** ngay dưới đánh giá này để mọi khách hàng sau đều thấy rõ uy tín của bạn!`,
      };
    }

    return {
      status: 'REJECTED_REVIEW_KEPT',
      summary: 'Không phát hiện mâu thuẫn dữ liệu để gỡ bỏ đánh giá.',
      botReplyMessage:
        '⚖️ Trọng tài @bot chưa tìm thấy bằng chứng mâu thuẫn dữ liệu khách quan để gỡ bỏ đánh giá này. Bạn có thể gửi phản hồi công khai lịch sự ngay bên dưới đánh giá.',
    };
  }
}
