/**
 * @module SummonScene
 * @description 墨灵召唤仪式——画符祈灵，召唤随机墨灵
 *              用户消耗3墨脉在法阵上画符文，完成后随机召唤一只墨灵
 *              本质是抽卡系统，包装成水墨风祈灵仪式
 * @exports SummonScene
 * @dependencies Scene, store, config, constants
 * @status complete
 */

import { Scene } from '../core/Scene.js';
import { store } from '../store.js';
import { config } from '../config.js';
import { SPIRIT_CONFIG, SPIRIT_ORDER, INK_CONFIG } from '../constants.js';
import { getSpiritImage } from '../utils/imageUtils.js';

/** 场景状态枚举 */
const STATE = {
  /** 等待画符（初始状态） */
  IDLE: 'idle',
  /** 正在画符 */
  DRAWING: 'drawing',
  /** 召唤动画播放中 */
  SUMMONING: 'summoning',
  /** 展示结果 */
  RESULT: 'result',
};

/** 召唤历史记录的 localStorage key */
const SUMMON_HISTORY_KEY = 'summon_history';

export class SummonScene extends Scene {
  enter() {
    super.enter();
    /** 全局时间 */
    this._time = 0;
    /** 当前状态 */
    this._state = STATE.IDLE;
    /** 墨脉余额（缓存，避免每帧读store） */
    this._momaiBalance = store.getMomaiBalance();
    /** 连续未出高稀有度计数（保底用） */
    this._pityCount = this._loadPityCount();

    // ─── 法阵区域 ───
    /** 法阵中心X */
    this._circleCX = this.width / 2;
    /** 法阵中心Y */
    this._circleCY = this.height * 0.42;
    /** 法阵半径 */
    this._circleR = Math.min(this.width, this.height) * 0.22;

    // ─── 画符路径 ───
    /** 笔画路径点 [{x, y, time}] */
    this._strokePoints = [];
    /** 笔画是否完成（用户松手后） */
    this._strokeDone = false;

    // ─── 法阵动画 ───
    /** 法阵旋转角度 */
    this._circleAngle = 0;
    /** 法阵发光强度（0~1） */
    this._circleGlow = 0;
    /** 光点粒子 */
    this._circleParticles = [];
    for (let i = 0; i < 20; i++) {
      this._circleParticles.push(this._createCircleParticle());
    }

    // ─── 召唤动画 ───
    /** 召唤动画进度（0~1） */
    this._summonProgress = 0;
    /** 召唤动画持续时间 */
    this._summonDuration = config.summon?.animDuration || 3.0;
    /** 粒子爆发列表 [{x, y, vx, vy, life, maxLife, r, color}] */
    this._burstParticles = [];
    /** 笔画消散粒子 */
    this._dissolveParticles = [];
    /** 全屏闪光强度 */
    this._flashAlpha = 0;

    // ─── 结果展示 ───
    /** 召唤到的墨灵类型 */
    this._resultType = null;
    /** 结果缩放动画进度 */
    this._resultScale = 0;
    /** 结果弹跳偏移 */
    this._resultBounce = 0;
    /** 金色粒子雨（★★★★专用） */
    this._goldRainParticles = [];

    // ─── 历史记录 ───
    this._history = this._loadHistory();

    // ─── 返回按钮区域 ───
    this._backBtnArea = null;
    /** 确认按钮区域（结果展示时） */
    this._confirmBtnArea = null;

    // ─── 状态提示文字 ───
    this._statusText = this._momaiBalance >= (config.summon?.cost || 3)
      ? '消耗3墨脉，画下符文召唤墨灵'
      : '墨脉不足，需要3墨脉';
  }

