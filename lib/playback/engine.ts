/**
 * Playback Engine - Unified state machine for lecture playback and live discussion
 * 播放引擎 - 讲座播放和实时讨论的统一状态机
 *
 * Consumes Scene.actions[] directly via ActionEngine.
 * 通过 ActionEngine 直接消费 Scene.actions[]。
 * No intermediate compile step — actions are executed as-is.
 * 无需中间编译步骤 — 动作按原样执行。
 *
 * State machine:
 * 状态机：
 *
 *                  start()                  pause()
 *   idle ──────────────────→ playing ──────────────→ paused
 *     ▲                         ▲                       │
 *     │                         │  resume()             │
 *     │                         └───────────────────────┘
 *     │
 *     │  handleEndDiscussion()
 *     │                         confirmDiscussion()
 *     │                         / handleUserInterrupt()
 *     │                              │
 *     │                              ▼         pause()
 *     └──────────────────────── live ──────────────→ paused
 *                                 ▲                    │
 *                                 │ resume / user msg  │
 *                                 └────────────────────┘
 */

import type { Scene } from '@/lib/types/stage';
import type { Action, SpeechAction, DiscussionAction } from '@/lib/types/action';
import type {
  EngineMode,
  TopicState,
  PlaybackEngineCallbacks,
  PlaybackSnapshot,
  TriggerEvent,
  Effect,
} from './types';
import type { AudioPlayer } from '@/lib/utils/audio-player';
import { ActionEngine } from '@/lib/action/engine';
import { useCanvasStore } from '@/lib/store/canvas';
import { useSettingsStore } from '@/lib/store/settings';
import { createLogger } from '@/lib/logger';

const log = createLogger('PlaybackEngine');

/**
 * If more than 30% of characters are CJK, treat the text as Chinese.
 * 如果超过 30% 的字符是 CJK 字符，则将文本视为中文。
 * Intentionally low: mixed Chinese text often contains punctuation,
 * 特地设置较低阈值：混合中文文本通常包含标点符号、
 * numbers, and short Latin fragments (e.g. "AI课堂").
 * 数字和短拉丁文片段（例如 "AI课堂"）。
 */
const CJK_LANG_THRESHOLD = 0.3;

export class PlaybackEngine {
  private scenes: Scene[] = [];
  private sceneIndex: number = 0;
  private actionIndex: number = 0;
  private mode: EngineMode = 'idle';
  private consumedDiscussions: Set<string> = new Set();

  // Discussion state save
  // 讨论状态保存
  private savedSceneIndex: number | null = null;
  private savedActionIndex: number | null = null;

  // Discussion topic state
  // 讨论主题状态
  private currentTopicState: TopicState | null = null;

  // Dependencies
  // 依赖项
  private audioPlayer: AudioPlayer;
  private actionEngine: ActionEngine;
  private callbacks: PlaybackEngineCallbacks;

  // Scene identity (for snapshot validation)
  // 场景标识（用于快照验证）
  private sceneId: string | undefined;

  // Internal state
  // 内部状态
  private currentTrigger: TriggerEvent | null = null;
  private triggerDelayTimer: ReturnType<typeof setTimeout> | null = null;
  // Reading-time timer for speech actions without pre-generated audio (TTS disabled)
  // 无预生成音频的语音操作的阅读时间计时器（TTS 禁用）
  private speechTimer: ReturnType<typeof setTimeout> | null = null;
  private speechTimerStart: number = 0; // Date.now() when timer was scheduled
  // Date.now() 计时器调度时的时间
  // Browser-native TTS state (Web Speech API)
  // 浏览器原生 TTS 状态（Web Speech API）
  private browserTTSActive: boolean = false;
  private browserTTSChunks: string[] = []; // sentence-level chunks for sequential playback
  // 用于顺序播放的句子级块
  private browserTTSChunkIndex: number = 0; // current chunk being spoken
  // 当前正在朗读的块
  private browserTTSPausedChunks: string[] = []; // remaining chunks saved on pause (for cancel+re-speak)
  // 暂停时保存的剩余块（用于取消+重新朗读）
  private speechTimerRemaining: number = 0; // remaining ms (set on pause)
  // 剩余毫秒（暂停时设置）

