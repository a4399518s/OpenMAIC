import type { ProviderId, ModelInfo, ProviderType } from '@/lib/types/provider';

export type SettingsSection =
  | 'general'
  | 'providers'
  | 'agents'
  | 'tts'
  | 'asr'
  | 'pdf'
  | 'image'
  | 'video'
  | 'web-search';

/**
 * Unified provider configuration stored in JSON format
 * Stores all provider-specific settings and metadata in one object
 * Both built-in and custom providers use the same structure
 * 以JSON格式存储的统一提供商配置
 * 将所有提供商特定的设置和元数据存储在一个对象中
 * 内置和自定义提供商使用相同的结构
 */
export interface ProviderSettings {
  // Configuration 配置
  apiKey: string;
  baseUrl: string;
  models: ModelInfo[]; // All models (user can edit/delete any) 所有模型（用户可以编辑/删除任何模型）

  // Metadata (same for built-in and custom providers) 元数据（内置和自定义提供商相同）
  name: string;
  type: ProviderType;
  defaultBaseUrl?: string;
  icon?: string;
  requiresApiKey: boolean;
  isBuiltIn: boolean; // true for built-in providers, false for custom 内置提供商为true，自定义为false

  // Server-side configuration (set by fetchServerProviders) 服务端配置（由fetchServerProviders设置）
  isServerConfigured?: boolean; // Server has API key for this provider 服务端有此提供商的API密钥
  serverModels?: string[]; // Server-restricted model list (if set) 服务端限制的模型列表（如果设置）
  serverBaseUrl?: string; // Server-provided base URL override 服务端提供的base URL覆盖
}

/**
 * Provider configurations storage format
 * Key: providerId, Value: ProviderSettings
 * 提供商配置存储格式
 * 键：providerId，值：ProviderSettings
 */
export type ProvidersConfig = Record<ProviderId, ProviderSettings>;

export interface EditingModel {
  providerId: ProviderId;
  modelIndex: number | null; // null for new model 新模型为null
  model: ModelInfo;
}
