/**
 * @module PlayScene
 * @description 主画布场景——深度叙事+层次版：
 *              渐进揭示：进入时只有画布+引导文字，UI随操作逐步出现
 *              叙事注入：首次回路/融合/墨色解锁等关键节点有毛笔文字叙述
 *              墨灵系统+七种墨切换（渐进解锁）+物理碰撞+墨量管理+离屏缓存
 *              7种墨色（玄/赭/朱/碧/青/紫/金）· 15种墨灵
 * @exports PlayScene
 * @dependencies Scene, config, constants, eventBus, store, Camera, StrokeManager, ConnectionDetector, LoopDetector, QiFlowEngine, SpiritManager, InkBar, GuideButton, FinishButton, ParticleBurst, AudioManager, FloatText, NarrativeRenderer, RevealManager
 * @status complete
 */

import { Scene } from '../core/Scene.js';
import { config } from '../config.js';
import { INK_TYPES, INK_CONFIG, SPIRIT_CONFIG, SPIRIT_TYPES, EVENTS, NARRATIVE_PROMPTS, REVEAL_STAGES, MILESTONES } from '../constants.js';
import { eventBus } from '../eventBus.js';
import { store } from '../store.js';
import { Camera } from '../core/Camera.js';
import { StrokeManager } from '../entities/StrokeManager.js';
import { ConnectionDetector } from '../systems/ConnectionDetector.js';
import { LoopDetector } from '../systems/LoopDetector.js';
import { QiFlowEngine } from '../effects/QiFlowEngine.js';
import { SpiritManager } from '../entities/SpiritManager.js';
import { InkBar } from '../ui/InkBar.js';
import { GuideButton } from '../ui/GuideButton.js';
import { FinishButton } from '../ui/FinishButton.js';
import { ParticleBurst } from '../effects/ParticleBurst.js';
import { AudioManager } from '../core/AudioManager.js';
import { FloatText } from '../effects/FloatText.js';
import { InkMeter } from '../ui/InkMeter.js';
import { NarrativeRenderer } from '../systems/NarrativeRenderer.js';
import { RevealManager } from '../systems/RevealManager.js';
import { DeviceShake } from '../systems/DeviceShake.js';
import { dist } from '../utils/math.js';

/** 回路光晕持续时间（秒） */
const GLOW_DURATION = 0.8;
/** 回路光晕最大透明度 */
const GLOW_MAX_ALPHA = 0.35;
/** 连接虚线透明度 */
const CONNECTION_ALPHA = 0.4;

// ─── 笔画缓存世界空间参数 ───
const CACHE_SCALE = 3;
const CACHE_W = Math.ceil(config.canvas.designWidth * CACHE_SCALE);
const CACHE_H = Math.ceil(config.canvas.designHeight * CACHE_SCALE);
const CACHE_OX = Math.ceil(config.canvas.designWidth);
const CACHE_OY = Math.ceil(config.canvas.designHeight);

