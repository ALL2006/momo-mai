/**
 * @module {EffectName}
 * @description {特效描述}
 * @exports {EffectName}
 * @dependencies
 * @status scaffold
 */

export class {EffectName} {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.alive = true;
    this.elapsed = 0;
    this.duration = 1.0; // 秒
  }

  update(dt) {
    this.elapsed += dt;
    if (this.elapsed >= this.duration) {
      this.alive = false;
    }
  }

  render(ctx) {
    const progress = this.elapsed / this.duration;
    // 绘制特效（progress 0→1）
  }
}
