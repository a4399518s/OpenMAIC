/**
 * Chat Storage - Persist chat sessions to IndexedDB
 * 聊天存储 - 将聊天会话持久化到IndexedDB
 *
 * Independent from stage/scene storage cycle.
 * 独立于舞台/场景存储周期
 * Handles serialization, truncation, and batch writes.
 * 处理序列化、截断和批量写入
 */

import type { ChatSession, ChatMessageMetadata, SessionStatus } from '@/lib/types/chat';
import type { UIMessage } from 'ai';
import { db, type ChatSessionRecord } from './database';

/** Maximum messages per session to avoid IndexedDB bloat */
/** 每会话最大消息数，以避免IndexedDB膨胀 */
const MAX_MESSAGES_PER_SESSION = 200;

/**
 * Save chat sessions for a stage to IndexedDB.
 * 将舞台的聊天会话保存到IndexedDB
 * - Active sessions are saved as 'interrupted' (streaming context lost on refresh)
 * - 活动会话保存为'interrupted'（刷新时流式上下文丢失）
 * - pendingToolCalls are cleared (runtime-only state)
 * - pendingToolCalls被清除（仅运行时状态）
 * - Messages are truncated to MAX_MESSAGES_PER_SESSION
 * - 消息被截断到MAX_MESSAGES_PER_SESSION
 */
export async function saveChatSessions(stageId: string, sessions: ChatSession[]): Promise<void> {
  if (!sessions || sessions.length === 0) {
    // Delete all sessions for this stage if empty
    // 如果为空则删除该舞台的所有会话
    await db.chatSessions.where('stageId').equals(stageId).delete();
    return;
  }

  const records: ChatSessionRecord[] = sessions.map((session) => ({
    id: session.id,
    stageId,
    type: session.type,
    title: session.title,
    // Mark active sessions as interrupted (streaming context lost on refresh)
    // 将活动会话标记为interrupted（刷新时流式上下文丢失）
    status: (session.status === 'active' ? 'interrupted' : session.status) as SessionStatus,
    // Truncate messages and strip non-serializable data
    // 截断消息并剥离不可序列化数据
    messages: session.messages.slice(-MAX_MESSAGES_PER_SESSION),
    config: session.config,
    toolCalls: session.toolCalls,
    pendingToolCalls: [], // Clear runtime state
    // 清除运行时状态
    createdAt: session.createdAt,
    updatedAt: session.updatedAt,
    sceneId: session.sceneId,
    lastActionIndex: session.lastActionIndex,
  }));

  await db.transaction('rw', db.chatSessions, async () => {
    // Delete old sessions for this stage, then bulk insert new ones
    // 删除该舞台的旧会话，然后批量插入新会话
    await db.chatSessions.where('stageId').equals(stageId).delete();
    await db.chatSessions.bulkPut(records);
  });
}

/**
 * Load chat sessions for a stage from IndexedDB.
 * 从IndexedDB加载舞台的聊天会话
 * Returns sessions sorted by createdAt.
 * 返回按createdAt排序的会话
 */
export async function loadChatSessions(stageId: string): Promise<ChatSession[]> {
  const records = await db.chatSessions.where('stageId').equals(stageId).sortBy('createdAt');

  return records.map((record) => ({
    id: record.id,
    type: record.type,
    title: record.title,
    status: record.status,
    messages: record.messages as UIMessage<ChatMessageMetadata>[],
    config: record.config,
    toolCalls: record.toolCalls,
    pendingToolCalls: record.pendingToolCalls,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    sceneId: record.sceneId,
    lastActionIndex: record.lastActionIndex,
  }));
}

/**
 * Delete all chat sessions for a stage.
 * 删除舞台的所有聊天会话
 */
export async function deleteChatSessions(stageId: string): Promise<void> {
  await db.chatSessions.where('stageId').equals(stageId).delete();
}
