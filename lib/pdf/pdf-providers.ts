/**
 * PDF Parsing Provider Implementation
 * PDF解析提供商实现
 *
 * Factory pattern for routing PDF parsing requests to appropriate provider implementations.
 * 工厂模式，用于将PDF解析请求路由到适当的提供商实现。
 * Follows the same architecture as lib/ai/providers.ts for consistency.
 * 遵循与 lib/ai/providers.ts 相同的架构以保持一致性。
 *
 * Currently Supported Providers:
 * 当前支持的提供商：
 * - unpdf: Built-in Node.js PDF parser with text and image extraction
 * - unpdf：内置的 Node.js PDF 解析器，支持文本和图像提取
 * - MinerU: Advanced commercial service with OCR, formula, and table extraction
 * - MinerU：高级商业服务，支持 OCR、公式和表格提取
 *   (https://mineru.ai or self-hosted)
 *
 * HOW TO ADD A NEW PROVIDER:
 * 如何添加新的提供商：
 *
 * 1. Add provider ID to PDFProviderId in lib/pdf/types.ts
 *    在 lib/pdf/types.ts 中添加提供商 ID
 *    Example: | 'tesseract-ocr'
 *
 * 2. Add provider configuration to lib/pdf/constants.ts
 *    在 lib/pdf/constants.ts 中添加提供商配置
 *    Example:
 *    'tesseract-ocr': {
 *      id: 'tesseract-ocr',
 *      name: 'Tesseract OCR',
 *      requiresApiKey: false,
 *      icon: '/tesseract.svg',
 *      features: ['text', 'images', 'ocr']
 *    }
 *
 * 3. Implement provider function in this file
 *    在此文件中实现提供商函数
 *    Pattern: async function parseWithXxx(config, pdfBuffer): Promise<ParsedPdfContent>
 *    - Accept PDF as Buffer
 *    - 接受 PDF 作为 Buffer
 *    - Extract text, images, tables, formulas as needed
 *    - 根据需要提取文本、图像、表格、公式
 *    - Return unified format:
 *    - 返回统一格式：
 *      {
 *        text: string,               // Markdown or plain text Markdown 或纯文本
 *        images: string[],           // Base64 data URLs Base64 数据 URL
 *        metadata: {
 *          pageCount: number,
 *          parser: string,
 *          ...                       // Provider-specific metadata 提供商特定的元数据
 *        }
 *      }
 *
 *    Example:
 *    async function parseWithTesseractOCR(
 *      config: PDFParserConfig,
 *      pdfBuffer: Buffer
 *    ): Promise<ParsedPdfContent> {
 *      const { createWorker } = await import('tesseract.js');
 *
 *      // Convert PDF pages to images
 *      // 将 PDF 页面转换为图像
 *      const pdf = await getDocumentProxy(new Uint8Array(pdfBuffer));
 *      const numPages = pdf.numPages;
 *
 *      const texts: string[] = [];
 *      const images: string[] = [];
 *
 *      for (let pageNum = 1; pageNum <= numPages; pageNum++) {
 *        // Render page to canvas/image
 *        // 将页面渲染到画布/图像
 *        const page = await pdf.getPage(pageNum);
 *        const viewport = page.getViewport({ scale: 2.0 });
 *        const canvas = createCanvas(viewport.width, viewport.height);
 *        const context = canvas.getContext('2d');
 *        await page.render({ canvasContext: context, viewport }).promise;
 *
 *        // OCR the image
 *        // 对图像进行 OCR
 *        const worker = await createWorker('eng+chi_sim');
 *        const { data: { text } } = await worker.recognize(canvas.toBuffer());
 *        texts.push(text);
 *        await worker.terminate();
 *
 *        // Save image
 *        // 保存图像
 *        images.push(canvas.toDataURL());
 *      }
 *
 *      return {
 *        text: texts.join('\n\n'),
 *        images,
 *        metadata: {
 *          pageCount: numPages,
 *          parser: 'tesseract-ocr',
 *        },
 *      };
 *    }
 *
 * 4. Add case to parsePDF() switch statement
 *    在 parsePDF() 的 switch 语句中添加 case
 *    case 'tesseract-ocr':
 *      result = await parseWithTesseractOCR(config, pdfBuffer);
 *      break;
 *
 * 5. Add i18n translations in lib/i18n.ts
 *    在 lib/i18n.ts 中添加 i18n 翻译
 *    providerTesseractOCR: { zh: 'Tesseract OCR', en: 'Tesseract OCR' }
 *
 * 6. Update features in constants.ts to reflect parser capabilities
 *    更新 constants.ts 中的 features 以反映解析器功能
 *    features: ['text', 'images', 'ocr'] // OCR-capable 支持 OCR
 *
 * Provider Implementation Patterns:
 * 提供商实现模式：
 *
 * Pattern 1: Local Node.js Parser (like unpdf)
 * 模式 1：本地 Node.js 解析器（如 unpdf）
 * - Import parsing library
 * - 导入解析库
 * - Process Buffer directly
 * - 直接处理 Buffer
 * - Extract text and images synchronously or asynchronously
 * - 同步或异步提取文本和图像
 * - Convert images to base64 data URLs
 * - 将图像转换为 base64 数据 URL
 * - Return immediately
 * - 立即返回
 *
 * Pattern 2: Remote API (like MinerU)
 * 模式 2：远程 API（如 MinerU）
 * - Upload PDF or provide URL
 * - 上传 PDF 或提供 URL
 * - Create task and get task ID
 * - 创建任务并获取任务 ID
 * - Poll for completion (with timeout)
 * - 轮询完成状态（带超时）
 * - Download results (text, images, metadata)
 * - 下载结果（文本、图像、元数据）
 * - Parse and convert to unified format
 * - 解析并转换为统一格式
 *
 * Pattern 3: OCR-based Parser (Tesseract, Google Vision)
 * 模式 3：基于 OCR 的解析器（Tesseract、Google Vision）
 * - Render PDF pages to images
 * - 将 PDF 页面渲染为图像
 * - Send images to OCR service
 * - 将图像发送到 OCR 服务
 * - Collect text from all pages
 * - 收集所有页面的文本
 * - Combine with layout analysis if available
 * - 如有布局分析，结合使用
 * - Return combined text and original images
 * - 返回合并的文本和原始图像
 *
 * Image Extraction Best Practices:
 * 图像提取最佳实践：
 * - Always convert to base64 data URLs (data:image/png;base64,...)
 * - 始终转换为 base64 数据 URL（data:image/png;base64,...)
 * - Use PNG for lossless quality
 * - 使用 PNG 以获得无损质量
 * - Use sharp for efficient image processing
 * - 使用 sharp 进行高效的图像处理
 * - Handle errors per image (don't fail entire parsing)
 * - 逐个处理图像错误（不要导致整个解析失败）
 * - Log extraction failures but continue processing
 * - 记录提取失败但继续处理
 *
 * Metadata Recommendations:
 * 元数据建议：
 * - pageCount: Number of pages in PDF
 * - pageCount：PDF 中的页数
 * - parser: Provider ID for debugging
 * - parser：用于调试的提供商 ID
 * - processingTime: Time taken (auto-added)
 * - processingTime：花费的时间（自动添加）
 * - taskId/jobId: For async providers (useful for troubleshooting)
 * - taskId/jobId：对于异步提供商（有助于故障排除）
 * - Custom fields: imageMapping, pdfImages, tables, formulas, etc.
 * - 自定义字段：imageMapping, pdfImages, tables, formulas 等
 *
 * Error Handling:
 * 错误处理：
 * - Validate API key if requiresApiKey is true
 * - 如果 requiresApiKey 为 true，验证 API 密钥
 * - Throw descriptive errors for missing configuration
 * - 对于缺失配置抛出描述性错误
 * - For async providers, handle timeout and polling errors
 * - 对于异步提供商，处理超时和轮询错误
 * - Log warnings for non-critical failures (e.g., single page errors)
 * - 记录非关键失败的警告（例如，单页错误）
 * - Always include provider name in error messages
 * - 在错误消息中始终包含提供商名称
 */

