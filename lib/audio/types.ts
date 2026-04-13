/**
 * Audio Provider Type Definitions
 *
 * Unified types for TTS (Text-to-Speech) and ASR (Automatic Speech Recognition)
 * with extensible architecture to support multiple providers.
 *
 * 音频提供商类型定义
 *
 * TTS（文字转语音）和 ASR（自动语音识别）的统一类型定义，
 * 具有可扩展架构以支持多个提供商。
 *
 * Currently Supported TTS Providers: // 当前支持的 TTS 提供商：
 * - OpenAI TTS (https://platform.openai.com/docs/guides/text-to-speech)
 * - Azure TTS (https://learn.microsoft.com/en-us/azure/ai-services/speech-service/text-to-speech)
 * - GLM TTS (https://docs.bigmodel.cn/cn/guide/models/sound-and-video/glm-tts)
 * - Qwen TTS (https://bailian.console.aliyun.com/)
 * - Doubao TTS (https://www.volcengine.com/docs/6561/1257543)
 * - Browser Native TTS (Web Speech API, client-side only)
 *
 * Currently Supported ASR Providers: // 当前支持的 ASR 提供商：
 * - OpenAI Whisper (https://platform.openai.com/docs/guides/speech-to-text)
 * - Browser Native (Web Speech API, client-side only)
 * - Qwen ASR (DashScope API)
 *
 * Future Provider Support (extensible): // 未来提供商支持（可扩展）：
 * - ElevenLabs TTS/ASR (https://elevenlabs.io/docs)
 * - Fish Audio TTS (https://fish.audio/docs)
 * - Cartesia TTS (https://cartesia.ai/docs)
 * - PlayHT TTS (https://docs.play.ht/)
 * - AssemblyAI ASR (https://www.assemblyai.com/docs)
 * - Deepgram ASR (https://developers.deepgram.com/docs)
 *
 * HOW TO ADD A NEW PROVIDER: // 如何添加新提供商：
 *
 * Step 1: Add provider ID to the union type // 步骤 1：将提供商 ID 添加到联合类型
 *   - For TTS: Add to TTSProviderId below // 对于 TTS：添加到下方的 TTSProviderId
 *   - For ASR: Add to ASRProviderId below // 对于 ASR：添加到下方的 ASRProviderId
 *
 * Step 2: Add provider configuration to constants.ts // 步骤 2：在 constants.ts 中添加提供商配置
 *   - Define provider metadata (name, icon, voices, formats, etc.) // 定义提供商元数据（名称、图标、语音、格式等）
 *   - Add to TTS_PROVIDERS or ASR_PROVIDERS registry // 添加到 TTS_PROVIDERS 或 ASR_PROVIDERS 注册表
 *
 * Step 3: Implement provider logic in tts-providers.ts or asr-providers.ts // 步骤 3：在 tts-providers.ts 或 asr-providers.ts 中实现提供商逻辑
 *   - Add case to generateTTS() or transcribeAudio() switch statement // 在 generateTTS() 或 transcribeAudio() switch 语句中添加 case
 *   - Implement API call logic for the new provider // 为新提供商实现 API 调用逻辑
 *
 * Step 4: Add i18n translations // 步骤 4：添加 i18n 翻译
 *   - Add provider name translations in lib/i18n.ts // 在 lib/i18n.ts 中添加提供商名称翻译
 *   - Format: `provider{ProviderName}TTS` or `provider{ProviderName}ASR` // 格式：provider{提供商名称}TTS 或 provider{提供商名称}ASR
 *
 * Step 5 (Optional): Create client-side hook if needed // 步骤 5（可选）：如需要创建客户端钩子
 *   - For browser-only providers, create hooks like use-browser-tts.ts // 对于仅浏览器的提供商，创建如 use-browser-tts.ts 的钩子
 *   - Export from lib/hooks/ // 从 lib/hooks/ 导出
 *
 * Example: Adding ElevenLabs TTS // 示例：添加 ElevenLabs TTS
 * ================================
 * 1. Add 'elevenlabs-tts' to TTSProviderId union type // 1. 将 'elevenlabs-tts' 添加到 TTSProviderId 联合类型
 * 2. In constants.ts: // 2. 在 constants.ts 中：
 *    TTS_PROVIDERS['elevenlabs-tts'] = {
 *      id: 'elevenlabs-tts',
 *      name: 'ElevenLabs',
 *      requiresApiKey: true,
 *      defaultBaseUrl: 'https://api.elevenlabs.io/v1',
 *      icon: '/elevenlabs.svg',
 *      voices: [...],
 *      supportedFormats: ['mp3', 'pcm'],
 *      speedRange: { min: 0.5, max: 2.0, default: 1.0 }
 *    }
 * 3. In tts-providers.ts: // 3. 在 tts-providers.ts 中：
 *    case 'elevenlabs-tts':
 *      return await generateElevenLabsTTS(config, text);
 * 4. In i18n.ts: // 4. 在 i18n.ts 中：
 *    providerElevenLabsTTS: 'ElevenLabs TTS' / 'ElevenLabs Text-to-Speech'
 */

