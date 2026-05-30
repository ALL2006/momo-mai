/**
 * @module PlayScene
 * @description 主画布场景——宣纸纹理背景 + 墨迹渲染引擎 + 回路检测 + 墨灵系统 + 四种墨切换
 *              核心体验：手指在宣纸上画墨迹，端点自动连接，闭合回路触发墨灵诞生
 *              墨灵交互：点击墨灵触发欢喜反应（弹跳+亮度闪烁）
 *              粒子爆发：墨灵诞生时粒子散射
 *              飘字特效：墨灵诞生时"+1"金色文字上飘
 *              音效系统：回路闭合音+诞生音+点击音（OscillatorNode程序生成）
 *              UI覆盖层：左上角完成按钮 + 右上角图鉴按钮 + 底部墨色栏
 *              画布缩放：双指pinch缩放+平移，Camera系统管理世界/屏幕坐标转换
 *              性能优化：已完成笔画离屏Canvas缓存，跳过逐笔画重绘
 *              笔画特效：起笔墨滴 + 收笔渐隐
 *              场景流转：完成按钮→EndScene / 图鉴按钮→GuideScene → 再画一幅→PlayScene
 * @exports PlayScene
 * @dependencies Scene, config, constants, eventBus, store, Camera, StrokeManager, ConnectionDetector, LoopDetector, QiFlowEngine, SpiritManager, InkBar, GuideButton, FinishButton, ParticleBurst, AudioManager, FloatText
 * @status complete
 */

import { Scene } from '../core/Scene.js';
import { config } from '../config.js';
import { INK_TYPES, INK_CONFIG, SPIRIT_CONFIG, EVENTS } from '../constants.js';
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
import { dist } from '../utils/math.js';

/** 回路光晕持续时间（秒） */
const GLOW_DURATION = 0.8;
/** 回路光晕最大透明度 */
const GLOW_MAX_ALPHA = 0.35;
/** 连接虚线透明度 */
const CONNECTION_ALPHA = 0.4;

// ─── 笔画缓存世界空间参数 ───
// 缓存大小为设计稿的3倍，原点偏移1倍，覆盖世界坐标 [-designW, -designH] 到 [2*designW, 2*designH]
// 这样在 zoom out 到 0.4x 并适度平移后，笔画仍能被缓存完整保留
const CACHE_SCALE = 3;
const CACHE_W = Math.ceil(config.canvas.designWidth * CACHE_SCALE);
const CACHE_H = Math.ceil(config.canvas.designHeight * CACHE_SCALE);
/** 缓存内世界原点偏移（世界坐标0,0对应缓存像素此位置） */
const CACHE_OX = Math.ceil(config.canvas.designWidth);
const CACHE_OY = Math.ceil(config.canvas.designHeight);