  constructor(
    scenes: Scene[],
    actionEngine: ActionEngine,
    audioPlayer: AudioPlayer,
    callbacks: PlaybackEngineCallbacks = {},
  ) {
    this.scenes = scenes;
    this.sceneId = scenes[0]?.id;
    this.actionEngine = actionEngine;
    this.audioPlayer = audioPlayer;
    this.callbacks = callbacks;
  }

  // ==================== Public API ====================
  // ==================== 公共 API ====================

  /** Get the current engine mode */
  // 获取当前引擎模式
  getMode(): EngineMode {
    return this.mode;
  }

  /** Export a serializable playback snapshot */
  // 导出一个可序列化的播放快照
  getSnapshot(): PlaybackSnapshot {
    return {
      sceneIndex: this.sceneIndex,
      actionIndex: this.actionIndex,
      consumedDiscussions: [...this.consumedDiscussions],
      sceneId: this.sceneId,
    };
  }

  /** Restore playback position from a snapshot */
  // 从快照恢复播放位置
  restoreFromSnapshot(snapshot: PlaybackSnapshot): void {
    this.sceneIndex = snapshot.sceneIndex;
    this.actionIndex = snapshot.actionIndex;
    this.consumedDiscussions = new Set(snapshot.consumedDiscussions);
  }

  /** idle → playing (from beginning) */
  // idle → playing（从头开始）
  start(): void {
    if (this.mode !== 'idle') {
      log.warn('Cannot start: not idle, current mode:', this.mode);
      return;
    }

    this.sceneIndex = 0;
    this.actionIndex = 0;
    this.setMode('playing');
    this.processNext();
  }

  /** idle → playing (continue from current position, e.g. after discussion end) */
  // idle → playing（从当前位置继续，例如讨论结束后）
  continuePlayback(): void {
    if (this.mode !== 'idle') {
      log.warn('Cannot continue: not idle, current mode:', this.mode);
      return;
    }
    this.setMode('playing');
    this.processNext();
  }

  /** playing → paused | live → paused (abort SSE, truncate, topic pending) */
  // playing → paused | live → paused（中止 SSE，截断，主题待处理）
  pause(): void {
    if (this.mode === 'playing') {
      // Cancel pending timers
      // 取消待处理的计时器
      if (this.triggerDelayTimer) {
        clearTimeout(this.triggerDelayTimer);
        this.triggerDelayTimer = null;
      }
      if (this.speechTimer) {
        // Save remaining time so resume() can reschedule
        // 保存剩余时间以便 resume() 可以重新调度
        this.speechTimerRemaining = Math.max(
          0,
          this.speechTimerRemaining - (Date.now() - this.speechTimerStart),
        );
        clearTimeout(this.speechTimer);
        this.speechTimer = null;
      }
      this.setMode('paused');
      // Freeze TTS — but skip if waiting on ProactiveCard (no active speech)
      // 冻结 TTS — 但如果等待 ProactiveCard 则跳过（无活动语音）
      if (!this.currentTrigger) {
        if (this.browserTTSActive) {
          // Cancel+re-speak pattern: save remaining chunks for resume.
          // 取消+重新朗读模式：为恢复保存剩余块。
          // speechSynthesis.pause()/resume() is broken on Firefox, so we
          // speechSynthesis.pause()/resume() 在 Firefox 上有问题，所以
          // cancel now and re-speak from current chunk onward on resume.
          // 现在取消并在恢复时从当前块开始重新朗读。
          this.browserTTSPausedChunks = this.browserTTSChunks.slice(this.browserTTSChunkIndex);
          window.speechSynthesis?.cancel();
          // Note: cancel fires onerror('canceled'), which we ignore (see playBrowserTTSChunk)
          // 注意：取消会触发 onerror('canceled')，我们忽略它（参见 playBrowserTTSChunk）
        } else if (this.audioPlayer.isPlaying()) {
          this.audioPlayer.pause();
        }
      }
    } else if (this.mode === 'live') {
      this.setMode('paused');
      this.currentTopicState = 'pending';
      // Caller is responsible for aborting SSE
      // 调用者负责中止 SSE
    } else {
      log.warn('Cannot pause: mode is', this.mode);
    }
  }

