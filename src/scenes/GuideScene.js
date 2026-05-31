/**
 * @module GuideScene
 * @description 墨灵图鉴面板——半透明暗色覆盖层，显示15种墨灵的收集状态
 *              已发现的墨灵：显示图片 + 名称 + 稀有度★☆ + 数量×N
 *              点击已发现墨灵可放大查看，放大时墨灵有跃动动画
 *              未发现的墨灵：墨晕剪影 + 诗意描述 + 暗色星星
 *              场景流转：PlayScene → push GuideScene（PlayScene暂停）→ pop → PlayScene恢复
 *              数据来源：store.stats（PlayScene在push前写入，含墨灵类型分布）
 * @exports GuideScene
 * @dependencies Scene, store, config, constants
 * @status complete
 */

import { Scene } from '../core/Scene.js';
import { store } from '../store.js';
import { config } from '../config.js';
import { INK_CONFIG, INK_TYPES, SPIRIT_TYPES, SPIRIT_CONFIG, SPIRIT_ORDER, ACHIEVEMENTS } from '../constants.js';
import { loadBgImage, drawBgImage } from '../utils/bgImage.js';
import { preloadTransparentSpiritImagesWithCache, getSpiritImage } from '../utils/imageUtils.js';

/** 淡入动画速度（透明度/秒） */
const FADE_SPEED = 3.0;

/** 面板文案 */
const TEXTS = {
  title: '墨灵图鉴',
  totalLabel: '本局墨灵',
  unit: '只',
  backBtn: '返回',
  empty: '还没有墨灵',
  emptyHint: '画出闭合回路试试~',
};

