/**
 * Unified LLM Call Layer
 * 统一的 LLM 调用层
 *
 * All LLM interactions should go through callLLM / streamLLM.
 * 所有 LLM 交互都应通过 callLLM / streamLLM 进行。
 */

import { generateText, streamText } from 'ai';
import type { GenerateTextResult, StreamTextResult } from 'ai';
import { createLogger } from '@/lib/logger';
import { PROVIDERS } from './providers';
import { thinkingContext } from './thinking-context';
import type { ProviderType, ThinkingCapability, ThinkingConfig } from '@/lib/types/provider';
const log = createLogger('LLM');

// Re-export for external use
// 供外部使用重新导出
export type { ThinkingConfig } from '@/lib/types/provider';

// Re-export the parameter types accepted by AI SDK
// 重新导出 AI SDK 接受的参数类型
type GenerateTextParams = Parameters<typeof generateText>[0];
type StreamTextParams = Parameters<typeof streamText>[0];

function _extractRequestInfo(params: GenerateTextParams | StreamTextParams) {
  const tools = params.tools ? Object.keys(params.tools as Record<string, unknown>) : undefined;

  const p = params as Record<string, unknown>;
  return {
    system: p.system as string | undefined,
    prompt: p.prompt as string | undefined,
    messages: p.messages as unknown[] | undefined,
    tools,
    maxOutputTokens: p.maxOutputTokens as number | undefined,
  };
}

function getModelId(params: GenerateTextParams | StreamTextParams): string {
  const m = params.model;
  if (typeof m === 'string') return m;
  if (m && typeof m === 'object' && 'modelId' in m) return (m as { modelId: string }).modelId;
  return 'unknown';
}

// ---------------------------------------------------------------------------
// Thinking / Reasoning Adapter
// 思考/推理适配器
//
// Builds a lookup table from PROVIDERS at module load time, then uses it to
// map a unified ThinkingConfig into provider-specific providerOptions.
// 在模块加载时从 PROVIDERS 构建查找表，然后使用它将统一的 ThinkingConfig
// 映射到特定于 provider 的 providerOptions。
// Currently handles: openai (native), anthropic (native), google (native).
// 当前处理: openai (原生), anthropic (原生), google (原生)。
// OpenAI-compatible providers (DeepSeek, Qwen, Kimi, GLM, etc.) are NOT
// handled — their vendor-specific thinking params can't be reliably passed
// OpenAI 兼容 providers (DeepSeek, Qwen, Kimi, GLM 等) 未被处理 —— 它们特定于供应商的
// thinking 参数无法通过 Vercel AI SDK 的 createOpenAI 可靠传递
// through Vercel AI SDK's createOpenAI.
// ---------------------------------------------------------------------------

interface ModelThinkingInfo {
  providerType: ProviderType;
  thinking?: ThinkingCapability;
}

/** Model ID → provider type + thinking capability (built once at module load)
 * 模型 ID → provider 类型 + 思考能力（在模块加载时构建一次） */
const MODEL_THINKING_MAP: Map<string, ModelThinkingInfo> = (() => {
  const map = new Map<string, ModelThinkingInfo>();
  for (const provider of Object.values(PROVIDERS)) {
    for (const model of provider.models) {
      map.set(model.id, {
        providerType: provider.type,
        thinking: model.capabilities?.thinking,
      });
    }
  }
  return map;
})();

/** Global thinking override from environment variable
 * 来自环境变量的全局思考覆盖 */
function getGlobalThinkingConfig(): ThinkingConfig | undefined {
  if (process.env.LLM_THINKING_DISABLED === 'true') {
    return { enabled: false };
  }
  return undefined;
}

type ProviderOptions = Record<string, Record<string, unknown>>;

/**
 * Build providerOptions to disable thinking, using the lowest possible
 * intensity for models that cannot be fully turned off.
 * 构建 providerOptions 以禁用思考，对于无法完全关闭的模型，使用尽可能低的强度。
 */
