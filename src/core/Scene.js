/**
 * @module Scene
 * @description 场景基类——所有场景（Boot/Menu/Play/End）继承此类
 * @exports Scene
 * @dependencies 无
 * @status partial
 */

export class Scene {
  /**
   * @param {import('./Game.js').Game} game - 游戏实例引用
   */
  constructor(game) {
    /** @type {import('./Game.js').Game} */
    this.game = game;
    /** 场景是否活跃 */
    this.active = false;
  }

  /** 便捷访问器：画布上下文 */
  get ctx() { return this.game.ctx; }
  /** 便捷访问器：画布逻辑宽度 */
  get width() { return this.game.width; }
  /** 便捷访问器：画布逻辑高度 */
  get height() { return this.game.height; }
  /** 便捷访问器：输入管理器 */
  get input() { return this.game.input; }

  /** 进入场景——子类重写 */
  enter() {
    this.active = true;
  }

  /**
   * 每帧更新——子类重写
   * @param {number} dt - 距上一帧的秒数
   * @param {import('./InputManager.js').InputManager} input - 输入状态
   */
  update(dt, input) {}

  /**
   * 渲染——子类重写
   * @param {CanvasRenderingContext2D} ctx
   */
  render(ctx) {}

  /** 暂停（切后台时调用） */
  pause() {
    this.active = false;
  }

  /** 恢复 */
  resume() {
    this.active = true;
  }

  /** 退出场景——子类重写，必须清理资源和解绑事件 */
  exit() {
    this.active = false;
  }
}
