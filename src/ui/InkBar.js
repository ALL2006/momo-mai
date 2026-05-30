/**
 * @module InkBar
 * @description 底部墨色选择栏——4个圆形墨色按钮（玄/朱/青/金）
 *              金墨默认锁定（诞生3只墨灵后解锁），选中墨色有高亮边框+微放大
 *              创新交互：支持左右滑动切换墨色（移动端友好），切换时显示墨色名称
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

    /** 全局时间（用于动画） */
    this._time = 0;

    // ─── 滑动切换相关 ───
    /** 触摸开始X坐标（用于判断滑动方向） */
    this._touchStartX = 0;
    /** 是否正在触摸墨栏区域 */
    this._isBarTouch = false;

    // ─── 墨色名称动画 ───
    /** 名称显示动画进度（1=刚切换，0=隐藏） */
    this._nameAnim = 0;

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
   * 每帧更新——处理输入、滑动检测、墨色切换、动画
   * @param {number} dt
   * @param {import('../core/InputManager.js').InputManager} input
   */
  update(dt, input) {
    this._time += dt;

    // 冷却倒计时
    if (this._cooldown > 0) {
      this._cooldown -= dt;
    }

    // 名称显示动画衰减
    if (this._nameAnim > 0) {
      this._nameAnim = Math.max(0, this._nameAnim - dt * 2.0);
    }

    // ─── 触摸开始：记录起点 ───
    if (input.justPressed && this.containsPoint(input.x, input.y)) {
      this._touchStartX = input.x;
      this._isBarTouch = true;
    }

    // ─── 触摸结束：判断滑动还是点击 ───
    if (this._isBarTouch && input.justReleased) {
      this._isBarTouch = false;
      if (this._cooldown > 0) return;

      const dx = input.x - this._touchStartX;

      if (Math.abs(dx) > 25) {
        // 滑动切换：左滑→下一个，右滑→上一个
        this._swipeCycle(dx > 0 ? -1 : 1);
      } else {
        // 点击切换（保持原有逻辑）
        this._handleTap(input.x, input.y);
      }
    }
  }

  /**
   * 滑动切换墨色
   * @param {number} dir - 方向：1=下一个（左滑），-1=上一个（右滑）
   */
  _swipeCycle(dir) {
    // 只在可用墨色中循环（跳过锁定的金墨）
    const available = this._inkOrder.filter(type =>
      type !== INK_TYPES.JIN || this._jinUnlocked
    );
    if (available.length === 0) return;

    const currentIdx = available.indexOf(this._currentInk);
    // 如果当前墨色不在可用列表中（不太可能但安全起见），默认选第一个
    const safeIdx = currentIdx >= 0 ? currentIdx : 0;
    const nextIdx = (safeIdx + dir + available.length) % available.length;

    this._currentInk = available[nextIdx];
    this._nameAnim = 1.0;
    eventBus.emit(EVENTS.INK_CHANGED, { inkType: this._currentInk });
    this._cooldown = 0.15;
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
          this._nameAnim = 1.0;
          eventBus.emit(EVENTS.INK_CHANGED, { inkType: btn.type });
        }
        // 短冷却防止连点
        this._cooldown = 0.15;
        return;
      }
    }
  }

  /**
   * 渲染墨色栏——半透明背景条 + 4个墨色圆形按钮 + 选中动画 + 墨色名称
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

    // 2. 选中按钮的脉冲发光光晕（在按钮下方）
    const selectedBtn = this._buttons.find(b => b.type === this._currentInk);
    if (selectedBtn) {
      const pulse = 1 + Math.sin(this._time * 3) * 0.12;
      const inkConf = INK_CONFIG[this._currentInk];
      ctx.save();
      ctx.globalAlpha = 0.15 + Math.sin(this._time * 3) * 0.05;
      ctx.fillStyle = inkConf.glowColor;
      ctx.shadowColor = inkConf.glowColor;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(selectedBtn.cx, selectedBtn.cy, selectedBtn.r * pulse * 1.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 3. 渲染每个墨色按钮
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
      const scale = isSelected ? 1.15 : 1.0;
      ctx.translate(btn.cx, btn.cy);
      ctx.scale(scale, scale);

      // 绘制墨色圆形
      ctx.beginPath();
      ctx.arc(0, 0, btn.r, 0, Math.PI * 2);
      ctx.fillStyle = inkConf.color;
      ctx.fill();

      // 选中状态：高亮边框 + 微发光
      if (isSelected) {
        ctx.strokeStyle = 'rgba(255,255,255,0.6)';
        ctx.lineWidth = 2;
        ctx.shadowColor = inkConf.glowColor;
        ctx.shadowBlur = barCfg.activeGlow;
        ctx.stroke();
      }

      ctx.shadowBlur = 0;
      ctx.shadowColor = 'transparent';

      // 锁定状态：画小锁图标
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

    // 4. 墨色名称动画（切换时短暂显示墨色名称，上浮淡出）
    if (this._nameAnim > 0) {
      const inkConf = INK_CONFIG[this._currentInk];
      const nameAlpha = Math.sin(this._nameAnim * Math.PI);
      const nameY = barTop - 10 - (1 - this._nameAnim) * 12;

      ctx.save();
      ctx.globalAlpha = nameAlpha * 0.85;
      ctx.fillStyle = inkConf.color;
      ctx.font = 'bold 13px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.shadowColor = inkConf.glowColor;
      ctx.shadowBlur = 4;
      ctx.fillText(inkConf.name, this._w / 2, nameY);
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
