import { create } from 'zustand';
import { createSelectors } from '@/lib/utils/create-selectors';
import type { TextAttrs } from '@/lib/prosemirror/utils';
import { defaultRichTextAttrs } from '@/lib/prosemirror/utils';
import type { TextFormatPainter, ShapeFormatPainter, CreatingElement } from '@/lib/types/edit';
import type { PercentageGeometry } from '@/lib/types/action';

/**
 * Spotlight options
 * 聚光灯选项
 */
export interface SpotlightOptions {
  radius?: number; // Spotlight radius (pixels) / 聚光灯半径（像素）
  dimness?: number; // Background dimming level (0-1) / 背景变暗级别（0-1）
  transition?: number; // Transition animation duration (milliseconds) / 过渡动画时长（毫秒）
}

/**
 * Highlight overlay options
 * 高亮覆盖层选项
 */
export interface HighlightOverlayOptions {
  color?: string; // Highlight color / 高亮颜色
  opacity?: number; // Highlight opacity (0-1) / 高亮不透明度（0-1）
  borderWidth?: number; // Border width / 边框宽度
  animated?: boolean; // Whether to animate / 是否动画
}

/**
 * Laser pointer options
 * 激光指针选项
 */
export interface LaserOptions {
  color?: string; // Laser pointer color, default red / 激光指针颜色，默认为红色
  duration?: number; // Duration (milliseconds) / 持续时间（毫秒）
}

/**
 * Canvas Store - Manages all UI state of the Canvas editor
 * Canvas存储库 - 管理Canvas编辑器的所有UI状态
 *
 * Responsibilities:
 * 职责：
 * - Element selection state (selected, handling, editing)
 * - 元素选择状态（已选、处理中、编辑中）
 * - Canvas viewport state (zoom, drag, ruler, grid)
 * - Canvas视口状态（缩放、拖动、标尺、网格）
 * - Toolbar and panel state
 * - 工具栏和面板状态
 * - Element being created
 * - 正在创建的元素
 * - Rich text editing state
 * - 富文本编辑状态
 * - Format painter state
 * - 格式刷状态
 *
 * Note: Does not manage slide data (elements, background, etc.), which is managed by Scene Context
 * 注意：不管理幻灯片数据（元素、背景等），这些由场景上下文管理
 */

// ==================== Store Interface ====================
// ==================== 存储库接口 ====================

interface CanvasState {
  // ===== Element selection state =====
  // ===== 元素选择状态 =====
  activeElementIdList: string[]; // Currently selected element IDs / 当前选中的元素ID
  handleElementId: string; // Element being operated (drag, resize, etc.) / 正在操作的元素（拖动、调整大小等）
  activeGroupElementId: string; // Selected child element within a group / 组内选中的子元素
  editingElementId: string; // Element being edited (e.g., text editing) / 正在编辑的元素（例如文本编辑）
  hiddenElementIdList: string[]; // Hidden element IDs / 隐藏的元素ID

  // ===== Teaching feature state =====
  // ===== 教学功能状态 =====
  spotlightElementId: string; // Element focused by spotlight / 聚光灯聚焦的元素
  spotlightOptions: SpotlightOptions | null; // Spotlight configuration / 聚光灯配置
  spotlightMode: 'pixel' | 'percentage'; // Spotlight mode: pixel or percentage / 聚光灯模式：像素或百分比
  spotlightPercentageGeometry: PercentageGeometry | null; // Percentage mode geometry info / 百分比模式几何信息
  highlightedElementIds: string[]; // Highlighted element IDs / 高亮的元素ID
  highlightOptions: HighlightOverlayOptions | null; // Highlight configuration / 高亮配置
  laserElementId: string; // Element focused by laser pointer / 激光指针聚焦的元素
  laserOptions: LaserOptions | null; // Laser pointer configuration / 激光指针配置
  zoomTarget: { elementId: string; scale: number } | null; // Zoom target / 缩放目标

  // ===== Canvas viewport state =====
  // ===== Canvas视口状态 =====
  canvasScale: number; // Canvas actual zoom scale / Canvas实际缩放比例
  canvasPercentage: number; // Canvas percentage (used to calculate canvasScale) / Canvas百分比（用于计算canvasScale）
  viewportSize: number; // Viewport width base (default 1000px) / 视口宽度基准（默认1000px）
  viewportRatio: number; // Viewport aspect ratio (default 0.5625, i.e. 16:9) / 视口宽高比（默认0.5625，即16:9）
  canvasDragged: boolean; // Whether canvas is being dragged / Canvas是否正在拖动

