/**
 * @module LoopDetector
 * @description 回路检测器——基于邻接图用DFS检测所有简单环（长度>=3）
 *              新环触发 LOOP_DETECTED 事件，记录已检测环ID避免重复触发
 * @exports LoopDetector
 * @dependencies eventBus, constants
 * @status complete
 */

import { eventBus } from '../eventBus.js';
import { EVENTS } from '../constants.js';

/**
 * 将环的节点ID列表规范化为唯一字符串（排序后拼接）
 * 这样无论遍历方向如何，同一个环都能得到相同的ID
 *
 * @param {string[]} nodeIds - 环中的节点ID列表
 * @returns {string} 环的唯一标识
 */
function canonicalLoopId(nodeIds) {
  return [...nodeIds].sort().join('|');
}

export class LoopDetector {
  constructor() {
    /**
     * 已检测到的环ID集合，避免重复触发
     * @type {Set<string>}
     */
    this._detectedLoops = new Set();

    /**
     * 当前所有已检测到的环（包含节点坐标，供渲染光晕用）
     * @type {Array<{id:string, nodeIds:string[], nodes:Array<{x:number,y:number}>}>}
     */
    this._loops = [];
  }

  /**
   * 在邻接图上执行回路检测
   * 笔画完成+连接检测后调用
   *
   * @param {Map<string, Set<string>>} adjacency - 邻接图
   * @param {Map<string, {x:number, y:number}>} nodePositions - 节点ID→坐标映射
   * @returns {Array<Object>} 新检测到的环列表
   */
  detect(adjacency, nodePositions) {
    const newLoops = [];

    // 构建已访问集合
    const visited = new Set();

    for (const [startNode] of adjacency) {
      if (visited.has(startNode)) continue;

      // 从每个未访问节点开始DFS找环
      const found = this._dfsFindCycles(
        startNode,
        null,
        [],
        visited,
        new Set(),
        adjacency
      );

      for (const cycle of found) {
        const loopId = canonicalLoopId(cycle);

        // 跳过已检测过的环
        if (this._detectedLoops.has(loopId)) continue;

        this._detectedLoops.add(loopId);

        // 构建环的节点坐标列表
        const loopNodes = cycle.map(id => ({
          id,
          x: nodePositions.get(id).x,
          y: nodePositions.get(id).y,
        }));

        const loop = {
          id: loopId,
          nodeIds: cycle,
          nodes: loopNodes,
        };

        this._loops.push(loop);
        newLoops.push(loop);

        // 触发回路检测事件
        eventBus.emit(EVENTS.LOOP_DETECTED, { loop, nodes: loopNodes });
      }
    }

    return newLoops;
  }

  /**
   * DFS递归找简单环（长度>=3）
   *
   * @param {string} current - 当前节点
   * @param {string|null} parent - 父节点（避免回头）
   * @param {string[]} path - 当前路径
   * @param {Set<string>} globalVisited - 全局已访问（避免重复搜索）
   * @param {Set<string>} pathSet - 当前路径上的节点（快速判断回边）
   * @param {Map<string, Set<string>>} adjacency - 邻接图
   * @returns {string[][]} 找到的所有新环
   */
  _dfsFindCycles(current, parent, path, globalVisited, pathSet, adjacency) {
    const cycles = [];

    path.push(current);
    pathSet.add(current);
    globalVisited.add(current);

    const neighbors = adjacency.get(current);
    if (neighbors) {
      for (const neighbor of neighbors) {
        // 不走回头路
        if (neighbor === parent) continue;

        if (pathSet.has(neighbor)) {
          // 找到回边——从neighbor到current形成环
          const cycleStart = path.indexOf(neighbor);
          const cycle = path.slice(cycleStart);

          // 只接受长度>=3的环
          if (cycle.length >= 3) {
            cycles.push([...cycle]);
          }
        } else if (!globalVisited.has(neighbor)) {
          // 继续深入
          const subCycles = this._dfsFindCycles(
            neighbor, current, path, globalVisited, pathSet, adjacency
          );
          cycles.push(...subCycles);
        }
      }
    }

    path.pop();
    pathSet.delete(current);

    return cycles;
  }

  /**
   * 获取所有已检测到的环（供渲染光晕用）
   * @returns {Array<Object>}
   */
  getLoops() {
    return this._loops;
  }

  /** 清空数据 */
  clear() {
    this._detectedLoops.clear();
    this._loops = [];
  }
}
