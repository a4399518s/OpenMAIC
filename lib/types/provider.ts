/**
 * AI Provider Type Definitions
 * AI提供商类型定义
 */

/**
 * Built-in provider IDs
 * 内置提供商ID
 */
export type BuiltInProviderId =
  | 'openai'
  | 'anthropic'
  | 'google'
  | 'deepseek'
  | 'qwen'
  | 'kimi'
  | 'minimax'
  | 'glm'
  | 'siliconflow'
  | 'doubao'
  | 'grok'
  | 'ollama';

/**
 * Provider ID (built-in or custom)
 * For custom providers, use string literals prefixed with "custom-"
 * 提供商ID（内置或自定义）
 * 对于自定义提供商，请使用以"custom-"为前缀的字符串字面量
 */
export type ProviderId = BuiltInProviderId | `custom-${string}`;

/**
 * Provider API types
 * 提供商API类型
 */
export type ProviderType = 'openai' | 'anthropic' | 'google';

/**
 * Describes a model's thinking/reasoning API control capability.
 * Models without thinking support simply omit this field from capabilities.
 * 描述模型的思考/推理API控制能力
 * 不支持思考的模型只需从capabilities中省略此字段
 */
export interface ThinkingCapability {
  /** Can thinking be fully disabled via API? 思考是否可以通过API完全禁用？ */
  toggleable: boolean;
  /** Can thinking budget/effort intensity be adjusted? 思考预算/强度是否可以调整？ */
  budgetAdjustable: boolean;
  /** Is thinking enabled by default (when no config is passed)? 思考是否默认启用（当未传递配置时）？ */
  defaultEnabled: boolean;
}

/**
 * Unified thinking configuration for LLM calls.
 * The adapter maps this to provider-specific providerOptions.
 * LLM调用的统一思考配置
 * 适配器将其映射到提供商特定的providerOptions
 */
export interface ThinkingConfig {
  /**
   * Whether thinking should be enabled.
   * - true: enable (use model default or specified budget)
   * - false: disable (adapter uses best-effort for non-toggleable models)
   * - undefined: use model default behavior
   * 思考是否启用
   * - true: 启用（使用模型默认或指定的预算）
   * - false: 禁用（适配器对非可切换模型尽力而为）
   * - undefined: 使用模型默认行为
   */
  enabled?: boolean;
  /**
   * Budget hint in tokens. Only used when enabled=true or undefined.
   * Adapter maps to closest supported value per provider.
   * 令牌预算提示。仅在enabled=true或undefined时使用
   * 适配器映射到每个提供商最近支持的值
   */
  budgetTokens?: number;
}

/**
 * Model information
 * 模型信息
 */
export interface ModelInfo {
  id: string;
  name: string;
  contextWindow?: number;
  outputWindow?: number;
  capabilities?: {
    streaming?: boolean;
    tools?: boolean;
    vision?: boolean;
    thinking?: ThinkingCapability;
  };
}

/**
 * Provider configuration
 * 提供商配置
 */
export interface ProviderConfig {
  id: ProviderId;
  name: string;
  type: ProviderType;
  defaultBaseUrl?: string;
  requiresApiKey: boolean;
  icon?: string;
  models: ModelInfo[];
}

/**
 * Model configuration for API calls
 * API调用的模型配置
 */
export interface ModelConfig {
  providerId: ProviderId;
  modelId: string;
  apiKey: string;
  baseUrl?: string;
  proxy?: string; // Optional: HTTP proxy URL for this provider 可选：此提供商的HTTP代理URL
  providerType?: ProviderType; // Optional: for custom providers on server-side 可选：用于服务端自定义提供商
}
