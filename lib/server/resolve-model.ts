/**
 * Shared model resolution utilities for API routes.
 * 用于API路由的共享模型解析工具。
 *
 * Extracts the repeated parseModelString → resolveApiKey → resolveBaseUrl →
 * 将重复的 parseModelString → resolveApiKey → resolveBaseUrl →
 * resolveProxy → getModel boilerplate into a single call.
 * resolveProxy → getModel 样板代码提取为单个调用。
 */

import type { NextRequest } from 'next/server';
import { getModel, parseModelString, type ModelWithInfo } from '@/lib/ai/providers';
import { resolveApiKey, resolveBaseUrl, resolveProxy } from '@/lib/server/provider-config';
import { validateUrlForSSRF } from '@/lib/server/ssrf-guard';

export interface ResolvedModel extends ModelWithInfo {
  /** Original model string (e.g. "openai/gpt-4o-mini") */ // 原始模型字符串（例如 "openai/gpt-4o-mini"）
  modelString: string;
  /** Resolved provider ID (e.g. "openai", "ollama") */ // 解析后的提供商ID（例如 "openai", "ollama"）
  providerId: string;
  /** Effective API key after server-side fallback resolution */ // 服务器端回退解析后的有效API密钥
  apiKey: string;
}

/**
 * Resolve a language model from explicit parameters.
 * 从显式参数解析语言模型。
 *
 * Use this when model config comes from the request body.
 * 当模型配置来自请求体时使用此函数。
 */
export function resolveModel(params: {
  modelString?: string;
  apiKey?: string;
  baseUrl?: string;
  providerType?: string;
}): ResolvedModel {
  const modelString = params.modelString || process.env.DEFAULT_MODEL || 'gpt-4o-mini';
  const { providerId, modelId } = parseModelString(modelString);

  // SSRF validation applies only to client-supplied base URLs.
  // SSRF验证仅适用于客户端提供的base URL。
  // Server-configured URLs (e.g. OLLAMA_BASE_URL from env/YAML) flow through
  // 服务器配置的URL（例如来自env/YAML的OLLAMA_BASE_URL）通过
  // resolveBaseUrl() and bypass this check — they're trusted by the operator.
  // resolveBaseUrl()并绕过此检查——它们由操作员信任。
  const clientBaseUrl = params.baseUrl || undefined;
  if (clientBaseUrl && process.env.NODE_ENV === 'production') {
    const ssrfError = validateUrlForSSRF(clientBaseUrl);
    if (ssrfError) {
      throw new Error(ssrfError);
    }
  }

  const apiKey = clientBaseUrl
    ? params.apiKey || ''
    : resolveApiKey(providerId, params.apiKey || '');
  const baseUrl = clientBaseUrl ? clientBaseUrl : resolveBaseUrl(providerId, params.baseUrl);
  const proxy = resolveProxy(providerId);
  const { model, modelInfo } = getModel({
    providerId,
    modelId,
    apiKey,
    baseUrl,
    proxy,
    providerType: params.providerType as 'openai' | 'anthropic' | 'google' | undefined,
  });

  return { model, modelInfo, modelString, providerId, apiKey };
}

/**
 * Resolve a language model from standard request headers.
 * 从标准请求头解析语言模型。
 *
 * Reads: x-model, x-api-key, x-base-url, x-provider-type
 * 读取：x-model, x-api-key, x-base-url, x-provider-type
 * Note: requiresApiKey is derived server-side from the provider registry,
 * 注意：requiresApiKey是从提供商注册表在服务器端派生的，
 * never from client headers, to prevent auth bypass.
 * 永不从客户端头派生，以防止认证绕过。
 */
export function resolveModelFromHeaders(req: NextRequest): ResolvedModel {
  return resolveModel({
    modelString: req.headers.get('x-model') || undefined,
    apiKey: req.headers.get('x-api-key') || undefined,
    baseUrl: req.headers.get('x-base-url') || undefined,
    providerType: req.headers.get('x-provider-type') || undefined,
  });
}
