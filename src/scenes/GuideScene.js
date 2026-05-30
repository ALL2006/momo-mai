/**
 * @module GuideScene
 * @description 墨灵图鉴面板——半透明暗色覆盖层，显示15种墨灵的收集状态
 *              已发现的墨灵：显示图片(或彩色形状fallback) + 名称 + 稀有度★☆ + 数量×N
 *              未发现的墨灵：灰色剪影 + "???" + 暗色星星 + 无数量
 *              场景流转：PlayScene → push GuideScene（PlayScene暂停）→ pop → PlayScene恢复
 *              数据来源：store.stats（PlayScene在push前写入，含墨灵类型分布）
 * @exports GuideScene
 * @dependencies Scene, store, config, constants
 * @status complete
 */

import { Scene } from '../core/Scene.js';
import { store } from '../store.js';
import { config } from '../config.js';
import { INK_CONFIG, INK_TYPES, SPIRIT_TYPES, SPIRIT_CONFIG, SPIRIT_ORDER } from '../constants.js';
import { loadBgImage, drawBgImage } from '../utils/bgImage.js';

/** 淡入动画速度（透明度/秒） */
const FADE_SPEED = 3.0;

/** 面板文案 */
const TEXTS = {
  title: '墨灵图鉴',
  totalLabel: '已收集墨灵',
  unit: '只',
  backBtn: '返回',
  empty: '还没有墨灵',
  emptyHint: '画出闭合回路试试~',
  undiscovered: '???',
};

export class GuideScene extends Scene {
  enter() {
    super.enter();

    /** 淡入透明度（0→1） */
    this._alpha = 0;
    /** 全局时间（秒，用于呼吸动画） */
    this._time = 0;

    /** 统计数据（从 store 读取——PlayScene在push前写入） */
    this._stats = store.get('stats') || {
      spiritCount: 0,
      strokeCount: 0,
      loopCount: 0,
      inkDistribution: {},
      spiritTypeDistribution: {},
      discoveredTypes: [],
    };

    /** 返回按钮碰撞区域（render时计算） */
    this._btnArea = null;

    /**
     * 墨灵图片缓存（用于图鉴面板缩略图显示）
     * @type {Map<string, HTMLImageElement>}
     */
    this._images = new Map();
    this._preloadImages();

    // ─── 美化背景图片 ───
    this._bgGuidePanel = loadBgImage('./assets/images/bg-guide-panel.jpg');
    this._bgDarkOverlay = loadBgImage('./assets/images/bg-dark-overlay.jpg');
  }

  /**
   * 预加载墨灵图片用于面板缩略图
   */
  _preloadImages() {
    for (const [type, conf] of Object.entries(SPIRIT_CONFIG)) {
      const img = new Image();
      img.src = conf.imagePath;
      this._images.set(type, img);
    }
  }

  /**
   * 每帧更新——淡入动画 + 返回按钮/面板外点击检测
   * @param {number} dt
   */
  update(dt) {
    this._time += dt;

    // 淡入动画
    this._alpha = Math.min(this._alpha + dt * FADE_SPEED, 1);

    // 交互检测（淡入完成后才允许）
    if (this.input.justPressed && this._alpha >= 0.8) {
      // 点击返回按钮
      if (this._btnArea && this._hitTest(this.input.x, this.input.y, this._btnArea)) {
        this.game.sceneManager.pop();
        return;
      }
      // 点击面板外区域也关闭
      const p = this._getPanelLayout();
      if (p) {
        const { x, y } = this.input;
        if (x < p.px || x > p.px + p.pw || y < p.py || y > p.py + p.ph) {
          this.game.sceneManager.pop();
        }
      }
    }
  }

