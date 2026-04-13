/**
 * Stage API - Type Definitions
 * 类型定义
 *
 * Shared types used across all stage-api sub-modules.
 * 所有stage-api子模块共享的类型。
 */

import type { Stage, Scene, SceneContent, SceneType, StageMode } from '@/lib/types/stage';
import type { PPTElement } from '@/lib/types/slides';
import type { Action } from '@/lib/types/action';

// ==================== Type Definitions ====================
// ==================== 类型定义 ====================

/**
 * API operation result
 * API操作结果
 */
export interface APIResult<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}

/**
 * Scene creation parameters
 * 场景创建参数
 */
export interface CreateSceneParams {
  type: SceneType;
  title: string;
  content?: Partial<SceneContent>;
  order?: number;
  actions?: Action[];
}

/**
 * Element creation parameters (required fields)
 * 元素创建参数（必填字段）
 */
export type CreateElementParams = {
  type: PPTElement['type'];
  left: number;
  top: number;
  width: number;
  height: number;
  rotate?: number;
  [key: string]: unknown; // Allow other element-specific properties 允许其他元素特定属性
};

/**
 * Highlight options
 * 高亮选项
 */
export interface HighlightOptions {
  duration?: number; // milliseconds 毫秒
  color?: string;
  style?: 'outline' | 'fill' | 'shadow';
}

/**
 * Spotlight options
 * 聚光灯选项
 */
export interface SpotlightOptions {
  duration?: number;
  radius?: number;
  dimness?: number; // 0-1, background dimming level 0-1，背景暗淡级别
}

// ==================== Store Interface ====================
// ==================== Store接口 ====================

/**
 * Stage Store interface (for dependency injection)
 * Stage Store接口（用于依赖注入）
 */
export interface StageStore {
  getState: () => {
    stage: Stage | null;
    scenes: Scene[];
    currentSceneId: string | null;
    mode: StageMode;
  };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  setState: (partial: any) => void;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  subscribe: (listener: (state: any, prevState: any) => void) => () => void;
}
