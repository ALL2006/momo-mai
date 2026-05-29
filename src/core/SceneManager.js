/**
 * @module SceneManager
 * @description 场景栈管理——change/push/pop，负责场景生命周期调用
 * @exports SceneManager
 * @dependencies Scene
 * @status partial
 */

export class SceneManager {
  /**
   * @param {import('./Game.js').Game} game
   */
  constructor(game) {
    this.game = game;
    /** @type {Scene[]} 场景栈 */
    this._stack = [];
  }

  /** 当前活跃场景 */
  get current() {
    return this._stack.length > 0 ? this._stack[this._stack.length - 1] : null;
  }

  /**
   * 替换当前场景（最常用）
   * @param {typeof import('./Scene.js').Scene} SceneClass
   * @param {*} [data] - 传递给enter的数据
   */
  change(SceneClass, data) {
    // 退出当前场景
    if (this.current) {
      this.current.exit();
    }
    this._stack.pop();

    // 创建并进入新场景
    const scene = new SceneClass(this.game);
    this._stack.push(scene);
    scene.enter(data);
  }

  /**
   * 压入新场景（暂停当前，比如弹窗/暂停界面）
   * @param {typeof import('./Scene.js').Scene} SceneClass
   * @param {*} [data]
   */
  push(SceneClass, data) {
    if (this.current) {
      this.current.pause();
    }
    const scene = new SceneClass(this.game);
    this._stack.push(scene);
    scene.enter(data);
  }

  /**
   * 弹出当前场景（恢复上一个）
   */
  pop() {
    if (this._stack.length <= 1) return;
    this.current.exit();
    this._stack.pop();
    if (this.current) {
      this.current.resume();
    }
  }

  /** 清空所有场景 */
  clear() {
    while (this._stack.length > 0) {
      this.current.exit();
      this._stack.pop();
    }
  }
}
