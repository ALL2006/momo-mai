/**
 * @module FusionLabScene
 * @description 墨灵融合实验室——选择两只墨灵到融合台，播放融合动画后产生新墨灵
 *              布局：顶部导航栏 → 融合台区域(圆环+左右槽) → 墨灵选择网格 → 融合按钮
 *              融合规则：取两只输入的最高稀有度+1，从对应稀有度池中随机选一个
 * @exports FusionLabScene
 * @dependencies Scene, store, config, constants, imageUtils
 * @status complete
 */

import { Scene } from '../core/Scene.js';
import { store } from '../store.js';
import { config } from '../config.js';
import { SPIRIT_CONFIG, SPIRIT_ORDER, INK_CONFIG } from '../constants.js';
import { preloadTransparentSpiritImagesWithCache, getSpiritImage } from '../utils/imageUtils.js';

// ─── 布局常量 ───
const NAV_H = 52;
const TABLE_RADIUS = 62;
const SLOT_RADIUS = 28;
const SLOT_OFFSET_X = 68;
const GRID_COLS = 4;
const GRID_GAP = 8;
const GRID_PAD_X = 16;
const CARD_H = 82;
const FUSION_BTN_H = 44;
const FUSION_BTN_RADIUS = 22;

// ─── 动画时长 ───
const FUSION_TOTAL = 2.2;    // 融合动画总时长（秒）
const PHASE1_END = 0.5;      // 阶段1结束：墨灵飞向中心
const PHASE2_END = 1.5;      // 阶段2结束：墨色旋涡
const PHASE3_END = 2.2;      // 阶段3结束：新墨灵浮现

// ─── 配色 ───
const C = {
  navBg: 'rgba(30,28,25,0.92)',
  navBorder: 'rgba(196,149,58,0.2)',
  navText: 'rgba(245,240,232,0.9)',
  gold: 'rgba(196,149,58,0.85)',
  goldDim: 'rgba(196,149,58,0.4)',
  goldGlow: 'rgba(196,149,58,0.12)',
  body: 'rgba(40,30,20,0.8)',
  bodyLight: 'rgba(40,30,20,0.5)',
  bodyFaint: 'rgba(40,30,20,0.3)',
  cardBg: 'rgba(245,240,232,0.7)',
  cardBorder: 'rgba(26,26,26,0.08)',
  cardSelected: 'rgba(196,149,58,0.55)',
  slotEmpty: 'rgba(26,26,26,0.04)',
  slotBorder: 'rgba(196,149,58,0.25)',
  btnGold: 'rgba(196,149,58,0.85)',
  btnText: 'rgba(245,240,232,0.95)',
  disabledBg: 'rgba(26,26,26,0.06)',
  disabledText: 'rgba(26,26,26,0.3)',
  overlay: 'rgba(30,28,25,0.7)',
};

// ─── 缓动函数 ───
function easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); }
function easeOutBounce(t) {
  if (t < 1 / 2.75) return 7.5625 * t * t;
  if (t < 2 / 2.75) return 7.5625 * (t -= 1.5 / 2.75) * t + 0.75;
  if (t < 2.5 / 2.75) return 7.5625 * (t -= 2.25 / 2.75) * t + 0.9375;
  return 7.5625 * (t -= 2.625 / 2.75) * t + 0.984375;
}
function easeInOutQuad(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }

/**
 * 计算融合结果——取两只输入的最高稀有度+1，从对应稀有度池中随机选
 * @param {string} typeA
 * @param {string} typeB
 * @returns {string} 结果墨灵类型
 */
function calculateFusionResult(typeA, typeB) {
  const confA = SPIRIT_CONFIG[typeA];
  const confB = SPIRIT_CONFIG[typeB];
  if (!confA || !confB) return 'moyu';

  const maxRarity = Math.max(confA.rarity, confB.rarity);
  const resultRarity = Math.min(4, maxRarity + 1);

  // 从对应稀有度池中随机选
  const pool = SPIRIT_ORDER.filter(t => SPIRIT_CONFIG[t].rarity === resultRarity);
  if (pool.length === 0) return typeA; // fallback

  return pool[Math.floor(Math.random() * pool.length)];
}

/**
 * 获取墨灵对应的墨色（用于旋涡渐变）
 */
