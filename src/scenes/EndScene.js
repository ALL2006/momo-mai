/**
 * @module EndScene
 * @description 结算场景——深度重设计版：
 *              分阶段揭示（时间线驱动，逐一展开）
 *              ① 墨滴评级动画（墨滴落下→晕开→形成等级字母）
 *              ② 墨脉长卷（本局操作可视化画卷展开）
 *              ③ 墨灵合影（收集到的墨灵展示，卡牌收集满足感）
 *              ④ 统计数据（逐项滑入）
 *              ⑤ 里程碑成就（✦本局新达成的叙事里程碑）
 *              ⑥ 成就徽章
 *              ⑦ 境界提升提示
 *              ⑧ 自动保存+「再画一幅」按钮
 * @exports EndScene
 * @dependencies Scene, store, config, constants, InkScroll, SaveManager
 * @status complete
 */

import { Scene } from '../core/Scene.js';
import { store } from '../store.js';
import { config } from '../config.js';
import { SPIRIT_CONFIG, SPIRIT_ORDER, SPIRIT_TYPES, ACHIEVEMENTS as PERSISTENT_ACHIEVEMENTS } from '../constants.js';
import { InkScroll } from '../effects/InkScroll.js';
import { SaveManager } from '../systems/SaveManager.js';
import { loadBgImage, drawBgImage } from '../utils/bgImage.js';
import { preloadTransparentSpiritImagesWithCache, getSpiritImage } from '../utils/imageUtils.js';

/** 淡入动画速度（透明度/秒） */
const FADE_SPEED = 1.8;

/** 分阶段揭示时间线（秒） */
const TIMELINE = {
  fadeIn: 0.3,       // 背景淡入
  rating: 0.6,       // 评级动画开始
  ratingEnd: 2.0,    // 评级动画结束
  scoreReveal: 2.2,  // 分数显示
  scrollReveal: 2.4, // 墨脉长卷展开
  paintingSlide: 2.8, // 墨灵合影滑入
  statsStart: 3.2,   // 统计数据逐项出现
  statsInterval: 0.12, // 每项间隔
  milestones: 4.0,   // 里程碑成就弹出
  achievements: 4.2, // 成就徽章
  realmUp: 4.3,      // 境界提升提示（如有）
  autoSave: 4.4,     // 自动保存提示
  saveConfirm: 4.5,  // 存档确认步骤
  persistentAch: 4.6, // 持久化成就弹窗
  button: 4.8,       // 按钮出现
};

/** 结算场景文案（根据评级变化） */
const RATING_TEXTS = {
  S: '墨脉贯通，化境大成',
  A: '墨灵共舞，妙笔生花',
  B: '笔墨有灵，小有所成',
  C: '初识墨韵，未来可期',
  D: '墨路初启，再试一次',
};

/** 境界提升提示文案 */
const REALM_UP_TEXT = '墨道精进，已入「{name}」之境';

/** 成就定义 */
const ACHIEVEMENTS = [
  { id: 'firstLoop', name: '一笔成环', desc: '首次闭合回路', icon: '🔄', check: (s) => s.loopCount >= 1 },
  { id: 'spirit5', name: '墨灵成群', desc: '收集5只墨灵', icon: '✦', check: (s) => s.spiritCount >= 5 },
  { id: 'fusionMaster', name: '融合大师', desc: '成功融合3次', icon: '🧬', check: (s) => (s.fusionCount || 0) >= 3 },
  { id: 'quickDraw', name: '快枪手', desc: '60秒内完成游戏', icon: '⚡', check: (s) => s.duration > 0 && s.duration <= 60 },
  { id: 'inkManager', name: '墨量管理师', desc: '剩余墨量>50%', icon: '💧', check: (s) => (s.inkRemaining || 0) > 50 },
  { id: 'collector', name: '墨灵猎人', desc: '收集5种以上墨灵', icon: '👑', check: (s) => (s.discoveredTypes || []).length >= 5 },
  { id: 'highScore', name: '画师之魂', desc: '单局得分>100', icon: '✨', check: (s, score) => score > 100 },
];

export class EndScene extends Scene {
  enter() {
    super.enter();

    /** 全局时间（秒，用于分阶段揭示） */
    this._time = 0;
    /** 淡入透明度（0→1） */
    this._alpha = 0;
    /** 是否正在切换场景（防止重复触发） */
    this._transitioning = false;
    /** 是否已完成自动保存 */
    this._autoSaved = false;

    /** 统计数据（从 store 读取） */
    this._stats = store.get('stats') || {
      spiritCount: 0,
      strokeCount: 0,
      loopCount: 0,
      fusionCount: 0,
      duration: 0,
      discoveredTypes: [],
      spiritTypeDistribution: {},
    };

    /** 总分（从 store 读取） */
    this._score = store.get('score') || 0;

    /** 评级（基于总分计算） */
    this._rating = this._calcRating(this._score);

    /** 游戏时长（秒） */
    this._duration = this._stats.duration || 0;

    /** 已发现的墨灵类型数 */
    this._discoveredTypes = this._stats.discoveredTypes || [];

    /** 墨灵类型分布 */
    this._spiritTypeDistribution = this._stats.spiritTypeDistribution || {};

    /** 本局成就 */
    this._achievements = ACHIEVEMENTS.filter(a => a.check(this._stats, this._score));

    /** 按钮碰撞区域（render时计算） */
    this._btnArea = null;

    /** 存档确认卡片状态 */
    this._saveConfirmed = false;
    this._saveName = '';

    /** 评级动画：墨滴Y位置（从上方落下） */
    this._ratingDropY = -30;
    /** 评级动画：晕开半径 */
    this._ratingSpreadR = 0;
    /** 评级动画：字母出现进度 */
    this._ratingLetterAlpha = 0;

    // ─── 墨脉长卷 ───
    this._inkScroll = new InkScroll();
    const scrollSegments = store.getCurrentScrollSegments();
    if (scrollSegments.length > 0) {
      this._inkScroll.setData(scrollSegments, this._rating.grade);
    }

    // ─── 叙事进度提交 ───
    // 累加总分 + 局数 + 累计墨灵 + 检测境界提升 + 里程碑（必须在 enter 时调用）
    this._progressResult = store.commitNarrativeProgress(
      this._stats.spiritCount || 0,
      this._stats.spiritTypeDistribution || {},
      this._stats.discoveredTypes || []
    );
    this._realmUpResult = this._progressResult;
    this._newMilestones = this._progressResult.newMilestones || [];
    this._realmName = store.getInkRealm().name;

    // ─── 持久化成就检测 ───
    this._newPersistentAchievements = this._checkPersistentAchievements();
    this._achPopupIndex = 0; // 当前弹出的成就索引
    this._achPopupTime = 0;  // 弹出动画时间

    // 预加载成就图标（用于弹窗显示）
    this._achImages = {};
    for (const ach of PERSISTENT_ACHIEVEMENTS) {
      const img = new Image();
      img.src = `./assets/images/${ach.icon}.png`;
      this._achImages[ach.id] = img;
    }

    // 生成暗色宣纸纹理（离屏Canvas，一次性生成）
    this._generateDarkPaper();

    // ─── 美化背景图片 ───
    this._bgEnd = loadBgImage('./assets/images/bg-end-dark.jpg');
    this._badgeS = loadBgImage('./assets/images/badge-rating-s.jpg');
    this._badgeA = loadBgImage('./assets/images/badge-rating-a.jpg');
    this._badgeB = loadBgImage('./assets/images/badge-rating-b.jpg');
    this._badgeC = loadBgImage('./assets/images/badge-rating-c.jpg');
    this._fxRealm = loadBgImage('./assets/images/fx-realm-glow.jpg');
    this._bgSpiritScroll = loadBgImage('./assets/images/bg-spirit-scroll.jpg');
    this._bgStats = loadBgImage('./assets/images/bg-stats-card.jpg');

    // ─── 透明墨灵图片缓存 ───
    this._spiritImages = new Map();
    preloadTransparentSpiritImagesWithCache(SPIRIT_CONFIG).then(map => {
      this._spiritImages = map;
    });

    // ─── 墨灵合影交互状态 ───
    this._spiritLineupAreas = [];
    this._enlargedSpirit = null;
    this._enlargedTime = 0;
    this._enlargedAlpha = 0;
  }

