/**
 * PDF parsing result types
 * Extended to support advanced features from providers like MinerU
 * PDF解析结果类型
 * 扩展支持来自MinerU等提供商的高级功能
 */

/**
 * Parsed PDF content with text and images
 * 解析后的PDF内容，包含文本和图片
 */
export interface ParsedPdfContent {
  /** Extracted text content from the PDF 从PDF中提取的文本内容 */
  text: string;

  /** Array of images as base64 data URLs 作为base64数据URL的图片数组 */
  images: string[];

  /** Extracted tables (MinerU feature) 提取的表格（MinerU功能） */
  tables?: Array<{
    page: number;
    data: string[][];
    caption?: string;
  }>;

  /** Extracted formulas (MinerU feature) 提取的公式（MinerU功能） */
  formulas?: Array<{
    page: number;
    latex: string;
    position?: { x: number; y: number; width: number; height: number };
  }>;

  /** Layout analysis (MinerU feature) 布局分析（MinerU功能） */
  layout?: Array<{
    page: number;
    type: 'title' | 'text' | 'image' | 'table' | 'formula';
    content: string;
    position?: { x: number; y: number; width: number; height: number };
  }>;

  /** Metadata about the PDF 关于PDF的元数据 */
  metadata?: {
    fileName?: string;
    fileSize?: number;
    pageCount: number;
    parser?: string; // 'unpdf' | 'mineru'
    processingTime?: number;
    taskId?: string; // MinerU task ID
    /** Image ID to base64 URL mapping (used in generation pipeline) 图像ID到base64 URL的映射（用于生成流程） */
    imageMapping?: Record<string, string>; // e.g., { "img_1": "data:image/png;base64,..." }
    /** PdfImage array with page numbers (used in generation pipeline) 带页码的PdfImage数组（用于生成流程） */
    pdfImages?: Array<{
      id: string;
      src: string;
      pageNumber: number;
      description?: string;
      width?: number;
      height?: number;
    }>;
    [key: string]: unknown;
  };
}

/**
 * Request parameters for PDF parsing
 * PDF解析的请求参数
 */
export interface ParsePdfRequest {
  /** PDF file to parse 要解析的PDF文件 */
  pdf: File;
}

/**
 * Response from PDF parsing API
 * PDF解析API的响应
 */
export interface ParsePdfResponse {
  success: boolean;
  data?: ParsedPdfContent;
  error?: string;
}
