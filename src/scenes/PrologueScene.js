/**
 * @module PrologueScene
 * @description 墨脉序章·创世传说——自动演示引擎 + 自由游玩
 *              分两个阶段：
 *              1. demo 阶段：脚本驱动自动画笔，回路检测/墨灵诞生/融合走真实游戏逻辑
 *              2. freeplay 阶段：演示结束后用户可自由操作（不切换场景）
 *              字幕复用 NarrativeRenderer；效果复用 PlayScene 的各 Manager
 * @exports PrologueScene
 * @dependencies Scene, config, constants, eventBus, store, PROLOGUE_SCRIPT,
 *               StrokeManager, ConnectionDetector, LoopDetector, SpiritManager,
 *               QiFlowEngine, ParticleBurst, FloatText, AudioManager, NarrativeRenderer
 * @status complete
 */

import { Scene } from '../core/Scene.js';
import { config } from '../config.js';
import { INK_TYPES, INK_CONFIG, SPIRIT_CONFIG, SPIRIT_TYPES, EVENTS, NARRATIVE_PROMPTS } from '../constants.js';
import { eventBus } from '../eventBus.js';
import { store } from '../store.js';
import { StrokeManager } from '../entities/StrokeManager.js';
import { ConnectionDetector } from '../systems/ConnectionDetector.js';
import { LoopDetector } from '../systems/LoopDetector.js';
import { SpiritManager } from '../entities/SpiritManager.js';
import { QiFlowEngine } from '../effects/QiFlowEngine.js';
import { ParticleBurst } from '../effects/ParticleBurst.js';
import { FloatText } from '../effects/FloatText.js';
import { AudioManager } from '../core/AudioManager.js';
import { NarrativeRenderer } from '../systems/NarrativeRenderer.js';
import { dist } from '../utils/math.js';
import { PROLOGUE_SCRIPT } from '../data/prologue-script.js';

/** 回路光晕持续时间 */
const GLOW_DURATION = 0.8;
const GLOW_MAX_ALPHA = 0.35;

