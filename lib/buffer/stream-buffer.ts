import type { DirectorState } from '@/lib/types/chat';

/**
 * StreamBuffer — unified presentation pacing layer.
 *
 * Sits between data sources (SSE stream / PlaybackEngine) and React state.
 * Events are pushed into an ordered queue; a fixed-rate tick loop reveals
 * text character-by-character and fires typed callbacks so both the Chat
 * area and the Roundtable bubble consume identically-paced content.
 *
 * Key invariants:
 *   - ONE source of pacing (this tick loop) — no double typewriter.
 *   - pause() is O(1) instant — tick returns immediately.
 *   - Actions fire only when the tick cursor reaches them (after preceding text).
 *   - Roundtable sees only the current speech segment (resets on action / agent switch).
 *
 * StreamBuffer — 统一展示节奏控制层。
 * 位于数据源（SSE流 / PlaybackEngine）与React状态之间。
 * 事件被推入有序队列；固定速率的tick循环逐字符显示文本，
 * 并触发类型化回调，使聊天区域和 Roundtable 气泡消费相同节奏的内容。
 * 关键不变式：
 *   - 唯一的节奏控制源（此tick循环）— 无双重打字机效果。
 *   - pause() 是 O(1) 即时操作 — tick 立即返回。
 *   - 操作仅在tick光标到达时触发（在前面文本之后）。
 *   - Roundtable 仅看到当前语音段落（操作/代理切换时重置）。
 */

// ─── Buffer Item Types ───────────────────────────────────────────────
// 缓冲区项目类型

export interface AgentStartItem {
  kind: 'agent_start';
  messageId: string;
  agentId: string;
  agentName: string;
  avatar?: string;
  color?: string;
}

export interface AgentEndItem {
  kind: 'agent_end';
  messageId: string;
  agentId: string;
}

export interface TextItem {
  kind: 'text';
  messageId: string;
  agentId: string;
  /** Unique ID for this text part — distinguishes multiple text items within one message (e.g. lecture). */
  /** 此文本部分的唯一ID — 用于区分单条消息中的多个文本项（如讲座）。 */
  partId: string;
  /** Growable — SSE deltas append here. */
  /** 可增长 — SSE增量追加到此。 */
  text: string;
  /** When true, no more text will be appended. Tick can advance past once fully revealed. */
  /** 当为true时，不再追加文本。Tick可在完全显示后前进。 */
  sealed: boolean;
}

export interface ActionItem {
  kind: 'action';
  messageId: string;
  actionId: string;
  actionName: string;
  params: Record<string, unknown>;
  agentId: string;
}

export interface ThinkingItem {
  kind: 'thinking';
  stage: string;
  agentId?: string;
}

export interface CueUserItem {
  kind: 'cue_user';
  fromAgentId?: string;
  prompt?: string;
}

export interface DoneItem {
  kind: 'done';
  totalActions: number;
  totalAgents: number;
  agentHadContent?: boolean;
  directorState?: DirectorState;
}

export interface ErrorItem {
  kind: 'error';
  message: string;
}

export type BufferItem =
  | AgentStartItem
  | AgentEndItem
  | TextItem
  | ActionItem
  | ThinkingItem
  | CueUserItem
  | DoneItem
  | ErrorItem;

// ─── Callbacks ───────────────────────────────────────────────────────
// 回调函数

