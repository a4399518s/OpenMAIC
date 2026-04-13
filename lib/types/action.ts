/**
 * Unified Action System
 * 统一操作系统
 *
 * Actions are the sole mechanism for agents to interact with the presentation.
 * 操作是智能体与演示文稿交互的唯一机制
 * Two categories:
 * 两类：
 * - Fire-and-forget: visual effects on slides (spotlight, laser)
 * - 即发即忘：幻灯片上的视觉效果（聚光灯、激光笔）
 * - Synchronous: must wait for completion before next action (speech, whiteboard, discussion)
 * - 同步：必须等待完成后才能执行下一个操作（语音、白板、讨论）
 *
 * Both online (streaming) and offline (playback) paths consume the same Action types.
 * 线上（流式）和线下（回放）路径都使用相同的操作类型
 */

// ==================== Base ==================== 基础

export interface ActionBase {
  id: string;
  title?: string;
  description?: string;
}

// ==================== Fire-and-forget actions ==================== 即发即忘操作

/** Spotlight — focus on a single element, dim everything else 聚光灯 — 聚焦单个元素，调暗其他一切 */
export interface SpotlightAction extends ActionBase {
  type: 'spotlight';
  elementId: string;
  dimOpacity?: number; // default 0.5 默认0.5
}

/** Laser — point at an element with a laser effect 激光 — 用激光效果指向元素 */
export interface LaserAction extends ActionBase {
  type: 'laser';
  elementId: string;
  color?: string; // default '#ff0000' 默认'#ff0000'
}

// ==================== Synchronous actions ==================== 同步操作

/** Speech — teacher narration (wait for TTS to finish) 语音 — 教师叙述（等待TTS完成） */
export interface SpeechAction extends ActionBase {
  type: 'speech';
  text: string;
  audioId?: string;
  audioUrl?: string; // Server-generated TTS audio URL 服务端生成的TTS音频URL
  voice?: string;
  speed?: number; // default 1.0 默认1.0
}

/** Open whiteboard (wait for animation) 打开白板（等待动画） */
export interface WbOpenAction extends ActionBase {
  type: 'wb_open';
}

/** Draw text on whiteboard (wait for render) 在白板上绘制文本（等待渲染） */
export interface WbDrawTextAction extends ActionBase {
  type: 'wb_draw_text';
  elementId?: string; // Custom element ID for later reference (e.g. wb_delete) 自定义元素ID用于后续引用（例如wb_delete）
  content: string; // HTML string or plain text HTML字符串或纯文本
  x: number;
  y: number;
  width?: number; // default 400 默认400
  height?: number; // default 100 默认100
  fontSize?: number; // default 18 默认18
  color?: string; // default '#333333' 默认'#333333'
}

/** Draw shape on whiteboard (wait for render) 在白板上绘制形状（等待渲染） */
export interface WbDrawShapeAction extends ActionBase {
  type: 'wb_draw_shape';
  elementId?: string; // Custom element ID for later reference (e.g. wb_delete) 自定义元素ID用于后续引用（例如wb_delete）
  shape: 'rectangle' | 'circle' | 'triangle';
  x: number;
  y: number;
  width: number;
  height: number;
  fillColor?: string; // default '#5b9bd5' 默认'#5b9bd5'
}

/** Draw chart on whiteboard (wait for render) 在白板上绘制图表（等待渲染） */
export interface WbDrawChartAction extends ActionBase {
  type: 'wb_draw_chart';
  elementId?: string; // Custom element ID for later reference (e.g. wb_delete) 自定义元素ID用于后续引用（例如wb_delete）
  chartType: 'bar' | 'column' | 'line' | 'pie' | 'ring' | 'area' | 'radar' | 'scatter';
  x: number;
  y: number;
  width: number;
  height: number;
  data: {
    labels: string[];
    legends: string[];
    series: number[][];
  };
  themeColors?: string[];
}

/** Draw LaTeX formula on whiteboard (wait for render) 在白板上绘制LaTeX公式（等待渲染） */
export interface WbDrawLatexAction extends ActionBase {
  type: 'wb_draw_latex';
  elementId?: string; // Custom element ID for later reference (e.g. wb_delete) 自定义元素ID用于后续引用（例如wb_delete）
  latex: string;
  x: number;
  y: number;
  width?: number; // default 400 默认400
  height?: number; // auto-calculated based on formula aspect ratio 根据公式长宽比自动计算
  color?: string; // default '#000000' 默认'#000000'
}

