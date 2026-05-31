/**
 * @module ReportScene
 * @description 墨脉日报——跨局游戏数据可视化报告
 *              卡片1：总览仪表盘（局数/累计分数/墨灵总数，计数动画）
 *              卡片2：墨灵收集柱状图（水平柱状图，生长动画）
 *              卡片3：墨色解锁进度（环形进度条）
 *              卡片4：里程碑时间线（纵向时间线）
 *              卡片5：AI风格评语（模板匹配个性化评语）
 *              底部：境界卡片（当前境界+下一境界进度）
 * @exports ReportScene
 * @dependencies Scene, store, config, constants
 * @status complete
 */

import { Scene } from '../core/Scene.js';
import { store } from '../store.js';
import { config } from '../config.js';
import {
  SPIRIT_CONFIG,
  SPIRIT_ORDER,
  INK_CONFIG,
  INK_TYPES,
  INK_UNLOCK_ORDER,
} from '../constants.js';
import { preloadTransparentSpiritImagesWithCache } from '../utils/imageUtils.js';

/** 卡片间距（px） */
const CARD_GAP = 14;
/** 卡片水平内边距 */
const CARD_PAD = 16;
/** 分阶段揭示间隔（秒） */
const CARD_REVEAL_INTERVAL = 0.3;
/** 第一张卡片开始揭示时间（秒） */
const FIRST_REVEAL = 0.4;
/** 计数动画持续时间（秒） */
const COUNT_ANIM_DURATION = 1.2;
/** 柱状图生长动画持续时间（秒） */
const BAR_GROW_DURATION = 0.8;
/** 淡入动画速度 */
const FADE_SPEED = 1.5;

/** 墨灵小图尺寸 */
const SPIRIT_ICON_SIZE = 16;

export class ReportScene extends Scene {
  enter() {
    super.enter();

    /** 全局时间（秒） */
    this._time = 0;
    /** 淡入透明度 */
    this._alpha = 0;
    /** 是否正在切换场景 */
    this._transitioning = false;

    // ─── 从 store 读取所有数据 ───
    this._data = this._collectData();

    // ─── 生成AI评语 ───
    this._comment = this._generateComment();

    // ─── 境界信息 ───
    this._realm = store.getInkRealm();
    this._realmIndex = store.getInkRealmIndex();
    this._nextRealm = this._getNextRealm();
    this._realmProgress = this._calcRealmProgress();

    // ─── 墨灵图片缓存 ───
    this._spiritImages = new Map();
    preloadTransparentSpiritImagesWithCache(SPIRIT_CONFIG).then(map => {
      this._spiritImages = map;
    });

    // ─── 滚动状态 ───
    this._scrollY = 0;
    this._maxScrollY = 0;
    this._touchStartY = 0;
    this._touchStartScrollY = 0;
    this._isDragging = false;
    this._lastTouchY = 0;
    this._velocity = 0;
    this._lastMoveTime = 0;

    // ─── 返回按钮区域 ───
    this._backBtnArea = null;

    // ─── 生成暗色宣纸纹理 ───
    this._generateDarkPaper();

    // ─── 预计算内容总高度 ───
    this._contentHeight = this._calcContentHeight();
  }

  /**
   * 从 store 收集所有报告数据
   */
  _collectData() {
    const perSpiritCounts = store.getNarrative('perSpiritCounts') || {};
    const discoveredAllTime = store.getNarrative('discoveredAllTime') || [];
    const milestoneLog = store.getNarrative('milestoneLog') || [];

    return {
      gamesPlayed: store.getNarrative('gamesPlayed') || 0,
      totalScore: store.getNarrative('totalScore') || 0,
      totalSpiritCount: store.getNarrative('totalSpiritCount') || 0,
      perSpiritCounts,
      fusionCountTotal: store.getNarrative('fusionCountTotal') || 0,
      sGradeCount: store.getNarrative('sGradeCount') || 0,
      discoveredAllTime,
      unlockedInks: store.getNarrative('unlockedInks') || ['xuan'],
      milestoneLog,
      momaiBalance: store.getMomaiBalance(),
    };
  }

