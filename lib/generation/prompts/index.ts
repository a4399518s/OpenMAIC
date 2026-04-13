/**
 * Prompt System - Simplified prompt management
 * 提示系统 - 简化的提示管理
 *
 * Features:
 * 功能：
 * - File-based prompt storage in templates/
 * - 基于文件的提示存储在templates/中
 * - Snippet composition via {{snippet:name}} syntax
 * - 通过{{snippet:name}}语法组合代码片段
 * - Variable interpolation via {{variable}} syntax
 * - 通过{{variable}}语法进行变量插值
 */

// Types
// 类型
export type { PromptId, SnippetId, LoadedPrompt } from './types';

// Loader functions
// 加载器函数
export {
  loadPrompt,
  loadSnippet,
  buildPrompt,
  interpolateVariables,
  clearPromptCache,
} from './loader';

// Prompt IDs constant
export const PROMPT_IDS = {
  REQUIREMENTS_TO_OUTLINES: 'requirements-to-outlines',
  WEB_SEARCH_QUERY_REWRITE: 'web-search-query-rewrite',
  SLIDE_CONTENT: 'slide-content',
  QUIZ_CONTENT: 'quiz-content',
  SLIDE_ACTIONS: 'slide-actions',
  QUIZ_ACTIONS: 'quiz-actions',
  INTERACTIVE_SCIENTIFIC_MODEL: 'interactive-scientific-model',
  INTERACTIVE_HTML: 'interactive-html',
  INTERACTIVE_ACTIONS: 'interactive-actions',
  PBL_ACTIONS: 'pbl-actions',
} as const;
