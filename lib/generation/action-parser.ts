/**
 * Action Parser - converts structured JSON Array output to Action[]
 * 动作解析器 - 将结构化的JSON数组输出转换为Action[]
 *
 * Bridges the stateless-generate parser (used for online streaming) with the
 * 桥接无状态生成解析器（用于在线流式传输）与离线生成流水线，产生类型化的Action对象，
 * offline generation pipeline, producing typed Action objects that preserve
 * 保留LLM输出的原始交错顺序。
 * the original interleaving order from the LLM output.
 *
 * For complete (non-streaming) responses, uses JSON.parse with partial-json
 * 对于完整（非流式）响应，使用JSON.parse并回退到partial-json以提高鲁棒性。
 * fallback for robustness.
 */

import type { Action, ActionType } from '@/lib/types/action';
import { SLIDE_ONLY_ACTIONS } from '@/lib/types/action';
import { nanoid } from 'nanoid';
import { parse as parsePartialJson, Allow } from 'partial-json';
import { jsonrepair } from 'jsonrepair';
import { createLogger } from '@/lib/logger';
const log = createLogger('ActionParser');

/**
 * Strip markdown code fences (```json ... ``` or ``` ... ```) from a response string.
 * 从响应字符串中剥离markdown代码 fences（```json ... ``` 或 ``` ... ```）。
 */
function stripCodeFences(text: string): string {
  // Remove opening ```json or ``` and closing ```
  // 移除开头的 ```json 或 ``` 和结尾的 ```
  return text.replace(/^```(?:json)?\s*\n?/i, '').replace(/\n?\s*```\s*$/i, '');
}

/**
 * Parse a complete LLM response in JSON Array format into an ordered Action[] array.
 * 将完整的LLM响应的JSON数组格式解析为有序的Action[]数组。
 *
 * Expected format (new):
 * 预期格式（新）：
 * [{"type":"action","name":"spotlight","params":{"elementId":"..."}},
 *  {"type":"text","content":"speech content"},...]
 *
 * Also supports legacy format:
 * 也支持旧格式：
 * [{"type":"action","tool_name":"spotlight","parameters":{"elementId":"..."}},...]
 *
 * Text items become `speech` actions; action items are converted to their
 * 文本项变为`speech`动作；动作项转换为其各自的动作类型（spotlight、discussion等）。
 * respective action types (spotlight, discussion, etc.).
 * 原始交错顺序被保留。
 * The original interleaving order is preserved.
 */
export function parseActionsFromStructuredOutput(
  response: string,
  sceneType?: string,
  allowedActions?: string[],
): Action[] {
  // Step 1: Strip markdown code fences if present
  // 第一步：如果存在则剥离markdown代码 fences
  const cleaned = stripCodeFences(response.trim());

  // Step 2: Find the JSON array range
  // 第二步：查找JSON数组范围
  const startIdx = cleaned.indexOf('[');
  const endIdx = cleaned.lastIndexOf(']');

  if (startIdx === -1) {
    log.warn('No JSON array found in response');
    return [];
  }

  const jsonStr = endIdx > startIdx ? cleaned.slice(startIdx, endIdx + 1) : cleaned.slice(startIdx); // unclosed array — let partial-json handle it
  // 未闭合数组 — 让partial-json处理

  // Step 3: Parse — try JSON.parse first, then jsonrepair, fallback to partial-json
  // 第三步：解析 — 首先尝试JSON.parse，然后jsonrepair，回退到partial-json
  let items: unknown[];
  try {
    items = JSON.parse(jsonStr);
  } catch {
    // Try jsonrepair to fix malformed JSON (e.g. unescaped quotes in Chinese text)
    // 尝试使用jsonrepair修复格式错误的JSON（例如中文文本中未转义的引号）
    try {
      items = JSON.parse(jsonrepair(jsonStr));
      log.info('Recovered malformed JSON via jsonrepair');
    } catch {
      try {
        items = parsePartialJson(
          jsonStr,
          Allow.ARR | Allow.OBJ | Allow.STR | Allow.NUM | Allow.BOOL | Allow.NULL,
        );
      } catch (e) {
        log.warn('Failed to parse JSON array:', (e as Error).message);
        return [];
      }
    }
  }

  if (!Array.isArray(items)) {
    log.warn('Parsed result is not an array');
    return [];
  }

  // Step 4: Convert items to Action[]
  // 第四步：将项转换为Action[]
  const actions: Action[] = [];

  for (const item of items) {
    if (!item || typeof item !== 'object' || !('type' in item)) continue;
    const typedItem = item as Record<string, unknown>;

    if (typedItem.type === 'text') {
      const text = ((typedItem.content as string) || '').trim();
      if (text) {
        actions.push({
          id: `action_${nanoid(8)}`,
          type: 'speech',
          text,
        });
      }
    } else if (typedItem.type === 'action') {
      try {
        // Support both new format (name/params) and legacy format (tool_name/parameters)
        // 支持新格式（name/params）和旧格式（tool_name/parameters）
        const actionName = typedItem.name || typedItem.tool_name;
        const actionParams = (typedItem.params || typedItem.parameters || {}) as Record<
          string,
          unknown
        >;
        actions.push({
          id: (typedItem.action_id || typedItem.tool_id || `action_${nanoid(8)}`) as string,
          type: actionName as Action['type'],
          ...actionParams,
        } as Action);
      } catch (_e) {
        log.warn('Invalid action item, skipping:', JSON.stringify(typedItem).slice(0, 100));
      }
    }
  }

  // Step 5: Post-processing — discussion must be the last action, and at most one
  // 第五步：后处理 — discussion必须是最后一个动作，最多一个
  const discussionIdx = actions.findIndex((a) => a.type === 'discussion');
  if (discussionIdx !== -1 && discussionIdx < actions.length - 1) {
    actions.splice(discussionIdx + 1);
  }

  // Step 6: Filter out slide-only actions for non-slide scenes (defense in depth)
  // 第六步：为非slide场景过滤slide-only动作（深度防御）
  let result = actions;
  if (sceneType && sceneType !== 'slide') {
    const before = result.length;
    result = result.filter((a) => !SLIDE_ONLY_ACTIONS.includes(a.type as ActionType));
    if (result.length < before) {
      log.info(`Stripped ${before - result.length} slide-only action(s) from ${sceneType} scene`);
    }
  }

  // Step 7: Filter by allowedActions whitelist (defense in depth for role-based isolation)
  // 第七步：通过allowedActions白名单过滤（基于角色的隔离的深度防御）
  // Catches hallucinated actions not in the agent's permitted set, e.g. a student agent
  // 捕获智能体允许集合中未包含的幻觉动作，例如学生智能体在聊天历史中看到教师动作后模仿spotlight/laser。
  // mimicking spotlight/laser after seeing teacher actions in chat history.
  if (allowedActions && allowedActions.length > 0) {
    const before = result.length;
    result = result.filter((a) => a.type === 'speech' || allowedActions.includes(a.type));
    if (result.length < before) {
      log.info(
        `Stripped ${before - result.length} disallowed action(s) by allowedActions whitelist`,
      );
    }
  }

  return result;
}
