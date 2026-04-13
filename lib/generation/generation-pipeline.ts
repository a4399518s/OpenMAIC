/**
 * Two-Stage Generation Pipeline
 * 两阶段生成流水线
 *
 * Barrel re-export — all symbols previously exported from this file
 * 木桶重新导出 — 所有之前从此文件导出的符号现在分布在专注的子模块中。
 */

// Types
// 类型
export type {
  AgentInfo,
  SceneGenerationContext,
  GeneratedSlideData,
  GenerationResult,
  GenerationCallbacks,
  AICallFn,
} from './pipeline-types';

// Prompt formatters
// 提示格式化器
export {
  buildCourseContext,
  formatAgentsForPrompt,
  formatTeacherPersonaForPrompt,
  formatImageDescription,
  formatImagePlaceholder,
  buildVisionUserContent,
} from './prompt-formatters';

// JSON repair
// JSON 修复
export { parseJsonResponse, tryParseJson } from './json-repair';

// Outline generator (Stage 1)
// 大纲生成器（第一阶段）
export { generateSceneOutlinesFromRequirements, applyOutlineFallbacks } from './outline-generator';

// Scene generator (Stage 2)
// 场景生成器（第二阶段）
export {
  generateFullScenes,
  generateSceneContent,
  generateSceneActions,
  createSceneWithActions,
} from './scene-generator';

// Scene builder (standalone)
// 场景构建器（独立）
export {
  buildSceneFromOutline,
  buildCompleteScene,
  uniquifyMediaElementIds,
} from './scene-builder';

// Pipeline runner
// 流水线运行器
export { createGenerationSession, runGenerationPipeline } from './pipeline-runner';