export class PlayScene extends Scene {
  enter() {
    super.enter();

    /** @type {Camera} 画布摄像机——管理缩放和平移 */
    this._camera = new Camera();

    /** @type {StrokeManager} 笔画管理器 */
    this._strokeMgr = new StrokeManager();
    /** @type {ConnectionDetector} 端点连接检测器 */
    this._connDetector = new ConnectionDetector();
    /** @type {LoopDetector} 回路检测器 */
    this._loopDetector = new LoopDetector();
    /** @type {QiFlowEngine} 气流引擎——光点沿回路流动 */
    this._qiFlow = new QiFlowEngine();

    /** @type {SpiritManager} 墨灵管理器——回路闭合时诞生墨灵 */
    this._spiritMgr = new SpiritManager();

    /** @type {ParticleBurst} 粒子爆发效果——墨灵诞生时散射 */
    this._particleBurst = new ParticleBurst();

    /** @type {FloatText} 飘字特效——墨灵诞生时"+1"金色文字上飘 */
    this._floatText = new FloatText();

    /** @type {AudioManager} 音效管理器——OscillatorNode程序生成音效 */
    this._audioMgr = new AudioManager();

    /** @type {InkBar} 底部墨色选择栏 */
    this._inkBar = new InkBar(this.width, this.height);

    /** @type {GuideButton} 右上角图鉴按钮 */
    this._guideBtn = new GuideButton(this.width, this.height);

    /** @type {FinishButton} 左上角完成按钮（画了至少1笔后显示） */
    this._finishBtn = new FinishButton(this.width, this.height);

    /** @type {InkMeter} 墨量HUD——顶部墨量条，显示剩余墨量 */
    this._inkMeter = new InkMeter(this.width, this.height);

    // 墨灵>=3时解锁金墨
    this._spiritMgr.setUnlockJinCallback(() => {
      if (this._inkBar) this._inkBar.unlockJin();
    });

    /** @type {Object|null} 当前正在画的笔画 */
    this._currentStroke = null;
    /** 当前墨色类型 */
    this._inkType = INK_TYPES.XUAN;
    /** 全局时间（秒，用于呼吸动画） */
    this._time = 0;

    /**
     * 活跃的光晕特效列表
     * @type {Array<{nodes:Array, startTime:number}>}
     */
    this._glows = [];

    /**
     * 节点ID→坐标映射（每次连接检测后更新）
     * @type {Map<string, {x:number, y:number}>}
     */
    this._nodePositions = new Map();

    /** 游戏统计——笔画数量 */
    this._strokeCount = 0;
    /** 游戏统计——回路数量 */
    this._loopCount = 0;

    /** 是否正在切换场景（防止重复触发） */
    this._transitioning = false;

    // ─── 性能优化：离屏Canvas缓存已完成笔画 ───
    /** @type {HTMLCanvasElement|null} 笔画缓存画布 */
    this._strokeCache = null;
    /** 缓存是否需要重建 */
    this._strokeCacheDirty = true;
    /** 缓存中已渲染的笔画数量（用于判断是否需要更新） */
    this._cachedStrokeCount = 0;

    // ─── 笔画渐隐系统 ───
    /** 上次渐隐检查时间（秒），用于定期触发缓存重建 */
    this._lastFadeCheck = 0;
    /** 是否需要全量重建缓存（渐隐导致alpha变化时需要） */
    this._forceFullCacheRebuild = false;

    // 监听回路检测事件——添加光晕特效 + 气流光点 + 墨灵诞生 + 粒子爆发 + 音效 + 统计 + 墨量回收
    this._unsubLoop = eventBus.on(EVENTS.LOOP_DETECTED, (data) => {
      // 统计：回路+1
      this._loopCount++;

      this._glows.push({
        nodes: data.nodes,
        startTime: this._time,
      });
      // 为回路创建气流墨滴（传递当前墨色，让墨滴颜色跟随墨色）
      this._qiFlow.addLoop(data, this._inkType);

      // 在回路中心诞生墨灵（传入已有回路列表用于嵌套检测），获取墨灵类型
      const bornType = this._spiritMgr.spawnSpirit(data, this._inkType, this._loopDetector.getLoops());

      // 积分计算：基础分 × 稀有度倍率
      const rarity = SPIRIT_CONFIG[bornType] ? SPIRIT_CONFIG[bornType].rarity : 1;
      const multiplier = config.scoring.rarityMultiplier[rarity] || 1;
      const points = config.scoring.basePoints * multiplier;
      store.addScore(points);

      // 计算回路周长（用于墨量回收）
      const nodes = data.loop.nodes;
      let perimeter = 0;
      for (let i = 0; i < nodes.length; i++) {
        const curr = nodes[i];
        const next = nodes[(i + 1) % nodes.length];
        perimeter += dist(curr.x, curr.y, next.x, next.y);
      }
      // 回路闭合回收墨量
      this._inkMeter.recover(perimeter);

      // 计算回路中心坐标（用于粒子爆发）
      let cx = 0;
      let cy = 0;
      for (const n of nodes) {
        cx += n.x;
        cy += n.y;
      }
      cx /= nodes.length;
      cy /= nodes.length;

      // 触发粒子爆发（使用当前墨色）
      const inkConf = INK_CONFIG[this._inkType] || INK_CONFIG[INK_TYPES.XUAN];
      this._particleBurst.trigger(cx, cy, inkConf.color);

      // 触发飘字特效（显示实际得分）
      this._floatText.trigger(cx, cy, `+${points}`);

      // 播放回路闭合音
      this._audioMgr.playLoopClose();

      // 延迟播放诞生音（闭合音之后100ms）
      setTimeout(() => {
        this._audioMgr.playSpiritBorn();
      }, 100);
    });

    // 监听图鉴按钮事件——写入统计到store，push GuideScene
    this._unsubGuide = eventBus.on(EVENTS.GUIDE_OPEN, () => {
      // 写入统计到 store（含墨色分布+墨灵类型分布，供 GuideScene 读取）
      store.setStats({
        spiritCount: this._spiritMgr.getSpiritCount(),
        strokeCount: this._strokeCount,
        loopCount: this._loopCount,
        inkDistribution: this._spiritMgr.getInkDistribution(),
        spiritTypeDistribution: this._spiritMgr.getSpiritTypeDistribution(),
        discoveredTypes: this._spiritMgr.getDiscoveredTypes(),
        duration: this._time,
      });
      // 动态导入并 push GuideScene（PlayScene 暂停）
      import('./GuideScene.js').then(({ GuideScene }) => {
        this.game.sceneManager.push(GuideScene);
      });
    });

    // 监听墨灵融合事件——加分+粒子特效+飘字+墨量回收
    this._unsubFusion = eventBus.on(EVENTS.SPIRIT_FUSION, (data) => {
      const fusionPoints = config.scoring.fusionBonus;
      store.addScore(fusionPoints);
      this._floatText.trigger(data.x, data.y, `融合 +${fusionPoints}`);
      // 融合音效（复用诞生音）
      this._audioMgr.playSpiritBorn();
      // 融合粒子爆发
      const inkConf = INK_CONFIG[data.inkType] || INK_CONFIG[INK_TYPES.XUAN];
      this._particleBurst.trigger(data.x, data.y, inkConf.color);
      // 融合回收墨量
      this._inkMeter.recoverFusion();
    });

    // 生成宣纸纹理（离屏Canvas，一次性生成）
    this._generatePaperTexture();
  }

