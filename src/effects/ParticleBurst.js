/**
 * @module ParticleBurst
 * @description 墨灵诞生时的粒子爆发效果——一次性生成8~12个发光粒子从中心向外散射
 *              粒子特性：移动+透明度衰减+半径缩小，0.5秒内完全消失
 *              纯Canvas 2D渲染，无第三方依赖
 * @exports ParticleBurst
 * @dependencies config
 * @status complete
 */

import { config } from '../config.js';

/**
 * 单个爆发粒子
 */
class Particle {
  /**
   * @param {number} x - 起始位置X
   * @param {number} y - 起始位置Y
   * @param {number} angle - 发射角度（弧度）
   * @param {number} speed - 初速度（px/s）
   * @param {string} color - 粒子颜色（CSS颜色值）
   * @param {number} life - 生命周期（秒）
   * @param {number} radius - 初始半径（px）
   */
  constructor(x, y, angle, speed, color, life, radius) {
    this.x = x;
    this.y = y;
    /** 速度分量 */
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.color = color;
    this.life = life;
    this.maxLife = life;
    this.radius = radius;
    this.maxRadius = radius;
    /** 是否存活 */
    this.alive = true;
  }
}

export class ParticleBurst {
  constructor() {
    /**
     * 所有活跃粒子列表
     * @type {Particle[]}
     */
    this._particles = [];

    /** 配置引用 */
    this._cfg = config.particle;
  }

  /**
   * 在指定位置触发粒子爆发
   * 一次性生成N个粒子，均匀随机角度向外散射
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
      // 均匀随机角度
      const angle = Math.random() * Math.PI * 2;
      // 随机初速度（范围[min, max]）
      const speed = cfg.speed[0] + Math.random() * (cfg.speed[1] - cfg.speed[0]);

      this._particles.push(new Particle(
        x, y,
        angle,
        speed,
        color,
        cfg.life,
        cfg.radius
      ));
    }
  }

  /**
   * 每帧更新所有粒子
   * 粒子移动 + 生命衰减 + 半径缩小
   *
   * @param {number} dt - 帧间隔（秒）
   */
  update(dt) {
    for (let i = this._particles.length - 1; i >= 0; i--) {
      const p = this._particles[i];
      p.life -= dt;

      if (p.life <= 0) {
        // 粒子死亡，从列表移除
        p.alive = false;
        this._particles.splice(i, 1);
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
   *
   * @param {CanvasRenderingContext2D} ctx
   */
  render(ctx) {
    if (this._particles.length === 0) return;

    const cfg = this._cfg;

    for (const p of this._particles) {
      if (!p.alive) continue;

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

  /** 清空所有粒子 */
  clear() {
    this._particles = [];
  }
}
