/**
 * Playback Storage - Persist playback engine state to IndexedDB
 * 播放存储 - 将播放引擎状态持久化到IndexedDB
 *
 * Stores minimal state needed to resume playback from a breakpoint:
 * 存储从断点恢复播放所需的最少状态：
 * position (sceneIndex + actionIndex) and consumed discussions.
 * 位置（sceneIndex + actionIndex）和已消费的讨论
 */

import { db } from './database';

export interface PlaybackSnapshot {
  sceneIndex: number;
  actionIndex: number;
  consumedDiscussions: string[];
  sceneId?: string; // Scene this snapshot belongs to; discard on mismatch
  // 此快照所属的场景；不匹配时丢弃
}

/**
 * Save playback state for a stage.
 * 保存舞台的播放状态
 * Each stage has at most one playback state record.
 * 每个舞台最多有一个播放状态记录
 */
export async function savePlaybackState(
  stageId: string,
  snapshot: PlaybackSnapshot,
): Promise<void> {
  await db.playbackState.put({
    stageId,
    sceneIndex: snapshot.sceneIndex,
    actionIndex: snapshot.actionIndex,
    consumedDiscussions: snapshot.consumedDiscussions,
    sceneId: snapshot.sceneId,
    updatedAt: Date.now(),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } as any);
}

/**
 * Load playback state for a stage.
 * 加载舞台的播放状态
 * Returns null if no saved state exists.
 * 如果没有保存的状态则返回null
 */
export async function loadPlaybackState(stageId: string): Promise<PlaybackSnapshot | null> {
  const record = await db.playbackState.get(stageId);
  if (!record) return null;

  return {
    sceneIndex: record.sceneIndex,
    actionIndex: record.actionIndex,
    consumedDiscussions: record.consumedDiscussions,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    sceneId: (record as any).sceneId as string | undefined,
  };
}

/**
 * Clear playback state for a stage (e.g. on playback complete or stop).
 * 清除舞台的播放状态（例如播放完成或停止时）
 */
export async function clearPlaybackState(stageId: string): Promise<void> {
  await db.playbackState.delete(stageId);
}