  /**
   * 每帧更新——处理双指缩放 → 墨色栏 → UI按钮 → 墨灵检测 → 笔画收集
   * 输入优先级：双指缩放 > 墨色栏 > 图鉴按钮 > 完成按钮 > 墨灵点击 > 笔画绘制
   *
   * @param {number} dt
   * @param {import('../core/InputManager.js').InputManager} input
   */
  update(dt, input) {
    this._time += dt;

    // ─── 0. 双指缩放/平移处理（最高优先级） ───
    if (input.isPinching) {
      if (input.pinchScale !== 0) {
        this._camera.zoom(input.pinchScale, input._lastPinchCenter.x, input._lastPinchCenter.y);
      }
      if (input.panDx !== 0 || input.panDy !== 0) {
        this._camera.pan(input.panDx, input.panDy);
      }
      input.resetPinchState();
      // 双指期间不处理其他输入
      this._camera.update(dt);
      return;
    }
    input.resetPinchState();
    this._camera.update(dt);

    // ─── ① 墨色栏（最高优先级，底部UI） ───
    this._inkBar.update(dt, input);
    this._inkType = this._inkBar.getCurrentInk();

    // ─── ①½ 更新墨量计的墨色类型 ───
    this._inkMeter.setInkType(this._inkType);

    // 判断输入是否在墨栏区域
    const inBar = this._inkBar.containsPoint(input.x, input.y);

    // ─── ② UI按钮（在墨灵和笔画之前处理） ───
    let inputConsumed = false;

    if (input.justPressed && !inBar && !this._transitioning) {
      // 图鉴按钮检测
      if (this._guideBtn.containsPoint(input.x, input.y)) {
        this._guideBtn.update(dt, input);
        inputConsumed = true;
      }
      // 完成按钮检测
      else if (this._finishBtn.update(dt, input)) {
        inputConsumed = true;
        this._triggerEnd();
      }
    }

    // ─── ③ 更新完成按钮可见性（至少画了1笔才显示） ───
    this._finishBtn.setVisible(
      this._strokeCount >= config.finishButton.minStrokes
    );

    // ─── ④ 墨灵点击检测（需要将屏幕坐标转换为世界坐标） ───
    if (input.justPressed && !inBar && !inputConsumed) {
      // 将屏幕坐标转换为世界坐标（用于墨灵hitTest）
      const worldPos = this._camera.screenToWorld(input.x, input.y);
      const hitSpirit = this._spiritMgr.hitTest(worldPos.x, worldPos.y, this._time);
      if (hitSpirit) {
        // 命中墨灵 → 触发欢喜反应 + 播放点击音
        this._spiritMgr.react(hitSpirit, this._time);
        this._audioMgr.playSpiritTap();
        // 标记输入已消费（不开始笔画）
      } else {
        // 未命中墨灵 → 开始新笔画（使用世界坐标）
        // 墨量耗尽时不能开始新笔画
        if (this._inkMeter.isDepleted()) return;
        const worldPt = this._camera.screenToWorld(input.x, input.y);
        this._currentStroke = {
          points: [{ x: worldPt.x, y: worldPt.y, time: this._time }],
          inkType: this._inkType,
        };
        eventBus.emit(EVENTS.STROKE_START, { x: worldPt.x, y: worldPt.y });

        // 首次触摸时初始化AudioContext（需要在用户交互后创建）
        this._audioMgr.init();
      }
    }

    // ─── ⑤ 持续记录笔画点（手指移动中，转换为世界坐标） ───
    if (input.isDown && this._currentStroke) {
      const worldPos = this._camera.screenToWorld(input.x, input.y);
      const pts = this._currentStroke.points;
      const last = pts[pts.length - 1];
      const dx = worldPos.x - last.x;
      const dy = worldPos.y - last.y;
      const dist = Math.sqrt(dx * dx + dy * dy);

      // 只有移动超过最小采样间距才记录，避免点堆积
      if (dist >= config.ink.minSampleDist) {
        pts.push({ x: worldPos.x, y: worldPos.y, time: this._time });
      }
    }

    // ─── ⑥ 结束笔画 ───
    if (input.justReleased && this._currentStroke) {
      if (this._currentStroke.points.length > 1) {
        // 计算笔画路径长度
        let pathLen = 0;
        const pts = this._currentStroke.points;
        for (let i = 1; i < pts.length; i++) {
          pathLen += dist(pts[i-1].x, pts[i-1].y, pts[i].x, pts[i].y);
        }

        // 消耗墨量
        this._inkMeter.consume(pathLen, this._currentStroke.inkType);
        // 首次画线时显示墨量条
        this._inkMeter.reveal();

        // 1. 添加到笔画管理器
        const stroke = this._strokeMgr.addStroke(
          this._currentStroke.points,
          this._currentStroke.inkType
        );
        // 设置笔画创建时间（用于渐隐计算）
        stroke.createdAt = this._time;

        // 统计：笔画+1
        this._strokeCount++;

        // 2. 标记笔画缓存需要重建
        this._strokeCacheDirty = true;

        // 3. 重新检测连接
        const allNodes = this._strokeMgr.getNodes();
        const result = this._connDetector.detect(allNodes);

        // 4. 更新节点坐标映射
        this._nodePositions.clear();
        for (const node of allNodes) {
          this._nodePositions.set(node.id, { x: node.x, y: node.y });
        }

        // 5. 回路检测
        this._loopDetector.detect(result.adjacency, this._nodePositions);
      }
      this._currentStroke = null;
      eventBus.emit(EVENTS.STROKE_END);
    }

    // ─── ⑥½ 墨量耗尽自动结算 ───
    if (this._inkMeter.isDepleted()) {
      this._inkMeter.update(dt);
      if (this._inkMeter.shouldAutoEnd()) {
        this._triggerEnd();
      }
    }

    // ─── ⑦ 清理过期光晕 ───
    this._glows = this._glows.filter(
      g => (this._time - g.startTime) < GLOW_DURATION
    );

    // ─── ⑦½ 笔画渐隐检查（每2秒检查一次，避免每帧检查） ───
    if (this._time - this._lastFadeCheck > 2.0) {
      this._lastFadeCheck = this._time;
      this._checkStrokeFading();
    }

    // ─── ⑧ 更新子系统 ───
    this._qiFlow.update(dt);
    this._spiritMgr.update(dt, this._nodePositions);
    this._particleBurst.update(dt);
    this._floatText.update(dt);
    this._inkMeter.update(dt);

    // ─── ⑨ 物理碰撞：墨灵对笔画施加力 + 更新动态点 ───
    this._updatePhysics(dt);
  }