export interface StreamBufferCallbacks {
  onAgentStart(data: AgentStartItem): void;
  onAgentEnd(data: AgentEndItem): void;
  /**
   * Fired each tick while a text item is being revealed.
   * 在显示文本项的每个tick触发。
   * @param messageId  — which message to update
   * @param partId     — unique ID for this text part (stable across ticks)
   * @param revealedText — text visible so far (slice of full text)
   * @param isComplete — true when this text item is fully revealed AND sealed
   */
  onTextReveal(messageId: string, partId: string, revealedText: string, isComplete: boolean): void;
  /** Fired when tick reaches an action item. Callers should execute the effect + add badge. */
  /** 当tick到达操作项时触发。调用者应执行效果+添加徽章。 */
  onActionReady(messageId: string, data: ActionItem): void;
  /**
   * Unified speech feed for the Roundtable bubble.
   * 用于Roundtable气泡的统一语音输入。
   * Reports only the CURRENT segment text (resets on action / agent switch).
   * 仅报告当前段落文本（操作/代理切换时重置）。
   * Called with (null, null) when buffer completes or is disposed.
   * 缓冲区完成或释放时以(null, null)调用。
   */
  onLiveSpeech(text: string | null, agentId: string | null): void;
  /**
   * Speech progress ratio for the Roundtable bubble auto-scroll.
   * 用于Roundtable气泡自动滚动的语音进度比例。
   * Fired each tick during text reveal: ratio = charCursor / totalTextLength.
   * 在文本显示的每个tick触发：ratio = charCursor / totalTextLength。
   * Called with null when buffer completes or is disposed.
   * 缓冲区完成或释放时以null调用。
   */
  onSpeechProgress(ratio: number | null): void;
  onThinking(data: { stage: string; agentId?: string } | null): void;
  onCueUser(fromAgentId?: string, prompt?: string): void;
  onDone(data: {
    totalActions: number;
    totalAgents: number;
    agentHadContent?: boolean;
    directorState?: DirectorState;
  }): void;
  onError(message: string): void;
  onSegmentSealed?: (
    messageId: string,
    partId: string,
    fullText: string,
    agentId: string | null,
  ) => void;
  /**
   * When provided, called after a text item is fully revealed and sealed.
   * 如果提供，在文本项完全显示并密封后调用。
   * If it returns true, the tick loop will NOT advance to the next item —
   * 如果返回true，tick循环将不会前进到下一项 —
   * the bubble stays on the current text (e.g. waiting for TTS playback to finish).
   * 气泡停留在当前文本（例如等待TTS播放完成）。
   */
  shouldHoldAfterReveal?: () => { holding: boolean; segmentDone: number } | boolean;
}

// ─── Options ─────────────────────────────────────────────────────────
// 配置选项

export interface StreamBufferOptions {
  /** Milliseconds between ticks. Default: 30 */
  /** tick间隔毫秒。默认：30 */
  tickMs?: number;
  /** Characters revealed per tick. Default: 1  (≈33 chars/s) */
  /** 每次tick显示的字符数。默认：1  (约33字符/秒) */
  charsPerTick?: number;
  /**
   * Fixed delay (ms) after a text segment is fully revealed before advancing
   * to the next item. Gives the reader a breathing pause after each speech
   * block. Default: 0 (no delay).
   *
   * 文本段落完全显示后前进到下一项之前的固定延迟（毫秒）。
   * 为读者在每个语音块之后提供喘息暂停。默认：0（无延迟）。
   */
  postTextDelayMs?: number;
  /**
   * Delay (ms) after firing an action callback before advancing to the next
   * item. Gives action animations time to play out. Default: 0.
   *
   * 触发操作回调后前进到下一项之前的延迟（毫秒）。
   * 为操作动画提供播放时间。默认：0。
   */
  actionDelayMs?: number;
}

// ─── StreamBuffer Class ──────────────────────────────────────────────
// StreamBuffer 类

export class StreamBuffer {
  // Queue
  // 队列
  private items: BufferItem[] = [];
  private readIndex = 0;
  private charCursor = 0;

  // Roundtable segment tracking
  // Roundtable段落跟踪
  private currentSegmentText = '';
  private currentAgentId: string | null = null;

  // Control
  // 控制
  private _paused = false;
  private _disposed = false;
  private timer: ReturnType<typeof setInterval> | null = null;

  // Dwell / delay counters (in ticks)
  // 停留/延迟计数器（以tick为单位）
  private _dwellTicksRemaining = 0;
  /** True when a text item's post-delay has elapsed and we're waiting for TTS to finish. */
  /** 当文本项的后延迟已结束且正在等待TTS完成时为true。 */
  private _holdingForTTS = false;
  private _holdSegmentSnapshot = -1;

