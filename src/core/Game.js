/**
 * @module Game
 * @description 游戏主循环 + 生命周期管理——requestAnimationFrame驱动60fps
 * @exports Game
 * @dependencies SceneManager, InputManager, config
 * @status complete
 */

import { config } from '../config.js';
import { SceneManager } from './SceneManager.js';
import { InputManager } from './InputManager.js';
import { BootScene } from '../scenes/BootScene.js';

export class Game {
  /**
   * @param {object} opts
   * @param {HTMLCanvasElement} opts.canvas
   * @param {CanvasRenderingContext2D} opts.ctx
   * @param {number} opts.width - 逻辑宽度
   * @param {number} opts.height - 逻辑高度
   */
  constructor({ canvas, ctx, width, height }) {
    this.canvas = canvas;
    this.ctx = ctx;
    this.width = width;
    this.height = height;

    /** @type {SceneManager} */
    this.sceneManager = new SceneManager(this);

    /** @type {InputManager} */
    this.input = new InputManager(canvas);

    // 循环状态
    this._running = false;
    this._lastTime = 0;
    this._rafId = null;

    // FPS统计（调试用）
    this._fps = 0;
    this._frameCount = 0;
    this._fpsTimer = 0;
  }

  /** 启动游戏 */
  start() {
    this._running = true;
    this._lastTime = performance.now();

    // 首个场景：加载屏
    this.sceneManager.change(BootScene);

    // 启动主循环
    this._loop = this._loop.bind(this);
    this._rafId = requestAnimationFrame(this._loop);
  }

  /** 主循环 */
  _loop(now) {
    if (!this._running) return;

    // 计算帧间隔（秒）
    const rawDt = (now - this._lastTime) / 1000;
    // 防止切后台回来dt过大（最大0.1秒），防止负值
    const dt = Math.max(0, Math.min(rawDt, 0.1));
    this._lastTime = now;

    // FPS统计
    this._frameCount++;
    this._fpsTimer += rawDt;
    if (this._fpsTimer >= 1.0) {
      this._fps = this._frameCount;
      this._frameCount = 0;
      this._fpsTimer = 0;
    }

    // 更新输入（传入dt用于速度计算）
    this.input.update(dt);

    // 更新当前场景（try-catch防止单场景崩溃影响循环）
    const currentScene = this.sceneManager.current;
    if (currentScene) {
      try {
        currentScene.update(dt, this.input);
      } catch (err) {
        console.error('[Game.update]', err);
      }
    }

    // 渲染
    this.ctx.clearRect(0, 0, this.width, this.height);
    if (currentScene) {
      try {
        currentScene.render(this.ctx);
      } catch (err) {
        console.error('[Game.render]', err);
      }
    }

    // 调试信息
    if (config.debug.showFPS) {
      this._drawFPS();
    }

    this._rafId = requestAnimationFrame(this._loop);
  }

  /** 绘制FPS（调试用） */
  _drawFPS() {
    this.ctx.save();
    this.ctx.fillStyle = '#00FF00';
    this.ctx.font = '14px monospace';
    this.ctx.fillText(`FPS: ${this._fps}`, 10, 20);
    this.ctx.restore();
  }

  /**
   * 窗口resize时调用——更新尺寸并通知当前场景
   * @param {CanvasRenderingContext2D} ctx - 新的上下文（DPR已重设）
   * @param {number} width - 新逻辑宽度
   * @param {number} height - 新逻辑高度
   */
  resize(ctx, width, height) {
    this.ctx = ctx;
    this.width = width;
    this.height = height;
    // 通知当前场景重建纹理等资源
    const currentScene = this.sceneManager.current;
    if (currentScene && typeof currentScene.onResize === 'function') {
      currentScene.onResize(width, height);
    }
  }

  /** 暂停 */
  pause() {
    this._running = false;
    if (this._rafId) cancelAnimationFrame(this._rafId);
  }

  /** 恢复 */
  resume() {
    if (this._running) return;
    this._running = true;
    this._lastTime = performance.now();
    this._rafId = requestAnimationFrame(this._loop);
  }

  /** 销毁 */
  destroy() {
    this.pause();
    this.input.destroy();
  }
}
