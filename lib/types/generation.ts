/**
 * Generation Types - Two-Stage Content Generation System
 * 生成类型 - 两阶段内容生成系统
 *
 * Stage 1: User requirements + documents → Scene Outlines (per-page)
 * 阶段1：用户需求 + 文档 → 场景大纲（每页）
 * Stage 2: Scene Outlines → Full Scenes (slide/quiz/interactive/pbl with actions)
 * 阶段2：场景大纲 → 完整场景（带操作的幻灯片/测验/互动/PBL）
 */

import type { ActionType } from './action';
import type { MediaGenerationRequest } from '@/lib/media/types';

// ==================== PDF Image Types ==================== PDF图片类型

/**
 * Image extracted from PDF with metadata
 * 从PDF提取的带元数据的图片
 */
export interface PdfImage {
  id: string; // e.g., "img_1", "img_2"
  src: string; // base64 data URL (empty when stored in IndexedDB) base64数据URL（存储在IndexedDB时为空）
  pageNumber: number; // Page number in PDF PDF中的页码
  description?: string; // Optional description for AI context AI上下文的可选描述
  storageId?: string; // Reference to IndexedDB (session_xxx_img_1) IndexedDB引用（session_xxx_img_1）
  width?: number; // Image width (px or normalized) 图片宽度（像素或归一化）
  height?: number; // Image height (px or normalized) 图片高度（像素或归一化）
}

/**
 * Image mapping for post-processing: image_id → base64 URL
 * 图像映射用于后处理：image_id → base64 URL
 */
export type ImageMapping = Record<string, string>;

// ==================== Stage 1 Input ==================== 阶段1输入

export interface AudienceProfile {
  gradeLevel: string; // "K-12", "University", "Professional"
  ageRange?: string; // "6-12", "18-25"
  prerequisites?: string[]; // Required prior knowledge 先修知识
  learningStyles?: ('visual' | 'auditory' | 'kinesthetic' | 'reading')[];
}

export interface StylePreferences {
  tone: 'formal' | 'casual' | 'engaging' | 'academic';
  visualStyle: 'minimalist' | 'colorful' | 'professional' | 'playful';
  interactivityLevel: 'low' | 'medium' | 'high';
  includeExamples: boolean;
  includePractice: boolean;
  language: string; // 'zh-CN', 'en-US'
}

export interface UploadedDocument {
  id: string;
  name: string; // Original filename 原始文件名
  type: 'pdf' | 'docx' | 'pptx' | 'txt' | 'md' | 'image' | 'other';
  size: number; // Bytes 字节
  uploadedAt: Date;
  contentSummary?: string; // Placeholder for parsing 解析占位符
  extractedTopics?: string[]; // Placeholder for parsing 解析占位符
  pageCount?: number;
  storageRef?: string;
}

/**
 * Simplified user requirements for course generation
 * All details (topic, duration, style, etc.) should be included in the requirement text
 * 课程生成的简化用户需求
 * 所有详细信息（主题、时长、风格等）应包含在需求文本中
 */
export interface UserRequirements {
  requirement: string; // Single free-form text for all user input 所有用户输入的单一自由形式文本
  language: 'zh-CN' | 'en-US'; // Course language - critical for generation 课程语言 - 对生成至关重要
  userNickname?: string; // Student nickname for personalization 学生昵称用于个性化
  userBio?: string; // Student background for personalization 学生背景用于个性化
  webSearch?: boolean; // Enable web search for richer context 启用网络搜索以获取更丰富的上下文
}

/**
 * @deprecated Use UserRequirements instead
 * Legacy structured requirements - kept for backward compatibility
 * @deprecated 请使用UserRequirements代替
 * 遗留的结构化需求 - 为保持向后兼容性而保留
 */
export interface LegacyUserRequirements {
  topic: string;
  description?: string;
  learningObjectives: string[];
  audience: AudienceProfile;
  durationMinutes: number;
  style: StylePreferences;
  documents?: UploadedDocument[];
  additionalNotes?: string;
}

// ==================== Stage 1 Output: Scene Outlines (Simplified) ==================== 阶段1输出：场景大纲（简化）

/**
 * Simplified scene outline
 * Gives AI more freedom, only requiring intent description and key points
 * 简化的场景大纲
 * 给AI更多自由度，只需意图描述和关键点
 */