import { extractText, getDocumentProxy, extractImages } from 'unpdf';
import sharp from 'sharp';
import type { PDFParserConfig } from './types';
import type { ParsedPdfContent } from '@/lib/types/pdf';
import { PDF_PROVIDERS } from './constants';
import { createLogger } from '@/lib/logger';

const log = createLogger('PDFProviders');

/**
 * Parse PDF using specified provider
 * 使用指定提供商解析 PDF
 */
export async function parsePDF(
  config: PDFParserConfig,
  pdfBuffer: Buffer,
): Promise<ParsedPdfContent> {
  const provider = PDF_PROVIDERS[config.providerId];
  if (!provider) {
    throw new Error(`Unknown PDF provider: ${config.providerId}`);
  }

  // Validate API key if required
  // 如果需要，验证 API 密钥
  if (provider.requiresApiKey && !config.apiKey) {
    throw new Error(`API key required for PDF provider: ${config.providerId}`);
  }

  const startTime = Date.now();

  let result: ParsedPdfContent;

  switch (config.providerId) {
    case 'unpdf':
      result = await parseWithUnpdf(pdfBuffer);
      break;

    case 'mineru':
      result = await parseWithMinerU(config, pdfBuffer);
      break;

    default:
      throw new Error(`Unsupported PDF provider: ${config.providerId}`);
  }

  // Add processing time to metadata
  if (result.metadata) {
    result.metadata.processingTime = Date.now() - startTime;
  }

  return result;
}