  /**
   * 根据用户数据生成AI风格评语（纯模板匹配，不需要AI API）
   */
  _generateComment() {
    const d = this._data;
    if (d.totalSpiritCount >= 100) {
      return '百灵墨师，你的笔触已能唤醒远方的墨灵';
    }
    if (d.sGradeCount >= 3) {
      return '三度化境，墨脉在你手中已是随心之物';
    }
    if (d.perSpiritCounts.molong >= 1) {
      return '唤龙者！千载难逢的奇遇已被你收入囊中';
    }
    if (d.fusionCountTotal >= 10) {
      return '融合大师，两灵相融的奥秘已被你掌握';
    }
    if (d.discoveredAllTime.length >= 10) {
      return `图鉴达人，你已发现${d.discoveredAllTime.length}/15种墨灵`;
    }
    if (d.gamesPlayed >= 20) {
      return `修行不辍，${d.gamesPlayed}局的坚持已铸就你的墨脉之路`;
    }
    return '墨路初启，每一笔都在书写属于你的修行长卷';
  }

  /**
   * 获取下一境界信息
   */
  _getNextRealm() {
    const realms = config.realms;
    const idx = this._realmIndex;
    if (idx >= realms.length - 1) return null;
    return realms[idx + 1];
  }

  /**
   * 计算当前境界到下一境界的进度（0~1）
   */
  _calcRealmProgress() {
    if (!this._nextRealm) return 1;
    const currentThreshold = this._realm.threshold;
    const nextThreshold = this._nextRealm.threshold;
    const totalScore = this._data.totalScore;
    return Math.min(1, (totalScore - currentThreshold) / (nextThreshold - currentThreshold));
  }

  /**
   * 计算内容总高度（用于滚动上限）
   */
  _calcContentHeight() {
    const w = this.width;
    const contentW = w - CARD_PAD * 2;
    let y = 0;

    // 标题区
    y += 80;

    // 卡片1：总览仪表盘
    y += 110 + CARD_GAP;

    // 卡片2：墨灵收集柱状图
    const spiritLines = SPIRIT_ORDER.length;
    y += 40 + spiritLines * 26 + CARD_GAP;

    // 卡片3：墨色解锁进度
    y += 100 + CARD_GAP;

    // 卡片4：里程碑时间线
    const milestones = this._data.milestoneLog;
    const milestoneCount = Math.min(milestones.length, 8);
    y += (milestoneCount > 0 ? (40 + milestoneCount * 32) : 60) + CARD_GAP;

    // 卡片5：AI评语
    y += 90 + CARD_GAP;

    // 底部境界卡片
    y += 110;

    // 底部按钮+安全边距
    y += 80;

    return y;
  }

  update(dt) {
    this._time += dt;

    // 淡入
    this._alpha = Math.min(this._alpha + dt * FADE_SPEED, 1);

    // 惯性滚动衰减
    if (!this._isDragging && Math.abs(this._velocity) > 0.5) {
      this._scrollY += this._velocity * dt;
      this._velocity *= 0.92;
      this._clampScroll();
    }

    // ─── 触摸事件处理 ───
    if (this.input.justPressed && !this._transitioning) {
      // 检查返回按钮
      if (this._backBtnArea && this._hitTest(this.input.x, this.input.y, this._backBtnArea)) {
        this._transitioning = true;
        store.set('skipToModeSelect', true);
        import('./MenuScene.js').then(({ MenuScene }) => {
          this.game.sceneManager.change(MenuScene);
        });
        return;
      }

      this._isDragging = true;
      this._touchStartY = this.input.y;
      this._touchStartScrollY = this._scrollY;
      this._lastTouchY = this.input.y;
      this._lastMoveTime = this._time;
      this._velocity = 0;
    }

    if (this.input.isDown && this._isDragging) {
      const dy = this.input.y - this._lastTouchY;
      this._scrollY += dy;
      this._velocity = dy / Math.max(0.016, this._time - this._lastMoveTime) * 0.3;
      this._lastTouchY = this.input.y;
      this._lastMoveTime = this._time;
      this._clampScroll();
    }

    if (this.input.justReleased && this._isDragging) {
      this._isDragging = false;
    }
  }

