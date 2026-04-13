/**
 * Provider selection validation utilities.
 * 提供商选择验证工具。
 *
 * Pure functions used by fetchServerProviders() to detect and fix
 * stale provider/model selections after server config changes.
 * fetchServerProviders() 使用的纯函数，用于检测和修复服务器配置更改后的
 * 过期提供商/模型选择
 */

export type ProviderCfgLike = {
  isServerConfigured?: boolean;
  apiKey?: string;
};

/** Check whether a provider has a usable path (server config or client key). */
/** 检查提供商是否有可用路径（服务器配置或客户端密钥） */
export function isProviderUsable(cfg: ProviderCfgLike | undefined): boolean {
  if (!cfg) return false;
  return !!cfg.isServerConfigured || !!cfg.apiKey;
}

/**
 * Validate current provider selection against updated config.
 * 根据更新的配置验证当前提供商选择。
 * Returns the current ID if still usable, otherwise the first usable
 * 如果仍然可用则返回当前ID，否则返回fallbackOrder中第一个可用的
 * provider from fallbackOrder, or defaultId if provided, or ''.
 * 提供商，或defaultId（如果提供），或 ''
 */
export function validateProvider<T extends string>(
  currentId: T | '',
  configMap: Partial<Record<T, ProviderCfgLike>>,
  fallbackOrder: T[],
  defaultId?: T,
): T | '' {
  if (!currentId) return currentId;
  if (isProviderUsable(configMap[currentId])) return currentId;

  for (const id of fallbackOrder) {
    if (isProviderUsable(configMap[id])) return id;
  }
  return defaultId ?? '';
}

/**
 * Validate current model selection against available models list.
 * 根据可用模型列表验证当前模型选择。
 * Falls back to first available model, or '' if list is empty.
 * 回退到第一个可用模型，如果列表为空则返回 ''
 */
export function validateModel(
  currentModelId: string,
  availableModels: Array<{ id: string }>,
): string {
  if (!currentModelId) return currentModelId;
  if (availableModels.some((m) => m.id === currentModelId)) return currentModelId;
  return availableModels[0]?.id ?? '';
}
