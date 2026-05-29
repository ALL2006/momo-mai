/**
 * @module MenuScene
 * @description 开始菜单——标题、点击开始按钮
 * @exports MenuScene
 * @dependencies Scene, PlayScene, config
 * @status scaffold
 */

import { Scene } from '../core/Scene.js';
import { config } from '../config.js';

export class MenuScene extends Scene {
  enter() {
    super.enter();
    this._titleY = -50;
    this._titleTargetY = this.height * 0.3;
    this._alpha = 0;
  }

  update(dt) {
    // 标题滑入动画
    this._titleY += (this._titleTargetY - this._titleY) * 5 * dt;
    this._alpha = Math.min(this._alpha + dt * 2, 1);

    // 点击开始游戏
    if (this.input.tapped) {
      import('./PlayScene.js').then(({ PlayScene }) => {
        this.game.sceneManager.change(PlayScene);
      });
    }
  }

  render(ctx) {
    const { width, height } = this.game;

    // 背景
    ctx.fillStyle = config.canvas.bgColor;
    ctx.fillRect(0, 0, width, height);

    ctx.globalAlpha = this._alpha;

    // 标题
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 32px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('互动空间', width / 2, this._titleY);

    // 副标题
    ctx.font = '14px sans-serif';
    ctx.fillStyle = '#AAAACC';
    ctx.fillText('点击任意位置开始', width / 2, height * 0.55);

    ctx.textAlign = 'start';
    ctx.globalAlpha = 1;
  }

  exit() {
    super.exit();
  }
}
