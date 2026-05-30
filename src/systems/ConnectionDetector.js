/**
 * @module ConnectionDetector
 * @description 端点连接检测器——遍历所有笔画节点，找距离<阈值的节点对并自动连接
 *              构建无向邻接图，供回路检测使用
 * @exports ConnectionDetector
 * @dependencies StrokeManager
 * @status complete
 */

/** 连接距离阈值（像素）——两个节点距离小于此值就自动连接 */
const CONNECT_DISTANCE = 20;
/** CONNECT_DISTANCE 的平方，用于避免每帧开根号 */
const CONNECT_DIST_SQ = CONNECT_DISTANCE * CONNECT_DISTANCE;

export class ConnectionDetector {
  constructor() {
    /**
     * 邻接图——无向图，存每个节点的邻居集合
     * key: nodeId (string, 如 "3-0" 表示第3条笔画的第0个节点)
     * value: Set<nodeId>
     * @type {Map<string, Set<string>>}
     */
    this._adjacency = new Map();

    /**
     * 连接列表——所有已建立的连接对
     * 每个连接: { nodeA: {id,x,y}, nodeB: {id,x,y} }
     * @type {Array<{nodeA:Object, nodeB:Object}>}
     */
    this._connections = [];
  }

  /**
   * 基于所有节点重新检测连接
   * 笔画完成时调用一次即可
   *
   * @param {Array<{id:string, x:number, y:number, strokeId:number}>} nodes
   * @returns {{adjacency: Map<string, Set<string>>, connections: Array}} 检测结果
   */
  detect(nodes) {
    // 清空旧数据
    this._adjacency.clear();
    this._connections = [];

    // 先确保每个节点都在邻接图中
    for (const node of nodes) {
      if (!this._adjacency.has(node.id)) {
        this._adjacency.set(node.id, new Set());
      }
    }

    // 同一笔画的相邻节点自动连接（笔画内部的连接）
    // 按strokeId分组
    const byStroke = new Map();
    for (const node of nodes) {
      if (!byStroke.has(node.strokeId)) {
        byStroke.set(node.strokeId, []);
      }
      byStroke.get(node.strokeId).push(node);
    }

    for (const [, strokeNodes] of byStroke) {
      // 同一笔画的相邻节点自动连接
      for (let i = 0; i < strokeNodes.length - 1; i++) {
        this._addEdge(strokeNodes[i], strokeNodes[i + 1]);
      }
      // 同一笔画的首尾节点：如果距离足够近，也自动连边
      // 这让单笔画闭合路径（圆、多边形）能形成回路
      if (strokeNodes.length >= 3) {
        const first = strokeNodes[0];
        const last = strokeNodes[strokeNodes.length - 1];
        const dx = first.x - last.x;
        const dy = first.y - last.y;
        if (dx * dx + dy * dy < CONNECT_DIST_SQ) {
          this._addEdge(first, last);
        }
      }
    }

    // 不同笔画之间，距离<阈值的节点对自动连接
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i];
        const b = nodes[j];

        // 同一笔画的节点已经在上面处理过了
        if (a.strokeId === b.strokeId) continue;

        const dx = a.x - b.x;
        const dy = a.y - b.y;
        const distSq = dx * dx + dy * dy;

        if (distSq < CONNECT_DIST_SQ) {
          this._addEdge(a, b);
        }
      }
    }

    return {
      adjacency: this._adjacency,
      connections: this._connections,
    };
  }

  /**
   * 添加一条边（无向）
   * @param {Object} nodeA
   * @param {Object} nodeB
   */
  _addEdge(nodeA, nodeB) {
    const a = this._adjacency.get(nodeA.id);
    const b = this._adjacency.get(nodeB.id);
    if (a && !a.has(nodeB.id)) {
      a.add(nodeB.id);
      b.add(nodeA.id);
      // 记录连接（用于渲染虚线）
      // 只记录跨笔画的连接（同笔画内部连接不需要画虚线）
      if (nodeA.strokeId !== nodeB.strokeId) {
        this._connections.push({ nodeA, nodeB });
      }
    }
  }

  /**
   * 获取邻接图（供回路检测使用）
   * @returns {Map<string, Set<string>>}
   */
  getAdjacency() {
    return this._adjacency;
  }

  /**
   * 获取跨笔画连接列表（用于渲染虚线）
   * @returns {Array<{nodeA:Object, nodeB:Object}>}
   */
  getConnections() {
    return this._connections;
  }

  /** 清空数据 */
  clear() {
    this._adjacency.clear();
    this._connections = [];
  }
}
