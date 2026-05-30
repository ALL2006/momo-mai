/**
 * @module PlayScene
 * @description 主画布场景——宣纸纹理背景 + 墨迹渲染引擎 + 回路检测 + 墨灵系统 + 四种墨切换
 *              核心体验：手指在宣纸上画墨迹，端点自动连接，闭合回路触发墨灵诞生
 *              墨灵交互：点击墨灵触发欢喜反应（弹跳+亮度闪烁）
 *              粒子爆发：墨灵诞生时粒子散射
 *              音效系统：回路闭合音+诞生音+点击音（OscillatorNode程序生成）
 * @exports PlayScene
 * @dependencies Scene, config, constants, eventBus, StrokeManager, ConnectionDetector, LoopDetector, QiFlowEngine, SpiritManager, InkBar, ParticleBurst, AudioManager
 * @status complete
 */

import { Scene } from '../core/Scene.js';
import { config } from '../config.js';
import { INK_TYPES, INK_CONFIG, EVENTS } from '../constants.js';
import { eventBus } from '../eventBus.js';
import { StrokeManager } from '../entities/StrokeManager.js';
import { ConnectionDetector } from '../systems/ConnectionDetector.js';
import { LoopDetector } from '../systems/LoopDetector.js';
import { QiFlowEngine } from '../effects/QiFlowEngine.js';
import { SpiritManager } from '../entities/SpiritManager.js';
import { InkBar } from '../ui/InkBar.js';
import { ParticleBurst } from '../effects/ParticleBurst.js';
import { AudioManager } from '../core/AudioManager.js';

/** 回路光晕持续时间（秒） */
const GLOW_DURATION = 0.8;
/** 回路光晕最大透明度 */
const GLOW_MAX_ALPHA = 0.35;
/** 连接虚线透明度 */
const CONNECTION_ALPHA = 0.4;

export class PlayScene extends Scene {
  enter() {
    super.enter();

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

    /** @type {AudioManager} 音效管理器——OscillatorNode程序生成音效 */
    this._audioMgr = new AudioManager();

    /** @type {InkBar} 底部墨色选择栏 */
    this._inkBar = new InkBar(this.width, this.height);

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

    // 监听回路检测事件——添加光晕特效 + 气流光点 + 墨灵诞生 + 粒子爆发 + 音效
    this._unsubLoop = eventBus.on(EVENTS.LOOP_DETECTED, (data) => {
      this._glows.push({
        nodes: data.nodes,
        startTime: this._time,
      });
      // 为回路创建气流光点
      this._qiFlow.addLoop(data);

      // 在回路中心诞生墨灵
      this._spiritMgr.spawnSpirit(data, this._inkType);

      // 计算回路中心坐标（用于粒子爆发）
      const nodes = data.loop.nodes;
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

      // 播放回路闭合音
      this._audioMgr.playLoopClose();

      // 延迟播放诞生音（闭合音之后100ms）
      setTimeout(() => {
        this._audioMgr.playSpiritBorn();
      }, 100);
    });

    // 生成宣纸纹理（离屏Canvas，一次性生成）
    this._generatePaperTexture();
  }

  /**
   * 每帧更新——处理输入、检测墨灵点击、收集笔画点
   * @param {number} dt
   * @param {import('../core/InputManager.js').InputManager} input
   */
  update(dt, input) {
    this._time += dt;

    // ① 先处理墨色栏输入（它自己检测点击并切换墨色）
    this._inkBar.update(dt, input);
    // 同步当前墨色（可能被InkBar切换了）
    this._inkType = this._inkBar.getCurrentInk();

    // ② 判断输入是否在墨栏区域——是则不开始笔画
    const inBar = this._inkBar.containsPoint(input.x, input.y);

    // ③ 墨灵点击检测（在笔画逻辑之前，优先级更高）
    if (input.justPressed && !inBar) {
      const hitSpirit = this._spiritMgr.hitTest(input.x, input.y, this._time);
      if (hitSpirit) {
        // 命中墨灵 → 触发欢喜反应 + 播放点击音
        this._spiritMgr.react(hitSpirit, this._time);
        this._audioMgr.playSpiritTap();
        // 标记输入已消费（不开始笔画）
        // 通过不进入下方的笔画逻辑来实现
      } else {
        // 未命中墨灵 → 开始新笔画
        this._currentStroke = {
          points: [{ x: input.x, y: input.y, time: this._time }],
          inkType: this._inkType,
        };
        eventBus.emit(EVENTS.STROKE_START, { x: input.x, y: input.y });

        // 首次触摸时初始化AudioContext（需要在用户交互后创建）
        this._audioMgr.init();
      }
    }

    // 持续记录笔画点（手指移动中）
    if (input.isDown && this._currentStroke) {
      const pts = this._currentStroke.points;
      const last = pts[pts.length - 1];
      const dx = input.x - last.x;
      const dy = input.y - last.y;
      const dist = Math.sqrt(dx * dx + dy * dy);

      // 只有移动超过最小采样间距才记录，避免点堆积
      if (dist >= config.ink.minSampleDist) {
        pts.push({ x: input.x, y: input.y, time: this._time });
      }
    }

    // 结束笔画
    if (input.justReleased && this._currentStroke) {
      if (this._currentStroke.points.length > 1) {
        // 1. 添加到笔画管理器
        const stroke = this._strokeMgr.addStroke(
          this._currentStroke.points,
          this._currentStroke.inkType
        );

        // 2. 重新检测连接
        const allNodes = this._strokeMgr.getNodes();
        const result = this._connDetector.detect(allNodes);

        // 3. 更新节点坐标映射
        this._nodePositions.clear();
        for (const node of allNodes) {
          this._nodePositions.set(node.id, { x: node.x, y: node.y });
        }

        // 4. 回路检测
        this._loopDetector.detect(result.adjacency, this._nodePositions);
      }
      this._currentStroke = null;
      eventBus.emit(EVENTS.STROKE_END);
    }

    // 清理过期光晕
    this._glows = this._glows.filter(
      g => (this._time - g.startTime) < GLOW_DURATION
    );

    // 更新气流光点
    this._qiFlow.update(dt);

    // 更新墨灵行为状态机
    this._spiritMgr.update(dt, this._nodePositions);

    // 更新粒子爆发效果
    this._particleBurst.update(dt);
  }