  /**
   * 根据总分计算评级
   */
  _calcRating(score) {
    const ratings = config.scoring.ratings;
    for (const r of ratings) {
      if (score >= r.min) return r;
    }
    return ratings[ratings.length - 1];
  }

  /**
   * 格式化游戏时长
   */
  _formatDuration(seconds) {
    if (seconds <= 0) return '0:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  }

  update(dt) {
    this._time += dt;

    // 淡入动画
    this._alpha = Math.min(this._alpha + dt * FADE_SPEED, 1);

    // 评级动画更新
    this._updateRatingAnimation(dt);

    // 长卷展开动画
    this._inkScroll.update(dt);

    // 放大状态动画
    if (this._enlargedSpirit) {
      this._enlargedTime += dt;
      this._enlargedAlpha = Math.min(this._enlargedAlpha + dt * 4, 1);

      // 点击任意处关闭放大
      if (this.input.justPressed && this._enlargedAlpha > 0.3) {
        this._enlargedSpirit = null;
        return;
      }
      return; // 放大时消费所有输入
    }

    // 自动保存（时间线到达时执行一次）
    if (this._time >= TIMELINE.autoSave && !this._autoSaved) {
      this._autoSaved = true;
      this._doAutoSave();
    }

    // 墨灵合影/长卷图标点击检测
    if (this.input.justPressed && !this._transitioning && this._alpha >= 0.8) {
      // 墨灵合影区域点击
      if (this._spiritLineupAreas && this._time >= TIMELINE.paintingSlide) {
        for (const area of this._spiritLineupAreas) {
          if (area.discovered && this._hitTest(this.input.x, this.input.y, area)) {
            this._enlargedSpirit = area.spiritType;
            this._enlargedTime = 0;
            this._enlargedAlpha = 0;
            return;
          }
        }
      }
      // 长卷墨灵图标点击
      if (this._scrollSpiritAreas && this._time >= TIMELINE.scrollReveal) {
        for (const area of this._scrollSpiritAreas) {
          if (this._hitTest(this.input.x, this.input.y, area)) {
            this._enlargedSpirit = area.spiritType;
            this._enlargedTime = 0;
            this._enlargedAlpha = 0;
            return;
          }
        }
      }
    }

    // 按钮点击检测（按钮出现后才允许交互）
    if (this._time >= TIMELINE.button && this.input.justPressed && !this._transitioning && this._alpha >= 0.8) {
      const areas = this._btnAreas || [];
      for (const area of areas) {
        if (this._hitTest(this.input.x, this.input.y, area)) {
          this._transitioning = true;

          // 确保保存
          if (!this._autoSaved) {
            this._doAutoSave();
          }

          store.resetRun();

          if (area.action === 'replay') {
            // 再来一局：直接进入PlayScene
            import('./PlayScene.js').then(({ PlayScene }) => {
              this.game.sceneManager.change(PlayScene);
            });
          } else {
            // 返回模式选择
            store.set('skipToModeSelect', true);
            import('./MenuScene.js').then(({ MenuScene }) => {
              this.game.sceneManager.change(MenuScene);
            });
          }
          break;
        }
      }
    }
  }

  /**
   * 自动保存到活动存档
   */
  _doAutoSave() {
    const activeId = store.get('activeSaveId');
    if (activeId) {
      // 保留缩略图逻辑
      const canvas = this.game ? this.game.canvas : null;
      const thumbnail = SaveManager.captureCanvasThumbnail(canvas);
      if (thumbnail) {
        store._pendingThumbnail = thumbnail;
      }
      SaveManager.saveToActiveSlot();
      this._saveConfirmed = true;
      this._saveName = this._getActiveSaveName();
    } else {
      // 没有活动存档，自动创建一个
      const newSave = store.createSave();
      if (newSave) {
        this._saveConfirmed = true;
        this._saveName = newSave.name;
      }
    }
  }

  /** 获取活动存档名称 */
  _getActiveSaveName() {
    const saves = store.getSaves() || [];
    const activeId = store.get('activeSaveId');
    const save = saves.find(s => s.id === activeId);
    return save ? save.name : '';
  }

  /**
   * 评级动画更新——墨滴落下→晕开→字母浮现→短暂停留→快速消失
   */
  _updateRatingAnimation(dt) {
    const t = this._time;
    if (t < TIMELINE.rating) return;

    const ratingDuration = TIMELINE.ratingEnd - TIMELINE.rating;
    const progress = Math.min((t - TIMELINE.rating) / ratingDuration, 1);

    // 阶段1 (0~0.4): 墨滴落下
    if (progress < 0.4) {
      const dropT = progress / 0.4;
      // 缓入：重力加速
      this._ratingDropY = -30 + (this.height * 0.22 + 30) * (dropT * dropT);
      this._ratingSpreadR = 0;
      this._ratingLetterAlpha = 0;
    }
    // 阶段2 (0.4~0.7): 墨滴晕开
    else if (progress < 0.7) {
      const spreadT = (progress - 0.4) / 0.3;
      this._ratingDropY = this.height * 0.22;
      this._ratingSpreadR = spreadT * 28;
      this._ratingLetterAlpha = 0;
    }
    // 阶段3 (0.7~1.0): 字母浮现
    else {
      const letterT = (progress - 0.7) / 0.3;
      this._ratingDropY = this.height * 0.22;
      this._ratingSpreadR = 28;
      this._ratingLetterAlpha = letterT;
    }

    // 阶段4：字母完全显示后停留0.3秒，然后瞬间消失（不下沉）
    this._ratingFadeOut = 1;
    const fadeStart = TIMELINE.ratingEnd + 0.3;
    if (t >= fadeStart) {
      this._ratingFadeOut = 0;  // 瞬间消失，不做下沉动画
    }
  }

  /**
   * 渲染——分阶段揭示
   */
  render(ctx) {
    const { width, height } = this.game;
    const cfg = config.endScene;
    const t = this._time;

    // 1. 深墨色背景
    ctx.fillStyle = cfg.bgColor;
    ctx.fillRect(0, 0, width, height);

    // 1.5 美化背景图（夜间水墨山水，叠加在纯色底之上）
    drawBgImage(ctx, this._bgEnd, 0, 0, width, height, 0.6);

    // 2. 暗色宣纸纹理（低透明度，让背景图保持可见）
    if (this._paperCanvas) {
      ctx.save();
      ctx.globalAlpha = 0.12;
      ctx.drawImage(this._paperCanvas, 0, 0);
      ctx.restore();
    }

    ctx.save();
    ctx.globalAlpha = this._alpha;

    // ─── 3. 评级动画 ───
    if (t >= TIMELINE.rating) {
      try { this._renderRatingAnim(ctx, width, height, cfg); }
      catch (e) { console.error('[EndScene] 评级动画渲染失败:', e); }
    }

    // ─── 4. 分数 + 叙事标题 ───
    if (t >= TIMELINE.scoreReveal) {
      try { this._renderScoreAndTitle(ctx, width, height, cfg); }
      catch (e) { console.error('[EndScene] 分数标题渲染失败:', e); }
    }

    // ─── 5. 墨脉长卷 ───
    if (t >= TIMELINE.scrollReveal && this._inkScroll._segments.length > 0) {
      try {
        this._renderInkScroll(ctx, width, height, cfg);
        // 同步长卷中的墨灵图标交互区域
        this._scrollSpiritAreas = this._inkScroll.getSpiritIconAreas() || [];
      } catch (e) { console.error('[EndScene] 墨脉长卷渲染失败:', e); }
    }

    // ─── 6. 墨灵合影 ───
    if (t >= TIMELINE.paintingSlide) {
      try { this._renderSpiritLineup(ctx, width, height, cfg); }
      catch (e) { console.error('[EndScene] 墨灵合影渲染失败:', e); }
    }

    // ─── 7. 统计数据 ───
    if (t >= TIMELINE.statsStart) {
      try { this._renderStats(ctx, width, height, cfg); }
      catch (e) { console.error('[EndScene] 统计数据渲染失败:', e); }
    }

    // ─── 8. 里程碑成就 ───
    if (t >= TIMELINE.milestones && this._newMilestones && this._newMilestones.length > 0) {
      try { this._renderMilestones(ctx, width, height, cfg); }
      catch (e) { console.error('[EndScene] 里程碑渲染失败:', e); }
    }

    // ─── 9. 成就徽章 ───
    if (t >= TIMELINE.achievements && this._achievements && this._achievements.length > 0) {
      try { this._renderAchievements(ctx, width, height, cfg); }
      catch (e) { console.error('[EndScene] 成就徽章渲染失败:', e); }
    }

    // ─── 10. 境界提升提示（跨局叙事） ───
    if (t >= TIMELINE.realmUp && this._realmUpResult && this._realmUpResult.realmUp) {
      try { this._renderRealmUp(ctx, width, height, cfg); }
      catch (e) { console.error('[EndScene] 境界提升渲染失败:', e); }
    }

    // ─── 11. 存档确认卡片（替代旧的自动保存提示） ───
    if (t >= TIMELINE.saveConfirm && this._saveConfirmed) {
      try { this._renderSaveConfirm(ctx, width, height, cfg); }
      catch (e) { console.error('[EndScene] 存档确认渲染失败:', e); }
    }

    // ─── 11.5 持久化成就弹窗 ───
    if (t >= TIMELINE.persistentAch && this._newPersistentAchievements && this._newPersistentAchievements.length > 0) {
      try { this._renderPersistentAchPopup(ctx, width, height, cfg); }
      catch (e) { console.error('[EndScene] 持久化成就弹窗渲染失败:', e); }
    }

    // ─── 12. 「再画一幅」按钮 ───
    if (t >= TIMELINE.button) {
      try { this._renderReplayButton(ctx, width, height, cfg); }
      catch (e) { console.error('[EndScene] 按钮渲染失败:', e); }
    }

    // ─── 13. 墨灵放大弹窗 ───
    if (this._enlargedSpirit) {
      try { this._renderEnlargedSpirit(ctx, width, height); }
      catch (e) { console.error('[EndScene] 墨灵放大弹窗渲染失败:', e); }
    }

    ctx.restore();
  }

  /**
   * 渲染评级动画——墨滴落下→晕开→字母浮现→短暂停留→快速消失
   */
  _renderRatingAnim(ctx, width, height, cfg) {
    // 已完全消失则跳过渲染
    const fadeOut = this._ratingFadeOut !== undefined ? this._ratingFadeOut : 1;
    if (fadeOut <= 0) return;

    const cx = width / 2;
    const cy = this._ratingDropY;

    ctx.save();
    ctx.globalAlpha = fadeOut;

    // 墨滴（在晕开前可见）
    if (this._ratingSpreadR < 5) {
      ctx.fillStyle = this._rating.color;
      ctx.shadowColor = this._rating.color;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(3, 8 - this._ratingSpreadR), 0, Math.PI * 2);
      ctx.fill();
    }

    // 晕开效果（渐变圆形 + 评级徽章背景图）
    if (this._ratingSpreadR > 0) {
      // 评级徽章背景图（印章风格）
      const badgeMap = { S: this._badgeS, A: this._badgeA, B: this._badgeB, C: this._badgeC, D: this._badgeC };
      const badgeImg = badgeMap[this._rating.grade];
      const badgeSize = Math.min(this._ratingSpreadR * 1.6, 80);
      if (badgeSize > 20) {
        drawBgImage(ctx, badgeImg, cx - badgeSize / 2, cy - badgeSize / 2, badgeSize, badgeSize, 0.85);
      }

      const r = this._ratingSpreadR;
      const gradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      gradient.addColorStop(0, this._rating.color);
      // 安全生成半透明色：兼容 hex 和 rgb/rgba 格式
      const c = this._rating.color;
      const midColor = c.startsWith('#') ? c + '4D' : c.replace(')', ',0.3)').replace('rgb(', 'rgba(');
      gradient.addColorStop(0.7, midColor);
      gradient.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();

      // 圆环边缘
      ctx.strokeStyle = this._rating.color;
      ctx.lineWidth = 1.5;
      ctx.globalAlpha = 0.4;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // 评级字母（在晕开后浮现）
    if (this._ratingLetterAlpha > 0) {
      ctx.save();
      ctx.globalAlpha = this._ratingLetterAlpha;
      ctx.fillStyle = '#1a1a1a';
      ctx.font = 'bold 24px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(this._rating.grade, cx, cy);
      ctx.restore();
    }

    ctx.restore();
  }

  /**
   * 渲染分数 + 叙事标题
   */
  _renderScoreAndTitle(ctx, width, height, cfg) {
    const revealAlpha = Math.min((this._time - TIMELINE.scoreReveal) / 0.5, 1);

    ctx.save();
    ctx.globalAlpha = this._alpha * revealAlpha;

    // 叙事标题（根据评级变化）
    const titleText = RATING_TEXTS[this._rating.grade] || RATING_TEXTS.D;
    ctx.fillStyle = cfg.titleColor;
    ctx.font = '18px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(titleText, width / 2, height * 0.13);

    ctx.restore();
  }

  /**
   * 渲染墨脉长卷——纵向卷轴展开
   */
  _renderInkScroll(ctx, width, height, cfg) {
    const revealAlpha = Math.min((this._time - TIMELINE.scrollReveal) / 0.6, 1);

    ctx.save();
    ctx.globalAlpha = this._alpha * revealAlpha;

    // 长卷标签（字号从10px提到13px）
    ctx.fillStyle = cfg.statsColor;
    ctx.font = '13px serif';
    ctx.textAlign = 'center';
    ctx.fillText('— 墨脉长卷 —', width / 2, height * 0.16);

    // 渲染长卷（纵向卷轴，新增 maxHeight 参数）
    const scrollW = width * 0.82;
    const scrollX = (width - scrollW) / 2;
    const scrollY = height * 0.18;
    const scrollMaxH = height * 0.35;
    this._inkScroll.render(ctx, scrollX, scrollY, scrollW, scrollMaxH, this._alpha * revealAlpha);

    // 评级标注（长卷下方）
    const revealedH = this._inkScroll.getRevealedHeight();
    ctx.fillStyle = 'rgba(196,149,58,0.6)';
    ctx.font = '11px serif';
    ctx.textAlign = 'right';
    ctx.fillText(`${this._rating.grade}级`, scrollX + scrollW, scrollY + revealedH + 8);

    ctx.restore();
  }

  /**
   * 渲染墨灵合影——透明图片展示 + 点击放大 + 未发现剪影
   */
  _renderSpiritLineup(ctx, width, height, cfg) {
    const revealAlpha = Math.min((this._time - TIMELINE.paintingSlide) / 0.5, 1);

    // 动态计算长卷下方的位置
    const scrollY = height * 0.18;
    const scrollMaxH = height * 0.35;
    const revealedH = this._inkScroll.getRevealedHeight();
    const lineY = Math.min(scrollY + Math.max(revealedH, 60) + 28, height * 0.55);
    const spiritImgSize = 20;
    const spacing = 26;
    const totalW = SPIRIT_ORDER.length * spacing;
    const startX = (width - totalW) / 2 + spacing / 2;

    ctx.save();
    ctx.globalAlpha = this._alpha * revealAlpha;

    // 清空并重建交互区域
    this._spiritLineupAreas = [];

    for (let i = 0; i < SPIRIT_ORDER.length; i++) {
      const type = SPIRIT_ORDER[i];
      const conf = SPIRIT_CONFIG[type];
      const count = this._spiritTypeDistribution[type] || 0;
      const discovered = this._discoveredTypes.includes(type);
      const x = startX + i * spacing;
      const y = lineY;

      // 碰撞区域（比图标大一些方便点击）
      this._spiritLineupAreas.push({
        x: x - spiritImgSize,
        y: y - spiritImgSize,
        w: spiritImgSize * 2,
        h: spiritImgSize * 2 + 20, // 包含名称区域
        discovered,
        spiritType: type,
      });

      if (discovered) {
        // ── 已发现：透明墨灵图片 ──
        const img = this._spiritImages.get(type);
        if (img && img.complete && img.naturalWidth > 0) {
          ctx.drawImage(img, x - spiritImgSize, y - spiritImgSize, spiritImgSize * 2, spiritImgSize * 2);
        } else {
          // fallback：墨色圆点
          const inkConf = conf.inkType ? this._getInkColor(conf.inkType) : cfg.statValueColor;
          ctx.fillStyle = inkConf;
          ctx.beginPath();
          ctx.arc(x, y, spiritImgSize * 0.7, 0, Math.PI * 2);
          ctx.fill();
        }

        // 名称
        ctx.fillStyle = cfg.statsColor;
        ctx.font = '9px serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText(conf.name, x, y + spiritImgSize + 4);

        // 数量
        if (count > 1) {
          ctx.fillStyle = cfg.statValueColor;
          ctx.font = 'bold 10px serif';
          ctx.fillText(`×${count}`, x, y + spiritImgSize + 15);
        }
      } else {
        // ── 未发现：墨晕剪影 + 呼吸闪烁虚线圆环 ──
        // 墨晕光圈底色
        const gradient = ctx.createRadialGradient(x, y, 0, x, y, spiritImgSize);
        gradient.addColorStop(0, 'rgba(245,240,232,0.05)');
        gradient.addColorStop(0.6, 'rgba(245,240,232,0.02)');
        gradient.addColorStop(1, 'rgba(245,240,232,0)');
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(x, y, spiritImgSize, 0, Math.PI * 2);
        ctx.fill();

        // 虚线圆环（呼吸闪烁）
        const breathe = 0.15 + Math.sin(this._time * 1.5 + i * 0.9) * 0.08;
        ctx.strokeStyle = `rgba(245,240,232,${breathe})`;
        ctx.lineWidth = 0.8;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.arc(x, y, spiritImgSize * 0.7, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // 问号（脉动）
        const qAlpha = 0.25 + Math.sin(this._time * 1.5 + i * 0.9) * 0.08;
        ctx.fillStyle = `rgba(245,240,232,${qAlpha})`;
        ctx.font = 'bold 14px serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('?', x, y);
      }
    }

    ctx.restore();
  }

  /**
   * 根据墨色类型获取颜色
   */
  _getInkColor(inkType) {
    const colors = {
      xuan: 'rgba(26,26,26,0.85)',
      zhe: 'rgba(139,90,43,0.85)',
      zhu: 'rgba(194,58,43,0.85)',
      bi: 'rgba(46,139,87,0.85)',
      qing: 'rgba(42,110,110,0.85)',
      zi: 'rgba(106,50,142,0.85)',
      jin: 'rgba(196,149,58,0.85)',
    };
    return colors[inkType] || colors.xuan;
  }

  /**
   * 渲染统计数据——逐项滑入
   */
  _renderStats(ctx, width, height, cfg) {
    const statItems = [
      { label: '墨灵', value: `${this._stats.spiritCount || 0}`, icon: '✦' },
      { label: '笔画', value: `${this._stats.strokeCount || 0}`, icon: '✎' },
      { label: '回路', value: `${this._stats.loopCount || 0}`, icon: '◎' },
      { label: '融合', value: `${this._stats.fusionCount || 0}`, icon: '◈' },
      { label: '时长', value: this._formatDuration(this._duration), icon: '⏱' },
      { label: '种类', value: `${this._discoveredTypes.length}/15`, icon: '✧' },
    ];

    const statsStartY = height * 0.43;
    const statsSpacing = 34;

    for (let i = 0; i < statItems.length; i++) {
      const itemTime = TIMELINE.statsStart + i * TIMELINE.statsInterval;
      if (this._time < itemTime) continue;

      const revealAlpha = Math.min((this._time - itemTime) / 0.3, 1);
      const slideX = (1 - revealAlpha) * 30; // 从右侧滑入
      const baseY = statsStartY + i * statsSpacing;

      ctx.save();
      ctx.globalAlpha = this._alpha * revealAlpha;

      // 半透明卡片背景（深色底，确保在长卷宣纸底色上也可见）
      const cardW = width * 0.55;
      const cardH = 28;
      const cardX = (width - cardW) / 2 + slideX;
      const cardY = baseY - cardH / 2;

      ctx.fillStyle = 'rgba(26,26,26,0.45)';
      this._roundRect(ctx, cardX, cardY, cardW, cardH, 8);
      ctx.fill();

      // 图标
      ctx.fillStyle = 'rgba(255,215,0,0.5)';
      ctx.font = '12px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(item.icon, cardX + 20, baseY);

      // 标签
      ctx.fillStyle = cfg.statsColor;
      ctx.font = '11px serif';
      ctx.textAlign = 'left';
      ctx.fillText(item.label, cardX + 36, baseY);

      // 数值
      ctx.fillStyle = cfg.statValueColor;
      ctx.font = 'bold 16px serif';
      ctx.textAlign = 'right';
      ctx.fillText(item.value, cardX + cardW - 16, baseY);

      ctx.restore();
    }
  }

  /**
   * 渲染里程碑成就——✦前缀金色叙事文字
   */
  _renderMilestones(ctx, width, height, cfg) {
    const revealAlpha = Math.min((this._time - TIMELINE.milestones) / 0.5, 1);

    ctx.save();
    ctx.globalAlpha = this._alpha * revealAlpha;

    const startY = height * 0.72;
    const spacing = 18;

    // "本局新成就" 标签
    ctx.fillStyle = 'rgba(196,149,58,0.5)';
    ctx.font = '10px serif';
    ctx.textAlign = 'center';
    ctx.fillText('— 新里程碑 —', width / 2, startY - 8);

    // 最多显示4条里程碑
    const shown = this._newMilestones.slice(0, 4);
    for (let i = 0; i < shown.length; i++) {
      const m = shown[i];
      const itemTime = TIMELINE.milestones + i * 0.15;
      if (this._time < itemTime) continue;

      const itemAlpha = Math.min((this._time - itemTime) / 0.3, 1);
      ctx.save();
      ctx.globalAlpha = this._alpha * revealAlpha * itemAlpha;

      const y = startY + 6 + i * spacing;

      // 金色✦标记
      ctx.fillStyle = 'rgba(255,215,0,0.7)';
      ctx.font = '11px serif';
      ctx.textAlign = 'center';
      ctx.fillText('✦', width / 2 - 80, y);

      // 里程碑文字
      ctx.fillStyle = 'rgba(196,149,58,0.85)';
      ctx.font = '11px serif';
      ctx.textAlign = 'center';
      ctx.fillText(m.text, width / 2, y);

      ctx.restore();
    }

    // 如果有更多未显示的
    if (this._newMilestones.length > 4) {
      const moreAlpha = Math.min((this._time - (TIMELINE.milestones + 4 * 0.15)) / 0.3, 1);
      if (moreAlpha > 0) {
        ctx.save();
        ctx.globalAlpha = this._alpha * revealAlpha * moreAlpha;
        ctx.fillStyle = 'rgba(196,149,58,0.4)';
        ctx.font = '10px serif';
        ctx.textAlign = 'center';
        ctx.fillText(`...还有 ${this._newMilestones.length - 4} 项`, width / 2, startY + 6 + 4 * spacing);
        ctx.restore();
      }
    }

    ctx.restore();
  }

  /**
   * 渲染成就徽章
   */
  _renderAchievements(ctx, width, height, cfg) {
    const revealAlpha = Math.min((this._time - TIMELINE.achievements) / 0.4, 1);

    ctx.save();
    ctx.globalAlpha = this._alpha * revealAlpha;

    // 成就标签位置动态调整：如果有里程碑，往下挪
    const hasMilestones = this._newMilestones.length > 0;
    const badgeY = hasMilestones ? height * 0.88 : height * 0.76;

    ctx.fillStyle = cfg.statsColor;
    ctx.font = '10px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('— 成就 —', width / 2, badgeY - 14);

    // 成就图标（横排）
    const badgeSpacing = 30;
    const totalW = this._achievements.length * badgeSpacing;
    const startX = (width - totalW) / 2 + badgeSpacing / 2;

    for (let i = 0; i < this._achievements.length; i++) {
      const a = this._achievements[i];
      const x = startX + i * badgeSpacing;

      // 圆形背景
      ctx.fillStyle = 'rgba(255,215,0,0.1)';
      ctx.beginPath();
      ctx.arc(x, badgeY + 4, 12, 0, Math.PI * 2);
      ctx.fill();

      // 图标
      ctx.font = '14px serif';
      ctx.fillStyle = cfg.statValueColor;
      ctx.fillText(a.icon, x, badgeY + 5);

      // 名称
      ctx.font = '8px serif';
      ctx.fillStyle = cfg.statsColor;
      ctx.fillText(a.name, x, badgeY + 22);
    }

    ctx.restore();
  }

  /**
   * 渲染境界提升提示——金色毛笔字浮现
   */
  _renderRealmUp(ctx, width, height, cfg) {
    const revealAlpha = Math.min((this._time - TIMELINE.realmUp) / 0.5, 1);
    // 停留后淡出（显示约2秒）
    const holdEnd = TIMELINE.realmUp + 2.0;
    const fadeOutAlpha = this._time > holdEnd ? Math.max(0, 1 - (this._time - holdEnd) / 0.5) : 1;
    const alpha = this._alpha * revealAlpha * fadeOutAlpha;
    if (alpha <= 0) return;

    const text = REALM_UP_TEXT.replace('{name}', this._realmUpResult.newRealm);

    ctx.save();
    ctx.globalAlpha = alpha;

    // 金色发光背景
    const cy = height * 0.66;

    // 美化：金色水墨旋涡特效图
    drawBgImage(ctx, this._fxRealm, width / 2 - 80, cy - 50, 160, 100, alpha * 0.7);

    const glow = ctx.createRadialGradient(width / 2, cy, 0, width / 2, cy, 80);
    glow.addColorStop(0, 'rgba(196,149,58,0.12)');
    glow.addColorStop(1, 'rgba(196,149,58,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(width / 2, cy, 80, 0, Math.PI * 2);
    ctx.fill();

    // 毛笔字风格文字
    ctx.fillStyle = 'rgba(196,149,58,0.9)';
    ctx.font = '15px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(255,215,0,0.4)';
    ctx.shadowBlur = 8;
    ctx.fillText(text, width / 2, cy);

    ctx.restore();
  }

  /**
   * 渲染存档确认卡片——让用户知道进度已保存
   */
  _renderSaveConfirm(ctx, width, height, cfg) {
    const t = this._time;
    const revealAlpha = Math.min((t - TIMELINE.saveConfirm) / 0.4, 1);

    // 2.5秒后淡出
    const holdEnd = TIMELINE.saveConfirm + 2.5;
    const fadeOutAlpha = t > holdEnd ? Math.max(0, 1 - (t - holdEnd) / 0.5) : 1;
    const alpha = this._alpha * revealAlpha * fadeOutAlpha;
    if (alpha <= 0) return;

    ctx.save();
    ctx.globalAlpha = alpha;

    const text = this._saveName ? `已保存为「${this._saveName}」` : '已保存';
    ctx.fillStyle = 'rgba(196,149,58,0.8)';  // 金色，0.8透明度——能看见！
    ctx.font = '14px serif';                  // 14px，不是10px！
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, width / 2, height * 0.60);

    ctx.restore();
  }

  /**
   * 渲染自动保存提示
   */
  _renderAutoSaveHint(ctx, width, height, cfg) {
    const revealAlpha = Math.min((this._time - TIMELINE.autoSave) / 0.3, 1);
    // 短暂显示后淡出
    const holdEnd = TIMELINE.autoSave + 1.5;
    const fadeOutAlpha = this._time > holdEnd ? Math.max(0, 1 - (this._time - holdEnd) / 0.5) : 1;
    const alpha = this._alpha * revealAlpha * fadeOutAlpha;
    if (alpha <= 0) return;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(245,240,232,0.3)';
    ctx.font = '10px serif';
    ctx.textAlign = 'center';
    ctx.fillText('画卷已自动保存', width / 2, height * 0.92);
    ctx.restore();
  }

  /**
   * 渲染底部双按钮（返回模式选择 + 再来一局）
   */
  _renderReplayButton(ctx, width, height, cfg) {
    const revealAlpha = Math.min((this._time - TIMELINE.button) / 0.3, 1);

    const btnW = width * 0.35;
    const btnH = 44;
    const gap = 16;
    const totalW = btnW * 2 + gap;
    const startX = (width - totalW) / 2;
    const btnY = Math.min(height * 0.88, height - 60);
    const btnR = cfg.buttonRadius;

    // 两个按钮区域
    this._btnAreas = [
      { x: startX, y: btnY, w: btnW, h: btnH, action: 'save_and_menu' },
      { x: startX + btnW + gap, y: btnY, w: btnW, h: btnH, action: 'replay' },
    ];
    // 兼容旧代码可能引用 _btnArea
    this._btnArea = this._btnAreas[1];

    const labels = ['返回墨路', '再来一局'];

    for (let i = 0; i < 2; i++) {
      const area = this._btnAreas[i];
      ctx.save();
      ctx.globalAlpha = this._alpha * revealAlpha;

      // 按钮呼吸发光（保留现有风格）
      const btnGlow = 0.6 + Math.sin(this._time * 2) * 0.15;

      // 底部渐变遮罩条（确保按钮区域有足够对比度）
      if (i === 0) {
        const gradH = 80;
        const gradY = btnY - 16;
        const grad = ctx.createLinearGradient(0, gradY, 0, gradY + gradH);
        grad.addColorStop(0, 'rgba(26,26,26,0)');
        grad.addColorStop(1, 'rgba(26,26,26,0.5)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, gradY, width, gradH);
      }

      // 背景（透明度提高）
      ctx.fillStyle = 'rgba(245,240,232,0.18)';
      this._roundRect(ctx, area.x, area.y, area.w, area.h, btnR);
      ctx.fill();

      // 边框（亮度提高）
      ctx.strokeStyle = 'rgba(245,240,232,0.40)';
      ctx.lineWidth = 1;
      this._roundRect(ctx, area.x, area.y, area.w, area.h, btnR);
      ctx.stroke();

      // 文字（带呼吸发光）
      ctx.globalAlpha = this._alpha * revealAlpha * btnGlow;
      ctx.fillStyle = cfg.buttonTextColor;
      ctx.font = '14px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(labels[i], area.x + area.w / 2, area.y + area.h / 2);

      ctx.restore();
    }
  }

  /**
   * 检查并解锁所有持久化成就
   * 在 commitNarrativeProgress 之后调用（此时 totalScore 等已更新）
   * @returns {array} 新解锁的成就定义对象
   */
  _checkPersistentAchievements() {
    const gamesPlayed = store.getNarrative('gamesPlayed') || 0;
    const totalSpiritCount = store.getTotalSpiritCount();
    const totalScore = store.getNarrative('totalScore') || 0;
    const sGradeCount = store.getNarrative('sGradeCount') || 0;
    const discoveredAllTime = store.getNarrative('discoveredAllTime') || [];
    const unlockedInks = store.getNarrative('unlockedInks') || ['xuan'];
    const realmIndex = store.getInkRealmIndex();

    const newlyUnlocked = [];

    for (const ach of PERSISTENT_ACHIEVEMENTS) {
      if (store.isAchievementUnlocked(ach.id)) continue;

      let unlocked = false;

      // 桥接已有里程碑
      if (ach.unlockId && store.isMilestoneAchieved(ach.unlockId)) {
        unlocked = true;
      }

      // 独立条件检测
      if (ach.id === 'ach_first_loop' && totalSpiritCount >= 1) unlocked = true;
      if (ach.id === 'ach_first_ink' && unlockedInks.length > 1) unlocked = true;
      if (ach.id === 'ach_spirit_5' && discoveredAllTime.length >= 5) unlocked = true;
      if (ach.id === 'ach_spirit_10' && discoveredAllTime.length >= 10) unlocked = true;
      if (ach.id === 'ach_spirit_all' && discoveredAllTime.length >= 15) unlocked = true;
      if (ach.id === 'ach_all_ink' && unlockedInks.length >= 7) unlocked = true;
      if (ach.id === 'ach_spirit_500' && totalSpiritCount >= 500) unlocked = true;
      if (ach.id === 'ach_games_1' && gamesPlayed >= 1) unlocked = true;
      if (ach.id === 'ach_games_10' && gamesPlayed >= 10) unlocked = true;
      if (ach.id === 'ach_games_50' && gamesPlayed >= 50) unlocked = true;

      // 境界检测（使用实际 config 阈值）
      // 御墨行者 = realm index 2 (threshold 500)
      if (ach.id === 'ach_realm_3' && realmIndex >= 2) unlocked = true;
      // 化境墨师 = realm index 4 (threshold 2000)
      if (ach.id === 'ach_realm_4' && realmIndex >= 4) unlocked = true;
      // 墨脉宗师 = realm index 5 (threshold 5000)
      if (ach.id === 'ach_realm_5' && realmIndex >= 5) unlocked = true;
      // 天墨之主 = realm index 7 (threshold 20000)
      if (ach.id === 'ach_realm_7' && realmIndex >= 7) unlocked = true;

      // ★墨灵全收集：rarity=1 的墨灵都已发现
      if (ach.id === 'ach_star1_all') {
        const star1Types = Object.keys(SPIRIT_CONFIG).filter(k => SPIRIT_CONFIG[k].rarity === 1);
        if (star1Types.every(t => discoveredAllTime.includes(t))) unlocked = true;
      }

      if (unlocked) {
        const result = store.unlockAchievement(ach.id);
        if (result) newlyUnlocked.push(ach);
      }
    }

    return newlyUnlocked;
  }

  /**
   * 渲染持久化成就弹窗——金色卡片逐个弹出
   */
  _renderPersistentAchPopup(ctx, width, height, cfg) {
    const achs = this._newPersistentAchievements;
    if (!achs || achs.length === 0) return;

    // 计算当前应该显示哪个成就（每个显示1.8秒）
    const elapsed = this._time - TIMELINE.persistentAch;
    if (elapsed < 0) return;

    const showDuration = 1.8;
    const fadeOutDur = 0.4;
    const idx = Math.floor(elapsed / showDuration);
    if (idx >= achs.length) return;

    const ach = achs[idx];
    const itemElapsed = elapsed - idx * showDuration;
    const revealAlpha = Math.min(itemElapsed / 0.3, 1);
    const holdEnd = showDuration - fadeOutDur;
    const fadeOutAlpha = itemElapsed > holdEnd ? Math.max(0, 1 - (itemElapsed - holdEnd) / fadeOutDur) : 1;
    const alpha = this._alpha * revealAlpha * fadeOutAlpha;
    if (alpha <= 0) return;

    // 弹窗位置（屏幕中上部）
    const cardW = width * 0.72;
    const cardH = 72;
    const cardX = (width - cardW) / 2;
    const cardY = height * 0.06;

    ctx.save();
    ctx.globalAlpha = alpha;

    // 金色光晕
    const glowGrad = ctx.createRadialGradient(width / 2, cardY + cardH / 2, 0, width / 2, cardY + cardH / 2, cardW * 0.6);
    glowGrad.addColorStop(0, 'rgba(196,149,58,0.12)');
    glowGrad.addColorStop(1, 'rgba(196,149,58,0)');
    ctx.fillStyle = glowGrad;
    ctx.beginPath();
    ctx.arc(width / 2, cardY + cardH / 2, cardW * 0.6, 0, Math.PI * 2);
    ctx.fill();

    // 卡片背景
    ctx.fillStyle = 'rgba(30,28,25,0.92)';
    this._roundRect(ctx, cardX, cardY, cardW, cardH, 12);
    ctx.fill();

    // 金色边框
    ctx.strokeStyle = 'rgba(255,215,0,0.4)';
    ctx.lineWidth = 1.5;
    this._roundRect(ctx, cardX, cardY, cardW, cardH, 12);
    ctx.stroke();

    // 成就图标
    const iconSize = 40;
    const iconX = cardX + 16;
    const iconY = cardY + (cardH - iconSize) / 2;
    const img = this._achImages[ach.id];
    if (img && img.complete && img.naturalWidth > 0) {
      ctx.drawImage(img, iconX, iconY, iconSize, iconSize);
    } else {
      // fallback：金色圆
      ctx.fillStyle = 'rgba(255,215,0,0.3)';
      ctx.beginPath();
      ctx.arc(iconX + iconSize / 2, iconY + iconSize / 2, iconSize / 2, 0, Math.PI * 2);
      ctx.fill();
    }

    // "成就解锁" 标签
    ctx.fillStyle = 'rgba(255,215,0,0.6)';
    ctx.font = '10px serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('✦ 成就解锁', iconX + iconSize + 12, cardY + 12);

    // 成就名称（金色）
    ctx.fillStyle = 'rgba(255,215,0,0.9)';
    ctx.font = 'bold 16px serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(ach.name, iconX + iconSize + 12, cardY + 38);

    // 成就描述（淡金色）
    ctx.fillStyle = 'rgba(196,149,58,0.7)';
    ctx.font = '11px serif';
    ctx.textBaseline = 'top';
    ctx.fillText(ach.desc, iconX + iconSize + 12, cardY + 52);

    // 进度指示
    ctx.fillStyle = 'rgba(245,240,232,0.3)';
    ctx.font = '9px serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${idx + 1}/${achs.length}`, cardX + cardW - 12, cardY + 14);

    ctx.restore();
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
   * 渲染墨灵放大弹窗——跃动动画 + 透明图片 + 点击关闭
   * 复用 GuideScene 的跃动动画逻辑
   */
  _renderEnlargedSpirit(ctx, width, height) {
    const spiritType = this._enlargedSpirit;
    const spiritConf = SPIRIT_CONFIG[spiritType];
    if (!spiritConf) return;

    const t = this._enlargedTime;
    const alpha = this._enlargedAlpha;

    // 半透明遮罩
    ctx.save();
    ctx.globalAlpha = alpha * 0.7;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(0, 0, width, height);
    ctx.restore();

    // 弹窗卡片
    const cardW = width * 0.7;
    const cardH = height * 0.4;
    const cardX = (width - cardW) / 2;
    const cardY = (height - cardH) / 2;

    ctx.save();
    ctx.globalAlpha = alpha;

    // 卡片背景
    ctx.fillStyle = 'rgba(30,28,25,0.92)';
    this._roundRect(ctx, cardX, cardY, cardW, cardH, 16);
    ctx.fill();

    // 墨色光晕边框
    const inkColor = this._getInkColor(spiritConf.inkType);
    ctx.strokeStyle = inkColor.replace('0.85', '0.4');
    ctx.lineWidth = 2;
    this._roundRect(ctx, cardX, cardY, cardW, cardH, 16);
    ctx.stroke();

    // 中心墨色光晕
    const glowCX = width / 2;
    const glowCY = cardY + cardH * 0.38;
    const glowR = cardW * 0.3;
    const glowGrad = ctx.createRadialGradient(glowCX, glowCY, 0, glowCX, glowCY, glowR);
    glowGrad.addColorStop(0, inkColor.replace('0.85', '0.10'));
    glowGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glowGrad;
    ctx.beginPath();
    ctx.arc(glowCX, glowCY, glowR, 0, Math.PI * 2);
    ctx.fill();

    // ── 跃动动画：弹跳 + 左右摇摆 + 呼吸缩放 ──
    const bounceDecay = Math.exp(-t * 2.5);
    const bounceFreq = 6;
    const bounceY = Math.abs(Math.sin(t * bounceFreq)) * bounceDecay * 15;
    const swingAngle = Math.sin(t * 2.8) * 0.06 * (1 - Math.min(t * 0.3, 1));
    const breatheScale = 1 + Math.sin(t * 2.0) * 0.03;

    const bigSize = Math.min(cardW * 0.3, cardH * 0.3);
    const bigCX = glowCX;
    const bigCY = glowCY - bounceY;

    ctx.save();
    ctx.translate(bigCX, bigCY);
    ctx.rotate(swingAngle);
    ctx.scale(breatheScale, breatheScale);

    // 绘制透明墨灵大图
    const img = this._spiritImages.get(spiritType);
    if (img && img.complete && img.naturalWidth > 0) {
      ctx.drawImage(img, -bigSize, -bigSize, bigSize * 2, bigSize * 2);
    } else {
      // fallback：墨色大圆
      ctx.fillStyle = inkColor;
      ctx.beginPath();
      ctx.arc(0, 0, bigSize * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // 墨色发光描边
    ctx.strokeStyle = inkColor.replace('0.85', '0.3');
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, bigSize * 0.8, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();

    // 名称
    ctx.fillStyle = 'rgba(245,240,232,0.9)';
    ctx.font = 'bold 18px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(spiritConf.name, width / 2, cardY + cardH * 0.72);

    // 稀有度星星
    ctx.fillStyle = 'rgba(255,215,0,0.7)';
    ctx.font = '13px serif';
    let starStr = '';
    for (let s = 0; s < spiritConf.rarity; s++) starStr += '★';
    for (let s = spiritConf.rarity; s < 4; s++) starStr += '☆';
    ctx.fillText(starStr, width / 2, cardY + cardH * 0.80);

    // 底部提示
    const hintAlpha = 0.3 + Math.sin(this._time * 2) * 0.15;
    ctx.fillStyle = `rgba(245,240,232,${hintAlpha})`;
    ctx.font = '11px serif';
    ctx.fillText('点击任意处关闭', width / 2, cardY + cardH - 14);

    ctx.restore();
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

  onResize(width, height) {
    this._generateDarkPaper();
  }

  exit() {
    super.exit();
    this._paperCanvas = null;
    this._inkScroll.clear();
    this._inkScroll = null;
  }
}