  /** paused → playing (TTS resume) | paused (in discussion) → live */
  // paused → playing（TTS 恢复）| paused（讨论中）→ live
  resume(): void {
    if (this.mode !== 'paused') {
      log.warn('Cannot resume: not paused, mode is', this.mode);
      return;
    }

    if (this.currentTopicState === 'pending') {
      // Resume discussion → live
      // 恢复讨论 → live
      this.currentTopicState = 'active';
      this.setMode('live');
    } else if (this.currentTrigger) {
      // Waiting on ProactiveCard — just resume mode, don't touch audio
      // 等待 ProactiveCard — 只恢复模式，不处理音频
      this.setMode('playing');
    } else {
      // Resume lecture
      // 恢复讲座
      this.setMode('playing');
      if (this.browserTTSPausedChunks.length > 0) {
        // Browser TTS was paused via cancel — re-speak remaining chunks
        // 浏览器 TTS 通过取消暂停 — 重新朗读剩余块
        this.browserTTSActive = true;
        this.browserTTSChunks = this.browserTTSPausedChunks;
        this.browserTTSChunkIndex = 0;
        this.browserTTSPausedChunks = [];
        this.playBrowserTTSChunk();
      } else if (this.audioPlayer.hasActiveAudio()) {
        // Audio is paused — resume it; TTS onend will call processNext
        // 音频已暂停 — 恢复它；TTS onend 将调用 processNext
        this.audioPlayer.resume();
      } else if (this.speechTimerRemaining > 0) {
        // Reading timer was paused — reschedule with remaining time
        // 阅读计时器已暂停 — 使用剩余时间重新调度
        this.speechTimerStart = Date.now();
        this.speechTimer = setTimeout(() => {
          this.speechTimer = null;
          this.speechTimerRemaining = 0;
          this.callbacks.onSpeechEnd?.();
          if (this.mode === 'playing') this.processNext();
        }, this.speechTimerRemaining);
      } else {
        // TTS finished while paused, continue to next event
        // TTS 在暂停时完成，继续到下一个事件
        this.processNext();
      }
    }
  }

  /** → idle */
  // → idle
  stop(): void {
    // Set mode BEFORE stopping audio to prevent spurious processNext from
    // 在停止音频之前设置模式以防止虚假的 processNext
    // synchronous onend callbacks (see handleUserInterrupt for details).
    // 同步 onend 回调（参见 handleUserInterrupt 了解详情）。
    this.setMode('idle');
    this.audioPlayer.stop();
    this.cancelBrowserTTS();
    this.actionEngine.clearEffects();
    if (this.triggerDelayTimer) {
      clearTimeout(this.triggerDelayTimer);
      this.triggerDelayTimer = null;
    }
    if (this.speechTimer) {
      clearTimeout(this.speechTimer);
      this.speechTimer = null;
    }
    this.speechTimerRemaining = 0;
    this.sceneIndex = 0;
    this.actionIndex = 0;
    this.savedSceneIndex = null;
    this.savedActionIndex = null;
    this.currentTopicState = null;
    this.currentTrigger = null;
  }

  /** User clicks "Join" on ProactiveCard → save cursor → live */
  // 用户点击 ProactiveCard 上的"加入"→ 保存光标 → live
  confirmDiscussion(): void {
    if (!this.currentTrigger) {
      log.warn('confirmDiscussion called but no trigger');
      return;
    }

    // Mark consumed so it won't re-trigger on replay
    // 标记已消费以便重放时不会重新触发
    this.consumedDiscussions.add(this.currentTrigger.id);

    // Save lecture state — keep actionIndex as-is (past the discussion).
    // 保存讲座状态 — 保持 actionIndex 不变（跳过讨论）。
    // Discussions are placed after all speech actions, so the preceding
    // 讨论放在所有语音动作之后，因此前面的
    // speech was already fully played; no need to replay it.
    // 语音已完全播放；无需重放。
    this.savedSceneIndex = this.sceneIndex;
    this.savedActionIndex = this.actionIndex;

    // Enter live mode
    // 进入 live 模式
    this.currentTopicState = 'active';
    this.setMode('live');

    // Notify callbacks
    // 通知回调
    this.callbacks.onProactiveHide?.();
    this.callbacks.onDiscussionConfirmed?.(
      this.currentTrigger.question,
      this.currentTrigger.prompt,
      this.currentTrigger.agentId,
    );
    this.currentTrigger = null;
  }

