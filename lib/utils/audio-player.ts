/**
 * Audio Player - Audio player interface
 * 音频播放器 - 音频播放器接口
 *
 * Handles audio playback, pause, stop, and other operations
 * 处理音频播放、暂停、停止和其他操作
 * Loads pre-generated TTS audio files from IndexedDB
 * 从IndexedDB加载预生成的TTS音频文件
 *
 */

import { db } from '@/lib/utils/database';
import { createLogger } from '@/lib/logger';

const log = createLogger('AudioPlayer');

/**
 * Audio player implementation
 * 音频播放器实现
 */
export class AudioPlayer {
  private audio: HTMLAudioElement | null = null;
  private onEndedCallback: (() => void) | null = null;
  private muted: boolean = false;
  private volume: number = 1;
  private playbackRate: number = 1;

  /**
   * Play audio (from URL or IndexedDB pre-generated cache)
   * 播放音频（来自URL或IndexedDB预生成缓存）
   * @param audioId Audio ID
   * @param audioId 音频ID
   * @param audioUrl Optional server-generated audio URL (takes priority over IndexedDB)
   * @param audioUrl 可选的服务器生成音频URL（优先于IndexedDB）
   * @returns true if audio started playing, false if no audio (TTS disabled or not generated)
   * @returns 如果音频开始播放返回true，如果没有音频（TTS禁用或未生成）返回false
   */
  public async play(audioId: string, audioUrl?: string): Promise<boolean> {
    try {
      // 1. Try audioUrl first (server-generated TTS)
      // 1. 首先尝试audioUrl（服务器生成的TTS）
      if (audioUrl) {
        this.stop();
        this.audio = new Audio();
        this.audio.src = audioUrl;
        if (this.muted) this.audio.volume = 0;
        else this.audio.volume = this.volume;
        this.audio.defaultPlaybackRate = this.playbackRate;
        this.audio.playbackRate = this.playbackRate;
        this.audio.addEventListener('ended', () => {
          this.onEndedCallback?.();
        });
        await this.audio.play();
        this.audio.playbackRate = this.playbackRate;
        return true;
      }

      // 2. Fall back to IndexedDB (client-generated TTS)
      // 2. 回退到IndexedDB（客户端生成的TTS）
      const audioRecord = await db.audioFiles.get(audioId);

      if (!audioRecord) {
        // Pre-generated audio does not exist (generation failed), skip silently
        // 预生成音频不存在（生成失败），静默跳过
        return false;
      }

      // Stop current playback
      // 停止当前播放
      this.stop();

      // Create audio element
      // 创建音频元素
      this.audio = new Audio();

      // Set audio source
      // 设置音频源
      const blobUrl = URL.createObjectURL(audioRecord.blob);
      this.audio.src = blobUrl;
      if (this.muted) this.audio.volume = 0;
      else this.audio.volume = this.volume;

      // Apply playback rate
      // 应用播放速率
      this.audio.defaultPlaybackRate = this.playbackRate;
      this.audio.playbackRate = this.playbackRate;

      // Set ended callback
      // 设置结束回调
      this.audio.addEventListener('ended', () => {
        URL.revokeObjectURL(blobUrl);
        this.onEndedCallback?.();
      });

      // Play
      // 播放
      await this.audio.play();
      // Re-apply after play() — some browsers reset during load
      // 播放后重新应用——某些浏览器在加载期间重置
      this.audio.playbackRate = this.playbackRate;
      return true;
    } catch (error) {
      log.error('Failed to play audio:', error);
      throw error;
    }
  }

  /**
   * Pause playback
   * 暂停播放
   */
  public pause(): void {
    if (this.audio && !this.audio.paused) {
      this.audio.pause();
    }
  }

  /**
   * Stop playback
   * 停止播放
   */
  public stop(): void {
    if (this.audio) {
      this.audio.pause();
      this.audio.currentTime = 0;
      this.audio = null;
    }
    // Note: onEndedCallback intentionally NOT cleared here because play()
    // 注意：这里故意不清除onEndedCallback，因为play()
    // calls stop() internally — clearing would break the callback chain.
    // 内部调用stop()——清除会破坏回调链
    // Stale callbacks are harmless: engine mode check prevents processNext().
    // 过时的回调无害：引擎模式检查防止processNext()
  }

  /**
   * Resume playback
   * 恢复播放
   */
  public resume(): void {
    if (this.audio?.paused) {
      this.audio.playbackRate = this.playbackRate;
      this.audio.play().catch((error) => {
        log.error('Failed to resume audio:', error);
      });
    }
  }

  /**
   * Get current playback status (actively playing, not paused)
   * 获取当前播放状态（正在播放，未暂停）
   */
  public isPlaying(): boolean {
    return this.audio !== null && !this.audio.paused;
  }

  /**
   * Whether there is active audio (playing or paused, but not ended)
   * 是否有活动音频（正在播放或暂停，但未结束）
   * Used to decide whether to resume playback or skip to the next line
   * 用于决定是恢复播放还是跳到下一行
   */
  public hasActiveAudio(): boolean {
    return this.audio !== null;
  }

  /**
   * Get current playback time (milliseconds)
   * 获取当前播放时间（毫秒）
   */
  public getCurrentTime(): number {
    return this.audio ? this.audio.currentTime * 1000 : 0;
  }

  /**
   * Get audio duration (milliseconds)
   * 获取音频时长（毫秒）
   */
  public getDuration(): number {
    return this.audio && !isNaN(this.audio.duration) ? this.audio.duration * 1000 : 0;
  }

  /**
   * Set playback ended callback
   * 设置播放结束回调
   */
  public onEnded(callback: () => void): void {
    this.onEndedCallback = callback;
  }

  /**
   * Set mute state (takes effect immediately on currently playing audio)
   * 设置静音状态（立即对当前正在播放的音频生效）
   */
  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.audio) {
      this.audio.volume = muted ? 0 : this.volume;
    }
  }

  /**
   * Set volume (0-1)
   * 设置音量（0-1）
   */
  public setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
    if (this.audio && !this.muted) {
      this.audio.volume = this.volume;
    }
  }

  /**
   * Set playback speed (takes effect immediately on currently playing audio)
   * 设置播放速度（立即对当前正在播放的音频生效）
   */
  public setPlaybackRate(rate: number): void {
    this.playbackRate = Math.max(0.5, Math.min(2, rate));
    if (this.audio) {
      this.audio.playbackRate = this.playbackRate;
    }
  }

  /**
   * Destroy the player
   * 销毁播放器
   */
  public destroy(): void {
    this.stop();
    this.onEndedCallback = null;
  }
}

/**
 * Create an audio player instance
 * 创建音频播放器实例
 */
export function createAudioPlayer(): AudioPlayer {
  return new AudioPlayer();
}
