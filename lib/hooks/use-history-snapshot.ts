import { useCallback } from 'react';
import { useSnapshotStore } from '@/lib/store/snapshot';

/**
 * Hook for managing history snapshots (undo/redo)
 * 管理历史快照的 Hook（撤销/重做）
 *
 * Usage:
 * 使用方法：
 * ```tsx
 * const { addHistorySnapshot, canUndo, canRedo, undo, redo } = useHistorySnapshot();
 *
 * // After making changes
 * // 做出更改后
 * await addHistorySnapshot();
 *
 * // Undo/Redo
 * // 撤销/重做
 * if (canUndo) await undo();
 * if (canRedo) await redo();
 * ```
 */
export function useHistorySnapshot() {
  const addSnapshot = useSnapshotStore((state) => state.addSnapshot);
  const undo = useSnapshotStore((state) => state.undo);
  const redo = useSnapshotStore((state) => state.redo);
  const canUndo = useSnapshotStore((state) => state.canUndo);
  const canRedo = useSnapshotStore((state) => state.canRedo);

  /**
   * Add a snapshot to the history
   * 添加快照到历史记录
   * Call this after any significant state change that should be undoable
   * 在任何应该可撤销的重大状态更改后调用此方法
   */
  const addHistorySnapshot = useCallback(async () => {
    await addSnapshot();
  }, [addSnapshot]);

  return {
    addHistorySnapshot,
    undo,
    redo,
    canUndo: canUndo(),
    canRedo: canRedo(),
  };
}
