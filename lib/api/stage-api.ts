/**
 * Stage API - AI Agent Toolkit
 * AI Agent工具包 - 为AI代理提供完整的Stage操作接口以创建和管理课程内容
 *
 * Provides a complete Stage operation interface for AI Agents to create and manage course content
 * 为AI代理提供完整的Stage操作接口以创建和管理课程内容
 *
 * Design Principles:
 * 1. Type Safety: Fully leverage TypeScript's type system
 * 2. Ease of Use: Provide high-level abstractions with clear, intuitive API naming
 * 3. Extensibility: Support adding new scene types in the future
 * 4. Idempotency: Multiple calls with the same parameters produce the same result
 * 5. Error Handling: Return explicit success/failure status and error messages
 *
 * 设计原则：
 * 1. 类型安全：充分利用TypeScript的类型系统
 * 2. 易用性：提供高级抽象，具有清晰直观的API命名
 * 3. 可扩展性：支持未来添加新的场景类型
 * 4. 幂等性：相同参数的多次调用产生相同的结果
 * 5. 错误处理：返回明确的成功/失败状态和错误信息
 *
 * @example
 * ```typescript
 * const api = createStageAPI(stageStore);
 *
 * // Create a new scene
 * // 创建新场景
 * const sceneId = api.scene.create({
 *   type: 'slide',
 *   title: 'Introduction',
 *   // speech is now in actions
 *   // 语音现在在actions中
 * });
 *
 * // Add an element
 * // 添加元素
 * const elementId = api.element.add(sceneId, {
 *   type: 'text',
 *   content: 'Hello World',
 *   left: 100,
 *   top: 100
 * });
 *
 * // Highlight an element (teaching feature)
 * // 高亮元素（教学功能）
 * api.canvas.highlight(sceneId, elementId, 3000);
 * ```
 */

// Re-export all types
// 重新导出所有类型
export type {
  APIResult,
  CreateSceneParams,
  CreateElementParams,
  HighlightOptions,
  SpotlightOptions,
  StageStore,
} from './stage-api-types';

// Re-export utility functions that were previously accessible
// 重新导出之前可访问的实用函数
export {
  generateId,
  validateSceneId,
  getScene,
  createDefaultContent,
  createDefaultSlideContent,
  createDefaultQuizContent,
  createDefaultInteractiveContent,
  createDefaultPBLContent,
} from './stage-api-defaults';

// Import sub-API factories
// 导入子API工厂
import { createSceneAPI } from './stage-api-scene';
import { createElementAPI } from './stage-api-element';
import { createCanvasAPI } from './stage-api-canvas';
import { createNavigationAPI } from './stage-api-navigation';
import { createWhiteboardAPI } from './stage-api-whiteboard';
import { createModeAPI, createStageMetaAPI } from './stage-api-mode';
import type { StageStore } from './stage-api-types';

// ==================== Stage API Implementation ====================
// ==================== Stage API实现 ====================

/**
 * Create a Stage API instance
 * 创建Stage API实例
 *
 * @param store - Zustand store instance
 * @returns Stage API object
 */
export function createStageAPI(store: StageStore) {
  return {
    scene: createSceneAPI(store),
    navigation: createNavigationAPI(store),
    element: createElementAPI(store),
    canvas: createCanvasAPI(store),
    whiteboard: createWhiteboardAPI(store),
    mode: createModeAPI(store),
    stage: createStageMetaAPI(store),
  };
}

// ==================== Type Exports ====================
// ==================== 类型导出 ====================

export type StageAPI = ReturnType<typeof createStageAPI>;
