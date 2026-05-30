/**
 * @module BootScene
 * @description 加载屏——品牌展示"墨脉"，快速过渡到MenuScene
 * @exports BootScene
 * @dependencies Scene, MenuScene, config
 * @status complete
 */

import { Scene } from '../core/Scene.js';
import { config } from '../config.js';
import { loadBgImage, drawBgImage } from '../utils/bgImage.js';

export class BootScene extends Scene {
  enter() {
    super.enter();
    this._progress = 0;
    this._ready = false;
    this._elapsed = 0;
    /** 防止重复触发场景切换 */
    this._transitioning = false;

    // 无外部资源需要加载，300ms后标记就绪
    this._readyTimer = setTimeout(() => { this._ready = true; }, 300);

    // ─── 美化背景图片 ───
    this._bgBoot = loadBgImage('./assets/images/bg-boot.jpg');
  }

  update(dt) {
    this._elapsed += dt;
    this._progress = Math.min(this._elapsed / 0.5, 1);

    if (this._ready && this._progress >= 1 && !this._transitioning) {
      this._transitioning = true;
      import('./MenuScene.js').then(({ MenuScene }) => {
        this.game.sceneManager.change(MenuScene);
      });
    }
  }

  render(ctx) {
    const { width, height } = this.game;

    // 宣纸色背景
    ctx.fillStyle = config.canvas.bgColor;
    ctx.fillRect(0, 0, width, height);

    // 美化背景图
    drawBgImage(ctx, this._bgBoot, 0, 0, width, height, 0.7);

    // "墨脉" 标题
    ctx.fillStyle = 'rgba(26,26,26,0.7)';
    ctx.font = 'bold 28px serif';
    ctx.textAlign = 'center';
    ctx.fillText('墨脉', width / 2, height * 0.44);

    // 进度条
    const barW = width * 0.3;
    const barH = 2;
    const barX = (width - barW) / 2;
    const barY = height * 0.52;

    ctx.fillStyle = 'rgba(26,26,26,0.12)';
    ctx.fillRect(barX, barY, barW, barH);

    ctx.fillStyle = 'rgba(26,26,26,0.5)';
    ctx.fillRect(barX, barY, barW * this._progress, barH);

    // 提示
    ctx.font = '12px serif';
    ctx.fillStyle = 'rgba(26,26,26,0.35)';
    ctx.fillText('墨韵初开...', width / 2, barY + 24);

    ctx.textAlign = 'start';
  }

  exit() {
    super.exit();
    if (this._readyTimer) { clearTimeout(this._readyTimer); this._readyTimer = null; }
  }
}
