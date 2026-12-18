import {
  Injectable,
  Logger,
  ServiceUnavailableException,
  BadGatewayException,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { generateText } from 'ai';
import {
  createConfiguredLanguageModel,
  getPublicAiConfigSummary,
  loadAiConfigFromEnv,
} from './ai.config';
import {
  ExtractedDealZodSchema,
  ExtractedDealSchemaType,
  ScopeGuardrailZodSchema,
  ScopeGuardrailSchemaType,
  BotMentionTriageZodSchema,
  BotMentionTriageSchemaType,
} from './ai.schemas';
import {
  AI_SYSTEM_ROLES,
  buildBriefExtractionUserPrompt,
  buildIdScopedScopeCheckUserPrompt,
  buildBotMentionTriageUserPrompt,
} from './ai.prompts';
import {
  enforceAiRateLimit,
  IsolatedDealAiContext,
  sanitizeUntrustedAiInput,
} from './ai.guardrails';
import {
  analyzeVietnameseScopeFallback,
  parseVietnameseBriefFallback,
} from './vietnamese-slang.util';
import { User } from '../entities/user.entity';

export interface ExtractedDealDraft extends ExtractedDealSchemaType {
  engineUsed: string;
  latencyMs: number;
  tokensUsed: number;
  aiQuotaRemaining: number | null;
}

export interface ScopeCheckAnalysis extends ScopeGuardrailSchemaType {
  scopedDealId: string;
  engineUsed: string;
  latencyMs: number;
  tokensUsed: number;
  aiQuotaRemaining: number | null;
}

export interface BotMentionTriageResult extends BotMentionTriageSchemaType {
  scopedDealId: string;
  engineUsed: string;
  latencyMs: number;
  tokensUsed: number;
  aiQuotaRemaining: number | null;
}

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);

  constructor(
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
  ) {}

  getAiRuntimeStatus() {
    return getPublicAiConfigSummary();
  }

  private isPaidPlanActive(user: User): boolean {
    if (user.planTier === 'FREE') return false;
    if (!user.planExpiresAt) return true;
    return new Date(user.planExpiresAt).getTime() > Date.now();
  }

  /**
   * Kiểm tra Quota lượt dùng AI miễn phí của tài khoản trước khi gọi Model AI
   */
  private async verifyAiQuotaBeforeCall(userId: string): Promise<User> {
    const user = await this.userRepo.findOne({ where: { id: userId } });
    if (!user) {
      throw new HttpException('Không tìm thấy tài khoản', HttpStatus.UNAUTHORIZED);
    }

    if (!this.isPaidPlanActive(user) && user.aiCallsUsedCount >= user.freeAiLimit) {
      throw new HttpException(
        {
          statusCode: HttpStatus.PAYMENT_REQUIRED,
          errorCode: 'AI_QUOTA_EXCEEDED',
          message: `Tài khoản miễn phí đã sử dụng hết ${user.aiCallsUsedCount}/${user.freeAiLimit} lượt AI. Vui lòng nâng cấp gói trả phí để tiếp tục sử dụng không giới hạn.`,
          quota: {
            planTier: 'FREE',
            aiCallsUsed: user.aiCallsUsedCount,
            freeAiLimit: user.freeAiLimit,
          },
        },
        HttpStatus.PAYMENT_REQUIRED,
      );
    }
    return user;
  }

  private async incrementAiUsageAndGetRemaining(user: User): Promise<number | null> {
    user.aiCallsUsedCount = (user.aiCallsUsedCount || 0) + 1;
    await this.userRepo.save(user);
    if (this.isPaidPlanActive(user)) return null; // Unlimited
    return Math.max(0, user.freeAiLimit - user.aiCallsUsedCount);
  }

  private extractJsonObjectFromText(rawText: string): any {
    const cleaned = (rawText || '')
      .replace(/<think>[\s\S]*?<\/think>/gi, '')
      .trim();
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
      throw new BadGatewayException(
        'Model AI trả về định dạng không chứa JSON hợp lệ',
      );
    }
    const jsonCandidate = cleaned.slice(firstBrace, lastBrace + 1);
    return JSON.parse(jsonCandidate);
  }

  /**
   * BƯỚC 1: Bóc tách tin nhắn khách hàng qua Vercel AI SDK (ai@7.x) gọi trực tiếp Model thật (Không dùng Mock!)
   */
  async extractDealFromBrief(
    rawBrief: string,
    userId: string,
  ): Promise<ExtractedDealDraft> {
    const startTs = Date.now();
    const cfg = loadAiConfigFromEnv();

    const user = await this.verifyAiQuotaBeforeCall(userId);
    enforceAiRateLimit(`extract:${userId}`, cfg.rateLimitPerMinute);
    const sanitizedBrief = sanitizeUntrustedAiInput(rawBrief, cfg.maxInputChars);

    const model = createConfiguredLanguageModel(cfg);
    try {
      if (!model) {
        throw new Error('Missing configured cloud language model');
      }
      const res = await generateText({
        model,
        system: AI_SYSTEM_ROLES.BRIEF_EXTRACTOR,
        prompt: buildBriefExtractionUserPrompt(sanitizedBrief),
        maxOutputTokens: cfg.maxOutputTokens,
        temperature: cfg.temperature,
        maxRetries: cfg.maxRetries,
        timeout: { totalMs: cfg.timeoutMs },
        abortSignal: AbortSignal.timeout(cfg.timeoutMs),
      });

      const rawObj = this.extractJsonObjectFromText(res.text);
      const validated = ExtractedDealZodSchema.parse({
        ...rawObj,
        baseAmount: Math.round(Number(rawObj.baseAmount) || 500000),
        depositAmount: Math.round(Number(rawObj.depositAmount) || 0),
        maxFreeRevisions: Math.round(Number(rawObj.maxFreeRevisions ?? 2)),
        extraRevisionFee: Math.round(Number(rawObj.extraRevisionFee) || 100000),
        deadlineDays: Math.max(1, Math.round(Number(rawObj.deadlineDays) || 3)),
      });

      const aiQuotaRemaining = await this.incrementAiUsageAndGetRemaining(user);

      return {
        ...validated,
        depositAmount: Math.min(validated.depositAmount, validated.baseAmount),
        engineUsed: `${cfg.provider}/${cfg.modelId}`,
        latencyMs: Date.now() - startTs,
        tokensUsed: res.usage?.totalTokens || 0,
        aiQuotaRemaining,
      };
    } catch (err: any) {
      this.logger.warn(
        `Upstream AI extract fallback activated (${err?.message || err})`,
      );
      const fallbackParsed = ExtractedDealZodSchema.parse(
        parseVietnameseBriefFallback(sanitizedBrief),
      );
      const aiQuotaRemaining = await this.incrementAiUsageAndGetRemaining(user);
      return {
        ...fallbackParsed,
        engineUsed: 'fallback/vietnamese-colloquial-parser',
        latencyMs: Date.now() - startTs,
        tokensUsed: 0,
        aiQuotaRemaining,
      };
    }
  }

  /**
   * BƯỚC 2: Đối chiếu Phạm vi & Soạn phản hồi — Cô lập nghiêm ngặt theo đúng (deal.id + userId) trên Model AI thật!
   */
  async analyzeIsolatedDealScope(
    isolatedCtx: IsolatedDealAiContext,
    rawClientMessage: string,
    addonUrl: string,
    userId: string,
  ): Promise<ScopeCheckAnalysis> {
    const startTs = Date.now();
    const cfg = loadAiConfigFromEnv();

    const user = await this.verifyAiQuotaBeforeCall(userId);
    enforceAiRateLimit(`scope:${userId}`, cfg.rateLimitPerMinute);
    const sanitizedMsg = sanitizeUntrustedAiInput(
      rawClientMessage,
      cfg.maxInputChars,
    );

    const model = createConfiguredLanguageModel(cfg);
    try {
      if (!model) {
        throw new Error('Missing configured cloud language model');
      }
      const res = await generateText({
        model,
        system: AI_SYSTEM_ROLES.SCOPE_MEDIATOR,
        prompt: buildIdScopedScopeCheckUserPrompt(
          isolatedCtx,
          sanitizedMsg,
          addonUrl,
        ),
        maxOutputTokens: cfg.maxOutputTokens,
        temperature: cfg.temperature,
        maxRetries: cfg.maxRetries,
        timeout: { totalMs: cfg.timeoutMs },
        abortSignal: AbortSignal.timeout(cfg.timeoutMs),
      });

      const rawObj = this.extractJsonObjectFromText(res.text);
      const parsed = ScopeGuardrailZodSchema.parse({
        ...rawObj,
        suggestedFee: Math.max(0, Math.round(Number(rawObj.suggestedFee) || 0)),
      });

      const enforced = this.enforceBusinessInvariants(
        isolatedCtx,
        parsed,
        addonUrl,
      );
      const aiQuotaRemaining = await this.incrementAiUsageAndGetRemaining(user);

      return {
        ...enforced,
        scopedDealId: isolatedCtx.dealId,
        engineUsed: `${cfg.provider}/${cfg.modelId}`,
        latencyMs: Date.now() - startTs,
        tokensUsed: res.usage?.totalTokens || 0,
        aiQuotaRemaining,
      };
    } catch (err: any) {
      this.logger.warn(
        `Upstream AI scope fallback activated for room #${isolatedCtx.roomCode} (${err?.message || err})`,
      );
      const fallbackScope = ScopeGuardrailZodSchema.parse(
        analyzeVietnameseScopeFallback(isolatedCtx, sanitizedMsg),
      );
      const enforced = this.enforceBusinessInvariants(
        isolatedCtx,
        fallbackScope,
        addonUrl,
      );
      const aiQuotaRemaining = await this.incrementAiUsageAndGetRemaining(user);
      return {
        ...enforced,
        scopedDealId: isolatedCtx.dealId,
        engineUsed: 'fallback/vietnamese-colloquial-parser',
        latencyMs: Date.now() - startTs,
        tokensUsed: 0,
        aiQuotaRemaining,
      };
    }
  }

  /**
   * BƯỚC 3: PactVault Bot (@bot) tự động phân loại tin nhắn gắn thẻ @bot trong khung chat:
   * Phân biệt câu hỏi hợp đồng (CONTRACT_QA) với yêu cầu thêm Task mới (TASK_REQUEST) để đưa vào Danh sách Task chờ.
   */
  async triageBotChatMention(
    isolatedCtx: IsolatedDealAiContext,
    senderRole: 'OWNER' | 'CLIENT',
    senderName: string,
    rawPrompt: string,
    ownerUserId: string,
    technicalFileAuditNote = '',
    triggerMeta?: {
      triggerMode: 'MENTION' | 'REPLY' | 'AUTO';
      autoReason?: string | null;
      counterpartOnline?: boolean;
      structuredProjectDataJson?: string;
    },
  ): Promise<BotMentionTriageResult> {
    const startTs = Date.now();
    const cfg = loadAiConfigFromEnv();
    const isAutoMode = triggerMeta?.triggerMode === 'AUTO';

    const owner = isAutoMode
      ? await this.userRepo.findOne({ where: { id: ownerUserId } })
      : await this.verifyAiQuotaBeforeCall(ownerUserId);
    enforceAiRateLimit(`bot:${isolatedCtx.dealId}`, cfg.rateLimitPerMinute);
    const sanitizedPrompt = sanitizeUntrustedAiInput(rawPrompt, cfg.maxInputChars);

    const model = createConfiguredLanguageModel(cfg);
    if (!model) {
      throw new ServiceUnavailableException(
        'Chưa cấu hình khóa GEMINI_API_KEY trong backend/.env. Vui lòng dán khóa từ Google AI Studio vào GEMINI_API_KEY trong backend/.env.',
      );
    }

    const res = await generateText({
      model,
      system: AI_SYSTEM_ROLES.CHAT_BOT_TRIAGE,
      prompt: buildBotMentionTriageUserPrompt(
        isolatedCtx,
        senderRole,
        senderName,
        sanitizedPrompt,
        technicalFileAuditNote,
        triggerMeta,
      ),
      maxOutputTokens: cfg.maxOutputTokens,
      temperature: cfg.temperature,
      maxRetries: cfg.maxRetries,
      timeout: { totalMs: cfg.timeoutMs },
      abortSignal: AbortSignal.timeout(cfg.timeoutMs),
    });

    const rawObj = this.extractJsonObjectFromText(res.text);
    const parsed = BotMentionTriageZodSchema.parse({
      ...rawObj,
      shouldReply: isAutoMode ? Boolean(rawObj.shouldReply ?? true) : true,
      estimatedReferenceFee: Math.max(
        0,
        Math.round(Number(rawObj.estimatedReferenceFee) || 0),
      ),
    });

    const aiQuotaRemaining =
      !isAutoMode && owner && parsed.shouldReply
        ? await this.incrementAiUsageAndGetRemaining(owner)
        : null;

    return {
      ...parsed,
      scopedDealId: isolatedCtx.dealId,
      engineUsed: `${cfg.provider}/${cfg.modelId}`,
      latencyMs: Date.now() - startTs,
      tokensUsed: res.usage?.totalTokens || 0,
      aiQuotaRemaining,
    };
  }

  private enforceBusinessInvariants(
    ctx: IsolatedDealAiContext,
    rawResult: ScopeGuardrailSchemaType,
    addonUrl: string,
  ): ScopeGuardrailSchemaType {
    const result = { ...rawResult };

    if (
      result.aiVerdict === 'IN_SCOPE' &&
      ctx.usedRevisions >= ctx.maxFreeRevisions
    ) {
      result.aiVerdict = 'REVISION_LIMIT_EXCEEDED';
      result.suggestedFee = Math.max(50_000, ctx.extraRevisionFee);
      result.aiReason = `Phòng #${ctx.roomCode} đã sử dụng hết ${ctx.usedRevisions}/${ctx.maxFreeRevisions} lượt sửa miễn phí theo thỏa thuận gốc.`;
    }

    if (result.aiVerdict === 'IN_SCOPE') {
      result.suggestedFee = 0;
    } else {
      if (result.suggestedFee <= 0) {
        result.suggestedFee = Math.max(50_000, ctx.extraRevisionFee);
      }
      if (!result.politeReplySoft.includes(addonUrl)) {
        result.politeReplySoft = `${result.politeReplySoft.trim()} Link xác nhận phụ lục: ${addonUrl}`;
      }
      if (!result.politeReplyPro.includes(addonUrl)) {
        result.politeReplyPro = `${result.politeReplyPro.trim()} Xác nhận tại: ${addonUrl}`;
      }
    }

    return result;
  }
}
