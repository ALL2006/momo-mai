/**
 * @module {SceneName}
 * @description {场景描述}
 * @exports {SceneName}
 * @dependencies Scene, EventBus
 * @status scaffold
 */

import { Scene } from '../core/Scene.js';

export class {SceneName} extends Scene {
  /** 进入场景 */
  enter() {
    // 初始化资源、绑定事件
  }

  /** 每帧更新
   * @param {number} dt - 距上一帧的秒数
   * @param {InputManager} input - 输入状态
   */
  update(dt, input) {
    // 游戏逻辑
  }

  /** 渲染
   * @param {CanvasRenderingContext2D} ctx
   */
  render(ctx) {
    // 绘制逻辑
  }

  /** 暂停 */
  pause() {}

  /** 恢复 */
  resume() {}

  /** 退出场景 */
  exit() {
    // 清理资源、解绑事件
  }
}