  /**
   * 渲染层级（从底到顶）：
   * [背景层-不受camera] 宣纸背景
   * [世界层-camera变换] 缓存笔画 → 连接线 → 气流光点 → 墨灵 → 粒子爆发 → 回路光晕 → 飘字 → 当前笔画
   * [UI层-不受camera] 完成按钮 → 图鉴按钮 → 墨色栏
   *
   * @param {CanvasRenderingContext2D} ctx
   */
  render(ctx) {
    // ─── 背景层：宣纸纹理（固定不动，不受camera影响） ───
    if (this._paperCanvas) {
      ctx.drawImage(this._paperCanvas, 0, 0);
    }

    // ─── 世界层：应用camera变换 ───
    ctx.save();
    ctx.translate(this._camera.offsetX, this._camera.offsetY);
    ctx.scale(this._camera.scale, this._camera.scale);

    // 2. 已完成的笔画（使用离屏Canvas缓存，性能优化）
    //    缓存有世界原点偏移，绘制时补偿偏移量
    this._ensureStrokeCache();
    if (this._strokeCache) {
      ctx.drawImage(this._strokeCache, -CACHE_OX, -CACHE_OY);
    }

    // 3. 连接虚线（跨笔画的自动连接）
    this._renderConnections(ctx);

    // 3½. 动态笔画点（被墨灵物理推动的点，脱离缓存的实时渲染）
    this._renderDynamicPoints(ctx);

    // 4. 气流光点
    this._qiFlow.render(ctx);

    // 5. 墨灵
    this._spiritMgr.render(ctx, this._time);

    // 6. 粒子爆发效果
    this._particleBurst.render(ctx);

    // 7. 回路光晕特效
    this._renderGlows(ctx);

    // 8. 飘字特效（墨灵诞生时"+1"上飘）
    this._floatText.render(ctx);

    // 9. 当前正在画的笔画（实时反馈，不缓存）
    if (this._currentStroke) {
      this._renderStroke(ctx, this._currentStroke, true);
    }

    ctx.restore();
    // ─── 世界层结束 ───

    // ─── UI层（不受camera影响） ───
    this._finishBtn.render(ctx);
    this._guideBtn.render(ctx);
    this._inkBar.render(ctx);
    // 墨量条（顶部左侧）
    this._inkMeter.render(ctx);
    // 分数HUD（顶部居中，金色）
    this._renderScoreHUD(ctx);
  }

  // ──────────────────────────────────────────
  //  离屏Canvas笔画缓存系统（性能优化核心）
  // ──────────────────────────────────────────

