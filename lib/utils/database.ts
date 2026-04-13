import Dexie, { type EntityTable } from 'dexie';
import type { Scene, SceneType, SceneContent, Whiteboard } from '@/lib/types/stage';
import type { Action } from '@/lib/types/action';
import type {
  SessionType,
  SessionStatus,
  SessionConfig,
  ToolCallRecord,
  ToolCallRequest,
} from '@/lib/types/chat';
import type { SceneOutline } from '@/lib/types/generation';
import type { UIMessage } from 'ai';
import { createLogger } from '@/lib/logger';

const log = createLogger('Database');

/**
 * Legacy Snapshot type for undo/redo functionality
 * 旧版快照类型，用于撤销/重做功能
 * Used by useSnapshotStore
 * 由useSnapshotStore使用
 */
export interface Snapshot {
  id?: number;
  index: number;
  slides: Scene[];
}

/**
 * MAIC Local Database
 * MAIC本地数据库
 *
 * Uses IndexedDB to store all user data locally
 * 使用IndexedDB将所有用户数据存储在本地
 * - Does not delete expired data; all data is stored permanently
 * - 不会删除过期数据；所有数据永久存储
 * - Uses a fixed database name
 * - 使用固定的数据库名称
 * - Supports multi-course management
 * - 支持多课程管理
 */

// ==================== Database Table Type Definitions ====================
// ==================== 数据库表类型定义 ====================

/**
 * Stage table - Course basic info
 * Stage表 - 课程基本信息
 */
export interface StageRecord {
  id: string; // Primary key
  // 主键
  name: string;
  description?: string;
  createdAt: number; // timestamp
  // 时间戳
  updatedAt: number; // timestamp
  // 时间戳
  language?: string;
  style?: string;
  currentSceneId?: string;
  agentIds?: string[]; // Agent IDs selected at creation time
  // 创建时选择的Agent ID
}

/**
 * Scene table - Scene/page data
 * Scene表 - 场景/页面数据
 */
export interface SceneRecord {
  id: string; // Primary key
  // 主键
  stageId: string; // Foreign key -> stages.id
  // 外键 -> stages.id
  type: SceneType;
  title: string;
  order: number; // Display order
  // 显示顺序
  content: SceneContent; // Stored as JSON
  // 存储为JSON
  actions?: Action[]; // Stored as JSON
  // 存储为JSON
  whiteboard?: Whiteboard[]; // Stored as JSON
  // 存储为JSON
  createdAt: number;
  updatedAt: number;
}

/**
 * AudioFile table - Audio files (TTS)
 * AudioFile表 - 音频文件（TTS）
 */
export interface AudioFileRecord {
  id: string; // Primary key (audioId)
  // 主键（audioId）
  blob: Blob; // Audio binary data
  // 音频二进制数据
  duration?: number; // Duration (seconds)
  // 时长（秒）
  format: string; // mp3, wav, etc.
  // mp3、wav等
  text?: string; // Corresponding text content
  // 对应的文本内容
  voice?: string; // Voice used
  // 使用的声音
  createdAt: number;
  ossKey?: string; // Full CDN URL for this audio blob
  // 此音频blob的完整CDN URL
}

/**
 * ImageFile table - Image files
 * ImageFile表 - 图片文件
 */
export interface ImageFileRecord {
  id: string; // Primary key
  // 主键
  blob: Blob; // Image binary data
  // 图片二进制数据
  filename: string; // Original filename
  // 原始文件名
  mimeType: string; // image/png, image/jpeg, etc.
  // image/png、image/jpeg等
  size: number; // File size (bytes)
  // 文件大小（字节）
  createdAt: number;
}

/**
 * ChatSession table - Chat session data
 * ChatSession表 - 聊天会话数据
 */
export interface ChatSessionRecord {
  id: string; // PK (session id)
  // 主键（会话id）
  stageId: string; // FK -> stages.id
  // 外键 -> stages.id
  type: SessionType;
  title: string;
  status: SessionStatus;
  messages: UIMessage[]; // JSON-safe serialized messages
  // JSON安全的序列化消息
  config: SessionConfig;
  toolCalls: ToolCallRecord[];
  pendingToolCalls: ToolCallRequest[];
  createdAt: number;
  updatedAt: number;
  sceneId?: string;
  lastActionIndex?: number;
}

/**
 * PlaybackState table - Playback state snapshot (at most one per stage)
 * PlaybackState表 - 播放状态快照（每个舞台最多一个）
 */