  /** User clicks "Skip" on ProactiveCard → consumed → processNext */
  // 用户点击 ProactiveCard 上的"跳过"→ 已消费 → processNext
  skipDiscussion(): void {
    if (this.currentTrigger) {
      this.consumedDiscussions.add(this.currentTrigger.id);
      this.currentTrigger = null;
    }
    this.callbacks.onProactiveHide?.();

    if (this.mode === 'playing') {
      this.processNext();
    }
  }

  /** End discussion → restore lecture → idle (user clicks "start" to continue) */
  // 结束讨论 → 恢复讲座 → idle（用户点击"开始"继续）
  handleEndDiscussion(): void {
    this.actionEngine.clearEffects();
    this.currentTopicState = 'closed';

    // Close whiteboard if it was open during the discussion
    // 如果讨论期间打开了白板，则关闭它
    useCanvasStore.getState().setWhiteboardOpen(false);

    this.callbacks.onDiscussionEnd?.();

    // Restore lecture state
    // 恢复讲座状态
    this.restoreSavedLectureState();

    this.setMode('idle');
  }

  /**
   * Exit live discussion mode after a request failure without treating it as a
   * normal discussion end. The chat session stays retryable; this only restores
   * the playback engine to a coherent non-live state.
   */
  /**
   * 在请求失败后退出实时讨论模式，而不将其视为
   * 正常的讨论结束。聊天会话保持可重试；这只会将
   * 播放引擎恢复到一致的 non-live 状态。
   */
  handleDiscussionError(): void {
    const hasSavedLectureState = this.savedSceneIndex !== null && this.savedActionIndex !== null;
    const isLiveTopic =
      this.mode === 'live' || (this.mode === 'paused' && this.currentTopicState === 'pending');

    if (!isLiveTopic && !hasSavedLectureState) {
      return;
    }

    this.actionEngine.clearEffects();
    useCanvasStore.getState().setWhiteboardOpen(false);
    this.currentTopicState = 'closed';
    this.currentTrigger = null;
    this.restoreSavedLectureState();
    this.setMode('idle');
  }

  /** User sends a message during playback → interrupt → live mode */
  // 用户在播放期间发送消息 → 中断 → live 模式
  handleUserInterrupt(text: string): void {
    if (this.mode === 'playing' || this.mode === 'paused') {
      // Save lecture state BEFORE stopping audio — actionIndex was already
      // 在停止音频之前保存讲座状态 — actionIndex 已经
      // incremented by processNext, so subtract 1 to replay the interrupted
      // 由 processNext 增加，所以减去 1 以重放被中断的
      // sentence when resuming.  Guard against overwriting a previously saved
      // 句子时恢复。防止覆盖之前保存的
      // position (e.g. live → paused → new message).
      // 位置（例如 live → paused → 新消息）。
      if (this.savedSceneIndex === null) {
        this.savedSceneIndex = this.sceneIndex;
        this.savedActionIndex = Math.max(0, this.actionIndex - 1);
      }

      // Cancel pending trigger delay
      // 取消待处理的触发延迟
      if (this.triggerDelayTimer) {
        clearTimeout(this.triggerDelayTimer);
        this.triggerDelayTimer = null;
      }
    }

    // Set mode BEFORE stopping audio — speechSynthesis.cancel() may fire the
    // 在停止音频之前设置模式 — speechSynthesis.cancel() 可能触发
    // onend callback synchronously, and the processNext guard checks
    // onend 回调同步，并且 processNext 守卫检查
    // `this.mode === 'playing'`.  Setting mode first prevents a spurious
    // `this.mode === 'playing'`。首先设置模式可以防止虚假的
    // processNext that would advance actionIndex past the interrupted speech.
    // processNext 会将 actionIndex 推进到被中断的语音之后。
    this.currentTopicState = 'active';
    this.setMode('live');
    this.audioPlayer.stop();
    this.cancelBrowserTTS();
    this.callbacks.onUserInterrupt?.(text);
  }

