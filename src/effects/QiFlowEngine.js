/**
 * @module QiFlowEngine
 * @description 气脉引擎——管理沿回路路径循环脉动的墨滴粒子
 *              "脉"主题：墨滴沿回路如血液在经脉中流动，带有心跳脉冲节奏
 *              每个回路产生 N 个墨滴，沿回路节点链路匀速移动
 *              墨滴带有衰减拖尾（墨迹扩散感），到达节点时沿回路继续前进
 *              心跳脉冲：墨滴半径随心跳节奏收缩/扩张，呈现"脉"的生命感
 *              墨色跟随：墨滴颜色与回路对应的墨色一致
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
 * 单个墨滴粒子
 * 沿回路节点链路匀速移动，到达最后一个节点后回到第一个（循环）
 * 带有心跳脉冲效果——半径随心跳节奏收缩/扩张
 */
class QiParticle {
  /**
   * @param {Array<{x:number, y:number}>} nodes - 回路的节点坐标列表（有序）
   * @param {number} startProgress - 初始在回路上的归一化进度 0~1
   * @param {number} speed - 移动速度 px/s
   * @param {string} dropColor - 墨滴颜色（RGBA字符串，跟随墨色）
   * @param {number} radius - 墨滴基础半径
   * @param {number} trailLength - 拖尾历史点数
   * @param {number} pulseSpeed - 心跳脉冲速度
   * @param {number} pulseAmp - 心跳脉冲幅度
   */
  constructor(nodes, startProgress, speed, dropColor, radius, trailLength, pulseSpeed, pulseAmp) {
    this._nodes = nodes;
    this._speed = speed;
    this._dropColor = dropColor;
    this._radius = radius;
    this._trailLength = trailLength;
    this._pulseSpeed = pulseSpeed;
    this._pulseAmp = pulseAmp;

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

    // 拖尾：环形缓冲（预分配对象，避免每帧GC）
    /** @type {Array<{x:number, y:number}>} */
    this._trailBuf = new Array(trailLength);
    for (let i = 0; i < trailLength; i++) this._trailBuf[i] = { x: 0, y: 0 };
    this._trailWrite = 0;  // 下一个写入位置
    this._trailCount = 0;  // 当前有效条目数

    // 心跳脉冲相位偏移（每个墨滴不同步，增加自然感）
    this._pulsePhase = startProgress * Math.PI * 2;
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
    // 记录当前位置到拖尾（环形缓冲写入，无GC）
    const pos = this._getPosition(this._progress);
    this._trailBuf[this._trailWrite].x = pos.x;
    this._trailBuf[this._trailWrite].y = pos.y;
    this._trailWrite = (this._trailWrite + 1) % this._trailLength;
    if (this._trailCount < this._trailLength) this._trailCount++;

    // 按速度推进进度
    const advance = (this._speed * dt) / this._totalLength;
    this._progress += advance;
    // 保持 0~1 范围
    this._progress = this._progress % 1;
    if (this._progress < 0) this._progress += 1;
  }