export class PrologueScene extends Scene {
  enter() {
    super.enter();

    // ─── 核心系统 ───
    this._strokeMgr = new StrokeManager();
    this._connDetector = new ConnectionDetector();
    this._loopDetector = new LoopDetector();
    this._spiritMgr = new SpiritManager();
    this._qiFlow = new QiFlowEngine();
    this._particleBurst = new ParticleBurst();
    this._floatText = new FloatText();
    this._audioMgr = new AudioManager();
    this._narrative = new NarrativeRenderer();
    this._narrative.resize(this.width, this.height);

    // ─── 序章状态 ───
    /** 'demo' | 'freeplay' */
    this._phase = 'demo';
    this._time = 0;
    this._scriptRunning = true;
    this._scriptAborted = false;
    /** 活跃的等待定时器（用于跳过时清理） */
    this._activeWaits = new Set();

    // ─── 自动绘制状态 ───
    /** @type {{ points:Array, inkType:string, duration:number, timer:number, currentIndex:number, visiblePoints:Array, resolve:Function }|null} */
    this._drawingState = null;
    /** 当前自动笔画使用的墨色（LOOP_DETECTED handler 需要） */
    this._currentAutoInkType = INK_TYPES.XUAN;

    // ─── 光晕列表 ───
    this._glows = [];

    // ─── 节点坐标映射 ───
    this._nodePositions = new Map();

    // ─── 自由绘制状态 ───
    /** @type {{ points:Array<{x:number,y:number,time:number}>, inkType:string }|null} */
    this._userStroke = null;
    /** 自由模式的当前墨色 */
    this._freePlayInk = INK_TYPES.XUAN;
    /** 自由模式可用的墨色列表（从 store 恢复） */
    this._freePlayInks = ['xuan'];
    /** 墨色圆点点击区域缓存 */
    this._inkDotAreas = [];
    /** 笔画宽度计算缓存 */
    this._widthsBuf = null;
    /** 返回按钮区域 */
    this._backBtnArea = null;

    // ─── 返回按钮图片（btn-back.png + 透明化） ───
    this._backBtnImgReady = false;
    this._backBtnImg = new Image();
    this._backBtnImg.onload = () => {
      const c = document.createElement('canvas');
      c.width = this._backBtnImg.naturalWidth;
      c.height = this._backBtnImg.naturalHeight;
      const cctx = c.getContext('2d');
      cctx.drawImage(this._backBtnImg, 0, 0);
      const imageData = cctx.getImageData(0, 0, c.width, c.height);
      const data = imageData.data;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i] > 230 && data[i + 1] > 230 && data[i + 2] > 230) {
          data[i + 3] = 0;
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

    // ─── 墨色解锁回调 ───
    this._spiritMgr.setUnlockCallback(({ inkType, narrativeKey }) => {
      if (narrativeKey && NARRATIVE_PROMPTS[narrativeKey]) {
        this._narrative.trigger(NARRATIVE_PROMPTS[narrativeKey], inkType, this._time, 1.0);
      }
      // 添加到自由绘制可用墨色
      if (!this._freePlayInks.includes(inkType)) {
        this._freePlayInks.push(inkType);
      }
      // 长卷记录
      store.addScrollSegment({ type: 'inkUnlock', inkType });
    });

    // ─── 事件监听：回路检测 ───
    this._unsubLoop = eventBus.on(EVENTS.LOOP_DETECTED, (data) => {
      const inkType = this._currentAutoInkType;

      // 光晕 + 气流
      this._glows.push({ nodes: data.nodes, startTime: this._time });
      this._qiFlow.addLoop(data, inkType);

      // 墨灵诞生
      const bornType = this._spiritMgr.spawnSpirit(data, inkType, this._loopDetector.getLoops());

      // 粒子 + 飘字
      let cx = 0, cy = 0;
      for (const n of data.loop.nodes) { cx += n.x; cy += n.y; }
      cx /= data.loop.nodes.length; cy /= data.loop.nodes.length;

      const inkConf = INK_CONFIG[inkType] || INK_CONFIG[INK_TYPES.XUAN];
      this._particleBurst.trigger(cx, cy, inkConf.color);

      const spiritName = SPIRIT_CONFIG[bornType] ? SPIRIT_CONFIG[bornType].name : '墨灵';
      this._floatText.trigger(cx, cy, spiritName);

      this._audioMgr.playLoopClose();
      setTimeout(() => { this._audioMgr.playSpiritBorn(); }, 100);

      // 墨龙诞生叙事
      if (bornType === SPIRIT_TYPES.MOLONG) {
        this._narrative.trigger(NARRATIVE_PROMPTS.molongBorn, INK_TYPES.JIN, this._time, 0.5);
      }

      // 长卷记录
      const rarity = SPIRIT_CONFIG[bornType] ? SPIRIT_CONFIG[bornType].rarity : 1;
      store.addScrollSegment({
        type: 'spirit', inkType, spiritType: bornType, rarity,
        position: { x: cx, y: cy },
      });
      store.addScrollSegment({
        type: 'loop', inkType, rarity: 1,
        position: { x: cx, y: cy },
      });
    });

    // ─── 事件监听：融合 ───
    this._unsubFusion = eventBus.on(EVENTS.SPIRIT_FUSION, (data) => {
      this._floatText.trigger(data.x, data.y, '融合');
      this._audioMgr.playSpiritBorn();
      const inkConf = INK_CONFIG[data.inkType] || INK_CONFIG[INK_TYPES.XUAN];
      this._particleBurst.trigger(data.x, data.y, inkConf.color);

      store.addFusionCountTotal(1);
      store.addScrollSegment({
        type: 'fusion',
        inkType: data.inkType || this._currentAutoInkType,
        position: { x: data.x, y: data.y },
      });
    });

    // ─── 宣纸纹理 ───
    this._generatePaperTexture();

    // ─── 开始播放脚本 ───
    this._playScript();
  }

