/**
 * @module InkBar
 * @description 底部墨色选择栏——7个圆形墨色按钮（玄/赭/朱/碧/青/紫/金）
 *              6种墨色需要渐进解锁（累计墨灵数），未解锁显示为锁定剪影
 *              创新交互：支持左右滑动切换墨色（移动端友好），切换时显示墨色名称
 *              触摸/点击切换墨色，触发 INK_CHANGED 事件
 *              点击墨栏区域不穿透到画布绘制
 * @exports InkBar
 * @dependencies config, constants, eventBus, store
 * @status complete
 */

import { config } from '../config.js';
import { INK_TYPES, INK_CONFIG, INK_UNLOCK_ORDER, EVENTS } from '../constants.js';
import { eventBus } from '../eventBus.js';
import { store } from '../store.js';
import { loadBgImage, drawBgImage } from '../utils/bgImage.js';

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

    /** 墨色按钮排列顺序（7种） */
    this._inkOrder = [
      INK_TYPES.XUAN, INK_TYPES.ZHE, INK_TYPES.ZHU,
      INK_TYPES.BI, INK_TYPES.QING, INK_TYPES.ZI, INK_TYPES.JIN,
    ];

    /**
     * 已解锁的墨色集合（从 store 恢复）
     * @type {Set<string>}
     */
    this._unlocked = new Set(this._loadUnlockedFromStore());

    /** @type {Array<{type:string, cx:number, cy:number, r:number}>} 按钮碰撞区域 */
    this._buttons = [];

    /** 是否可见（渐进揭示控制） */
    this._visible = true;
    /** 揭示动画偏移（正值=隐藏在屏幕下方，0=完全显示） */
    this._revealOffset = 0;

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

    // ─── 美化背景图片 ───
    this._bgInkbar = loadBgImage('./assets/images/bg-inkbar.jpg');
  }

  /**
   * 从 store 恢复已解锁墨色
   * @returns {string[]}
   */
  _loadUnlockedFromStore() {
    const saved = store._state?.narrative?.unlockedInks;
    if (saved && Array.isArray(saved)) return saved;
    return ['xuan'];
  }

  /**
   * 设置可见性（渐进揭示控制）
   * @param {boolean} visible
   */
  setVisible(visible) {
    this._visible = visible;
  }

  /**
   * 设置揭示动画偏移（RevealManager控制）
   * 正值=隐藏在屏幕下方，0=完全显示
   * @param {number} offset
   */
  setRevealOffset(offset) {
    this._revealOffset = offset;
  }

  /**
   * 计算每个按钮的圆心坐标和半径
   * 7个按钮在墨栏底部区域均匀居中排列
   * 按钮间距比4按钮时缩小以适应更多按钮
   */
  _layoutButtons() {
    const barCfg = config.inkBar;
    const barH = barCfg.height;
    const btnR = barCfg.buttonSize;
    const spacing = barCfg.spacing;
    const barTop = this._h - barH;

    // 7个按钮均匀居中排列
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
   * 判断墨色是否已解锁
   * @param {string} inkType
   * @returns {boolean}
   */
  isUnlocked(inkType) {
    return this._unlocked.has(inkType);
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
   * 滑动切换墨色（只在已解锁的墨色中循环）
   * @param {number} dir - 方向：1=下一个（左滑），-1=上一个（右滑）
   */
  _swipeCycle(dir) {
    // 只在已解锁的墨色中循环
    const available = this._inkOrder.filter(type => this._unlocked.has(type));
    if (available.length === 0) return;

    const currentIdx = available.indexOf(this._currentInk);
    // 如果当前墨色不在可用列表中（被锁定了），默认选玄墨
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
        // 未解锁的墨色——点击无反应
        if (!this._unlocked.has(btn.type)) return;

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
   * 渲染墨色栏——半透明背景条 + 7个墨色圆形按钮 + 选中动画 + 墨色名称
   * @param {CanvasRenderingContext2D} ctx
   */
  render(ctx) {
    // 渐进揭示：不可见时不渲染
    if (!this._visible) return;

    const barCfg = config.inkBar;
    const barH = barCfg.height;
    const barTop = this._h - barH + this._revealOffset;

    ctx.save();

    // 1. 半透明背景条
    ctx.fillStyle = barCfg.bgColor;
    ctx.fillRect(0, barTop, this._w, barH);

    // 美化：砚台纹理背景
    drawBgImage(ctx, this._bgInkbar, 0, barTop, this._w, barH, 0.4);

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
      const isLocked = !this._unlocked.has(btn.type);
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
   * 解锁指定墨色
   * @param {string} inkType - 要解锁的墨色类型
   */
  unlockInk(inkType) {
    this._unlocked.add(inkType);
  }

  /**
   * 兼容旧接口：解锁金墨
   */
  unlockJin() {
    this.unlockInk(INK_TYPES.JIN);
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