  /** Whether all remaining actions have been consumed (no speech left to play) */
  // 是否所有剩余动作都已消费（没有剩余语音可播放）
  isExhausted(): boolean {
    let si = this.sceneIndex;
    let ai = this.actionIndex;
    while (si < this.scenes.length) {
      const actions = this.scenes[si].actions || [];
      while (ai < actions.length) {
        const action = actions[ai];
        // Consumed discussions don't count as remaining work
        // 已消费的讨论不计入剩余工作
        if (action.type === 'discussion' && this.consumedDiscussions.has(action.id)) {
          ai++;
          continue;
        }
        return false;
      }
      si++;
      ai = 0;
    }
    return true;
  }

  // ==================== Private ====================
  // ==================== 私有方法 ====================

  private setMode(mode: EngineMode): void {
    if (this.mode === mode) return;
    this.mode = mode;
    this.callbacks.onModeChange?.(mode);
  }

  private restoreSavedLectureState(): void {
    if (this.savedSceneIndex !== null && this.savedActionIndex !== null) {
      this.sceneIndex = this.savedSceneIndex;
      this.actionIndex = this.savedActionIndex;
    }
    this.savedSceneIndex = null;
    this.savedActionIndex = null;
  }

  /**
   * Get the current action, or null if playback is complete.
   * 获取当前动作，如果播放完成则返回 null。
   * Advances sceneIndex automatically when a scene's actions are exhausted.
   * 当场景的动作耗尽时自动推进 sceneIndex。
   */
  private getCurrentAction(): { action: Action; sceneId: string } | null {
    while (this.sceneIndex < this.scenes.length) {
      const scene = this.scenes[this.sceneIndex];
      const actions = scene.actions || [];

      if (this.actionIndex < actions.length) {
        return { action: actions[this.actionIndex], sceneId: scene.id };
      }

      // Move to next scene
      // 移动到下一个场景
      this.sceneIndex++;
      this.actionIndex = 0;
    }
    return null;
  }