  // ──────────────────────────────────────────
  //  脚本播放引擎
  // ──────────────────────────────────────────

  async _playScript() {
    const steps = PROLOGUE_SCRIPT.steps;

    for (let i = 0; i < steps.length; i++) {
      if (this._scriptAborted) break;

      const step = steps[i];

      // 等待延迟
      if (step.delay > 0) {
        await this._wait(step.delay);
        if (this._scriptAborted) break;
      }

      // 显示字幕
      if (step.subtitle) {
        const sub = step.subtitle;
        const extendDuration = Math.max(0, sub.hold - config.narrative.promptHold);
        this._narrative.trigger(sub.text, sub.inkType, this._time, extendDuration);
      }

      // 执行操作
      if (step.action) {
        await this._executeAction(step.action);
        if (this._scriptAborted) break;
      }
    }

    // 脚本播完
    this._scriptRunning = false;
  }

  async _executeAction(action) {
    switch (action.type) {
      case 'stroke':
        await this._autoStroke(action.points, action.inkType, action.drawDuration);
        break;
      case 'fusion':
        await this._autoFusion(action.spiritIndexA, action.spiritIndexB);
        break;
      case 'burst': {
        for (const s of action.strokes) {
          if (this._scriptAborted) break;
          await this._autoStroke(s.points, s.inkType, action.drawDuration || 1.0);
          await this._wait(action.interval || 0.5);
        }
        break;
      }
    }
  }

  // ──────────────────────────────────────────
  //  自动画笔引擎
  // ──────────────────────────────────────────

  /**
   * 自动画一笔——返回 Promise，画完后 resolve
   */
  _autoStroke(points, inkType, duration) {
    return new Promise(resolve => {
      this._drawingState = {
        points,
        inkType,
        duration,
        timer: 0,
        currentIndex: 0,
        visiblePoints: [],
        resolve,
      };
    });
  }

  /**
   * 每帧更新自动绘制进度
   */
  _updateAutoDraw(dt) {
    const ds = this._drawingState;
    if (!ds) return;

    ds.timer += dt;
    const progress = Math.min(ds.timer / ds.duration, 1.0);
    const targetIdx = Math.min(Math.floor(progress * ds.points.length), ds.points.length);

    while (ds.currentIndex < targetIdx) {
      ds.visiblePoints.push({
        x: ds.points[ds.currentIndex].x,
        y: ds.points[ds.currentIndex].y,
        time: this._time,
      });
      ds.currentIndex++;
    }

    if (progress >= 1.0) {
      // 补齐剩余点
      while (ds.currentIndex < ds.points.length) {
        ds.visiblePoints.push({
          x: ds.points[ds.currentIndex].x,
          y: ds.points[ds.currentIndex].y,
          time: this._time,
        });
        ds.currentIndex++;
      }

      // 送入 StrokeManager → 触发真实回路检测
      const allPoints = ds.points.map((p, i) => ({
        x: p.x, y: p.y,
        time: this._time - ds.duration + (i / ds.points.length) * ds.duration,
      }));

      this._currentAutoInkType = ds.inkType;
      const stroke = this._strokeMgr.addStroke(allPoints, ds.inkType);
      stroke.createdAt = this._time + 99999; // 序章期间不淡出

      this._runDetection();

      const resolve = ds.resolve;
      this._drawingState = null;
      resolve(stroke);
    }
  }

  // ──────────────────────────────────────────
  //  融合触发
  // ──────────────────────────────────────────

  async _autoFusion(indexA, indexB) {
    const spirits = this._spiritMgr._spirits;
    if (spirits.length <= Math.max(indexA, indexB)) return;
    const a = spirits[indexA];
    const b = spirits[indexB];
    if (!a || !b) return;

    // 绕过冷却
    this._spiritMgr._lastFusionTime = 0;
    this._spiritMgr._performFusion(a, b);
  }

  // ──────────────────────────────────────────
  //  回路检测链
  // ──────────────────────────────────────────