  // ===== Display aids =====
  // ===== 显示辅助 =====
  showRuler: boolean; // Show ruler / 显示标尺
  gridLineSize: number; // Grid line size (0 means hidden) / 网格线大小（0表示隐藏）

  // ===== Toolbar and panels =====
  // ===== 工具栏和面板 =====
  toolbarState: 'design' | 'ai' | 'elAnimation'; // Right toolbar state / 右侧工具栏状态
  showSelectPanel: boolean; // Selection panel / 选择面板
  showSearchPanel: boolean; // Find and replace panel / 查找和替换面板

  // ===== Element creation =====
  // ===== 元素创建 =====
  creatingElement: CreatingElement | null; // Element being created (needs draw-to-insert) / 正在创建的元素（需要绘制插入）
  creatingCustomShape: boolean; // Drawing custom shape (arbitrary polygon) / 绘制自定义形状（任意多边形）

  // ===== Editing state =====
  // ===== 编辑状态 =====
  isScaling: boolean; // Element scaling in progress / 元素缩放进行中
  clipingImageElementId: string; // Image being cropped / 正在裁剪的图像
  richTextAttrs: TextAttrs; // Rich text editing state / 富文本编辑状态

  // ===== Format painter =====
  // ===== 格式刷 =====
  textFormatPainter: TextFormatPainter | null; // Text format painter / 文本格式刷
  shapeFormatPainter: ShapeFormatPainter | null; // Shape format painter / 形状格式刷

  // ===== Video playback =====
  // ===== 视频播放 =====
  playingVideoElementId: string; // Video element currently playing / 当前播放的视频元素

  // ===== Whiteboard =====
  // ===== 白板 =====
  whiteboardOpen: boolean; // Whether whiteboard is open / 白板是否打开
  whiteboardClearing: boolean; // Whiteboard clear animation in progress / 白板清除动画进行中

  // ===== Other =====
  // ===== 其他 =====
  thumbnailsFocus: boolean; // Whether left thumbnail area is focused / 左侧缩略图区域是否聚焦
  editorAreaFocus: boolean; // Whether editor area is focused / 编辑器区域是否聚焦
  disableHotkeys: boolean; // Whether hotkeys are disabled / 快捷键是否禁用
  selectedTableCells: string[]; // Selected table cells / 选中的表格单元格

  // ===== Actions =====
  // ===== 操作 =====

  // ----- Element selection -----
  setActiveElementIdList: (ids: string[]) => void;
  setHandleElementId: (id: string) => void;
  setActiveGroupElementId: (id: string) => void;
  setEditingElementId: (id: string) => void;
  setHiddenElementIdList: (ids: string[]) => void;
  clearSelection: () => void; // Clear all selections

  // ----- Canvas viewport -----
  setCanvasScale: (scale: number) => void;
  setCanvasPercentage: (percentage: number) => void;
  setViewportSize: (size: number) => void;
  setViewportRatio: (ratio: number) => void;
  setCanvasDragged: (dragged: boolean) => void;

  // ----- Display aids -----
  setRulerState: (show: boolean) => void;
  setGridLineSize: (size: number) => void;

  // ----- Toolbar and panels -----
  setToolbarState: (state: 'design' | 'ai') => void;
  setSelectPanelState: (show: boolean) => void;
  setSearchPanelState: (show: boolean) => void;

  // ----- Element creation -----
  setCreatingElement: (element: CreatingElement | null) => void;
  setCreatingCustomShapeState: (creating: boolean) => void;

  // ----- Editing state -----
  setScalingState: (isScaling: boolean) => void;
  setClipingImageElementId: (id: string) => void;
  setRichtextAttrs: (attrs: TextAttrs) => void;

  // ----- Format painter -----
  setTextFormatPainter: (painter: TextFormatPainter | null) => void;
  setShapeFormatPainter: (painter: ShapeFormatPainter | null) => void;

  // ----- Video playback -----
  playVideo: (elementId: string) => void;
  pauseVideo: () => void;

  // ----- Whiteboard -----
  setWhiteboardOpen: (open: boolean) => void;
  setWhiteboardClearing: (clearing: boolean) => void;

