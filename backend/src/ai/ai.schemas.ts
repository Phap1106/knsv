import { z } from 'zod';

const boundedString = (minLen: number, maxLen: number) =>
  z
    .string()
    .transform((s) => s.trim().slice(0, maxLen))
    .pipe(z.string().min(minLen).max(maxLen));

export const ExtractedDealZodSchema = z.object({
  title: boundedString(3, 200),
  clientName: boundedString(2, 100),
  deliverables: z
    .array(boundedString(3, 350))
    .transform((arr) => arr.slice(0, 12))
    .pipe(z.array(z.string()).min(1)),
  outOfScope: z
    .array(boundedString(3, 350))
    .transform((arr) => arr.slice(0, 10))
    .pipe(z.array(z.string()).min(1)),
  baseAmount: z.number().int().min(1000).max(5_000_000_000),
  depositAmount: z.number().int().min(0).max(5_000_000_000),
  maxFreeRevisions: z.number().int().min(0).max(30),
  extraRevisionFee: z.number().int().min(0).max(100_000_000),
  deadlineDays: z.number().int().min(1).max(365),
});

export type ExtractedDealSchemaType = z.infer<typeof ExtractedDealZodSchema>;

export const ScopeGuardrailZodSchema = z.object({
  aiVerdict: z.enum(['IN_SCOPE', 'REVISION_LIMIT_EXCEEDED', 'OUT_OF_SCOPE']),
  aiReason: boundedString(6, 1500),
  requestedItemSummary: boundedString(4, 240),
  suggestedFee: z.number().int().min(0).max(500_000_000),
  politeReplySoft: boundedString(15, 2000),
  politeReplyPro: boundedString(15, 2000),
});

export type ScopeGuardrailSchemaType = z.infer<typeof ScopeGuardrailZodSchema>;

export const BotMentionTriageZodSchema = z.object({
  shouldReply: z.boolean().default(true),
  intent: z.enum([
    'TASK_REQUEST',
    'CONTRACT_QA',
    'PROGRESS_REPORT',
    'DISPUTE_MEDIATION',
    'CONVERSATIONAL_HELPER',
  ]),
  taskTitle: z
    .string()
    .default('')
    .transform((s) => s.trim().slice(0, 240)),
  scopeClassification: z
    .enum(['OUT_OF_SCOPE', 'IN_SCOPE', 'REVISION_LIMIT_EXCEEDED'])
    .default('IN_SCOPE'),
  estimatedReferenceFee: z.number().int().min(0).max(500_000_000).default(0),
  analysisNote: z
    .string()
    .default('')
    .transform((s) => s.trim().slice(0, 1000)),
  botChatReply: z
    .string()
    .default('')
    .transform((s) => s.trim().slice(0, 1500)),
});

export type BotMentionTriageSchemaType = z.infer<
  typeof BotMentionTriageZodSchema
>;
