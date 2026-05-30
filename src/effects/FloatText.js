/**
 * @module FloatText
 * @description 墨灵诞生飘字特效——"+1"金色文字从墨灵诞生位置上飘
 *              动画三段：淡入(0~0.15s) → 保持(0.15~0.4s) → 淡出上飘(0.4~1.0s)
 *              缩放效果：先放大(1.3)再缩小回(1.0)
 *              纯Canvas fillText渲染 + shadowBlur发光
 * @exports FloatText
 * @dependencies config
 * @status complete
 */

import { config } from '../config.js';

export class FloatText {
  constructor() {
    /**
     * 活跃的飘字列表
     * @type {Array<{x:number, startY:number, text:string, age:number, duration:number}>}
     */
    this._texts = [];

    /** 配置引用 */
    this._cfg = config.floatText;
  }

  /**
   * 在指定位置触发飘字
   * @param {number} x - 文字出现位置X（逻辑像素）
   * @param {number} y - 文字出现位置Y（逻辑像素）
   * @param {string} [text='+1'] - 显示文字
   */
  trigger(x, y, text = '+1') {
    this._texts.push({
      x,
      startY: y,
      text,
      age: 0,
      duration: this._cfg.duration,
    });
  }

  /**
   * 每帧更新所有飘字——递增age，移除过期的
   * @param {number} dt - 帧间隔（秒）
   */
  update(dt) {
    for (let i = this._texts.length - 1; i >= 0; i--) {
      this._texts[i].age += dt;
      if (this._texts[i].age >= this._texts[i].duration) {
        this._texts.splice(i, 1);
      }
    }
  }

  /**
   * 渲染所有飘字
   * 金色 fillText + shadowBlur 发光 + 缩放 + 上飘 + 淡入淡出
   * @param {CanvasRenderingContext2D} ctx
   */
  render(ctx) {
    if (this._texts.length === 0) return;

    const cfg = this._cfg;

    for (const t of this._texts) {
      const progress = t.age / t.duration; // 0→1

      // 透明度：淡入 → 保持 → 淡出
      let alpha;
      if (progress < 0.15) {
        alpha = progress / 0.15;
      } else if (progress < 0.4) {
        alpha = 1;
      } else {
        alpha = 1 - (progress - 0.4) / 0.6;
      }
      alpha = Math.max(0, Math.min(1, alpha));

      // 上飘距离（匀速上移）
      const yOffset = progress * cfg.floatDist;

      // 缩放：先放大再缩小（1.3 → 1.0）
      const scale = 1.0 + 0.3 * Math.max(0, 1 - progress * 1.5);

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(t.x, t.startY - yOffset);
      ctx.scale(scale, scale);

      // 发光效果
      ctx.shadowColor = cfg.glowColor;
      ctx.shadowBlur = cfg.glowBlur;

      // 金色文字
      ctx.fillStyle = cfg.color;
      ctx.font = `bold ${cfg.fontSize}px serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(t.text, 0, 0);

      ctx.restore();
    }
  }

  /** 清空所有飘字（场景退出时调用） */
  clear() {
    this._texts = [];
  }
}
