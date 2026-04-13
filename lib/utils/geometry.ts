import type { PPTElement } from '@/lib/types/slides';
import type { PercentageGeometry } from '@/lib/types/action';

/**
 * Calculate percentage coordinates (0-100) for an element
 * 计算元素的百分比坐标（0-100）
 *
 * @param element - PPT element
 * @param element - PPT元素
 * @param viewportSize - Viewport width base, default 1000px
 * @param viewportSize - 视口宽度基准，默认1000px
 * @returns Percentage geometry info, or null if the element has no position info
 * @returns 百分比几何信息，如果元素没有位置信息则返回null
 */
export function getElementPercentageGeometry(
  element: PPTElement,
  viewportSize: number = 1000,
): PercentageGeometry | null {
  // Only positioned elements have left/top/width/height
  // 只有定位元素才有left/top/width/height
  if (
    !('left' in element) ||
    !('top' in element) ||
    !('width' in element) ||
    !('height' in element)
  ) {
    return null;
  }

  const { left, top, width, height } = element;

  // Calculate percentage coordinates (relative to viewportSize)
  // 计算百分比坐标（相对于viewportSize）
  const x = (left / viewportSize) * 100;
  const y = (top / (viewportSize * 0.5625)) * 100; // 16:9 ratio
  const w = (width / viewportSize) * 100;
  const h = (height / (viewportSize * 0.5625)) * 100;

  // Calculate center point
  // 计算中心点
  const centerX = x + w / 2;
  const centerY = y + h / 2;

  return {
    x,
    y,
    w,
    h,
    centerX,
    centerY,
  };
}

/**
 * Find percentage geometry info by scene and element ID
 * 通过场景和元素ID查找百分比几何信息
 *
 * @param scene - Scene object
 * @param scene - 场景对象
 * @param elementId - Element ID
 * @param elementId - 元素ID
 * @param viewportSize - Viewport width base, default 1000px
 * @param viewportSize - 视口宽度基准，默认1000px
 * @returns Percentage geometry info, or null if element is not found or has no position info
 * @returns 百分比几何信息，如果未找到元素或元素没有位置信息则返回null
 */
export function findElementGeometry(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- scene can be old or new format with different shapes
  scene: Record<string, any>,
  elementId: string,
  viewportSize: number = 1000,
): PercentageGeometry | null {
  // Support two scene structures:
  // 支持两种场景结构：
  // 1. scene.elements (old format)
  // 1. scene.elements（旧格式）
  // 2. scene.content.canvas.elements (new format)
  // 2. scene.content.canvas.elements（新格式）
  let elements: PPTElement[] | undefined;

  if (scene.type === 'slide') {
    if (scene.elements) {
      // Old format
      // 旧格式
      elements = scene.elements;
    } else if (scene.content?.canvas?.elements) {
      // New format
      // 新格式
      elements = scene.content.canvas.elements;
    }
  }

  if (!elements) {
    return null;
  }

  const element = elements.find((el: PPTElement) => el.id === elementId);
  if (!element) {
    return null;
  }

  return getElementPercentageGeometry(element, viewportSize);
}

/**
 * Calculate which corner has the shortest distance to the element center
 * 计算哪个角落到元素中心的距离最短
 *
 * @param geometry - Percentage geometry info
 * @param geometry - 百分比几何信息
 * @returns Nearest corner coordinates { x: 0-100, y: 0-100 }
 * @returns 最近角落坐标 { x: 0-100, y: 0-100 }
 */
export function findNearestCorner(geometry: PercentageGeometry): {
  x: number;
  y: number;
} {
  const { centerX, centerY } = geometry;

  // Coordinates of the four corners
  // 四个角落的坐标
  const corners = [
    { x: 0, y: 0 }, // Top-left
    { x: 100, y: 0 }, // Top-right
    { x: 0, y: 100 }, // Bottom-left
    { x: 100, y: 100 }, // Bottom-right
  ];

  // Calculate distances and find the nearest corner
  // 计算距离并找到最近的角落
  let minDistance = Infinity;
  let nearestCorner = corners[0];

  for (const corner of corners) {
    const distance = Math.sqrt(Math.pow(corner.x - centerX, 2) + Math.pow(corner.y - centerY, 2));
    if (distance < minDistance) {
      minDistance = distance;
      nearestCorner = corner;
    }
  }

  return nearestCorner;
}