  // Config
  // 配置
  private readonly tickMs: number;
  private readonly charsPerTick: number;
  private readonly postTextDelayTicks: number;
  private readonly actionDelayTicks: number;
  private readonly cb: StreamBufferCallbacks;
  private partCounter = 0;
  private _drainResolve: (() => void) | null = null;
  private _drainReject: ((err: Error) => void) | null = null;

  constructor(callbacks: StreamBufferCallbacks, options?: StreamBufferOptions) {
    this.cb = callbacks;
    this.tickMs = options?.tickMs ?? 30;
    this.charsPerTick = options?.charsPerTick ?? 1;
    this.postTextDelayTicks = Math.ceil((options?.postTextDelayMs ?? 0) / this.tickMs);
    this.actionDelayTicks = Math.ceil((options?.actionDelayMs ?? 0) / this.tickMs);
  }

  // ─── Push Methods ────────────────────────────────────────────────
  // 推送方法

  pushAgentStart(data: Omit<AgentStartItem, 'kind'>): void {
    if (this._disposed) return;
    this.sealLastText();
    this.items.push({ kind: 'agent_start', ...data });
  }

  pushAgentEnd(data: Omit<AgentEndItem, 'kind'>): void {
    if (this._disposed) return;
    this.sealLastText();
    this.items.push({ kind: 'agent_end', ...data });
  }

  /**
   * Append text for a message.
   * 追加消息文本。
   * If the last queue item is an unsealed text item for the same messageId,
   * 如果队列最后一项是同一messageId的未密封文本项，
   * the delta is appended in-place. Otherwise a new text item is created.
   * 增量将就地追加。否则创建新的文本项。
   */
  pushText(messageId: string, delta: string, agentId?: string): void {
    if (this._disposed) return;
    const last = this.items[this.items.length - 1];
    if (last && last.kind === 'text' && last.messageId === messageId && !last.sealed) {
      last.text += delta;
    } else {
      this.items.push({
        kind: 'text',
        messageId,
        agentId: agentId ?? this.currentAgentId ?? '',
        partId: `p${this.partCounter++}`,
        text: delta,
        sealed: false,
      });
    }
  }

  /** Mark the current (last) text item as complete — no more appends expected. */
  /** 将当前（最后）文本项标记为完成 — 不再期望追加。 */
  sealText(messageId: string): void {
    if (this._disposed) return;
    for (let i = this.items.length - 1; i >= 0; i--) {
      const item = this.items[i];
      if (item.kind === 'text' && item.messageId === messageId && !item.sealed) {
        item.sealed = true;
        break;
      }
    }
  }

  pushAction(data: Omit<ActionItem, 'kind'>): void {
    if (this._disposed) return;
    this.sealLastText();
    this.items.push({ kind: 'action', ...data });
  }

  pushThinking(data: { stage: string; agentId?: string }): void {
    if (this._disposed) return;
    this.items.push({ kind: 'thinking', ...data });
  }

  pushCueUser(data: { fromAgentId?: string; prompt?: string }): void {
    if (this._disposed) return;
    this.items.push({ kind: 'cue_user', ...data });
  }

  pushDone(data: {
    totalActions: number;
    totalAgents: number;
    agentHadContent?: boolean;
    directorState?: DirectorState;
  }): void {
    if (this._disposed) return;
    this.sealLastText();
    this.items.push({ kind: 'done', ...data });
  }

  pushError(message: string): void {
    if (this._disposed) return;
    this.items.push({ kind: 'error', message });
  }

  // ─── Control ─────────────────────────────────────────────────────
  // 控制

  /** Start the tick loop. Idempotent — calling twice is safe. */
  /** 启动tick循环。幂等 — 调用两次是安全的。 */
  start(): void {
    if (this._disposed || this.timer) return;
    this.timer = setInterval(() => this.tick(), this.tickMs);
  }