  // ----- Other -----
  setThumbnailsFocus: (focus: boolean) => void;
  setEditorAreaFocus: (focus: boolean) => void;
  setDisableHotkeysState: (disable: boolean) => void;
  setSelectedTableCells: (cells: string[]) => void;

  // ----- Teaching features -----
  setSpotlight: (elementId: string, options?: SpotlightOptions) => void;
  clearSpotlight: () => void;
  setSpotlightPercentage: (
    elementId: string,
    geometry: PercentageGeometry,
    options?: SpotlightOptions,
  ) => void;
  setHighlight: (elementIds: string[], options?: HighlightOverlayOptions) => void;
  clearHighlight: () => void;
  setLaser: (elementId: string, options?: LaserOptions) => void;
  clearLaser: () => void;
  setZoom: (elementId: string, scale: number) => void;
  clearZoom: () => void;
  clearAllEffects: () => void;

  // ----- Batch operations -----
  resetCanvasState: () => void; // Reset Canvas state (used when switching scenes)
}

// ==================== Initial State ====================

const initialState = {
  // Element selection
  activeElementIdList: [],
  handleElementId: '',
  activeGroupElementId: '',
  editingElementId: '',
  hiddenElementIdList: [],

  // Canvas viewport
  canvasScale: 1,
  canvasPercentage: 90,
  viewportSize: 1000,
  viewportRatio: 0.5625, // 16:9
  canvasDragged: false,

  // Display aids
  showRuler: false,
  gridLineSize: 0,

  // Toolbar and panels
  toolbarState: 'ai' as const,
  showSelectPanel: false,
  showSearchPanel: false,

  // Element creation
  creatingElement: null,
  creatingCustomShape: false,

  // Editing state
  isScaling: false,
  clipingImageElementId: '',
  richTextAttrs: defaultRichTextAttrs,

  // Format painter
  textFormatPainter: null,
  shapeFormatPainter: null,

  // Video playback
  playingVideoElementId: '',

  // Whiteboard
  whiteboardOpen: false,
  whiteboardClearing: false,

  // Other: false,
  editorAreaFocus: false,
  thumbnailsFocus: false,
  disableHotkeys: false,
  selectedTableCells: [],

  // Teaching features
  spotlightElementId: '',
  spotlightOptions: null,
  spotlightMode: 'pixel' as const,
  spotlightPercentageGeometry: null,
  highlightedElementIds: [],
  highlightOptions: null,
  laserElementId: '',
  laserOptions: null,
  zoomTarget: null,
};

// ==================== Store Implementation ====================