// ============================================================================
// TTS (Text-to-Speech) Types
// ============================================================================
// TTS（文字转语音）类型

/**
 * TTS Provider IDs
 *
 * Add new TTS providers here as union members.
 * Keep in sync with TTS_PROVIDERS registry in constants.ts
 *
 * TTS 提供商 ID
 *
 * 在此处将新的 TTS 提供商添加为联合成员。
 * 与 constants.ts 中的 TTS_PROVIDERS 注册表保持同步
 */
export type TTSProviderId =
  | 'openai-tts'
  | 'azure-tts'
  | 'glm-tts'
  | 'qwen-tts'
  | 'doubao-tts'
  | 'elevenlabs-tts'
  | 'minimax-tts'
  | 'browser-native-tts';
// Add new TTS providers below (uncomment and modify): // 在下方添加新的 TTS 提供商（取消注释并修改）：
// | 'fish-audio-tts'
// | 'cartesia-tts'
// | 'playht-tts'

/**
 * Voice information for TTS // TTS 语音信息
 */
export interface TTSVoiceInfo {
  id: string;
  name: string;
  language: string;
  localeName?: string; // Language name in its native script (e.g., "中文（简体，中国）", "日本語")
  // 语言原生的本地名称（例如："中文（简体，中国）"、"日本語"）
  gender?: 'male' | 'female' | 'neutral';
  description?: string;
  /** Model IDs this voice is compatible with. Undefined = all models. */
  /** 此语音兼容的模型 ID。未定义 = 所有模型。 */
  compatibleModels?: string[];
}

/**
 * TTS Provider Configuration // TTS 提供商配置
 */
export interface TTSProviderConfig {
  id: TTSProviderId;
  name: string;
  requiresApiKey: boolean;
  defaultBaseUrl?: string;
  icon?: string;
  /** Available models. Empty array means provider has no model concept (e.g. Azure, Browser Native). */
  /** 可用模型。空数组表示提供商没有模型概念（例如 Azure、浏览器原生）。 */
  models: Array<{ id: string; name: string }>;
  /** Default model ID used when user hasn't selected one. Empty string if no models. */
  /** 用户未选择时使用的默认模型 ID。如果没有模型，则为空字符串。 */
  defaultModelId: string;
  voices: TTSVoiceInfo[];
  supportedFormats: string[]; // ['mp3', 'wav', 'opus', etc.]
  // 支持的音频格式 ['mp3', 'wav', 'opus' 等]
  speedRange?: {
    min: number;
    max: number;
    default: number;
  };
}

/**
 * TTS Model Configuration for API calls // API 调用的 TTS 模型配置
 */
export interface TTSModelConfig {
  providerId: TTSProviderId;
  modelId?: string;
  apiKey?: string;
  baseUrl?: string;
  voice: string;
  speed?: number;
  format?: string;
  providerOptions?: Record<string, unknown>;
}

// ============================================================================
// ASR (Automatic Speech Recognition) Types
// ============================================================================
// ASR（自动语音识别）类型

/**
 * ASR Provider IDs
 *
 * Add new ASR providers here as union members.
 * Keep in sync with ASR_PROVIDERS registry in constants.ts
 *
 * ASR 提供商 ID
 *
 * 在此处将新的 ASR 提供商添加为联合成员。
 * 与 constants.ts 中的 ASR_PROVIDERS 注册表保持同步
 */
export type ASRProviderId = 'openai-whisper' | 'browser-native' | 'qwen-asr';
// Add new ASR providers below (uncomment and modify): // 在下方添加新的 ASR 提供商（取消注释并修改）：
// | 'elevenlabs-asr'
// | 'assemblyai-asr'
// | 'deepgram-asr'
// | 'azure-asr'

/**
 * ASR Provider Configuration // ASR 提供商配置
 */
export interface ASRProviderConfig {
  id: ASRProviderId;
  name: string;
  requiresApiKey: boolean;
  defaultBaseUrl?: string;
  icon?: string;
  models: Array<{ id: string; name: string }>;
  defaultModelId: string;
  supportedLanguages: string[];
  supportedFormats: string[];
}

/**
 * ASR Model Configuration for API calls // API 调用的 ASR 模型配置
 */
export interface ASRModelConfig {
  providerId: ASRProviderId;
  modelId?: string;
  apiKey?: string;
  baseUrl?: string;
  language?: string;
}
