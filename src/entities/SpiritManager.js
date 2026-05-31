/**
 * @module SpiritManager
 * @description 墨灵管理器——回路闭合时诞生墨灵，墨灵有自主行为（呼吸+漫游）
 *              15种墨灵类型：墨鱼/墨蛇/墨蝶/墨鹿/墨熊/墨雀/墨狐/墨鹤/墨蛙/墨龟/墨鲸/墨蛛/墨蝠/墨凤/墨龙
 *              7种墨色对应：玄墨(3)/赭墨(2)/朱墨(2)/碧墨(2)/青墨(2)/紫墨(2)/金墨(2)
 *              类型判定基于墨色+回路形状（周长/宽高比/节点数/嵌套/尖角）
 *              行为状态机：born(1s膨胀) → idle(原地浮动+呼吸) → wander(向外漫游) → idle
 *              点击墨灵触发「欢喜」反应：弹跳缩放 + 亮度闪烁
 *              多级解锁：累计墨灵3/5/8/12/18/25解锁赭/朱/碧/青/紫/金墨
 *              融合系统：两墨灵距离过近时自动融合为更高稀有度的墨灵
 *              图片预加载：构造时加载PNG，失败时静默降级为代码绘制fallback
 * @exports SpiritManager
 * @dependencies config, constants, eventBus, store
 * @status complete
 */

import { config } from '../config.js';
import { INK_TYPES, INK_CONFIG, SPIRIT_TYPES, SPIRIT_CONFIG, EVENTS } from '../constants.js';
import { eventBus } from '../eventBus.js';
import { store } from '../store.js';

/**
 * 工具：范围随机数
 * @param {number} min
 * @param {number} max
 * @returns {number}
 */
function randRange(min, max) {
  return min + Math.random() * (max - min);
}

/**
 * 单个墨灵实体
 * 不单独导出，由 SpiritManager 统一管理生命周期
 */
class Spirit {
  /**
   * @param {number} x - 诞生位置X（回路中心）
   * @param {number} y - 诞生位置Y（回路中心）
   * @param {string} spiritType - 墨灵类型（SPIRIT_TYPES枚举）
   * @param {number} now - 诞生时刻（全局时间秒）
   * @param {number} bornFromX - 飞入起点X（回路边缘节点）
   * @param {number} bornFromY - 飞入起点Y（回路边缘节点）
   */
  constructor(x, y, spiritType, now, bornFromX, bornFromY) {
    /** 中心位置（诞生点=回路中心） */
    this.x = x;
    this.y = y;
    /** 诞生点（漫游的锚点） */
    this.homeX = x;
    this.homeY = y;

    /** 诞生飞入起点（回路边缘随机一个节点） */
    this.bornFromX = bornFromX;
    this.bornFromY = bornFromY;

    /** 墨灵类型（SPIRIT_TYPES枚举） */
    this.spiritType = spiritType;
    /** 墨灵配置（从SPIRIT_CONFIG读取） */
    this.spiritConf = SPIRIT_CONFIG[spiritType];

    /** 碰撞/渲染半径（从配置读取） */
    this.radius = this.spiritConf.behavior.radius;
    /** 墨色类型（从配置读取） */
    this.inkType = this.spiritConf.inkType;

    /** 行为阶段：born → idle → wander */
    this.phase = 'born';
    /** 诞生时刻 */
    this.bornTime = now;
    /** 存活时间（秒） */
    this.age = 0;
    /** 漫游方向角度（弧度） */
    this.angle = Math.random() * Math.PI * 2;
    /** 呼吸动画相位（随机偏移，避免所有墨灵同步呼吸） */
    this.breathPhase = Math.random() * Math.PI * 2;
    /** 漫游持续时间（秒，从wanderDuration范围随机） */
    this.wanderTimer = 0;
    /** 漫游总时长（本次漫游应持续的秒数） */
    this.wanderTotal = 0;
    /** 上一帧位置（用于计算速度，供物理碰撞用） */
    this.prevX = x;
    this.prevY = y;
    /** 速度（像素/帧，由update计算） */
    this.velX = 0;
    this.velY = 0;
    /** 是否正在播放欢喜反应动画 */
    this.reacting = false;
    /** 欢喜反应开始时刻（全局时间秒） */
    this.reactStart = 0;

    // ─── 晃动物理属性 ───
    /** 外力引起的速度（像素/秒） */
    this.shakeVx = 0;
    this.shakeVy = 0;
    /** 偏离home的位移（像素） */
    this.shakeDx = 0;
    this.shakeDy = 0;
    /** 惊恐状态剩余时间（秒，0=未惊恐） */
    this.startledTimer = 0;
    /** 呼吸频率加速倍率（晃动时临时增大） */
    this.breathSpeedBoost = 1.0;
  }
}

export class SpiritManager {
  constructor() {
    /**
     * 所有墨灵列表
     * @type {Spirit[]}
     */
    this._spirits = [];

    /** 配置引用 */
    this._cfg = config.spirit;

    /**
     * 外部回调：墨色解锁时调用
     * 由 PlayScene 注入
     * @type {Function|null}
     */
    this._onUnlock = null;

    /** 已触发过的解锁墨色（避免重复触发） */
    this._triggeredUnlocks = new Set();

    /**
     * 墨灵图片缓存（预加载PNG）
     * @type {Map<string, HTMLImageElement|HTMLCanvasElement>}
     */
    this._images = new Map();

    /**
     * 融合动画列表
     * @type {Array<{x:number, y:number, startTime:number, inkType:string}>}
     */
    this._fusionAnims = [];

    /** 上次融合时间（防止短时间内连续融合） */
    this._lastFusionTime = 0;

    /**
     * 本局已发现的墨灵类型集合（只增不减，融合消耗不影响）
     * @type {Set<string>}
     */
    this._sessionDiscoveredTypes = new Set();

    /** 预加载墨灵图片 */
    this._preloadImages();

    // 初始化已解锁墨色（从存档恢复）
    this._syncUnlocksFromStore();
  }

  /**
   * 从 store 恢复已解锁状态（跨局持久化）
   */
  _syncUnlocksFromStore() {
    const unlockedInks = store._state?.narrative?.unlockedInks || ['xuan'];
    for (const ink of unlockedInks) {
      this._triggeredUnlocks.add(ink);
    }
  }

  /**
   * 预加载15张墨灵PNG到缓存
   * 加载成功后自动去除背景（采样四角颜色），只保留墨灵本身
   * 失败静默降级为代码绘制fallback
   */
  _preloadImages() {
    for (const [type, conf] of Object.entries(SPIRIT_CONFIG)) {
      const img = new Image();
      img.onload = () => {
        // 加载成功 → 去背景处理 → 替换为处理后的canvas
        const processed = this._removeBackground(img);
        this._images.set(type, processed);
      };
      img.onerror = () => {
        // 静默降级，fallback绘制
      };
      img.src = conf.imagePath;
      this._images.set(type, img);
    }
  }

  /**
   * 去除图片背景——采样四角像素取平均背景色，将接近背景色的像素设为透明
   * 返回处理后的Canvas元素（可直接用于drawImage）
   * @param {HTMLImageElement} img - 原始图片
   * @returns {HTMLCanvasElement} 去背景后的canvas
   */
  _removeBackground(img) {
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0);

    const imageData = ctx.getImageData(0, 0, w, h);
    const data = imageData.data;

    // 采样四角5×5区域取平均背景色
    const bgR = this._sampleCornerAvg(data, w, h, 5, 0);
    const bgG = this._sampleCornerAvg(data, w, h, 5, 1);
    const bgB = this._sampleCornerAvg(data, w, h, 5, 2);

    // 色差阈值——距离背景色小于此值的像素变为透明
    const threshold = 55;

    for (let i = 0; i < data.length; i += 4) {
      const dr = data[i] - bgR;
      const dg = data[i + 1] - bgG;
      const db = data[i + 2] - bgB;
      const dist = Math.sqrt(dr * dr + dg * dg + db * db);

      if (dist < threshold) {
        // 完全在背景色范围内 → 全透明
        data[i + 3] = 0;
      } else if (dist < threshold * 1.6) {
        // 过渡区 → 半透明（羽化边缘，避免锯齿）
        const alpha = Math.min(255, ((dist - threshold) / (threshold * 0.6)) * 255);
        data[i + 3] = Math.min(data[i + 3], alpha);
      }
    }