function buildDisableThinking(
  modelId: string,
  providerType: ProviderType,
  _thinking: ThinkingCapability,
): ProviderOptions | undefined {
  switch (providerType) {
    case 'openai': {
      // GPT-5.1/5.2: support effort=none (fully off)
      // GPT-5/mini/nano: lowest is minimal
      // o-series: lowest is low
      // GPT-5.1/5.2: 支持 effort=none（完全关闭）
      // GPT-5/mini/nano: 最低是 minimal
      // o 系列: 最低是 low
      let effort: string;
      if (modelId.startsWith('gpt-5.')) {
        effort = 'none';
      } else if (modelId.startsWith('gpt-5')) {
        effort = 'minimal';
      } else if (modelId.startsWith('o')) {
        effort = 'low';
      } else {
        // Non-thinking OpenAI models (gpt-4o etc.) — no injection needed
        // 非思考型 OpenAI 模型（如 gpt-4o 等）— 无需注入
        return undefined;
      }
      if (!_thinking.toggleable && effort !== 'none') {
        log.info(
          `[thinking-adapter] Model ${modelId} cannot fully disable thinking, using effort=${effort}`,
        );
      }
      return { openai: { reasoningEffort: effort } };
    }

    case 'anthropic':
      // All Claude models support type=disabled
      // 所有 Claude 模型都支持 type=disabled
      return { anthropic: { thinking: { type: 'disabled' } } };

    case 'google': {
      // Gemini 3.x: uses thinkingLevel (cannot fully disable)
      // Gemini 2.5 Flash/Flash-Lite: uses thinkingBudget=0 (fully off)
      // Gemini 2.5 Pro: minimum thinkingBudget=128 (cannot fully disable)
      // Gemini 3.x: 使用 thinkingLevel（无法完全禁用）
      // Gemini 2.5 Flash/Flash-Lite: 使用 thinkingBudget=0（完全关闭）
      // Gemini 2.5 Pro: 最小 thinkingBudget=128（无法完全禁用）
      if (modelId.startsWith('gemini-3')) {
        const level = modelId.includes('flash') ? 'minimal' : 'low';
        log.info(
          `[thinking-adapter] Model ${modelId} cannot fully disable thinking, using thinkingLevel=${level}`,
        );
        return { google: { thinkingConfig: { thinkingLevel: level } } };
      }
      if (modelId === 'gemini-2.5-pro') {
        log.info(
          `[thinking-adapter] Model ${modelId} cannot fully disable thinking, using thinkingBudget=128`,
        );
        return { google: { thinkingConfig: { thinkingBudget: 128 } } };
      }
      // gemini-2.5-flash / flash-lite: can fully disable
      // gemini-2.5-flash / flash-lite: 可以完全禁用
      return { google: { thinkingConfig: { thinkingBudget: 0 } } };
    }

    default:
      return undefined;
  }
}

/**
 * Build providerOptions to enable thinking, optionally with a budget hint.
 * 构建 providerOptions 以启用思考，可选地带budget提示。
 */
function buildEnableThinking(
  modelId: string,
  providerType: ProviderType,
  _thinking: ThinkingCapability,
  budgetTokens?: number,
): ProviderOptions | undefined {
  switch (providerType) {
    case 'openai':
      // OpenAI uses discrete effort levels, no token-based budget.
      // Don't inject anything — let the model use its default effort.
      // OpenAI 使用离散的努力级别，没有基于 token 的 budget。
      // 不注入任何内容 — 让模型使用其默认的努力级别。
      return undefined;

    case 'anthropic': {
      // 4.6 models: prefer adaptive (model decides depth automatically)
      // 4.5 models: require explicit budget
      // 4.6 模型: 优先使用 adaptive（模型自动决定深度）
      // 4.5 模型: 需要显式的 budget
      if (modelId.includes('4-6')) {
        if (budgetTokens !== undefined) {
          return { anthropic: { thinking: { type: 'enabled', budgetTokens } } };
        }
        return { anthropic: { thinking: { type: 'adaptive' } } };
      }
      // Sonnet 4.5 / Haiku 4.5: must use enabled + budgetTokens
      // Sonnet 4.5 / Haiku 4.5: 必须使用 enabled + budgetTokens
      const budget = budgetTokens ?? 10240; // sensible default 合理的默认值
      return {
        anthropic: {
          thinking: { type: 'enabled', budgetTokens: Math.max(1024, budget) },
        },
      };
    }

    case 'google': {
      // Gemini 3.x: uses thinkingLevel (no numeric budget)
      // Gemini 3.x: 使用 thinkingLevel（无数字 budget）
      if (modelId.startsWith('gemini-3')) {
        return { google: { thinkingConfig: { thinkingLevel: 'high' } } };
      }
      // Gemini 2.5: uses thinkingBudget
      // Gemini 2.5: 使用 thinkingBudget
      if (budgetTokens !== undefined) {
        const min = modelId === 'gemini-2.5-pro' ? 128 : 0;
        return {
          google: {
            thinkingConfig: {
              thinkingBudget: Math.max(min, Math.min(24576, budgetTokens)),
            },
          },
        };
      }
      // No budget specified — let model use dynamic default
      // 未指定 budget — 让模型使用动态默认值
      return undefined;
    }

    default:
      return undefined;
  }
}

