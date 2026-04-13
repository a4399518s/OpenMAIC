// Stage and Scene data types 舞台和场景数据类型
import type { Slide } from '@/lib/types/slides';
import type { Action } from '@/lib/types/action';
import type { PBLProjectConfig } from '@/lib/pbl/types';

export type SceneType = 'slide' | 'quiz' | 'interactive' | 'pbl';

export type StageMode = 'autonomous' | 'playback';

export type Whiteboard = Omit<Slide, 'theme' | 'turningMode' | 'sectionTag' | 'type'>;

/**
 * Stage - Represents the entire classroom/course
 * 舞台 - 代表整个教室/课程
 */
export interface Stage {
  id: string;
  name: string;
  description?: string;
  createdAt: number;
  updatedAt: number;
  // Stage metadata 舞台元数据
  language?: string;
  style?: string;
  // Whiteboard data 白板数据
  whiteboard?: Whiteboard[];
  // Agent IDs selected when this classroom was created 创建教室时选择的智能体ID
  agentIds?: string[];
  /**
   * Server-generated agent configurations.
   * Embedded in persisted classroom JSON so clients can hydrate
   * the agent registry without relying on IndexedDB pre-population.
   * Only present for API-generated classrooms.
   * 服务器生成的智能体配置
   * 嵌入在持久化的教室JSON中，以便客户端可以填充智能体注册表
   * 而不依赖IndexedDB预填充。仅存在于API生成的教室中
   */
  generatedAgentConfigs?: Array<{
    id: string;
    name: string;
    role: string;
    persona: string;
    avatar: string;
    color: string;
    priority: number;
  }>;
}

/**
 * Scene - Represents a single page/scene in the course
 * 场景 - 代表课程中的单个页面/场景
 */
export interface Scene {
  id: string;
  stageId: string; // ID of the parent stage (for data integrity checks) 父舞台的ID（用于数据完整性检查）
  type: SceneType;
  title: string;
  order: number; // Display order 显示顺序

  // Type-specific content 类型特定内容
  content: SceneContent;

  // Actions to execute during playback 播放时执行的操作
  actions?: Action[];

  // Whiteboards to explain deeply 用于深入解释的白板
  whiteboards?: Slide[];

  // Multi-agent discussion configuration 多智能体讨论配置
  multiAgent?: {
    enabled: boolean; // Enable multi-agent for this scene 为此场景启用多智能体
    agentIds: string[]; // Which agents to include (from registry) 包含哪些智能体（来自注册表）
    directorPrompt?: string; // Optional custom director instructions 可选的自定义导演指令
  };

  // Metadata 元数据
  createdAt?: number;
  updatedAt?: number;
}

/**
 * Scene content based on type
 * 基于类型的场景内容
 */
export type SceneContent = SlideContent | QuizContent | InteractiveContent | PBLContent;

/**
 * Slide content - PPTist Canvas data
 * 幻灯片内容 - PPTist画布数据
 */
export interface SlideContent {
  type: 'slide';
  // PPTist slide data structure PPTist幻灯片数据结构
  canvas: Slide;
}

/**
 * Quiz content - React component props/data
 * 测验内容 - React组件属性/数据
 */
export interface QuizContent {
  type: 'quiz';
  questions: QuizQuestion[];
}

export interface QuizOption {
  label: string; // Display text 显示文本
  value: string; // Selection key: "A", "B", "C", "D" 选择键："A"、"B"、"C"、"D"
}

export interface QuizQuestion {
  id: string;
  type: 'single' | 'multiple' | 'short_answer';
  question: string;
  options?: QuizOption[];
  answer?: string[]; // Correct answer values: ["A"], ["A","C"], or undefined for text 正确答案值：["A"]、["A","C"]，或文本为undefined
  analysis?: string; // Explanation shown after grading 评分后显示的解释
  commentPrompt?: string; // Grading guidance for text questions 文本问题的评分指导
  hasAnswer?: boolean; // Whether auto-grading is possible 是否可以自动评分
  points?: number; // Points per question (default 1) 每题分数（默认1）
}

/**
 * Interactive content - Interactive web page (iframe)
 * 交互内容 - 交互式网页（iframe）
 */
export interface InteractiveContent {
  type: 'interactive';
  url: string; // URL of the interactive page 交互式页面的URL
  // Optional: embedded HTML content 可选：嵌入的HTML内容
  html?: string;
}

/**
 * PBL content - Project-based learning
 * PBL内容 -  Project-based Learning（项目式学习）
 */
export interface PBLContent {
  type: 'pbl';
  projectConfig: PBLProjectConfig;
}

// Re-export generation types for convenience
export type {
  UserRequirements,
  SceneOutline,
  GenerationSession,
  GenerationProgress,
  UploadedDocument,
} from './generation';