  _runDetection() {
    const allNodes = this._strokeMgr.getNodes();
    const result = this._connDetector.detect(allNodes);
    this._nodePositions.clear();
    for (const node of allNodes) {
      this._nodePositions.set(node.id, { x: node.x, y: node.y });
    }
    this._loopDetector.detect(result.adjacency, this._nodePositions);
  }

  // ──────────────────────────────────────────
  //  等待工具
  // ──────────────────────────────────────────

  _wait(seconds) {
    return new Promise(resolve => {
      const timer = setTimeout(() => {
        this._activeWaits.delete(timer);
        resolve();
      }, seconds * 1000);
      this._activeWaits.add(timer);
    });
  }

  // ──────────────────────────────────────────
  //  每帧更新
  // ──────────────────────────────────────────

  update(dt, input) {
    this._time += dt;

    // ─── demo 阶段 ───
    if (this._phase === 'demo') {
      // 更新自动绘制
      this._updateAutoDraw(dt);

      // 跳过检测（脚本播放中）
      if (input.justPressed && this._scriptRunning) {
        this._skipDemo();
        return;
      }

      // 脚本播完后 → 进入自由模式
      if (!this._scriptRunning) {
        this._enterFreePlay();
      }
    }

    // ─── freeplay 阶段 ───
    if (this._phase === 'freeplay') {
      this._handleFreePlayInput(dt, input);
    }

    // ─── 更新子系统 ───
    this._spiritMgr.update(dt, this._nodePositions);
    this._qiFlow.update(dt);
    this._particleBurst.update(dt);
    this._floatText.update(dt);
    this._narrative.update(dt, this._time);

    // 清理过期光晕
    this._glows = this._glows.filter(g => (this._time - g.startTime) < GLOW_DURATION);
  }

  // ──────────────────────────────────────────
  //  自由绘制输入处理
  // ──────────────────────────────────────────

  _handleFreePlayInput(dt, input) {
    // ─── 返回按钮检测 ───
    if (input.justPressed && this._backBtnArea) {
      const a = this._backBtnArea;
      if (input.x >= a.x && input.x <= a.x + a.w && input.y >= a.y && input.y <= a.y + a.h) {
        this._exitToMenu();
        return;
      }
    }

    // ─── 墨色切换检测（底部圆点） ───
    if (input.justPressed) {
      const inkDotHit = this._hitTestInkDots(input.x, input.y);
      if (inkDotHit) {
        this._freePlayInk = inkDotHit;
        return;
      }
    }

    // ─── 开始新笔画 ───
    if (input.justPressed) {
      this._userStroke = {
        points: [{ x: input.x, y: input.y, time: this._time }],
        inkType: this._freePlayInk,
      };
      this._audioMgr.init();
    }

    // ─── 持续记录笔画点 ───
    if (input.isDown && this._userStroke) {
      const pts = this._userStroke.points;
      const last = pts[pts.length - 1];
      const dx = input.x - last.x;
      const dy = input.y - last.y;
      if (Math.sqrt(dx * dx + dy * dy) >= config.ink.minSampleDist) {
        pts.push({ x: input.x, y: input.y, time: this._time });
      }
    }

    // ─── 结束笔画 ───
    if (input.justReleased && this._userStroke) {
      if (this._userStroke.points.length > 1) {
        this._currentAutoInkType = this._userStroke.inkType;
        const stroke = this._strokeMgr.addStroke(this._userStroke.points, this._userStroke.inkType);
        stroke.createdAt = this._time + 99999;
        this._runDetection();
      }
      this._userStroke = null;
    }
  }

  // ──────────────────────────────────────────
  //  阶段切换
  // ──────────────────────────────────────────

