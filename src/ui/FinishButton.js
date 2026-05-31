/**
 * @module FinishButton
 * @description 左上角完成按钮——圆形半透明按钮，内含「✓」图标
 *              点击后触发统计数据写入 + 场景切换到EndScene
 *              只在笔画数>=minStrokes时才显示（淡入）
 * @exports FinishButton
 * @dependencies config
 * @status complete
 */

import { config } from '../config.js';

export class FinishButton {
  /**
   * @param {number} canvasWidth  - 画布逻辑宽度
   * @param {number} canvasHeight - 画布逻辑高度
   */
  constructor(canvasWidth, canvasHeight) {
    /** 画布尺寸（resize时更新） */
    this._w = canvasWidth;
    this._h = canvasHeight;

    /** 配置引用 */
    this._cfg = config.finishButton;

    /** 按钮圆心坐标（_layout中计算） */
    this._cx = 0;
    this._cy = 0;

    /** 是否可见（由PlayScene根据笔画数控制） */
    this._visible = false;

    /** 淡入透明度（0~1，平滑渐显） */
    this._alpha = 0;

    /** 弹出缩放系数（0=隐藏，1=正常显示，由RevealManager驱动） */
    this._revealScale = 1;

    /** 是否启用渐进揭示模式（初始false，首次回路后开启） */
    this._revealEnabled = false;

    this._layout();
  }

  /**
   * 计算按钮圆心位置——墨量条下方，贴左
   */
  _layout() {
    const cfg = this._cfg;
    const inkCfg = config.inkMeter;
    this._cx = cfg.margin + cfg.radius;  // 贴近左边
    // 定位在墨量条底部 + 间距
    this._cy = inkCfg.barY + inkCfg.barHeight + 8 + cfg.radius;
  }

  /**
   * 设置按钮是否可见（PlayScene每帧调用，根据笔画数判断）
   * @param {boolean} visible
   */
  setVisible(visible) {
    this._visible = visible;
  }

  /**
   * 设置弹出缩放（由RevealManager驱动）
   * @param {number} scale - 0=隐藏，1=正常显示
   */
  setRevealScale(scale) {
    this._revealScale = scale;
    this._revealEnabled = true;
  }

  /**
   * 判断点击坐标是否落在按钮碰撞区域内
   * 不可见时永远返回false
   *
   * @param {number} x
   * @param {number} y
   * @returns {boolean}
   */
  containsPoint(x, y) {
    if (!this._visible) return false;
    const dx = x - this._cx;
    const dy = y - this._cy;
    return dx * dx + dy * dy <= this._cfg.hitRadius * this._cfg.hitRadius;
  }

  /**
   * 每帧更新——淡入动画 + 检测点击
   *
   * @param {number} dt
   * @param {import('../core/InputManager.js').InputManager} input
   * @returns {boolean} 是否消费了输入（true=完成按钮被点击）
   */
  update(dt, input) {
    // 淡入/淡出动画
    if (this._visible) {
      this._alpha = Math.min(this._alpha + dt * 3, 1);
    } else {
      this._alpha = 0;
    }

    // 点击检测（可见且有输入时）
    if (input.justPressed && this._visible && this._alpha >= 0.5 && this.containsPoint(input.x, input.y)) {
      return true; // 输入已消费，调用方应触发结束
    }
    return false;
  }

  /**
   * 渲染完成按钮——半透明圆形背景 + ✓ 图标
   * 不可见时不渲染（alpha=0时跳过）
   *
   * @param {CanvasRenderingContext2D} ctx
   */
  render(ctx) {
    // 渐进揭示模式下：缩放为0时不渲染
    if (this._revealEnabled && this._revealScale <= 0) return;
    if (this._alpha <= 0.01) return;

    const cfg = this._cfg;
    const r = cfg.radius;

    ctx.save();
    ctx.globalAlpha = this._alpha;

    // 渐进揭示弹出缩放
    if (this._revealEnabled && this._revealScale < 1) {
      ctx.translate(this._cx, this._cy);
      ctx.scale(this._revealScale, this._revealScale);
      ctx.translate(-this._cx, -this._cy);
    }

    // ① 半透明深色圆形背景
    ctx.fillStyle = cfg.bgColor;
    ctx.beginPath();
    ctx.arc(this._cx, this._cy, r, 0, Math.PI * 2);
    ctx.fill();

    // ② ← 返回箭头图标
    const s = r * 0.45;
    ctx.strokeStyle = cfg.iconColor;
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.beginPath();
    // 箭头杆（右→左）
    ctx.moveTo(this._cx + s * 0.6, this._cy);
    ctx.lineTo(this._cx - s * 0.6, this._cy);
    ctx.stroke();

    ctx.beginPath();
    // 箭头上翼
    ctx.moveTo(this._cx - s * 0.3, this._cy - s * 0.55);
    ctx.lineTo(this._cx - s * 0.6, this._cy);
    ctx.stroke();

    ctx.beginPath();
    // 箭头下翼
    ctx.moveTo(this._cx - s * 0.3, this._cy + s * 0.55);
    ctx.lineTo(this._cx - s * 0.6, this._cy);
    ctx.stroke();

    ctx.restore();
  }

  /**
   * 窗口resize时重新布局
   * @param {number} width
   * @param {number} height
   */
  onResize(width, height) {
    this._w = width;
    this._h = height;
    this._layout();
  }
}
