/**
 * @module QiFlowEngine
 * @description 气流引擎——管理沿回路路径循环流动的光点粒子
 *              每个回路产生 N 个光点，沿回路节点链路匀速移动
 *              光点带有衰减拖尾，到达节点时沿回路继续前进
 *              用 ctx.shadowBlur 实现发光效果
 * @exports QiFlowEngine
 * @dependencies config, constants
 * @status complete
 */

import { config } from '../config.js';
import { INK_TYPES, INK_CONFIG } from '../constants.js';

/**
 * 计算两点之间的距离
 * @param {{x:number, y:number}} a
 * @param {{x:number, y:number}} b
 * @returns {number}
 */
function dist(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

/**
 * 单个气流光点
 * 沿回路节点链路匀速移动，到达最后一个节点后回到第一个（循环）
 */
class QiParticle {
  /**
   * @param {Array<{x:number, y:number}>} nodes - 回路的节点坐标列表（有序）
   * @param {number} startProgress - 初始在回路上的归一化进度 0~1
   * @param {number} speed - 移动速度 px/s
   * @param {string} glowColor - 发光颜色（RGBA字符串）
   * @param {number} radius - 光点半径
   * @param {number} trailLength - 拖尾历史点数
   */
  constructor(nodes, startProgress, speed, glowColor, radius, trailLength) {
    this._nodes = nodes;
    this._speed = speed;
    this._glowColor = glowColor;
    this._radius = radius;
    this._trailLength = trailLength;

    // 预计算每段长度和总长度，避免每帧重复计算
    this._segmentLengths = [];
    this._totalLength = 0;
    for (let i = 0; i < nodes.length; i++) {
      const next = nodes[(i + 1) % nodes.length];
      const len = dist(nodes[i], next);
      this._segmentLengths.push(len);
      this._totalLength += len;
    }

    // 防止回路长度为0（退化情况）
    if (this._totalLength < 1) {
      this._totalLength = 1;
    }

    // 归一化进度 0~1 表示在回路上的位置
    this._progress = startProgress % 1;
    if (this._progress < 0) this._progress += 1;

    // 拖尾：存储最近N个历史位置
    /** @type {Array<{x:number, y:number}>} */
    this._trail = [];
  }

  /**
   * 根据归一化进度计算在回路上的精确坐标
   * @param {number} progress - 0~1
   * @returns {{x:number, y:number}}
   */
  _getPosition(progress) {
    // 将归一化进度转为实际距离
    let remaining = (progress % 1) * this._totalLength;
    if (remaining < 0) remaining += this._totalLength;

    let accumulated = 0;
    for (let i = 0; i < this._segmentLengths.length; i++) {
      const segLen = this._segmentLengths[i];
      if (accumulated + segLen >= remaining) {
        // 在这一段上
        const t = segLen > 0 ? (remaining - accumulated) / segLen : 0;
        const from = this._nodes[i];
        const to = this._nodes[(i + 1) % this._nodes.length];
        return {
          x: from.x + (to.x - from.x) * t,
          y: from.y + (to.y - from.y) * t,
        };
      }
      accumulated += segLen;
    }

    // 兜底：返回最后一个节点
    const last = this._nodes[this._nodes.length - 1];
    return { x: last.x, y: last.y };
  }

  /**
   * 每帧更新——推进进度，记录拖尾
   * @param {number} dt - 帧间隔（秒）
   */
  update(dt) {
    // 记录当前位置到拖尾
    const pos = this._getPosition(this._progress);
    this._trail.push({ x: pos.x, y: pos.y });
    if (this._trail.length > this._trailLength) {
      this._trail.shift();
    }

    // 按速度推进进度
    const advance = (this._speed * dt) / this._totalLength;
    this._progress += advance;
    // 保持 0~1 范围
    this._progress = this._progress % 1;
    if (this._progress < 0) this._progress += 1;
  }

  /**
   * 绘制光点+拖尾
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} glowBlur - shadowBlur值
   */
  render(ctx, glowBlur) {
    const pos = this._getPosition(this._progress);

    // ① 绘制拖尾（从旧到新，透明度递增）
    for (let i = 0; i < this._trail.length; i++) {
      const t = this._trail[i];
      // 透明度从 0.1 到 0.5 线性递增
      const alpha = 0.1 + 0.4 * ((i + 1) / this._trail.length);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.shadowBlur = glowBlur * 0.5;
      ctx.shadowColor = this._glowColor;
      ctx.fillStyle = this._glowColor;
      ctx.beginPath();
      // 拖尾点半径比主光点小
      const trailRadius = Math.max(0.5, this._radius * 0.6 * alpha);
      ctx.arc(t.x, t.y, trailRadius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // ② 绘制主光点
    ctx.save();
    ctx.globalAlpha = 0.9;
    ctx.shadowBlur = glowBlur;
    ctx.shadowColor = this._glowColor;
    ctx.fillStyle = this._glowColor;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, this._radius, 0, Math.PI * 2);
    ctx.fill();

    // 中心高亮白点
    ctx.globalAlpha = 0.6;
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, Math.max(0.5, this._radius * 0.4), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export class QiFlowEngine {
  constructor() {
    /**
     * 所有活跃的气流光点
     * @type {QiParticle[]}
     */
    this._particles = [];

    /**
     * 已创建光点的回路ID集合，避免重复创建
     * @type {Set<string>}
     */
    this._loopIds = new Set();

    /** 配置引用（方便内部访问） */
    this._cfg = config.qi || {};
  }

  /**
   * 回路检测到时调用——为回路创建光点
   * 光点在回路上均匀分布
   *
   * @param {{loop:{id:string, nodes:Array<{x:number,y:number}>}, nodes:Array}} data
   */
  addLoop(data) {
    const loopId = data.loop.id;
    // 避免为同一个回路重复创建光点
    if (this._loopIds.has(loopId)) return;
    this._loopIds.add(loopId);

    const nodes = data.loop.nodes;
    if (nodes.length < 3) return;

    const count = this._cfg.count || 3;
    const speed = this._cfg.speed || 60;
    const radius = this._cfg.radius || 2.5;
    const trailLength = this._cfg.trailLength || 4;

    // 确定发光颜色（默认用金色，后续跟随墨色）
    const glowColor = this._cfg.glowColor || 'rgba(255,215,0,0.7)';

    // 为回路创建 N 个光点，均匀分布在回路上
    for (let i = 0; i < count; i++) {
      const startProgress = i / count;
      const particle = new QiParticle(
        nodes,
        startProgress,
        speed,
        glowColor,
        radius,
        trailLength
      );
      this._particles.push(particle);
    }

    // 安全检查：总光点数不超过上限
    this._capParticles();
  }

  /**
   * 限制总光点数量（默认上限50，避免性能问题）
   */
  _capParticles() {
    const maxParticles = 50;
    if (this._particles.length > maxParticles) {
      // 移除最早创建的粒子
      this._particles.splice(0, this._particles.length - maxParticles);
    }
  }

  /**
   * 每帧更新所有光点位置
   * @param {number} dt - 帧间隔（秒）
   */
  update(dt) {
    for (const particle of this._particles) {
      particle.update(dt);
    }
  }

  /**
   * 绘制所有光点+拖尾
   * @param {CanvasRenderingContext2D} ctx
   */
  render(ctx) {
    if (this._particles.length === 0) return;

    const glowBlur = this._cfg.glowBlur || 6;

    for (const particle of this._particles) {
      particle.render(ctx, glowBlur);
    }
  }

  /**
   * 获取当前光点总数（调试用）
   * @returns {number}
   */
  get count() {
    return this._particles.length;
  }

  /** 清空所有光点和回路记录 */
  clear() {
    this._particles = [];
    this._loopIds.clear();
  }
}