  /** 跳过演示 */
  _skipDemo() {
    this._scriptAborted = true;
    // 清理所有等待中的定时器
    for (const timer of this._activeWaits) {
      clearTimeout(timer);
    }
    this._activeWaits.clear();
    // 清理正在绘制的笔画
    if (this._drawingState) {
      const resolve = this._drawingState.resolve;
      this._drawingState = null;
      resolve(null);
    }
    this._scriptRunning = false;
    this._narrative.trigger('现在，轮到你了', INK_TYPES.XUAN, this._time, 3.0);
  }

  /** 演示自然结束 → 进入自由模式 */
  _enterFreePlay() {
    this._phase = 'freeplay';
    // 同步已解锁墨色
    const unlockedInks = store._state?.narrative?.unlockedInks || ['xuan'];
    this._freePlayInks = [...unlockedInks];
    this._freePlayInk = INK_TYPES.XUAN;
  }

  /** 退出到菜单 */
  _exitToMenu() {
    // 标记序章已完成，并指示菜单直接显示模式选择面板
    store.set('prologueCompleted', true);
    store.set('skipToModeSelect', true);
    import('./MenuScene.js').then(({ MenuScene }) => {
      this.game.sceneManager.change(MenuScene);
    });
  }

  // ──────────────────────────────────────────
  //  渲染
  // ──────────────────────────────────────────

  render(ctx) {
    const { width, height } = this.game;

    // 1. 宣纸背景
    if (this._paperCanvas) {
      ctx.drawImage(this._paperCanvas, 0, 0);
    } else {
      ctx.fillStyle = config.canvas.bgColor;
      ctx.fillRect(0, 0, width, height);
    }

    // 2. 动态背景墨纹
    this._renderAmbientInk(ctx);

    // 3. 已完成的笔画
    this._renderStrokes(ctx);

    // 4. 正在绘制的笔画（自动或用户）
    this._renderDrawingStroke(ctx);

    // 5. 连接线
    this._renderConnections(ctx);

    // 6. 气流
    this._qiFlow.render(ctx);

    // 7. 光晕
    this._renderGlows(ctx);

    // 8. 墨灵
    this._spiritMgr.render(ctx, this._time);

    // 9. 粒子
    this._particleBurst.render(ctx);

    // 10. 飘字
    this._floatText.render(ctx);

    // 11. UI 层
    if (this._phase === 'freeplay') {
      this._renderBackBtn(ctx);
      this._renderInkDots(ctx, width, height);
      this._renderFreePlayHint(ctx, width, height);
    }

    // 12. 字幕（最顶层）
    this._narrative.render(ctx, this._time);
  }

  // ──────────────────────────────────────────
  //  笔画渲染
  // ──────────────────────────────────────────

  _renderStrokes(ctx) {
    const strokes = this._strokeMgr.getStrokes();
    for (const stroke of strokes) {
      this._renderSingleStroke(ctx, stroke.points, stroke.inkType);
    }
  }

