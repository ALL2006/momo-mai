/**
 * @module StrokeManager
 * @description 笔画数据管理器——管理所有已完成的笔画、提取节点（端点+拐点）
 *              每条笔画存储完整采样点和简化后的关键节点，供回路检测使用
 *              物理碰撞：渲染点支持物理属性（速度/弹簧回弹），墨灵推动线条时激活
 * @exports StrokeManager
 * @dependencies config
 * @status complete
 */

import { config } from '../config.js';

/** 物理参数（从config读取，提供默认值） */
const PHYS_DEFAULTS = {
  forceRadius: 50,
  springForce: 3.0,
  damping: 0.95,
  restThreshold: 0.5,
  spiritMass: { moyu: 1.0, moshe: 0.6, modie: 0.5, moque: 1.0, mogui: 2.0, mofeng: 1.2, molong: 2.5 },
};

/** 自增ID计数器 */
let _nextId = 0;

/**
 * 路径平滑——Chaikin角切割算法
 * 每次迭代将每个线段切成两段（3/4和1/4处取点），使拐点变得圆润
 * 保留首尾点不移动，内部点向曲线内缩
 *
 * @param {Array<{x:number, y:number, time:number}>} points - 原始采样点
 * @param {number} iterations - 迭代次数（2次=柔和曲线）
 * @returns {Array<{x:number, y:number, time:number}>} 平滑后的点列表
 */
function smoothPath(points, iterations) {
  if (points.length <= 3 || iterations <= 0) return points;

  let result = points;
  for (let iter = 0; iter < iterations; iter++) {
    const smoothed = [result[0]]; // 保留起点
    for (let i = 0; i < result.length - 1; i++) {
      const p0 = result[i];
      const p1 = result[i + 1];
      // Chaikin: 在3/4和1/4处插入两个新点
      smoothed.push({
        x: p0.x * 0.75 + p1.x * 0.25,
        y: p0.y * 0.75 + p1.y * 0.25,
        time: p0.time * 0.75 + p1.time * 0.25,
      });
      smoothed.push({
        x: p0.x * 0.25 + p1.x * 0.75,
        y: p0.y * 0.25 + p1.y * 0.75,
        time: p0.time * 0.25 + p1.time * 0.75,
      });
    }
    smoothed.push(result[result.length - 1]); // 保留终点
    result = smoothed;
  }
  return result;
}

/**
 * 从原始采样点中提取关键节点
 * 算法：起点必取 + 终点必取 + 中间按方向变化>阈值取拐点
 *
 * @param {Array<{x:number, y:number, time:number}>} points - 原始采样点
 * @returns {Array<{x:number, y:number}>} 提取出的节点列表
 */
function extractNodes(points) {
  if (points.length <= 2) {
    return points.map(p => ({ x: p.x, y: p.y }));
  }

  const nodes = [];
  // 起点必取
  nodes.push({ x: points[0].x, y: points[0].y });

  // 方向变化阈值（弧度），约45°
  const ANGLE_THRESHOLD = Math.PI / 4;
  // 最少间隔点数，避免拐点太密
  const MIN_INTERVAL = 4;

  let lastNodeIdx = 0;
  // 用前两个点确定初始方向
  let prevAngle = Math.atan2(
    points[1].y - points[0].y,
    points[1].x - points[0].x
  );

  for (let i = 2; i < points.length - 1; i++) {
    const currAngle = Math.atan2(
      points[i].y - points[i - 1].y,
      points[i].x - points[i - 1].x
    );

    // 计算方向变化量（考虑角度环绕）
    let dAngle = Math.abs(currAngle - prevAngle);
    if (dAngle > Math.PI) dAngle = 2 * Math.PI - dAngle;

    // 方向变化超过阈值 且 间隔足够
    if (dAngle > ANGLE_THRESHOLD && (i - lastNodeIdx) >= MIN_INTERVAL) {
      nodes.push({ x: points[i].x, y: points[i].y });
      lastNodeIdx = i;
      prevAngle = currAngle;
    } else if (dAngle <= ANGLE_THRESHOLD) {
      // 方向一致时更新参考角度（取平均趋势）
      prevAngle = currAngle;
    }
  }

  // 终点必取
  const lastPt = points[points.length - 1];
  const lastNode = nodes[nodes.length - 1];
  // 避免终点和最后一个拐点重合
  const dx = lastPt.x - lastNode.x;
  const dy = lastPt.y - lastNode.y;
  if (dx * dx + dy * dy > 4) {
    nodes.push({ x: lastPt.x, y: lastPt.y });
  }

  // 控制节点数量上限（单条笔画最多8个节点）
  if (nodes.length > 8) {
    return simplifyNodes(nodes, 8);
  }

  return nodes;
}

