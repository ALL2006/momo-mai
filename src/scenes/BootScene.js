/**
 * @module BootScene
 * @description 加载屏——初始化资源、显示进度条，完成后跳转MenuScene
 * @exports BootScene
 * @dependencies Scene, SceneManager, AssetLoader, MenuScene
 * @status scaffold
 */

import { Scene } from '../core/Scene.js';

export class BootScene extends Scene {
  enter() {
    super.enter();
    this._progress = 0;
    this._ready = false;

    // TODO: 在这里添加资源加载
    // const loader = new AssetLoader();
    // loader.addManifest({...});
    // await loader.waitAll();

    // 暂时直接跳转（有资源时改为加载完成后跳转）
    setTimeout(() => {
      this._ready = true;
    }, 500);
  }

  update(dt) {
    this._progress = Math.min(this._progress + dt * 2, 1);
    if (this._ready && this._progress >= 1) {
      // 动态导入避免循环依赖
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

    // 进度条背景
    const barW = width * 0.6;
    const barH = 6;
    const barX = (width - barW) / 2;
    const barY = height / 2;

    ctx.fillStyle = '#333355';
    ctx.fillRect(barX, barY, barW, barH);

    // 进度条前景
    ctx.fillStyle = '#E94560';
    ctx.fillRect(barX, barY, barW * this._progress, barH);

    // 提示文字
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('加载中...', width / 2, barY - 20);
    ctx.textAlign = 'start';
  }

  exit() {
    super.exit();
  }
}