  _renderSingleStroke(ctx, points, inkType) {
    if (!points || points.length < 2) return;

    const inkConf = INK_CONFIG[inkType] || INK_CONFIG[INK_TYPES.XUAN];
    const widths = this._calcWidths(points);

    ctx.save();
    ctx.fillStyle = inkConf.color;

    // 起笔墨滴
    const dropR = Math.max(1.5, widths[0] * 0.55);
    ctx.beginPath();
    ctx.arc(points[0].x, points[0].y, dropR, 0, Math.PI * 2);
    ctx.fill();

    // 墨点飞溅
    const baseAngle = ((points[0].x * 73 + points[0].y * 137) % 628) / 100;
    const splatDist = dropR * 2.8;
    const splatR = Math.max(0.5, dropR * 0.2);
    for (let j = 0; j < 3; j++) {
      const angle = baseAngle + (Math.PI * 2 / 3) * j;
      ctx.beginPath();
      ctx.arc(
        points[0].x + Math.cos(angle) * splatDist,
        points[0].y + Math.sin(angle) * splatDist,
        splatR, 0, Math.PI * 2
      );
      ctx.fill();
    }

    // 每个点画圆
    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      const r = Math.max(0.5, widths[i] / 2);
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 梯形连接
    for (let i = 1; i < points.length; i++) {
      const p0 = points[i - 1];
      const p1 = points[i];
      const r0 = Math.max(0.5, widths[i - 1] / 2);
      const r1 = Math.max(0.5, widths[i] / 2);
      const angle = Math.atan2(p1.y - p0.y, p1.x - p0.x);
      const perpX = Math.cos(angle + Math.PI / 2);
      const perpY = Math.sin(angle + Math.PI / 2);

      ctx.beginPath();
      ctx.moveTo(p0.x + perpX * r0, p0.y + perpY * r0);
      ctx.lineTo(p1.x + perpX * r1, p1.y + perpY * r1);
      ctx.lineTo(p1.x - perpX * r1, p1.y - perpY * r1);
      ctx.lineTo(p0.x - perpX * r0, p0.y - perpY * r0);
      ctx.closePath();
      ctx.fill();
    }

    // 淡发光层
    ctx.save();
    ctx.shadowColor = inkConf.glowColor;
    ctx.shadowBlur = 3;
    ctx.globalAlpha *= 0.3;
    ctx.beginPath();
    for (let i = 0; i < points.length; i++) {
      const r = Math.max(0.5, widths[i] / 2);
      ctx.moveTo(points[i].x + r, points[i].y);
      ctx.arc(points[i].x, points[i].y, r, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.restore();

    ctx.restore();
  }

  _calcWidths(points) {
    const { minWidth, maxWidth, speedThreshold, widthSmooth } = config.ink;
    if (!this._widthsBuf || this._widthsBuf.length < points.length) {
      this._widthsBuf = new Array(points.length);
    }
    const widths = this._widthsBuf;
    widths[0] = (minWidth + maxWidth) * 0.5;

    for (let i = 1; i < points.length; i++) {
      const p0 = points[i - 1];
      const p1 = points[i];
      const dx = p1.x - p0.x;
      const dy = p1.y - p0.y;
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
  //  正在绘制的笔画渲染（自动/用户）
  // ──────────────────────────────────────────

  _renderDrawingStroke(ctx) {
    // 自动绘制中的笔画
    if (this._drawingState && this._drawingState.visiblePoints.length > 1) {
      const ds = this._drawingState;
      const inkConf = INK_CONFIG[ds.inkType] || INK_CONFIG[INK_TYPES.XUAN];
      ctx.save();
      ctx.strokeStyle = inkConf.color;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.shadowColor = inkConf.glowColor;
      ctx.shadowBlur = 4;

      ctx.beginPath();
      ctx.moveTo(ds.visiblePoints[0].x, ds.visiblePoints[0].y);
      for (let i = 1; i < ds.visiblePoints.length; i++) {
        ctx.lineTo(ds.visiblePoints[i].x, ds.visiblePoints[i].y);
      }
      ctx.stroke();

      // 末端发光点（书写中的笔尖）
      const last = ds.visiblePoints[ds.visiblePoints.length - 1];
      ctx.fillStyle = inkConf.color;
      ctx.beginPath();
      ctx.arc(last.x, last.y, 3, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    // 用户绘制中的笔画
    if (this._userStroke && this._userStroke.points.length > 1) {
      const pts = this._userStroke.points;
      const inkConf = INK_CONFIG[this._userStroke.inkType] || INK_CONFIG[INK_TYPES.XUAN];
      ctx.save();
      ctx.strokeStyle = inkConf.color;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.shadowColor = inkConf.glowColor;
      ctx.shadowBlur = 4;

      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i].x, pts[i].y);
      }
      ctx.stroke();
      ctx.restore();
    }
  }

  // ──────────────────────────────────────────
  //  连接线 + 光晕 + 背景墨纹
  // ──────────────────────────────────────────

  _renderConnections(ctx) {
    const connections = this._connDetector.getConnections();
    if (connections.length === 0) return;

    ctx.save();
    ctx.strokeStyle = 'rgba(26,26,26,0.4)';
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

  _renderAmbientInk(ctx) {
    const t = this._time;
    const w = this.width;
    const h = this.height;

    ctx.save();
    ctx.globalAlpha = 0.018;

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

  // ──────────────────────────────────────────
  //  自由模式 UI
  // ──────────────────────────────────────────

  _renderBackBtn(ctx) {
    const bR = 14;
    const bX = 12 + bR;
    const bY = 12 + bR;

    this._backBtnArea = { x: bX - bR, y: bY - bR, w: bR * 2, h: bR * 2 };

    ctx.save();
    ctx.globalAlpha = 0.55;

    if (this._backBtnImgReady && this._backBtnImg && this._backBtnImg.complete) {
      const imgSize = bR * 1.6;
      ctx.drawImage(
        this._backBtnImg,
        bX - imgSize / 2,
        bY - imgSize / 2,
        imgSize,
        imgSize
      );
    } else {
      // 加载中不显示fallback，避免闪烁
    }

    ctx.restore();
  }

  _renderInkDots(ctx, width, height) {
    const dots = this._freePlayInks;
    if (dots.length <= 1) return;

    const dotR = 10;
    const gap = 8;
    const totalW = dots.length * dotR * 2 + (dots.length - 1) * gap;
    const startX = (width - totalW) / 2 + dotR;
    const y = height - 40;

    this._inkDotAreas = [];

    for (let i = 0; i < dots.length; i++) {
      const inkType = dots[i];
      const inkConf = INK_CONFIG[inkType] || INK_CONFIG[INK_TYPES.XUAN];
      const x = startX + i * (dotR * 2 + gap);
      const isSelected = inkType === this._freePlayInk;

      ctx.save();
      ctx.globalAlpha = isSelected ? 0.9 : 0.45;

      if (isSelected) {
        ctx.shadowColor = inkConf.glowColor;
        ctx.shadowBlur = 6;
      }

      ctx.fillStyle = inkConf.color;
      ctx.beginPath();
      ctx.arc(x, y, dotR, 0, Math.PI * 2);
      ctx.fill();

      if (isSelected) {
        ctx.strokeStyle = 'rgba(196,149,58,0.7)';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      ctx.restore();

      this._inkDotAreas.push({ x: x - dotR, y: y - dotR, w: dotR * 2, h: dotR * 2, inkType });
    }
  }

  _hitTestInkDots(px, py) {
    if (!this._inkDotAreas) return null;
    for (const dot of this._inkDotAreas) {
      if (px >= dot.x && px <= dot.x + dot.w && py >= dot.y && py <= dot.y + dot.h) {
        return dot.inkType;
      }
    }
    return null;
  }

  _renderFreePlayHint(ctx, width, height) {
    // 首次自由操作时显示淡提示
    if (this._time < 1) return;
    const alpha = Math.max(0, 0.25 - (this._time - 0) * 0.02);
    if (alpha <= 0) return;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(26,26,26,0.5)';
    ctx.font = '12px serif';
    ctx.textAlign = 'center';
    ctx.fillText('画一个圈，首尾相连', width / 2, height - 70);
    ctx.restore();
  }

  // ──────────────────────────────────────────
  //  宣纸纹理
  // ──────────────────────────────────────────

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
    this._narrative.resize(width, height);
  }

  exit() {
    super.exit();

    this._scriptAborted = true;
    for (const timer of this._activeWaits) {
      clearTimeout(timer);
    }
    this._activeWaits.clear();

    if (this._unsubLoop) this._unsubLoop();
    if (this._unsubFusion) this._unsubFusion();

    this._strokeMgr.clear();
    this._connDetector.clear();
    this._loopDetector.clear();
    this._spiritMgr.clear();
    this._qiFlow.clear();
    this._particleBurst.clear();
    this._floatText.clear();
    this._narrative.clear();
    this._audioMgr.dispose();

    this._drawingState = null;
    this._userStroke = null;
    this._glows = [];
    this._nodePositions.clear();
    this._paperCanvas = null;
  }
}