  /**
   * 绘制墨滴+拖尾——"脉"主题视觉
   * 墨滴：深色墨点 + 心跳脉冲（半径随节奏收缩/扩张）
   * 拖尾：渐淡墨迹（模拟墨在宣纸上扩散消散的效果）
   *
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} glowBlur - shadowBlur值
   * @param {number} globalTime - 全局时间（秒），用于心跳脉冲
   */
  render(ctx, glowBlur, globalTime) {
    const pos = this._getPosition(this._progress);

    // ① 绘制拖尾——渐淡墨迹（模拟墨在宣纸上消散）
    const count = this._trailCount;
    const startIdx = (this._trailWrite - count + this._trailLength * 2) % this._trailLength;
    for (let i = 0; i < count; i++) {
      const idx = (startIdx + i) % this._trailLength;
      const t = this._trailBuf[idx];
      const fadeRatio = (i + 1) / count; // 0→1，越新越浓
      const alpha = 0.08 + 0.25 * fadeRatio;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = this._dropColor;
      ctx.beginPath();
      // 拖尾半径从细到粗（远端细，近端粗），产生墨迹扩散感
      const trailR = Math.max(0.5, this._radius * (0.3 + 0.5 * fadeRatio));
      ctx.arc(t.x, t.y, trailR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // ② 心跳脉冲——双跳节奏（lub-dub），模拟真实脉搏
    const beatPhase = (globalTime * this._pulseSpeed + this._pulsePhase) % 1;
    let pulse = 0;
    if (beatPhase < 0.08) {
      // 第一跳（lub）——较强烈
      pulse = Math.sin(beatPhase / 0.08 * Math.PI) * this._pulseAmp;
    } else if (beatPhase < 0.16) {
      // 短暂间歇
    } else if (beatPhase < 0.24) {
      // 第二跳（dub）——较弱
      pulse = Math.sin((beatPhase - 0.16) / 0.08 * Math.PI) * this._pulseAmp * 0.5;
    }
    // 间歇期 pulse=0，墨滴恢复基础大小
    const pulsedRadius = Math.max(1, this._radius * (1 + pulse));

    // ③ 绘制主墨滴
    ctx.save();
    ctx.globalAlpha = 0.85;
    ctx.shadowBlur = glowBlur;
    ctx.shadowColor = this._dropColor;
    ctx.fillStyle = this._dropColor;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, pulsedRadius, 0, Math.PI * 2);
    ctx.fill();

    // 中心微亮——模拟墨滴水光反射
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, Math.max(0.5, pulsedRadius * 0.3), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export class QiFlowEngine {
  constructor() {
    /**
     * 所有活跃的墨滴粒子
     * @type {QiParticle[]}
     */
    this._particles = [];

    /**
     * 已创建墨滴的回路ID集合，避免重复创建
     * @type {Set<string>}
     */
    this._loopIds = new Set();

    /** 配置引用（方便内部访问） */
    this._cfg = config.qi || {};

    /** 全局时间（秒，由外部设置，用于心跳脉冲） */
    this._time = 0;
  }

  /**
   * 回路检测到时调用——为回路创建墨滴
   * 墨滴在回路上均匀分布，颜色跟随回路墨色
   *
   * @param {{loop:{id:string, nodes:Array<{x:number,y:number}>}, nodes:Array}} data
   * @param {string} inkType - 当前墨色类型，决定墨滴颜色
   */
  addLoop(data, inkType) {
    const loopId = data.loop.id;
    // 避免为同一个回路重复创建墨滴
    if (this._loopIds.has(loopId)) return;
    this._loopIds.add(loopId);

    const nodes = data.loop.nodes;
    if (nodes.length < 3) return;

    const count = this._cfg.count || 3;
    const speed = this._cfg.speed || 50;
    const radius = this._cfg.radius || 3;
    const trailLength = this._cfg.trailLength || 6;
    const pulseSpeed = this._cfg.pulseSpeed || 1.2;
    const pulseAmp = this._cfg.pulseAmp || 0.35;

    // 墨色跟随——使用对应墨色的深色变体作为墨滴颜色
    const inkConf = INK_CONFIG[inkType] || INK_CONFIG[INK_TYPES.XUAN];
    // 墨滴颜色取墨色的较深版本（替换alpha为0.65）
    const dropColor = inkConf.color.replace(/[\d.]+\)$/, '0.65)');

    // 为回路创建 N 个墨滴，均匀分布在回路上
    for (let i = 0; i < count; i++) {
      const startProgress = i / count;
      const particle = new QiParticle(
        nodes,
        startProgress,
        speed,
        dropColor,
        radius,
        trailLength,
        pulseSpeed,
        pulseAmp
      );
      this._particles.push(particle);
    }

    // 安全检查：总墨滴数不超过上限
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
   * 每帧更新所有墨滴位置
   * @param {number} dt - 帧间隔（秒）
   */
  update(dt) {
    this._time += dt;
    for (const particle of this._particles) {
      particle.update(dt);
    }
  }

  /**
   * 绘制所有墨滴+拖尾
   * @param {CanvasRenderingContext2D} ctx
   */
  render(ctx) {
    if (this._particles.length === 0) return;

    const glowBlur = this._cfg.glowBlur || 4;

    for (const particle of this._particles) {
      particle.render(ctx, glowBlur, this._time);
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
