/**
 * @module GuideButton
 * @description 右上角图鉴按钮——圆形半透明按钮，内含简化「书」图标
 *              点击触发 EVENTS.GUIDE_OPEN，用于未来打开图鉴面板
 *              位置：右上角距边缘16px，碰撞区域比视觉大以方便触摸
 * @exports GuideButton
 * @dependencies config, constants, eventBus
 * @status complete
 */

import { config } from '../config.js';
import { EVENTS } from '../constants.js';
import { eventBus } from '../eventBus.js';

export class GuideButton {
  /**
   * @param {number} canvasWidth  - 画布逻辑宽度
   * @param {number} canvasHeight - 画布逻辑高度
   */
  constructor(canvasWidth, canvasHeight) {
    /** 画布尺寸（resize时更新） */
    this._w = canvasWidth;
    this._h = canvasHeight;

    /** 配置引用 */
    this._cfg = config.guideButton;

    /** 按钮圆心坐标（_layout中计算） */
    this._cx = 0;
    this._cy = 0;

    /** 是否可见（渐进揭示控制） */
    this._visible = true;
    /** 弹出缩放系数（0=隐藏，1=正常显示，由RevealManager驱动） */
    this._scale = 1;

    this._layout();
  }

  /**
   * 计算按钮圆心位置——右上角距边缘margin
   */
  _layout() {
    const cfg = this._cfg;
    this._cx = this._w - cfg.margin - cfg.radius;
    this._cy = cfg.margin + cfg.radius;
  }

  /**
   * 设置可见性（渐进揭示控制）
   * @param {boolean} visible
   */
  setVisible(visible) {
    this._visible = visible;
  }

  /**
   * 设置弹出缩放（由RevealManager驱动，0=隐藏，1=正常）
   * @param {number} scale
   */
  setScale(scale) {
    this._scale = scale;
  }

  /**
   * 判断点击坐标是否落在按钮碰撞区域内
   * 碰撞半径比视觉半径大（hitRadius），方便触摸操作
   *
   * @param {number} x
   * @param {number} y
   * @returns {boolean}
   */
  containsPoint(x, y) {
    const dx = x - this._cx;
    const dy = y - this._cy;
    return dx * dx + dy * dy <= this._cfg.hitRadius * this._cfg.hitRadius;
  }

  /**
   * 每帧更新——检测点击并触发图鉴事件
   *
   * @param {number} dt
   * @param {import('../core/InputManager.js').InputManager} input
   * @returns {boolean} 是否消费了输入（true=已处理，调用方不应再处理该次触摸）
   */
  update(dt, input) {
    if (input.justPressed && this.containsPoint(input.x, input.y)) {
      eventBus.emit(EVENTS.GUIDE_OPEN);
      return true; // 输入已消费
    }
    return false;
  }

  /**
   * 渲染图鉴按钮——半透明圆形背景 + 简化书本图标
   * 图标：一个竖长方形 + 中间竖线（书脊），模拟合上的古书
   *
   * @param {CanvasRenderingContext2D} ctx
   */
  render(ctx) {
    // 渐进揭示：不可见或缩放为0时不渲染
    if (!this._visible || this._scale <= 0) return;

    const cfg = this._cfg;
    const r = cfg.radius;

    ctx.save();

    // 应用弹出缩放
    ctx.translate(this._cx, this._cy);
    ctx.scale(this._scale, this._scale);
    ctx.translate(-this._cx, -this._cy);

    // ① 半透明深色圆形背景
    ctx.fillStyle = cfg.bgColor;
    ctx.beginPath();
    ctx.arc(this._cx, this._cy, r, 0, Math.PI * 2);
    ctx.fill();

    // ② 书本图标（简化：矩形+中线）
    const iconW = r * 0.55;        // 书宽
    const iconH = r * 0.72;        // 书高
    const iconLeft = this._cx - iconW;
    const iconTop = this._cy - iconH / 2;

    ctx.strokeStyle = cfg.iconColor;
    ctx.lineWidth = 1.5;
    ctx.lineCap = 'round';

    // 书本外框
    ctx.strokeRect(iconLeft, iconTop, iconW * 2, iconH);

    // 书脊（中间竖线）
    ctx.beginPath();
    ctx.moveTo(this._cx, iconTop);
    ctx.lineTo(this._cx, iconTop + iconH);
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