/** 未解锁墨灵的诗意描述（每种不同） */
const UNDISCOVERED_HINTS = [
  '墨色初凝，灵气未聚',
  '笔画尚未成形',
  '经脉尚空，灵无所依',
  '回路将成，灵自天降',
  '小径通幽，灵栖其中',
  '藏于赭墨深处',
  '静候朱砂点染',
  '碧潭深处，灵隐不见',
  '青墨化形，尚未显现',
  '紫气东来，灵踪渺渺',
  '回路幽深，灵藏其内',
  '金墨传说，千载难逢',
  '万灵归一，至尊之姿',
  '大回路中，灵蛰伏着',
  '嵌套回路，传说将现',
];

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

    /** 每个墨灵行的碰撞区域（用于点击放大） */
    this._spiritAreas = [];

    /** 当前放大的墨灵（null=未放大） */
    this._enlargedSpirit = null;
    /** 放大动画时间 */
    this._enlargedTime = 0;
    /** 放大淡入进度（0→1） */
    this._enlargedAlpha = 0;

    /**
     * 墨灵图片缓存（用于图鉴面板缩略图显示）
     * @type {Map<string, HTMLImageElement>}
     */
    this._images = new Map();
    this._preloadImages();

    // ─── 成就系统 ───
    /** 当前Tab：'guide' | 'achievement' */
    this._currentTab = 'guide';
    /** 成就图标图片缓存 */
    this._achImages = {};
    /** 成就面板滚动偏移 */
    this._achScrollY = 0;
    /** 成就面板内容高度（render时计算） */
    this._achContentHeight = 0;
    /** 触摸滚动状态 */
    this._touchStartY = null;
    this._scrollStartY = 0;
    this._isTouching = false;
    /** 成就行碰撞区域（用于点击放大查看） */
    this._achAreas = [];
    /** 当前放大的成就（null=未放大） */
    this._enlargedAch = null;
    /** 放大成就动画时间 */
    this._enlargedAchTime = 0;
    /** 放大成就淡入进度 */
    this._enlargedAchAlpha = 0;
    this._preloadAchievementImages();

    // ─── 美化背景图片 ───
    this._bgGuidePanel = loadBgImage('./assets/images/bg-guide-panel.jpg');
    this._bgDarkOverlay = loadBgImage('./assets/images/bg-dark-overlay.jpg');
  }

  /**
   * 预加载墨灵图片用于面板缩略图显示（透明化处理后缓存）
   */
  async _preloadImages() {
    try {
      const transparentMap = await preloadTransparentSpiritImagesWithCache(SPIRIT_CONFIG);
      for (const [type, img] of transparentMap) {
        this._images.set(type, img);
      }
    } catch (e) {
      // fallback: 加载原图
      for (const [type, conf] of Object.entries(SPIRIT_CONFIG)) {
        const img = new Image();
        img.src = conf.imagePath;
        this._images.set(type, img);
      }
    }
  }

  /**
   * 预加载成就图标图片
   */
  _preloadAchievementImages() {
    for (const ach of ACHIEVEMENTS) {
      const img = new Image();
      img.src = `./assets/images/${ach.icon}.png`;
      this._achImages[ach.id] = img;
    }
  }

  /**
   * 每帧更新——淡入动画 + 点击检测 + 放大动画 + 滚动
   * @param {number} dt
   */
  update(dt) {
    this._time += dt;

    // 淡入动画
    this._alpha = Math.min(this._alpha + dt * FADE_SPEED, 1);

    // 放大状态动画
    if (this._enlargedSpirit) {
      this._enlargedTime += dt;
      this._enlargedAlpha = Math.min(this._enlargedAlpha + dt * 4, 1);

      // 点击任意处关闭放大
      if (this.input.justPressed && this._enlargedAlpha > 0.3) {
        this._enlargedSpirit = null;
        return;
      }
      return; // 放大时消费所有输入，不穿透
    }

    // 成就放大状态动画
    if (this._enlargedAch) {
      this._enlargedAchTime += dt;
      this._enlargedAchAlpha = Math.min(this._enlargedAchAlpha + dt * 4, 1);

      // 点击任意处关闭放大
      if (this.input.justPressed && this._enlargedAchAlpha > 0.3) {
        this._enlargedAch = null;
        return;
      }
      return;
    }

    // 触摸滚动处理（成就Tab）
    if (this._currentTab === 'achievement' && this._achContentHeight > 0) {
      if (this.input.justPressed) {
        this._touchStartY = this.input.y;
        this._scrollStartY = this._achScrollY;
        this._isTouching = true;
      }
      if (this._isTouching && this._touchStartY !== null) {
        const dy = this.input.y - this._touchStartY;
        this._achScrollY = this._scrollStartY + dy;
        // 限制滚动范围
        const p = this._getPanelLayout();
        if (p) {
          const viewH = p.ph - 130; // 减去header+tab+button区域，多留底部空间
          const maxScroll = Math.max(0, this._achContentHeight - viewH);
          this._achScrollY = Math.max(-maxScroll, Math.min(0, this._achScrollY));
        }
      }
      if (this.input.justReleased) {
        this._isTouching = false;
        this._touchStartY = null;
      }
    }

    // 交互检测（淡入完成后才允许）
    if (this.input.justPressed && this._alpha >= 0.8) {
      // Tab切换检测
      if (this._tabAreas) {
        for (const tab of this._tabAreas) {
          if (this._hitTest(this.input.x, this.input.y, tab)) {
            if (this._currentTab !== tab.tab) {
              this._currentTab = tab.tab;
              this._achScrollY = 0; // 切换Tab时重置滚动
            }
            return;
          }
        }
      }

      // 点击返回按钮
      if (this._btnArea && this._hitTest(this.input.x, this.input.y, this._btnArea)) {
        this.game.sceneManager.pop();
        return;
      }

      // 成就Tab不处理墨灵点击
      if (this._currentTab === 'achievement') {
        // 检测成就行点击放大
        for (const area of this._achAreas) {
          if (this._hitTest(this.input.x, this.input.y, area)) {
            this._enlargedAch = area.ach;
            this._enlargedAchTime = 0;
            this._enlargedAchAlpha = 0;
            return;
          }
        }
        // 点击面板外区域关闭
        const p = this._getPanelLayout();
        if (p) {
          const { x, y } = this.input;
          if (x < p.px || x > p.px + p.pw || y < p.py || y > p.py + p.ph) {
            this.game.sceneManager.pop();
          }
        }
        return;
      }

      // 点击已发现的墨灵图标→放大
      for (const area of this._spiritAreas) {
        if (area.discovered && this._hitTest(this.input.x, this.input.y, area)) {
          this._enlargedSpirit = area.spiritType;
          this._enlargedTime = 0;
          this._enlargedAlpha = 0;
          return;
        }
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
   * 渲染——半透明覆盖 → 面板卡片 → 标题 → Tab切换 → 内容区域 → 返回按钮 → 放大弹窗
   * @param {CanvasRenderingContext2D} ctx
   */
  render(ctx) {
    const { width, height } = this.game;
    const cfg = config.guideScene;

    // 1. 半透明暗色覆盖层
    ctx.fillStyle = `rgba(0,0,0,${0.6 * this._alpha})`;
    ctx.fillRect(0, 0, width, height);

    drawBgImage(ctx, this._bgDarkOverlay, 0, 0, width, height, this._alpha * 0.3);

    // 2. 面板卡片
    const panelW = width * 0.85;
    const panelH = height * 0.82;
    const panelX = (width - panelW) / 2;
    const panelY = (height - panelH) / 2;

    ctx.save();
    ctx.globalAlpha = this._alpha;

    // 面板背景
    ctx.fillStyle = cfg.panelBg;
    this._roundRect(ctx, panelX, panelY, panelW, panelH, cfg.panelRadius);
    ctx.fill();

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

    // 3. 标题
    ctx.fillStyle = cfg.titleColor;
    ctx.font = 'bold 20px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(TEXTS.title, width / 2, panelY + 28);

    // 标题下金色装饰线
    const lineY = panelY + 42;
    const lineW = panelW * 0.22;
    ctx.strokeStyle = 'rgba(255,215,0,0.3)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(width / 2 - lineW, lineY);
    ctx.lineTo(width / 2 + lineW, lineY);
    ctx.stroke();

    // 3.5 Tab切换按钮
    this._renderTabs(ctx, width, panelX, panelY, panelW, cfg);

    // 4. 内容区域（根据Tab切换）
    if (this._currentTab === 'guide') {
      this._renderGuideContent(ctx, width, height, panelX, panelY, panelW, panelH, cfg);
    } else {
      this._renderAchievementContent(ctx, width, height, panelX, panelY, panelW, panelH, cfg);
    }

    // 6. 返回按钮
    const btnW = panelW * 0.45;
    const btnH = 38;
    const btnX = (width - btnW) / 2;
    const btnY = panelY + panelH - 54;

    this._btnArea = { x: btnX, y: btnY, w: btnW, h: btnH };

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

    ctx.textAlign = 'start';
    ctx.textBaseline = 'alphabetic';
    ctx.restore();

    // 7. 放大查看弹窗
    if (this._enlargedSpirit) {
      this._renderEnlarged(ctx, width, height);
    }

    // 8. 成就放大查看弹窗
    if (this._enlargedAch) {
      this._renderEnlargedAch(ctx, width, height);
    }
  }

  /**
   * 渲染Tab切换按钮——"墨灵图鉴" | "成就"
   */
  _renderTabs(ctx, width, panelX, panelY, panelW, cfg) {
    const tabY = panelY + 50;
    const tabH = 30;
    const tabW = panelW * 0.4;
    const gap = 8;
    const startX = panelX + (panelW - tabW * 2 - gap) / 2;

    // 成就完成度统计
    const achStats = store.getAchievementStats();
    const achLabel = `成就 ${achStats.unlocked}/${achStats.total}`;

    const tabs = [
      { key: 'guide', label: '墨灵图鉴' },
      { key: 'achievement', label: achLabel },
    ];

    this._tabAreas = [];

    for (let i = 0; i < tabs.length; i++) {
      const tab = tabs[i];
      const tx = startX + i * (tabW + gap);
      const isActive = this._currentTab === tab.key;

      this._tabAreas.push({ x: tx, y: tabY, w: tabW, h: tabH, tab: tab.key });

      // Tab背景
      if (isActive) {
        ctx.fillStyle = 'rgba(255,215,0,0.12)';
        this._roundRect(ctx, tx, tabY, tabW, tabH, 8);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,215,0,0.35)';
        ctx.lineWidth = 1;
        this._roundRect(ctx, tx, tabY, tabW, tabH, 8);
        ctx.stroke();
      } else {
        ctx.fillStyle = 'rgba(245,240,232,0.04)';
        this._roundRect(ctx, tx, tabY, tabW, tabH, 8);
        ctx.fill();
      }

      // Tab文字
      ctx.fillStyle = isActive ? 'rgba(255,215,0,0.85)' : 'rgba(245,240,232,0.45)';
      ctx.font = `${isActive ? 'bold ' : ''}13px serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tab.label, tx + tabW / 2, tabY + tabH / 2);
    }
  }

  /**
   * 渲染墨灵图鉴内容（原有逻辑）
   */
  _renderGuideContent(ctx, width, height, panelX, panelY, panelW, panelH, cfg) {
    // 读取统计
    const stats = this._stats;
    const spiritCount = stats.spiritCount || 0;
    const typeDist = stats.spiritTypeDistribution || {};
    const discoveredTypes = stats.discoveredTypes || [];

    if (spiritCount === 0) {
      ctx.fillStyle = cfg.hintColor;
      ctx.font = '16px serif';
      ctx.textAlign = 'center';
      ctx.fillText(TEXTS.empty, width / 2, panelY + panelH * 0.35);
      ctx.font = '13px serif';
      ctx.fillStyle = 'rgba(245,240,232,0.25)';
      ctx.fillText(TEXTS.emptyHint, width / 2, panelY + panelH * 0.35 + 26);
    } else {
      // 总数统计
      const countY = panelY + 88;
      ctx.fillStyle = cfg.statsColor;
      ctx.font = '14px serif';
      ctx.textAlign = 'center';
      ctx.fillText(TEXTS.totalLabel, width / 2, countY);

      ctx.fillStyle = cfg.statValueColor;
      ctx.font = 'bold 32px serif';
      ctx.fillText(`${spiritCount}`, width / 2 - 6, countY + 32);

      ctx.fillStyle = cfg.statsColor;
      ctx.font = '13px serif';
      ctx.textAlign = 'left';
      ctx.fillText(TEXTS.unit, width / 2 + 16, countY + 32);

      // 15种墨灵列表
      this._spiritAreas = [];
      const listStartY = countY + 58;
      const listSpacing = 32;
      const iconSize = 20;

      for (let i = 0; i < SPIRIT_ORDER.length; i++) {
        const spiritType = SPIRIT_ORDER[i];
        const spiritConf = SPIRIT_CONFIG[spiritType];
        const count = typeDist[spiritType] || 0;
        const discovered = discoveredTypes.includes(spiritType);
        const dy = listStartY + i * listSpacing;

        // 微浮动
        const floatOffset = Math.sin(this._time * 1.5 + i * 1.3) * 1.5;

        const iconCX = panelX + panelW * 0.14;
        const iconCY = dy + floatOffset;

        // 保存碰撞区域（图标区域放大一些方便点击）
        this._spiritAreas.push({
          x: iconCX - iconSize,
          y: dy - listSpacing / 2,
          w: panelW * 0.9,
          h: listSpacing,
          discovered,
          spiritType,
        });

        if (discovered) {
          // ── 已发现墨灵 ──

          // 图片缩略图
          const img = this._images.get(spiritType);
          if (img && img.complete && img.naturalWidth > 0) {
            ctx.drawImage(img, iconCX - iconSize, iconCY - iconSize, iconSize * 2, iconSize * 2);
          } else {
            const inkConf = INK_CONFIG[spiritConf.inkType];
            ctx.fillStyle = inkConf.color;
            ctx.beginPath();
            ctx.arc(iconCX, iconCY, iconSize * 0.6, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = inkConf.glowColor;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(iconCX, iconCY, iconSize * 0.8, 0, Math.PI * 2);
            ctx.stroke();
          }

          // 名称
          ctx.fillStyle = cfg.statsColor;
          ctx.font = '15px serif';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(spiritConf.name, panelX + panelW * 0.26, iconCY);

          // 稀有度星星
          const starX = panelX + panelW * 0.56;
          ctx.fillStyle = 'rgba(255,215,0,0.7)';
          ctx.font = '11px serif';
          let starStr = '';
          for (let s = 0; s < spiritConf.rarity; s++) starStr += '★';
          for (let s = spiritConf.rarity; s < 4; s++) starStr += '☆';
          ctx.fillText(starStr, starX, iconCY);

          // 数量
          ctx.fillStyle = cfg.statValueColor;
          ctx.font = 'bold 15px serif';
          ctx.textAlign = 'right';
          ctx.fillText(`×${count}`, panelX + panelW * 0.88, iconCY);

        } else {
          // ── 未发现墨灵——墨晕剪影 + 诗意描述 ──

          // 墨晕光圈
          const gradient = ctx.createRadialGradient(iconCX, iconCY, 0, iconCX, iconCY, iconSize);
          gradient.addColorStop(0, 'rgba(245,240,232,0.06)');
          gradient.addColorStop(0.6, 'rgba(245,240,232,0.03)');
          gradient.addColorStop(1, 'rgba(245,240,232,0)');
          ctx.fillStyle = gradient;
          ctx.beginPath();
          ctx.arc(iconCX, iconCY, iconSize, 0, Math.PI * 2);
          ctx.fill();

          // 虚线圆环（呼吸闪烁）
          const breathe = 0.12 + Math.sin(this._time * 1.2 + i * 0.8) * 0.06;
          ctx.strokeStyle = `rgba(245,240,232,${breathe})`;
          ctx.lineWidth = 0.8;
          ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.arc(iconCX, iconCY, iconSize * 0.7, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);

          // 诗意描述
          const hint = UNDISCOVERED_HINTS[i] || '灵踪未现';
          ctx.fillStyle = 'rgba(245,240,232,0.45)';
          ctx.font = '13px serif';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(hint, panelX + panelW * 0.26, iconCY);

          // 暗色星星
          const starX = panelX + panelW * 0.56;
          ctx.fillStyle = 'rgba(245,240,232,0.18)';
          ctx.font = '11px serif';
          let starStr = '';
          for (let s = 0; s < spiritConf.rarity; s++) starStr += '★';
          for (let s = spiritConf.rarity; s < 4; s++) starStr += '☆';
          ctx.fillText(starStr, starX, iconCY);
        }
      }
    }
  }

  /**
   * 渲染成就面板——分类标题 + 图标 + 名称 + 描述
   */
  _renderAchievementContent(ctx, width, height, panelX, panelY, panelW, panelH, cfg) {
    const achLog = store.getAchievementLog();
    const unlockedIds = new Set(achLog.map(a => a.id));
    const stats = store.getAchievementStats();

    // ─── 成就完成度显示在"成就"Tab标签旁（黄色框内） ───
    // 注：这部分在 _renderTabs 中渲染

    // 分类定义
    const categories = [
      { key: 'first', label: '初见', emoji: '✦' },
      { key: 'collect', label: '收集', emoji: '◆' },
      { key: 'realm', label: '境界', emoji: '◈' },
      { key: 'legend', label: '传说', emoji: '★' },
      { key: 'journey', label: '征程', emoji: '▸' },
    ];

    // 滚动区域裁剪（加大底部空间，避免截断）
    const contentTop = panelY + 86;
    const contentBottom = panelY + panelH - 65;  // 从60改为65，多留空间
    const contentH = contentBottom - contentTop;

    ctx.save();
    // 裁剪到内容区域
    this._roundRect(ctx, panelX, contentTop, panelW, contentH, 0);
    ctx.clip();

    // 滚动偏移
    const scrollY = this._achScrollY;

    // 清空并重建成就行碰撞区域
    this._achAreas = [];

    // 计算内容总高度
    let currentY = contentTop + scrollY;
    const iconSize = 28;
    const itemH = 46;
    const catHeaderH = 28;

    // 底部额外添加间距，防止最后几项被截断
    const extraPadding = 20;

    for (const cat of categories) {
      const catAchievements = ACHIEVEMENTS.filter(a => a.category === cat.key);
      if (catAchievements.length === 0) continue;

      // 分类标题
      const headerY = currentY;
      currentY += catHeaderH;

      // 只渲染可见区域内的内容
      if (headerY + catHeaderH > contentTop - 10 && headerY < contentBottom + 10) {
        ctx.fillStyle = 'rgba(196,149,58,0.4)';
        ctx.font = 'bold 12px serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${cat.emoji} ${cat.label}`, panelX + 16, headerY + catHeaderH / 2);

        // 分隔线
        ctx.strokeStyle = 'rgba(196,149,58,0.15)';
        ctx.lineWidth = 0.5;
        ctx.beginPath();
        ctx.moveTo(panelX + 50, headerY + catHeaderH / 2);
        ctx.lineTo(panelX + panelW - 16, headerY + catHeaderH / 2);
        ctx.stroke();
      }

      for (const ach of catAchievements) {
        const isUnlocked = unlockedIds.has(ach.id);
        const itemY = currentY;

        // 碰撞区域（用于点击放大查看）
        this._achAreas.push({
          x: panelX + 16,
          y: itemY,
          w: panelW - 32,
          h: itemH,
          ach: ach,
        });

        // 只渲染可见区域内的项
        if (itemY + itemH > contentTop - 10 && itemY < contentBottom + 10) {
          const itemCY = itemY + itemH / 2;

          // 成就图标
          const iconX = panelX + 20;
          const img = this._achImages[ach.id];

          if (isUnlocked) {
            // ── 已解锁 ──
            // 正常图标
            if (img && img.complete && img.naturalWidth > 0) {
              ctx.drawImage(img, iconX, itemCY - iconSize / 2, iconSize, iconSize);
            } else {
              ctx.fillStyle = 'rgba(255,215,0,0.3)';
              ctx.beginPath();
              ctx.arc(iconX + iconSize / 2, itemCY, iconSize / 2, 0, Math.PI * 2);
              ctx.fill();
            }

            // 名称（金色）
            ctx.fillStyle = 'rgba(255,215,0,0.85)';
            ctx.font = 'bold 14px serif';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            ctx.fillText(ach.name, iconX + iconSize + 12, itemCY - 8);

            // 描述（淡白）
            ctx.fillStyle = 'rgba(245,240,232,0.55)';
            ctx.font = '11px serif';
            ctx.fillText(ach.desc, iconX + iconSize + 12, itemCY + 10);
          } else {
            // ── 未解锁：显示暗色成就名 ──
            // 半透明灰色图标
            ctx.save();
            ctx.globalAlpha = 0.3;
            if (img && img.complete && img.naturalWidth > 0) {
              ctx.drawImage(img, iconX, itemCY - iconSize / 2, iconSize, iconSize);
              ctx.fillStyle = 'rgba(30,28,25,0.5)';
              ctx.fillRect(iconX, itemCY - iconSize / 2, iconSize, iconSize);
            } else {
              ctx.fillStyle = 'rgba(245,240,232,0.15)';
              ctx.beginPath();
              ctx.arc(iconX + iconSize / 2, itemCY, iconSize / 2, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.restore();

            // 名称（暗色显示真实成就名，而不是???）
            ctx.fillStyle = 'rgba(245,240,232,0.25)';
            ctx.font = '14px serif';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            ctx.fillText(ach.name, iconX + iconSize + 12, itemCY - 8);

            // 描述（暗灰色提示）
            ctx.fillStyle = 'rgba(245,240,232,0.2)';
            ctx.font = '11px serif';
            ctx.fillText(ach.desc, iconX + iconSize + 12, itemCY + 10);
          }
        }

        currentY += itemH;
      }
    }

    // 底部额外间距
    currentY += extraPadding;

    // 记录内容总高度（用于滚动范围计算）
    this._achContentHeight = currentY - contentTop - scrollY;

    ctx.restore();

    // 滚动指示器（当内容超出视口时）
    if (this._achContentHeight > contentH) {
      const scrollRatio = contentH / this._achContentHeight;
      const thumbH = Math.max(20, contentH * scrollRatio);
      const maxScroll = this._achContentHeight - contentH;
      const scrollProgress = maxScroll > 0 ? -this._achScrollY / maxScroll : 0;
      const thumbY = contentTop + scrollProgress * (contentH - thumbH);

      ctx.fillStyle = 'rgba(255,215,0,0.15)';
      this._roundRect(ctx, panelX + panelW - 6, thumbY, 3, thumbH, 1.5);
      ctx.fill();
    }
  }

  /**
   * 渲染放大查看弹窗——墨灵大图 + 跃动动画 + 名称信息
   */
  _renderEnlarged(ctx, width, height) {
    const spiritType = this._enlargedSpirit;
    const spiritConf = SPIRIT_CONFIG[spiritType];
    if (!spiritConf) return;

    const t = this._enlargedTime;
    const alpha = this._enlargedAlpha;
    const inkConf = INK_CONFIG[spiritConf.inkType];

    // 半透明遮罩
    ctx.save();
    ctx.globalAlpha = alpha * 0.7;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(0, 0, width, height);
    ctx.restore();

    // 弹窗卡片
    const cardW = width * 0.7;
    const cardH = height * 0.45;
    const cardX = (width - cardW) / 2;
    const cardY = (height - cardH) / 2;

    ctx.save();
    ctx.globalAlpha = alpha;

    // 卡片背景（带墨色晕染）
    ctx.fillStyle = 'rgba(30,28,25,0.92)';
    this._roundRect(ctx, cardX, cardY, cardW, cardH, 16);
    ctx.fill();

    // 墨色光晕边框
    ctx.strokeStyle = inkConf.color.replace('0.85', '0.4');
    ctx.lineWidth = 2;
    this._roundRect(ctx, cardX, cardY, cardW, cardH, 16);
    ctx.stroke();

    // 中心光晕（墨色渐变）
    const glowCX = width / 2;
    const glowCY = cardY + cardH * 0.4;
    const glowR = cardW * 0.35;
    const glowGrad = ctx.createRadialGradient(glowCX, glowCY, 0, glowCX, glowCY, glowR);
    glowGrad.addColorStop(0, inkConf.color.replace('0.85', '0.12'));
    glowGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glowGrad;
    ctx.beginPath();
    ctx.arc(glowCX, glowCY, glowR, 0, Math.PI * 2);
    ctx.fill();

    // ── 跃动动画：弹跳 + 左右摇摆 + 呼吸缩放 ──
    // 弹跳（先快后慢的衰减弹跳）
    const bounceDecay = Math.exp(-t * 2.5);
    const bounceFreq = 6;
    const bounceY = Math.abs(Math.sin(t * bounceFreq)) * bounceDecay * 15;

    // 左右微摆
    const swingAngle = Math.sin(t * 2.8) * 0.06 * (1 - Math.min(t * 0.3, 1));

    // 呼吸缩放
    const breatheScale = 1 + Math.sin(t * 2.0) * 0.03;

    // 大图标尺寸
    const bigSize = Math.min(cardW * 0.35, cardH * 0.35);
    const bigCX = glowCX;
    const bigCY = glowCY - bounceY;

    ctx.save();
    ctx.translate(bigCX, bigCY);
    ctx.rotate(swingAngle);
    ctx.scale(breatheScale, breatheScale);

    // 绘制墨灵大图
    const img = this._images.get(spiritType);
    if (img && img.complete && img.naturalWidth > 0) {
      ctx.drawImage(img, -bigSize, -bigSize, bigSize * 2, bigSize * 2);
    } else {
      // fallback：墨色大圆
      ctx.fillStyle = inkConf.color;
      ctx.beginPath();
      ctx.arc(0, 0, bigSize * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // 墨色发光描边
    ctx.strokeStyle = inkConf.glowColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, bigSize * 0.8, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();

    // 名称
    ctx.fillStyle = 'rgba(245,240,232,0.9)';
    ctx.font = 'bold 20px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(spiritConf.name, width / 2, cardY + cardH * 0.72);

    // 稀有度
    ctx.fillStyle = 'rgba(255,215,0,0.7)';
    ctx.font = '14px serif';
    let starStr = '';
    for (let s = 0; s < spiritConf.rarity; s++) starStr += '★';
    for (let s = spiritConf.rarity; s < 4; s++) starStr += '☆';
    ctx.fillText(starStr, width / 2, cardY + cardH * 0.80);

    // 墨色名称
    ctx.fillStyle = inkConf.color.replace('0.85', '0.5');
    ctx.font = '12px serif';
    ctx.fillText(inkConf.name || '', width / 2, cardY + cardH * 0.87);

    // 底部提示
    const hintAlpha = 0.3 + Math.sin(this._time * 2) * 0.15;
    ctx.fillStyle = `rgba(245,240,232,${hintAlpha})`;
    ctx.font = '11px serif';
    ctx.fillText('点击任意处关闭', width / 2, cardY + cardH - 16);

    ctx.restore();
  }

  /**
   * 获取面板布局信息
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
   */
  _hitTest(x, y, area) {
    return x >= area.x && x <= area.x + area.w &&
           y >= area.y && y <= area.y + area.h;
  }

  /**
   * 绘制圆角矩形路径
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

  /**
   * 渲染成就放大查看弹窗——大图标 + 名称 + 描述
   */
  _renderEnlargedAch(ctx, width, height) {
    const ach = this._enlargedAch;
    if (!ach) return;

    const t = this._enlargedAchTime;
    const alpha = this._enlargedAchAlpha;

    // 半透明遮罩
    ctx.save();
    ctx.globalAlpha = alpha * 0.7;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(0, 0, width, height);
    ctx.restore();

    // 弹窗卡片
    const cardW = width * 0.7;
    const cardH = height * 0.38;
    const cardX = (width - cardW) / 2;
    const cardY = (height - cardH) / 2;

    ctx.save();
    ctx.globalAlpha = alpha;

    // 卡片背景
    ctx.fillStyle = 'rgba(30,28,25,0.92)';
    this._roundRect(ctx, cardX, cardY, cardW, cardH, 16);
    ctx.fill();

    // 金色边框
    ctx.strokeStyle = 'rgba(255,215,0,0.4)';
    ctx.lineWidth = 2;
    this._roundRect(ctx, cardX, cardY, cardW, cardH, 16);
    ctx.stroke();

    // 中心光晕
    const glowCX = width / 2;
    const glowCY = cardY + cardH * 0.35;
    const glowR = cardW * 0.25;
    const glowGrad = ctx.createRadialGradient(glowCX, glowCY, 0, glowCX, glowCY, glowR);
    glowGrad.addColorStop(0, 'rgba(255,215,0,0.12)');
    glowGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glowGrad;
    ctx.beginPath();
    ctx.arc(glowCX, glowCY, glowR, 0, Math.PI * 2);
    ctx.fill();

    // 大图标
    const bigSize = Math.min(cardW * 0.25, cardH * 0.3);
    const img = this._achImages[ach.id];
    if (img && img.complete && img.naturalWidth > 0) {
      ctx.drawImage(img, glowCX - bigSize, glowCY - bigSize, bigSize * 2, bigSize * 2);
    } else {
      ctx.fillStyle = 'rgba(255,215,0,0.3)';
      ctx.beginPath();
      ctx.arc(glowCX, glowCY, bigSize * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // 名称
    ctx.fillStyle = 'rgba(255,215,0,0.9)';
    ctx.font = 'bold 18px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ach.name, width / 2, cardY + cardH * 0.65);

    // 描述
    ctx.fillStyle = 'rgba(245,240,232,0.65)';
    ctx.font = '13px serif';
    ctx.fillText(ach.desc, width / 2, cardY + cardH * 0.76);

    // 底部提示
    const hintAlpha = 0.3 + Math.sin(this._time * 2) * 0.15;
    ctx.fillStyle = `rgba(245,240,232,${hintAlpha})`;
    ctx.font = '11px serif';
    ctx.fillText('点击任意处关闭', width / 2, cardY + cardH - 16);

    ctx.restore();
  }

  exit() {
    super.exit();
  }
}