export interface PlaybackStateRecord {
  stageId: string; // PK
  // 主键
  sceneIndex: number;
  actionIndex: number;
  consumedDiscussions: string[];
  updatedAt: number;
}

/**
 * StageOutlines table - Persisted outlines for resume-on-refresh
 * StageOutlines表 - 持久化的大纲，用于刷新后恢复
 */
export interface StageOutlinesRecord {
  stageId: string; // Primary key (FK -> stages.id)
  // 主键（外键 -> stages.id）
  outlines: SceneOutline[];
  createdAt: number;
  updatedAt: number;
}

/**
 * MediaFile table - AI-generated media files (images/videos)
 * MediaFile表 - AI生成的媒体文件（图片/视频）
 */
export interface MediaFileRecord {
  id: string; // Compound key: `${stageId}:${elementId}`
  // 复合键：`${stageId}:${elementId}`
  stageId: string; // FK → stages.id
  // 外键 → stages.id
  type: 'image' | 'video';
  blob: Blob; // Media binary
  // 媒体二进制
  mimeType: string; // image/png, video/mp4
  // image/png、video/mp4
  size: number;
  poster?: Blob; // Video thumbnail blob
  // 视频缩略图blob
  prompt: string; // Original prompt (for retry)
  // 原始提示（用于重试）
  params: string; // JSON-serialized generation params
  // JSON序列化的生成参数
  error?: string; // If set, this is a failed task (blob is empty placeholder)
  // 如果设置，则这是失败的任务（blob是空占位符）
  errorCode?: string; // Structured error code (e.g. 'CONTENT_SENSITIVE')
  // 结构化错误代码（例如'CONTENT_SENSITIVE'）
  ossKey?: string; // Full CDN URL for this media blob
  // 此媒体blob的完整CDN URL
  posterOssKey?: string; // Full CDN URL for the poster blob
  // poster blob的完整CDN URL
  createdAt: number;
}

/**
 * GeneratedAgent table - AI-generated agent profiles
 * GeneratedAgent表 - AI生成的智能体配置
 */
export interface GeneratedAgentRecord {
  id: string; // PK: agent ID (e.g. "gen-abc123")
  // 主键：智能体ID（例如"gen-abc123"）
  stageId: string; // FK -> stages.id
  // 外键 -> stages.id
  name: string;
  role: string; // 'teacher' | 'assistant' | 'student'
  // 'teacher' | 'assistant' | 'student'
  persona: string;
  avatar: string;
  color: string;
  priority: number;
  createdAt: number;
}

/** Build the compound primary key for mediaFiles: `${stageId}:${elementId}` */
/** 为mediaFiles构建复合主键：`${stageId}:${elementId}` */
export function mediaFileKey(stageId: string, elementId: string): string {
  return `${stageId}:${elementId}`;
}

// ==================== Database Definition ====================
// ==================== 数据库定义 ====================

const DATABASE_NAME = 'MAIC-Database';
const _DATABASE_VERSION = 8;

/**
 * MAIC Database Instance
 * MAIC数据库实例
 */
class MAICDatabase extends Dexie {
  // Table definitions
  // 表定义
  stages!: EntityTable<StageRecord, 'id'>;
  scenes!: EntityTable<SceneRecord, 'id'>;
  audioFiles!: EntityTable<AudioFileRecord, 'id'>;
  imageFiles!: EntityTable<ImageFileRecord, 'id'>;
  snapshots!: EntityTable<Snapshot, 'id'>; // Undo/redo snapshots (legacy)
  // 撤销/重做快照（旧版）
  chatSessions!: EntityTable<ChatSessionRecord, 'id'>;
  playbackState!: EntityTable<PlaybackStateRecord, 'stageId'>;
  stageOutlines!: EntityTable<StageOutlinesRecord, 'stageId'>;
  mediaFiles!: EntityTable<MediaFileRecord, 'id'>;
  generatedAgents!: EntityTable<GeneratedAgentRecord, 'id'>;

