/**
 * @module SpiritManager
 * @description 墨灵管理器——回路闭合时诞生墨灵，墨灵有自主行为（呼吸+漫游）
 *              墨灵是游戏最核心的交互对象：每个回路诞生一只墨灵
 *              行为状态机：born(1s膨胀) → idle(原地浮动+呼吸) → wander(向外漫游) → idle
 *              点击墨灵触发「欢喜」反应：弹跳缩放 + 亮度闪烁
 *              墨灵总数>=3时解锁金墨
 * @exports SpiritManager
 * @dependencies config, constants, eventBus
 * @status complete
 */

import { config } from '../config.js';
import { INK_TYPES, INK_CONFIG, EVENTS } from '../constants.js';
import { eventBus } from '../eventBus.js';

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
   * @param {string} inkType - 墨色类型（INK_TYPES枚举）
   * @param {number} now - 诞生时刻（全局时间秒）
   */
  constructor(x, y, inkType, now) {
    /** 中心位置（诞生点=回路中心） */
    this.x = x;
    this.y = y;
    /** 诞生点（漫游的锚点） */
    this.homeX = x;
    this.homeY = y;
    /** 碰撞/渲染半径 */
    this.radius = config.spirit.radius;
    /** 墨色类型 */
    this.inkType = inkType;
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
    /** 是否正在播放欢喜反应动画 */
    this.reacting = false;
    /** 欢喜反应开始时刻（全局时间秒） */
    this.reactStart = 0;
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
     * 外部回调：金墨解锁时调用
     * 由 PlayScene 注入，指向 InkBar.unlockJin()
     * @type {Function|null}
     */
    this._onUnlockJin = null;

    /** 是否已触发金墨解锁（只触发一次） */
    this._jinUnlocked = false;
  }

  /**
   * 设置金墨解锁回调
   * @param {Function} fn - 调用时解锁金墨（InkBar.unlockJin）
   */
  setUnlockJinCallback(fn) {
    this._onUnlockJin = fn;
  }

  /**
   * 在回路中心诞生一只墨灵
   * 由 PlayScene 在 LOOP_DETECTED 事件中调用
   *
   * @param {{loop:{nodes:Array<{x:number,y:number}>}, nodes:Array}} data - 回路检测事件数据
   * @param {string} inkType - 当前使用的墨色类型
   */
  spawnSpirit(data, inkType) {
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

    const now = performance.now() / 1000;
    const spirit = new Spirit(cx, cy, inkType, now);
    this._spirits.push(spirit);

    // 触发墨灵诞生事件
    eventBus.emit(EVENTS.SPIRIT_BORN, {
      spirit,
      x: cx,
      y: cy,
      inkType,
      index: this._spirits.length,
    });

    // 检查是否解锁金墨
    this._checkUnlockJin();
  }

  /**
   * 每帧更新所有墨灵的行为状态机
   * @param {number} dt - 帧间隔（秒）
   * @param {Map<string, {x:number, y:number}>} nodePositions - 节点坐标映射（未来扩展用）
   */
  update(dt, nodePositions) {
    for (const s of this._spirits) {
      s.age += dt;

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
    // born阶段位置不变，膨胀效果在render中通过scale实现
  }

  /**
   * idle阶段：原地浮动+呼吸，有概率进入wander
   * @param {Spirit} s
   * @param {number} dt
   */
  _updateIdle(s, dt) {
    // idle→wander 概率转换（每秒5%概率，按帧率换算）
    // P(本帧转换) = 1 - (1 - chancePerSec)^dt
    const p = 1 - Math.pow(1 - this._cfg.idleToWanderChance, dt);
    if (Math.random() < p) {
      // 进入漫游
      s.phase = 'wander';
      s.angle = Math.random() * Math.PI * 2;
      s.wanderTimer = 0;
      s.wanderTotal = randRange(this._cfg.wanderDuration[0], this._cfg.wanderDuration[1]);
    }
  }

  /**
   * wander阶段：从home向外缓慢移动，超时或超距后回到idle
   * @param {Spirit} s
   * @param {number} dt
   */
  _updateWander(s, dt) {
    s.wanderTimer += dt;

    // 向漫游方向移动
    const dx = Math.cos(s.angle) * this._cfg.wanderSpeed * dt;
    const dy = Math.sin(s.angle) * this._cfg.wanderSpeed * dt;
    s.x += dx;
    s.y += dy;

    // 计算距离home的距离
    const distFromHome = Math.sqrt(
      (s.x - s.homeX) ** 2 + (s.y - s.homeY) ** 2
    );

    // 到达最大距离或超时 → 回到idle
    if (distFromHome >= this._cfg.wanderMaxDist || s.wanderTimer >= s.wanderTotal) {
      s.phase = 'idle';
      // 回到home位置（瞬移，后续可加过渡动画）
      s.x = s.homeX;
      s.y = s.homeY;
    }
  }

  /**
   * 渲染所有墨灵
   * 渲染顺序：先born动画的（底层），再idle/wander的
   * 欢喜反应：弹跳缩放 + 发光闪烁
   *
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} globalTime - 全局时间（秒），用于呼吸动画
   */
  render(ctx, globalTime) {
    if (this._spirits.length === 0) return;

    const cfg = this._cfg;

    for (const s of this._spirits) {
      const inkConf = INK_CONFIG[s.inkType] || INK_CONFIG[INK_TYPES.XUAN];
      ctx.save();

      // 计算墨灵渲染位置（加上idle浮动偏移）
      let renderX = s.x;
      let renderY = s.y;

      // idle和wander时都有微浮动
      if (s.phase === 'idle' || s.phase === 'wander') {
        renderY += Math.sin(globalTime * cfg.floatFreq + s.breathPhase) * cfg.floatAmp;
      }

      // 呼吸缩放（idle和wander时脉动）
      let scale = 1.0;
      if (s.phase === 'idle' || s.phase === 'wander') {
        scale = 1.0 + Math.sin(globalTime * cfg.breathFreq + s.breathPhase) * cfg.breathAmp;
      }

      // born阶段：从0膨胀到1
      if (s.phase === 'born') {
        const bornProgress = Math.min(s.age / cfg.bornDuration, 1);
        // 缓出曲线（easeOutBack效果，轻微过冲）
        scale = bornProgress * (2 - bornProgress) * 1.05;
        scale = Math.min(scale, 1.1); // 过冲上限
      }

      // 欢喜反应：叠加弹跳缩放
      let glowBlur = cfg.glowBlur;
      const REACT_DURATION = 0.4;
      if (s.reacting) {
        const reactElapsed = globalTime - s.reactStart;
        if (reactElapsed >= REACT_DURATION) {
          // 反应结束，恢复
          s.reacting = false;
        } else {
          const progress = reactElapsed / REACT_DURATION;
          // 弹跳缩放覆盖基础scale
          scale = this._reactScale(progress);
          // 发光闪烁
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

      // ① 外发光（欢喜反应时增强）
      ctx.shadowColor = inkConf.glowColor;
      ctx.shadowBlur = glowBlur;

      // ② 主体圆形（墨色）
      ctx.fillStyle = inkConf.color;
      ctx.beginPath();
      ctx.arc(0, 0, renderRadius, 0, Math.PI * 2);
      ctx.fill();

      // ③ 清除阴影，画中心高光
      ctx.shadowBlur = 0;
      ctx.shadowColor = 'transparent';

      ctx.globalAlpha = (s.phase === 'born')
        ? Math.min(s.age / cfg.bornDuration, 1) * 0.6
        : 0.6;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(
        -renderRadius * 0.15,
        -renderRadius * 0.15,
        Math.max(1, renderRadius * 0.3),
        0,
        Math.PI * 2
      );
      ctx.fill();

      ctx.restore();
    }
  }

  /**
   * 获取墨灵总数
   * @returns {number}
   */
  getSpiritCount() {
    return this._spirits.length;
  }

  /**
   * 获取各墨色的墨灵数量分布
   * 用于图鉴面板展示（GuideScene 读取）
   * @returns {{xuan:number, zhu:number, qing:number, jin:number}}
   */
  getInkDistribution() {
    const dist = { xuan: 0, zhu: 0, qing: 0, jin: 0 };
    for (const s of this._spirits) {
      if (dist[s.inkType] !== undefined) {
        dist[s.inkType]++;
      }
    }
    return dist;
  }

  /**
   * 检查是否应该解锁金墨
   * 墨灵总数>=unlockJinCount时触发（只触发一次）
   */
  _checkUnlockJin() {
    if (this._jinUnlocked) return;
    if (this._spirits.length >= this._cfg.unlockJinCount) {
      this._jinUnlocked = true;
      if (this._onUnlockJin) {
        this._onUnlockJin();
      }
    }
  }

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
    // 从后往前检测（后渲染的在视觉上层，优先命中）
    for (let i = this._spirits.length - 1; i >= 0; i--) {
      const s = this._spirits[i];
      // 计算渲染位置（与render方法一致）
      let renderX = s.x;
      let renderY = s.y;
      if (s.phase === 'idle' || s.phase === 'wander') {
        renderY += Math.sin(globalTime * cfg.floatFreq + s.breathPhase) * cfg.floatAmp;
      }
      // 碰撞半径放大1.5倍，让点击更容易命中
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
   *
   * @param {Spirit} spirit - 目标墨灵
   * @param {number} globalTime - 全局时间（秒）
   */
  react(spirit, globalTime) {
    if (!spirit || spirit.reacting) return;
    spirit.reacting = true;
    spirit.reactStart = globalTime;
  }

  /**
   * 计算欢喜反应的缩放系数（0.4秒完成）
   * 三段式弹跳：快速放大 → 回弹缩小 → 恢复
   * @param {number} progress - 0→1的进度
   * @returns {number} 缩放系数
   */
  _reactScale(progress) {
    if (progress < 0.25) {
      // 0→0.25：1.0→1.3（快速放大）
      const t = progress / 0.25;
      return 1.0 + 0.3 * t;
    } else if (progress < 0.6) {
      // 0.25→0.6：1.3→0.9（回弹缩小）
      const t = (progress - 0.25) / 0.35;
      return 1.3 - 0.4 * t;
    } else {
      // 0.6→1.0：0.9→1.0（恢复）
      const t = (progress - 0.6) / 0.4;
      return 0.9 + 0.1 * t;
    }
  }

  /**
   * 计算欢喜反应的发光强度（0.4秒完成）
   * glowBlur从10→20→10
   * @param {number} progress - 0→1的进度
   * @param {number} baseBlur - 基础发光半径
   * @returns {number} 发光半径
   */
  _reactGlow(progress, baseBlur) {
    // 正弦脉冲：中间最亮
    const pulse = Math.sin(progress * Math.PI);
    return baseBlur + 10 * pulse;
  }

  /** 清空所有墨灵和反应状态 */
  clear() {
    this._spirits = [];
    this._jinUnlocked = false;
  }
}
