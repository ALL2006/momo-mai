/**
 * @module InkMeter
 * @description 墨量HUD——顶部墨量条，视觉为"墨滴容器"
 *              满时墨汁充盈有液面波动，低墨量时墨色变淡+闪烁警告
 *              与分数HUD并排显示在顶部
 * @exports InkMeter
 * @dependencies config, constants
 * @status complete
 */

import { config } from '../config.js';
import { INK_CONFIG } from '../constants.js';

export class InkMeter {
  /**
   * @param {number} canvasWidth  - 画布逻辑宽度
   * @param {number} canvasHeight - 画布逻辑高度
   */
  constructor(canvasWidth, canvasHeight) {
    this._w = canvasWidth;
    this._h = canvasHeight;

    /** 当前墨量（0~maxInk） */
    this._ink = config.inkMeter.maxInk;
    /** 最大墨量 */
    this._maxInk = config.inkMeter.maxInk;
    /** 全局时间（用于波动动画） */
    this._time = 0;
    /** 是否墨量耗尽（触发自动结算） */
    this._depleted = false;
    /** 耗尽后的计时器（倒计时autoEndDelay秒后自动结算） */
    this._depleteTimer = 0;
    /** 是否显示墨量条（渐进揭示，首次画线后才显示） */
    this._visible = false;
    /** 显示动画进度（0→1） */
    this._revealAlpha = 0;
    /** 当前墨色类型（影响墨量条颜色） */
    this._inkType = 'xuan';
  }

  /**
   * 消耗墨量——PlayScene每画一笔调用
   * @param {number} pathLength - 笔画路径长度（px）
   * @param {string} inkType - 当前墨色类型
   * @returns {boolean} 是否还有足够墨量（false=墨量耗尽）
   */
  consume(pathLength, inkType) {
    const multiplier = config.inkMeter.inkCostMultiplier[inkType] || 1.0;
    const cost = pathLength * config.inkMeter.costPerPixel * multiplier;
    this._ink = Math.max(0, this._ink - cost);

    if (this._ink <= 0 && !this._depleted) {
      this._depleted = true;
      this._depleteTimer = 0;
    }
    return this._ink > 0;
  }

  /**
   * 回收墨量——回路闭合时调用
   * @param {number} loopPerimeter - 回路周长（px）
   */
  recover(loopPerimeter) {
    const amount = loopPerimeter * config.inkMeter.loopRecoveryRate;
    this._ink = Math.min(this._maxInk, this._ink + amount);
    if (this._ink > 0) {
      this._depleted = false;
    }
  }

  /**
   * 融合回收——墨灵融合时调用
   */
  recoverFusion() {
    this._ink = Math.min(this._maxInk, this._ink + config.inkMeter.fusionRecovery);
    if (this._ink > 0) {
      this._depleted = false;
    }
  }

  /**
   * 设置当前墨色类型（影响墨量条颜色）
   * @param {string} inkType
   */
  setInkType(inkType) {
    this._inkType = inkType;
  }

  /**
   * 获取当前墨量比例（0~1）
   * @returns {number}
   */
  getRatio() {
    return this._ink / this._maxInk;
  }

  /**
   * 是否墨量耗尽
   * @returns {boolean}
   */
  isDepleted() {
    return this._depleted;
  }

  /**
   * 是否应该自动结算（墨量耗尽且延迟已过）
   * @returns {boolean}
   */
  shouldAutoEnd() {
    return this._depleted && this._depleteTimer >= config.inkMeter.autoEndDelay;
  }

  /**
   * 显示墨量条（渐进揭示）
   */
  reveal() {
    this._visible = true;
  }

  /**
   * 获取浓淡系数（影响线条渲染）
   * >0.7 = 浓墨(1.0)，0.3~0.7 = 淡墨(0.5~1.0)，<0.3 = 枯墨(0.2~0.5)
   * @returns {number} 0.2~1.0
   */
  getInkIntensity() {
    const ratio = this.getRatio();
    const { thickThreshold, thinThreshold } = config.inkMeter;
    if (ratio >= thickThreshold) return 1.0;
    if (ratio <= thinThreshold) return 0.2 + (ratio / thinThreshold) * 0.3;
    // 线性插值
    const t = (ratio - thinThreshold) / (thickThreshold - thinThreshold);
    return 0.5 + t * 0.5;
  }

  /**
   * 每帧更新
   * @param {number} dt
   */
  update(dt) {
    this._time += dt;

    // 墨量耗尽计时
    if (this._depleted) {
      this._depleteTimer += dt;
    }

    // 渐进揭示动画
    if (this._visible && this._revealAlpha < 1) {
      this._revealAlpha = Math.min(1, this._revealAlpha + dt * 3.0);
    }
  }