/**
 * Map a unified ThinkingConfig to provider-specific providerOptions.
 * 将统一的 ThinkingConfig 映射到特定于 provider 的 providerOptions。
 */
function buildThinkingProviderOptions(
  modelId: string,
  config: ThinkingConfig,
): ProviderOptions | undefined {
  const info = MODEL_THINKING_MAP.get(modelId);
  if (!info?.thinking) return undefined; // model has no thinking capability 模型没有思考能力

  if (config.enabled === undefined) return undefined; // use model default 使用模型默认值

  if (config.enabled === false) {
    return buildDisableThinking(modelId, info.providerType, info.thinking);
  }

  // enabled === true
  return buildEnableThinking(modelId, info.providerType, info.thinking, config.budgetTokens);
}

/**
 * Default providerOptions for specific models (fallback when no ThinkingConfig is provided).
 * 特定模型的默认 providerOptions（当未提供 ThinkingConfig 时的回退）。
 * Gemini 3.x models use thinkingLevel instead of thinkingBudget.
 * Gemini 3.x 模型使用 thinkingLevel 而不是 thinkingBudget。
 */
function getDefaultProviderOptions(modelId: string): ProviderOptions | undefined {
  if (modelId === 'gemini-3.1-pro-preview') {
    return { google: { thinkingConfig: { thinkingLevel: 'high' } } };
  }
  return undefined;
}

/**
 * Inject provider-specific thinking options into LLM call params.
 * 将特定于 provider 的 thinking 选项注入到 LLM 调用参数中。
 *
 * For native providers (OpenAI/Anthropic/Google), this sets providerOptions.
 * 对于原生 providers (OpenAI/Anthropic/Google)，这会设置 providerOptions。
 * For OpenAI-compatible providers, providerOptions won't work (stripped by
 * 对于 OpenAI 兼容 providers，providerOptions 不会起作用（被 zod schema 剥离）—
 * zod schema) — those are handled by the custom fetch wrapper via thinkingContext.
 * 这些通过自定义 fetch wrapper 通过 thinkingContext 处理。
 *
 * Priority: caller's providerOptions > ThinkingConfig > model defaults
 * 优先级: 调用者的 providerOptions > ThinkingConfig > 模型默认值
 */
function injectProviderOptions<T extends GenerateTextParams | StreamTextParams>(
  params: T,
  thinking?: ThinkingConfig,
): T {
  if ((params as Record<string, unknown>).providerOptions) return params; // caller explicitly set providerOptions 调用者显式设置了 providerOptions

  const modelId = getModelId(params);

  if (thinking) {
    const opts = buildThinkingProviderOptions(modelId, thinking);
    if (opts) return { ...params, providerOptions: opts };
  }

  // No thinking config — use model defaults (backward compat)
  // 没有 thinking 配置 — 使用模型默认值（向后兼容）
  const defaults = getDefaultProviderOptions(modelId);
  if (defaults) return { ...params, providerOptions: defaults };

  return params;
}

/**
 * Options for LLM call retry on validation failure.
 * 验证失败时 LLM 调用重试的选项。
 * This is separate from the AI SDK's built-in maxRetries (which handles network/5xx errors).
 * 这与 AI SDK 内置的 maxRetries（处理网络/5xx 错误）是分开的。
 */
export interface LLMRetryOptions {
  /** Max retry attempts when validate() fails or the response is empty (default: 0 = no retry)
   * 当 validate() 失败或响应为空时的最大重试次数（默认: 0 = 不重试） */
  retries?: number;
  /** Custom validation function. Return true to accept the result, false to retry.
   *  自定义验证函数。返回 true 接受结果，false 重新尝试。
   *  Default: checks that response text is non-empty.
   *  默认: 检查响应文本非空。 */
  validate?: (text: string) => boolean;
}

