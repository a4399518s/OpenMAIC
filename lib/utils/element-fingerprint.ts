import type { PPTElement } from '@/lib/types/slides';

/**
 * Extract the semantic payload for each element type.
 * 提取每个元素类型的语义负载
 * Used by elementFingerprint to detect content-only changes
 * 用于elementFingerprint检测仅内容变更
 * (same id/position but different text, chart data, media src, etc.).
 * （相同id/位置但文本、图表数据、媒体src等不同）
 */
function semanticPart(e: PPTElement): unknown {
  switch (e.type) {
    case 'text':
      return { content: e.content };
    case 'image':
      return { src: e.src };
    case 'shape':
      return {
        path: e.path,
        fill: e.fill,
        text: e.text?.content ?? '',
        gradient: e.gradient ?? null,
        pattern: e.pattern ?? null,
      };
    case 'line':
      return {
        start: e.start,
        end: e.end,
        color: e.color,
        style: e.style,
        points: e.points,
      };
    case 'chart':
      return {
        chartType: e.chartType,
        data: e.data,
        themeColors: e.themeColors,
      };
    case 'table':
      return {
        data: e.data.map((row) => row.map((c) => c.text)),
        colWidths: e.colWidths,
        theme: e.theme ?? null,
      };
    case 'latex':
      return { latex: e.latex };
    case 'video':
      return { src: e.src, poster: e.poster ?? '' };
    case 'audio':
      return { src: e.src };
    default: {
      const exhaustiveCheck: never = e;
      return exhaustiveCheck;
    }
  }
}

/**
 * Generate a fingerprint string for a list of whiteboard elements.
 * 为白板元素列表生成指纹字符串
 * Used for change detection and deduplication in history snapshots.
 * 用于历史快照中的变更检测和去重
 *
 * Covers both geometry (id, position, size) AND semantic content
 * 覆盖几何（id、位置、大小）和语义内容
 * via structured JSON.stringify — avoids delimiter-collision issues
 * 通过结构化JSON.stringify——避免分隔符冲突问题
 * that hand-concatenated strings would have with rich-text HTML content.
 * 手写连接字符串与富文本HTML内容会遇到的
 */
export function elementFingerprint(els: PPTElement[]): string {
  return JSON.stringify(
    els.map((e) => ({
      id: e.id,
      left: e.left ?? 0,
      top: e.top ?? 0,
      width: 'width' in e ? e.width : 0,
      height: 'height' in e && e.height != null ? e.height : 0,
      sem: semanticPart(e),
    })),
  );
}
