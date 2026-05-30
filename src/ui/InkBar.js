/**
 * @module InkBar
 * @description 底部墨色选择栏——4个圆形墨色按钮（玄/朱/青/金）
 *              金墨默认锁定（诞生3只墨灵后解锁），选中墨色有高亮边框+微放大
 *              触摸/点击切换墨色，触发 INK_CHANGED 事件
 *              点击墨栏区域不穿透到画布绘制
 * @exports InkBar
 * @dependencies config, constants, eventBus
 * @status complete
 */

import { config } from '../config.js';
import { INK_TYPES, INK_CONFIG, EVENTS } from '../constants.js';
import { eventBus } from '../eventBus.js';

export class InkBar {
  /**
   * @param {number} canvasWidth  - 画布逻辑宽度
   * @param {number} canvasHeight - 画布逻辑高度
   */
  constructor(canvasWidth, canvasHeight) {
    /** 画布尺寸（resize时更新） */
    this._w = canvasWidth;
    this._h = canvasHeight;

    /** 当前选中的墨色类型 */
    this._currentInk = INK_TYPES.XUAN;

    /** 金墨是否已解锁 */
    this._jinUnlocked = false;

    /** 墨色按钮排列顺序 */
    this._inkOrder = [INK_TYPES.XUAN, INK_TYPES.ZHU, INK_TYPES.QING, INK_TYPES.JIN];

    /** @type {Array<{type:string, cx:number, cy:number, r:number}>} 按钮碰撞区域 */
    this._buttons = [];

    /** 点击冷却——防止快速连点 */
    this._cooldown = 0;

    this._layoutButtons();
  }

  /**
   * 计算每个按钮的圆心坐标和半径
   * 按钮在墨栏底部区域均匀居中排列
   */
  _layoutButtons() {
    const barCfg = config.inkBar;
    const barH = barCfg.height;
    const btnR = barCfg.buttonSize;
    const spacing = barCfg.spacing;
    const barTop = this._h - barH;

    // 4个按钮均匀居中排列
    const totalWidth = this._inkOrder.length * btnR * 2 + (this._inkOrder.length - 1) * spacing;
    const startX = (this._w - totalWidth) / 2 + btnR;

    this._buttons = this._inkOrder.map((type, i) => ({
      type,
      cx: startX + i * (btnR * 2 + spacing),
      cy: barTop + barH / 2,
      r: btnR,
    }));
  }

  /**
   * 判断点是否在墨栏区域内（PlayScene用来阻止穿透绘制）
   * @param {number} x
   * @param {number} y
   * @returns {boolean}
   */
  containsPoint(x, y) {
    return y >= this._h - config.inkBar.height;
  }

  /**
   * 每帧更新——处理输入、检测墨色按钮点击
   * @param {number} dt
   * @param {import('../core/InputManager.js').InputManager} input
   */
  update(dt, input) {
    // 冷却倒计时
    if (this._cooldown > 0) {
      this._cooldown -= dt;
    }

    // 检测是否点击了墨色按钮
    if (input.justPressed && this.containsPoint(input.x, input.y)) {
      this._handleTap(input.x, input.y);
    }
  }

  /**
   * 处理点击——找到命中的按钮并切换墨色
   * @param {number} x
   * @param {number} y
   */
  _handleTap(x, y) {
    if (this._cooldown > 0) return;

    for (const btn of this._buttons) {
      const dx = x - btn.cx;
      const dy = y - btn.cy;
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (dist <= btn.r) {
        // 金墨锁定中——点击无反应
        if (btn.type === INK_TYPES.JIN && !this._jinUnlocked) return;

        // 切换墨色
        if (this._currentInk !== btn.type) {
          this._currentInk = btn.type;
          eventBus.emit(EVENTS.INK_CHANGED, { inkType: btn.type });
        }
        // 短冷却防止连点
        this._cooldown = 0.15;
        return;
      }
    }
  }

  /**
   * 渲染墨色栏——半透明背景条 + 4个墨色圆形按钮
   * @param {CanvasRenderingContext2D} ctx
   */
  render(ctx) {
    const barCfg = config.inkBar;
    const barH = barCfg.height;
    const barTop = this._h - barH;

    ctx.save();

    // 1. 半透明背景条
    ctx.fillStyle = barCfg.bgColor;
    ctx.fillRect(0, barTop, this._w, barH);

    // 2. 渲染每个墨色按钮
    for (const btn of this._buttons) {
      const isSelected = btn.type === this._currentInk;
      const isLocked = btn.type === INK_TYPES.JIN && !this._jinUnlocked;
      const inkConf = INK_CONFIG[btn.type];

      ctx.save();

      // 锁定状态：降低透明度
      if (isLocked) {
        ctx.globalAlpha = barCfg.lockAlpha;
      }

      // 选中状态：微放大效果
      const scale = isSelected ? 1.1 : 1.0;
      ctx.translate(btn.cx, btn.cy);
      ctx.scale(scale, scale);

      // 选中状态：外圈发光
      if (isSelected) {
        ctx.shadowColor = inkConf.glowColor;
        ctx.shadowBlur = barCfg.activeGlow;
      }

      // 绘制墨色圆形
      ctx.beginPath();
      ctx.arc(0, 0, btn.r, 0, Math.PI * 2);
      ctx.fillStyle = inkConf.color;
      ctx.fill();

      // 选中状态：高亮边框
      if (isSelected) {
        ctx.strokeStyle = 'rgba(255,255,255,0.6)';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      ctx.shadowBlur = 0;
      ctx.shadowColor = 'transparent';

      // 锁定状态：画小锁图标（两条线组成）
      if (isLocked) {
        ctx.globalAlpha = 0.9;
        ctx.strokeStyle = 'rgba(255,255,255,0.7)';
        ctx.lineWidth = 1.5;
        ctx.lineCap = 'round';

        // 锁环（半圆弧）
        ctx.beginPath();
        ctx.arc(0, -3, 5, Math.PI, 0, false);
        ctx.stroke();

        // 锁体（小矩形）
        ctx.fillStyle = 'rgba(255,255,255,0.7)';
        ctx.fillRect(-6, 2, 12, 8);
      }

      ctx.restore();
    }

    ctx.restore();
  }

  /**
   * 获取当前选中的墨色类型
   * @returns {string}
   */
  getCurrentInk() {
    return this._currentInk;
  }

  /**
   * 解锁金墨（诞生3只墨灵后调用）
   */
  unlockJin() {
    this._jinUnlocked = true;
  }

  /**
   * 窗口resize时重新布局按钮
   * @param {number} width
   * @param {number} height
   */
  onResize(width, height) {
    this._w = width;
    this._h = height;
    this._layoutButtons();
  }
}