const DEFAULT_VALIDATE = (text: string) => text.trim().length > 0;

/**
 * Unified wrapper around `generateText`.
 * 围绕 `generateText` 的统一包装器。
 *
 * @param params - Same parameters as AI SDK's `generateText`
 * @param params - 与 AI SDK 的 `generateText` 相同的参数
 * @param source - A short label for log grouping (e.g. 'scene-stream', 'pbl-chat')
 * @param source - 用于日志分组的短标签（例如 'scene-stream', 'pbl-chat'）
 * @param retryOptions - Optional retry-on-validation-failure settings
 * @param retryOptions - 可选的重试验证失败设置
 * @param thinking - Optional per-call thinking config (overrides global LLM_THINKING_DISABLED)
 * @param thinking - 可选的每次调用的 thinking 配置（覆盖全局 LLM_THINKING_DISABLED）
 */
export async function callLLM<T extends GenerateTextParams>(
  params: T,
  source: string,
  retryOptions?: LLMRetryOptions,
  thinking?: ThinkingConfig,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
): Promise<GenerateTextResult<any, any>> {
  const maxAttempts = (retryOptions?.retries ?? 0) + 1;
  const validate = retryOptions?.validate ?? (maxAttempts > 1 ? DEFAULT_VALIDATE : undefined);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let lastResult: GenerateTextResult<any, any> | undefined;
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      // Resolve effective thinking config: per-call > global env > undefined
      // 解析有效的 thinking 配置: 每次调用 > 全局环境 > undefined
      const effectiveThinking = thinking ?? getGlobalThinkingConfig();
      const injectedParams = injectProviderOptions(params, effectiveThinking);

      // Wrap in thinkingContext so the custom fetch wrapper in providers.ts
      // can read the config and inject vendor-specific body params for
      // OpenAI-compatible providers.
      // 包装在 thinkingContext 中，以便 providers.ts 中的自定义 fetch wrapper
      // 可以读取配置并为 OpenAI 兼容 providers 注入特定于供应商的 body 参数。
      const result = await thinkingContext.run(effectiveThinking, () =>
        generateText(injectedParams),
      );

      // Validate result (only when retries are configured)
      // 验证结果（仅在配置了重试时）
      if (validate && !validate(result.text)) {
        log.warn(
          `[${source}] Validation failed (attempt ${attempt}/${maxAttempts}), ${attempt < maxAttempts ? 'retrying...' : 'giving up'}`,
        );
        lastResult = result;
        continue;
      }

      return result;
    } catch (error) {
      lastError = error;

      if (attempt < maxAttempts) {
        log.warn(`[${source}] Call failed (attempt ${attempt}/${maxAttempts}), retrying...`, error);
        continue;
      }
    }
  }

  // All attempts exhausted — return last result or throw last error
  // 所有尝试都用尽 — 返回最后一个结果或抛出最后一个错误
  if (lastResult) return lastResult;
  throw lastError;
}

/**
 * Unified wrapper around `streamText`.
 * 围绕 `streamText` 的统一包装器。
 *
 * Returns the same StreamTextResult.
 * 返回相同的 StreamTextResult。
 *
 * @param params - Same parameters as AI SDK's `streamText`
 * @param params - 与 AI SDK 的 `streamText` 相同的参数
 * @param source - A short label for log grouping
 * @param source - 用于日志分组的短标签
 * @param thinking - Optional per-call thinking config (overrides global LLM_THINKING_DISABLED)
 * @param thinking - 可选的每次调用的 thinking 配置（覆盖全局 LLM_THINKING_DISABLED）
 */
export function streamLLM<T extends StreamTextParams>(
  params: T,
  source: string,
  thinking?: ThinkingConfig,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
): StreamTextResult<any, any> {
  // Resolve effective thinking config and wrap in thinkingContext
  // 解析有效的 thinking 配置并包装在 thinkingContext 中
  const effectiveThinking = thinking ?? getGlobalThinkingConfig();
  const injectedParams = injectProviderOptions(params, effectiveThinking);
  const result = thinkingContext.run(effectiveThinking, () => streamText(injectedParams));

  return result;
}