  constructor() {
    super(DATABASE_NAME);

    // Version 1: Initial schema
    // 版本1：初始模式
    this.version(1).stores({
      stages: 'id, updatedAt',
      scenes: 'id, stageId, order, [stageId+order]',
      audioFiles: 'id, createdAt',
      imageFiles: 'id, createdAt',
      snapshots: '++id',
      // Previously had: messages, participants, discussions, sceneSnapshots
      // 之前有：messages, participants, discussions, sceneSnapshots
    });

    // Version 2: Remove unused tables
    // 版本2：移除未使用的表
    this.version(2).stores({
      stages: 'id, updatedAt',
      scenes: 'id, stageId, order, [stageId+order]',
      audioFiles: 'id, createdAt',
      imageFiles: 'id, createdAt',
      snapshots: '++id',
      // Delete removed tables
      // 删除已移除的表
      messages: null,
      participants: null,
      discussions: null,
      sceneSnapshots: null,
    });

    // Version 3: Add chatSessions and playbackState tables
    // 版本3：添加chatSessions和playbackState表
    this.version(3).stores({
      stages: 'id, updatedAt',
      scenes: 'id, stageId, order, [stageId+order]',
      audioFiles: 'id, createdAt',
      imageFiles: 'id, createdAt',
      snapshots: '++id',
      chatSessions: 'id, stageId, [stageId+createdAt]',
      playbackState: 'stageId',
    });

    // Version 4: Add stageOutlines table for resume-on-refresh
    // 版本4：添加stageOutlines表用于刷新后恢复
    this.version(4).stores({
      stages: 'id, updatedAt',
      scenes: 'id, stageId, order, [stageId+order]',
      audioFiles: 'id, createdAt',
      imageFiles: 'id, createdAt',
      snapshots: '++id',
      chatSessions: 'id, stageId, [stageId+createdAt]',
      playbackState: 'stageId',
      stageOutlines: 'stageId',
    });

    // Version 5: Add mediaFiles table for async media generation
    // 版本5：添加mediaFiles表用于异步媒体生成
    this.version(5).stores({
      stages: 'id, updatedAt',
      scenes: 'id, stageId, order, [stageId+order]',
      audioFiles: 'id, createdAt',
      imageFiles: 'id, createdAt',
      snapshots: '++id',
      chatSessions: 'id, stageId, [stageId+createdAt]',
      playbackState: 'stageId',
      stageOutlines: 'stageId',
      mediaFiles: 'id, stageId, [stageId+type]',
    });

    // Version 6: Fix mediaFiles primary key — use compound key stageId:elementId
    // 版本6：修复mediaFiles主键——使用复合键stageId:elementId
    // to prevent cross-course collisions (gen_img_1 is NOT globally unique)
    // 以防止跨课程冲突（gen_img_1不是全局唯一的）
    this.version(6)
      .stores({
        stages: 'id, updatedAt',
        scenes: 'id, stageId, order, [stageId+order]',
        audioFiles: 'id, createdAt',
        imageFiles: 'id, createdAt',
        snapshots: '++id',
        chatSessions: 'id, stageId, [stageId+createdAt]',
        playbackState: 'stageId',
        stageOutlines: 'stageId',
        mediaFiles: 'id, stageId, [stageId+type]',
      })
      .upgrade(async (tx) => {
        const table = tx.table('mediaFiles');
        const allRecords = await table.toArray();
        for (const rec of allRecords) {
          const newKey = `${rec.stageId}:${rec.id}`;
          // Skip if already migrated (idempotent)
          // 如果已迁移则跳过（幂等）
          if (rec.id.includes(':')) continue;
          await table.delete(rec.id);
          await table.put({ ...rec, id: newKey });
        }
      });

    // Version 7: Add ossKey fields to mediaFiles and audioFiles for OSS storage plugin
    // 版本7：在mediaFiles和audioFiles中添加ossKey字段用于OSS存储插件
    // Non-indexed optional fields — Dexie handles these transparently.
    // 非索引可选字段——Dexie透明处理
    this.version(7).stores({
      stages: 'id, updatedAt',
      scenes: 'id, stageId, order, [stageId+order]',
      audioFiles: 'id, createdAt',
      imageFiles: 'id, createdAt',
      snapshots: '++id',
      chatSessions: 'id, stageId, [stageId+createdAt]',
      playbackState: 'stageId',
      stageOutlines: 'stageId',
      mediaFiles: 'id, stageId, [stageId+type]',
    });

    // Version 8: Add generatedAgents table for AI-generated agent profiles
    // 版本8：添加generatedAgents表用于AI生成的智能体配置
    this.version(8).stores({
      stages: 'id, updatedAt',
      scenes: 'id, stageId, order, [stageId+order]',
      audioFiles: 'id, createdAt',
      imageFiles: 'id, createdAt',
      snapshots: '++id',
      chatSessions: 'id, stageId, [stageId+createdAt]',
      playbackState: 'stageId',
      stageOutlines: 'stageId',
      mediaFiles: 'id, stageId, [stageId+type]',
      generatedAgents: 'id, stageId',
    });
  }
}

