/**
 * @module {UIName}
 * @description {UI组件描述}
 * @exports {UIName}
 * @dependencies EventBus
 * @status scaffold
 */

export class {UIName} {
  constructor() {
    this.visible = false;
  }

  show() { this.visible = true; }
  hide() { this.visible = false; }

  update(dt) {}

  render(ctx) {
    if (!this.visible) return;
    // 绘制UI
  }
}