  /**
   * Core processing loop: consume the next action.
   * 核心处理循环：消费下一个动作。
   */
  private async processNext(): Promise<void> {
    if (this.mode !== 'playing') return;

    // Check for scene boundary (fire scene change callback at start of each new scene)
    // 检查场景边界（在每个新场景开始时触发场景更改回调）
    if (this.actionIndex === 0 && this.sceneIndex < this.scenes.length) {
      const scene = this.scenes[this.sceneIndex];
      this.actionEngine.clearEffects();
      this.callbacks.onSceneChange?.(scene.id);
      this.callbacks.onSpeakerChange?.('teacher');
    }

    const current = this.getCurrentAction();
    if (!current) {
      // All scenes complete
      // 所有场景完成
      this.actionEngine.clearEffects();
      this.setMode('idle');
      this.callbacks.onComplete?.();
      return;
    }

    const { action } = current;

    // Notify progress BEFORE advancing the cursor so the snapshot points at
    // 在推进光标之前通知进度，以便快照指向
    // the current action.  On restore the same action will be replayed — this
    // 当前动作。恢复时将重放相同的动作 — 这
    // is the desired behaviour for speech (user may have only heard half).
    // 是语音的理想行为（用户可能只听到了一半）。
    this.callbacks.onProgress?.(this.getSnapshot());

    this.actionIndex++;

    switch (action.type) {
      case 'speech': {
        const speechAction = action as SpeechAction;
        this.callbacks.onSpeechStart?.(speechAction.text);

        // onEnded → processNext; if paused, resume() will call processNext
        // onEnded → processNext；如果暂停，resume() 将调用 processNext
        this.audioPlayer.onEnded(() => {
          this.callbacks.onSpeechEnd?.();
          if (this.mode === 'playing') {
            this.processNext();
          }
        });

        // Estimated reading time when no pre-generated audio (TTS disabled).
        // 无预生成音频时的估算阅读时间（TTS 禁用）。
        // CJK text: ~150ms/char (one char ≈ one word).
        // CJK 文本：~150ms/字符（一个字符 ≈ 一个词）。
        // Non-CJK text: ~240ms/word (≈250 WPM).
        // 非 CJK 文本：~240ms/词（≈250 WPM）。
        // Min 2s. Cancelled on pause; resume() calls processNext directly.
        // 最小 2 秒。暂停时取消；resume() 直接调用 processNext。
        const scheduleReadingTimer = () => {
          const text = speechAction.text;
          const cjkCount = (
            text.match(/[\u4e00-\u9fff\u3400-\u4dbf\u3040-\u309f\u30a0-\u30ff\uac00-\ud7af]/g) || []
          ).length;
          const isCJK = cjkCount > text.length * 0.3;
          const speed = this.callbacks.getPlaybackSpeed?.() ?? 1;
          const rawMs = isCJK
            ? Math.max(2000, text.length * 150)
            : Math.max(2000, text.split(/\s+/).filter(Boolean).length * 240);
          const readingMs = rawMs / speed;
          this.speechTimerStart = Date.now();
          this.speechTimerRemaining = readingMs;
          this.speechTimer = setTimeout(() => {
            this.speechTimer = null;
            this.speechTimerRemaining = 0;
            this.callbacks.onSpeechEnd?.();
            if (this.mode === 'playing') this.processNext();
          }, readingMs);
        };

        this.audioPlayer
          .play(speechAction.audioId || '', speechAction.audioUrl)
          .then((audioStarted) => {
            if (!audioStarted) {
              // No pre-generated audio — try browser-native TTS if selected
              // 无预生成音频 — 如果选中则尝试浏览器原生 TTS
              const settings = useSettingsStore.getState();
              if (
                settings.ttsEnabled &&
                settings.ttsProviderId === 'browser-native-tts' &&
                typeof window !== 'undefined' &&
                window.speechSynthesis
              ) {
                this.playBrowserTTS(speechAction);
              } else {
                scheduleReadingTimer();
              }
            }
          })
          .catch((err) => {
            log.error('TTS error:', err);
            scheduleReadingTimer();
          });
        break;
      }

      case 'spotlight':
      case 'laser': {
        // Fire-and-forget visual effects via ActionEngine
        // 通过 ActionEngine 触发并遗忘的视觉效果
        this.actionEngine.execute(action);
        this.callbacks.onEffectFire?.({
          kind: action.type,
          targetId: action.elementId,
          ...(action.type === 'spotlight'
            ? { dimOpacity: action.dimOpacity }
            : { color: action.color }),
        } as Effect);
        // Don't block — continue immediately (use queueMicrotask to avoid
        // 不阻塞 — 立即继续（使用 queueMicrotask 避免
        // stack overflow from deep synchronous recursion when many consecutive
        // 深度同步递归导致的栈溢出，当许多连续的
        // spotlight/laser actions appear in sequence)
        // spotlight/laser 动作连续出现时
        queueMicrotask(() => this.processNext());
        break;
      }

      case 'discussion': {
        const discussionAction = action as DiscussionAction;
        // Check if already consumed
        // 检查是否已消费
        if (this.consumedDiscussions.has(discussionAction.id)) {
          this.processNext();
          return;
        }
        // Skip if the discussion's agent isn't in the user's selected list
        // 如果讨论的代理不在用户的选择列表中则跳过
        if (
          discussionAction.agentId &&
          this.callbacks.isAgentSelected &&
          !this.callbacks.isAgentSelected(discussionAction.agentId)
        ) {
          this.consumedDiscussions.add(discussionAction.id);
          this.processNext();
          return;
        }

        // 3s delay before showing ProactiveCard (allows previous speech to finish naturally)
        // 显示 ProactiveCard 前 3 秒延迟（允许之前的语音自然结束）
        const trigger: TriggerEvent = {
          id: discussionAction.id,
          question: discussionAction.topic,
          prompt: discussionAction.prompt,
          agentId: discussionAction.agentId,
        };

        this.triggerDelayTimer = setTimeout(() => {
          this.triggerDelayTimer = null;
          if (this.mode !== 'playing') return; // Cancelled if user paused/stopped
          // 如果用户暂停/停止则取消
          this.currentTrigger = trigger;
          this.callbacks.onProactiveShow?.(trigger);
          // Engine pauses here — user calls confirmDiscussion() or skipDiscussion()
          // 引擎在此暂停 — 用户调用 confirmDiscussion() 或 skipDiscussion()
        }, 3000);
        break;
      }

      case 'play_video':
      case 'wb_open':
      case 'wb_draw_text':
      case 'wb_draw_shape':
      case 'wb_draw_chart':
      case 'wb_draw_latex':
      case 'wb_draw_table':
      case 'wb_clear':
      case 'wb_delete':
      case 'wb_close': {
        // Synchronous whiteboard actions — await completion, then continue
        // 同步白板动作 — 等待完成，然后继续
        await this.actionEngine.execute(action);
        if (this.mode === 'playing') {
          this.processNext();
        }
        break;
      }

      default:
        // Unknown action, skip
        // 未知动作，跳过
        this.processNext();
        break;
    }
  }

