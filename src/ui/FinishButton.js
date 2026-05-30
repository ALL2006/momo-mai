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

    this._layout();
  }

  /**
   * 计算按钮圆心位置——左上角距边缘margin
   */
  _layout() {
    const cfg = this._cfg;
    this._cx = cfg.margin + cfg.radius;
    this._cy = cfg.margin + cfg.radius;
  }

  /**
   * 设置按钮是否可见（PlayScene每帧调用，根据笔画数判断）
   * @param {boolean} visible
   */
  setVisible(visible) {
    this._visible = visible;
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
    if (this._alpha <= 0.01) return;

    const cfg = this._cfg;
    const r = cfg.radius;

    ctx.save();
    ctx.globalAlpha = this._alpha;

    // ① 半透明深色圆形背景
    ctx.fillStyle = cfg.bgColor;
    ctx.beginPath();
    ctx.arc(this._cx, this._cy, r, 0, Math.PI * 2);
    ctx.fill();

    // ② ✓ 图标（两条线段组成：短斜线+长斜线）
    const s = r * 0.5; // 图标尺寸系数
    ctx.strokeStyle = cfg.iconColor;
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.beginPath();
    // 短斜线（左下→中）
    ctx.moveTo(this._cx - s * 0.7, this._cy + s * 0.05);
    // 长斜线（中→右上）
    ctx.lineTo(this._cx - s * 0.05, this._cy + s * 0.65);
    ctx.lineTo(this._cx + s * 0.8, this._cy - s * 0.5);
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