/**
 * 简化节点列表到指定数量（等距采样）
 *
 * @param {Array<{x:number, y:number}>} nodes
 * @param {number} maxCount
 * @returns {Array<{x:number, y:number}>}
 */
function simplifyNodes(nodes, maxCount) {
  // 保留起点和终点，中间均匀采样
  const result = [nodes[0]];
  const step = (nodes.length - 1) / (maxCount - 1);
  for (let i = 1; i < maxCount - 1; i++) {
    const idx = Math.round(i * step);
    result.push(nodes[idx]);
  }
  result.push(nodes[nodes.length - 1]);
  return result;
}

export class StrokeManager {
  constructor() {
    /** @type {Array<Object>} 所有已完成的笔画 */
    this._strokes = [];
  }

  /**
   * 添加一条新笔画
   * 从原始采样点中提取节点，应用路径平滑后构建笔画对象
   * 平滑使用Chaikin角切割算法，使拐点圆润自然
   *
   * @param {Array<{x:number, y:number, time:number}>} points - 原始采样点
   * @param {string} inkType - 墨色类型
   * @returns {Object} 笔画对象 { id, points, inkType, nodes, createdAt }
   */
  addStroke(points, inkType) {
    // 节点提取使用原始点（保持回路检测精度）
    const nodes = extractNodes(points);

    // 路径平滑用于渲染——使拐点圆润
    const smoothIterations = config.ink.smoothIterations || 0;
    const renderPoints = smoothIterations > 0
      ? smoothPath(points.map(p => ({ x: p.x, y: p.y, time: p.time })), smoothIterations)
      : points.map(p => ({ x: p.x, y: p.y, time: p.time }));

    const stroke = {
      id: ++_nextId,
      points: renderPoints.map(p => ({
        x: p.x,
        y: p.y,
        /** 静止位置（原始坐标，弹簧回弹目标） */
        restX: p.x,
        restY: p.y,
        /** 速度（被墨灵推动时产生，有阻尼衰减） */
        vx: 0,
        vy: 0,
        /** 是否处于物理动态中（脱离缓存，实时渲染） */
        isDynamic: false,
        /** 时间戳（保留用于宽度计算） */
        time: p.time || 0,
      })),
      inkType,
      nodes,
      /** 笔画创建时间（秒，由PlayScene设置） */
      createdAt: 0,
    };
    this._strokes.push(stroke);
    return stroke;
  }

  /**
   * 获取所有笔画的所有节点（供回路检测用）
   * 每个节点带唯一ID：`${strokeId}-${nodeIdx}`
   *
   * @returns {Array<{id:string, x:number, y:number, strokeId:number}>}
   */
  getNodes() {
    const allNodes = [];
    for (const stroke of this._strokes) {
      for (let i = 0; i < stroke.nodes.length; i++) {
        const node = stroke.nodes[i];
        allNodes.push({
          id: `${stroke.id}-${i}`,
          x: node.x,
          y: node.y,
          strokeId: stroke.id,
        });
      }
    }
    return allNodes;
  }

  /**
   * 获取所有笔画数据（供渲染用）
   * @returns {Array<Object>}
   */
  getStrokes() {
    return this._strokes;
  }

  /**
   * 获取笔画数量
   * @returns {number}
   */
  get count() {
    return this._strokes.length;
  }

  /**
   * 根据ID列表删除笔画
   * 删除后返回被删除的笔画ID集合（供外部清理用）
   *
   * @param {Set<number>} ids - 要删除的笔画ID集合
   * @returns {Set<number>} 实际被删除的ID
   */
  removeStrokesById(ids) {
    if (ids.size === 0) return ids;
    this._strokes = this._strokes.filter(s => !ids.has(s.id));
    return ids;
  }

