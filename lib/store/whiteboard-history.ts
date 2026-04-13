/**
 * Whiteboard History Store
 * 白板历史存储库
 *
 * Lightweight in-memory store that saves snapshots of whiteboard elements
 * 轻量级内存存储，在破坏性操作（清除、替换）之前保存白板元素快照
 * before destructive operations (clear, replace). Allows users to browse
 * 允许用户浏览
 * and restore previous whiteboard states.
 * 并恢复之前的白板状态
 *
 * History is per-session (not persisted to IndexedDB) to keep things simple.
 * 历史记录按会话存储（不持久化到IndexedDB），以保持简单
 */

import { create } from 'zustand';
import type { PPTElement } from '@/lib/types/slides';
import { elementFingerprint } from '@/lib/utils/element-fingerprint';

export interface WhiteboardSnapshot {
  /** Deep copy of whiteboard elements at the time of capture */
  /** 捕获时白板元素的深拷贝 */
  elements: PPTElement[];
  /** Timestamp when the snapshot was taken */
  /** 快照拍摄时的时间戳 */
  timestamp: number;
  /** Cached fingerprint used for deduplication and no-op restore checks */
  /** 用于去重和空操作恢复检查的缓存指纹 */
  fingerprint: string;
}

interface WhiteboardHistoryState {
  /** Stack of snapshots, newest last */
  /** 快照栈，最新的在最后 */
  snapshots: WhiteboardSnapshot[];
  /** Maximum number of snapshots to keep */
  /** 保留的最大快照数量 */
  maxSnapshots: number;
  // Actions
  /** Save a snapshot of the current whiteboard elements */
  /** 保存当前白板元素的快照 */
  pushSnapshot: (elements: PPTElement[]) => void;
  /** Get a snapshot by index */
  /** 按索引获取快照 */
  getSnapshot: (index: number) => WhiteboardSnapshot | null;
  /** Clear all history */
  /** 清除所有历史记录 */
  clearHistory: () => void;
}

export const useWhiteboardHistoryStore = create<WhiteboardHistoryState>((set, get) => ({
  snapshots: [],
  maxSnapshots: 20,

  pushSnapshot: (elements) => {
    // Don't save empty snapshots
    // 不保存空快照
    if (!elements || elements.length === 0) return;

    const { snapshots } = get();
    const newFingerprint = elementFingerprint(elements);
    if (snapshots.some((s) => s.fingerprint === newFingerprint)) {
      return;
    }

    const snapshot: WhiteboardSnapshot = {
      elements: JSON.parse(JSON.stringify(elements)), // Deep copy / 深拷贝
      timestamp: Date.now(),
      fingerprint: newFingerprint,
    };

    set((state) => {
      const newSnapshots = [...state.snapshots, snapshot];
      // Enforce limit: drop oldest snapshots first.
      // 强制限制：先丢弃最早的快照
      if (newSnapshots.length > state.maxSnapshots) {
        return { snapshots: newSnapshots.slice(-state.maxSnapshots) };
      }
      return { snapshots: newSnapshots };
    });
  },

  getSnapshot: (index) => {
    const { snapshots } = get();
    return snapshots[index] ?? null;
  },

  clearHistory: () => set({ snapshots: [] }),
}));
