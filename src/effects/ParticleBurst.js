/**
 * @module ParticleBurst
 * @description 墨灵诞生时的粒子爆发效果——一次性生成8~12个发光粒子从中心向外散射
 *              粒子特性：移动+透明度衰减+半径缩小，0.5秒内完全消失
 *              性能优化：预分配对象池（MAX_POOL_SIZE=60），死亡粒子标记inactive而非splice
 *              纯Canvas 2D渲染，无第三方依赖
 * @exports ParticleBurst
 * @dependencies config
 * @status complete
 */

import { config } from '../config.js';

/** 对象池最大容量（同时存在的粒子上限，约5次爆发） */
const MAX_POOL_SIZE = 60;

/**
 * 单个爆发粒子（对象池中的预分配对象）
 * 通过 active 标记生死，避免频繁创建/销毁产生GC压力
 */
class Particle {
  constructor() {
    /** 是否活跃（池中可用） */
    this.active = false;
    /** 位置 */
    this.x = 0;
    this.y = 0;
    /** 速度分量 */
    this.vx = 0;
    this.vy = 0;
    /** 颜色 */
    this.color = '';
    /** 剩余生命（秒） */
    this.life = 0;
    /** 最大生命（秒，用于计算衰减比例） */
    this.maxLife = 0;
    /** 当前半径（px，随生命衰减缩小） */
    this.radius = 0;
    /** 初始半径（px） */
    this.maxRadius = 0;
  }

  /**
   * 重置粒子状态（从池中取出时调用）
   * @param {number} x
   * @param {number} y
   * @param {number} angle
   * @param {number} speed
   * @param {string} color
   * @param {number} life
   * @param {number} radius
   */
  reset(x, y, angle, speed, color, life, radius) {
    this.active = true;
    this.x = x;
    this.y = y;
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.color = color;
    this.life = life;
    this.maxLife = life;
    this.radius = radius;
    this.maxRadius = radius;
  }
}

export class ParticleBurst {
  constructor() {
    /**
     * 预分配对象池——避免运行时频繁new/GC
     * @type {Particle[]}
     */
    this._pool = [];
    for (let i = 0; i < MAX_POOL_SIZE; i++) {
      this._pool.push(new Particle());
    }

    /** 配置引用 */
    this._cfg = config.particle;
  }

  /**
   * 从池中找一个不活跃的粒子，找不到返回null
   * @returns {Particle|null}
   */
  _findInactive() {
    for (let i = 0; i < this._pool.length; i++) {
      if (!this._pool[i].active) return this._pool[i];
    }
    return null;
  }

  /**
   * 在指定位置触发粒子爆发
   * 一次性生成N个粒子，均匀随机角度向外散射
   * 从对象池中复用已死亡的粒子
   *
   * @param {number} x - 爆发中心X（逻辑像素）
   * @param {number} y - 爆发中心Y（逻辑像素）
   * @param {string} color - 粒子颜色（跟随墨色）
   */
  trigger(x, y, color) {
    const cfg = this._cfg;
    // 随机粒子数量（范围[min, max]）
    const count = cfg.count[0] + Math.floor(Math.random() * (cfg.count[1] - cfg.count[0] + 1));

    for (let i = 0; i < count; i++) {
      // 从对象池取一个不活跃粒子
      const p = this._findInactive();
      if (!p) break; // 池耗尽，跳过（极少发生）

      // 均匀随机角度
      const angle = Math.random() * Math.PI * 2;
      // 随机初速度（范围[min, max]）
      const speed = cfg.speed[0] + Math.random() * (cfg.speed[1] - cfg.speed[0]);

      p.reset(x, y, angle, speed, color, cfg.life, cfg.radius);
    }
  }

  /**
   * 每帧更新所有活跃粒子
   * 粒子移动 + 生命衰减 + 半径缩小 + 死亡标记
   * 不使用 splice（避免数组抖动和GC压力）
   *
   * @param {number} dt - 帧间隔（秒）
   */
  update(dt) {
    for (let i = 0; i < this._pool.length; i++) {
      const p = this._pool[i];
      if (!p.active) continue;

      p.life -= dt;

      // 生命耗尽 → 标记死亡（留在池中等待复用）
      if (p.life <= 0) {
        p.active = false;
        continue;
      }

      // 移动
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      // 半径随生命衰减缩小
      const lifeRatio = p.life / p.maxLife;
      p.radius = p.maxRadius * lifeRatio;
    }
  }

  /**
   * 渲染所有活跃粒子
   * 每个粒子是一个发光圆点，透明度随生命衰减
   * shadowBlur 控制发光范围，只在粒子渲染时使用
   *
   * @param {CanvasRenderingContext2D} ctx
   */
  render(ctx) {
    const cfg = this._cfg;
    let hasActive = false;

    // 第一遍：检查是否有活跃粒子（避免无意义的save/restore）
    for (let i = 0; i < this._pool.length; i++) {
      if (this._pool[i].active) { hasActive = true; break; }
    }
    if (!hasActive) return;

    // 第二遍：渲染活跃粒子
    for (let i = 0; i < this._pool.length; i++) {
      const p = this._pool[i];
      if (!p.active) continue;

      const lifeRatio = p.life / p.maxLife;

      ctx.save();
      ctx.globalAlpha = lifeRatio;

      // 发光效果
      ctx.shadowColor = p.color;
      ctx.shadowBlur = cfg.glowBlur;

      // 粒子主体（发光圆点）
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(0.5, p.radius), 0, Math.PI * 2);
      ctx.fill();

      // 中心高亮（白色小点，增强发光感）
      ctx.shadowBlur = 0;
      ctx.globalAlpha = lifeRatio * 0.6;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(0.3, p.radius * 0.4), 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  /** 清空所有粒子（标记为不活跃） */
  clear() {
    for (let i = 0; i < this._pool.length; i++) {
      this._pool[i].active = false;
    }
  }
}