  /** Instantly pause — tick becomes a no-op. */
  /** 即时暂停 — tick变为空操作。 */
  pause(): void {
    this._paused = true;
  }

  /** Resume from exactly where we left off. */
  /** 从上次停止的地方恢复。 */
  resume(): void {
    this._paused = false;
  }

  /**
   * Returns a Promise that resolves when the buffer has processed all items
   * including the final `done` item. Rejects if the buffer is disposed/shutdown
   * before draining completes.
   *
   * 返回一个Promise，当缓冲区处理完所有项（包括最终的`done`项）时解决。
   * 如果缓冲区在排空完成前被释放/关闭，则拒绝。
   *
   * NOTE: This will block indefinitely while the buffer is paused, by design.
   * 注意：按设计，当缓冲区暂停时，这将无限阻塞。
   * Buffer-level pause (see `livePausedRef` in use-chat-sessions) freezes ALL
   * forward progress — the tick loop is a no-op while `_paused` is true, so
   * no items are processed and drain never fires until resumed.
   * 缓冲区级暂停（参见use-chat-sessions中的`livePausedRef`）会冻结所有前进进度 —
   * 当`_paused`为true时，tick循环是空操作，因此不会处理任何项，
   * 排空永远不会被触发，直到恢复。
   */
  waitUntilDrained(): Promise<void> {
    if (this._disposed) {
      return Promise.reject(new Error('Buffer already disposed'));
    }
    return new Promise<void>((resolve, reject) => {
      this._drainResolve = resolve;
      this._drainReject = reject;
    });
  }

  get paused(): boolean {
    return this._paused;
  }

  get disposed(): boolean {
    return this._disposed;
  }

  /**
   * Flush: instantly reveal everything remaining.
   * 刷新：立即显示所有剩余内容。
   * Used when restoring persisted sessions or force-completing.
   * 用于恢复持久化会话或强制完成时。
   */
  flush(): void {
    if (this._disposed) return;
    while (this.readIndex < this.items.length) {
      const item = this.items[this.readIndex];
      switch (item.kind) {
        case 'text':
          this.cb.onTextReveal(item.messageId, item.partId, item.text, true);
          this.currentSegmentText = item.text;
          this.cb.onLiveSpeech(this.currentSegmentText, this.currentAgentId);
          this.cb.onSpeechProgress(1);
          break;
        case 'action':
          this.currentSegmentText = '';
          this.cb.onActionReady(item.messageId, item);
          this.cb.onLiveSpeech(null, this.currentAgentId);
          break;
        case 'agent_start':
          this.currentAgentId = item.agentId;
          this.currentSegmentText = '';
          this.cb.onThinking(null); // Agent selected — clear thinking indicator
          // 代理已选择 — 清除思考指示器
          this.cb.onAgentStart(item);
          this.cb.onLiveSpeech(null, item.agentId);
          break;
        case 'agent_end':
          this.cb.onAgentEnd(item);
          break;
        case 'thinking':
          this.cb.onThinking(item);
          break;
        case 'cue_user':
          this.cb.onCueUser(item.fromAgentId, item.prompt);
          break;
        case 'done':
          this.cb.onLiveSpeech(null, null);
          this.cb.onSpeechProgress(null);
          this.cb.onThinking(null);
          this.cb.onDone(item);
          // Resolve drain promise
          this._drainResolve?.();
          this._drainResolve = null;
          this._drainReject = null;
          break;
        case 'error':
          this.cb.onError(item.message);
          break;
      }
      this.readIndex++;
      this.charCursor = 0;
    }
  }

  /** Stop tick loop, release resources. No more callbacks after this. */
  /** 停止tick循环，释放资源。此后不再有回调。 */
  dispose(): void {
    if (this._disposed) return;
    this._disposed = true;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    // Reject waiting drain promise
    // 拒绝等待的排空Promise
    this._drainReject?.(new Error('Buffer disposed'));
    this._drainResolve = null;
    this._drainReject = null;
    // Final cleanup signal
    // 最终清理信号
    this.cb.onLiveSpeech(null, null);
    this.cb.onSpeechProgress(null);
  }

