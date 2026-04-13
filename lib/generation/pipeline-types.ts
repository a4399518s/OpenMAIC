/**
 * Type definitions for the generation pipeline.
 * 生成流水线的类型定义。
 */

import type { GenerationProgress } from '@/lib/types/generation';

// ==================== Agent Info ====================
// ==================== 智能体信息 ====================

/** Lightweight agent info passed to the generation pipeline */
// 传递给生成流水线的轻量级智能体信息
export interface AgentInfo {
  id: string;
  name: string;
  role: string;
  persona?: string;
}

// ==================== Cross-Page Context ====================
// ==================== 跨页上下文 ====================

/** Cross-page context for maintaining speech coherence across scenes */
// 用于跨场景保持语音连贯性的跨页上下文
export interface SceneGenerationContext {
  pageIndex: number; // Current page (1-based) 当前页（从1开始）
  totalPages: number; // Total number of pages 总页数
  allTitles: string[]; // All page titles in order 所有页面标题按顺序
  previousSpeeches: string[]; // Speech texts from the previous page only 上一页的语音文本
}

// ==================== Generated Slide Data Interface ====================
// ==================== 生成的幻灯片数据结构 ====================

/**
 * AI-generated slide data structure
 * 用于解析AI响应的AI生成的幻灯片数据结构
 * Used to parse AI responses
 */
export interface GeneratedSlideData {
  elements: Array<{
    type: 'text' | 'image' | 'video' | 'shape' | 'chart' | 'latex' | 'line';
    left: number;
    top: number;
    width: number;
    height: number;
    [key: string]: unknown;
  }>;
  background?: {
    type: 'solid' | 'gradient';
    color?: string;
    gradient?: {
      type: 'linear' | 'radial';
      colors: Array<{ pos: number; color: string }>;
      rotate: number;
    };
  };
  remark?: string;
}

// ==================== Types ====================
// ==================== 类型 ====================

export interface GenerationResult<T> {
  success: boolean;
  data?: T;
  error?: string;
}

export interface GenerationCallbacks {
  onProgress?: (progress: GenerationProgress) => void;
  onStageComplete?: (stage: 1 | 2 | 3, result: unknown) => void;
  onError?: (error: string) => void;
}

export type AICallFn = (
  systemPrompt: string,
  userPrompt: string,
  images?: Array<{ id: string; src: string }>,
) => Promise<string>;
