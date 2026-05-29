/**
 * @module MenuScene
 * @description 开始菜单——"墨脉"毛笔字标题 + "点此落笔"提示，宣纸风格
 * @exports MenuScene
 * @dependencies Scene, PlayScene, config
 * @status complete
 */

import { Scene } from '../core/Scene.js';
import { config } from '../config.js';

export class MenuScene extends Scene {
  enter() {
    super.enter();
    /** 标题Y坐标（动画用，从屏幕上方滑入） */
    this._titleY = -50;
    /** 标题目标Y坐标 */
    this._titleTargetY = this.height * 0.35;
    /** 整体透明度（淡入） */
    this._alpha = 0;
    /** 动画时间 */
    this._time = 0;
    /** 防止重复触发场景切换 */
    this._transitioning = false;
  }

  update(dt) {
    this._time += dt;

    // 标题滑入动画（弹性缓动）
    this._titleY += (this._titleTargetY - this._titleY) * 4 * dt;
    this._alpha = Math.min(this._alpha + dt * 2, 1);

    // 点击开始游戏
    if (this.input.justPressed && !this._transitioning) {
      this._transitioning = true;
      import('./PlayScene.js').then(({ PlayScene }) => {
        this.game.sceneManager.change(PlayScene);
      });
    }
  }

  render(ctx) {
    const { width, height } = this.game;

    // 宣纸色背景
    ctx.fillStyle = config.canvas.bgColor;
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.globalAlpha = this._alpha;

    // "墨脉" 标题
    ctx.fillStyle = 'rgba(26,26,26,0.85)';
    ctx.font = 'bold 36px serif';
    ctx.textAlign = 'center';
    ctx.fillText('墨脉', width / 2, this._titleY);

    // 副标题
    ctx.font = '13px serif';
    ctx.fillStyle = 'rgba(26,26,26,0.45)';
    ctx.fillText('在宣纸上画经脉，让墨活过来', width / 2, this._titleY + 36);

    // "点此落笔" 提示（带呼吸闪烁）
    const blink = 0.4 + Math.sin(this._time * 2.5) * 0.2;
    ctx.globalAlpha = this._alpha * blink;
    ctx.font = '16px serif';
    ctx.fillStyle = 'rgba(26,26,26,0.6)';
    ctx.fillText('点此落笔', width / 2, height * 0.6);

    ctx.restore();
  }

  exit() {
    super.exit();
  }
}
