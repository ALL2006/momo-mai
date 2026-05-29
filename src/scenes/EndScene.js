/**
 * @module EndScene
 * @description 结算场景——显示分数、最高分、重新开始按钮
 * @exports EndScene
 * @dependencies Scene, store, MenuScene, PlayScene
 * @status scaffold
 */

import { Scene } from '../core/Scene.js';
import { store } from '../store.js';

export class EndScene extends Scene {
  enter() {
    super.enter();
    this._score = store.get('score');
    this._best = store.get('bestScore');
    this._alpha = 0;
  }

  update(dt) {
    this._alpha = Math.min(this._alpha + dt * 3, 1);

    if (this.input.tapped) {
      // 点击返回菜单
      import('./MenuScene.js').then(({ MenuScene }) => {
        this.game.sceneManager.change(MenuScene);
      });
    }
  }

  render(ctx) {
    const { width, height } = this.game;

    // 背景
    ctx.fillStyle = '#1A1A2E';
    ctx.fillRect(0, 0, width, height);

    ctx.globalAlpha = this._alpha;

    // 游戏结束标题
    ctx.fillStyle = '#E94560';
    ctx.font = 'bold 28px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('游戏结束', width / 2, height * 0.3);

    // 分数
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '22px sans-serif';
    ctx.fillText(`得分: ${this._score}`, width / 2, height * 0.45);

    // 最高分
    ctx.fillStyle = '#FFD700';
    ctx.font = '18px sans-serif';
    ctx.fillText(`最高分: ${this._best}`, width / 2, height * 0.52);

    // 重新开始提示
    ctx.fillStyle = '#AAAACC';
    ctx.font = '14px sans-serif';
    ctx.fillText('点击返回菜单', width / 2, height * 0.7);

    ctx.textAlign = 'start';
    ctx.globalAlpha = 1;
  }

  exit() {
    super.exit();
  }
}