  /**
   * 渲染墨量条——位于顶部左侧，分数HUD左边
   * 视觉为水平胶囊内的墨汁液面
   * @param {CanvasRenderingContext2D} ctx
   */
  render(ctx) {
    if (!this._visible || this._revealAlpha <= 0) return;

    const cfg = config.inkMeter;
    const ratio = this.getRatio();
    const barW = this._w * cfg.barWidthRatio;
    const barH = cfg.barHeight;
    const barX = 12;
    const barY = cfg.barY;
    const barR = barH / 2;

    ctx.save();
    ctx.globalAlpha = this._revealAlpha;

    // ─── 0. 宣纸质感装饰边框 ───
    const borderPad = 3;
    ctx.strokeStyle = 'rgba(139,115,85,0.22)';
    ctx.lineWidth = 1;
    this._drawCapsule(ctx, barX - borderPad, barY - borderPad, barW + borderPad * 2, barH + borderPad * 2, barR + borderPad);
    ctx.stroke();

    // ─── 1. 胶囊外壳（半透明深色） ───
    ctx.fillStyle = 'rgba(30,30,30,0.18)';
    this._drawCapsule(ctx, barX, barY, barW, barH, barR);
    ctx.fill();

    // ─── 2. 墨汁填充（根据墨量比例） ───
    const fillW = Math.max(barH, barW * ratio);
    const inkConf = INK_CONFIG[this._inkType] || INK_CONFIG['xuan'];

    // 浓淡墨视觉状态
    let fillAlpha = 0.75;
    let glowEnabled = false;
    if (ratio >= cfg.thickThreshold) {
      // 浓墨：更深 + 微光
      fillAlpha = 0.95;
      glowEnabled = true;
    } else if (ratio < cfg.thinThreshold) {
      // 枯墨/淡墨：颜色变淡
      fillAlpha = 0.35;
      if (ratio < cfg.warningRatio) {
        fillAlpha = 0.3 + Math.sin(this._time * 6) * 0.25;
      }
    } else if (ratio < cfg.warningRatio) {
      fillAlpha = 0.5 + Math.sin(this._time * 6) * 0.3;
    }

    ctx.save();
    // 裁剪到胶囊区域
    this._drawCapsule(ctx, barX, barY, barW, barH, barR);
    ctx.clip();

    // 浓墨微光层
    if (glowEnabled) {
      ctx.save();
      ctx.globalAlpha = 0.2;
      ctx.shadowColor = inkConf.glowColor;
      ctx.shadowBlur = 8;
      ctx.fillStyle = inkConf.glowColor;
      ctx.fillRect(barX, barY, fillW, barH);
      ctx.restore();
    }

    // 墨汁填充色（使用当前墨色）
    ctx.globalAlpha = fillAlpha;
    ctx.fillStyle = inkConf.color;
    ctx.fillRect(barX, barY, fillW, barH);

    // 墨迹晕染（填充右边缘模糊扩散）
    if (ratio > 0.05 && ratio < 0.98) {
      const edgeX = barX + fillW;
      ctx.save();
      ctx.globalAlpha = fillAlpha * 0.25;
      ctx.shadowColor = inkConf.color;
      ctx.shadowBlur = 8;
      ctx.fillStyle = inkConf.color;
      ctx.fillRect(edgeX - 4, barY, 8, barH);
      ctx.restore();
    }

    // 液面波动效果（增强版）
    if (ratio > 0.02 && ratio < 0.98) {
      const waveX = barX + fillW;
      for (let i = 0; i < 4; i++) {
        const waveOffset = Math.sin(this._time * (2.5 + i * 0.5) + i * 1.8) * (2 + i * 0.5);
        const waveR = 1.5 + i * 0.8;
        ctx.globalAlpha = fillAlpha * (0.35 - i * 0.06);
        ctx.fillStyle = inkConf.color;
        ctx.beginPath();
        ctx.arc(waveX + waveOffset, barY + barH / 2, waveR, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();

    // ─── 3. 墨量耗尽警告文字 ───
    if (this._depleted) {
      const blinkAlpha = 0.6 + Math.sin(this._time * 8) * 0.4;
      ctx.globalAlpha = this._revealAlpha * blinkAlpha;
      ctx.fillStyle = 'rgba(194,58,43,0.9)';
      ctx.font = 'bold 11px serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('墨竭', barX + barW + 8, barY + barH / 2);
    }

    ctx.restore();
  }

  /**
   * 绘制胶囊路径（两端半圆的矩形）
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} x
   * @param {number} y
   * @param {number} w
   * @param {number} h
   * @param {number} r
   */
  _drawCapsule(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.arcTo(x + w, y, x + w, y + r, r);
    ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
    ctx.lineTo(x + r, y + h);
    ctx.arcTo(x, y + h, x, y + h - r, r);
    ctx.arcTo(x, y, x + r, y, r);
    ctx.closePath();
  }

  /**
   * 窗口resize
   * @param {number} width
   * @param {number} height
   */
  onResize(width, height) {
    this._w = width;
    this._h = height;
  }
}