  /**
   * 确保笔画缓存是最新的——如果dirty则重建
   * 缓存策略：将所有已完成笔画渲染到离屏Canvas，主循环直接drawImage
   * 缓存的笔画不含呼吸动画（静态渲染），当前笔画仍然实时渲染
   * 笔画缓存使用世界坐标（不受camera变换影响，render时由camera变换映射到屏幕）
   * 渐隐笔画：alpha基于笔画年龄渐变，需要全量重建缓存
   *
   * 性能收益：50条笔画×100个采样点 → 从5000次arc/fill降到1次drawImage
   */
  _ensureStrokeCache() {
    if (!this._strokeCacheDirty) return;

    const strokes = this._strokeMgr.getStrokes();

    // 如果画布尺寸变化或首次创建，重新创建离屏Canvas
    if (!this._strokeCache ||
        this._strokeCache.width !== CACHE_W ||
        this._strokeCache.height !== CACHE_H) {
      this._strokeCache = document.createElement('canvas');
      this._strokeCache.width = CACHE_W;
      this._strokeCache.height = CACHE_H;
      // 全量重建
      this._cachedStrokeCount = 0;
      this._forceFullCacheRebuild = true;
    }

    const sctx = this._strokeCache.getContext('2d');

    // 渐隐需要全量重建（alpha变化时增量更新不够）
    if (this._forceFullCacheRebuild) {
      // 全量清除并重绘所有笔画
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
      // 增量更新：只渲染新增的笔画（避免全量重绘）
      if (this._cachedStrokeCount === 0) {
        // 首次或resize后全量清除
        sctx.clearRect(0, 0, CACHE_W, CACHE_H);
      }

      // 偏移到世界原点位置——笔画世界坐标直接绘制，由偏移保证在缓存范围内
      sctx.save();
      sctx.translate(CACHE_OX, CACHE_OY);

      // 渲染新增的笔画到缓存（静态，不含呼吸动画）
      for (let i = this._cachedStrokeCount; i < strokes.length; i++) {
        this._renderStroke(sctx, strokes[i], false);
      }

      sctx.restore();
    }

    this._cachedStrokeCount = strokes.length;
    this._strokeCacheDirty = false;
  }