  update(dt) {
    this._time += dt;

    // ─── 法阵旋转（始终转） ───
    const rotSpeed = this._state === STATE.SUMMONING ? 3.0 : 0.3;
    this._circleAngle += rotSpeed * dt;

    // ─── 法阵发光 ───
    const targetGlow = this._state === STATE.SUMMONING ? 1.0
      : this._state === STATE.DRAWING ? 0.5 : 0.2;
    this._circleGlow += (targetGlow - this._circleGlow) * dt * 3;

    // ─── 光点粒子更新 ───
    for (const p of this._circleParticles) {
      p.life -= dt;
      if (p.life <= 0) {
        Object.assign(p, this._createCircleParticle());
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    // ─── 状态逻辑 ───
    switch (this._state) {
      case STATE.IDLE:
        this._updateIdle(dt);
        break;
      case STATE.DRAWING:
        this._updateDrawing(dt);
        break;
      case STATE.SUMMONING:
        this._updateSummoning(dt);
        break;
      case STATE.RESULT:
        this._updateResult(dt);
        break;
    }

    // ─── 粒子更新 ───
    this._updateBurstParticles(dt);
    this._updateDissolveParticles(dt);
    this._updateGoldRain(dt);
  }

  // ════════════════════════════════════
  //  状态更新
  // ════════════════════════════════════

  /** 空闲状态：等待用户开始画符 */
  _updateIdle(dt) {
    if (this.input.justPressed && !this._transitioning) {
      // 检测返回按钮
      if (this._backBtnArea && this._hitTest(this.input.x, this.input.y, this._backBtnArea)) {
        this._goBack();
        return;
      }

      // 检查墨脉
      if (this._momaiBalance < (config.summon?.cost || 3)) return;

      // 检查是否在法阵区域内
      const dx = this.input.x - this._circleCX;
      const dy = this.input.y - this._circleCY;
      if (dx * dx + dy * dy <= this._circleR * this._circleR * 1.2) {
        this._state = STATE.DRAWING;
        this._strokePoints = [{ x: this.input.x, y: this.input.y, time: this._time }];
        this._strokeDone = false;
        this._statusText = '灵气聚集中...';
      }
    }
  }

  /** 绘制状态：用户正在画符 */
  _updateDrawing(dt) {
    if (this.input.isDown) {
      // 记录路径点
      const last = this._strokePoints[this._strokePoints.length - 1];
      const dx = this.input.x - last.x;
      const dy = this.input.y - last.y;
      if (dx * dx + dy * dy >= 4) { // minSampleDist=2
        this._strokePoints.push({ x: this.input.x, y: this.input.y, time: this._time });
      }
    }

    if (this.input.justReleased) {
      this._strokeDone = true;
      // 检查笔画是否足够（至少5个点）
      if (this._strokePoints.length >= 5) {
        this._startSummon();
      } else {
        // 笔画太短，重置
        this._state = STATE.IDLE;
        this._strokePoints = [];
        this._strokeDone = false;
        this._statusText = '符文太短，请重新画';
      }
    }
  }

  /** 召唤动画状态 */
  _updateSummoning(dt) {
    this._summonProgress += dt / this._summonDuration;

    // 阶段1（0~0.3）：笔画消散为粒子
    if (this._summonProgress < 0.3) {
      if (this._dissolveParticles.length === 0 && this._strokePoints.length > 0) {
        this._createDissolveParticles();
      }
    }

    // 阶段2（0.3~0.7）：法阵旋转加速+发光+中心墨色旋涡
    // （自动由circleGlow和circleAngle处理）

    // 阶段3（0.7~1.0）：粒子爆发+墨灵浮现
    if (this._summonProgress >= 0.7 && this._burstParticles.length === 0) {
      this._createBurstParticles();
      this._flashAlpha = 0.8;
    }

    // 全屏闪光衰减
    if (this._flashAlpha > 0) {
      this._flashAlpha = Math.max(0, this._flashAlpha - dt * 3);
    }

    // 动画完成
    if (this._summonProgress >= 1.0) {
      this._summonProgress = 1.0;
      this._state = STATE.RESULT;
      this._resultScale = 0;
      this._resultBounce = 0;

      // ★★★★时触发金色粒子雨
      const rarity = SPIRIT_CONFIG[this._resultType]?.rarity || 1;
      if (rarity >= 4) {
        this._startGoldRain();
      }
    }
  }

  /** 结果展示状态 */
  _updateResult(dt) {
    // 弹跳缩放动画
    if (this._resultScale < 1) {
      this._resultScale = Math.min(1, this._resultScale + dt * 2.5);
    }
    // 弹跳效果
    this._resultBounce = Math.sin(this._time * 3) * 2 * Math.max(0, 1 - this._resultScale);

    // 检测确认按钮
    if (this.input.justPressed && this._resultScale >= 0.8) {
      if (this._confirmBtnArea && this._hitTest(this.input.x, this.input.y, this._confirmBtnArea)) {
        this._confirmResult();
      }
      // 点击其他区域也可以关闭（方便操作）
      if (!this._confirmBtnArea || !this._hitTest(this.input.x, this.input.y, this._confirmBtnArea)) {
        // 不在按钮上，也允许点击空白处关闭
        this._confirmResult();
      }
    }
  }

  // ════════════════════════════════════
  //  核心逻辑
  // ════════════════════════════════════

  /** 开始召唤流程 */
  _startSummon() {
    this._state = STATE.SUMMONING;
    this._summonProgress = 0;
    this._statusText = '';

    // 1. 决定召唤结果
    this._resultType = this._rollSummon();

    // 2. 扣除墨脉
    const cost = config.summon?.cost || 3;
    store._state.narrative.momaiBalance -= cost;
    store._save();
    this._momaiBalance = store.getMomaiBalance();

    // 3. 记录到历史
    this._addToHistory(this._resultType);
  }

  /**
   * 抽卡随机——加权随机+保底机制
   * @returns {string} 墨灵类型key
   */
  _rollSummon() {
    const probabilities = config.summon?.probabilities || { 1: 0.50, 2: 0.30, 3: 0.15, 4: 0.05 };
    const pityThreshold = config.summon?.pityThreshold || 5;

    // 分析笔画特征，微调概率
    const strokeBonus = this._analyzeStroke();

    // 计算调整后概率
    let p1 = probabilities[1] || 0.50;
    let p2 = probabilities[2] || 0.30;
    let p3 = (probabilities[3] || 0.15) + strokeBonus;
    let p4 = Math.min(probabilities[4] || 0.05, 0.03 + strokeBonus * 0.3); // ★★★★概率上限

    // 保底检查
    if (this._pityCount >= pityThreshold) {
      // 保底：至少★★★
      p3 = 0.70;
      p4 = 0.30;
      p2 = 0;
      p1 = 0;
    }

    // 归一化
    const total = p1 + p2 + p3 + p4;
    p1 /= total; p2 /= total; p3 /= total; p4 /= total;

    // 随机抽取稀有度
    const rand = Math.random();
    let rarity;
    if (rand < p1) rarity = 1;
    else if (rand < p1 + p2) rarity = 2;
    else if (rand < p1 + p2 + p3) rarity = 3;
    else rarity = 4;

    // 更新保底计数
    if (rarity >= 3) {
      this._pityCount = 0;
    } else {
      this._pityCount++;
    }
    this._savePityCount();

    // 从该稀有度的墨灵中随机选一只
    const candidates = SPIRIT_ORDER.filter(t => SPIRIT_CONFIG[t]?.rarity === rarity);
    if (candidates.length === 0) {
      // 降级到稀有度1
      const fallback = SPIRIT_ORDER.filter(t => SPIRIT_CONFIG[t]?.rarity === 1);
      return fallback[Math.floor(Math.random() * fallback.length)];
    }
    return candidates[Math.floor(Math.random() * candidates.length)];
  }

  /**
   * 分析笔画特征——返回概率加成（0~0.10）
   */
  _analyzeStroke() {
    if (this._strokePoints.length < 5) return 0;

    // 计算路径总长度
    let totalLen = 0;
    for (let i = 1; i < this._strokePoints.length; i++) {
      const dx = this._strokePoints[i].x - this._strokePoints[i - 1].x;
      const dy = this._strokePoints[i].y - this._strokePoints[i - 1].y;
      totalLen += Math.sqrt(dx * dx + dy * dy);
    }

    // 路径越长，概率加成越高（最大0.10）
    const maxLen = this._circleR * Math.PI * 2; // 法阵周长
    const bonus = Math.min(0.10, (totalLen / maxLen) * 0.10);
    return bonus;
  }

  /** 确认结果，更新Store并重置 */
  _confirmResult() {
    if (this._state !== STATE.RESULT) return;

    const type = this._resultType;
    if (!type) return;

    // 更新Store
    store.addTotalSpiritCount(1);

    // 更新perSpiritCounts
    const nar = store._state.narrative;
    if (!nar.perSpiritCounts) nar.perSpiritCounts = {};
    nar.perSpiritCounts[type] = (nar.perSpiritCounts[type] || 0) + 1;

    // 更新discoveredAllTime
    if (!nar.discoveredAllTime) nar.discoveredAllTime = [];
    if (!nar.discoveredAllTime.includes(type)) {
      nar.discoveredAllTime.push(type);
    }

    // 更新最高稀有度
    const rarity = SPIRIT_CONFIG[type]?.rarity || 1;
    store.updateMaxRarity(rarity);

    store._save();

    // 重置场景回到空闲
    this._state = STATE.IDLE;
    this._strokePoints = [];
    this._strokeDone = false;
    this._summonProgress = 0;
    this._resultType = null;
    this._resultScale = 0;
    this._burstParticles = [];
    this._dissolveParticles = [];
    this._goldRainParticles = [];
    this._flashAlpha = 0;
    this._statusText = this._momaiBalance >= (config.summon?.cost || 3)
      ? '消耗3墨脉，画下符文召唤墨灵'
      : '墨脉不足，需要3墨脉';
  }

  /** 返回菜单 */
  _goBack() {
    if (this._transitioning) return;
    this._transitioning = true;
    import('./MenuScene.js').then(({ MenuScene }) => {
      this.game.sceneManager.change(MenuScene);
    });
  }

  // ════════════════════════════════════
  //  粒子系统
  // ════════════════════════════════════

  /** 创建法阵光点粒子 */
  _createCircleParticle() {
    const angle = Math.random() * Math.PI * 2;
    const dist = this._circleR * (0.3 + Math.random() * 0.7);
    return {
      x: this._circleCX + Math.cos(angle) * dist,
      y: this._circleCY + Math.sin(angle) * dist,
      vx: (Math.random() - 0.5) * 8,
      vy: (Math.random() - 0.5) * 8 - 3,
      life: 1 + Math.random() * 2,
      maxLife: 1 + Math.random() * 2,
      r: 1 + Math.random() * 2,
    };
  }

  /** 创建笔画消散粒子 */
  _createDissolveParticles() {
    for (let i = 0; i < this._strokePoints.length; i += 2) {
      const pt = this._strokePoints[i];
      const angle = Math.random() * Math.PI * 2;
      const speed = 20 + Math.random() * 60;
      this._dissolveParticles.push({
        x: pt.x,
        y: pt.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.5 + Math.random() * 0.5,
        maxLife: 0.5 + Math.random() * 0.5,
        r: 2 + Math.random() * 3,
        color: `rgba(196,149,58,${0.5 + Math.random() * 0.5})`,
      });
    }
  }

  /** 创建爆发粒子 */
  _createBurstParticles() {
    const colors = [
      'rgba(196,149,58,0.8)',
      'rgba(255,215,0,0.7)',
      'rgba(245,240,232,0.6)',
    ];
    // 墨灵对应的墨色
    if (this._resultType) {
      const inkType = SPIRIT_CONFIG[this._resultType]?.inkType;
      if (inkType && INK_CONFIG[inkType]) {
        colors.push(INK_CONFIG[inkType].color);
      }
    }

    for (let i = 0; i < 30; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 60 + Math.random() * 120;
      this._burstParticles.push({
        x: this._circleCX,
        y: this._circleCY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.6 + Math.random() * 0.6,
        maxLife: 0.6 + Math.random() * 0.6,
        r: 2 + Math.random() * 4,
        color: colors[Math.floor(Math.random() * colors.length)],
      });
    }
  }

  /** 更新爆发粒子 */
  _updateBurstParticles(dt) {
    for (let i = this._burstParticles.length - 1; i >= 0; i--) {
      const p = this._burstParticles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this._burstParticles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.97;
      p.vy *= 0.97;
    }
  }

  /** 更新消散粒子 */
  _updateDissolveParticles(dt) {
    for (let i = this._dissolveParticles.length - 1; i >= 0; i--) {
      const p = this._dissolveParticles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this._dissolveParticles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.95;
      p.vy *= 0.95;
    }
  }

  /** 启动金色粒子雨（★★★★专用） */
  _startGoldRain() {
    for (let i = 0; i < 50; i++) {
      this._goldRainParticles.push({
        x: Math.random() * this.width,
        y: -Math.random() * this.height * 0.5,
        vx: (Math.random() - 0.5) * 20,
        vy: 80 + Math.random() * 120,
        life: 2 + Math.random() * 2,
        maxLife: 2 + Math.random() * 2,
        r: 1 + Math.random() * 3,
      });
    }
  }

  /** 更新金色粒子雨 */
  _updateGoldRain(dt) {
    for (let i = this._goldRainParticles.length - 1; i >= 0; i--) {
      const p = this._goldRainParticles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this._goldRainParticles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 30 * dt; // 重力
    }
  }

  // ════════════════════════════════════
  //  渲染
  // ════════════════════════════════════

  render(ctx) {
    const { width, height } = this;

    // 1. 深色背景
    ctx.fillStyle = 'rgba(20,18,15,1)';
    ctx.fillRect(0, 0, width, height);

    // 2. 法阵背景（同心圆环+旋转符文）
    this._renderCircle(ctx);

    // 3. 光点粒子
    this._renderCircleParticles(ctx);

    // 4. 笔画
    if (this._strokePoints.length > 1 && this._state !== STATE.RESULT) {
      this._renderStroke(ctx);
    }

    // 5. 消散粒子
    this._renderDissolveParticles(ctx);

    // 6. 召唤动画中的旋涡效果
    if (this._state === STATE.SUMMONING && this._summonProgress > 0.3) {
      this._renderVortex(ctx);
    }

    // 7. 爆发粒子
    this._renderBurstParticles(ctx);

    // 8. 结果展示
    if (this._state === STATE.RESULT || (this._state === STATE.SUMMONING && this._summonProgress > 0.85)) {
      this._renderResult(ctx);
    }

    // 9. 金色粒子雨
    this._renderGoldRain(ctx);

    // 10. 全屏闪光
    if (this._flashAlpha > 0) {
      ctx.save();
      ctx.globalAlpha = this._flashAlpha;
      ctx.fillStyle = 'rgba(255,248,220,1)';
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }

    // 11. 顶部HUD
    this._renderHUD(ctx, width, height);

    // 12. 状态提示
    this._renderStatusText(ctx, width, height);

    // 13. 底部历史记录
    this._renderHistory(ctx, width, height);

    // 14. 返回按钮
    this._renderBackButton(ctx, width, height);

    // 15. 确认按钮（结果展示时）
    if (this._state === STATE.RESULT && this._resultScale >= 0.8) {
      this._renderConfirmButton(ctx, width, height);
    }
  }

  /** 渲染法阵——同心圆环+旋转符文 */
  _renderCircle(ctx) {
    const cx = this._circleCX;
    const cy = this._circleCY;
    const r = this._circleR;
    const glow = this._circleGlow;
    const angle = this._circleAngle;

    ctx.save();

    // 外圈发光
    const glowAlpha = 0.15 + glow * 0.4;
    ctx.strokeStyle = `rgba(196,149,58,${glowAlpha})`;
    ctx.lineWidth = 2;
    ctx.shadowColor = `rgba(196,149,58,${glowAlpha * 0.8})`;
    ctx.shadowBlur = 8 + glow * 20;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    // 内圈
    ctx.shadowBlur = 4 + glow * 10;
    ctx.strokeStyle = `rgba(196,149,58,${glowAlpha * 0.5})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.7, 0, Math.PI * 2);
    ctx.stroke();

    // 最内圈
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;

    // 旋转符文标记（8个小圆点沿外圈分布）
    for (let i = 0; i < 8; i++) {
      const a = angle + (i / 8) * Math.PI * 2;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      ctx.fillStyle = `rgba(196,149,58,${0.3 + glow * 0.5})`;
      ctx.beginPath();
      ctx.arc(px, py, 2 + glow * 2, 0, Math.PI * 2);
      ctx.fill();
    }

    // 旋转三角符文（内圈）
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-angle * 0.5);
    ctx.strokeStyle = `rgba(196,149,58,${0.15 + glow * 0.3})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 - Math.PI / 2;
      const px = Math.cos(a) * r * 0.55;
      const py = Math.sin(a) * r * 0.55;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }

  /** 渲染法阵光点粒子 */
  _renderCircleParticles(ctx) {
    ctx.save();
    for (const p of this._circleParticles) {
      const alpha = (p.life / p.maxLife) * 0.6;
      ctx.fillStyle = `rgba(196,149,58,${alpha})`;
      ctx.shadowColor = `rgba(196,149,58,${alpha * 0.5})`;
      ctx.shadowBlur = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowBlur = 0;
    ctx.restore();
  }

  /** 渲染用户画的符文笔画（金色） */
  _renderStroke(ctx) {
    if (this._strokePoints.length < 2) return;

    ctx.save();

    // 笔画渐隐（召唤动画期间）
    let strokeAlpha = 1;
    if (this._state === STATE.SUMMONING) {
      strokeAlpha = Math.max(0, 1 - this._summonProgress / 0.3);
    }
    if (strokeAlpha <= 0) {
      ctx.restore();
      return;
    }

    ctx.globalAlpha = strokeAlpha * 0.8;
    ctx.strokeStyle = 'rgba(196,149,58,0.7)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.shadowColor = 'rgba(196,149,58,0.5)';
    ctx.shadowBlur = 8;

    // 绘制路径
    ctx.beginPath();
    ctx.moveTo(this._strokePoints[0].x, this._strokePoints[0].y);
    for (let i = 1; i < this._strokePoints.length; i++) {
      ctx.lineTo(this._strokePoints[i].x, this._strokePoints[i].y);
    }
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.restore();
  }

  /** 渲染召唤旋涡 */
  _renderVortex(ctx) {
    const cx = this._circleCX;
    const cy = this._circleCY;
    const progress = Math.min(1, (this._summonProgress - 0.3) / 0.4);
    const vortexR = this._circleR * 0.5 * progress;

    // 墨色旋涡
    let vortexColor = 'rgba(26,26,26,0.4)';
    if (this._resultType) {
      const inkType = SPIRIT_CONFIG[this._resultType]?.inkType;
      if (inkType && INK_CONFIG[inkType]) {
        vortexColor = INK_CONFIG[inkType].glowColor || 'rgba(26,26,26,0.4)';
      }
    }

    ctx.save();
    const gradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, vortexR);
    gradient.addColorStop(0, vortexColor);
    gradient.addColorStop(0.6, 'rgba(20,18,15,0.2)');
    gradient.addColorStop(1, 'rgba(20,18,15,0)');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(cx, cy, vortexR, 0, Math.PI * 2);
    ctx.fill();

    // 旋转线条
    ctx.strokeStyle = vortexColor;
    ctx.lineWidth = 1;
    ctx.globalAlpha = progress * 0.5;
    for (let i = 0; i < 4; i++) {
      const a = this._circleAngle * 2 + (i / 4) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(cx, cy, vortexR * (0.3 + i * 0.15), a, a + Math.PI * 0.8);
      ctx.stroke();
    }
    ctx.restore();
  }

  /** 渲染消散粒子 */
  _renderDissolveParticles(ctx) {
    ctx.save();
    for (const p of this._dissolveParticles) {
      const alpha = p.life / p.maxLife;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color || 'rgba(196,149,58,0.6)';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * alpha, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /** 渲染爆发粒子 */
  _renderBurstParticles(ctx) {
    ctx.save();
    for (const p of this._burstParticles) {
      const alpha = p.life / p.maxLife;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 4;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * (0.5 + alpha * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowBlur = 0;
    ctx.restore();
  }

  /** 渲染结果——墨灵大图+名字+稀有度 */
  _renderResult(ctx) {
    if (!this._resultType) return;

    const cx = this._circleCX;
    const cy = this._circleCY;
    const conf = SPIRIT_CONFIG[this._resultType];
    if (!conf) return;

    const rarity = conf.rarity;
    const scale = this._easeOutBounce(this._resultScale);

    ctx.save();

    // 稀有度光效背景
    if (rarity >= 2) {
      const glowR = 60 + rarity * 20;
      let glowColor = 'rgba(196,149,58,0.2)';
      if (conf.inkType && INK_CONFIG[conf.inkType]) {
        glowColor = INK_CONFIG[conf.inkType].glowColor || glowColor;
      }
      const gradient = ctx.createRadialGradient(cx, cy + this._resultBounce, 0, cx, cy + this._resultBounce, glowR * scale);
      gradient.addColorStop(0, glowColor);
      gradient.addColorStop(1, 'rgba(20,18,15,0)');
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(cx, cy + this._resultBounce, glowR * scale, 0, Math.PI * 2);
      ctx.fill();
    }

    // 墨灵图片
    const img = getSpiritImage(this._resultType);
    const imgSize = 80 * scale;
    if (img) {
      ctx.save();
      ctx.translate(cx, cy + this._resultBounce);
      ctx.scale(scale, scale);
      ctx.globalAlpha = scale;
      // 呼吸发光
      if (rarity >= 3) {
        ctx.shadowColor = 'rgba(255,215,0,0.5)';
        ctx.shadowBlur = 15 + Math.sin(this._time * 3) * 5;
      }
      ctx.drawImage(img, -imgSize / 2 / scale, -imgSize / 2 / scale, imgSize / scale, imgSize / scale);
      ctx.shadowBlur = 0;
      ctx.restore();
    } else {
      // 无图片时画一个占位圆
      ctx.fillStyle = conf.inkType && INK_CONFIG[conf.inkType]
        ? INK_CONFIG[conf.inkType].color
        : 'rgba(26,26,26,0.7)';
      ctx.beginPath();
      ctx.arc(cx, cy + this._resultBounce, 30 * scale, 0, Math.PI * 2);
      ctx.fill();
    }

    // 名字
    if (scale > 0.5) {
      ctx.globalAlpha = Math.min(1, (scale - 0.5) * 2);
      ctx.fillStyle = 'rgba(245,240,232,0.9)';
      ctx.font = 'bold 22px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(conf.name, cx, cy + 60 + this._resultBounce);

      // 稀有度星星
      const stars = '★'.repeat(rarity) + '☆'.repeat(4 - rarity);
      ctx.fillStyle = rarity >= 3 ? 'rgba(255,215,0,0.9)' : 'rgba(196,149,58,0.7)';
      ctx.font = '16px serif';
      ctx.fillText(stars, cx, cy + 84 + this._resultBounce);

      // 新发现标记
      const discovered = store.getNarrative('discoveredAllTime') || [];
      if (!discovered.includes(this._resultType)) {
        ctx.fillStyle = 'rgba(255,215,0,0.8)';
        ctx.font = 'bold 14px serif';
        const newY = cy + 105 + this._resultBounce;
        ctx.fillText('✦ 新发现', cx, newY);
      }
    }

    ctx.restore();
  }

  /** 渲染金色粒子雨（★★★★专用） */
  _renderGoldRain(ctx) {
    if (this._goldRainParticles.length === 0) return;

    ctx.save();
    for (const p of this._goldRainParticles) {
      const alpha = p.life / p.maxLife;
      ctx.globalAlpha = alpha * 0.7;
      ctx.fillStyle = 'rgba(255,215,0,0.8)';
      ctx.shadowColor = 'rgba(255,215,0,0.4)';
      ctx.shadowBlur = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowBlur = 0;
    ctx.restore();
  }

  /** 渲染顶部HUD */
  _renderHUD(ctx, width, height) {
    ctx.save();

    // 标题
    ctx.fillStyle = 'rgba(245,240,232,0.85)';
    ctx.font = 'bold 18px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('祈灵仪式', width / 2, 30);

    // 墨脉余额
    ctx.fillStyle = 'rgba(196,149,58,0.85)';
    ctx.font = '15px serif';
    ctx.textAlign = 'right';
    ctx.fillText(`✦${this._momaiBalance}`, width - 20, 30);

    ctx.restore();
  }

  /** 渲染状态提示文字 */
  _renderStatusText(ctx, width, height) {
    if (!this._statusText) return;

    ctx.save();
    const alpha = this._state === STATE.IDLE
      ? 0.5 + Math.sin(this._time * 2) * 0.2
      : 0.6;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(245,240,232,0.7)';
    ctx.font = '13px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(this._statusText, width / 2, this._circleCY + this._circleR + 30);
    ctx.restore();
  }

  /** 渲染底部历史记录 */
  _renderHistory(ctx, width, height) {
    if (this._history.length === 0) return;

    ctx.save();
    ctx.globalAlpha = 0.5;

    const startX = width / 2 - (this._history.length * 22) / 2;
    const y = height - 50;

    ctx.fillStyle = 'rgba(245,240,232,0.4)';
    ctx.font = '10px serif';
    ctx.textAlign = 'center';
    ctx.fillText('最近召唤', width / 2, y - 12);

    for (let i = 0; i < this._history.length; i++) {
      const type = this._history[i];
      const conf = SPIRIT_CONFIG[type];
      const x = startX + i * 22 + 11;

      // 小圆点（按稀有度着色）
      const rarityColors = {
        1: 'rgba(245,240,232,0.4)',
        2: 'rgba(196,149,58,0.5)',
        3: 'rgba(196,149,58,0.7)',
        4: 'rgba(255,215,0,0.9)',
      };
      ctx.fillStyle = rarityColors[conf?.rarity || 1] || rarityColors[1];
      ctx.beginPath();
      ctx.arc(x, y, 6, 0, Math.PI * 2);
      ctx.fill();

      // 小图标（如果有图片缓存）
      const img = getSpiritImage(type);
      if (img) {
        ctx.save();
        ctx.globalAlpha = 0.7;
        ctx.beginPath();
        ctx.arc(x, y, 6, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(img, x - 6, y - 6, 12, 12);
        ctx.restore();
      }
    }

    ctx.restore();
  }

  /** 渲染返回按钮 */
  _renderBackButton(ctx, width, height) {
    const btnW = 60;
    const btnH = 30;
    const btnX = 12;
    const btnY = height - 36;
    const btnR = 8;

    this._backBtnArea = { x: btnX, y: btnY, w: btnW, h: btnH };

    ctx.save();
    ctx.fillStyle = 'rgba(245,240,232,0.08)';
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

    ctx.strokeStyle = 'rgba(245,240,232,0.2)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = 'rgba(245,240,232,0.6)';
    ctx.font = '12px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('返回', btnX + btnW / 2, btnY + btnH / 2);
    ctx.restore();
  }

  /** 渲染确认按钮（结果展示时） */
  _renderConfirmButton(ctx, width, height) {
    const btnW = 100;
    const btnH = 36;
    const btnX = (width - btnW) / 2;
    const btnY = this._circleCY + this._circleR + 60;
    const btnR = 18;

    this._confirmBtnArea = { x: btnX, y: btnY, w: btnW, h: btnH };

    ctx.save();
    const alpha = Math.min(1, (this._resultScale - 0.8) * 5);
    ctx.globalAlpha = alpha;

    ctx.fillStyle = 'rgba(196,149,58,0.15)';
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

    ctx.strokeStyle = 'rgba(196,149,58,0.5)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = 'rgba(196,149,58,0.85)';
    ctx.font = '14px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('确认', btnX + btnW / 2, btnY + btnH / 2);

    ctx.restore();
  }

  // ════════════════════════════════════
  //  工具函数
  // ════════════════════════════════════

  /** 弹跳缓动函数 */
  _easeOutBounce(t) {
    if (t < 1 / 2.75) {
      return 7.5625 * t * t;
    } else if (t < 2 / 2.75) {
      t -= 1.5 / 2.75;
      return 7.5625 * t * t + 0.75;
    } else if (t < 2.5 / 2.75) {
      t -= 2.25 / 2.75;
      return 7.5625 * t * t + 0.9375;
    } else {
      t -= 2.625 / 2.75;
      return 7.5625 * t * t + 0.984375;
    }
  }

  /** 矩形区域点击检测 */
  _hitTest(x, y, area) {
    return x >= area.x && x <= area.x + area.w &&
           y >= area.y && y <= area.y + area.h;
  }

  /** 加载保底计数 */
  _loadPityCount() {
    try {
      return parseInt(localStorage.getItem('summon_pity') || '0', 10);
    } catch {
      return 0;
    }
  }

  /** 保存保底计数 */
  _savePityCount() {
    try {
      localStorage.setItem('summon_pity', String(this._pityCount));
    } catch { /* 静默失败 */ }
  }

  /** 加载召唤历史 */
  _loadHistory() {
    try {
      const data = JSON.parse(localStorage.getItem(SUMMON_HISTORY_KEY) || '[]');
      return Array.isArray(data) ? data.slice(-5) : [];
    } catch {
      return [];
    }
  }

  /** 添加到历史记录 */
  _addToHistory(type) {
    this._history.push(type);
    if (this._history.length > 5) {
      this._history = this._history.slice(-5);
    }
    try {
      localStorage.setItem(SUMMON_HISTORY_KEY, JSON.stringify(this._history));
    } catch { /* 静默失败 */ }
  }

  exit() {
    super.exit();
    // 清理所有粒子引用
    this._burstParticles = [];
    this._dissolveParticles = [];
    this._goldRainParticles = [];
    this._circleParticles = [];
    this._strokePoints = [];
  }
}