  /**
   * 渲染——宣纸背景 → 已有笔画 → 连接线 → 气流光点 → 墨灵 → 粒子爆发 → 回路光晕 → 当前笔画 → 墨色栏
   * @param {CanvasRenderingContext2D} ctx
   */
  render(ctx) {
    // 1. 宣纸纹理背景
    if (this._paperCanvas) {
      ctx.drawImage(this._paperCanvas, 0, 0);
    }

    // 2. 所有已完成的笔画
    const strokes = this._strokeMgr.getStrokes();
    for (const stroke of strokes) {
      this._renderStroke(ctx, stroke);
    }

    // 3. 连接虚线（跨笔画的自动连接）
    this._renderConnections(ctx);

    // 4. 气流光点（在连接线和光晕之间）
    this._qiFlow.render(ctx);

    // 5. 墨灵（在气流光点之后、粒子爆发之前）
    this._spiritMgr.render(ctx, this._time);

    // 6. 粒子爆发效果（在墨灵之后渲染）
    this._particleBurst.render(ctx);

    // 7. 回路光晕特效
    this._renderGlows(ctx);

    // 8. 当前正在画的笔画（实时反馈）
    if (this._currentStroke) {
      this._renderStroke(ctx, this._currentStroke);
    }

    // 9. 底部墨色选择栏（最顶层，覆盖画布）
    this._inkBar.render(ctx);
  }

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
   * - 边缘叠加sin波动实现呼吸感
   *
   * @param {CanvasRenderingContext2D} ctx
   * @param {Object} stroke - 笔画数据 { points, inkType }
   */
  _renderStroke(ctx, stroke) {
    const points = stroke.points;
    if (points.length < 2) return;

    const widths = this._calcWidths(points);
    const inkType = stroke.inkType || INK_TYPES.XUAN;
    const inkConf = INK_CONFIG[inkType];
    // 不同墨色的呼吸差异化参数
    const variant = config.inkVariants[inkType] || config.inkVariants[INK_TYPES.XUAN];
    const breathAmp = variant.breathAmp;
    const breathFreq = variant.breathFreq;

    ctx.fillStyle = inkConf.color;

    // ① 每个点画圆，保证连接处平滑无断裂
    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      // 边缘呼吸波动：用sin函数让墨迹边缘微微颤动（参数随墨色变化）
      const breath = Math.sin(
        this._time * breathFreq + i * 0.3
      ) * breathAmp;
      const r = Math.max(0.5, (widths[i] + breath) / 2);

      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // ② 相邻点之间画梯形，实现宽度渐变的平滑过渡
    for (let i = 1; i < points.length; i++) {
      const p0 = points[i - 1];
      const p1 = points[i];

      // 每段的宽度也加上呼吸波动
      const breath0 = Math.sin(
        this._time * breathFreq + (i - 1) * 0.3
      ) * breathAmp;
      const breath1 = Math.sin(
        this._time * breathFreq + i * 0.3
      ) * breathAmp;

      const r0 = Math.max(0.5, (widths[i - 1] + breath0) / 2);
      const r1 = Math.max(0.5, (widths[i] + breath1) / 2);

      // 计算垂直于线段方向的偏移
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
      const dx = p1.x - p0.x;
      const dy = p1.y - p0.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const dt = p1.time - p0.time;
      const speed = dt > 0.001 ? dist / dt : 0;

      // 线性映射速度→宽度：t=0（慢）→maxWidth，t=1（快）→minWidth
      const t = Math.min(speed / speedThreshold, 1);
      const targetWidth = maxWidth - (maxWidth - minWidth) * t;

      // 指数平滑：与上一个宽度插值，避免突变
      widths[i] = widths[i - 1] * (1 - widthSmooth) + targetWidth * widthSmooth;
    }

    return widths;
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
   * 窗口resize回调——重新生成宣纸纹理
   * @param {number} width
   * @param {number} height
   */
  onResize(width, height) {
    this._generatePaperTexture();
    this._inkBar.onResize(width, height);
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
    // 清理资源
    this._strokeMgr.clear();
    this._connDetector.clear();
    this._loopDetector.clear();
    this._qiFlow.clear();
    this._spiritMgr.clear();
    this._particleBurst.clear();
    this._audioMgr.dispose();
    this._inkBar = null;
    this._glows = [];
    this._nodePositions.clear();
    this._currentStroke = null;
    this._paperCanvas = null;
  }
}
