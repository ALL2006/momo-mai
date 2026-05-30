/**
 * @module NarrativeRenderer
 * @description 叙事提示渲染器——在画布上方1/3处渲染毛笔风格的飘浮文字
 *              关键节点（首次回路/融合/金墨解锁/墨龙诞生）时浮现叙事文字
 *              动画：毛笔字风格缓缓浮现 → 停留1.5秒 → 缓缓消散
 *              不阻塞游戏操作，纯Canvas绘制
 *              文字颜色跟随当前墨色（玄墨→黑，朱墨→红，金墨→金）
 * @exports NarrativeRenderer
 * @dependencies config, INK_CONFIG
 * @status complete
 */

import { config } from '../config.js';
import { INK_CONFIG, INK_TYPES } from '../constants.js';

/**
 * 单个叙事提示实例
 */
class NarrativePrompt {
  /**
   * @param {string} text - 叙事文字内容
   * @param {string} inkType - 关联的墨色类型（决定文字颜色）
   * @param {number} startTime - 触发时刻（全局时间秒）
   * @param {number} canvasWidth - 画布宽度
   * @param {number} canvasHeight - 画布高度
   * @param {number} [extendDuration=0] - 额外停留时长（秒），首次体验等特殊情况可延长
   */
  constructor(text, inkType, startTime, canvasWidth, canvasHeight, extendDuration = 0) {
    this.text = text;
    this.inkType = inkType;
    this.startTime = startTime;

    const cfg = config.narrative;
    this.fadeInDuration = cfg.promptFadeIn;
    this.holdDuration = cfg.promptHold + extendDuration;
    this.fadeOutDuration = cfg.promptFadeOut;
    this.totalDuration = this.fadeInDuration + this.holdDuration + this.fadeOutDuration;

    /** 渲染Y坐标（画布上方1/3） */
    this.y = canvasHeight * cfg.promptY;
    /** 渲染X坐标（居中） */
    this.x = canvasWidth / 2;
    /** 字体大小 */
    this.fontSize = cfg.promptFontSize;
    /** 发光模糊 */
    this.glowBlur = cfg.promptGlowBlur;
  }

  /**
   * 计算当前透明度（基于全局时间）
   * @param {number} globalTime - 当前全局时间
   * @returns {number} 0~1
   */
  getAlpha(globalTime) {
    const elapsed = globalTime - this.startTime;
    if (elapsed < 0) return 0;
    if (elapsed >= this.totalDuration) return 0;

    if (elapsed < this.fadeInDuration) {
      // 淡入阶段：缓入曲线
      const t = elapsed / this.fadeInDuration;
      return t * t * (3 - 2 * t); // smoothstep
    } else if (elapsed < this.fadeInDuration + this.holdDuration) {
      // 停留阶段
      return 1;
    } else {
      // 淡出阶段：缓出曲线
      const fadeElapsed = elapsed - this.fadeInDuration - this.holdDuration;
      const t = 1 - fadeElapsed / this.fadeOutDuration;
      return t * t * (3 - 2 * t); // smoothstep
    }
  }

  /**
   * 是否已完全消散
   * @param {number} globalTime
   * @returns {boolean}
   */
  isExpired(globalTime) {
    return (globalTime - this.startTime) >= this.totalDuration;
  }
}

export class NarrativeRenderer {
  constructor() {
    /**
     * 活跃的叙事提示队列
     * @type {NarrativePrompt[]}
     */
    this._prompts = [];

    /** 画布尺寸 */
    this._w = 0;
    this._h = 0;
  }

  /**
   * 设置画布尺寸（resize时调用）
   * @param {number} w
   * @param {number} h
   */
  resize(w, h) {
    this._w = w;
    this._h = h;
  }

  /**
   * 触发一条叙事提示
   * @param {string} text - 叙事文字
   * @param {string} inkType - 墨色类型（决定文字颜色）
   * @param {number} globalTime - 当前全局时间
   * @param {number} [extendDuration=0] - 额外停留时间（首次体验等特殊场景）
   */
  trigger(text, inkType, globalTime, extendDuration = 0) {
    // 最多同时显示2条叙事提示
    if (this._prompts.length >= 2) {
      // 移除最早的一条
      this._prompts.shift();
    }

    this._prompts.push(
      new NarrativePrompt(text, inkType, globalTime, this._w, this._h, extendDuration)
    );
  }

  /**
   * 每帧更新——清理过期的叙事提示
   * @param {number} dt
   * @param {number} globalTime
   */
  update(dt, globalTime) {
    this._prompts = this._prompts.filter(p => !p.isExpired(globalTime));
  }

  /**
   * 渲染所有活跃的叙事提示
   * 在UI层渲染（不受camera变换影响）
   * 每条提示独立渲染，垂直间距自动调整避免重叠
   *
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} globalTime
   */
  render(ctx, globalTime) {
    if (this._prompts.length === 0) return;

    ctx.save();

    for (let i = 0; i < this._prompts.length; i++) {
      const prompt = this._prompts[i];
      const alpha = prompt.getAlpha(globalTime);
      if (alpha <= 0) continue;

      // 获取墨色颜色
      const inkConf = INK_CONFIG[prompt.inkType] || INK_CONFIG[INK_TYPES.XUAN];

      // 垂直偏移：多条提示时自动间隔
      const yOffset = i * (prompt.fontSize + 12);

      ctx.save();
      ctx.globalAlpha = alpha;

      // 毛笔字风格：使用serif字体 + 发光效果
      ctx.font = `${prompt.fontSize}px serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      // 文字发光
      ctx.shadowColor = inkConf.glowColor;
      ctx.shadowBlur = prompt.glowBlur;

      // 主文字
      ctx.fillStyle = inkConf.color;
      ctx.fillText(prompt.text, prompt.x, prompt.y + yOffset);

      // 描边增强可读性（宣纸背景上文字需要一点轮廓）
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(245,240,232,0.15)';
      ctx.lineWidth = 0.5;
      ctx.strokeText(prompt.text, prompt.x, prompt.y + yOffset);

      ctx.restore();
    }

    ctx.restore();
  }

  /**
   * 是否有活跃的叙事提示（用于判断是否延迟UI揭示）
   * @returns {boolean}
   */
  hasActivePrompts() {
    return this._prompts.length > 0;
  }

  /** 清空所有提示 */
  clear() {
    this._prompts = [];
  }
}