const useCanvasStoreBase = create<CanvasState>((set, get) => ({
  ...initialState,

  // ===== Element Selection Actions =====

  setActiveElementIdList: (ids) => {
    set({ activeElementIdList: ids });
    // Auto-set handleElementId: set to that element for single select, empty for multi-select or none
    if (ids.length === 1) {
      set({ handleElementId: ids[0] });
    } else if (ids.length === 0) {
      set({ handleElementId: '' });
    }
    // Auto-switch to design panel when elements are selected
    if (ids.length > 0) {
      set({ toolbarState: 'design' });
    }
  },

  setHandleElementId: (id) => set({ handleElementId: id }),

  setActiveGroupElementId: (id) => set({ activeGroupElementId: id }),

  setEditingElementId: (id) => set({ editingElementId: id }),

  setHiddenElementIdList: (ids) => set({ hiddenElementIdList: ids }),

  clearSelection: () => {
    set({
      activeElementIdList: [],
      handleElementId: '',
      activeGroupElementId: '',
      editingElementId: '',
    });
  },

  // ===== Canvas Viewport Actions =====

  setCanvasScale: (scale) => set({ canvasScale: scale }),

  setCanvasPercentage: (percentage) => set({ canvasPercentage: percentage }),

  setViewportSize: (size) => set({ viewportSize: size }),

  setViewportRatio: (ratio) => set({ viewportRatio: ratio }),

  setCanvasDragged: (dragged) => set({ canvasDragged: dragged }),

  // ===== Display Aids Actions =====

  setRulerState: (show) => set({ showRuler: show }),

  setGridLineSize: (size) => set({ gridLineSize: size }),

  // ===== Toolbar and Panel Actions =====

  setToolbarState: (toolbarState) => set({ toolbarState }),

  setSelectPanelState: (show) => set({ showSelectPanel: show }),

  setSearchPanelState: (show) => set({ showSearchPanel: show }),

  // ===== Element Creation Actions =====

  setCreatingElement: (element) => set({ creatingElement: element }),

  setCreatingCustomShapeState: (creating) => set({ creatingCustomShape: creating }),

  // ===== Editing State Actions =====

  setScalingState: (isScaling) => set({ isScaling }),

  setClipingImageElementId: (id) => set({ clipingImageElementId: id }),

  setRichtextAttrs: (attrs) => set({ richTextAttrs: attrs }),

  // ===== Format Painter Actions =====

  setTextFormatPainter: (painter) => set({ textFormatPainter: painter }),

  setShapeFormatPainter: (painter) => set({ shapeFormatPainter: painter }),

  // ===== Video Playback Actions =====

  playVideo: (elementId) => set({ playingVideoElementId: elementId }),

  pauseVideo: () => set({ playingVideoElementId: '' }),

  // ===== Whiteboard Actions =====

  setWhiteboardOpen: (open) => set({ whiteboardOpen: open }),
  setWhiteboardClearing: (clearing) => set({ whiteboardClearing: clearing }),

  // ===== Other Actions =====

  setThumbnailsFocus: (focus) => set({ thumbnailsFocus: focus }),

  setEditorAreaFocus: (focus) => set({ editorAreaFocus: focus }),

  setDisableHotkeysState: (disable) => set({ disableHotkeys: disable }),

  setSelectedTableCells: (cells) => set({ selectedTableCells: cells }),

  // ===== Teaching Feature Actions =====

  setSpotlight: (elementId, options = {}) => {
    set({
      spotlightElementId: elementId,
      spotlightMode: 'pixel',
      spotlightOptions: {
        radius: 200,
        dimness: 0.7,
        transition: 300,
        ...options,
      },
      spotlightPercentageGeometry: null,
    });
  },

  setSpotlightPercentage: (elementId, geometry, options = {}) => {
    set({
      spotlightElementId: elementId,
      spotlightMode: 'percentage',
      spotlightPercentageGeometry: geometry,
      spotlightOptions: {
        dimness: 0.7,
        transition: 300,
        ...options,
      },
    });
  },

  clearSpotlight: () => {
    set({
      spotlightElementId: '',
      spotlightOptions: null,
      spotlightMode: 'pixel',
      spotlightPercentageGeometry: null,
    });
  },

  setHighlight: (elementIds, options = {}) => {
    set({
      highlightedElementIds: elementIds,
      highlightOptions: {
        color: '#ff6b6b',
        opacity: 0.3,
        borderWidth: 3,
        animated: true,
        ...options,
      },
    });
  },

  clearHighlight: () => {
    set({
      highlightedElementIds: [],
      highlightOptions: null,
    });
  },

  setLaser: (elementId, options = {}) => {
    set({
      laserElementId: elementId,
      laserOptions: {
        color: '#ff0000',
        duration: 3000,
        ...options,
      },
    });
  },

  clearLaser: () => {
    set({
      laserElementId: '',
      laserOptions: null,
    });
  },

  setZoom: (elementId, scale) => {
    set({
      zoomTarget: { elementId, scale },
    });
  },

  clearZoom: () => {
    set({
      zoomTarget: null,
    });
  },

  clearAllEffects: () => {
    set({
      spotlightElementId: '',
      spotlightOptions: null,
      spotlightMode: 'pixel',
      spotlightPercentageGeometry: null,
      highlightedElementIds: [],
      highlightOptions: null,
      laserElementId: '',
      laserOptions: null,
      zoomTarget: null,
      // Note: playingVideoElementId intentionally NOT cleared here.
      // Video playback has its own lifecycle (playVideo/pauseVideo/onEnded)
      // and must not be interrupted by visual effect auto-clear timers.
    });
  },

  // ===== Batch Operations =====

  resetCanvasState: () => {
    set({
      ...initialState,
      // Preserve viewport settings
      viewportSize: get().viewportSize,
      viewportRatio: get().viewportRatio,
    });
  },
}));

// Enhance store with selectors, supporting store.use.xxx() syntax
export const useCanvasStore = createSelectors(useCanvasStoreBase);
