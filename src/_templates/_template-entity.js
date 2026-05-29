/**
 * @module {EntityName}
 * @description {游戏对象描述}
 * @exports {EntityName}
 * @dependencies EventBus
 * @status scaffold
 */

export class {EntityName} {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.alive = true;
  }

  update(dt) {
    // 运动逻辑
  }

  render(ctx) {
    // 绘制逻辑
  }

  destroy() {
    this.alive = false;
  }
}