/**
 * Parse PDF using unpdf (existing implementation)
 * 使用 unpdf 解析 PDF（现有实现）
 */
async function parseWithUnpdf(pdfBuffer: Buffer): Promise<ParsedPdfContent> {
  const uint8Array = new Uint8Array(pdfBuffer);
  const pdf = await getDocumentProxy(uint8Array);
  const numPages = pdf.numPages;

  // Extract text using the document proxy
  // 使用文档代理提取文本
  const { text: pdfText } = await extractText(pdf, {
    mergePages: true,
  });

  // Extract images using the same document proxy
  // 使用相同的文档代理提取图像
  const images: string[] = [];
  const pdfImagesMeta: Array<{
    id: string;
    src: string;
    pageNumber: number;
    width: number;
    height: number;
  }> = [];
  let imageCounter = 0;

  for (let pageNum = 1; pageNum <= numPages; pageNum++) {
    try {
      const pageImages = await extractImages(pdf, pageNum);
      for (let i = 0; i < pageImages.length; i++) {
        const imgData = pageImages[i];
        try {
          // Use sharp to convert raw image data to PNG base64
          // 使用 sharp 将原始图像数据转换为 PNG base64
          const pngBuffer = await sharp(Buffer.from(imgData.data), {
            raw: {
              width: imgData.width,
              height: imgData.height,
              channels: imgData.channels,
            },
          });

          // Convert to base64
          // 转换为 base64
          const base64 = `data:image/png;base64,${pngBuffer.toString('base64')}`;
          imageCounter++;
          const imgId = `img_${imageCounter}`;
          images.push(base64);
          pdfImagesMeta.push({
            id: imgId,
            src: base64,
            pageNumber: pageNum,
            width: imgData.width,
            height: imgData.height,
          });
        } catch (sharpError) {
          log.error(`Failed to convert image ${i + 1} from page ${pageNum}:`, sharpError);
        }
      }
    } catch (pageError) {
      log.error(`Failed to extract images from page ${pageNum}:`, pageError);
    }
  }

  return {
    text: pdfText,
    images,
    metadata: {
      pageCount: numPages,
      parser: 'unpdf',
      imageMapping: Object.fromEntries(pdfImagesMeta.map((m) => [m.id, m.src])),
      pdfImages: pdfImagesMeta,
    },
  };
}

