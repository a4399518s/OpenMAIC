/**
 * Web Search Provider Type Definitions
 * Web Search Provider 类型定义
 */

/**
 * Web Search Provider IDs
 * Web Search Provider ID
 */
export type WebSearchProviderId = 'tavily';

/**
 * Web Search Provider Configuration
 * Web Search Provider 配置
 */
export interface WebSearchProviderConfig {
  id: WebSearchProviderId;
  name: string;
  requiresApiKey: boolean;
  defaultBaseUrl?: string;
  icon?: string;
}