  /** 清空所有笔画 */
  clear() {
    this._strokes = [];
    _nextId = 0;
  }

  // ──────────────────────────────────────────
  //  物理碰撞系统
  // ──────────────────────────────────────────

  /**
   * 从墨灵位置施加力到附近的笔画点
   * 墨灵飞过时，对forceRadius范围内的点施加推力
   *
   * @param {number} spiritX - 墨灵当前X坐标
   * @param {number} spiritY - 墨灵当前Y坐标
   * @param {number} spiritVx - 墨灵当前X速度
   * @param {number} spiritVy - 墨灵当前Y速度
   * @param {string} spiritType - 墨灵类型（影响质量）
   */
  applySpiritForce(spiritX, spiritY, spiritVx, spiritVy, spiritType) {
    const physCfg = config.physics || PHYS_DEFAULTS;
    const forceRadius = physCfg.forceRadius || PHYS_DEFAULTS.forceRadius;
    const massMap = physCfg.spiritMass || PHYS_DEFAULTS.spiritMass;
    const spiritMass = massMap[spiritType] || 1.0;

    // 墨灵速度（像素/秒）
    const spiritSpeed = Math.sqrt(spiritVx * spiritVx + spiritVy * spiritVy);
    if (spiritSpeed < 5) return; // 太慢的墨灵不产生力

    const forceRadiusSq = forceRadius * forceRadius;

    for (const stroke of this._strokes) {
      for (const point of stroke.points) {
        const dx = point.x - spiritX;
        const dy = point.y - spiritY;
        const distSq = dx * dx + dy * dy;

        if (distSq < forceRadiusSq && distSq > 1) {
          const d = Math.sqrt(distSq);
          // 力 = 质量 × 速度 / 距离² （反平方衰减）
          const force = spiritMass * spiritSpeed * 0.0003 / (d * d);
          point.vx += (dx / d) * force;
          point.vy += (dy / d) * force;

          // 标记为动态（脱离缓存）
          if (!point.isDynamic) {
            point.isDynamic = true;
          }
        }
      }
    }
  }

  /**
   * 每帧更新所有动态点的物理状态
   * 弹簧力拉回原位 + 速度阻尼衰减
   *
   * @param {number} dt - 帧间隔（秒）
   * @returns {boolean} 是否有动态点（影响缓存重建判断）
   */
  updatePhysics(dt) {
    const physCfg = config.physics || PHYS_DEFAULTS;
    const springForce = physCfg.springForce || PHYS_DEFAULTS.springForce;
    const damping = physCfg.damping || PHYS_DEFAULTS.damping;
    const restThreshold = physCfg.restThreshold || PHYS_DEFAULTS.restThreshold;

    let hasDynamic = false;

    for (const stroke of this._strokes) {
      for (const point of stroke.points) {
        if (!point.isDynamic) continue;

        // 弹簧力：拉向原始位置
        point.vx += (point.restX - point.x) * springForce * dt;
        point.vy += (point.restY - point.y) * springForce * dt;

        // 阻尼衰减
        point.vx *= damping;
        point.vy *= damping;

        // 更新位置
        point.x += point.vx;
        point.y += point.vy;

        // 检查是否恢复静止
        const speed = Math.sqrt(point.vx * point.vx + point.vy * point.vy);
        if (speed < restThreshold) {
          // 恢复到原始位置
          point.x = point.restX;
          point.y = point.restY;
          point.vx = 0;
          point.vy = 0;
          point.isDynamic = false;
        } else {
          hasDynamic = true;
        }
      }
    }

    return hasDynamic;
  }

  /**
   * 获取所有正在动态的笔画点（用于PlayScene实时渲染层）
   * @returns {Array<{strokeIndex:number, points:Array, inkType:string}>}
   */
  getDynamicSegments() {
    const result = [];
    for (let i = 0; i < this._strokes.length; i++) {
      const stroke = this._strokes[i];
      const dynamicPoints = stroke.points.filter(p => p.isDynamic);
      if (dynamicPoints.length > 0) {
        result.push({
          strokeIndex: i,
          points: dynamicPoints,
          inkType: stroke.inkType,
        });
      }
    }
    return result;
  }
}