/**
 * Parse PDF using self-hosted MinerU service (mineru-api)
 * 使用自托管 MinerU 服务解析 PDF（mineru-api）
 *
 * Official MinerU API endpoint:
 * 官方 MinerU API 端点：
 * POST /file_parse  (multipart/form-data)
 *
 * Response format:
 * 响应格式：
 * { results: { "document.pdf": { md_content, images, content_list, ... } } }
 *
 * @see https://github.com/opendatalab/MinerU
 */
async function parseWithMinerU(
  config: PDFParserConfig,
  pdfBuffer: Buffer,
): Promise<ParsedPdfContent> {
  if (!config.baseUrl) {
    throw new Error(
      'MinerU base URL is required. ' +
        'Please deploy MinerU locally or specify the server URL. ' +
        'See: https://github.com/opendatalab/MinerU',
    );
  }

  log.info('[MinerU] Parsing PDF with MinerU server:', config.baseUrl);

  const fileName = 'document.pdf';

  // Create FormData for file upload
  // 创建 FormData 用于文件上传
  const formData = new FormData();

  // Convert Buffer to Blob
  // 将 Buffer 转换为 Blob
  const arrayBuffer = pdfBuffer.buffer.slice(
    pdfBuffer.byteOffset,
    pdfBuffer.byteOffset + pdfBuffer.byteLength,
  );
  const blob = new Blob([arrayBuffer as ArrayBuffer], {
    type: 'application/pdf',
  });
  formData.append('files', blob, fileName);

  // MinerU API form fields
  // MinerU API 表单字段
  // Defaults already: return_md=true, formula_enable=true, table_enable=true
  // 默认已设置：return_md=true, formula_enable=true, table_enable=true
  formData.append('parse_method', 'auto');
  // hybrid-auto-engine: best accuracy, uses VLM for layout understanding (requires GPU)
  // hybrid-auto-engine：最佳精度，使用 VLM 进行布局理解（需要 GPU）
  // pipeline: basic mode, no VLM, faster but lower quality image extraction
  // pipeline：基本模式，无 VLM，速度更快但图像提取质量较低
  formData.append('backend', 'hybrid-auto-engine');
  formData.append('return_content_list', 'true');
  formData.append('return_images', 'true');

  // API key (if required by deployment)
  // API 密钥（如果部署需要）
  const headers: Record<string, string> = {};
  if (config.apiKey) {
    headers['Authorization'] = `Bearer ${config.apiKey}`;
  }

  // POST /file_parse
  const response = await fetch(`${config.baseUrl}/file_parse`, {
    method: 'POST',
    headers,
    body: formData,
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => response.statusText);
    throw new Error(`MinerU API error (${response.status}): ${errorText}`);
  }

  const json = await response.json();

  // Response: { results: { "<fileName>": { md_content, images, content_list, ... } } }
  const fileResult = json.results?.[fileName];
  if (!fileResult) {
    const keys = json.results ? Object.keys(json.results) : [];
    // Try first available key in case filename doesn't match exactly
    // 如果文件名不完全匹配，尝试第一个可用的键
    const fallback = keys.length > 0 ? json.results[keys[0]] : null;
    if (!fallback) {
      throw new Error(`MinerU returned no results. Response keys: ${JSON.stringify(keys)}`);
    }
    log.warn(`[MinerU] Filename mismatch, using key "${keys[0]}" instead of "${fileName}"`);
    return extractMinerUResult(fallback);
  }

  return extractMinerUResult(fileResult);
}