  /**
   * Stop the tick timer and mark disposed WITHOUT firing final onLiveSpeech.
   * 停止tick计时器并标记为已释放，但不触发最终的onLiveSpeech。
   * Used when replacing a buffer (e.g. resume after soft-pause) to avoid
   * 用于替换缓冲区时（例如软暂停后恢复），以避免
   * the dispose callback clearing roundtable state via a stale microtask.
   * dispose回调通过过时的微任务清除roundtable状态。
   */
  shutdown(): void {
    if (this._disposed) return;
    this._disposed = true;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    // Reject waiting drain promise
    // 拒绝等待的排空Promise
    this._drainReject?.(new Error('Buffer shutdown'));
    this._drainResolve = null;
    this._drainReject = null;
  }

  // ─── Internals ───────────────────────────────────────────────────
  // 内部方法

  /** Seal the last text item in the queue (if any). */
  /** 密封队列中的最后一个文本项（如果有）。 */
  private sealLastText(): void {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const item = this.items[i];
      if (item.kind === 'text' && !item.sealed) {
        item.sealed = true;
        // Ordering invariant: sealLastText() is called BEFORE pushAgentEnd/pushAgentStart,
        // so this.currentAgentId still refers to the agent whose text is being sealed.
        // 排序不变式：sealLastText()在pushAgentEnd/pushAgentStart之前调用，
        // 因此this.currentAgentId仍引用正在被密封的代理的文本。
        this.cb.onSegmentSealed?.(item.messageId, item.partId, item.text, this.currentAgentId);
        break;
      }
      // Stop searching once we hit a non-text item
      // 遇到非文本项时停止搜索
      if (item.kind !== 'text') break;
    }
  }

  private tick(): void {
    if (this._paused || this._disposed) return;

    // Honour dwell / action-delay countdown before advancing
    // 在前进前遵守停留/操作延迟倒计时
    if (this._dwellTicksRemaining > 0) {
      this._dwellTicksRemaining--;
      if (this._dwellTicksRemaining === 0 && this._holdingForTTS) {
        // Post-text delay just finished — fall through to the TTS hold check below
        // 文本后延迟刚结束 — 往下执行TTS保持检查
      } else {
        return;
      }
    }

    // TTS hold: after post-text delay, keep the bubble on screen while audio plays
    // TTS保持：文本后延迟后，在音频播放时保持气泡在屏幕上
    if (this._holdingForTTS) {
      const result = this.cb.shouldHoldAfterReveal?.();
      if (result) {
        if (typeof result === 'object') {
          if (!result.holding) {
            // TTS queue empty — release
            // TTS队列空 — 释放
            this._holdingForTTS = false;
            this._holdSegmentSnapshot = -1;
            this.advanceNonText();
            return;
          }
          if (result.segmentDone !== this._holdSegmentSnapshot) {
            // A segment just finished — release even if next segment is starting
            // 一个段落刚结束 — 即使下一个段落开始也释放
            this._holdingForTTS = false;
            this._holdSegmentSnapshot = -1;
            this.advanceNonText();
            return;
          }
          return; // Same segment still playing — stay on current item
          // 相同段落仍在播放 — 停留在当前项
        }
        // Boolean form (legacy): hold as long as true
        // 布尔形式（遗留）：只要为true就保持
        return;
      }
      this._holdingForTTS = false;
      this._holdSegmentSnapshot = -1;
      // TTS done — continue to process next item
      // TTS完成 — 继续处理下一项
      this.advanceNonText();
      return;
    }

    const item = this.items[this.readIndex];
    if (!item) return; // Queue empty or caught up — wait
    // 队列空或已处理完 — 等待

    switch (item.kind) {
      case 'text': {
        // Advance character cursor
        // 前进字符光标
        this.charCursor = Math.min(this.charCursor + this.charsPerTick, item.text.length);
        const revealed = item.text.slice(0, this.charCursor);
        const fullyRevealed = this.charCursor >= item.text.length;
        const isComplete = fullyRevealed && item.sealed;

        // Update chat area
        // 更新聊天区域
        this.cb.onTextReveal(item.messageId, item.partId, revealed, isComplete);

        // Update roundtable (current segment only).
        // Update roundtable（仅当前段落）。
        // Use this.currentAgentId (set when tick processes agent_start) rather than
        // 使用this.currentAgentId（tick处理agent_start时设置）而不是
        // item.agentId — push-time race means item.agentId can carry a stale value
        // item.agentId — 推送时的竞争意味着item.agentId可能带有来自
        // from the previous agent when SSE pushes outpace the tick loop.
        // 上一个代理的过期值，当SSE推送速度快于tick循环时。
        this.currentSegmentText = revealed;
        this.cb.onLiveSpeech(this.currentSegmentText, this.currentAgentId);
        this.cb.onSpeechProgress(item.text.length > 0 ? this.charCursor / item.text.length : 1);

        // Advance to next item if fully revealed and sealed
        // 如果完全显示且密封则前进到下一项
        if (isComplete) {
          this.readIndex++;
          this.charCursor = 0;

          // Fixed pause after text finishes — gives the reader a breathing gap
          // 文本结束后固定暂停 — 为读者提供喘息间隙
          // before the next action or agent turn fires.
          // 在下一个操作或代理轮次触发之前。
          if (this.postTextDelayTicks > 0) {
            this._dwellTicksRemaining = this.postTextDelayTicks;
            // If TTS hold callback exists, mark that we need to check it after delay
            // 如果TTS保持回调存在，标记延迟后需要检查
            if (this.cb.shouldHoldAfterReveal) {
              this._holdingForTTS = true;
              const snap = this.cb.shouldHoldAfterReveal();
              this._holdSegmentSnapshot = typeof snap === 'object' ? snap.segmentDone : -1;
            }
            return; // next tick will count down, then advanceNonText
            // 下一个tick将倒计时，然后advanceNonText
          }

          // No post-text delay — check TTS hold immediately
          // 无文本后延迟 — 立即检查TTS保持
          {
            const result = this.cb.shouldHoldAfterReveal?.();
            if (result) {
              this._holdingForTTS = true;
              this._holdSegmentSnapshot = typeof result === 'object' ? result.segmentDone : -1;
              return; // TTS still playing — hold here
              // TTS仍在播放 — 在此保持
            }
          }

          // Process any immediately-advanceable items in the same tick
          // 处理同一tick中可立即前进的项
          // (e.g. action badges right after text)
          // （例如文本后的操作徽章）
          this.advanceNonText();
        }
        // If fullyRevealed but !sealed: wait for more SSE deltas
        // 如果完全显示但未密封：等待更多SSE增量
        break;
      }

      // Non-text items are processed immediately
      // 非文本项立即处理
      case 'agent_start':
        this.currentAgentId = item.agentId;
        this.currentSegmentText = '';
        this.cb.onThinking(null); // Agent selected — clear thinking indicator
        // 代理已选择 — 清除思考指示器
        this.cb.onAgentStart(item);
        this.cb.onLiveSpeech(null, item.agentId);
        this.readIndex++;
        this.charCursor = 0;
        this.advanceNonText();
        break;

      case 'agent_end':
        this.cb.onAgentEnd(item);
        this.readIndex++;
        this.charCursor = 0;
        this.advanceNonText();
        break;

      case 'action':
        this.currentSegmentText = '';
        this.cb.onActionReady(item.messageId, item);
        this.cb.onLiveSpeech(null, this.currentAgentId);
        this.readIndex++;
        this.charCursor = 0;
        // Delay after action so animations have time to play out
        // 操作后延迟以便动画有时间播放
        if (this.actionDelayTicks > 0) {
          this._dwellTicksRemaining = this.actionDelayTicks;
          return;
        }
        this.advanceNonText();
        break;

      case 'thinking':
        this.cb.onThinking(item);
        this.readIndex++;
        this.charCursor = 0;
        this.advanceNonText();
        break;

      case 'cue_user':
        this.cb.onCueUser(item.fromAgentId, item.prompt);
        this.readIndex++;
        this.charCursor = 0;
        this.advanceNonText();
        break;

      case 'done':
        this.cb.onLiveSpeech(null, null);
        this.cb.onSpeechProgress(null);
        this.cb.onThinking(null);
        this.cb.onDone(item);
        this.readIndex++;
        this.charCursor = 0;
        // Stop the timer — nothing more to process
        // 停止计时器 — 没有更多需要处理的
        if (this.timer) {
          clearInterval(this.timer);
          this.timer = null;
        }
        // Resolve drain promise
        // 解决排空Promise
        this._drainResolve?.();
        this._drainResolve = null;
        this._drainReject = null;
        break;

      case 'error':
        this.cb.onError(item.message);
        this.readIndex++;
        this.charCursor = 0;
        this.advanceNonText();
        break;
    }
  }

  /**
   * After processing a non-text item, keep advancing through consecutive
   * 处理非文本项后，继续在同一tick中推进连续的非文本项。
   * non-text items in the same tick. Stop when we hit a text item or
   * the end of the queue — the next tick will handle the text item
   * 遇到文本项或队列末尾时停止 — 下一个tick将处理文本项
   * (so we don't skip the character-by-character reveal).
   * （这样我们就不会跳过逐字符显示）。
   *
   * Also stops when an action triggers a delay so its animation can play.
   * 当操作触发延迟时也会停止，以便其动画可以播放。
   */
  private advanceNonText(): void {
    while (this.readIndex < this.items.length) {
      const next = this.items[this.readIndex];
      if (next.kind === 'text') break; // Let the next tick handle text
      // 让下一个tick处理文本

      switch (next.kind) {
        case 'agent_start':
          this.currentAgentId = next.agentId;
          this.currentSegmentText = '';
          this.cb.onThinking(null); // Agent selected — clear thinking indicator
          // 代理已选择 — 清除思考指示器
          this.cb.onAgentStart(next);
          this.cb.onLiveSpeech(null, next.agentId);
          break;
        case 'agent_end':
          this.cb.onAgentEnd(next);
          break;
        case 'action':
          this.currentSegmentText = '';
          this.cb.onActionReady(next.messageId, next);
          this.cb.onLiveSpeech(null, this.currentAgentId);
          this.readIndex++;
          this.charCursor = 0;
          // Pause after action to let animation play
          // 操作后暂停以播放动画
          if (this.actionDelayTicks > 0) {
            this._dwellTicksRemaining = this.actionDelayTicks;
            return; // resume on next tick after countdown
            // 倒计时后下一个tick恢复
          }
          continue; // no delay — keep advancing
        // 无延迟 — 继续前进
        case 'thinking':
          this.cb.onThinking(next);
          break;
        case 'cue_user':
          this.cb.onCueUser(next.fromAgentId, next.prompt);
          break;
        case 'done':
          this.cb.onLiveSpeech(null, null);
          this.cb.onSpeechProgress(null);
          this.cb.onThinking(null);
          this.cb.onDone(next);
          this.readIndex++;
          this.charCursor = 0;
          if (this.timer) {
            clearInterval(this.timer);
            this.timer = null;
          }
          // Resolve drain promise
          // 解决排空Promise
          this._drainResolve?.();
          this._drainResolve = null;
          this._drainReject = null;
          return; // done — stop advancing
        // 完成 — 停止前进
        case 'error':
          this.cb.onError(next.message);
          break;
      }
      this.readIndex++;
      this.charCursor = 0;
    }
  }
}
