/**
 * @module PlayScene
 * @description 主玩法场景——核心游戏逻辑在这里
 * @exports PlayScene
 * @dependencies Scene, EventBus, store, EndScene
 * @status scaffold
 */

import { Scene } from '../core/Scene.js';
import { store } from '../store.js';
import { config } from '../config.js';

export class PlayScene extends Scene {
  enter() {
    super.enter();
    // 重置当前局分数
    store.resetRun();
    this._gameTime = 0;
    // TODO: 初始化游戏实体
  }

  update(dt) {
    this._gameTime += dt;
    // TODO: 核心游戏逻辑

    // 临时：点击5秒后结束游戏
    if (this._gameTime > 5 && this.input.tapped) {
      store.addScore(Math.floor(this._gameTime * 10));
      import('./EndScene.js').then(({ EndScene }) => {
        this.game.sceneManager.change(EndScene);
      });
    }
  }

  render(ctx) {
    const { width, height } = this.game;

    // 背景
    ctx.fillStyle = '#0F3460';
    ctx.fillRect(0, 0, width, height);

    // TODO: 绘制游戏内容

    // 临时：显示时间
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`游戏时间: ${this._gameTime.toFixed(1)}s`, width / 2, height * 0.5);
    ctx.font = '14px sans-serif';
    ctx.fillStyle = '#AAAACC';
    ctx.fillText('5秒后点击可结束', width / 2, height * 0.57);
    ctx.textAlign = 'start';
  }

  pause() {
    super.pause();
  }

  resume() {
    super.resume();
  }

  exit() {
    super.exit();
    // TODO: 清理游戏实体、解绑事件
  }
}