/** Extract ParsedPdfContent from a single MinerU file result */
// 从单个 MinerU 文件结果提取 ParsedPdfContent
function extractMinerUResult(fileResult: Record<string, unknown>): ParsedPdfContent {
  const markdown: string = (fileResult.md_content as string) || '';
  const imageData: Record<string, string> = {};
  let pageCount = 0;

  // Extract images from the images object (key → base64 string)
  if (fileResult.images && typeof fileResult.images === 'object') {
    Object.entries(fileResult.images as Record<string, string>).forEach(([key, value]) => {
      imageData[key] = value.startsWith('data:') ? value : `data:image/png;base64,${value}`;
    });
  }

  // Parse content_list to build image metadata lookup (img_path → metadata)
  const imageMetaLookup = new Map<string, { pageIdx: number; bbox: number[]; caption?: string }>();
  const contentList =
    typeof fileResult.content_list === 'string'
      ? JSON.parse(fileResult.content_list as string)
      : fileResult.content_list;
  if (Array.isArray(contentList)) {
    const pages = new Set(
      contentList
        .map((item: Record<string, unknown>) => item.page_idx)
        .filter((v: unknown) => v != null),
    );
    pageCount = pages.size;

    for (const item of contentList) {
      if (item.type === 'image' && item.img_path) {
        const metaEntry = {
          pageIdx: item.page_idx ?? 0,
          bbox: item.bbox || [0, 0, 1000, 1000],
          caption: Array.isArray(item.image_caption) ? item.image_caption[0] : undefined,
        };
        // Store under both the full path and basename so lookup works
        // regardless of whether images dict uses "abc.jpg" or "images/abc.jpg"
        imageMetaLookup.set(item.img_path, metaEntry);
        const basename = item.img_path.split('/').pop();
        if (basename && basename !== item.img_path) {
          imageMetaLookup.set(basename, metaEntry);
        }
      }
    }
  }

  // Build image mapping and pdfImages array
  const imageMapping: Record<string, string> = {};
  const pdfImages: Array<{
    id: string;
    src: string;
    pageNumber: number;
    description?: string;
    width?: number;
    height?: number;
  }> = [];

  Object.entries(imageData).forEach(([key, base64Url], index) => {
    const imageId = key.startsWith('img_') ? key : `img_${index + 1}`;
    imageMapping[imageId] = base64Url;
    // Try exact key first, then with 'images/' prefix (MinerU content_list uses prefixed paths)
    const meta = imageMetaLookup.get(key) || imageMetaLookup.get(`images/${key}`);
    pdfImages.push({
      id: imageId,
      src: base64Url,
      pageNumber: meta ? meta.pageIdx + 1 : 0,
      description: meta?.caption,
      width: meta ? meta.bbox[2] - meta.bbox[0] : undefined,
      height: meta ? meta.bbox[3] - meta.bbox[1] : undefined,
    });
  });

  const images = Object.values(imageMapping);

  log.info(
    `[MinerU] Parsed successfully: ${images.length} images, ` +
      `${markdown.length} chars of markdown`,
  );

  return {
    text: markdown,
    images,
    metadata: {
      pageCount,
      parser: 'mineru',
      imageMapping,
      pdfImages,
    },
  };
}

/**
 * Get current PDF parser configuration from settings store
 * 获取当前 PDF 解析器配置（从设置存储）
 * Note: This function should only be called in browser context
 * 注意：此函数只能在浏览器上下文中调用
 */
export async function getCurrentPDFConfig(): Promise<PDFParserConfig> {
  if (typeof window === 'undefined') {
    throw new Error('getCurrentPDFConfig() can only be called in browser context');
  }

  // Dynamic import to avoid circular dependency
  const { useSettingsStore } = await import('@/lib/store/settings');
  const { pdfProviderId, pdfProvidersConfig } = useSettingsStore.getState();

  const providerConfig = pdfProvidersConfig?.[pdfProviderId];

  return {
    providerId: pdfProviderId,
    apiKey: providerConfig?.apiKey,
    baseUrl: providerConfig?.baseUrl,
  };
}

// Re-export from constants for convenience
export { getAllPDFProviders, getPDFProvider } from './constants';