  /**
   * 渲染——半透明覆盖 → 面板卡片 → 标题 → 统计 → 7种墨灵列表 → 返回按钮
   * @param {CanvasRenderingContext2D} ctx
   */
  render(ctx) {
    const { width, height } = this.game;
    const cfg = config.guideScene;

    // 1. 半透明暗色覆盖层（PlayScene暂停在下层）
    ctx.fillStyle = `rgba(0,0,0,${0.6 * this._alpha})`;
    ctx.fillRect(0, 0, width, height);

    // 1.5 美化：水墨晕染遮罩叠加
    drawBgImage(ctx, this._bgDarkOverlay, 0, 0, width, height, this._alpha * 0.3);

    // 2. 面板卡片（高度从0.72→0.82，容纳15行墨灵）
    const panelW = width * 0.85;
    const panelH = height * 0.82;
    const panelX = (width - panelW) / 2;
    const panelY = (height - panelH) / 2;

    ctx.save();
    ctx.globalAlpha = this._alpha;

    // 面板背景（暗色宣纸质感）
    ctx.fillStyle = cfg.panelBg;
    this._roundRect(ctx, panelX, panelY, panelW, panelH, cfg.panelRadius);
    ctx.fill();

    // 美化：暗色丝绸锦缎面板背景
    ctx.save();
    this._roundRect(ctx, panelX, panelY, panelW, panelH, cfg.panelRadius);
    ctx.clip();
    drawBgImage(ctx, this._bgGuidePanel, panelX, panelY, panelW, panelH, 0.5);
    ctx.restore();

    // 面板边框
    ctx.strokeStyle = cfg.panelBorder;
    ctx.lineWidth = 1;
    this._roundRect(ctx, panelX, panelY, panelW, panelH, cfg.panelRadius);
    ctx.stroke();

    // 3. 标题「墨灵图鉴」
    ctx.fillStyle = cfg.titleColor;
    ctx.font = 'bold 22px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(TEXTS.title, width / 2, panelY + 32);

    // 标题下金色装饰线
    const lineY = panelY + 48;
    const lineW = panelW * 0.22;
    ctx.strokeStyle = 'rgba(255,215,0,0.3)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(width / 2 - lineW, lineY);
    ctx.lineTo(width / 2 + lineW, lineY);
    ctx.stroke();

    // 读取统计
    const stats = this._stats;
    const spiritCount = stats.spiritCount || 0;
    const typeDist = stats.spiritTypeDistribution || {};
    const discoveredTypes = stats.discoveredTypes || [];

    if (spiritCount === 0) {
      // ── 空状态 ──
      ctx.fillStyle = cfg.hintColor;
      ctx.font = '16px serif';
      ctx.textAlign = 'center';
      ctx.fillText(TEXTS.empty, width / 2, panelY + panelH * 0.35);
      ctx.font = '13px serif';
      ctx.fillStyle = 'rgba(245,240,232,0.25)';
      ctx.fillText(TEXTS.emptyHint, width / 2, panelY + panelH * 0.35 + 26);
    } else {
      // ── 4. 总数统计 ──
      const countY = panelY + 70;
      ctx.fillStyle = cfg.statsColor;
      ctx.font = '14px serif';
      ctx.textAlign = 'center';
      ctx.fillText(TEXTS.totalLabel, width / 2, countY);

      // 金色大数字
      ctx.fillStyle = cfg.statValueColor;
      ctx.font = 'bold 32px serif';
      ctx.fillText(`${spiritCount}`, width / 2 - 6, countY + 32);

      // 单位
      ctx.fillStyle = cfg.statsColor;
      ctx.font = '13px serif';
      ctx.textAlign = 'left';
      ctx.fillText(TEXTS.unit, width / 2 + 16, countY + 32);

      // ── 5. 15种墨灵列表 ──
      const listStartY = countY + 60;
      const listSpacing = 32;
      const iconSize = 20; // 缩略图半径（40x40px显示）

      for (let i = 0; i < SPIRIT_ORDER.length; i++) {
        const spiritType = SPIRIT_ORDER[i];
        const spiritConf = SPIRIT_CONFIG[spiritType];
        const count = typeDist[spiritType] || 0;
        const discovered = discoveredTypes.includes(spiritType);
        const dy = listStartY + i * listSpacing;

        // 微浮动效果（每项不同相位）
        const floatOffset = Math.sin(this._time * 1.5 + i * 1.3) * 1.5;

        // 图标位置
        const iconCX = panelX + panelW * 0.14;
        const iconCY = dy + floatOffset;

        if (discovered) {
          // ── 已发现的墨灵 ──

          // 尝试绘制图片缩略图
          const img = this._images.get(spiritType);
          if (img && img.complete && img.naturalWidth > 0) {
            ctx.drawImage(img, iconCX - iconSize, iconCY - iconSize, iconSize * 2, iconSize * 2);
          } else {
            // 无图片fallback：绘制彩色圆点
            const inkConf = INK_CONFIG[spiritConf.inkType];
            ctx.fillStyle = inkConf.color;
            ctx.beginPath();
            ctx.arc(iconCX, iconCY, iconSize * 0.6, 0, Math.PI * 2);
            ctx.fill();
            // 发光描边
            ctx.strokeStyle = inkConf.glowColor;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(iconCX, iconCY, iconSize * 0.8, 0, Math.PI * 2);
            ctx.stroke();
          }

          // 名称（亮色）
          ctx.fillStyle = cfg.statsColor;
          ctx.font = '15px serif';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(spiritConf.name, panelX + panelW * 0.26, iconCY);

          // 稀有度星星（金色）
          const starX = panelX + panelW * 0.56;
          ctx.fillStyle = 'rgba(255,215,0,0.7)';
          ctx.font = '11px serif';
          let starStr = '';
          for (let s = 0; s < spiritConf.rarity; s++) starStr += '★';
          for (let s = spiritConf.rarity; s < 4; s++) starStr += '☆';
          ctx.fillText(starStr, starX, iconCY);

          // 数量（金色）
          ctx.fillStyle = cfg.statValueColor;
          ctx.font = 'bold 15px serif';
          ctx.textAlign = 'right';
          ctx.fillText(`×${count}`, panelX + panelW * 0.88, iconCY);

        } else {
          // ── 未发现的墨灵 ──

          // 灰色剪影（圆形）
          ctx.fillStyle = 'rgba(245,240,232,0.08)';
          ctx.beginPath();
          ctx.arc(iconCX, iconCY, iconSize * 0.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(245,240,232,0.12)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(iconCX, iconCY, iconSize * 0.8, 0, Math.PI * 2);
          ctx.stroke();

          // "???"
          ctx.fillStyle = 'rgba(245,240,232,0.15)';
          ctx.font = '15px serif';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(TEXTS.undiscovered, panelX + panelW * 0.26, iconCY);

          // 暗色星星
          const starX = panelX + panelW * 0.56;
          ctx.fillStyle = 'rgba(245,240,232,0.08)';
          ctx.font = '11px serif';
          let starStr = '';
          for (let s = 0; s < spiritConf.rarity; s++) starStr += '★';
          for (let s = spiritConf.rarity; s < 4; s++) starStr += '☆';
          ctx.fillText(starStr, starX, iconCY);
        }
      }
    }

    // ── 6. 「返回」按钮 ──
    const btnW = panelW * 0.45;
    const btnH = 38;
    const btnX = (width - btnW) / 2;
    const btnY = panelY + panelH - 54;

    // 保存按钮碰撞区域
    this._btnArea = { x: btnX, y: btnY, w: btnW, h: btnH };

    // 按钮呼吸效果
    const btnAlpha = 0.7 + Math.sin(this._time * 2) * 0.15;

    ctx.fillStyle = cfg.buttonBg;
    this._roundRect(ctx, btnX, btnY, btnW, btnH, cfg.buttonRadius);
    ctx.fill();

    ctx.strokeStyle = cfg.buttonBorder;
    ctx.lineWidth = 1;
    this._roundRect(ctx, btnX, btnY, btnW, btnH, cfg.buttonRadius);
    ctx.stroke();

    ctx.globalAlpha = this._alpha * btnAlpha;
    ctx.fillStyle = cfg.buttonTextColor;
    ctx.font = '15px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(TEXTS.backBtn, width / 2, btnY + btnH / 2);

    // 恢复默认
    ctx.textAlign = 'start';
    ctx.textBaseline = 'alphabetic';
    ctx.restore();
  }

  /**
   * 获取面板布局信息（供update点击检测用）
   * @returns {{px:number, py:number, pw:number, ph:number}}
   */
  _getPanelLayout() {
    const w = this.game.width;
    const h = this.game.height;
    const pw = w * 0.85;
    const ph = h * 0.82;
    return {
      px: (w - pw) / 2,
      py: (h - ph) / 2,
      pw,
      ph,
    };
  }

  /**
   * 矩形区域点击检测
   * @param {number} x
   * @param {number} y
   * @param {{x:number, y:number, w:number, h:number}} area
   * @returns {boolean}
   */
  _hitTest(x, y, area) {
    return x >= area.x && x <= area.x + area.w &&
           y >= area.y && y <= area.y + area.h;
  }

  /**
   * 绘制圆角矩形路径（不填充不描边，仅构建路径）
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} x
   * @param {number} y
   * @param {number} w
   * @param {number} h
   * @param {number} r - 圆角半径
   */
  _roundRect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.arcTo(x + w, y, x + w, y + r, r);
    ctx.lineTo(x + w, y + h - r);
    ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
    ctx.lineTo(x + r, y + h);
    ctx.arcTo(x, y + h, x, y + h - r, r);
    ctx.lineTo(x, y + r);
    ctx.arcTo(x, y, x + r, y, r);
    ctx.closePath();
  }

  exit() {
    super.exit();
  }
}
