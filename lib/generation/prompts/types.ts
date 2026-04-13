/**
 * Simplified prompt system type definitions
 * 简化的提示系统类型定义
 */

/** Prompt template identifier */
// 提示模板标识符
export type PromptId =
  | 'requirements-to-outlines'
  | 'web-search-query-rewrite'
  | 'slide-content'
  | 'quiz-content'
  | 'slide-actions'
  | 'quiz-actions'
  | 'interactive-scientific-model'
  | 'interactive-html'
  | 'interactive-actions'
  | 'pbl-actions';

/**
 * Snippet identifier
 * 代码片段标识符
 */
export type SnippetId = 'json-output-rules' | 'element-types' | 'action-types';

/**
 * Loaded prompt template
 * 已加载的提示模板
 */
export interface LoadedPrompt {
  id: PromptId;
  systemPrompt: string;
  userPromptTemplate: string;
}