// Create database instance
export const db = new MAICDatabase();

// ==================== Helper Functions ====================
// ==================== 辅助函数 ====================

/**
 * Initialize database
 * 初始化数据库
 * Call at application startup
 * 在应用启动时调用
 */
export async function initDatabase(): Promise<void> {
  try {
    await db.open();
    // Request persistent storage to prevent browser from evicting IndexedDB
    // 请求持久化存储以防止浏览器驱逐IndexedDB
    // under storage pressure (large media blobs can trigger LRU cleanup)
    // 在存储压力下（大型媒体blob可能触发LRU清理）
    void navigator.storage?.persist?.();
    log.info('Database initialized successfully');
  } catch (error) {
    log.error('Failed to initialize database:', error);
    throw error;
  }
}

/**
 * Clear database (optional)
 * 清除数据库（可选）
 * Use with caution: deletes all data
 * 谨慎使用：删除所有数据
 */
export async function clearDatabase(): Promise<void> {
  await db.delete();
  log.info('Database cleared');
}

/**
 * Export database contents (for backup)
 * 导出数据库内容（用于备份）
 */
export async function exportDatabase(): Promise<{
  stages: StageRecord[];
  scenes: SceneRecord[];
  chatSessions: ChatSessionRecord[];
  playbackState: PlaybackStateRecord[];
}> {
  return {
    stages: await db.stages.toArray(),
    scenes: await db.scenes.toArray(),
    chatSessions: await db.chatSessions.toArray(),
    playbackState: await db.playbackState.toArray(),
  };
}

/**
 * Import database contents (for restoring backups)
 * 导入数据库内容（用于恢复备份）
 */
export async function importDatabase(data: {
  stages?: StageRecord[];
  scenes?: SceneRecord[];
  chatSessions?: ChatSessionRecord[];
  playbackState?: PlaybackStateRecord[];
}): Promise<void> {
  await db.transaction(
    'rw',
    [db.stages, db.scenes, db.chatSessions, db.playbackState],
    async () => {
      if (data.stages) await db.stages.bulkPut(data.stages);
      if (data.scenes) await db.scenes.bulkPut(data.scenes);
      if (data.chatSessions) await db.chatSessions.bulkPut(data.chatSessions);
      if (data.playbackState) await db.playbackState.bulkPut(data.playbackState);
    },
  );
  log.info('Database imported successfully');
}

// ==================== Convenience Query Functions ====================
// ==================== 便捷查询函数 ====================

/**
 * Get all scenes for a course
 * 获取课程的所有场景
 */
export async function getScenesByStageId(stageId: string): Promise<SceneRecord[]> {
  return db.scenes.where('stageId').equals(stageId).sortBy('order');
}

/**
 * Delete a course and all its related data
 * 删除课程及其所有相关数据
 */
export async function deleteStageWithRelatedData(stageId: string): Promise<void> {
  await db.transaction(
    'rw',
    [
      db.stages,
      db.scenes,
      db.chatSessions,
      db.playbackState,
      db.stageOutlines,
      db.mediaFiles,
      db.generatedAgents,
    ],
    async () => {
      await db.stages.delete(stageId);
      await db.scenes.where('stageId').equals(stageId).delete();
      await db.chatSessions.where('stageId').equals(stageId).delete();
      await db.playbackState.delete(stageId);
      await db.stageOutlines.delete(stageId);
      await db.mediaFiles.where('stageId').equals(stageId).delete();
      await db.generatedAgents.where('stageId').equals(stageId).delete();
    },
  );
}

/**
 * Get all generated agents for a course
 * 获取课程的所有生成智能体
 */
export async function getGeneratedAgentsByStageId(
  stageId: string,
): Promise<GeneratedAgentRecord[]> {
  return db.generatedAgents.where('stageId').equals(stageId).toArray();
}

/**
 * Get database statistics
 * 获取数据库统计信息
 */
export async function getDatabaseStats() {
  return {
    stages: await db.stages.count(),
    scenes: await db.scenes.count(),
    audioFiles: await db.audioFiles.count(),
    imageFiles: await db.imageFiles.count(),
    snapshots: await db.snapshots.count(),
    chatSessions: await db.chatSessions.count(),
    playbackState: await db.playbackState.count(),
    stageOutlines: await db.stageOutlines.count(),
    mediaFiles: await db.mediaFiles.count(),
    generatedAgents: await db.generatedAgents.count(),
  };
}