  /**
   * 限制滚动范围
   */
  _clampScroll() {
    const maxScroll = Math.max(0, this._contentHeight - this.height + 40);
    this._scrollY = Math.max(-maxScroll, Math.min(0, this._scrollY));
  }

  render(ctx) {
    const { width, height } = this.game;

    // 1. 深色背景
    ctx.fillStyle = '#1a1a1a';
    ctx.fillRect(0, 0, width, height);

    // 2. 暗色宣纸纹理
    if (this._paperCanvas) {
      ctx.save();
      ctx.globalAlpha = 0.1;
      ctx.drawImage(this._paperCanvas, 0, 0);
      ctx.restore();
    }

    ctx.save();
    ctx.globalAlpha = this._alpha;

    // 滚动内容裁剪区域
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, width, height);
    ctx.clip();

    ctx.translate(0, this._scrollY);

    let y = 0;

    // ─── 标题区 ───
    y = this._renderTitle(ctx, width, y);

    // ─── 卡片1：总览仪表盘 ───
    y = this._renderOverviewCard(ctx, width, y, 0);

    // ─── 卡片2：墨灵收集柱状图 ───
    y = this._renderBarChartCard(ctx, width, y, 1);

    // ─── 卡片3：墨色解锁进度 ───
    y = this._renderInkUnlockCard(ctx, width, y, 2);

    // ─── 卡片4：里程碑时间线 ───
    y = this._renderTimelineCard(ctx, width, y, 3);

    // ─── 卡片5：AI评语 ───
    y = this._renderCommentCard(ctx, width, y, 4);

    // ─── 底部境界卡片 ───
    y = this._renderRealmCard(ctx, width, y, 5);

    // ─── 返回按钮 ───
    this._renderBackButton(ctx, width, y);

    ctx.restore(); // 滚动裁剪