    ctx.putImageData(imageData, 0, 0);
    return canvas;
  }

  /**
   * 采样图片四角区域的指定通道平均值
   * @param {Uint8ClampedArray} data - 像素数据
   * @param {number} w - 图片宽度
   * @param {number} h - 图片高度
   * @param {number} size - 采样区域边长（像素）
   * @param {number} channel - 通道索引（0=R, 1=G, 2=B）
   * @returns {number} 通道平均值
   */
  _sampleCornerAvg(data, w, h, size, channel) {
    let sum = 0;
    let count = 0;
    // 四个角的采样区域
    const corners = [
      [0, 0], [w - size, 0], [0, h - size], [w - size, h - size],
    ];
    for (const [sx, sy] of corners) {
      for (let y = sy; y < sy + size; y++) {
        for (let x = sx; x < sx + size; x++) {
          const idx = (y * w + x) * 4 + channel;
          sum += data[idx];
          count++;
        }
      }
    }
    return Math.round(sum / count);
  }

  /**
   * 设置墨色解锁回调（替代旧的 setUnlockJinCallback）
   * @param {Function} fn - 调用时传入 { inkType }
   */
  setUnlockCallback(fn) {
    this._onUnlock = fn;
  }

  /**
   * 兼容旧接口：设置金墨解锁回调
   * @param {Function} fn
   */
  setUnlockJinCallback(fn) {
    this._onUnlock = () => fn();
  }

  /**
   * 在回路中心诞生一只墨灵
   * 由 PlayScene 在 LOOP_DETECTED 事件中调用
   *
   * @param {{loop:{nodes:Array<{x:number,y:number}>}, nodes:Array}} data - 回路检测事件数据
   * @param {string} inkType - 当前使用的墨色类型
   * @param {Array<{nodes:Array<{x:number,y:number}>}>} existingLoops - 已有回路列表（嵌套检测用）
   */
  spawnSpirit(data, inkType, existingLoops) {
    // 计算回路中心（所有节点坐标平均值）
    const nodes = data.loop.nodes;
    let cx = 0;
    let cy = 0;
    for (const n of nodes) {
      cx += n.x;
      cy += n.y;
    }
    cx /= nodes.length;
    cy /= nodes.length;

    // 随机选择回路的一个节点作为飞入起点
    const bornIdx = Math.floor(Math.random() * nodes.length);
    const bornFromX = nodes[bornIdx].x;
    const bornFromY = nodes[bornIdx].y;

    // 判定墨灵类型
    const spiritType = SpiritManager.determineSpiritType(data, inkType, existingLoops || []);

    const now = performance.now() / 1000;
    const spirit = new Spirit(cx, cy, spiritType, now, bornFromX, bornFromY);
    this._spirits.push(spirit);

    // 记录到本局已发现集合（只增不减，融合消耗不会丢失记录）
    this._sessionDiscoveredTypes.add(spiritType);

    // 累计墨灵数（跨局持久化，用于解锁判定）
    store.addTotalSpiritCount(1);

    // 触发墨灵诞生事件
    eventBus.emit(EVENTS.SPIRIT_BORN, {
      spirit,
      x: cx,
      y: cy,
      inkType: spirit.inkType,
      spiritType,
      index: this._spirits.length,
    });

    // 检查多级解锁
    this._checkUnlocks();

    // 返回墨灵类型（供外部计算分数）
    return spiritType;
  }

  // ──────────────────────────────────────────
  //  墨灵类型判定算法（7墨15灵）
  // ──────────────────────────────────────────

  /**
   * 根据墨色、回路形状判定墨灵类型
   * 优先级从高到低（17条规则）：
   * 1.  金墨+嵌套 → 墨龙（★★★★）
   * 2.  金墨+周长>500 → 墨凤（★★★）
   * 3.  金墨兜底 → 墨凤（★★★）
   * 4.  紫墨+嵌套 → 墨蝠（★★★）
   * 5.  紫墨+节点>=5 → 墨蛛（★★★）
   * 6.  紫墨兜底 → 墨蛛（★★★）
   * 7.  青墨+周长>400 → 墨鲸（★★）
   * 8.  青墨兜底 → 墨龟（★★）
   * 9.  碧墨+长宽比>2.5 → 墨鹤（★★）
   * 10. 碧墨兜底 → 墨蛙（★）
   * 11. 朱墨+有尖角 → 墨狐（★★）
   * 12. 朱墨兜底 → 墨雀（★★）
   * 13. 赭墨+周长<150 → 墨熊（★★）
   * 14. 赭墨兜底 → 墨鹿（★）
   * 15. 玄墨+3节点 → 墨蝶（★★）
   * 16. 玄墨+长宽比>3 → 墨蛇（★）
   * 17. 玄墨兜底 → 墨鱼（★）
   *
   * @param {{loop:{nodes:Array<{x:number,y:number}>}}} data - 回路检测事件数据
   * @param {string} inkType - 当前墨色类型
   * @param {Array<{nodes:Array<{x:number,y:number}>}>} existingLoops - 已有回路列表
   * @returns {string} SPIRIT_TYPES枚举值
   */
  static determineSpiritType(data, inkType, existingLoops) {
    const nodes = data.loop.nodes;

    // ① 计算回路周长（相邻节点间距求和，含首尾闭合）
    let perimeter = 0;
    for (let i = 0; i < nodes.length; i++) {
      const curr = nodes[i];
      const next = nodes[(i + 1) % nodes.length];
      const dx = next.x - curr.x;
      const dy = next.y - curr.y;
      perimeter += Math.sqrt(dx * dx + dy * dy);
    }

    // ② 计算AABB宽高比
    let minX = Infinity, minY = Infinity;
    let maxX = -Infinity, maxY = -Infinity;
    for (const n of nodes) {
      if (n.x < minX) minX = n.x;
      if (n.y < minY) minY = n.y;
      if (n.x > maxX) maxX = n.x;
      if (n.y > maxY) maxY = n.y;
    }
    const w = Math.max(maxX - minX, 1); // 防止除零
    const h = Math.max(maxY - minY, 1);
    const aspectRatio = Math.max(w, h) / Math.min(w, h);

    // ③ 节点数
    const nodeCount = nodes.length;

    // ④ 嵌套检测：新回路中心是否在已有回路内部
    let isNested = false;
    if (existingLoops.length > 0) {
      let cx = 0, cy = 0;
      for (const n of nodes) { cx += n.x; cy += n.y; }
      cx /= nodes.length;
      cy /= nodes.length;

      for (const loop of existingLoops) {
        if (SpiritManager._pointInPolygon(cx, cy, loop.nodes)) {
          isNested = true;
          break;
        }
      }
    }

    // ⑤ 尖角检测：判断是否有内角 < 60°
    let hasSharpAngle = false;
    if (nodeCount >= 3) {
      for (let i = 0; i < nodeCount; i++) {
        const prev = nodes[(i - 1 + nodeCount) % nodeCount];
        const curr = nodes[i];
        const next = nodes[(i + 1) % nodeCount];
        const angle = SpiritManager._angleBetween(prev, curr, next);
        if (angle < Math.PI / 3) { // 60°
          hasSharpAngle = true;
          break;
        }
      }
    }

    // ⑥ 优先级判定（从高到低）
    // ─── 金墨系 ───
    if (inkType === INK_TYPES.JIN && isNested) {
      return SPIRIT_TYPES.MOLONG;   // 墨龙 ★★★★
    }
    if (inkType === INK_TYPES.JIN && perimeter > 500) {
      return SPIRIT_TYPES.MOFENG;   // 墨凤 ★★★
    }
    if (inkType === INK_TYPES.JIN) {
      return SPIRIT_TYPES.MOFENG;   // 金墨兜底 → 墨凤 ★★★
    }

    // ─── 紫墨系 ───
    if (inkType === INK_TYPES.ZI && isNested) {
      return SPIRIT_TYPES.MOFU;     // 墨蝠 ★★★
    }
    if (inkType === INK_TYPES.ZI && nodeCount >= 5) {
      return SPIRIT_TYPES.MOZHU;    // 墨蛛 ★★★
    }
    if (inkType === INK_TYPES.ZI) {
      return SPIRIT_TYPES.MOZHU;    // 紫墨兜底 → 墨蛛 ★★★
    }

    // ─── 青墨系 ───
    if (inkType === INK_TYPES.QING && perimeter > 400) {
      return SPIRIT_TYPES.MOJING;   // 墨鲸 ★★
    }
    if (inkType === INK_TYPES.QING) {
      return SPIRIT_TYPES.MOGUI;    // 青墨兜底 → 墨龟 ★★
    }

    // ─── 碧墨系 ───
    if (inkType === INK_TYPES.BI && aspectRatio > 2.5) {
      return SPIRIT_TYPES.MOHE;     // 墨鹤 ★★
    }
    if (inkType === INK_TYPES.BI) {
      return SPIRIT_TYPES.MOWA;     // 碧墨兜底 → 墨蛙 ★
    }

    // ─── 朱墨系 ───
    if (inkType === INK_TYPES.ZHU && hasSharpAngle) {
      return SPIRIT_TYPES.MOHU;     // 墨狐 ★★
    }
    if (inkType === INK_TYPES.ZHU) {
      return SPIRIT_TYPES.MOQUE;    // 朱墨兜底 → 墨雀 ★★
    }

    // ─── 赭墨系 ───
    if (inkType === INK_TYPES.ZHE && perimeter < 150) {
      return SPIRIT_TYPES.MOXIONG;  // 墨熊 ★★
    }
    if (inkType === INK_TYPES.ZHE) {
      return SPIRIT_TYPES.MOLU;     // 赭墨兜底 → 墨鹿 ★
    }

    // ─── 玄墨系 ───
    if (nodeCount === 3) {
      return SPIRIT_TYPES.MODIE;    // 墨蝶 ★★（三角形回路）
    }
    if (aspectRatio > 3) {
      return SPIRIT_TYPES.MOSHE;    // 墨蛇 ★（长条形回路）
    }
    return SPIRIT_TYPES.MOYU;       // 墨鱼 ★（默认）
  }

  /**
   * 计算三个点之间的夹角（在中间点处）
   * @param {{x:number,y:number}} a - 前一个点
   * @param {{x:number,y:number}} b - 中间点（计算此处的夹角）
   * @param {{x:number,y:number}} c - 后一个点
   * @returns {number} 弧度（0~π）
   */
  static _angleBetween(a, b, c) {
    const baX = a.x - b.x;
    const baY = a.y - b.y;
    const bcX = c.x - b.x;
    const bcY = c.y - b.y;
    const dot = baX * bcX + baY * bcY;
    const magBA = Math.sqrt(baX * baX + baY * baY);
    const magBC = Math.sqrt(bcX * bcX + bcY * bcY);
    if (magBA < 0.001 || magBC < 0.001) return Math.PI; // 退化情况
    const cosA = Math.max(-1, Math.min(1, dot / (magBA * magBC)));
    return Math.acos(cosA);
  }

  /**
   * 射线法判断点是否在多边形内部
   * @param {number} px - 点X坐标
   * @param {number} py - 点Y坐标
   * @param {Array<{x:number,y:number}>} polygon - 多边形顶点列表
   * @returns {boolean} 点是否在多边形内部
   */
  static _pointInPolygon(px, py, polygon) {
    let inside = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      const xi = polygon[i].x, yi = polygon[i].y;
      const xj = polygon[j].x, yj = polygon[j].y;
      const intersect = ((yi > py) !== (yj > py))
        && (px < (xj - xi) * (py - yi) / (yj - yi) + xi);
      if (intersect) inside = !inside;
    }
    return inside;
  }

  // ──────────────────────────────────────────
  //  行为状态机更新
  // ──────────────────────────────────────────

  /**
   * 每帧更新所有墨灵的行为状态机 + 墨灵间排斥力
   * @param {number} dt - 帧间隔（秒）
   * @param {Map<string, {x:number, y:number}>} nodePositions - 节点坐标映射（未来扩展用）
   * @param {{ getForce: Function, getIntensity: Function, isShaking: Function }|null} shake - DeviceShake实例（可选）
   */
  update(dt, nodePositions, shake) {
    // ─── 获取晃动力 ───
    let shakeForce = { x: 0, y: 0 };
    let shakeIntensity = 0;
    let isViolentShake = false;

    if (shake) {
      shakeForce = shake.getForce();
      shakeIntensity = shake.getIntensity();
      isViolentShake = shake.isShaking();
    }

    for (const s of this._spirits) {
      s.age += dt;

      // 记录移动前位置（用于速度计算）
      s.prevX = s.x;
      s.prevY = s.y;

      switch (s.phase) {
        case 'born':
          this._updateBorn(s, dt);
          break;
        case 'idle':
          this._updateIdle(s, dt);
          break;
        case 'wander':
          this._updateWander(s, dt);
          break;
      }

      // ─── 施加晃动物理力（born阶段不受影响） ───
      if (s.phase !== 'born' && shakeIntensity > 0.01) {
        this._applyShakePhysics(s, dt, shakeForce, shakeIntensity);
      } else {
        // 没有晃动力时，衰减残留的shake速度
        s.shakeVx *= 0.9;
        s.shakeVy *= 0.9;
        s.shakeDx *= 0.95;
        s.shakeDy *= 0.95;
        // 应用残留位移
        s.x += s.shakeDx * dt * 2;
        s.y += s.shakeDy * dt * 2;
      }

      // ─── 惊恐状态衰减 ───
      if (s.startledTimer > 0) {
        s.startledTimer -= dt;
      }

      // ─── 呼吸加速恢复 ───
      if (shakeIntensity > 0.1) {
        const cfg = config.deviceShake;
        s.breathSpeedBoost = cfg.breathSpeedMultiplier;
      } else {
        s.breathSpeedBoost += (1.0 - s.breathSpeedBoost) * 0.05;
      }
    }

    // ─── 剧烈晃动 → 震落效果 ───
    if (isViolentShake) {
      this._handleViolentShake(dt);
    }

    // 融合检测（优先于排斥力——距离很近时融合而非推开）
    // 晃动时融合距离增大
    this._checkFusion(shakeIntensity);
    // 墨灵间排斥力——防止扎堆
    this._updateRepulsion();
    // 更新融合动画
    this._updateFusionAnims();

    // 计算每个墨灵的速度（供物理碰撞使用）
    for (const s of this._spirits) {
      s.velX = s.x - s.prevX;
      s.velY = s.y - s.prevY;
    }
  }

  // ──────────────────────────────────────────
  //  融合系统
  // ──────────────────────────────────────────

  /**
   * 施加晃动物理力到单个墨灵
   * 力 = 设备加速度 × 力缩放 × (1 - 惯性系数)
   * 弹簧回复力将墨灵拉回home位置
   * @param {Spirit} s
   * @param {number} dt
   * @param {{ x: number, y: number }} force - 设备加速度（已平滑）
   * @param {number} intensity - 晃动强度 0~1
   * @private
   */
  _applyShakePhysics(s, dt, force, intensity) {
    const cfg = config.deviceShake;
    const rarity = s.spiritConf.rarity;
    const inertia = cfg.inertiaByRarity[rarity] || 0.5;
    const susceptibility = 1 - inertia; // 惯性越小，越容易被推动

    // 外力加速度
    const fx = force.x * cfg.forceScale * susceptibility;
    const fy = force.y * cfg.forceScale * susceptibility;

    // 弹簧回复力（拉回home位置）
    const springK = cfg.springForce;
    const springFx = -s.shakeDx * springK;
    const springFy = -s.shakeDy * springK;

    // 合力 → 速度
    s.shakeVx += (fx + springFx) * dt * 60; // ×60 归一化到合理的像素速度
    s.shakeVy += (fy + springFy) * dt * 60;

    // 阻尼衰减
    s.shakeVx *= cfg.damping;
    s.shakeVy *= cfg.damping;

    // 速度 → 位移
    const ddx = s.shakeVx * dt;
    const ddy = s.shakeVy * dt;
    s.x += ddx;
    s.y += ddy;
    s.shakeDx += ddx;
    s.shakeDy += ddy;

    // 惊恐触发（强度超过0.4时短暂惊恐）
    if (intensity > 0.4 && s.startledTimer <= 0) {
      s.startledTimer = cfg.startledDuration || 0.6;
    }
  }

  /**
   * 处理剧烈晃动——idle墨灵被震成wander，向随机方向飞散
   * 同时触发墨滴飞溅粒子效果（通过事件通知PlayScene）
   * @param {number} dt
   * @private
   */
  _handleViolentShake(dt) {
    const cfg = config.deviceShake;

    for (const s of this._spirits) {
      if (s.phase === 'born') continue;

      // idle墨灵被震成wander
      if (s.phase === 'idle') {
        s.phase = 'wander';
        s.angle = Math.random() * Math.PI * 2;
        s.wanderTimer = 0;
        s.wanderTotal = randRange(0.5, 1.5);

        // 赋予一个随机飞散速度
        const scatterSpeed = s.spiritConf.behavior.wanderSpeed * (cfg.scatterSpeedMultiplier || 3.0);
        s.shakeVx += Math.cos(s.angle) * scatterSpeed * 0.5;
        s.shakeVy += Math.sin(s.angle) * scatterSpeed * 0.5;
      }

      // 所有非born墨灵惊恐
      s.startledTimer = cfg.startledDuration || 0.6;

      // 触发墨滴飞溅事件（PlayScene用ParticleBurst渲染）
      eventBus.emit(EVENTS.SPIRIT_BORN, {
        _shakeSplash: true,
        x: s.x,
        y: s.y,
        inkType: s.inkType,
        count: cfg.splashParticleCount || 4,
      });
    }
  }

  /**
   * 触发所有墨灵的"震散"效果（外部调用）
   * @param {number} intensity - 震散力度 0~1
   */
  triggerScatter(intensity) {
    for (const s of this._spirits) {
      if (s.phase === 'born') continue;

      const angle = Math.random() * Math.PI * 2;
      const speed = (s.spiritConf.behavior.wanderSpeed * 2 + 50) * intensity;
      s.shakeVx += Math.cos(angle) * speed;
      s.shakeVy += Math.sin(angle) * speed;
      s.startledTimer = config.deviceShake.startledDuration || 0.6;

      // 切换到wander
      if (s.phase === 'idle') {
        s.phase = 'wander';
        s.angle = angle;
        s.wanderTimer = 0;
        s.wanderTotal = randRange(0.5, 1.5);
      }
    }
  }

  // ──────────────────────────────────────────
  //  融合系统（晃动增强版）
  // ──────────────────────────────────────────

  /**
   * 融合检测——遍历所有墨灵对，距离过近时触发融合
   * 融合后产生更高稀有度的墨灵（★+★→★★, ★★+★★→★★★, ★★★+→★★★★）
   * 每帧最多触发一次融合，且需要2秒冷却时间
   * 紫墨回路产生的墨灵可以跨墨色融合
   * @param {number} shakeIntensity - 晃动强度 0~1（晃动时融合距离增大）
   */
  _checkFusion(shakeIntensity = 0) {
    const spirits = this._spirits;
    if (spirits.length < 2) return;

    // 冷却检查：距上次融合至少2秒
    const now = performance.now() / 1000;
    if (now - this._lastFusionTime < 2.0) return;

    const triggerDist = config.fusion ? config.fusion.triggerDist : 22;
    // 晃动时融合距离增大
    const shakeMultiplier = shakeIntensity > 0.3
      ? (config.deviceShake.fusionDistanceMultiplier || 1.5)
      : 1.0;
    const effectiveDist = triggerDist * shakeMultiplier;

    for (let i = 0; i < spirits.length; i++) {
      for (let j = i + 1; j < spirits.length; j++) {
        const a = spirits[i];
        const b = spirits[j];
        // born阶段不参与融合
        if (a.phase === 'born' || b.phase === 'born') continue;
        // ★★★★不参与融合（已是最顶级，任一方是★★★★都跳过）
        if (a.spiritConf.rarity >= 4 || b.spiritConf.rarity >= 4) continue;

        // 跨墨色融合检查：默认只允许同墨色融合，紫墨可跨墨色
        const canFusion = this._canFusion(a, b);
        if (!canFusion) continue;

        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist < effectiveDist) {
          this._performFusion(a, b);
          return; // 每帧最多一次融合
        }
      }
    }
  }

  /**
   * 判断两个墨灵是否可以融合
   * 同墨色可以融合；紫墨系的墨灵可以和任何墨色融合
   * @param {Spirit} a
   * @param {Spirit} b
   * @returns {boolean}
   */
  _canFusion(a, b) {
    // 同墨色：可以融合
    if (a.inkType === b.inkType) return true;
    // 紫墨系：可以跨墨色融合
    if (a.inkType === INK_TYPES.ZI || b.inkType === INK_TYPES.ZI) return true;
    return false;
  }

  /**
   * 执行融合——移除两个墨灵，在中间位置创建更高稀有度的新墨灵
   * 融合规则：max(稀有度A, 稀有度B) + 1，上限★★★★
   * @param {Spirit} a
   * @param {Spirit} b
   */
  _performFusion(a, b) {
    // 融合位置（两点中间）
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;

    // 新稀有度 = max(a,b) + 1，上限4
    const maxRarity = Math.max(a.spiritConf.rarity, b.spiritConf.rarity);
    const newRarity = Math.min(maxRarity + 1, 4);

    // 随机选取该稀有度的墨灵类型
    const newType = this._randomTypeByRarity(newRarity);
    const inkType = SPIRIT_CONFIG[newType].inkType;

    // 记录融合动画
    const now = performance.now() / 1000;
    this._fusionAnims.push({ x: mx, y: my, startTime: now, inkType });
    this._lastFusionTime = now;

    // 移除原始墨灵
    const idxA = this._spirits.indexOf(a);
    if (idxA >= 0) this._spirits.splice(idxA, 1);
    const idxB = this._spirits.indexOf(b);
    if (idxB >= 0) this._spirits.splice(idxB, 1);

    // 创建融合后的新墨灵（跳过born动画，直接idle）
    const fused = new Spirit(mx, my, newType, now, mx, my);
    fused.phase = 'idle';
    fused.age = this._cfg.bornDuration;
    this._spirits.push(fused);

    // 触发融合事件（PlayScene 监听用于加分+粒子特效）
    eventBus.emit(EVENTS.SPIRIT_FUSION, {
      x: mx, y: my,
      newType, newRarity, inkType,
    });

    // 融合可能触发解锁
    this._checkUnlocks();
  }

  /**
   * 根据稀有度随机选取一个墨灵类型
   * @param {number} rarity - 目标稀有度
   * @returns {string} SPIRIT_TYPES枚举值
   */
  _randomTypeByRarity(rarity) {
    const types = [];
    for (const [type, conf] of Object.entries(SPIRIT_CONFIG)) {
      if (conf.rarity === rarity) types.push(type);
    }
    return types.length > 0
      ? types[Math.floor(Math.random() * types.length)]
      : SPIRIT_TYPES.MOYU;
  }

  /**
   * 更新融合动画——移除过期的动画
   */
  _updateFusionAnims() {
    const now = performance.now() / 1000;
    const dur = config.fusion ? config.fusion.animDuration : 0.6;
    this._fusionAnims = this._fusionAnims.filter(f => (now - f.startTime) < dur + 0.5);
  }

  /**
   * 渲染融合动画——金色扩散光环 + 中心闪光
   * @param {CanvasRenderingContext2D} ctx
   */
  _renderFusionAnims(ctx) {
    if (this._fusionAnims.length === 0) return;

    const now = performance.now() / 1000;
    const dur = config.fusion ? config.fusion.animDuration : 0.6;

    for (const f of this._fusionAnims) {
      const elapsed = now - f.startTime;
      const progress = Math.min(elapsed / dur, 1);
      const inkConf = INK_CONFIG[f.inkType] || INK_CONFIG[INK_TYPES.XUAN];

      ctx.save();
      ctx.translate(f.x, f.y);

      // 第1层：扩散光环（金色圆环由小变大）
      const ringR = 35 * progress;
      const alpha = 1 - progress;
      ctx.globalAlpha = alpha * 0.6;
      ctx.strokeStyle = '#FFD700';
      ctx.lineWidth = Math.max(0.5, 2.5 * (1 - progress));
      ctx.shadowColor = '#FFD700';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(0, 0, ringR, 0, Math.PI * 2);
      ctx.stroke();

      // 第2层：延迟内环
      if (progress > 0.2) {
        const p2 = (progress - 0.2) / 0.8;
        ctx.globalAlpha = (1 - p2) * 0.4;
        ctx.lineWidth = Math.max(0.5, 1.5 * (1 - p2));
        ctx.beginPath();
        ctx.arc(0, 0, 22 * p2, 0, Math.PI * 2);
        ctx.stroke();
      }

      // 第3层：中心闪光（前30%时段亮起）
      if (progress < 0.3) {
        const flashAlpha = 1 - progress / 0.3;
        ctx.shadowBlur = 0;
        ctx.globalAlpha = flashAlpha * 0.5;
        ctx.fillStyle = '#FFD700';
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(1, 8 * (1 - progress)), 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  /**
   * 墨灵间排斥力——距离过近时互相推开
   * 简单的O(n²)成对检测，墨灵数量少时性能可接受
   */
  _updateRepulsion() {
    const spirits = this._spirits;
    const strength = this._cfg.repulsionStrength || 1.0;

    for (let i = 0; i < spirits.length; i++) {
      for (let j = i + 1; j < spirits.length; j++) {
        const a = spirits[i];
        const b = spirits[j];
        // born阶段不参与排斥
        if (a.phase === 'born' || b.phase === 'born') continue;

        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const minDist = a.radius + b.radius + 10; // 最小间距=两个半径+10px缓冲

        if (dist < minDist && dist > 0.01) {
          // 推开距离的一半
          const push = (minDist - dist) * 0.5 * strength;
          const nx = dx / dist;
          const ny = dy / dist;
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;
          // 同步更新锚点，避免被推开后又弹回
          a.homeX = a.x;
          a.homeY = a.y;
          b.homeX = b.x;
          b.homeY = b.y;
        }
      }
    }
  }

  /**
   * born阶段：诞生膨胀动画，1秒后转入idle
   * @param {Spirit} s
   * @param {number} dt
   */
  _updateBorn(s, dt) {
    const elapsed = s.age;
    if (elapsed >= this._cfg.bornDuration) {
      s.phase = 'idle';
    }
  }

  /**
   * idle阶段：原地浮动+呼吸，有概率进入wander
   * @param {Spirit} s
   * @param {number} dt
   */
  _updateIdle(s, dt) {
    const p = 1 - Math.pow(1 - this._cfg.idleToWanderChance, dt);
    if (Math.random() < p) {
      s.phase = 'wander';
      s.angle = Math.random() * Math.PI * 2;
      s.wanderTimer = 0;
      s.wanderTotal = randRange(this._cfg.wanderDuration[0], this._cfg.wanderDuration[1]);
    }
  }

  /**
   * wander阶段：从当前位置向外缓慢移动，超时或超距后更新锚点到新位置
   * 漫游结束后有概率继续探索（不回原点），墨灵逐步扩散到全图
   * @param {Spirit} s
   * @param {number} dt
   */
  _updateWander(s, dt) {
    s.wanderTimer += dt;

    // 使用墨灵类型的差异化漫游速度
    const beh = s.spiritConf.behavior;
    const dx = Math.cos(s.angle) * beh.wanderSpeed * dt;
    const dy = Math.sin(s.angle) * beh.wanderSpeed * dt;
    s.x += dx;
    s.y += dy;

    // 计算距离home的距离
    const distFromHome = Math.sqrt(
      (s.x - s.homeX) ** 2 + (s.y - s.homeY) ** 2
    );

    // 到达最大距离或超时 → 更新锚点到新位置（不回原点）
    if (distFromHome >= beh.wanderMaxDist || s.wanderTimer >= s.wanderTotal) {
      // 边界约束：不跑出画布可见区域
      const canvasW = config.canvas.designWidth;
      const canvasH = config.canvas.designHeight;
      const margin = s.radius * 2;
      s.x = Math.max(margin, Math.min(canvasW - margin, s.x));
      s.y = Math.max(margin, Math.min(canvasH - margin, s.y));

      // 更新锚点为新位置——墨灵不再回到原点
      s.homeX = s.x;
      s.homeY = s.y;

      // 20%概率随机改变方向继续漫游（"探索"行为）
      if (Math.random() < (this._cfg.exploreChance || 0.2)) {
        s.angle = Math.random() * Math.PI * 2;
        s.wanderTimer = 0;
        s.wanderTotal = randRange(
          this._cfg.wanderDuration[0] * 0.5,
          this._cfg.wanderDuration[1] * 0.8
        );
      } else {
        s.phase = 'idle';
      }
    }
  }

  // ──────────────────────────────────────────
  //  渲染系统
  // ──────────────────────────────────────────

  /**
   * 渲染所有墨灵
   * 优先使用预加载的PNG图片渲染，无图片时使用代码绘制的fallback形状
   * 每种墨灵有不同的浮动参数（floatAmp/floatFreq来自behavior配置）
   *
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} globalTime - 全局时间（秒），用于呼吸动画
   */
  render(ctx, globalTime) {
    if (this._spirits.length === 0) return;

    const cfg = this._cfg;

    for (const s of this._spirits) {
      const inkConf = INK_CONFIG[s.inkType] || INK_CONFIG[INK_TYPES.XUAN];
      const beh = s.spiritConf.behavior;
      ctx.save();

      // 计算墨灵渲染位置（使用墨灵类型的差异化浮动参数）
      let renderX = s.x;
      let renderY = s.y;

      // born阶段：前半段从回路边缘飞入中心，后半段膨胀
      if (s.phase === 'born') {
        const bornProgress = Math.min(s.age / cfg.bornDuration, 1);
        // 前半段(0~0.5)：飞入动画——从bornFrom位置到home位置
        if (bornProgress < 0.5) {
          const flyT = bornProgress / 0.5; // 0→1
          const easeT = flyT * flyT * (3 - 2 * flyT); // smoothstep缓入缓出
          renderX = s.bornFromX + (s.homeX - s.bornFromX) * easeT;
          renderY = s.bornFromY + (s.homeY - s.bornFromY) * easeT;
        }
        // 后半段保持中心位置
      }

      if (s.phase === 'idle' || s.phase === 'wander') {
        // 多层正弦浮动——叠加两个频率，产生更自然的飘动感
        const float1 = Math.sin(globalTime * beh.floatFreq + s.breathPhase) * beh.floatAmp;
        const float2 = Math.sin(globalTime * beh.floatFreq * 1.7 + s.breathPhase * 0.6) * beh.floatAmp * 0.3;
        renderY += float1 + float2;
        // 横向微漂——漫游方向垂直的正弦波，增加流动感
        if (s.phase === 'wander') {
          const waveAmp = cfg.wanderWaveAmp || 5;
          const waveFreq = cfg.wanderWaveFreq || 3.0;
          const perpAngle = s.angle + Math.PI / 2;
          const wave = Math.sin(globalTime * waveFreq + s.breathPhase * 1.3) * waveAmp;
          renderX += Math.cos(perpAngle) * wave;
          renderY += Math.sin(perpAngle) * wave;
        }
      }

      // 呼吸缩放（idle和wander时脉动）
      let scale = 1.0;
      if (s.phase === 'idle' || s.phase === 'wander') {
        // 晃动时呼吸频率加快（受惊效果）
        const effectiveBreathFreq = cfg.breathFreq * (s.breathSpeedBoost || 1.0);
        scale = 1.0 + Math.sin(globalTime * effectiveBreathFreq + s.breathPhase) * cfg.breathAmp;
      }

      // born阶段：从0膨胀到1
      if (s.phase === 'born') {
        const bornProgress = Math.min(s.age / cfg.bornDuration, 1);
        scale = bornProgress * (2 - bornProgress) * 1.05;
        scale = Math.min(scale, 1.1);
      }

      // 欢喜反应：叠加弹跳缩放
      // 稀有度差异化发光强度
      const rarityGlow = cfg.rarityGlow || { 1: 10, 2: 14, 3: 18, 4: 22 };
      let glowBlur = rarityGlow[s.spiritConf.rarity] || cfg.glowBlur;

      // ─── 惊恐状态：发光增强 + 微弱抖动 ───
      const shakeCfg = config.deviceShake;
      if (s.startledTimer > 0) {
        const startledProgress = s.startledTimer / (shakeCfg.startledDuration || 0.6);
        const glowMult = shakeCfg.startledGlowMultiplier || 2.0;
        glowBlur *= 1 + (glowMult - 1) * startledProgress;
        // 微弱位置抖动（增加"受惊"感）
        const jitterAmp = 2 * startledProgress;
        renderX += (Math.random() - 0.5) * jitterAmp;
        renderY += (Math.random() - 0.5) * jitterAmp;
      }

      const REACT_DURATION = 0.4;
      if (s.reacting) {
        const reactElapsed = globalTime - s.reactStart;
        if (reactElapsed >= REACT_DURATION) {
          s.reacting = false;
        } else {
          const progress = reactElapsed / REACT_DURATION;
          scale = this._reactScale(progress);
          glowBlur = this._reactGlow(progress, cfg.glowBlur);
        }
      }

      const renderRadius = Math.max(1, s.radius * scale);

      // 定位到墨灵中心
      ctx.translate(renderX, renderY);

      // born阶段透明度淡入
      if (s.phase === 'born') {
        const bornProgress = Math.min(s.age / cfg.bornDuration, 1);
        ctx.globalAlpha = bornProgress;
      } else {
        ctx.globalAlpha = 0.9;
      }

      // 尝试图片渲染，失败则使用fallback
      const img = this._images.get(s.spiritType);
      const isReady = img && (img.complete === undefined || (img.complete && img.naturalWidth > 0));
      if (isReady) {
        // 图片已加载 → 圆形裁剪后渲染
        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, renderRadius, 0, Math.PI * 2);
        ctx.clip();
        ctx.shadowColor = inkConf.glowColor;
        ctx.shadowBlur = glowBlur;
        ctx.drawImage(img, -renderRadius, -renderRadius, renderRadius * 2, renderRadius * 2);
        ctx.restore();
      } else {
        // 无图片 → fallback形状绘制
        this._drawFallback(ctx, renderRadius, s.spiritType, inkConf, glowBlur);
      }

      // ─── 稀有度视觉特效 ───
      if (s.phase !== 'born' || s.age > cfg.bornDuration * 0.5) {
        const rarity = s.spiritConf.rarity;

        // ★★+ 稍大发光光圈
        if (rarity >= 2) {
          ctx.save();
          ctx.globalAlpha = 0.15;
          ctx.strokeStyle = inkConf.glowColor;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(0, 0, renderRadius * 1.3, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // ★★★ 脉冲光环
        if (rarity >= 3) {
          ctx.save();
          const pulseScale = 1.4 + Math.sin(globalTime * 2.0 + s.breathPhase) * 0.15;
          ctx.globalAlpha = 0.25 + Math.sin(globalTime * 2.0 + s.breathPhase) * 0.1;
          ctx.strokeStyle = '#FFD700';
          ctx.lineWidth = 2;
          ctx.shadowColor = '#FFD700';
          ctx.shadowBlur = 8;
          ctx.beginPath();
          ctx.arc(0, 0, renderRadius * pulseScale, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // ★★★★ 金色粒子环绕（3个小光点绕圈）
        // 优化：shadowBlur/shadowColor/fillStyle 提到循环外，3次状态设置→1次
        if (rarity >= 4) {
          ctx.save();
          ctx.globalAlpha = 0.8;
          ctx.fillStyle = '#FFD700';
          ctx.shadowColor = '#FFD700';
          ctx.shadowBlur = 6;
          const orbitR = renderRadius * 1.6;
          const orbitCount = this._cfg.orbitParticleCount || 3;
          for (let p = 0; p < orbitCount; p++) {
            const angle = (globalTime * 1.5) + (Math.PI * 2 / orbitCount) * p;
            ctx.beginPath();
            ctx.arc(Math.cos(angle) * orbitR, Math.sin(angle) * orbitR, 2.5, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
      }

      ctx.restore();
    }

    // ─── 融合动画渲染 ───
    this._renderFusionAnims(ctx);
  }

  /**
   * 代码绘制fallback形状（无图片时使用）
   * 15种墨灵各有不同的形状特征（辨识度高，不能都是圆形）：
   * - 墨鱼：圆形（基础水滴形）
   * - 墨蛇：横向椭圆+小三角头（S形蜿蜒）
   * - 墨蝶：菱形（翅膀展开）
   * - 墨鹿：三角+细线腿（小鹿）
   * - 墨熊：圆胖体+小耳朵（胖熊）
   * - 墨雀：圆形+两侧小三角翅膀
   * - 墨狐：尖耳三角头（狐狸）
   * - 墨鹤：长椭圆+长线腿+长颈
   * - 墨蛙：扁椭圆+两圆眼
   * - 墨龟：八边形（龟壳）
   * - 墨鲸：大椭圆+尾鳍三角
   * - 墨蛛：圆形+8条放射线（多足）
   * - 墨蝠：圆形+展翼三角（蝙蝠）
   * - 墨凤：圆形+外环（凤冠光环）
   * - 墨龙：圆形+双环（龙威）
   *
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} r - 渲染半径
   * @param {string} spiritType - 墨灵类型
   * @param {Object} inkConf - 墨色视觉配置
   * @param {number} glowBlur - 发光模糊半径
   */
  _drawFallback(ctx, r, spiritType, inkConf, glowBlur) {
    // 外发光
    ctx.shadowColor = inkConf.glowColor;
    ctx.shadowBlur = glowBlur;
    ctx.fillStyle = inkConf.color;

    switch (spiritType) {
      case SPIRIT_TYPES.MOSHE:
        // 墨蛇：横向椭圆 + 小三角头
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 1.5, r * 0.7, 0, 0, Math.PI * 2);
        ctx.fill();
        // 小三角头
        ctx.beginPath();
        ctx.moveTo(r * 1.5, -r * 0.3);
        ctx.lineTo(r * 1.9, 0);
        ctx.lineTo(r * 1.5, r * 0.3);
        ctx.closePath();
        ctx.fill();
        break;

      case SPIRIT_TYPES.MODIE:
        // 墨蝶：菱形（翅膀展开）
        ctx.beginPath();
        ctx.moveTo(0, -r);
        ctx.lineTo(r, 0);
        ctx.lineTo(0, r);
        ctx.lineTo(-r, 0);
        ctx.closePath();
        ctx.fill();
        break;

      case SPIRIT_TYPES.MOLU:
        // 墨鹿：椭圆体 + 纤细腿线 + 小三角耳
        ctx.beginPath();
        ctx.ellipse(0, -r * 0.2, r * 0.7, r * 0.9, 0, 0, Math.PI * 2);
        ctx.fill();
        // 纤细腿线
        ctx.shadowBlur = 0;
        ctx.strokeStyle = inkConf.color;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-r * 0.3, r * 0.7); ctx.lineTo(-r * 0.5, r * 1.4);
        ctx.moveTo(r * 0.3, r * 0.7);  ctx.lineTo(r * 0.5, r * 1.4);
        ctx.stroke();
        // 小三角耳
        ctx.fillStyle = inkConf.color;
        ctx.beginPath();
        ctx.moveTo(-r * 0.3, -r * 0.9); ctx.lineTo(-r * 0.5, -r * 1.3); ctx.lineTo(-r * 0.1, -r * 1.0);
        ctx.closePath(); ctx.fill();
        ctx.beginPath();
        ctx.moveTo(r * 0.3, -r * 0.9); ctx.lineTo(r * 0.5, -r * 1.3); ctx.lineTo(r * 0.1, -r * 1.0);
        ctx.closePath(); ctx.fill();
        break;

      case SPIRIT_TYPES.MOXIONG:
        // 墨熊：圆胖体 + 圆耳 + 短腿
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        // 圆耳
        ctx.beginPath();
        ctx.arc(-r * 0.7, -r * 0.7, r * 0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(r * 0.7, -r * 0.7, r * 0.35, 0, Math.PI * 2);
        ctx.fill();
        // 短腿线
        ctx.shadowBlur = 0;
        ctx.strokeStyle = inkConf.color;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(-r * 0.4, r * 0.8); ctx.lineTo(-r * 0.4, r * 1.3);
        ctx.moveTo(r * 0.4, r * 0.8);  ctx.lineTo(r * 0.4, r * 1.3);
        ctx.stroke();
        break;

      case SPIRIT_TYPES.MOQUE:
        // 墨雀：圆形主体 + 两侧小三角翅膀
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.8, 0, Math.PI * 2);
        ctx.fill();
        // 左翅
        ctx.beginPath();
        ctx.moveTo(-r * 0.6, 0);
        ctx.lineTo(-r * 1.2, -r * 0.5);
        ctx.lineTo(-r * 1.2, r * 0.3);
        ctx.closePath();
        ctx.fill();
        // 右翅
        ctx.beginPath();
        ctx.moveTo(r * 0.6, 0);
        ctx.lineTo(r * 1.2, -r * 0.5);
        ctx.lineTo(r * 1.2, r * 0.3);
        ctx.closePath();
        ctx.fill();
        break;

      case SPIRIT_TYPES.MOHU:
        // 墨狐：尖耳三角头 + 椭圆身体
        ctx.beginPath();
        ctx.ellipse(0, r * 0.2, r * 0.7, r * 0.8, 0, 0, Math.PI * 2);
        ctx.fill();
        // 尖耳
        ctx.beginPath();
        ctx.moveTo(-r * 0.4, -r * 0.5); ctx.lineTo(-r * 0.7, -r * 1.3); ctx.lineTo(-r * 0.1, -r * 0.7);
        ctx.closePath(); ctx.fill();
        ctx.beginPath();
        ctx.moveTo(r * 0.4, -r * 0.5); ctx.lineTo(r * 0.7, -r * 1.3); ctx.lineTo(r * 0.1, -r * 0.7);
        ctx.closePath(); ctx.fill();
        // 大尾巴（右侧曲线三角）
        ctx.beginPath();
        ctx.moveTo(r * 0.5, r * 0.3);
        ctx.lineTo(r * 1.5, -r * 0.2);
        ctx.lineTo(r * 1.3, r * 0.8);
        ctx.closePath();
        ctx.fill();
        break;

      case SPIRIT_TYPES.MOHE:
        // 墨鹤：椭圆体 + 长颈线 + 长腿线 + 小头
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 0.6, r * 0.9, 0, 0, Math.PI * 2);
        ctx.fill();
        // 长颈线 + 小圆头
        ctx.shadowBlur = 0;
        ctx.strokeStyle = inkConf.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.8);
        ctx.lineTo(r * 0.3, -r * 1.5);
        ctx.stroke();
        ctx.fillStyle = inkConf.color;
        ctx.beginPath();
        ctx.arc(r * 0.3, -r * 1.5, r * 0.25, 0, Math.PI * 2);
        ctx.fill();
        // 长腿线
        ctx.strokeStyle = inkConf.color;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-r * 0.2, r * 0.8); ctx.lineTo(-r * 0.3, r * 1.6);
        ctx.moveTo(r * 0.2, r * 0.8);  ctx.lineTo(r * 0.3, r * 1.6);
        ctx.stroke();
        break;

      case SPIRIT_TYPES.MOWA:
        // 墨蛙：扁椭圆 + 两圆眼
        ctx.beginPath();
        ctx.ellipse(0, r * 0.1, r * 1.0, r * 0.7, 0, 0, Math.PI * 2);
        ctx.fill();
        // 两圆眼（白色高亮）
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#ffffff';
        ctx.globalAlpha *= 0.7;
        ctx.beginPath();
        ctx.arc(-r * 0.35, -r * 0.3, r * 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(r * 0.35, -r * 0.3, r * 0.2, 0, Math.PI * 2);
        ctx.fill();
        break;

      case SPIRIT_TYPES.MOGUI:
        // 墨龟：八边形（龟壳）
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const angle = (Math.PI * 2 / 8) * i - Math.PI / 8;
          const px = Math.cos(angle) * r;
          const py = Math.sin(angle) * r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        break;

      case SPIRIT_TYPES.MOJING:
        // 墨鲸：大椭圆体 + 尾鳍三角
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 1.3, r * 0.8, 0, 0, Math.PI * 2);
        ctx.fill();
        // 尾鳍
        ctx.beginPath();
        ctx.moveTo(-r * 1.3, 0);
        ctx.lineTo(-r * 1.8, -r * 0.5);
        ctx.lineTo(-r * 1.8, r * 0.5);
        ctx.closePath();
        ctx.fill();
        break;

      case SPIRIT_TYPES.MOZHU:
        // 墨蛛：圆形体 + 8条放射线（多足）
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.7, 0, Math.PI * 2);
        ctx.fill();
        // 8条腿线
        ctx.shadowBlur = 0;
        ctx.strokeStyle = inkConf.color;
        ctx.lineWidth = 1.5;
        for (let i = 0; i < 8; i++) {
          const angle = (Math.PI * 2 / 8) * i;
          ctx.beginPath();
          ctx.moveTo(Math.cos(angle) * r * 0.7, Math.sin(angle) * r * 0.7);
          ctx.lineTo(Math.cos(angle) * r * 1.4, Math.sin(angle) * r * 1.4);
          ctx.stroke();
        }
        break;

      case SPIRIT_TYPES.MOFU:
        // 墨蝠：圆形体 + 展翼三角（蝙蝠翅膀）
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.6, 0, Math.PI * 2);
        ctx.fill();
        // 左翼（锯齿三角）
        ctx.beginPath();
        ctx.moveTo(-r * 0.5, 0);
        ctx.lineTo(-r * 1.5, -r * 0.6);
        ctx.lineTo(-r * 1.0, -r * 0.1);
        ctx.lineTo(-r * 1.4, r * 0.4);
        ctx.lineTo(-r * 0.5, r * 0.3);
        ctx.closePath();
        ctx.fill();
        // 右翼
        ctx.beginPath();
        ctx.moveTo(r * 0.5, 0);
        ctx.lineTo(r * 1.5, -r * 0.6);
        ctx.lineTo(r * 1.0, -r * 0.1);
        ctx.lineTo(r * 1.4, r * 0.4);
        ctx.lineTo(r * 0.5, r * 0.3);
        ctx.closePath();
        ctx.fill();
        break;

      case SPIRIT_TYPES.MOFENG:
        // 墨凤：圆形 + 外环（凤冠光环）
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        // 外环
        ctx.shadowBlur = 0;
        ctx.strokeStyle = inkConf.glowColor;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.4, 0, Math.PI * 2);
        ctx.stroke();
        // 凤冠（上方三个小尖）
        ctx.fillStyle = inkConf.color;
        ctx.beginPath();
        ctx.moveTo(-r * 0.3, -r); ctx.lineTo(-r * 0.2, -r * 1.5); ctx.lineTo(-r * 0.05, -r);
        ctx.closePath(); ctx.fill();
        ctx.beginPath();
        ctx.moveTo(r * 0.0, -r); ctx.lineTo(r * 0.0, -r * 1.6); ctx.lineTo(r * 0.15, -r);
        ctx.closePath(); ctx.fill();
        ctx.beginPath();
        ctx.moveTo(r * 0.3, -r); ctx.lineTo(r * 0.2, -r * 1.5); ctx.lineTo(r * 0.05, -r);
        ctx.closePath(); ctx.fill();
        break;

      case SPIRIT_TYPES.MOLONG:
        // 墨龙：圆形 + 双环 + 龙角
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        // 内环
        ctx.shadowBlur = 0;
        ctx.strokeStyle = inkConf.glowColor;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.25, 0, Math.PI * 2);
        ctx.stroke();
        // 外环
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.55, 0, Math.PI * 2);
        ctx.stroke();
        // 龙角（两个V形角）
        ctx.fillStyle = inkConf.color;
        ctx.beginPath();
        ctx.moveTo(-r * 0.4, -r * 0.8); ctx.lineTo(-r * 0.6, -r * 1.5); ctx.lineTo(-r * 0.15, -r * 0.9);
        ctx.closePath(); ctx.fill();
        ctx.beginPath();
        ctx.moveTo(r * 0.4, -r * 0.8); ctx.lineTo(r * 0.6, -r * 1.5); ctx.lineTo(r * 0.15, -r * 0.9);
        ctx.closePath(); ctx.fill();
        break;

      default:
        // 墨鱼（默认）：圆形（水滴形，底部微尖）
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        // 水滴尾巴
        ctx.beginPath();
        ctx.moveTo(-r * 0.3, r * 0.8);
        ctx.lineTo(0, r * 1.4);
        ctx.lineTo(r * 0.3, r * 0.8);
        ctx.closePath();
        ctx.fill();
        break;
    }

    // 清除阴影，画中心高光
    ctx.shadowBlur = 0;
    ctx.shadowColor = 'transparent';

    ctx.globalAlpha *= 0.6;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(
      -r * 0.15,
      -r * 0.15,
      Math.max(1, r * 0.3),
      0,
      Math.PI * 2
    );
    ctx.fill();
  }

  // ──────────────────────────────────────────
  //  统计查询
  // ──────────────────────────────────────────

  /**
   * 获取所有墨灵的位置和速度（供物理碰撞系统使用）
   * 只返回非born阶段的墨灵
   * @returns {Array<{x:number, y:number, velX:number, velY:number, spiritType:string}>}
   */
  getPhysicalSpirits() {
    return this._spirits
      .filter(s => s.phase !== 'born')
      .map(s => ({
        x: s.x,
        y: s.y,
        velX: s.velX,
        velY: s.velY,
        spiritType: s.spiritType,
      }));
  }

  /**
   * 获取墨灵总数
   * @returns {number}
   */
  getSpiritCount() {
    return this._spirits.length;
  }

  /**
   * 获取各墨色的墨灵数量分布（7种墨色）
   * @returns {Object}
   */
  getInkDistribution() {
    const dist = {};
    for (const type of Object.values(INK_TYPES)) {
      dist[type] = 0;
    }
    for (const s of this._spirits) {
      if (dist[s.inkType] !== undefined) {
        dist[s.inkType]++;
      }
    }
    return dist;
  }

  /**
   * 获取各墨灵类型的数量分布（15种）
   * @returns {Object}
   */
  getSpiritTypeDistribution() {
    const dist = {};
    for (const type of Object.values(SPIRIT_TYPES)) {
      dist[type] = 0;
    }
    for (const s of this._spirits) {
      if (dist[s.spiritType] !== undefined) {
        dist[s.spiritType]++;
      }
    }
    return dist;
  }

  /**
   * 获取已发现的墨灵类型列表
   * @returns {string[]} 已发现的墨灵类型枚举值
   */
  getDiscoveredTypes() {
    return [...this._sessionDiscoveredTypes];
  }

  // ──────────────────────────────────────────
  //  多级解锁系统
  // ──────────────────────────────────────────

  /**
   * 检查所有解锁条件（替代旧的 _checkUnlockJin）
   * 遍历 config.unlocks 配置，累计墨灵数达到阈值时解锁对应墨色
   * 每种墨色只触发一次
   */
  _checkUnlocks() {
    const totalSpirits = store.getTotalSpiritCount();
    const unlocks = config.unlocks || [];

    for (const unlock of unlocks) {
      if (this._triggeredUnlocks.has(unlock.inkType)) continue;
      if (totalSpirits >= unlock.threshold) {
        this._triggeredUnlocks.add(unlock.inkType);
        // 持久化解锁状态
        store.unlockInk(unlock.inkType);
        // 通知外部（PlayScene/InkBar）
        if (this._onUnlock) {
          this._onUnlock({ inkType: unlock.inkType, narrativeKey: unlock.narrativeKey });
        }
        // 兼容旧的金墨解锁叙事
        if (unlock.inkType === 'jin') {
          store.markNarrativeDone('firstJinUnlockEver');
        }
      }
    }
  }

  // ──────────────────────────────────────────
  //  点击检测 + 欢喜反应
  // ──────────────────────────────────────────

  /**
   * 点击检测——判断坐标是否命中某个墨灵
   * 使用渲染位置（含浮动偏移）和放大碰撞半径
   *
   * @param {number} x - 点击坐标X（逻辑像素）
   * @param {number} y - 点击坐标Y（逻辑像素）
   * @param {number} globalTime - 全局时间（秒），用于计算浮动偏移
   * @returns {Spirit|null} 命中的墨灵，或null
   */
  hitTest(x, y, globalTime) {
    const cfg = this._cfg;
    for (let i = this._spirits.length - 1; i >= 0; i--) {
      const s = this._spirits[i];
      const beh = s.spiritConf.behavior;
      let renderX = s.x;
      let renderY = s.y;
      if (s.phase === 'idle' || s.phase === 'wander') {
        renderY += Math.sin(globalTime * beh.floatFreq + s.breathPhase) * beh.floatAmp;
      }
      const hitRadius = s.radius * 1.5;
      const dx = x - renderX;
      const dy = y - renderY;
      if (dx * dx + dy * dy <= hitRadius * hitRadius) {
        return s;
      }
    }
    return null;
  }

  /**
   * 触发墨灵的「欢喜」反应
   * 弹跳缩放（1.0→1.3→0.9→1.0）+ 亮度闪烁（glowBlur 10→20→10）
   * 连锁反应：附近的墨灵也会同步产生小幅反应，形成"涟漪"效果
   *
   * @param {Spirit} spirit - 目标墨灵
   * @param {number} globalTime - 全局时间（秒）
   */
  react(spirit, globalTime) {
    if (!spirit || spirit.reacting) return;
    spirit.reacting = true;
    spirit.reactStart = globalTime;

    // 连锁反应：附近墨灵同步产生欢喜反应（涟漪扩散感）
    const chainRadius = this._cfg.chainReactRadius || 80;
    for (const other of this._spirits) {
      if (other === spirit || other.reacting || other.phase === 'born') continue;
      const dx = other.x - spirit.x;
      const dy = other.y - spirit.y;
      if (dx * dx + dy * dy < chainRadius * chainRadius) {
        other.reacting = true;
        other.reactStart = globalTime;
      }
    }
  }

  /**
   * 计算欢喜反应的缩放系数（0.4秒完成）
   * 三段式弹跳：快速放大 → 回弹缩小 → 恢复
   * @param {number} progress - 0→1的进度
   * @returns {number} 缩放系数
   */
  _reactScale(progress) {
    if (progress < 0.25) {
      const t = progress / 0.25;
      return 1.0 + 0.3 * t;
    } else if (progress < 0.6) {
      const t = (progress - 0.25) / 0.35;
      return 1.3 - 0.4 * t;
    } else {
      const t = (progress - 0.6) / 0.4;
      return 0.9 + 0.1 * t;
    }
  }

  /**
   * 计算欢喜反应的发光强度（0.4秒完成）
   * @param {number} progress - 0→1的进度
   * @param {number} baseBlur - 基础发光半径
   * @returns {number} 发光半径
   */
  _reactGlow(progress, baseBlur) {
    const pulse = Math.sin(progress * Math.PI);
    return baseBlur + 10 * pulse;
  }

  /** 清空所有墨灵和反应状态 */
  clear() {
    this._spirits = [];
    this._fusionAnims = [];
    this._lastFusionTime = 0;
    // 注意：不清除 _triggeredUnlocks（解锁是永久的）
  }
}