  /**
   * 检查笔画是否需要渐隐——定期调用
   * 超过fadeDelay的笔画开始渐隐，超过fadeDelay+fadeDuration的完全消失
   * 超过strokeMaxCount时最早的笔画加速渐隐
   */
  _checkStrokeFading() {
    const strokes = this._strokeMgr.getStrokes();
    if (strokes.length === 0) return;

    const { strokeFadeDelay, strokeFadeDuration, strokeMaxCount } = config.ink;
    const now = this._time;
    let needsRebuild = false;
    const expiredIds = new Set();

    // 检查超过上限的笔画——最早的强制开始渐隐
    if (strokes.length > strokeMaxCount) {
      const excess = strokes.length - strokeMaxCount;
      for (let i = 0; i < excess; i++) {
        // 加速渐隐：把创建时间往前推，让它们更快消失
        strokes[i].createdAt = Math.min(strokes[i].createdAt, now - strokeFadeDelay);
      }
    }

    for (const s of strokes) {
      const age = now - s.createdAt;
      if (age > strokeFadeDelay) {
        // 进入渐隐阶段 → 需要全量重建缓存（alpha在变化）
        needsRebuild = true;
        if (age > strokeFadeDelay + strokeFadeDuration) {
          // 完全消失 → 标记删除
          expiredIds.add(s.id);
        }
      }
    }

    // 删除完全消失的笔画
    if (expiredIds.size > 0) {
      this._strokeMgr.removeStrokesById(expiredIds);
      // 需要重建连接检测（笔画变了，节点也变了）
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

  /**
   * 计算笔画的渐隐alpha值
   * @param {Object} stroke - 笔画对象
   * @returns {number} alpha值 0~1
   */
  _calcStrokeAlpha(stroke) {
    if (!stroke.createdAt) return 1;
    const age = this._time - stroke.createdAt;
    const { strokeFadeDelay, strokeFadeDuration } = config.ink;
    if (age <= strokeFadeDelay) return 1;
    if (age >= strokeFadeDelay + strokeFadeDuration) return 0;
    // 缓出曲线：开始慢，结束快（笔画消失感更自然）
    const t = (age - strokeFadeDelay) / strokeFadeDuration;
    return 1 - t * t;
  }

  // ──────────────────────────────────────────
  //  分数HUD渲染
  // ──────────────────────────────────────────

  /**
   * 渲染分数HUD——顶部居中，金色数字+微弱发光
   * 只有分数>0时才显示，避免初始状态的干扰
   * @param {CanvasRenderingContext2D} ctx
   */
  _renderScoreHUD(ctx) {
    const score = store.get('score');
    if (score <= 0) return;

    ctx.save();
    // 背景小胶囊（半透明深色）
    const text = `${score}`;
    ctx.font = 'bold 16px serif';
    const textW = ctx.measureText(text).width;
    const capsuleW = textW + 24;
    const capsuleH = 28;
    const capsuleX = (this.width - capsuleW) / 2;
    const capsuleY = 8;

    ctx.fillStyle = 'rgba(30,30,30,0.35)';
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

    // 金色分数文字
    ctx.fillStyle = '#FFD700';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(255,215,0,0.4)';
    ctx.shadowBlur = 6;
    ctx.fillText(text, this.width / 2, capsuleY + capsuleH / 2);
    ctx.restore();
  }

  // ──────────────────────────────────────────
  //  场景流转
  // ──────────────────────────────────────────

  /**
   * 触发游戏结束——写入统计数据到store，切换到EndScene
   * 统计数据：墨灵数量、笔画数量、回路数量
   */
  _triggerEnd() {
    if (this._transitioning) return;
    this._transitioning = true;

    // 写入统计到 store（含墨色分布+墨灵类型分布+游戏时长，供 EndScene/GuideScene 读取）
    store.setStats({
      spiritCount: this._spiritMgr.getSpiritCount(),
      strokeCount: this._strokeCount,
      loopCount: this._loopCount,
      inkDistribution: this._spiritMgr.getInkDistribution(),
      spiritTypeDistribution: this._spiritMgr.getSpiritTypeDistribution(),
      discoveredTypes: this._spiritMgr.getDiscoveredTypes(),
      duration: this._time,
    });

    // 触发事件
    eventBus.emit(EVENTS.GAME_END);

    // 切换到 EndScene（动态导入，减小首屏体积）
    import('./EndScene.js').then(({ EndScene }) => {
      this.game.sceneManager.change(EndScene);
    });
  }

  // ──────────────────────────────────────────
  //  渲染方法
  // ──────────────────────────────────────────

  /**
   * 渲染跨笔画的连接虚线
   * @param {CanvasRenderingContext2D} ctx
   */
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

  /**
   * 渲染回路光晕特效
   * 光晕随时间淡出，在回路区域填充半透明多边形
   * @param {CanvasRenderingContext2D} ctx
   */
  _renderGlows(ctx) {
    if (this._glows.length === 0) return;

    ctx.save();

    for (const glow of this._glows) {
      const elapsed = this._time - glow.startTime;
      const progress = elapsed / GLOW_DURATION; // 0→1

      // 二次衰减：快速亮起然后缓慢消退
      const alpha = GLOW_MAX_ALPHA * (1 - progress * progress);
      if (alpha <= 0) continue;

      // 用回路节点构成多边形
      ctx.fillStyle = `rgba(255,215,0,${alpha})`;
      ctx.beginPath();
      const first = glow.nodes[0];
      ctx.moveTo(first.x, first.y);
      for (let i = 1; i < glow.nodes.length; i++) {
        ctx.lineTo(glow.nodes[i].x, glow.nodes[i].y);
      }
      ctx.closePath();
      ctx.fill();

      // 光晕边缘发光（柔和描边）
      ctx.strokeStyle = `rgba(255,215,0,${alpha * 0.6})`;
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    ctx.restore();
  }

  /**
   * 渲染单条墨迹笔画
   * 用「圆+梯形」填充法实现变宽度平滑墨迹：
   * - 每个采样点画一个圆（半径=该点宽度/2），保证连接平滑
   * - 相邻点之间画梯形，实现宽度渐变过渡
   * - 边缘叠加sin波动实现呼吸感（可关闭，用于离屏缓存）
   * - 起笔墨滴：起始点稍大墨滴 + 3个溅射小点（模拟毛笔落纸）
   * - 收笔渐隐：最后几个点透明度递减（模拟毛笔提离纸面，仅已完成笔画）
   * - 浓淡效果：墨量低时线条变细变淡（枯笔效果）
   *
   * @param {CanvasRenderingContext2D} ctx
   * @param {Object} stroke - 笔画数据 { points, inkType }
   * @param {boolean} breathing - 是否启用呼吸动画（true=实时渲染，false=缓存渲染）
   * @param {number} [alpha=1] - 整体透明度（渐隐系统使用）
   */
  _renderStroke(ctx, stroke, breathing = true, alpha = 1) {
    const points = stroke.points;
    if (points.length < 2) return;

    // 缓存模式使用静止位置（restX/restY），实时模式使用当前位置（x/y）
    // 这样被推动的点在缓存中仍显示原始位置
    const useRestPos = !breathing;

    // 坐标获取辅助：缓存模式用restX/restY，实时模式用x/y
    const px = (p) => useRestPos && p.restX !== undefined ? p.restX : p.x;
    const py = (p) => useRestPos && p.restY !== undefined ? p.restY : p.y;

    // 渐隐alpha：如果笔画正在淡出，整体降低透明度
    if (alpha < 1) {
      ctx.save();
      ctx.globalAlpha *= alpha;
    }

    // 浓淡效果：当前笔画（breathing=true）根据墨量调整粗细和透明度
    // 缓存的笔画（breathing=false）不调整（保持原始渲染）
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
    // 不同墨色的呼吸差异化参数
    const variant = config.inkVariants[inkType] || config.inkVariants[INK_TYPES.XUAN];

    // 收笔渐隐参数（仅已完成笔画，当前笔画无fade——笔还没收完）
    const fadeLen = breathing ? 0 : Math.min(6, Math.max(2, Math.floor(points.length * 0.1)));
    const fadeStart = points.length - fadeLen;

    ctx.fillStyle = inkConf.color;

    // ─── 墨线动态效果：当前笔画（breathing=true）添加微弱发光 ───
    if (breathing) {
      ctx.shadowColor = inkConf.glowColor;
      ctx.shadowBlur = 4;
    }

    // 浓淡效果：墨量低时线条变细（枯笔效果）
    const widthScale = breathing ? (0.3 + inkIntensity * 0.7) : 1.0;

    // ⓪ 起笔墨滴效果：起始点稍大的墨滴 + 3个溅射小点（模拟毛笔落纸的墨滴飞溅）
    {
      const fp = points[0];
      const fpx = px(fp), fpy = py(fp);
      const dropR = Math.max(1.5, widths[0] * 0.55 * widthScale);
      // 墨滴主体（比普通笔画点稍大的圆）
      ctx.beginPath();
      ctx.arc(fpx, fpy, dropR, 0, Math.PI * 2);
      ctx.fill();
      // 3个溅射小点（使用首点坐标做确定性角度偏移，缓存重建时保持一致）
      const baseAngle = ((fpx * 73 + fpy * 137) % 628) / 100;
      const splatDist = dropR * 2.8;
      const splatR = Math.max(0.5, dropR * 0.2);
      for (let j = 0; j < 3; j++) {
        const angle = baseAngle + (Math.PI * 2 / 3) * j;
        ctx.beginPath();
        ctx.arc(
          fpx + Math.cos(angle) * splatDist,
          fpy + Math.sin(angle) * splatDist,
          splatR, 0, Math.PI * 2
        );
        ctx.fill();
      }
    }

    // ① 每个点画圆，保证连接处平滑无断裂（含收笔渐隐）
    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      // 边缘呼吸波动（缓存模式下跳过）
      const breath = breathing
        ? Math.sin(this._time * variant.breathFreq + i * 0.3) * variant.breathAmp
        : 0;
      const r = Math.max(0.5, (widths[i] + breath) / 2 * widthScale);

      // 收笔渐隐：最后 fadeLen 个点透明度二次衰减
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

      if (needsFade) {
        ctx.restore();
      }
    }

    // ② 相邻点之间画梯形，实现宽度渐变的平滑过渡（含收笔渐隐）
    for (let i = 1; i < points.length; i++) {
      const p0 = points[i - 1];
      const p1 = points[i];
      const p0x = px(p0), p0y = py(p0);
      const p1x = px(p1), p1y = py(p1);

      // 每段的宽度也加上呼吸波动（缓存模式下跳过）
      const breath0 = breathing
        ? Math.sin(this._time * variant.breathFreq + (i - 1) * 0.3) * variant.breathAmp
        : 0;
      const breath1 = breathing
        ? Math.sin(this._time * variant.breathFreq + i * 0.3) * variant.breathAmp
        : 0;

      const r0 = Math.max(0.5, (widths[i - 1] + breath0) / 2 * widthScale);
      const r1 = Math.max(0.5, (widths[i] + breath1) / 2 * widthScale);

      // 收笔渐隐：取两端点中较低的透明度
      const needsFade = fadeLen > 0 && i >= fadeStart;
      if (needsFade) {
        const idx0 = Math.max(0, (i - 1) - fadeStart);
        const idx1 = i - fadeStart;
        const alpha0 = 1 - (idx0 / fadeLen) * (idx0 / fadeLen);
        const alpha1 = 1 - (idx1 / fadeLen) * (idx1 / fadeLen);
        ctx.save();
        ctx.globalAlpha *= Math.min(alpha0, alpha1);
      }

      // 计算垂直于线段方向的偏移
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

      if (needsFade) {
        ctx.restore();
      }
    }

    // 渐隐alpha关闭
    if (alpha < 1) {
      ctx.restore();
    }

    // 浓淡效果关闭
    if (breathing && this._inkMeter && inkIntensity < 1.0) {
      ctx.restore();
    }

    // 清除墨线发光效果（防止影响后续渲染）
    if (breathing) {
      ctx.shadowBlur = 0;
      ctx.shadowColor = 'transparent';
    }
  }

  /**
   * 根据速度计算每个点的笔画宽度
   * 核心公式：速度快→细（minWidth），速度慢→粗（maxWidth）
   * 用指数平滑避免宽度突变
   *
   * @param {Array<{x:number, y:number, time:number}>} points
   * @returns {number[]} 每个点的宽度
   */
  _calcWidths(points) {
    const { minWidth, maxWidth, speedThreshold, widthSmooth } = config.ink;
    const widths = new Array(points.length);

    // 起始点用中等宽度（起笔不会太突兀）
    widths[0] = (minWidth + maxWidth) * 0.5;

    for (let i = 1; i < points.length; i++) {
      const p0 = points[i - 1];
      const p1 = points[i];
      // 宽度基于原始位置（物理碰撞不改变笔画宽度）
      const x0 = p0.restX !== undefined ? p0.restX : p0.x;
      const y0 = p0.restY !== undefined ? p0.restY : p0.y;
      const x1 = p1.restX !== undefined ? p1.restX : p1.x;
      const y1 = p1.restY !== undefined ? p1.restY : p1.y;
      const dx = x1 - x0;
      const dy = y1 - y0;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const t0 = p0.time || 0;
      const t1 = p1.time || 0;
      const dt = t1 - t0;
      const speed = dt > 0.001 ? dist / dt : 0;

      // 线性映射速度→宽度：t=0（慢）→maxWidth，t=1（快）→minWidth
      const t = Math.min(speed / speedThreshold, 1);
      const targetWidth = maxWidth - (maxWidth - minWidth) * t;

      // 指数平滑：与上一个宽度插值，避免突变
      widths[i] = widths[i - 1] * (1 - widthSmooth) + targetWidth * widthSmooth;
    }

    return widths;
  }

  // ──────────────────────────────────────────
  //  物理碰撞系统
  // ──────────────────────────────────────────

  /**
   * 每帧物理更新——墨灵对笔画施加力 + 更新动态点位置
   */
  _updatePhysics(dt) {
    const spirits = this._spiritMgr.getPhysicalSpirits();

    // 对每个墨灵，向附近的笔画点施加力
    for (const s of spirits) {
      this._strokeMgr.applySpiritForce(
        s.x, s.y, s.velX, s.velY, s.spiritType
      );
    }

    // 更新所有动态点的物理状态（弹簧回弹+阻尼）
    const hasDynamic = this._strokeMgr.updatePhysics(dt);

    // 如果有动态点，标记缓存需要重建（动态点恢复静止后需要重新渲染到缓存）
    if (hasDynamic) {
      this._strokeCacheDirty = true;
      this._forceFullCacheRebuild = true;
    }
  }

  /**
   * 渲染被物理推动的动态笔画点（脱离缓存的实时渲染层）
   * 在缓存笔画之上、气流光点之下渲染
   * 使用与缓存相同但半透明的墨色，带微弱发光效果
   * @param {CanvasRenderingContext2D} ctx
   */
  _renderDynamicPoints(ctx) {
    const segments = this._strokeMgr.getDynamicSegments();
    if (segments.length === 0) return;

    ctx.save();
    for (const seg of segments) {
      const inkConf = INK_CONFIG[seg.inkType] || INK_CONFIG[INK_TYPES.XUAN];
      ctx.fillStyle = inkConf.color;
      ctx.shadowColor = inkConf.glowColor;
      ctx.shadowBlur = 6; // 被推动的线条有微弱发光

      for (const p of seg.points) {
        if (!p.isDynamic) continue;
        const r = Math.max(1, 3); // 固定半径，简化渲染
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.shadowBlur = 0;
    ctx.shadowColor = 'transparent';
    ctx.restore();
  }

  /**
   * 生成宣纸纹理（离屏Canvas，一次性生成）
   * 三层叠加：底色 → 像素级噪点 → 纤维线条
   */
  _generatePaperTexture() {
    const w = Math.ceil(this.width);
    const h = Math.ceil(this.height);

    this._paperCanvas = document.createElement('canvas');
    this._paperCanvas.width = w;
    this._paperCanvas.height = h;

    const pctx = this._paperCanvas.getContext('2d');

    // 第1层：底色（宣纸暖白色）
    pctx.fillStyle = config.paper.baseColor;
    pctx.fillRect(0, 0, w, h);

    // 第2层：像素级噪点（模拟宣纸颗粒感）
    const imageData = pctx.getImageData(0, 0, w, h);
    const data = imageData.data;
    const strength = config.paper.noiseStrength;
    for (let i = 0; i < data.length; i += 4) {
      const noise = (Math.random() - 0.5) * strength;
      // 对RGB三个通道施加相同噪声，保持灰度偏移
      data[i] = Math.min(255, Math.max(0, data[i] + noise));
      data[i + 1] = Math.min(255, Math.max(0, data[i + 1] + noise));
      data[i + 2] = Math.min(255, Math.max(0, data[i + 2] + noise));
    }
    pctx.putImageData(imageData, 0, 0);

    // 第3层：纤维纹理（随机细线条模拟宣纸纤维丝）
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

  /**
   * 窗口resize回调——重新生成宣纸纹理 + 重建笔画缓存 + 重新布局UI
   * @param {number} width
   * @param {number} height
   */
  onResize(width, height) {
    this._generatePaperTexture();

    // 标记笔画缓存需要全量重建（尺寸变了）
    this._strokeCacheDirty = true;
    this._cachedStrokeCount = 0;
    this._strokeCache = null;

    // UI重新布局
    this._inkBar.onResize(width, height);
    this._guideBtn.onResize(width, height);
    this._finishBtn.onResize(width, height);
    this._inkMeter.onResize(width, height);
  }

  pause() {
    super.pause();
  }

  resume() {
    super.resume();
  }

  exit() {
    super.exit();
    // 取消事件订阅
    if (this._unsubLoop) {
      this._unsubLoop();
    }
    if (this._unsubGuide) {
      this._unsubGuide();
    }
    if (this._unsubFusion) {
      this._unsubFusion();
    }
    // 清理资源
    this._strokeMgr.clear();
    this._connDetector.clear();
    this._loopDetector.clear();
    this._qiFlow.clear();
    this._spiritMgr.clear();
    this._particleBurst.clear();
    this._floatText.clear();
    this._audioMgr.dispose();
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
