import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { createOpenAICompatible } from '@ai-sdk/openai-compatible';
import type { LanguageModel } from 'ai';

export type SupportedAiProvider = 'google' | 'openai-compatible';

export interface AiRuntimeConfig {
  provider: SupportedAiProvider;
  baseUrl: string;
  modelId: string;
  apiKey: string;
  timeoutMs: number;
  maxOutputTokens: number;
  temperature: number;
  maxRetries: number;
  maxInputChars: number;
  rateLimitPerMinute: number;
}

export function loadAiConfigFromEnv(): AiRuntimeConfig {
  const rawProvider = (process.env.AI_PROVIDER || 'openai-compatible')
    .trim()
    .toLowerCase();
  const provider: SupportedAiProvider =
    rawProvider === 'google' ? 'google' : 'openai-compatible';

  const defaultBaseUrl =
    provider === 'google'
      ? 'https://generativelanguage.googleapis.com/v1beta'
      : 'http://localhost:20128/v1';

  return {
    provider,
    baseUrl: (process.env.AI_BASE_URL || defaultBaseUrl).trim(),
    modelId: (process.env.AI_MODEL || 'oc/deepseek-v4.1-flash-free').trim(),
    apiKey: (process.env.AI_API_KEY || '').trim(),
    timeoutMs: Math.max(3000, parseInt(process.env.AI_TIMEOUT_MS || '30000', 10)),
    maxOutputTokens: Math.max(
      512,
      parseInt(process.env.AI_MAX_OUTPUT_TOKENS || '2500', 10),
    ),
    temperature: Math.min(
      1,
      Math.max(0, parseFloat(process.env.AI_TEMPERATURE || '0.15')),
    ),
    maxRetries: Math.max(0, parseInt(process.env.AI_MAX_RETRIES || '1', 10)),
    maxInputChars: Math.max(
      300,
      parseInt(process.env.AI_MAX_INPUT_CHARS || '4000', 10),
    ),
    rateLimitPerMinute: Math.max(
      3,
      parseInt(process.env.AI_RATE_LIMIT_PER_MINUTE || '30', 10),
    ),
  };
}

export function createConfiguredLanguageModel(
  cfg: AiRuntimeConfig,
): LanguageModel | null {
  if (!cfg.apiKey) {
    return null;
  }

  if (cfg.provider === 'google') {
    const googleProvider = createGoogleGenerativeAI({
      apiKey: cfg.apiKey,
      baseURL: cfg.baseUrl,
    });
    return googleProvider(cfg.modelId);
  }

  const compatProvider = createOpenAICompatible({
    name: 'keochuan-ai-endpoint',
    apiKey: cfg.apiKey,
    baseURL: cfg.baseUrl,
  });
  return compatProvider.chatModel(cfg.modelId);
}

export function getPublicAiConfigSummary() {
  const cfg = loadAiConfigFromEnv();
  return {
    sdk: 'Vercel AI SDK (ai@7.x)',
    provider: cfg.provider,
    endpoint: cfg.baseUrl,
    model: cfg.modelId,
    isCloudKeyConfigured: Boolean(cfg.apiKey),
    limits: {
      timeoutMs: cfg.timeoutMs,
      maxOutputTokens: cfg.maxOutputTokens,
      temperature: cfg.temperature,
      maxRetries: cfg.maxRetries,
      maxInputChars: cfg.maxInputChars,
      rateLimitPerMinute: cfg.rateLimitPerMinute,
    },
    isolationPolicy: 'STRICT_DEAL_ID_WHITELIST_NO_CROSS_ROOM_MEMORY',
  };
}
