/**
 * @module AudioManager
 * @description 音效管理——基于Web Audio API，支持音效播放和音量控制
 * @exports AudioManager
 * @dependencies store
 * @status scaffold
 */

export class AudioManager {
  constructor() {
    /** @type {AudioContext} */
    this._ctx = null;
    /** @type {Map<string, AudioBuffer>} 音效缓存 */
    this._buffers = new Map();
    this._volume = 1.0;
    this._muted = false;
  }

  /** 懒初始化AudioContext（需要用户交互后才能创建） */
  _ensureContext() {
    if (!this._ctx) {
      this._ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
    return this._ctx;
  }

  /**
   * 注册音效（从AudioBuffer）
   * @param {string} name - 音效名称
   * @param {AudioBuffer} buffer
   */
  register(name, buffer) {
    this._buffers.set(name, buffer);
  }

  /**
   * 播放音效
   * @param {string} name - 音效名称
   * @param {number} [volume=1] - 音量 0~1
   */
  play(name, volume = 1) {
    if (this._muted) return;
    const buffer = this._buffers.get(name);
    if (!buffer) return;

    const ctx = this._ensureContext();
    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const gainNode = ctx.createGain();
    gainNode.gain.value = volume * this._volume;

    source.connect(gainNode);
    gainNode.connect(ctx.destination);
    source.start(0);
  }

  /** 静音切换 */
  toggleMute() {
    this._muted = !this._muted;
    return this._muted;
  }

  /** 设置音量 */
  setVolume(v) {
    this._volume = Math.max(0, Math.min(1, v));
  }
}

/** 全局单例 */
export const audioManager = new AudioManager();
