/**
 * Derived Playback State - Pure function that computes a high-level PlaybackView
 * 派生播放状态 - 纯函数，用于计算高级 PlaybackView
 * from the ~15 raw state variables scattered across Stage.
 * 来自分散在 Stage 中的约 15 个原始状态变量。
 *
 * This centralises all "what is happening now?" derivation logic so that
 * 这集中了所有"现在发生了什么？"派生逻辑，以便
 * both Stage and Roundtable can consume a single, consistent view object
 * Stage 和 Roundtable 都可以使用单一、一致的视图对象
 * instead of re-deriving the same conditions inline.
 * 而不是内联重新派生相同的条件。
 */

import type { EngineMode, TriggerEvent } from './types';

// ---------------------------------------------------------------------------
// Input: raw state collected from Stage's useState variables
// 输入：从 Stage 的 useState 变量收集的原始状态
// ---------------------------------------------------------------------------

export interface PlaybackRawState {
  engineMode: EngineMode;
  lectureSpeech: string | null;
  liveSpeech: string | null;
  speakingAgentId: string | null;
  thinkingState: { stage: string; agentId?: string } | null;
  isCueUser: boolean;
  isTopicPending: boolean;
  chatIsStreaming: boolean;
  discussionTrigger: TriggerEvent | null;
  playbackCompleted: boolean;
  idleText: string | null;
  /** Whether the speaking agent is a student (not teacher). Provided by caller. */
  // 说话代理是否是学生（不是老师）。由调用者提供。
  speakingStudent: boolean;
  /** Active session type — stays set between agent-loop turns (cleared only by doSessionCleanup). */
  // 活动会话类型 — 在 agent 循环轮次之间保持设置（仅由 doSessionCleanup 清除）。
  sessionType: string | null;
}

// ---------------------------------------------------------------------------
// Output: a single derived view consumed by Roundtable (and Stage for gating)
// 输出：Roundtable 使用的单一派生视图（Stage 用于门控）
// ---------------------------------------------------------------------------

export type PlaybackPhase =
  | 'idle'
  | 'lecturePlaying'
  | 'lecturePaused'
  | 'waitingProactive'
  | 'discussionActive'
  | 'discussionPaused'
  | 'cueUser'
  | 'completed';

export type BubbleButtonState = 'bars' | 'play' | 'restart' | 'none';

export interface PlaybackView {
  /** High-level phase — "what is happening right now?" */
  // 高级阶段 — "现在发生了什么？"
  phase: PlaybackPhase;

  /** Text to display in the speech bubble (without userMessage overlay) */
  // 语音气泡中显示的文本（不含 userMessage 覆盖层）
  sourceText: string;

  /** Who owns the speech bubble */
  // 谁拥有语音气泡
  bubbleRole: 'teacher' | 'agent' | 'user' | null;

  /** Who is actively speaking (avatar highlight) */
  // 谁在积极说话（头像高亮）
  activeRole: 'teacher' | 'agent' | 'user' | null;

  /** Bubble button state */
  // 气泡按钮状态
  buttonState: BubbleButtonState;

  /** Whether we're in a live SSE flow (suppresses lecture text) */
  // 是否处于实时 SSE 流程（抑制讲座文本）
  isInLiveFlow: boolean;

  /** Whether any topic-related activity blocks scene switching */
  // 是否有任何与主题相关的活动阻止场景切换
  isTopicActive: boolean;
}

// ---------------------------------------------------------------------------
// Pure computation
// 纯计算
// ---------------------------------------------------------------------------

