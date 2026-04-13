// Core stores
// 核心存储库
import { useCanvasStore } from './canvas';
import { useSnapshotStore } from './snapshot';
import { useKeyboardStore } from './keyboard';
import { useStageStore } from './stage';
import { useSettingsStore } from './settings';

export {
  // New architecture
  // 新架构
  useCanvasStore,
  useStageStore,
  useSnapshotStore,
  useKeyboardStore,
  useSettingsStore,
};

// Scene Context API (for extensible scene types)
// 场景上下文API（用于可扩展的场景类型）
export { SceneProvider, useSceneData, useSceneSelector } from '@/lib/contexts/scene-context';