export interface SceneOutline {
  id: string;
  type: 'slide' | 'quiz' | 'interactive' | 'pbl';
  title: string;
  description: string; // 1-2 sentences describing the purpose 描述目的的1-2句话
  keyPoints: string[]; // 3-5 core key points 3-5个核心关键点
  teachingObjective?: string;
  estimatedDuration?: number; // seconds 秒
  order: number;
  language?: 'zh-CN' | 'en-US'; // Generation language (inherited from requirements) 生成语言（继承自需求）
  // Suggested image IDs (from PDF-extracted images) 建议的图片ID（来自PDF提取的图片）
  suggestedImageIds?: string[]; // e.g., ["img_1", "img_3"]
  // AI-generated media requests (when PDF images are insufficient) AI生成的媒体请求（当PDF图片不足时）
  mediaGenerations?: MediaGenerationRequest[]; // e.g., [{ type: 'image', prompt: '...', elementId: 'gen_img_1' }]
  // Quiz-specific config 测验特定配置
  quizConfig?: {
    questionCount: number;
    difficulty: 'easy' | 'medium' | 'hard';
    questionTypes: ('single' | 'multiple' | 'text')[];
  };
  // Interactive-specific config 互动特定配置
  interactiveConfig?: {
    conceptName: string;
    conceptOverview: string;
    designIdea: string;
    subject?: string;
  };
  // PBL-specific config PBL特定配置
  pblConfig?: {
    projectTopic: string;
    projectDescription: string;
    targetSkills: string[];
    issueCount?: number;
    language: 'zh-CN' | 'en-US';
  };
}

// ==================== Stage 3 Output: Generated Content ==================== 阶段3输出：生成的内容

import type { PPTElement, SlideBackground } from './slides';
import type { QuizQuestion } from './stage';

/**
 * AI-generated slide content
 * AI生成的幻灯片内容
 */
export interface GeneratedSlideContent {
  elements: PPTElement[];
  background?: SlideBackground;
  remark?: string;
}

/**
 * AI-generated quiz content
 * AI生成的测验内容
 */
export interface GeneratedQuizContent {
  questions: QuizQuestion[];
}

// ==================== PBL Generation Types ==================== PBL生成类型

import type { PBLProjectConfig } from '@/lib/pbl/types';

/**
 * AI-generated PBL content
 * AI生成的PBL内容
 */
export interface GeneratedPBLContent {
  projectConfig: PBLProjectConfig;
}

// ==================== Interactive Generation Types ==================== 互动生成类型

/**
 * Scientific model output from scientific modeling stage
 * 科学建模阶段的科学模型输出
 */
export interface ScientificModel {
  core_formulas: string[];
  mechanism: string[];
  constraints: string[];
  forbidden_errors: string[];
}

/**
 * AI-generated interactive content
 * AI生成的互动内容
 */
export interface GeneratedInteractiveContent {
  html: string;
  scientificModel?: ScientificModel;
}

// ==================== Legacy Types (for compatibility) ==================== 遗留类型（兼容性）

export interface SuggestedSlideElement {
  type: 'text' | 'image' | 'shape' | 'chart' | 'latex' | 'line';
  purpose: 'title' | 'subtitle' | 'content' | 'example' | 'diagram' | 'formula' | 'highlight';
  contentHint: string;
  position?: 'top' | 'center' | 'bottom' | 'left' | 'right';
  chartType?: 'bar' | 'line' | 'pie' | 'radar';
  textOutline?: string[];
}

export interface SuggestedQuizQuestion {
  type: 'single' | 'multiple' | 'short_answer';
  questionOutline: string;
  suggestedOptions?: string[];
  targetConceptId?: string;
  difficulty: 'easy' | 'medium' | 'hard';
}

export interface SuggestedAction {
  type: ActionType;
  description: string;
  timing?: 'start' | 'middle' | 'end' | 'after-content';
}

// ==================== Generation Session ==================== 生成会话

export interface GenerationProgress {
  currentStage: 1 | 2 | 3;
  overallProgress: number; // 0-100 0-100
  stageProgress: number; // 0-100 0-100
  statusMessage: string;
  scenesGenerated: number;
  totalScenes: number;
  errors?: string[];
}

export interface GenerationSession {
  id: string;
  requirements: UserRequirements;
  sceneOutlines?: SceneOutline[];
  progress: GenerationProgress;
  startedAt: Date;
  completedAt?: Date;
  generatedStageId?: string;
}