export function computePlaybackView(raw: PlaybackRawState): PlaybackView {
  const {
    engineMode,
    lectureSpeech,
    liveSpeech,
    speakingAgentId,
    thinkingState,
    isCueUser,
    isTopicPending,
    chatIsStreaming,
    discussionTrigger,
    playbackCompleted,
    idleText,
    speakingStudent,
    sessionType,
  } = raw;

  // ---- isInLiveFlow ----
  // True when there's any live SSE activity (agent speaking, thinking, or streaming).
  // 当有任何实时 SSE 活动（代理说话、思考或流式传输）时为真。
  // Includes chatIsStreaming to cover the entire QA session (gaps between
  // 包括 chatIsStreaming 以覆盖整个问答会话（代理响应完成
  // agent response completion and user's next message).
  // 和用户下一条消息之间的间隙）。
  // Includes sessionType to bridge the gap between agent-loop turns: the `done`
  // 包括 sessionType 以桥接 agent 循环轮次之间的间隙：`done`
  // event clears chatIsStreaming, but the session is still active until
  // 事件清除 chatIsStreaming，但会话仍然活动直到
  // doSessionCleanup runs. Without this, bubbleRole briefly falls through to
  // doSessionCleanup 运行。没有这个，bubbleRole 短暂回退到
  // the 'teacher' idleText case, causing a visible flash.
  // 'teacher' idleText 情况，导致可见的闪烁。
  const isInLiveFlow = !!(speakingAgentId || thinkingState || chatIsStreaming || sessionType);

  // ---- phase ----
  // Live flow states MUST be checked before playbackCompleted so that
  // 实时流状态必须在 playbackCompleted 之前检查，以便
  // starting a QA from the completed state doesn't leak the restart icon
  // 从完成状态开始问答不会将重启图标泄漏到
  // into agent bubbles.
  // 代理气泡中。
  let phase: PlaybackPhase;
  if (isCueUser) {
    phase = 'cueUser';
  } else if (isTopicPending) {
    phase = 'discussionPaused';
  } else if (speakingAgentId || thinkingState || chatIsStreaming || sessionType) {
    phase = 'discussionActive';
  } else if (discussionTrigger) {
    phase = 'waitingProactive';
  } else if (playbackCompleted) {
    phase = 'completed';
  } else if (engineMode === 'playing') {
    phase = 'lecturePlaying';
  } else if (engineMode === 'paused') {
    phase = 'lecturePaused';
  } else {
    phase = 'idle';
  }

  // ---- sourceText (without userMessage — Roundtable overlays that locally) ----
  // ---- sourceText（不含 userMessage — Roundtable 本地覆盖）----
  let sourceText: string;
  if (liveSpeech) {
    sourceText = liveSpeech;
  } else if (isInLiveFlow) {
    // In live flow but no text yet — show empty (loading dots handled by bubble)
    // 实时流程中但还没有文本 — 显示空（加载点由气泡处理）
    sourceText = '';
  } else if (lectureSpeech) {
    sourceText = lectureSpeech;
  } else if (phase === 'completed') {
    sourceText = '';
  } else {
    sourceText = idleText || '';
  }

  // ---- bubble loading states ----
  // ---- 气泡加载状态 ----
  const isBubbleLoading = !!(speakingAgentId && !liveSpeech);
  const isAgentLoading = !!(speakingStudent && !liveSpeech);

  // ---- activeRole ----
  // ---- activeRole ----
  let activeRole: 'teacher' | 'agent' | 'user' | null;
  if (liveSpeech && speakingStudent) {
    activeRole = 'agent';
  } else if (liveSpeech) {
    activeRole = 'teacher';
  } else if (isAgentLoading) {
    activeRole = 'agent';
  } else if (isBubbleLoading) {
    activeRole = 'teacher';
  } else if (isCueUser) {
    activeRole = null;
  } else if (lectureSpeech) {
    activeRole = 'teacher';
  } else {
    activeRole = null;
  }

  // ---- bubbleRole ----
  // ---- bubbleRole ----
  let bubbleRole: 'teacher' | 'agent' | 'user' | null;
  if (liveSpeech && speakingStudent) {
    bubbleRole = 'agent';
  } else if (liveSpeech) {
    bubbleRole = 'teacher';
  } else if (isAgentLoading) {
    bubbleRole = 'agent';
  } else if (isBubbleLoading) {
    bubbleRole = 'teacher';
  } else if (isInLiveFlow) {
    bubbleRole = null;
  } else if (isCueUser) {
    bubbleRole = null;
  } else if (lectureSpeech || idleText) {
    bubbleRole = 'teacher';
  } else {
    bubbleRole = null;
  }

  // ---- buttonState ----
  // ---- buttonState ----
  let buttonState: BubbleButtonState;
  if (isTopicPending) {
    buttonState = 'play'; // resume topic
    // 恢复主题
  } else if (phase === 'lecturePlaying') {
    buttonState = 'bars'; // breathing bars + hover pause
    // 呼吸条 + 悬停暂停
  } else if (phase === 'discussionActive') {
    buttonState = 'bars';
  } else if (phase === 'completed') {
    buttonState = 'restart';
  } else if (phase === 'idle' || phase === 'lecturePaused') {
    buttonState = 'play';
  } else {
    buttonState = 'none';
  }

  // ---- isTopicActive ----
  // ---- isTopicActive ----
  const isTopicActive =
    chatIsStreaming || isTopicPending || isCueUser || engineMode === 'live' || !!discussionTrigger;

  return {
    phase,
    sourceText,
    bubbleRole,
    activeRole,
    buttonState,
    isInLiveFlow,
    isTopicActive,
  };
}
