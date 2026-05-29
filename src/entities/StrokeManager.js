/**
 * @module StrokeManager
 * @description 笔画数据管理器——管理所有已完成的笔画、提取节点（端点+拐点）
 *              每条笔画存储完整采样点和简化后的关键节点，供回路检测使用
 * @exports StrokeManager
 * @dependencies config
 * @status complete
 */

import { config } from '../config.js';

/** 自增ID计数器 */
let _nextId = 0;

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
   * 从原始采样点中提取节点，构建笔画对象
   *
   * @param {Array<{x:number, y:number, time:number}>} points - 原始采样点
   * @param {string} inkType - 墨色类型
   * @returns {Object} 笔画对象 { id, points, inkType, nodes }
   */
  addStroke(points, inkType) {
    const nodes = extractNodes(points);
    const stroke = {
      id: ++_nextId,
      points: points.map(p => ({ x: p.x, y: p.y, time: p.time })),
      inkType,
      nodes,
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

  /** 清空所有笔画 */
  clear() {
    this._strokes = [];
    _nextId = 0;
  }
}