/** Draw table on whiteboard (wait for render) 在白板上绘制表格（等待渲染） */
export interface WbDrawTableAction extends ActionBase {
  type: 'wb_draw_table';
  elementId?: string; // Custom element ID for later reference (e.g. wb_delete) 自定义元素ID用于后续引用（例如wb_delete）
  x: number;
  y: number;
  width: number;
  height: number;
  data: string[][]; // Simplified 2D string array, first row is header 简化的2D字符串数组，第一行是表头
  outline?: { width: number; style: string; color: string };
  theme?: { color: string };
}

/** Draw line/arrow on whiteboard (wait for render) 在白板上绘制线条/箭头（等待渲染） */
export interface WbDrawLineAction extends ActionBase {
  type: 'wb_draw_line';
  elementId?: string; // Custom element ID for later reference (e.g. wb_delete) 自定义元素ID用于后续引用（例如wb_delete）
  startX: number; // Start X position (0-1000) 起始X位置（0-1000）
  startY: number; // Start Y position (0-562) 起始Y位置（0-562）
  endX: number; // End X position (0-1000) 结束X位置（0-1000）
  endY: number; // End Y position (0-562) 结束Y位置（0-562）
  color?: string; // Default '#333333' 默认'#333333'
  width?: number; // Line width, default 2 线宽，默认2
  style?: 'solid' | 'dashed'; // Default 'solid' 默认'solid'
  points?: ['', 'arrow'] | ['arrow', ''] | ['arrow', 'arrow'] | ['', '']; // Endpoint markers, default ['', ''] 端点标记，默认['', '']
}

/** Clear all whiteboard elements 清除所有白板元素 */
export interface WbClearAction extends ActionBase {
  type: 'wb_clear';
}

/** Delete a specific whiteboard element by ID 按ID删除特定白板元素 */
export interface WbDeleteAction extends ActionBase {
  type: 'wb_delete';
  elementId: string;
}

/** Close whiteboard (wait for animation) 关闭白板（等待动画） */
export interface WbCloseAction extends ActionBase {
  type: 'wb_close';
}

/** Play video — start playback of a video element on the slide 播放视频 — 开始播放幻灯片上的视频元素 */
export interface PlayVideoAction extends ActionBase {
  type: 'play_video';
  elementId: string;
}

/** Discussion — trigger a roundtable discussion 讨论 — 触发圆桌讨论 */
export interface DiscussionAction extends ActionBase {
  type: 'discussion';
  topic: string;
  prompt?: string;
  agentId?: string;
}

// ==================== Union type ==================== 联合类型

export type Action =
  | SpotlightAction
  | LaserAction
  | PlayVideoAction
  | SpeechAction
  | WbOpenAction
  | WbDrawTextAction
  | WbDrawShapeAction
  | WbDrawChartAction
  | WbDrawLatexAction
  | WbDrawTableAction
  | WbDrawLineAction
  | WbClearAction
  | WbDeleteAction
  | WbCloseAction
  | DiscussionAction;

export type ActionType = Action['type'];

/** Action types that fire immediately without blocking 立即触发不阻塞的操作类型 */
export const FIRE_AND_FORGET_ACTIONS: ActionType[] = ['spotlight', 'laser'];

/** Action types that only work on slide scenes (require slide canvas elements) 仅在幻灯片场景中工作的操作类型（需要幻灯片画布元素） */
export const SLIDE_ONLY_ACTIONS: ActionType[] = ['spotlight', 'laser'];

/** Action types that must complete before the next action runs 必须在下一个操作运行前完成的操作类型 */
export const SYNC_ACTIONS: ActionType[] = [
  'speech',
  'play_video',
  'wb_open',
  'wb_draw_text',
  'wb_draw_shape',
  'wb_draw_chart',
  'wb_draw_latex',
  'wb_draw_table',
  'wb_draw_line',
  'wb_clear',
  'wb_delete',
  'wb_close',
  'discussion',
];

// ==================== Canvas utility types (non-action) ==================== 画布工具类型（非操作）

/**
 * Percentage-based geometry (0-100 coordinate system)
 * Used by spotlight/laser overlays for responsive positioning.
 * 基于百分比的图形（0-100坐标系）
 * 用于聚光灯/激光覆盖层的响应式定位
 */
export interface PercentageGeometry {
  x: number; // 0-100 0-100
  y: number; // 0-100 0-100
  w: number; // 0-100 0-100
  h: number; // 0-100 0-100
  centerX: number; // 0-100 0-100
  centerY: number; // 0-100 0-100
}