    ctx.restore(); // globalAlpha
  }

  /**
   * 获取卡片揭示动画的进度（0~1）
   * @param {number} cardIndex - 卡片索引（从0开始）
   * @returns {number} 揭示进度 0~1
   */
  _getRevealProgress(cardIndex) {
    const startTime = FIRST_REVEAL + cardIndex * CARD_REVEAL_INTERVAL;
    if (this._time < startTime) return 0;
    return Math.min(1, (this._time - startTime) / 0.4);
  }

  /**
   * 缓动函数 easeOutCubic
   */
  _easeOut(t) {
    return 1 - Math.pow(1 - t, 3);
  }

  /**
   * 渲染标题区域
   */
  _renderTitle(ctx, width, y) {
    const h = 80;
    ctx.save();

    // "墨脉修行报告" 标题
    ctx.fillStyle = 'rgba(245,240,232,0.9)';
    ctx.font = 'bold 22px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('墨脉修行报告', width / 2, y + 30);

    // 境界副标题
    const realm = this._realm;
    ctx.fillStyle = 'rgba(196,149,58,0.7)';
    ctx.font = '14px serif';
    ctx.fillText(`${realm.name} · ${realm.desc}`, width / 2, y + 56);

    // 装饰线
    ctx.strokeStyle = 'rgba(196,149,58,0.2)';
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(width * 0.25, y + 72);
    ctx.lineTo(width * 0.75, y + 72);
    ctx.stroke();

    ctx.restore();
    return y + h;
  }

  /**
   * 渲染半透明卡片背景
   */
  _drawCardBg(ctx, x, y, w, h) {
    ctx.fillStyle = 'rgba(245,240,232,0.04)';
    const r = 12;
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
    ctx.fill();

    // 金色细边框
    ctx.strokeStyle = 'rgba(196,149,58,0.12)';
    ctx.lineWidth = 0.5;
    ctx.stroke();
  }

  /**
   * 渲染卡片标题标签
   */
  _drawCardLabel(ctx, text, x, y) {
    ctx.fillStyle = 'rgba(196,149,58,0.5)';
    ctx.font = '10px serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(text, x, y);
  }

  /**
   * 卡片1：总览仪表盘 —— 局数/累计分数/墨灵总数
   */
  _renderOverviewCard(ctx, width, y, cardIndex) {
    const reveal = this._getRevealProgress(cardIndex);
    if (reveal <= 0) return y;

    const cardH = 110;
    const cardX = CARD_PAD;
    const cardW = width - CARD_PAD * 2;
    const slideY = (1 - this._easeOut(reveal)) * 30;

    ctx.save();
    ctx.globalAlpha = reveal;
    ctx.translate(0, slideY);

    this._drawCardBg(ctx, cardX, y, cardW, cardH);
    this._drawCardLabel(ctx, '总览', cardX + 14, y + 10);

    // 三个大数字横排
    const items = [
      { label: '局数', value: this._data.gamesPlayed },
      { label: '累计分数', value: this._data.totalScore },
      { label: '墨灵总数', value: this._data.totalSpiritCount },
    ];

    const colW = cardW / 3;
    for (let i = 0; i < items.length; i++) {
      const cx = cardX + colW * i + colW / 2;
      const cy = y + 55;

      // 计数动画
      const animProgress = Math.min(1, Math.max(0, (this._time - FIRST_REVEAL - cardIndex * CARD_REVEAL_INTERVAL - 0.2) / COUNT_ANIM_DURATION));
      const displayValue = Math.round(items[i].value * this._easeOut(animProgress));

      // 数值
      ctx.fillStyle = 'rgba(255,215,0,0.85)';
      ctx.font = 'bold 28px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(displayValue), cx, cy);

      // 标签
      ctx.fillStyle = 'rgba(245,240,232,0.5)';
      ctx.font = '11px serif';
      ctx.fillText(items[i].label, cx, cy + 24);
    }

    ctx.restore();
    return y + cardH + CARD_GAP;
  }

  /**
   * 卡片2：墨灵收集柱状图
   */
  _renderBarChartCard(ctx, width, y, cardIndex) {
    const reveal = this._getRevealProgress(cardIndex);
    if (reveal <= 0) return y;

    const d = this._data;
    const spiritLines = SPIRIT_ORDER.length;
    const cardH = 40 + spiritLines * 26;
    const cardX = CARD_PAD;
    const cardW = width - CARD_PAD * 2;
    const slideY = (1 - this._easeOut(reveal)) * 30;

    ctx.save();
    ctx.globalAlpha = reveal;
    ctx.translate(0, slideY);

    this._drawCardBg(ctx, cardX, y, cardW, cardH);
    this._drawCardLabel(ctx, '墨灵收集', cardX + 14, y + 10);

    // 找最大值
    const counts = SPIRIT_ORDER.map(type => d.perSpiritCounts[type] || 0);
    const maxCount = Math.max(1, ...counts);

    // 柱状图生长动画进度
    const barAnimStart = FIRST_REVEAL + cardIndex * CARD_REVEAL_INTERVAL + 0.3;
    const barProgress = Math.min(1, Math.max(0, (this._time - barAnimStart) / BAR_GROW_DURATION));

    const barStartX = cardX + 14;
    const barMaxW = cardW - 100;

    for (let i = 0; i < SPIRIT_ORDER.length; i++) {
      const type = SPIRIT_ORDER[i];
      const conf = SPIRIT_CONFIG[type];
      const count = counts[i];
      const discovered = d.discoveredAllTime.includes(type);
      const rowY = y + 36 + i * 26;

      // 墨灵小图
      const img = this._spiritImages.get(type);
      if (discovered && img && img.complete && img.naturalWidth > 0) {
        ctx.drawImage(img, barStartX, rowY - SPIRIT_ICON_SIZE / 2, SPIRIT_ICON_SIZE, SPIRIT_ICON_SIZE);
      } else {
        // 未发现：灰色占位圆
        ctx.fillStyle = 'rgba(245,240,232,0.1)';
        ctx.beginPath();
        ctx.arc(barStartX + SPIRIT_ICON_SIZE / 2, rowY, SPIRIT_ICON_SIZE / 2, 0, Math.PI * 2);
        ctx.fill();
      }

      // 名称
      ctx.fillStyle = discovered ? 'rgba(245,240,232,0.7)' : 'rgba(245,240,232,0.25)';
      ctx.font = '10px serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(discovered ? conf.name : '???', barStartX + SPIRIT_ICON_SIZE + 4, rowY);

      // 柱
      const textEndX = barStartX + SPIRIT_ICON_SIZE + 30;
      const barX = textEndX;
      const barW = barMaxW - SPIRIT_ICON_SIZE - 30;

      if (discovered) {
        // 实心彩色柱
        const inkConf = INK_CONFIG[conf.inkType];
        const barColor = inkConf ? inkConf.color : 'rgba(196,149,58,0.6)';
        const targetW = (count / maxCount) * barW * this._easeOut(barProgress);
        ctx.fillStyle = barColor;
        const barH = 8;
        const barRY = rowY - barH / 2;
        ctx.beginPath();
        const br = 3;
        ctx.moveTo(barX + br, barRY);
        ctx.lineTo(barX + targetW - br, barRY);
        ctx.arcTo(barX + targetW, barRY, barX + targetW, barRY + br, br);
        ctx.lineTo(barX + targetW, barRY + barH - br);
        ctx.arcTo(barX + targetW, barRY + barH, barX + targetW - br, barRY + barH, br);
        ctx.lineTo(barX + br, barRY + barH);
        ctx.arcTo(barX, barRY + barH, barX, barRY + barH - br, br);
        ctx.lineTo(barX, barRY + br);
        ctx.arcTo(barX, barRY, barX + br, barRY, br);
        ctx.closePath();
        ctx.fill();
      } else {
        // 灰色虚线柱
        ctx.strokeStyle = 'rgba(245,240,232,0.1)';
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(barX, rowY);
        ctx.lineTo(barX + barW * 0.3, rowY);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // 数量
      if (discovered && count > 0) {
        const numX = barX + (count / maxCount) * barW * this._easeOut(barProgress) + 6;
        ctx.fillStyle = 'rgba(255,215,0,0.7)';
        ctx.font = 'bold 10px serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(count), numX, rowY);
      }
    }

    ctx.restore();
    return y + cardH + CARD_GAP;
  }

  /**
   * 卡片3：墨色解锁进度（7个环形进度）
   */
  _renderInkUnlockCard(ctx, width, y, cardIndex) {
    const reveal = this._getRevealProgress(cardIndex);
    if (reveal <= 0) return y;

    const d = this._data;
    const cardH = 100;
    const cardX = CARD_PAD;
    const cardW = width - CARD_PAD * 2;
    const slideY = (1 - this._easeOut(reveal)) * 30;

    ctx.save();
    ctx.globalAlpha = reveal;
    ctx.translate(0, slideY);

    this._drawCardBg(ctx, cardX, y, cardW, cardH);
    this._drawCardLabel(ctx, '墨色解锁', cardX + 14, y + 10);

    const unlockedInks = d.unlockedInks || ['xuan'];
    const allInks = [INK_TYPES.XUAN, ...INK_UNLOCK_ORDER];
    const inkCount = allInks.length;
    const colW = cardW / inkCount;
    const ringR = 14;
    const ringCY = y + 50;

    // 中心比例文字
    const centerX = cardX + cardW / 2;
    const centerY = y + cardH - 16;
    ctx.fillStyle = 'rgba(255,215,0,0.6)';
    ctx.font = 'bold 13px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${unlockedInks.length}/7`, centerX, centerY);

    for (let i = 0; i < inkCount; i++) {
      const inkType = allInks[i];
      const inkConf = INK_CONFIG[inkType];
      const unlocked = unlockedInks.includes(inkType);
      const cx = cardX + colW * i + colW / 2;

      if (unlocked) {
        // 实心彩色圆
        ctx.fillStyle = inkConf.color;
        ctx.beginPath();
        ctx.arc(cx, ringCY, ringR, 0, Math.PI * 2);
        ctx.fill();

        // 名称
        ctx.fillStyle = 'rgba(245,240,232,0.7)';
        ctx.font = '9px serif';
        ctx.textAlign = 'center';
        ctx.fillText(inkConf.name, cx, ringCY + ringR + 10);
      } else {
        // 虚线圆
        ctx.strokeStyle = 'rgba(245,240,232,0.12)';
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.arc(cx, ringCY, ringR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // "???"
        ctx.fillStyle = 'rgba(245,240,232,0.2)';
        ctx.font = '10px serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('?', cx, ringCY);
      }
    }

    ctx.restore();
    return y + cardH + CARD_GAP;
  }

  /**
   * 卡片4：里程碑时间线
   */
  _renderTimelineCard(ctx, width, y, cardIndex) {
    const reveal = this._getRevealProgress(cardIndex);
    if (reveal <= 0) return y;

    const milestones = this._data.milestoneLog;
    // 按gameIndex排序，取最近8条
    const sorted = [...milestones].sort((a, b) => (a.gameIndex || 0) - (b.gameIndex || 0));
    const shown = sorted.slice(-8);

    const cardH = shown.length > 0 ? (40 + shown.length * 32) : 60;
    const cardX = CARD_PAD;
    const cardW = width - CARD_PAD * 2;
    const slideY = (1 - this._easeOut(reveal)) * 30;

    ctx.save();
    ctx.globalAlpha = reveal;
    ctx.translate(0, slideY);

    this._drawCardBg(ctx, cardX, y, cardW, cardH);
    this._drawCardLabel(ctx, '里程碑', cardX + 14, y + 10);

    if (shown.length === 0) {
      ctx.fillStyle = 'rgba(245,240,232,0.3)';
      ctx.font = '12px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('尚无里程碑，继续修行吧', width / 2, y + cardH / 2 + 8);
      ctx.restore();
      return y + cardH + CARD_GAP;
    }

    const lineX = cardX + 28;
    const textX = cardX + 46;
    const startY = y + 34;

    // 竖线
    ctx.strokeStyle = 'rgba(196,149,58,0.2)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(lineX, startY);
    ctx.lineTo(lineX, startY + (shown.length - 1) * 32);
    ctx.stroke();

    for (let i = 0; i < shown.length; i++) {
      const m = shown[i];
      const rowY = startY + i * 32;

      // 金色圆点
      ctx.fillStyle = 'rgba(255,215,0,0.8)';
      ctx.beginPath();
      ctx.arc(lineX, rowY, 3.5, 0, Math.PI * 2);
      ctx.fill();

      // "第N局"标签
      const gameIdx = m.gameIndex || 0;
      ctx.fillStyle = 'rgba(196,149,58,0.4)';
      ctx.font = '9px serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(`第${gameIdx}局`, textX, rowY - 6);

      // 里程碑文字
      ctx.fillStyle = 'rgba(245,240,232,0.7)';
      ctx.font = '11px serif';
      ctx.fillText(m.text || '', textX, rowY + 8);
    }

    ctx.restore();
    return y + cardH + CARD_GAP;
  }

  /**
   * 卡片5：AI风格评语
   */
  _renderCommentCard(ctx, width, y, cardIndex) {
    const reveal = this._getRevealProgress(cardIndex);
    if (reveal <= 0) return y;

    const cardH = 90;
    const cardX = CARD_PAD;
    const cardW = width - CARD_PAD * 2;
    const slideY = (1 - this._easeOut(reveal)) * 30;

    ctx.save();
    ctx.globalAlpha = reveal;
    ctx.translate(0, slideY);

    this._drawCardBg(ctx, cardX, y, cardW, cardH);
    this._drawCardLabel(ctx, '修行评语', cardX + 14, y + 10);

    // 评语文字（金色毛笔字风格）
    const textX = cardX + 20;
    const textW = cardW - 40;
    const textY = y + 38;

    // 毛笔字效果：shadowBlur + serif
    ctx.save();
    ctx.shadowColor = 'rgba(255,215,0,0.3)';
    ctx.shadowBlur = 8;
    ctx.fillStyle = 'rgba(196,149,58,0.85)';
    ctx.font = 'bold 16px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // 手动换行
    const lines = this._wrapText(ctx, this._comment, textW);
    for (let i = 0; i < lines.length; i++) {
      ctx.fillText(lines[i], cardX + cardW / 2, textY + i * 22);
    }
    ctx.restore();

    ctx.restore();
    return y + cardH + CARD_GAP;
  }

  /**
   * 底部境界卡片
   */
  _renderRealmCard(ctx, width, y, cardIndex) {
    const reveal = this._getRevealProgress(cardIndex);
    if (reveal <= 0) return y;

    const cardH = 110;
    const cardX = CARD_PAD;
    const cardW = width - CARD_PAD * 2;
    const slideY = (1 - this._easeOut(reveal)) * 30;

    ctx.save();
    ctx.globalAlpha = reveal;
    ctx.translate(0, slideY);

    this._drawCardBg(ctx, cardX, y, cardW, cardH);
    this._drawCardLabel(ctx, '当前境界', cardX + 14, y + 10);

    const realm = this._realm;
    const centerX = cardX + cardW / 2;

    // 境界名
    ctx.fillStyle = 'rgba(255,215,0,0.85)';
    ctx.font = 'bold 20px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(realm.name, centerX, y + 38);

    // 描述
    ctx.fillStyle = 'rgba(245,240,232,0.5)';
    ctx.font = '11px serif';
    ctx.fillText(realm.desc, centerX, y + 58);

    // 下一境界进度条
    if (this._nextRealm) {
      const barX = cardX + 24;
      const barW = cardW - 48;
      const barY = y + 76;
      const barH = 6;

      // 背景
      ctx.fillStyle = 'rgba(245,240,232,0.08)';
      ctx.beginPath();
      const br = 3;
      ctx.moveTo(barX + br, barY);
      ctx.lineTo(barX + barW - br, barY);
      ctx.arcTo(barX + barW, barY, barX + barW, barY + br, br);
      ctx.lineTo(barX + barW, barY + barH - br);
      ctx.arcTo(barX + barW, barY + barH, barX + barW - br, barY + barH, br);
      ctx.lineTo(barX + br, barY + barH);
      ctx.arcTo(barX, barY + barH, barX, barY + barH - br, br);
      ctx.lineTo(barX, barY + br);
      ctx.arcTo(barX, barY, barX + br, barY, br);
      ctx.closePath();
      ctx.fill();

      // 前景（金色）
      const progress = this._realmProgress;
      const fgW = barW * progress;
      ctx.fillStyle = 'rgba(196,149,58,0.6)';
      ctx.beginPath();
      ctx.moveTo(barX + br, barY);
      ctx.lineTo(barX + fgW - br, barY);
      ctx.arcTo(barX + fgW, barY, barX + fgW, barY + br, br);
      ctx.lineTo(barX + fgW, barY + barH - br);
      ctx.arcTo(barX + fgW, barY + barH, barX + fgW - br, barY + barH, br);
      ctx.lineTo(barX + br, barY + barH);
      ctx.arcTo(barX, barY + barH, barX, barY + barH - br, br);
      ctx.lineTo(barX, barY + br);
      ctx.arcTo(barX, barY, barX + br, barY, br);
      ctx.closePath();
      ctx.fill();

      // 进度文字
      const needed = this._nextRealm.threshold - this._data.totalScore;
      ctx.fillStyle = 'rgba(196,149,58,0.5)';
      ctx.font = '10px serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        `距「${this._nextRealm.name}」还需 ${needed > 0 ? needed : 0} 分`,
        centerX,
        barY + barH + 16
      );
    } else {
      // 最高境界
      ctx.fillStyle = 'rgba(255,215,0,0.6)';
      ctx.font = '12px serif';
      ctx.textAlign = 'center';
      ctx.fillText('已达最高境界', centerX, y + 80);
    }

    ctx.restore();
    return y + cardH + CARD_GAP;
  }

  /**
   * 渲染返回按钮
   */
  _renderBackButton(ctx, width, y) {
    const btnW = width * 0.5;
    const btnH = 44;
    const btnX = (width - btnW) / 2;
    const btnY = y + 10;
    const btnR = 22;

    this._backBtnArea = { x: btnX, y: btnY, w: btnW, h: btnH };

    const btnGlow = 0.6 + Math.sin(this._time * 2) * 0.15;

    ctx.save();
    ctx.globalAlpha = this._alpha * btnGlow;

    // 背景
    ctx.fillStyle = 'rgba(245,240,232,0.12)';
    ctx.beginPath();
    ctx.moveTo(btnX + btnR, btnY);
    ctx.lineTo(btnX + btnW - btnR, btnY);
    ctx.arcTo(btnX + btnW, btnY, btnX + btnW, btnY + btnR, btnR);
    ctx.arcTo(btnX + btnW, btnY + btnH, btnX + btnW - btnR, btnY + btnH, btnR);
    ctx.lineTo(btnX + btnR, btnY + btnH);
    ctx.arcTo(btnX, btnY + btnH, btnX, btnY + btnH - btnR, btnR);
    ctx.arcTo(btnX, btnY, btnX + btnR, btnY, btnR);
    ctx.closePath();
    ctx.fill();

    // 边框
    ctx.strokeStyle = 'rgba(245,240,232,0.3)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // 文字
    ctx.fillStyle = 'rgba(245,240,232,0.85)';
    ctx.font = '14px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('返回墨路', btnX + btnW / 2, btnY + btnH / 2);

    ctx.restore();
  }

  /**
   * 手动换行辅助
   */
  _wrapText(ctx, text, maxWidth) {
    const chars = text.split('');
    const lines = [];
    let currentLine = '';
    for (const char of chars) {
      const testLine = currentLine + char;
      if (ctx.measureText(testLine).width > maxWidth && currentLine.length > 0) {
        lines.push(currentLine);
        currentLine = char;
      } else {
        currentLine = testLine;
      }
    }
    if (currentLine) lines.push(currentLine);
    return lines;
  }

  /**
   * 生成暗色宣纸纹理
   */
  _generateDarkPaper() {
    const w = Math.ceil(this.width);
    const h = Math.ceil(this.height);

    this._paperCanvas = document.createElement('canvas');
    this._paperCanvas.width = w;
    this._paperCanvas.height = h;

    const pctx = this._paperCanvas.getContext('2d');
    pctx.fillStyle = '#1e1e1c';
    pctx.fillRect(0, 0, w, h);

    const imageData = pctx.getImageData(0, 0, w, h);
    const data = imageData.data;
    const strength = 6;
    for (let i = 0; i < data.length; i += 4) {
      const noise = (Math.random() - 0.5) * strength;
      data[i] = Math.min(255, Math.max(0, data[i] + noise));
      data[i + 1] = Math.min(255, Math.max(0, data[i + 1] + noise));
      data[i + 2] = Math.min(255, Math.max(0, data[i + 2] + noise));
    }
    pctx.putImageData(imageData, 0, 0);

    pctx.globalAlpha = 0.012;
    pctx.strokeStyle = '#666';
    for (let i = 0; i < 25; i++) {
      const x = Math.random() * w;
      const y = Math.random() * h;
      const len = 20 + Math.random() * 60;
      const angle = Math.random() * Math.PI;
      pctx.beginPath();
      pctx.moveTo(x, y);
      pctx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
      pctx.lineWidth = 0.3 + Math.random() * 0.4;
      pctx.stroke();
    }
    pctx.globalAlpha = 1;
  }

  /**
   * 碰撞检测
   */
  _hitTest(x, y, area) {
    // 需要把 y 减去滚动偏移
    const adjustedY = y - this._scrollY;
    return x >= area.x && x <= area.x + area.w &&
           adjustedY >= area.y && adjustedY <= area.y + area.h;
  }

  onResize(width, height) {
    this._generateDarkPaper();
    this._contentHeight = this._calcContentHeight();
  }

  exit() {
    super.exit();
    this._paperCanvas = null;
    this._spiritImages.clear();
  }
}