function getInkColor(inkType) {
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

export class FusionLabScene extends Scene {
  enter() {
    super.enter();

    this._time = 0;
    this._alpha = 0;

    // ─── 融合槽 ───
    this._leftSlot = null;
    this._rightSlot = null;

    // ─── 状态机 ───
    // idle: 可选择墨灵
    // fusing: 播放融合动画
    // result: 展示融合结果
    this._state = 'idle';
    this._fusionTime = 0;
    this._resultType = null;

    // ─── 飞入动画 ───
    this._flyAnims = []; // [{ type, fromX, fromY, toX, toY, progress, target:'left'|'right' }]

    // ─── 粒子 & 飘字 ───
    this._particles = [];
    this._floatTexts = [];

    // ─── 墨灵图片预加载 ───
    this._imagesLoaded = false;
    preloadTransparentSpiritImagesWithCache(SPIRIT_CONFIG).then(() => {
      this._imagesLoaded = true;
    });

    // ─── 可用墨灵列表（有数量的类型） ───
    this._availableSpirits = this._getAvailableSpirits();

    // ─── 碰撞区域 ───
    this._backBtnArea = null;
    this._leftSlotArea = null;
    this._rightSlotArea = null;
    this._spiritCardAreas = [];
    this._fusionBtnArea = null;
    this._resultDismissArea = null;

    // ─── 布局计算 ───
    this._calcLayout();

    // ─── 宣纸纹理 ───
    this._generatePaperTexture();
  }

  /** 获取有数量的墨灵类型列表 */
  _getAvailableSpirits() {
    const counts = store.getNarrative('perSpiritCounts') || {};
    const result = [];
    for (const type of SPIRIT_ORDER) {
      const count = counts[type] || 0;
      if (count > 0) {
        result.push({ type, count, conf: SPIRIT_CONFIG[type] });
      }
    }
    return result;
  }

  /** 计算各区域布局坐标 */
  _calcLayout() {
    const { width, height } = this;

    // 融合台中心
    this._tableCX = width / 2;
    this._tableCY = NAV_H + 18 + TABLE_RADIUS + 20;

    // 左右槽位置
    this._leftX = this._tableCX - SLOT_OFFSET_X;
    this._leftY = this._tableCY;
    this._rightX = this._tableCX + SLOT_OFFSET_X;
    this._rightY = this._tableCY;

    // 墨灵选择网格起始Y
    this._gridStartY = this._tableCY + TABLE_RADIUS + 25;

    // 卡片宽度
    this._cardW = (width - GRID_PAD_X * 2 - GRID_GAP * (GRID_COLS - 1)) / GRID_COLS;

    // 融合按钮
    this._fusionBtnY = height - FUSION_BTN_H - 24;
  }

  // ═══════════════════════════════════════════════
  //  更新
  // ═══════════════════════════════════════════════

  update(dt) {
    this._time += dt;

    // 淡入
    if (this._alpha < 1) {
      this._alpha = Math.min(1, this._alpha + dt * 2.5);
    }

    // ─── 飞入动画更新 ───
    for (let i = this._flyAnims.length - 1; i >= 0; i--) {
      const a = this._flyAnims[i];
      a.progress += dt * 3.5;
      if (a.progress >= 1) {
        a.progress = 1;
        this._flyAnims.splice(i, 1);
      }
    }

    // ─── 融合动画更新 ───
    if (this._state === 'fusing') {
      this._fusionTime += dt;

      // 阶段3开始时生成爆发粒子
      if (this._fusionTime >= PHASE2_END && this._fusionTime - dt < PHASE2_END) {
        this._spawnBurstParticles();
      }

      if (this._fusionTime >= FUSION_TOTAL) {
        this._showResult();
      }
    }

    // ─── 粒子更新 ───
    this._updateParticles(dt);

    // ─── 飘字更新 ───
    this._updateFloatTexts(dt);

    // ─── 输入处理（仅idle状态） ───
    if (this._state === 'idle' && this.input.justPressed) {
      this._handleTap(this.input.x, this.input.y);
    } else if (this._state === 'result' && this.input.justPressed) {
      this._dismissResult();
    }
  }

  /** 处理idle状态下的点击 */
  _handleTap(x, y) {
    // 返回按钮
    if (this._backBtnArea && this._hitTest(x, y, this._backBtnArea)) {
      this._goBack();
      return;
    }

    // 点击左槽 → 清除
    if (this._leftSlotArea && this._hitTest(x, y, this._leftSlotArea) && this._leftSlot) {
      this._leftSlot = null;
      return;
    }

    // 点击右槽 → 清除
    if (this._rightSlotArea && this._hitTest(x, y, this._rightSlotArea) && this._rightSlot) {
      this._rightSlot = null;
      return;
    }

    // 点击墨灵卡片
    for (let i = 0; i < this._spiritCardAreas.length; i++) {
      const area = this._spiritCardAreas[i];
      if (this._hitTest(x, y, area)) {
        this._selectSpirit(area.type, area.cx, area.cy);
        return;
      }
    }

    // 点击融合按钮
    if (this._fusionBtnArea && this._hitTest(x, y, this._fusionBtnArea)) {
      if (this._leftSlot && this._rightSlot) {
        this._startFusion();
      }
      return;
    }
  }

  /** 选择一只墨灵放入槽位 */
  _selectSpirit(type, fromX, fromY) {
    // 不能选择与已有槽位相同类型
    if (this._leftSlot === type || this._rightSlot === type) return;

    // 检查数量是否足够（至少1只可用）
    const counts = store.getNarrative('perSpiritCounts') || {};
    let available = counts[type] || 0;
    // 如果已经在另一个槽里，可用数量-1
    if (this._leftSlot === type) available--;
    if (this._rightSlot === type) available--;
    if (available <= 0) return;

    if (!this._leftSlot) {
      // 放入左槽
      this._leftSlot = type;
      this._flyAnims.push({
        type, fromX, fromY,
        toX: this._leftX, toY: this._leftY,
        progress: 0, target: 'left',
      });
    } else if (!this._rightSlot) {
      // 放入右槽
      this._rightSlot = type;
      this._flyAnims.push({
        type, fromX, fromY,
        toX: this._rightX, toY: this._rightY,
        progress: 0, target: 'right',
      });
    }
    // 两个槽都满了则忽略
  }

  /** 开始融合动画 */
  _startFusion() {
    if (!this._leftSlot || !this._rightSlot) return;
    this._state = 'fusing';
    this._fusionTime = 0;
    this._resultType = calculateFusionResult(this._leftSlot, this._rightSlot);
  }

  /** 融合动画结束，展示结果 */
  _showResult() {
    this._state = 'result';

    // 更新Store
    const counts = store.getNarrative('perSpiritCounts') || {};
    counts[this._leftSlot] = Math.max(0, (counts[this._leftSlot] || 0) - 1);
    counts[this._rightSlot] = Math.max(0, (counts[this._rightSlot] || 0) - 1);
    counts[this._resultType] = (counts[this._resultType] || 0) + 1;

    // 更新发现列表
    const discovered = store.getNarrative('discoveredAllTime') || [];
    if (!discovered.includes(this._resultType)) {
      discovered.push(this._resultType);
    }

    // 增加融合计数（同时触发 _save）
    store.addFusionCountTotal(1);

    // 刷新可用墨灵列表
    this._availableSpirits = this._getAvailableSpirits();
  }

  /** 关闭结果卡片，回到idle */
  _dismissResult() {
    // 点击任意处关闭（如果有dismiss区域则只在区域内关闭）
    if (this._resultDismissArea && !this._hitTest(this.input.x, this.input.y, this._resultDismissArea)) {
      return; // 只在按钮区域内点击才关闭
    }

    this._leftSlot = null;
    this._rightSlot = null;
    this._resultType = null;
    this._state = 'idle';
    this._fusionTime = 0;
    this._particles = [];
  }

  /** 返回主菜单 */
  _goBack() {
    import('./MenuScene.js').then(({ MenuScene }) => {
      this.game.sceneManager.change(MenuScene);
    });
  }

  // ═══════════════════════════════════════════════
  //  粒子 & 飘字
  // ═══════════════════════════════════════════════

  /** 生成融合爆发粒子 */
  _spawnBurstParticles() {
    const cx = this._tableCX;
    const cy = this._tableCY;
    const resultConf = SPIRIT_CONFIG[this._resultType];
    const baseColor = resultConf ? getInkColor(resultConf.inkType) : 'rgba(196,149,58,0.8)';

    for (let i = 0; i < 16; i++) {
      const angle = (Math.PI * 2 / 16) * i + (Math.random() - 0.5) * 0.4;
      const speed = 60 + Math.random() * 80;
      this._particles.push({
        x: cx, y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.6 + Math.random() * 0.4,
        maxLife: 1.0,
        radius: 2 + Math.random() * 3,
        color: i % 2 === 0 ? baseColor : 'rgba(196,149,58,0.7)',
      });
    }
  }

  /** 更新粒子 */
  _updateParticles(dt) {
    for (let i = this._particles.length - 1; i >= 0; i--) {
      const p = this._particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 60 * dt; // 重力
      p.vx *= 0.98;
      p.life -= dt;
      if (p.life <= 0) this._particles.splice(i, 1);
    }
  }

  /** 更新飘字 */
  _updateFloatTexts(dt) {
    for (let i = this._floatTexts.length - 1; i >= 0; i--) {
      const ft = this._floatTexts[i];
      ft.y += ft.vy * dt;
      ft.life -= dt;
      ft.alpha = Math.max(0, ft.life);
      if (ft.life <= 0) this._floatTexts.splice(i, 1);
    }
  }

  // ═══════════════════════════════════════════════
  //  渲染
  // ═══════════════════════════════════════════════

  render(ctx) {
    const { width, height } = this;

    ctx.save();
    ctx.globalAlpha = this._alpha;

    // 宣纸背景
    if (this._paperCanvas) {
      ctx.drawImage(this._paperCanvas, 0, 0);
    } else {
      ctx.fillStyle = config.canvas.bgColor;
      ctx.fillRect(0, 0, width, height);
    }

    // 顶部导航栏
    this._renderNav(ctx, width);

    // 融合台区域
    this._renderFusionTable(ctx);

    // 墨灵选择网格
    this._renderSpiritGrid(ctx, width, height);

    // 融合按钮
    this._renderFusionButton(ctx, width);

    // 融合动画叠加层
    if (this._state === 'fusing') {
      this._renderFusionAnim(ctx, width, height);
    }

    // 融合结果卡片
    if (this._state === 'result') {
      this._renderResultCard(ctx, width, height);
    }

    // 粒子
    this._renderParticles(ctx);

    // 飘字
    this._renderFloatTexts(ctx);

    // 墨灵不足提示
    if (this._state === 'idle' && this._availableSpirits.length < 2) {
      this._renderNoSpiritsHint(ctx, width, height);
    }

    ctx.restore();
  }

  // ─── 顶部导航栏 ───

  _renderNav(ctx, width) {
    // 导航背景
    ctx.fillStyle = C.navBg;
    ctx.fillRect(0, 0, width, NAV_H);

    // 底部金线
    ctx.strokeStyle = C.navBorder;
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(0, NAV_H);
    ctx.lineTo(width, NAV_H);
    ctx.stroke();

    // 返回按钮
    const backX = 20;
    const backCY = NAV_H / 2;
    this._backBtnArea = { x: backX - 8, y: backCY - 18, w: 36, h: 36 };
    ctx.fillStyle = C.navText;
    ctx.font = '20px serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('←', backX, backCY);

    // 标题
    ctx.fillStyle = C.navText;
    ctx.font = 'bold 17px serif';
    ctx.textAlign = 'center';
    ctx.fillText('融合实验室', width / 2, NAV_H / 2);

    // 墨灵库存总数
    const totalSpirits = this._availableSpirits.reduce((s, sp) => s + sp.count, 0);
    const countText = `✦${totalSpirits}`;
    ctx.fillStyle = C.gold;
    ctx.font = '13px serif';
    ctx.textAlign = 'right';
    ctx.fillText(countText, width - 16, NAV_H / 2);
  }

  // ─── 融合台区域 ───

  _renderFusionTable(ctx) {
    const cx = this._tableCX;
    const cy = this._tableCY;

    // ── 外圈金色光晕 ──
    const glowR = TABLE_RADIUS + 12;
    const outerGlow = ctx.createRadialGradient(cx, cy, TABLE_RADIUS * 0.5, cx, cy, glowR);
    outerGlow.addColorStop(0, 'rgba(196,149,58,0.08)');
    outerGlow.addColorStop(0.7, 'rgba(196,149,58,0.03)');
    outerGlow.addColorStop(1, 'rgba(196,149,58,0)');
    ctx.fillStyle = outerGlow;
    ctx.beginPath();
    ctx.arc(cx, cy, glowR, 0, Math.PI * 2);
    ctx.fill();

    // ── 融合台圆环 ──
    ctx.strokeStyle = 'rgba(196,149,58,0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, TABLE_RADIUS, 0, Math.PI * 2);
    ctx.stroke();

    // 内部淡金填充
    const innerGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, TABLE_RADIUS);
    innerGrad.addColorStop(0, 'rgba(196,149,58,0.06)');
    innerGrad.addColorStop(1, 'rgba(196,149,58,0.02)');
    ctx.fillStyle = innerGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, TABLE_RADIUS, 0, Math.PI * 2);
    ctx.fill();

    // 中心太极连线（装饰）
    ctx.strokeStyle = 'rgba(196,149,58,0.12)';
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(this._leftX, this._leftY);
    ctx.lineTo(this._rightX, this._rightY);
    ctx.stroke();

    // ── 左槽 ──
    this._renderSlot(ctx, this._leftX, this._leftY, this._leftSlot, 'left');

    // ── 右槽 ──
    this._renderSlot(ctx, this._rightX, this._rightY, this._rightSlot, 'right');

    // ── 飞入动画中的墨灵 ──
    for (const a of this._flyAnims) {
      const p = easeOutCubic(Math.min(a.progress, 1));
      const ax = a.fromX + (a.toX - a.fromX) * p;
      const ay = a.fromY + (a.toY - a.fromY) * p;
      const scale = 1 - p * 0.3; // 飞入时缩小
      this._renderSpiritInSlot(ctx, ax, ay, a.type, scale, 1 - p * 0.2);
    }
  }

  /** 渲染一个融合槽 */
  _renderSlot(ctx, x, y, spiritType, side) {
    // 碰撞区域
    if (side === 'left') {
      this._leftSlotArea = { x: x - SLOT_RADIUS, y: y - SLOT_RADIUS, w: SLOT_RADIUS * 2, h: SLOT_RADIUS * 2 };
    } else {
      this._rightSlotArea = { x: x - SLOT_RADIUS, y: y - SLOT_RADIUS, w: SLOT_RADIUS * 2, h: SLOT_RADIUS * 2 };
    }

    if (spiritType) {
      // 有墨灵——绘制墨灵图片
      this._renderSpiritInSlot(ctx, x, y, spiritType, 1, 1);
    } else {
      // 空槽——虚线圆 + "+" 提示
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = C.slotBorder;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(x, y, SLOT_RADIUS, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = C.bodyFaint;
      ctx.font = '20px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('+', x, y);
    }
  }

  /** 在槽位中绘制墨灵图片 */
  _renderSpiritInSlot(ctx, x, y, type, scale, alpha) {
    const conf = SPIRIT_CONFIG[type];
    if (!conf) return;

    ctx.save();
    ctx.globalAlpha = alpha;

    if (scale !== 1) {
      ctx.translate(x, y);
      ctx.scale(scale, scale);
      ctx.translate(-x, -y);
    }

    // 墨色光晕底圈
    const inkColor = getInkColor(conf.inkType);
    const glowR = SLOT_RADIUS * 0.9;
    const glow = ctx.createRadialGradient(x, y, glowR * 0.2, x, y, glowR);
    glow.addColorStop(0, inkColor.replace('0.85', '0.18'));
    glow.addColorStop(0.7, inkColor.replace('0.85', '0.06'));
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, glowR, 0, Math.PI * 2);
    ctx.fill();

    // 透明墨灵图片
    const img = getSpiritImage(type);
    const imgSize = SLOT_RADIUS * 1.6;
    if (img && img.complete && img.naturalWidth > 0) {
      ctx.drawImage(img, x - imgSize / 2, y - imgSize / 2, imgSize, imgSize);
    } else {
      // fallback: 墨色圆 + 首字
      ctx.fillStyle = inkColor;
      ctx.beginPath();
      ctx.arc(x, y, SLOT_RADIUS * 0.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(245,240,232,0.8)';
      ctx.font = `bold ${Math.floor(SLOT_RADIUS * 0.6)}px serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(conf.name.charAt(0), x, y + 1);
    }

    ctx.restore();
  }

  // ─── 墨灵选择网格 ───

  _renderSpiritGrid(ctx, width, height) {
    const startY = this._gridStartY;
    const cardW = this._cardW;
    const spirits = this._availableSpirits;

    // 区域标题
    ctx.fillStyle = C.bodyLight;
    ctx.font = '12px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('选择墨灵', width / 2, startY - 16);

    this._spiritCardAreas = [];

    for (let i = 0; i < spirits.length; i++) {
      const sp = spirits[i];
      const col = i % GRID_COLS;
      const row = Math.floor(i / GRID_COLS);
      const cardX = GRID_PAD_X + col * (cardW + GRID_GAP);
      const cardY = startY + row * (CARD_H + GRID_GAP);

      // 跳过超出屏幕的卡片
      if (cardY + CARD_H > this._fusionBtnY - 10) continue;

      const cardCX = cardX + cardW / 2;
      const cardCY = cardY + CARD_H / 2;

      // 是否已在槽位中
      const inSlot = (sp.type === this._leftSlot || sp.type === this._rightSlot);

      // 缓存碰撞区域
      this._spiritCardAreas.push({
        x: cardX, y: cardY, w: cardW, h: CARD_H,
        type: sp.type, cx: cardCX, cy: cardCY,
      });

      ctx.save();

      // 卡片背景
      ctx.fillStyle = inSlot ? 'rgba(196,149,58,0.1)' : C.cardBg;
      ctx.beginPath();
      this._roundedRect(ctx, cardX, cardY, cardW, CARD_H, 8);
      ctx.fill();

      // 卡片边框
      ctx.strokeStyle = inSlot ? C.cardSelected : C.cardBorder;
      ctx.lineWidth = inSlot ? 1.5 : 0.5;
      ctx.beginPath();
      this._roundedRect(ctx, cardX, cardY, cardW, CARD_H, 8);
      ctx.stroke();

      // 墨灵图片
      const img = getSpiritImage(sp.type);
      const imgSize = cardW * 0.6;
      const imgCX = cardCX;
      const imgCY = cardY + 28;

      if (img && img.complete && img.naturalWidth > 0) {
        ctx.globalAlpha = inSlot ? 0.4 : 1;
        ctx.drawImage(img, imgCX - imgSize / 2, imgCY - imgSize / 2, imgSize, imgSize);
      } else {
        // fallback
        const conf = sp.conf;
        const inkColor = getInkColor(conf.inkType);
        ctx.fillStyle = inkColor;
        ctx.globalAlpha = inSlot ? 0.3 : 0.7;
        ctx.beginPath();
        ctx.arc(imgCX, imgCY, imgSize * 0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(245,240,232,0.8)';
        ctx.font = `bold ${Math.floor(imgSize * 0.3)}px serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(conf.name.charAt(0), imgCX, imgCY + 1);
      }

      ctx.globalAlpha = inSlot ? 0.4 : 1;

      // 墨灵名称
      ctx.fillStyle = C.body;
      ctx.font = '11px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(sp.conf.name, cardCX, cardY + 54);

      // 数量角标
      const countText = `×${sp.count}`;
      ctx.fillStyle = C.goldDim;
      ctx.font = '10px serif';
      ctx.fillText(countText, cardCX, cardY + 68);

      ctx.restore();
    }
  }

  // ─── 融合按钮 ───

  _renderFusionButton(ctx, width) {
    const bothFilled = this._leftSlot && this._rightSlot;
    const btnW = width * 0.6;
    const btnX = (width - btnW) / 2;
    const btnY = this._fusionBtnY;

    this._fusionBtnArea = { x: btnX, y: btnY, w: btnW, h: FUSION_BTN_H };

    ctx.save();

    if (bothFilled && this._state === 'idle') {
      // 可融合——金色按钮 + 呼吸发光
      const pulse = 0.9 + Math.sin(this._time * 3) * 0.1;

      // 发光
      ctx.shadowColor = 'rgba(196,149,58,0.3)';
      ctx.shadowBlur = 8 * pulse;

      ctx.fillStyle = C.btnGold;
      ctx.globalAlpha = pulse;
      ctx.beginPath();
      this._roundedRect(ctx, btnX, btnY, btnW, FUSION_BTN_H, FUSION_BTN_RADIUS);
      ctx.fill();

      ctx.shadowBlur = 0;

      ctx.fillStyle = C.btnText;
      ctx.globalAlpha = 1;
      ctx.font = 'bold 16px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('融 合', btnX + btnW / 2, btnY + FUSION_BTN_H / 2);
    } else {
      // 不可融合——灰色按钮
      ctx.fillStyle = C.disabledBg;
      ctx.beginPath();
      this._roundedRect(ctx, btnX, btnY, btnW, FUSION_BTN_H, FUSION_BTN_RADIUS);
      ctx.fill();

      ctx.fillStyle = C.disabledText;
      ctx.font = '14px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      if (!this._leftSlot && !this._rightSlot) {
        ctx.fillText('选择两只墨灵', btnX + btnW / 2, btnY + FUSION_BTN_H / 2);
      } else if (!this._rightSlot) {
        ctx.fillText('再选一只墨灵', btnX + btnW / 2, btnY + FUSION_BTN_H / 2);
      } else {
        ctx.fillText('选择两只墨灵', btnX + btnW / 2, btnY + FUSION_BTN_H / 2);
      }
    }

    ctx.restore();
  }

  // ─── 融合动画叠加层 ───

  _renderFusionAnim(ctx, width, height) {
    const t = this._fusionTime;
    const cx = this._tableCX;
    const cy = this._tableCY;

    ctx.save();

    // 半透明遮罩
    ctx.fillStyle = 'rgba(30,28,25,0.5)';
    ctx.fillRect(0, 0, width, height);

    // ── 阶段1：两只墨灵飞向中心 ──
    if (t < PHASE1_END) {
      const p = easeInOutQuad(t / PHASE1_END);

      // 左槽墨灵飞向中心
      const leftConf = SPIRIT_CONFIG[this._leftSlot];
      if (leftConf) {
        const lx = this._leftX + (cx - this._leftX) * p;
        const ly = this._leftY + (cy - this._leftY) * p;
        const lScale = 1 - p * 0.5;
        this._renderSpiritInSlot(ctx, lx, ly, this._leftSlot, lScale, 1 - p * 0.3);
      }

      // 右槽墨灵飞向中心
      const rightConf = SPIRIT_CONFIG[this._rightSlot];
      if (rightConf) {
        const rx = this._rightX + (cx - this._rightX) * p;
        const ry = this._rightY + (cy - this._rightY) * p;
        const rScale = 1 - p * 0.5;
        this._renderSpiritInSlot(ctx, rx, ry, this._rightSlot, rScale, 1 - p * 0.3);
      }
    }

    // ── 阶段2：墨色旋涡 ──
    if (t >= PHASE1_END && t < PHASE3_END) {
      const phase2Progress = Math.min(1, (t - PHASE1_END) / (PHASE2_END - PHASE1_END));
      const phase3Progress = t >= PHASE2_END ? (t - PHASE2_END) / (PHASE3_END - PHASE2_END) : 0;

      const leftConf = SPIRIT_CONFIG[this._leftSlot];
      const rightConf = SPIRIT_CONFIG[this._rightSlot];
      const colorA = leftConf ? getInkColor(leftConf.inkType) : 'rgba(26,26,26,0.8)';
      const colorB = rightConf ? getInkColor(rightConf.inkType) : 'rgba(196,149,58,0.8)';

      // 旋转角度
      const angle = t * 4;

      // 旋涡半径（先扩大再缩小）
      let vortexR;
      if (t < PHASE2_END) {
        vortexR = 10 + phase2Progress * 45;
      } else {
        vortexR = 55 - phase3Progress * 40;
      }
      vortexR = Math.max(5, vortexR);

      // 旋涡透明度
      const vortexAlpha = t < PHASE2_END
        ? Math.min(1, phase2Progress * 2)
        : Math.max(0, 1 - phase3Progress * 1.5);

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);

      // 墨色A扇区
      ctx.globalAlpha = vortexAlpha * 0.6;
      const gradA = ctx.createRadialGradient(0, 0, 0, 0, 0, vortexR);
      gradA.addColorStop(0, colorA.replace('0.85', '0.7'));
      gradA.addColorStop(0.5, colorA.replace('0.85', '0.3'));
      gradA.addColorStop(1, colorA.replace('0.85', '0'));
      ctx.fillStyle = gradA;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, vortexR, 0, Math.PI);
      ctx.fill();

      // 墨色B扇区
      const gradB = ctx.createRadialGradient(0, 0, 0, 0, 0, vortexR);
      gradB.addColorStop(0, colorB.replace('0.85', '0.7'));
      gradB.addColorStop(0.5, colorB.replace('0.85', '0.3'));
      gradB.addColorStop(1, colorB.replace('0.85', '0'));
      ctx.fillStyle = gradB;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, vortexR, Math.PI, Math.PI * 2);
      ctx.fill();

      // 中心亮光
      ctx.globalAlpha = vortexAlpha * 0.5;
      const centerGlow = ctx.createRadialGradient(0, 0, 0, 0, 0, vortexR * 0.3);
      centerGlow.addColorStop(0, 'rgba(255,255,255,0.6)');
      centerGlow.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = centerGlow;
      ctx.beginPath();
      ctx.arc(0, 0, vortexR * 0.3, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();

      // ── 阶段3：新墨灵浮现 ──
      if (t >= PHASE2_END && this._resultType) {
        const appearP = easeOutBounce(Math.min(1, phase3Progress));
        const resultScale = appearP;
        const resultAlpha = Math.min(1, phase3Progress * 3);

        // 光芒爆发
        if (phase3Progress < 0.3) {
          const burstR = 30 + phase3Progress * 150;
          const burstAlpha = Math.max(0, 1 - phase3Progress * 4);
          ctx.globalAlpha = burstAlpha * 0.3;
          const burstGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, burstR);
          burstGrad.addColorStop(0, 'rgba(255,215,0,0.4)');
          burstGrad.addColorStop(0.5, 'rgba(196,149,58,0.15)');
          burstGrad.addColorStop(1, 'rgba(196,149,58,0)');
          ctx.fillStyle = burstGrad;
          ctx.beginPath();
          ctx.arc(cx, cy, burstR, 0, Math.PI * 2);
          ctx.fill();
        }

        // 新墨灵图片
        this._renderSpiritInSlot(ctx, cx, cy, this._resultType, resultScale, resultAlpha);
      }
    }

    ctx.restore();
  }

  // ─── 融合结果卡片 ───

  _renderResultCard(ctx, width, height) {
    const resultConf = SPIRIT_CONFIG[this._resultType];
    if (!resultConf) return;

    // 深色遮罩
    ctx.fillStyle = C.overlay;
    ctx.fillRect(0, 0, width, height);

    // 卡片
    const cardW = width * 0.7;
    const cardH = 300;
    const cardX = (width - cardW) / 2;
    const cardY = (height - cardH) / 2 - 30;

    // 卡片背景
    ctx.fillStyle = 'rgba(245,240,232,0.97)';
    ctx.beginPath();
    this._roundedRect(ctx, cardX, cardY, cardW, cardH, 16);
    ctx.fill();

    // 金色边框
    ctx.strokeStyle = 'rgba(196,149,58,0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    this._roundedRect(ctx, cardX, cardY, cardW, cardH, 16);
    ctx.stroke();

    // 顶部装饰线
    ctx.strokeStyle = 'rgba(196,149,58,0.2)';
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(cardX + 30, cardY + 8);
    ctx.lineTo(cardX + cardW - 30, cardY + 8);
    ctx.stroke();

    // 标题
    ctx.fillStyle = C.bodyLight;
    ctx.font = '13px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('融合完成', width / 2, cardY + 16);

    // 墨灵图片
    const imgCX = width / 2;
    const imgCY = cardY + 90;
    const imgSize = 90;

    // 光晕
    const inkColor = getInkColor(resultConf.inkType);
    const glow = ctx.createRadialGradient(imgCX, imgCY, imgSize * 0.2, imgCX, imgCY, imgSize * 0.6);
    glow.addColorStop(0, inkColor.replace('0.85', '0.2'));
    glow.addColorStop(0.7, inkColor.replace('0.85', '0.06'));
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(imgCX, imgCY, imgSize * 0.6, 0, Math.PI * 2);
    ctx.fill();

    const img = getSpiritImage(this._resultType);
    if (img && img.complete && img.naturalWidth > 0) {
      ctx.drawImage(img, imgCX - imgSize / 2, imgCY - imgSize / 2, imgSize, imgSize);
    } else {
      ctx.fillStyle = inkColor;
      ctx.beginPath();
      ctx.arc(imgCX, imgCY, imgSize * 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(245,240,232,0.8)';
      ctx.font = `bold ${Math.floor(imgSize * 0.25)}px serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(resultConf.name.charAt(0), imgCX, imgCY + 1);
    }

    // 墨灵名称
    ctx.fillStyle = C.body;
    ctx.font = 'bold 22px serif';
    ctx.textAlign = 'center';
    ctx.fillText(resultConf.name, width / 2, cardY + 148);

    // 稀有度星星
    const stars = '★'.repeat(resultConf.rarity) + '☆'.repeat(Math.max(0, 4 - resultConf.rarity));
    ctx.fillStyle = C.gold;
    ctx.font = '16px serif';
    ctx.fillText(stars, width / 2, cardY + 178);

    // 墨色类型
    const inkConf = INK_CONFIG[resultConf.inkType];
    if (inkConf) {
      ctx.fillStyle = C.bodyLight;
      ctx.font = '12px serif';
      ctx.fillText(inkConf.name, width / 2, cardY + 204);
    }

    // 继续融合按钮
    const btnW = cardW * 0.65;
    const btnH = 40;
    const btnX = (width - btnW) / 2;
    const btnY = cardY + cardH - btnH - 20;
    this._resultDismissArea = { x: btnX, y: btnY, w: btnW, h: btnH };

    ctx.fillStyle = C.btnGold;
    ctx.beginPath();
    this._roundedRect(ctx, btnX, btnY, btnW, btnH, btnH / 2);
    ctx.fill();

    ctx.fillStyle = C.btnText;
    ctx.font = 'bold 14px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('继续融合', btnX + btnW / 2, btnY + btnH / 2);
  }

  // ─── 墨灵不足提示 ───

  _renderNoSpiritsHint(ctx, width, height) {
    const cy = this._tableCY;
    ctx.save();
    ctx.fillStyle = C.bodyLight;
    ctx.font = '14px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (this._availableSpirits.length === 0) {
      ctx.fillText('尚无墨灵可融合', width / 2, cy + TABLE_RADIUS + 60);
      ctx.fillStyle = C.bodyFaint;
      ctx.font = '12px serif';
      ctx.fillText('去画几笔，收集墨灵吧', width / 2, cy + TABLE_RADIUS + 82);
    } else {
      ctx.fillText('需要至少两种不同的墨灵', width / 2, cy + TABLE_RADIUS + 60);
    }
    ctx.restore();
  }

  // ─── 粒子渲染 ───

  _renderParticles(ctx) {
    ctx.save();
    for (const p of this._particles) {
      const a = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius * a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // ─── 飘字渲染 ───

  _renderFloatTexts(ctx) {
    ctx.save();
    for (const ft of this._floatTexts) {
      ctx.globalAlpha = ft.alpha;
      ctx.fillStyle = 'rgba(255,215,0,0.9)';
      ctx.shadowColor = 'rgba(255,215,0,0.5)';
      ctx.shadowBlur = 6;
      ctx.font = 'bold 18px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.restore();
  }

  // ═══════════════════════════════════════════════
  //  工具方法
  // ═══════════════════════════════════════════════

  /** 矩形区域碰撞检测 */
  _hitTest(x, y, area) {
    return x >= area.x && x <= area.x + area.w &&
           y >= area.y && y <= area.y + area.h;
  }

  /** 圆角矩形路径 */
  _roundedRect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.arcTo(x + w, y, x + w, y + r, r);
    ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
    ctx.lineTo(x + r, y + h);
    ctx.arcTo(x, y + h, x, y + h - r, r);
    ctx.arcTo(x, y, x + r, y, r);
    ctx.closePath();
  }

  /** 生成宣纸纹理（离屏Canvas） */
  _generatePaperTexture() {
    const w = Math.ceil(this.width);
    const h = Math.ceil(this.height);

    this._paperCanvas = document.createElement('canvas');
    this._paperCanvas.width = w;
    this._paperCanvas.height = h;

    const pctx = this._paperCanvas.getContext('2d');
    pctx.fillStyle = config.paper.baseColor;
    pctx.fillRect(0, 0, w, h);

    const imageData = pctx.getImageData(0, 0, w, h);
    const data = imageData.data;
    const strength = config.paper.noiseStrength;
    for (let i = 0; i < data.length; i += 4) {
      const noise = (Math.random() - 0.5) * strength;
      data[i] = Math.min(255, Math.max(0, data[i] + noise));
      data[i + 1] = Math.min(255, Math.max(0, data[i + 1] + noise));
      data[i + 2] = Math.min(255, Math.max(0, data[i + 2] + noise));
    }
    pctx.putImageData(imageData, 0, 0);
  }

  /** 窗口大小变化时重新计算布局 */
  onResize(width, height) {
    this._calcLayout();
    this._generatePaperTexture();
  }

  /** 退出场景，清理资源 */
  exit() {
    super.exit();
    this._paperCanvas = null;
    this._particles = [];
    this._floatTexts = [];
    this._flyAnims = [];
  }
}
