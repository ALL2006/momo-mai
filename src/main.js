/**
 * @module main
 * @description 启动入口——初始化Canvas、创建Game实例、启动游戏循环
 * @exports 无（副作用模块）
 * @dependencies Game, canvas utils
 * @status scaffold
 */

import { Game } from './core/Game.js';
import { initCanvas } from './utils/canvas.js';
import './styles/main.css';

try {
  // 获取Canvas元素
  const canvasEl = document.getElementById('game-canvas');
  if (!canvasEl) throw new Error('找不到 #game-canvas 元素');

  // 初始化画布（适配DPR和移动端尺寸）
  const { canvas, ctx, width, height } = initCanvas(canvasEl);

  // 创建游戏实例并启动
  const game = new Game({ canvas, ctx, width, height });
  game.start();
} catch (err) {
  // 全局兜底——硬性约束：出错显示友好提示
  console.error('[启动失败]', err);
  document.body.innerHTML = '<div style="display:flex;align-items:center;justify-content:center;height:100vh;font-size:18px;color:#333;text-align:center;padding:20px;">哎呀，出错了，请重启试试吧~</div>';
}
