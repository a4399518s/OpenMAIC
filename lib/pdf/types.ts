/**
 * PDF Parsing Provider Type Definitions
 * PDF解析提供商类型定义
 */

/**
 * PDF Provider IDs
 * PDF提供商ID
 */
export type PDFProviderId = 'unpdf' | 'mineru';

/**
 * PDF Provider Configuration
 * PDF提供商配置
 */
export interface PDFProviderConfig {
  id: PDFProviderId;
  name: string;
  requiresApiKey: boolean;
  baseUrl?: string;
  icon?: string;
  features: string[]; // ['text', 'images', 'tables', 'formulas', 'layout-analysis', etc.] 功能列表
}

/**
 * PDF Parser Configuration for API calls
 * 用于API调用的PDF解析器配置
 */
export interface PDFParserConfig {
  providerId: PDFProviderId;
  apiKey?: string;
  baseUrl?: string;
}

// Note: ParsedPdfContent is imported from @/lib/types/pdf to avoid duplication
