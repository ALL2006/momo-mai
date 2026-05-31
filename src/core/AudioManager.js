/**
 * @module AudioManager
 * @description 音效管理器——Web Audio API骨架，用OscillatorNode程序生成所有音效
 *              三种音效：回路闭合音（低沉弦音）、墨灵诞生音（清脆铃声）、点击墨灵音（柔和叮声）
 *              延迟初始化AudioContext，避免autoplay政策拦截
 *              不依赖任何音频文件，纯代码生成
 * @exports AudioManager
 * @dependencies config
 * @status complete
 */

import { config } from '../config.js';

export class AudioManager {
  constructor() {
    /** AudioContext实例（延迟到用户交互后创建） */
    this._ctx = null;
    /** 主音量节点 */
    this._masterGain = null;
    /** 配置引用 */
    this._cfg = config.audio;
    /** 是否已初始化 */
    this._initialized = false;
  }

  /**
   * 初始化AudioContext
   * 必须在用户交互（touch/click）之后调用，否则浏览器会拦截
   * 内部做了防重复初始化保护
   */
  init() {
    if (this._initialized) return;

    try {
      this._ctx = new (window.AudioContext || window.webkitAudioContext)();
      this._masterGain = this._ctx.createGain();
      this._masterGain.gain.value = this._cfg.masterVolume;
      this._masterGain.connect(this._ctx.destination);
      this._initialized = true;
    } catch (e) {
      // Web Audio不可用时静默失败，不影响游戏
      console.warn('AudioManager: Web Audio API不可用', e);
    }
  }

  /**
   * 确保AudioContext已创建并处于运行状态
   * 如果被浏览器暂停（autoplay政策），尝试resume
   */
  _ensureContext() {
    if (!this._initialized) this.init();
    if (!this._ctx) return false;

    // Chrome等浏览器需要resume
    if (this._ctx.state === 'suspended') {
      this._ctx.resume();
    }
    return true;
  }

  /**
   * 回路闭合音——低沉弦音
   * triangle波，200Hz→150Hz下滑，0.3秒，gain 0.2→0
   */
  playLoopClose() {
    if (!this._cfg.enabled) return;
    if (!this._ensureContext()) return;

    const ctx = this._ctx;
    const now = ctx.currentTime;

    // 振荡器：triangle波，频率从200Hz滑到150Hz
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(200, now);
    osc.frequency.linearRampToValueAtTime(150, now + 0.3);

    // 增益包络：0.2→0，0.3秒衰减
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.linearRampToValueAtTime(0, now + 0.3);

    // 连接：振荡器 → 增益 → 主音量
    osc.connect(gain);
    gain.connect(this._masterGain);

    osc.start(now);
    osc.stop(now + 0.3);
  }

  /**
   * 墨灵诞生音——清脆铃声
   * sine波，800Hz，0.2秒，gain 0.15→0
   */
  playSpiritBorn() {
    if (!this._cfg.enabled) return;
    if (!this._ensureContext()) return;

    const ctx = this._ctx;
    const now = ctx.currentTime;

    // 振荡器：sine波，800Hz
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(800, now);

    // 增益包络：0.15→0，0.2秒衰减
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.15, now);
    gain.gain.linearRampToValueAtTime(0, now + 0.2);

    osc.connect(gain);
    gain.connect(this._masterGain);

    osc.start(now);
    osc.stop(now + 0.2);
  }

  /**
   * 点击墨灵音——柔和叮声
   * 双音叠加：sine波600Hz + sine波900Hz，0.15秒，gain 0.1→0
   */
  playSpiritTap() {
    if (!this._cfg.enabled) return;
    if (!this._ensureContext()) return;

    const ctx = this._ctx;
    const now = ctx.currentTime;

    // 第一个音：600Hz
    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(600, now);

    const gain1 = ctx.createGain();
    gain1.gain.setValueAtTime(0.1, now);
    gain1.gain.linearRampToValueAtTime(0, now + 0.15);

    osc1.connect(gain1);
    gain1.connect(this._masterGain);

    osc1.start(now);
    osc1.stop(now + 0.15);

    // 第二个音：900Hz（叠加产生和弦感）
    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(900, now);

    const gain2 = ctx.createGain();
    gain2.gain.setValueAtTime(0.1, now);
    gain2.gain.linearRampToValueAtTime(0, now + 0.15);

    osc2.connect(gain2);
    gain2.connect(this._masterGain);

    osc2.start(now);
    osc2.stop(now + 0.15);
  }

  /**
   * 晃动低沉嗡声——晃动时持续播放，强度随晃动强度变化
   * sawtooth波，60Hz，0.1秒，gain随intensity变化
   * @param {number} intensity - 晃动强度 0~1
   */
  playShakeHum(intensity) {
    if (!this._cfg.enabled) return;
    if (!this._ensureContext()) return;
    if (intensity < 0.3) return;

    const ctx = this._ctx;
    const now = ctx.currentTime;

    // 振荡器：sawtooth波，低沉嗡嗡声
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(55 + intensity * 30, now);

    // 增益包络：随强度缩放，0.1秒衰减
    const vol = 0.03 + intensity * 0.06;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, now);
    gain.gain.linearRampToValueAtTime(0, now + 0.1);

    // 低通滤波器（让嗡声更沉闷）
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(200, now);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this._masterGain);

    osc.start(now);
    osc.stop(now + 0.1);
  }

  /**
   * 释放AudioContext资源
   */
  dispose() {
    if (this._ctx) {
      this._ctx.close();
      this._ctx = null;
      this._masterGain = null;
      this._initialized = false;
    }
  }
}