  // ==================== Browser Native TTS ====================
  // ==================== 浏览器原生 TTS ====================

  /**
   * Split text into sentence-level chunks for sequential playback.
   * 将文本分割成句子级块以便顺序播放。
   * Chrome has a bug where utterances >~15s are silently cut off and onend
   * Chrome 有一个 bug，其中 >~15s 的 utterance 被静默截断，onend
   * never fires, causing the engine to hang. Chunking avoids this.
   * 永远不会触发，导致引擎挂起。分块可以避免这个问题。
   */
  private splitIntoChunks(text: string): string[] {
    // Split on sentence-ending punctuation (Latin + CJK) and newlines
    // 按句子结束标点符号（拉丁+中文）和换行符分割
    const chunks = text
      .split(/(?<=[.!?。！？\n])\s*/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
    // If splitting produced nothing (no punctuation), return the original text
    // 如果分割没有产生任何结果（没有标点符号），返回原始文本
    return chunks.length > 0 ? chunks : [text];
  }

  /**
   * Play text using the Web Speech API (browser-native TTS).
   * 使用 Web Speech API（浏览器原生 TTS）播放文本。
   * Splits text into sentence-level chunks to avoid Chrome's ~15s cutoff.
   * 将文本分割成句子级块以避免 Chrome 的 ~15s 截断。
   * Uses cancel+re-speak for pause/resume (Firefox compatibility).
   * 使用取消+重新朗读来实现暂停/恢复（Firefox 兼容性）。
   */
  private playBrowserTTS(speechAction: SpeechAction): void {
    this.browserTTSChunks = this.splitIntoChunks(speechAction.text);
    this.browserTTSChunkIndex = 0;
    this.browserTTSPausedChunks = [];
    this.browserTTSActive = true;
    this.playBrowserTTSChunk();
  }

  /** Speak the current chunk; on completion, advance to next or finish. */
  // 朗读当前块；完成后，推进到下一个或完成。
  private async playBrowserTTSChunk(): Promise<void> {
    if (this.browserTTSChunkIndex >= this.browserTTSChunks.length) {
      // All chunks done
      // 所有块完成
      this.browserTTSActive = false;
      this.browserTTSChunks = [];
      this.callbacks.onSpeechEnd?.();
      if (this.mode === 'playing') this.processNext();
      return;
    }

    const settings = useSettingsStore.getState();
    const chunkText = this.browserTTSChunks[this.browserTTSChunkIndex];
    const utterance = new SpeechSynthesisUtterance(chunkText);

    // Apply settings
    // 应用设置
    const speed = this.callbacks.getPlaybackSpeed?.() ?? 1;
    utterance.rate = (settings.ttsSpeed ?? 1) * speed;
    utterance.volume = settings.ttsMuted ? 0 : (settings.ttsVolume ?? 1);

    // Ensure voices are loaded (Chrome loads them asynchronously)
    // 确保语音已加载（Chrome 异步加载）
    const voices = await this.ensureVoicesLoaded();

    // Set voice: try user's configured voice, fall back to auto-detect language
    // 设置语音：尝试用户配置的语音，回退到自动检测语言
    let voiceFound = false;
    if (settings.ttsVoice && settings.ttsVoice !== 'default') {
      const voice = voices.find((v) => v.voiceURI === settings.ttsVoice);
      if (voice) {
        utterance.voice = voice;
        utterance.lang = voice.lang;
        voiceFound = true;
      }
    }
    if (!voiceFound) {
      // No usable voice configured — detect text language so the browser
      // 没有可用的语音配置 — 检测文本语言以便浏览器
      // auto-selects an appropriate voice.
      // 自动选择合适的语音。
      const cjkRatio =
        chunkText.length > 0
          ? (chunkText.match(/[\u4e00-\u9fff\u3400-\u4dbf]/g) || []).length / chunkText.length
          : 0;
      utterance.lang = cjkRatio > CJK_LANG_THRESHOLD ? 'zh-CN' : 'en-US';
    }

    utterance.onend = () => {
      this.browserTTSChunkIndex++;
      if (this.mode === 'playing') {
        this.playBrowserTTSChunk(); // next chunk
        // 下一个块
      }
    };

    utterance.onerror = (event) => {
      // 'canceled' is expected when stop/pause is called — not a real error
      // 当调用 stop/pause 时，'canceled' 是预期的 — 不是真正的错误
      if (event.error !== 'canceled') {
        log.warn('Browser TTS chunk error:', event.error);
        // Skip failed chunk, try next
        // 跳过失败的块，尝试下一个
        this.browserTTSChunkIndex++;
        if (this.mode === 'playing') {
          this.playBrowserTTSChunk();
        }
      }
      // On 'canceled': do nothing — pause handler already saved state
      // 'canceled' 时：什么也不做 — 暂停处理程序已经保存了状态
    };

    // Chrome bug workaround: cancel() before speak() to clear stale synthesis
    // Chrome bug 解决方法：在 speak() 之前 cancel() 以清除陈旧的合成
    // state that can produce garbled/broken audio output.
    // 可能导致乱码/损坏音频输出的状态。
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  }

  /**
   * Wait for speechSynthesis voices to load (Chrome loads them asynchronously).
   * 等待 speechSynthesis 语音加载（Chrome 异步加载）。
   * Caches result so subsequent calls return immediately.
   * 缓存结果以便后续调用立即返回。
   */
  private cachedVoices: SpeechSynthesisVoice[] | null = null;
  private async ensureVoicesLoaded(): Promise<SpeechSynthesisVoice[]> {
    if (this.cachedVoices && this.cachedVoices.length > 0) {
      return this.cachedVoices;
    }

    let voices = window.speechSynthesis.getVoices();
    if (voices.length > 0) {
      this.cachedVoices = voices;
      return voices;
    }

    // Chrome: voices load asynchronously — wait for the voiceschanged event
    // Chrome：语音异步加载 — 等待 voiceschanged 事件
    await new Promise<void>((resolve) => {
      const onVoicesChanged = () => {
        window.speechSynthesis.removeEventListener('voiceschanged', onVoicesChanged);
        resolve();
      };
      window.speechSynthesis.addEventListener('voiceschanged', onVoicesChanged);
      // Timeout after 2s to avoid hanging
      // 2秒后超时以避免挂起
      setTimeout(() => {
        window.speechSynthesis.removeEventListener('voiceschanged', onVoicesChanged);
        resolve();
      }, 2000);
    });

    voices = window.speechSynthesis.getVoices();
    this.cachedVoices = voices;
    return voices;
  }

  /** Cancel any active browser-native TTS */
  // 取消任何活动的浏览器原生 TTS
  private cancelBrowserTTS(): void {
    if (this.browserTTSActive) {
      this.browserTTSActive = false;
      this.browserTTSChunks = [];
      this.browserTTSChunkIndex = 0;
      this.browserTTSPausedChunks = [];
      window.speechSynthesis?.cancel();
    }
  }
}