export class PlayScene extends Scene {
  enter() {
    super.enter();

    /** @type {Camera} */
    this._camera = new Camera();
    /** @type {StrokeManager} */
    this._strokeMgr = new StrokeManager();
    /** @type {ConnectionDetector} */
    this._connDetector = new ConnectionDetector();
    /** @type {LoopDetector} */
    this._loopDetector = new LoopDetector();
    /** @type {QiFlowEngine} */
    this._qiFlow = new QiFlowEngine();
    /** @type {SpiritManager} */
    this._spiritMgr = new SpiritManager();
    /** @type {ParticleBurst} */
    this._particleBurst = new ParticleBurst();
    /** @type {FloatText} */
    this._floatText = new FloatText();
    /** @type {AudioManager} */
    this._audioMgr = new AudioManager();

    /** @type {DeviceShake} 设备晃动检测 */
    this._deviceShake = new DeviceShake();
    /** 晃动音效冷却（防止连续播放） */
    this._shakeSoundCooldown = 0;

    /** @type {InkBar} */
    this._inkBar = new InkBar(this.width, this.height);
    /** @type {GuideButton} */
    this._guideBtn = new GuideButton(this.width, this.height);
    /** @type {FinishButton} */
    this._finishBtn = new FinishButton(this.width, this.height);
    /** @type {InkMeter} */
    this._inkMeter = new InkMeter(this.width, this.height);

    // ─── 叙事系统 ───
    /** @type {NarrativeRenderer} 叙事提示渲染器 */
    this._narrative = new NarrativeRenderer();
    this._narrative.resize(this.width, this.height);

    // ─── 渐进揭示系统 ───
    /** @type {RevealManager} */
    this._reveal = new RevealManager();

    // 初始状态：所有UI隐藏
    this._inkBar.setVisible(false);
    this._guideBtn.setVisible(false);
    // FinishButton 初始 _visible=false（构造函数默认）

    // 多级解锁回调（替代旧的金墨单一解锁）
    this._spiritMgr.setUnlockCallback(({ inkType, narrativeKey }) => {
      // 解锁对应墨色
      if (this._inkBar) this._inkBar.unlockInk(inkType);
      // 叙事提示
      if (narrativeKey && NARRATIVE_PROMPTS[narrativeKey]) {
        this._narrative.trigger(NARRATIVE_PROMPTS[narrativeKey], inkType, this._time, 0.5);
      }
      // 兼容旧的金墨解锁叙事
      if (inkType === 'jin' && store.getNarrative('firstJinUnlockEver')) {
        store.markNarrativeDone('firstJinUnlockEver');
      }
      // ─── 长卷数据写入：墨色解锁 ───
      store.addScrollSegment({
        type: 'inkUnlock',
        inkType: inkType,
      });
    });

    /** @type {Object|null} 当前正在画的笔画 */
    this._currentStroke = null;
    /** 当前墨色类型 */
    this._inkType = INK_TYPES.XUAN;
    /** 全局时间 */
    this._time = 0;

    /** 活跃的光晕特效列表 */
    this._glows = [];

    /** 节点ID→坐标映射 */
    this._nodePositions = new Map();

    /** 游戏统计 */
    this._strokeCount = 0;
    this._loopCount = 0;

    /** 是否正在切换场景 */
    this._transitioning = false;

    /** 返回按钮碰撞区域 */
    this._backBtnArea = null;

    // ─── 返回按钮图片（btn-back.png + 白色背景透明化处理） ───
    this._backBtnImgReady = false;
    this._backBtnImg = new Image();
    this._backBtnImg.onload = () => {
      // 创建透明版本：将接近白色的像素设为透明
      const c = document.createElement('canvas');
      c.width = this._backBtnImg.naturalWidth;
      c.height = this._backBtnImg.naturalHeight;
      const cctx = c.getContext('2d');
      cctx.drawImage(this._backBtnImg, 0, 0);
      const imageData = cctx.getImageData(0, 0, c.width, c.height);
      const data = imageData.data;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i] > 230 && data[i + 1] > 230 && data[i + 2] > 230) {
          data[i + 3] = 0; // alpha设为0
        }
      }
      cctx.putImageData(imageData, 0, 0);
      const transparentImg = new Image();
      transparentImg.onload = () => {
        this._backBtnImg = transparentImg;
        this._backBtnImgReady = true;
      };
      transparentImg.src = c.toDataURL('image/png');
    };
    this._backBtnImg.src = './assets/images/btn-back.png';

    // ─── 叙事追踪 ───
    /** 首次回路是否已触发（本局） */
    this._firstLoopTriggered = false;
    /** 首次融合是否已触发（本局） */
    this._firstFusionTriggered = false;
    /** 已诞生的墨灵数量（用于触发数量叙事） */
    this._spiritBornCount = 0;
    /** 已触发过的墨灵数量叙事阈值 */
    this._narratedSpiritCounts = new Set();
    /** 本局融合次数 */
    this._fusionCount = 0;

    // ─── 清空本局里程碑记录（新局开始） ───
    store.clearSessionMilestones();

    // ─── 性能优化 ───
    this._strokeCache = null;
    this._strokeCacheDirty = true;
    this._cachedStrokeCount = 0;
    this._lastFadeCheck = 0;
    this._forceFullCacheRebuild = false;

    // ─── 墨灵生成队列（避免并发生成时的卡顿） ───
    this._spawnQueue = [];
    this._spawnTimer = 0;
    /** 生成队列间隔（秒）——两个墨灵之间最少间隔 */
    this._spawnInterval = 0.05;

    // ─── 事件监听 ───

    // 回路检测——入队而非立即生成
    this._unsubLoop = eventBus.on(EVENTS.LOOP_DETECTED, (data) => {
      // 忽略晃动飞溅事件（由剧烈晃动触发的墨滴粒子）
      if (data._shakeSplash) return;
      this._loopCount++;
      this._spiritBornCount++;

      this._glows.push({ nodes: data.nodes, startTime: this._time });
      this._qiFlow.addLoop(data, this._inkType);

      // 入队，延迟逐个处理
      this._spawnQueue.push({ data, inkType: this._inkType, time: this._time });
    });

    // ─── 墨灵生成队列处理器（每帧检查） ───
    // 在 update 方法中调用 _processSpawnQueue

    // 晃动墨滴飞溅事件——剧烈晃动时墨灵甩出小墨滴粒子
    this._unsubShakeSplash = eventBus.on(EVENTS.SPIRIT_BORN, (data) => {
      if (!data._shakeSplash) return;
      // 仅处理晃动飞溅：在墨灵位置生成少量小粒子
      const inkConf = INK_CONFIG[data.inkType] || INK_CONFIG[INK_TYPES.XUAN];
      const count = data.count || 4;
      for (let i = 0; i < count; i++) {
        this._particleBurst.trigger(
          data.x + (Math.random() - 0.5) * 10,
          data.y + (Math.random() - 0.5) * 10,
          inkConf.color
        );
      }
    });

    // 图鉴按钮事件
    this._unsubGuide = eventBus.on(EVENTS.GUIDE_OPEN, () => {
      store.setStats({
        spiritCount: this._spiritMgr.getSpiritCount(),
        strokeCount: this._strokeCount,
        loopCount: this._loopCount,
        inkDistribution: this._spiritMgr.getInkDistribution(),
        spiritTypeDistribution: this._spiritMgr.getSpiritTypeDistribution(),
        discoveredTypes: this._spiritMgr.getDiscoveredTypes(),
        duration: this._time,
      });
      import('./GuideScene.js').then(({ GuideScene }) => {
        this.game.sceneManager.push(GuideScene);
      });
    });

    // 墨灵融合事件——加分+粒子+飘字+墨量回收+叙事+里程碑+长卷
    this._unsubFusion = eventBus.on(EVENTS.SPIRIT_FUSION, (data) => {
      const fusionPoints = config.scoring.fusionBonus;
      store.addScore(fusionPoints);
      this._floatText.trigger(data.x, data.y, '融合');
      this._audioMgr.playSpiritBorn();
      const inkConf = INK_CONFIG[data.inkType] || INK_CONFIG[INK_TYPES.XUAN];
      this._particleBurst.trigger(data.x, data.y, inkConf.color);
      this._inkMeter.recoverFusion();

      // 首次融合叙事
      if (store.getNarrative('firstFusionEver') && !this._firstFusionTriggered) {
        this._firstFusionTriggered = true;
        this._narrative.trigger(NARRATIVE_PROMPTS.firstFusion, data.inkType, this._time, 0.3);
        store.markNarrativeDone('firstFusionEver');
      }

      // ─── 跨局融合计数 ───
      store.addFusionCountTotal(1);
      this._fusionCount = (this._fusionCount || 0) + 1;

      // ─── 长卷数据写入 ───
      store.addScrollSegment({
        type: 'fusion',
        inkType: data.inkType || this._inkType,
        position: { x: data.x, y: data.y },
      });

      // ─── 融合里程碑检查 ───
      const totalFusions = store.getNarrative('fusionCountTotal') || 0;
      for (const m of MILESTONES) {
        if (m.type === 'fusionCount' && totalFusions >= m.threshold) {
          if (store.checkAndRecordMilestone(m.id, m.text)) {
            store.markSessionMilestone(m.id);
            this._narrative.trigger('✦ ' + m.text, data.inkType || this._inkType, this._time, 0.3);
          }
        }
      }
    });

    // 生成宣纸纹理
    this._generatePaperTexture();
  }

  /**
   * 每帧更新
   */
  update(dt, input) {
    this._time += dt;

    // ─── 0a. 墨灵生成队列处理（分帧避免卡顿） ───
    this._processSpawnQueue(dt);

    // ─── 0. 双指缩放/平移 ───
    if (input.isPinching) {
      if (input.pinchScale !== 0) {
        this._camera.zoom(input.pinchScale, input._lastPinchCenter.x, input._lastPinchCenter.y);
      }
      if (input.panDx !== 0 || input.panDy !== 0) {
        this._camera.pan(input.panDx, input.panDy);
      }
      input.resetPinchState();
      this._camera.update(dt);
      return;
    }
    input.resetPinchState();
    this._camera.update(dt);

    // ─── ① 墨色栏 ───
    if (this._reveal.isRevealed(REVEAL_STAGES.INK_BAR)) {
      this._inkBar.update(dt, input);
      this._inkType = this._inkBar.getCurrentInk();
    }

    // ─── ①½ 墨量计 ───
    if (this._reveal.isRevealed(REVEAL_STAGES.INK_BAR)) {
      this._inkMeter.setInkType(this._inkType);
    }

    const inBar = this._inkBar.containsPoint(input.x, input.y);

    // ─── ② UI按钮（图鉴+完成，仅揭示后可交互） ───
    let inputConsumed = false;

    if (input.justPressed && !inBar && !this._transitioning) {
      // 图鉴按钮（仅揭示后）
      if (this._reveal.isRevealed(REVEAL_STAGES.GUIDE_FINISH) && this._guideBtn.containsPoint(input.x, input.y)) {
        this._guideBtn.update(dt, input);
        inputConsumed = true;
      }
      // 完成按钮
      else if (this._finishBtn.update(dt, input)) {
        inputConsumed = true;
        this._triggerEnd();
      }
    }

    // ─── ③ 完成按钮可见性 ───
    this._finishBtn.setVisible(
      this._reveal.isRevealed(REVEAL_STAGES.GUIDE_FINISH) &&
      this._strokeCount >= config.finishButton.minStrokes
    );

    // ─── ④ 墨灵点击 ───
    if (input.justPressed && !inBar && !inputConsumed) {
      // 首次触摸时请求设备晃动权限（iOS 13+需要）
      if (!this._shakePermissionRequested) {
        this._shakePermissionRequested = true;
        this._deviceShake.requestPermission();
      }

      const worldPos = this._camera.screenToWorld(input.x, input.y);
      const hitSpirit = this._spiritMgr.hitTest(worldPos.x, worldPos.y, this._time);
      if (hitSpirit) {
        this._spiritMgr.react(hitSpirit, this._time);
        this._audioMgr.playSpiritTap();
      } else {
        // 开始新笔画
        if (!this._zenInk && this._inkMeter.isDepleted()) return;
        const worldPt = this._camera.screenToWorld(input.x, input.y);
        this._currentStroke = {
          points: [{ x: worldPt.x, y: worldPt.y, time: this._time }],
          inkType: this._inkType,
        };
        eventBus.emit(EVENTS.STROKE_START, { x: worldPt.x, y: worldPt.y });
        this._audioMgr.init();

        // ─── 渐进揭示：首笔开始画 → 显示墨色栏 ───
        if (!this._reveal.isRevealed(REVEAL_STAGES.INK_BAR)) {
          this._reveal.reveal(REVEAL_STAGES.INK_BAR);
          this._inkBar.setVisible(true);
        }
      }
    }

    // ─── ⑤ 持续记录笔画点 ───
    if (input.isDown && this._currentStroke) {
      const worldPos = this._camera.screenToWorld(input.x, input.y);
      const pts = this._currentStroke.points;
      const last = pts[pts.length - 1];
      const dx = worldPos.x - last.x;
      const dy = worldPos.y - last.y;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d >= config.ink.minSampleDist) {
        pts.push({ x: worldPos.x, y: worldPos.y, time: this._time });
      }
    }

    // ─── ⑥ 结束笔画 ───
    if (input.justReleased && this._currentStroke) {
      if (this._currentStroke.points.length > 1) {
        let pathLen = 0;
        const pts = this._currentStroke.points;
        for (let i = 1; i < pts.length; i++) {
          pathLen += dist(pts[i-1].x, pts[i-1].y, pts[i].x, pts[i].y);
        }

        this._inkMeter.consume(pathLen, this._currentStroke.inkType);
        this._inkMeter.reveal();

        const stroke = this._strokeMgr.addStroke(this._currentStroke.points, this._currentStroke.inkType);
        stroke.createdAt = this._time;
        this._strokeCount++;
        this._strokeCacheDirty = true;

        // 重新检测连接和回路
        const allNodes = this._strokeMgr.getNodes();
        const result = this._connDetector.detect(allNodes);
        this._nodePositions.clear();
        for (const node of allNodes) {
          this._nodePositions.set(node.id, { x: node.x, y: node.y });
        }
        this._loopDetector.detect(result.adjacency, this._nodePositions);

        // ─── 渐进揭示：首笔完成 → 显示分数HUD ───
        if (!this._reveal.isRevealed(REVEAL_STAGES.SCORE_HUD)) {
          this._reveal.reveal(REVEAL_STAGES.SCORE_HUD);
        }
      }
      this._currentStroke = null;
      eventBus.emit(EVENTS.STROKE_END);
    }

    // ─── ⑥½ 墨量耗尽自动结算 ───
    if (!this._zenInk && this._inkMeter.isDepleted()) {
      this._inkMeter.update(dt);
      if (this._inkMeter.shouldAutoEnd()) {
        this._triggerEnd();
      }
    }

    // ─── ⑦ 清理过期光晕 ───
    this._glows = this._glows.filter(g => (this._time - g.startTime) < GLOW_DURATION);

    // ─── ⑦½ 笔画渐隐检查 ───
    if (this._time - this._lastFadeCheck > 2.0) {
      this._lastFadeCheck = this._time;
      this._checkStrokeFading();
    }

    // ─── ⑦¾ 返回按钮检测 ───
    if (input.justPressed && this._backBtnArea && !this._transitioning) {
      const a = this._backBtnArea;
      if (input.x >= a.x && input.x <= a.x + a.w && input.y >= a.y && input.y <= a.y + a.h) {
        this._transitioning = true;
        store.set('stats', {
          spiritCount: this._spiritMgr.getSpiritCount(),
          strokeCount: this._strokeCount,
          loopCount: this._loopCount,
          fusionCount: this._fusionCount,
          duration: this._time,
          discoveredTypes: this._spiritMgr.getDiscoveredTypes(),
          spiritTypeDistribution: this._spiritMgr.getSpiritTypeDistribution(),
        });
        import('./MenuScene.js').then(({ MenuScene }) => {
          this.game.sceneManager.change(MenuScene);
        });
      }
    }

    // ─── ⑧ 更新子系统 ───
    this._qiFlow.update(dt);

    // 更新设备晃动
    this._deviceShake.update(dt);

    // 晃动音效反馈
    this._shakeSoundCooldown -= dt;
    if (this._deviceShake.getIntensity() > 0.3 && this._shakeSoundCooldown <= 0) {
      this._audioMgr.playShakeHum(this._deviceShake.getIntensity());
      this._shakeSoundCooldown = 0.15; // 冷却150ms
    }

    this._spiritMgr.update(dt, this._nodePositions, this._deviceShake);
    this._particleBurst.update(dt);
    this._floatText.update(dt);
    this._inkMeter.update(dt);

    // ─── ⑧½ 更新叙事+揭示系统 ───
    this._narrative.update(dt, this._time);
    this._reveal.update(dt);

    // ─── ⑧¾ 将揭示状态同步到UI组件 ───
    this._inkBar.setRevealOffset(this._reveal.inkBarSlideOffset);
    this._guideBtn.setScale(this._reveal.buttonScale);
    this._finishBtn.setRevealScale(this._reveal.buttonScale);

    // ─── ⑨ 物理碰撞 ───
    this._updatePhysics(dt);
  }

  /**
   * 渲染层级
   */
  render(ctx) {
    // ─── 背景层 ───
    if (this._paperCanvas) {
      ctx.drawImage(this._paperCanvas, 0, 0);
    }

    // ─── 动态背景墨纹（微弱流动感） ───
    this._renderAmbientInk(ctx);

    // ─── 引导文字（UI层最底层，在camera变换之外） ───
    this._reveal.renderGuideText(ctx, this.width, this.height);

    // ─── 世界层 ───
    ctx.save();
    ctx.translate(this._camera.offsetX, this._camera.offsetY);
    ctx.scale(this._camera.scale, this._camera.scale);

    this._ensureStrokeCache();
    if (this._strokeCache) {
      ctx.drawImage(this._strokeCache, -CACHE_OX, -CACHE_OY);
    }

    this._renderConnections(ctx);
    this._renderDynamicPoints(ctx);
    this._qiFlow.render(ctx);
    this._spiritMgr.render(ctx, this._time);
    this._particleBurst.render(ctx);
    this._renderGlows(ctx);
    this._floatText.render(ctx);

    if (this._currentStroke) {
      this._renderStroke(ctx, this._currentStroke, true);
    }

    ctx.restore();

    // ─── UI层 ───
    // 返回按钮（左上角，✓按钮右侧）
    this._renderBackBtn(ctx);
    this._finishBtn.render(ctx);
    this._guideBtn.render(ctx);
    this._inkBar.render(ctx);
    this._inkMeter.render(ctx);

    // 分数HUD（仅揭示后渲染）
    if (this._reveal.isRevealed(REVEAL_STAGES.SCORE_HUD)) {
      this._renderScoreHUD(ctx, this._reveal.scoreHudAlpha);
    }

    // 叙事提示（UI层最顶层）
    this._narrative.render(ctx, this._time);
  }

  // ──────────────────────────────────────────
  //  离屏Canvas笔画缓存系统
  // ──────────────────────────────────────────

  _ensureStrokeCache() {
    if (!this._strokeCacheDirty) return;

    const strokes = this._strokeMgr.getStrokes();

    if (!this._strokeCache ||
        this._strokeCache.width !== CACHE_W ||
        this._strokeCache.height !== CACHE_H) {
      this._strokeCache = document.createElement('canvas');
      this._strokeCache.width = CACHE_W;
      this._strokeCache.height = CACHE_H;
      this._cachedStrokeCount = 0;
      this._forceFullCacheRebuild = true;
    }

    const sctx = this._strokeCache.getContext('2d');

    if (this._forceFullCacheRebuild) {
      sctx.clearRect(0, 0, CACHE_W, CACHE_H);
      sctx.save();
      sctx.translate(CACHE_OX, CACHE_OY);
      for (let i = 0; i < strokes.length; i++) {
        const alpha = this._calcStrokeAlpha(strokes[i]);
        if (alpha > 0) {
          this._renderStroke(sctx, strokes[i], false, alpha);
        }
      }
      sctx.restore();
      this._forceFullCacheRebuild = false;
    } else {
      if (this._cachedStrokeCount === 0) {
        sctx.clearRect(0, 0, CACHE_W, CACHE_H);
      }
      sctx.save();
      sctx.translate(CACHE_OX, CACHE_OY);
      for (let i = this._cachedStrokeCount; i < strokes.length; i++) {
        this._renderStroke(sctx, strokes[i], false);
      }
      sctx.restore();
    }

    this._cachedStrokeCount = strokes.length;
    this._strokeCacheDirty = false;
  }

  _checkStrokeFading() {
    if (this._zenNoFade) return;
    const strokes = this._strokeMgr.getStrokes();
    if (strokes.length === 0) return;

    const { strokeFadeDelay, strokeFadeDuration, strokeMaxCount } = config.ink;
    const now = this._time;
    let needsRebuild = false;
    const expiredIds = new Set();

    if (strokes.length > strokeMaxCount) {
      const excess = strokes.length - strokeMaxCount;
      for (let i = 0; i < excess; i++) {
        strokes[i].createdAt = Math.min(strokes[i].createdAt, now - strokeFadeDelay);
      }
    }

    for (const s of strokes) {
      const age = now - s.createdAt;
      if (age > strokeFadeDelay) {
        needsRebuild = true;
        if (age > strokeFadeDelay + strokeFadeDuration) {
          expiredIds.add(s.id);
        }
      }
    }

    if (expiredIds.size > 0) {
      this._strokeMgr.removeStrokesById(expiredIds);
      const allNodes = this._strokeMgr.getNodes();
      const result = this._connDetector.detect(allNodes);
      this._nodePositions.clear();
      for (const node of allNodes) {
        this._nodePositions.set(node.id, { x: node.x, y: node.y });
      }
      this._loopDetector.detect(result.adjacency, this._nodePositions);
      needsRebuild = true;
    }

    if (needsRebuild) {
      this._forceFullCacheRebuild = true;
      this._strokeCacheDirty = true;
    }
  }

  _calcStrokeAlpha(stroke) {
    if (!stroke.createdAt) return 1;
    const age = this._time - stroke.createdAt;
    const { strokeFadeDelay, strokeFadeDuration } = config.ink;
    if (age <= strokeFadeDelay) return 1;
    if (age >= strokeFadeDelay + strokeFadeDuration) return 0;
    const t = (age - strokeFadeDelay) / strokeFadeDuration;
    return 1 - t * t;
  }

  // ──────────────────────────────────────────
  //  分数HUD渲染（带揭示透明度）
  // ──────────────────────────────────────────

  _renderScoreHUD(ctx, revealAlpha) {
    // 墨灵计数显示（墨晕图标+N，素色非金色）
    const spiritCount = this._spiritMgr ? this._spiritMgr.getSpiritCount() : 0;
    if (spiritCount <= 0) return;

    ctx.save();
    ctx.globalAlpha = revealAlpha;

    const text = `${spiritCount}`;
    ctx.font = '15px serif';
    const textW = ctx.measureText(text).width;
    const inkR = 6; // 墨晕半径（比原来的4px大）
    const dotGap = 7;
    const capsuleW = inkR * 2 + dotGap + textW + 18;
    const capsuleH = 26;
    const capsuleX = (this.width - capsuleW) / 2;
    const capsuleY = 8;

    // 半透明胶囊背景
    ctx.fillStyle = 'rgba(30,30,30,0.25)';
    ctx.beginPath();
    ctx.moveTo(capsuleX + capsuleH / 2, capsuleY);
    ctx.lineTo(capsuleX + capsuleW - capsuleH / 2, capsuleY);
    ctx.arcTo(capsuleX + capsuleW, capsuleY, capsuleX + capsuleW, capsuleY + capsuleH / 2, capsuleH / 2);
    ctx.arcTo(capsuleX + capsuleW, capsuleY + capsuleH, capsuleX + capsuleW - capsuleH / 2, capsuleY + capsuleH, capsuleH / 2);
    ctx.lineTo(capsuleX + capsuleH / 2, capsuleY + capsuleH);
    ctx.arcTo(capsuleX, capsuleY + capsuleH, capsuleX, capsuleY + capsuleH / 2, capsuleH / 2);
    ctx.arcTo(capsuleX, capsuleY, capsuleX + capsuleH / 2, capsuleY, capsuleH / 2);
    ctx.closePath();
    ctx.fill();

    // 毛笔描边效果（微弱不规则边框）
    ctx.strokeStyle = 'rgba(26,26,26,0.15)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // 墨晕图标（径向渐变模拟墨滴晕开效果）
    const dotX = capsuleX + 14;
    const dotCY = capsuleY + capsuleH / 2;
    const inkGrad = ctx.createRadialGradient(dotX, dotCY, 0, dotX, dotCY, inkR);
    inkGrad.addColorStop(0, 'rgba(26,26,26,0.7)');
    inkGrad.addColorStop(0.5, 'rgba(26,26,26,0.35)');
    inkGrad.addColorStop(1, 'rgba(26,26,26,0)');
    ctx.fillStyle = inkGrad;
    ctx.beginPath();
    ctx.arc(dotX, dotCY, inkR, 0, Math.PI * 2);
    ctx.fill();

    // 中心小墨点（让墨晕有核心）
    ctx.fillStyle = 'rgba(26,26,26,0.6)';
    ctx.beginPath();
    ctx.arc(dotX, dotCY, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // 墨灵数量（素色文字，15px）
    ctx.fillStyle = 'rgba(26,26,26,0.75)';
    ctx.font = '15px serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, dotX + inkR + dotGap, dotCY);

    ctx.restore();
  }

  // ──────────────────────────────────────────
  //  里程碑检查
  // ──────────────────────────────────────────

  /**
   * 每次回路闭合后检查里程碑
   * @param {string} spiritType - 诞生的墨灵类型
   * @param {number} rarity - 稀有度
   */
  _checkPlayMilestones(spiritType, rarity) {
    // 跨局累计墨灵数
    const totalSpirits = store.getNarrative('totalSpiritCount') || 0;

    // ─── 墨灵数量里程碑 ───
    for (const m of MILESTONES) {
      if (m.type === 'spiritCount' && totalSpirits >= m.threshold) {
        if (store.checkAndRecordMilestone(m.id, m.text)) {
          store.markSessionMilestone(m.id);
          this._narrative.trigger('✦ ' + m.text, this._inkType, this._time, 0.3);
        }
      }
    }

    // ─── 稀有度首次里程碑 ───
    if (rarity >= 2) {
      store.updateMaxRarity(rarity);

      // ─── 长卷数据写入：稀有突破（≥3星） ───
      if (rarity >= 3) {
        const totalSpirits = store.getNarrative('totalSpiritCount') || 0;
        // 利用最后诞生的墨灵位置（如果有的话）
        const lastLoopNodes = this._glows.length > 0 ? this._glows[this._glows.length - 1].nodes : null;
        let rx = this.width / 2, ry = this.height / 2;
        if (lastLoopNodes && lastLoopNodes.length > 0) {
          rx = 0; ry = 0;
          for (const n of lastLoopNodes) { rx += n.x; ry += n.y; }
          rx /= lastLoopNodes.length; ry /= lastLoopNodes.length;
        }
        store.addScrollSegment({
          type: 'rare',
          inkType: this._inkType,
          rarity,
          position: { x: rx, y: ry },
        });
      }

      for (const m of MILESTONES) {
        if (m.type === 'rarityFirst' && m.rarity === rarity) {
          if (store.checkAndRecordMilestone(m.id, m.text)) {
            store.markSessionMilestone(m.id);
            this._narrative.trigger('✦ ' + m.text, this._inkType, this._time, 0.5);
          }
        }
      }
    }

    // ─── 墨龙特殊里程碑（累计10只） ───
    if (spiritType === SPIRIT_TYPES.MOLONG) {
      const perCounts = store.getNarrative('perSpiritCounts') || {};
      if ((perCounts.molong || 0) >= 10) {
        if (store.checkAndRecordMilestone('molong_10', '十龙聚首，千年难遇的奇景')) {
          store.markSessionMilestone('molong_10');
          this._narrative.trigger('✦ 十龙聚首，千年难遇的奇景', INK_TYPES.JIN, this._time, 0.5);
        }
      }
    }
  }

  /**
   * 处理墨灵生成队列——每帧最多处理一个，避免并发生成卡顿
   */
  _processSpawnQueue(dt) {
    if (this._spawnQueue.length === 0) return;

    this._spawnTimer += dt;
    if (this._spawnTimer < this._spawnInterval) return;

    this._spawnTimer = 0;
    const item = this._spawnQueue.shift();
    if (!item) return;

    const { data, inkType } = item;
    const bornType = this._spiritMgr.spawnSpirit(data, inkType, this._loopDetector.getLoops());

    // 积分
    const rarity = SPIRIT_CONFIG[bornType] ? SPIRIT_CONFIG[bornType].rarity : 1;
    const multiplier = config.scoring.rarityMultiplier[rarity] || 1;
    const points = config.scoring.basePoints * multiplier;
    store.addScore(points);

    // 墨量回收
    const nodes = data.loop.nodes;
    let perimeter = 0;
    for (let i = 0; i < nodes.length; i++) {
      const curr = nodes[i];
      const next = nodes[(i + 1) % nodes.length];
      perimeter += dist(curr.x, curr.y, next.x, next.y);
    }
    this._inkMeter.recover(perimeter);

    // 粒子+飘字+音效
    let cx = 0, cy = 0;
    for (const n of nodes) { cx += n.x; cy += n.y; }
    cx /= nodes.length; cy /= nodes.length;

    const inkConf = INK_CONFIG[inkType] || INK_CONFIG[INK_TYPES.XUAN];

    // 首次回路特殊演出
    const isFirstLoopEver = store.getNarrative('firstLoopEver');
    if (isFirstLoopEver && !this._firstLoopTriggered) {
      this._firstLoopTriggered = true;
      this._particleBurst.trigger(cx, cy, 'rgba(255,255,255,0.9)');
      this._narrative.trigger(NARRATIVE_PROMPTS.firstSpirit, inkType, this._time, 0.5);
      store.markNarrativeDone('firstLoopEver');
    } else {
      this._particleBurst.trigger(cx, cy, inkConf.color);
    }

    // 显示墨灵名称
    const spiritName = SPIRIT_CONFIG[bornType] ? SPIRIT_CONFIG[bornType].name : '墨灵';
    this._floatText.trigger(cx, cy, spiritName);
    this._audioMgr.playLoopClose();
    setTimeout(() => { this._audioMgr.playSpiritBorn(); }, 100);

    // 渐进揭示
    if (!this._reveal.isRevealed(REVEAL_STAGES.GUIDE_FINISH)) {
      this._reveal.reveal(REVEAL_STAGES.GUIDE_FINISH);
      this._guideBtn.setVisible(true);
    }

    // 墨灵数量叙事
    if (this._spiritBornCount === 3 && !this._narratedSpiritCounts.has(3)) {
      this._narratedSpiritCounts.add(3);
      this._narrative.trigger(NARRATIVE_PROMPTS.thirdSpirit, INK_TYPES.ZHU, this._time);
    } else if (this._spiritBornCount === 5 && !this._narratedSpiritCounts.has(5)) {
      this._narratedSpiritCounts.add(5);
      this._narrative.trigger(NARRATIVE_PROMPTS.fifthSpirit, INK_TYPES.XUAN, this._time);
    }

    // 墨龙诞生叙事
    if (bornType === SPIRIT_TYPES.MOLONG) {
      this._narrative.trigger(NARRATIVE_PROMPTS.molongBorn, INK_TYPES.JIN, this._time, 0.5);
    }

    // 长卷数据
    store.addScrollSegment({
      type: 'spirit',
      inkType,
      spiritType: bornType,
      rarity,
      position: { x: cx, y: cy },
    });
    store.addScrollSegment({
      type: 'loop',
      inkType,
      rarity: 1,
      position: { x: cx, y: cy },
    });

    // 里程碑
    this._checkPlayMilestones(bornType, rarity);
  }

  // ──────────────────────────────────────────
  //  场景流转
  // ──────────────────────────────────────────

  _triggerEnd() {
    if (this._transitioning) return;
    this._transitioning = true;

    store.setStats({
      spiritCount: this._spiritMgr.getSpiritCount(),
      strokeCount: this._strokeCount,
      loopCount: this._loopCount,
      fusionCount: this._fusionCount || 0,
      inkDistribution: this._spiritMgr.getInkDistribution(),
      spiritTypeDistribution: this._spiritMgr.getSpiritTypeDistribution(),
      discoveredTypes: this._spiritMgr.getDiscoveredTypes(),
      duration: this._time,
    });

    eventBus.emit(EVENTS.GAME_END);

    import('./EndScene.js').then(({ EndScene }) => {
      this.game.sceneManager.change(EndScene);
    });
  }

  // ──────────────────────────────────────────
  //  渲染方法
  // ──────────────────────────────────────────

  _renderConnections(ctx) {
    const connections = this._connDetector.getConnections();
    if (connections.length === 0) return;

    ctx.save();
    ctx.strokeStyle = `rgba(26,26,26,${CONNECTION_ALPHA})`;
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1;

    for (const conn of connections) {
      ctx.beginPath();
      ctx.moveTo(conn.nodeA.x, conn.nodeA.y);
      ctx.lineTo(conn.nodeB.x, conn.nodeB.y);
      ctx.stroke();
    }

    ctx.setLineDash([]);
    ctx.restore();
  }

  _renderGlows(ctx) {
    if (this._glows.length === 0) return;

    ctx.save();

    for (const glow of this._glows) {
      const elapsed = this._time - glow.startTime;
      const progress = elapsed / GLOW_DURATION;
      const alpha = GLOW_MAX_ALPHA * (1 - progress * progress);
      if (alpha <= 0) continue;

      ctx.fillStyle = `rgba(255,215,0,${alpha})`;
      ctx.beginPath();
      const first = glow.nodes[0];
      ctx.moveTo(first.x, first.y);
      for (let i = 1; i < glow.nodes.length; i++) {
        ctx.lineTo(glow.nodes[i].x, glow.nodes[i].y);
      }
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = `rgba(255,215,0,${alpha * 0.6})`;
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    ctx.restore();
  }

  /**
   * 渲染单条墨迹笔画
   */
  _renderStroke(ctx, stroke, breathing = true, alpha = 1) {
    const points = stroke.points;
    if (points.length < 2) return;

    const useRestPos = !breathing;
    const px = (p) => useRestPos && p.restX !== undefined ? p.restX : p.x;
    const py = (p) => useRestPos && p.restY !== undefined ? p.restY : p.y;

    if (alpha < 1) {
      ctx.save();
      ctx.globalAlpha *= alpha;
    }

    let inkIntensity = 1.0;
    if (breathing && this._inkMeter) {
      inkIntensity = this._inkMeter.getInkIntensity();
      if (inkIntensity < 1.0) {
        ctx.save();
        ctx.globalAlpha *= 0.5 + inkIntensity * 0.5;
      }
    }

    const widths = this._calcWidths(points);
    const inkType = stroke.inkType || INK_TYPES.XUAN;
    const inkConf = INK_CONFIG[inkType];
    const variant = config.inkVariants[inkType] || config.inkVariants[INK_TYPES.XUAN];

    const fadeLen = breathing ? 0 : Math.min(6, Math.max(2, Math.floor(points.length * 0.1)));
    const fadeStart = points.length - fadeLen;

    ctx.fillStyle = inkConf.color;

    const widthScale = breathing ? (0.3 + inkIntensity * 0.7) : 1.0;

    // ─── 发光覆盖层（呼吸笔画专用） ───
    // 优化：将所有圆点合并为一条路径，只触发一次shadowBlur计算
    // 原：每个圆点+梯形都触发shadowBlur ≈ 100次 → 现：仅1次
    if (breathing && points.length > 1) {
      ctx.save();
      ctx.shadowColor = inkConf.glowColor;
      ctx.shadowBlur = 4;
      ctx.fillStyle = inkConf.color;
      ctx.globalAlpha *= 0.5;
      ctx.beginPath();
      for (let i = 0; i < points.length; i++) {
        const p = points[i];
        const breath = Math.sin(this._time * variant.breathFreq + i * 0.3) * variant.breathAmp;
        const r = Math.max(0.5, (widths[i] + breath) / 2 * widthScale);
        const cx = px(p), cy = py(p);
        ctx.moveTo(cx + r, cy);
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.restore();
    }

    // ─── 笔画主体（无shadowBlur，纯粹形绘制） ───

    // 起笔墨滴
    {
      const fp = points[0];
      const fpx = px(fp), fpy = py(fp);
      const dropR = Math.max(1.5, widths[0] * 0.55 * widthScale);
      ctx.beginPath();
      ctx.arc(fpx, fpy, dropR, 0, Math.PI * 2);
      ctx.fill();
      const baseAngle = ((fpx * 73 + fpy * 137) % 628) / 100;
      const splatDist = dropR * 2.8;
      const splatR = Math.max(0.5, dropR * 0.2);
      for (let j = 0; j < 3; j++) {
        const angle = baseAngle + (Math.PI * 2 / 3) * j;
        ctx.beginPath();
        ctx.arc(fpx + Math.cos(angle) * splatDist, fpy + Math.sin(angle) * splatDist, splatR, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 每个点画圆
    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      const breath = breathing
        ? Math.sin(this._time * variant.breathFreq + i * 0.3) * variant.breathAmp
        : 0;
      const r = Math.max(0.5, (widths[i] + breath) / 2 * widthScale);

      const needsFade = fadeLen > 0 && i >= fadeStart;
      if (needsFade) {
        const fadeIdx = i - fadeStart;
        const fadeAlpha = 1 - (fadeIdx / fadeLen) * (fadeIdx / fadeLen);
        ctx.save();
        ctx.globalAlpha *= fadeAlpha;
      }

      ctx.beginPath();
      ctx.arc(px(p), py(p), r, 0, Math.PI * 2);
      ctx.fill();

      if (needsFade) ctx.restore();
    }

    // 梯形连接
    for (let i = 1; i < points.length; i++) {
      const p0 = points[i - 1];
      const p1 = points[i];
      const p0x = px(p0), p0y = py(p0);
      const p1x = px(p1), p1y = py(p1);

      const breath0 = breathing
        ? Math.sin(this._time * variant.breathFreq + (i - 1) * 0.3) * variant.breathAmp
        : 0;
      const breath1 = breathing
        ? Math.sin(this._time * variant.breathFreq + i * 0.3) * variant.breathAmp
        : 0;

      const r0 = Math.max(0.5, (widths[i - 1] + breath0) / 2 * widthScale);
      const r1 = Math.max(0.5, (widths[i] + breath1) / 2 * widthScale);

      const needsFade = fadeLen > 0 && i >= fadeStart;
      if (needsFade) {
        const idx0 = Math.max(0, (i - 1) - fadeStart);
        const idx1 = i - fadeStart;
        const alpha0 = 1 - (idx0 / fadeLen) * (idx0 / fadeLen);
        const alpha1 = 1 - (idx1 / fadeLen) * (idx1 / fadeLen);
        ctx.save();
        ctx.globalAlpha *= Math.min(alpha0, alpha1);
      }

      const angle = Math.atan2(p1y - p0y, p1x - p0x);
      const perpX = Math.cos(angle + Math.PI / 2);
      const perpY = Math.sin(angle + Math.PI / 2);

      ctx.beginPath();
      ctx.moveTo(p0x + perpX * r0, p0y + perpY * r0);
      ctx.lineTo(p1x + perpX * r1, p1y + perpY * r1);
      ctx.lineTo(p1x - perpX * r1, p1y - perpY * r1);
      ctx.lineTo(p0x - perpX * r0, p0y - perpY * r0);
      ctx.closePath();
      ctx.fill();

      if (needsFade) ctx.restore();
    }

    if (alpha < 1) ctx.restore();
    if (breathing && this._inkMeter && inkIntensity < 1.0) ctx.restore();
  }

  _calcWidths(points) {
    const { minWidth, maxWidth, speedThreshold, widthSmooth } = config.ink;
    // 复用缓存数组，只在长度变化时重新分配
    if (!this._widthsBuf || this._widthsBuf.length < points.length) {
      this._widthsBuf = new Array(points.length);
    }
    const widths = this._widthsBuf;
    widths[0] = (minWidth + maxWidth) * 0.5;

    for (let i = 1; i < points.length; i++) {
      const p0 = points[i - 1];
      const p1 = points[i];
      const x0 = p0.restX !== undefined ? p0.restX : p0.x;
      const y0 = p0.restY !== undefined ? p0.restY : p0.y;
      const x1 = p1.restX !== undefined ? p1.restX : p1.x;
      const y1 = p1.restY !== undefined ? p1.restY : p1.y;
      const dx = x1 - x0;
      const dy = y1 - y0;
      const d = Math.sqrt(dx * dx + dy * dy);
      const t0 = p0.time || 0;
      const t1 = p1.time || 0;
      const dt = t1 - t0;
      const speed = dt > 0.001 ? d / dt : 0;

      const t = Math.min(speed / speedThreshold, 1);
      const targetWidth = maxWidth - (maxWidth - minWidth) * t;
      widths[i] = widths[i - 1] * (1 - widthSmooth) + targetWidth * widthSmooth;
    }

    return widths;
  }

  // ──────────────────────────────────────────
  //  物理碰撞系统
  // ──────────────────────────────────────────

  _updatePhysics(dt) {
    const spirits = this._spiritMgr.getPhysicalSpirits();
    for (const s of spirits) {
      this._strokeMgr.applySpiritForce(s.x, s.y, s.velX, s.velY, s.spiritType);
    }
    const hasDynamic = this._strokeMgr.updatePhysics(dt);
    if (hasDynamic) {
      this._strokeCacheDirty = true;
      this._forceFullCacheRebuild = true;
    }
  }

  /**
   * 渲染返回按钮——左上角小圆形，使用btn-back.png图片（带透明背景）
   */
  _renderBackBtn(ctx) {
    const fCfg = config.finishButton;
    const inkCfg = config.inkMeter;
    const bR = fCfg.radius || 14;
    // 返回按钮在墨量条上方，贴左
    const bX = (fCfg.margin || 12) + bR;
    const bY = inkCfg.barY - 8 - bR;  // 在墨量条上方

    this._backBtnArea = { x: bX - bR, y: bY - bR, w: bR * 2, h: bR * 2 };

    ctx.save();
    ctx.globalAlpha = 0.55;

    if (this._backBtnImgReady && this._backBtnImg && this._backBtnImg.complete) {
      // 图片已加载且透明化完成——直接绘制图片
      const imgSize = bR * 1.6;
      ctx.drawImage(
        this._backBtnImg,
        bX - imgSize / 2,
        bY - imgSize / 2,
        imgSize,
        imgSize
      );
    } else {
      // 还在加载中——不显示fallback箭头，等图片加载完再显示
      // 这样避免了先显示普通箭头再变成自定义箭头的闪烁
    }

    ctx.restore();
  }

  /**
   * 渲染动态背景墨纹——缓慢流动的淡墨光斑，让画布"活"起来
   */
  _renderAmbientInk(ctx) {
    const t = this._time;
    const w = this.width;
    const h = this.height;

    ctx.save();
    ctx.globalAlpha = 0.018;

    // 3个缓慢漂移的墨斑
    for (let i = 0; i < 3; i++) {
      const cx = w * (0.2 + 0.3 * i) + Math.sin(t * 0.15 + i * 2.1) * 40;
      const cy = h * (0.3 + 0.2 * i) + Math.cos(t * 0.12 + i * 1.7) * 30;
      const r = 60 + Math.sin(t * 0.2 + i * 1.3) * 15;

      const gradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      gradient.addColorStop(0, 'rgba(26,26,26,0.15)');
      gradient.addColorStop(0.6, 'rgba(26,26,26,0.05)');
      gradient.addColorStop(1, 'rgba(26,26,26,0)');
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  _renderDynamicPoints(ctx) {
    const segments = this._strokeMgr.getDynamicSegments();
    if (segments.length === 0) return;

    ctx.save();
    for (const seg of segments) {
      const inkConf = INK_CONFIG[seg.inkType] || INK_CONFIG[INK_TYPES.XUAN];
      ctx.fillStyle = inkConf.color;
      ctx.shadowColor = inkConf.glowColor;
      ctx.shadowBlur = 6;
      for (const p of seg.points) {
        if (!p.isDynamic) continue;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.shadowBlur = 0;
    ctx.shadowColor = 'transparent';
    ctx.restore();
  }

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

    pctx.globalAlpha = 0.025;
    pctx.strokeStyle = '#8B7355';
    for (let i = 0; i < config.paper.fiberCount; i++) {
      const x = Math.random() * w;
      const y = Math.random() * h;
      const len = 15 + Math.random() * 50;
      const angle = Math.random() * Math.PI;
      pctx.beginPath();
      pctx.moveTo(x, y);
      pctx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
      pctx.lineWidth = 0.3 + Math.random() * 0.8;
      pctx.stroke();
    }
    pctx.globalAlpha = 1;
  }

  onResize(width, height) {
    this._generatePaperTexture();
    this._strokeCacheDirty = true;
    this._cachedStrokeCount = 0;
    this._strokeCache = null;
    this._inkBar.onResize(width, height);
    this._guideBtn.onResize(width, height);
    this._finishBtn.onResize(width, height);
    this._inkMeter.onResize(width, height);
    this._narrative.resize(width, height);
  }

  pause() { super.pause(); }
  resume() { super.resume(); }

  exit() {
    super.exit();
    if (this._unsubLoop) this._unsubLoop();
    if (this._unsubGuide) this._unsubGuide();
    if (this._unsubFusion) this._unsubFusion();
    if (this._unsubShakeSplash) this._unsubShakeSplash();
    this._strokeMgr.clear();
    this._connDetector.clear();
    this._loopDetector.clear();
    this._qiFlow.clear();
    this._spiritMgr.clear();
    this._particleBurst.clear();
    this._floatText.clear();
    this._narrative.clear();
    this._audioMgr.dispose();
    this._deviceShake.dispose();
    this._inkBar = null;
    this._guideBtn = null;
    this._finishBtn = null;
    this._inkMeter = null;
    this._glows = [];
    this._nodePositions.clear();
    this._currentStroke = null;
    this._paperCanvas = null;
    this._strokeCache = null;
    this._camera = null;
    this._forceFullCacheRebuild = false;
    this._lastFadeCheck = 0;
  }
}
