/**
 * @module canvas
 * @description 画布适配工具——处理DPR（带上限）、移动端适配、逻辑坐标
 * @exports initCanvas
 * @dependencies config
 * @status complete
 */

import { config } from '../config.js';

/**
 * 初始化Canvas——适配设备像素比和屏幕尺寸
 * @param {HTMLCanvasElement} canvas
 * @returns {{ canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D, width: number, height: number }}
 */
export function initCanvas(canvas) {
  // DPR带上限，避免超高分屏占用过多内存和算力
  const rawDPR = window.devicePixelRatio || 1;
  const dpr = Math.min(rawDPR, config.canvas.maxDPR);

  // 获取CSS显示尺寸（全屏）
  const displayWidth = window.innerWidth;
  const displayHeight = window.innerHeight;

  // 设置Canvas实际像素尺寸（考虑DPR）
  canvas.width = displayWidth * dpr;
  canvas.height = displayHeight * dpr;

  // CSS显示尺寸
  canvas.style.width = displayWidth + 'px';
  canvas.style.height = displayHeight + 'px';
  canvas.style.display = 'block';

  // 获取上下文并缩放（用setTransform避免resize时叠加）
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // 返回逻辑尺寸（CSS像素，不含DPR缩放）
  return { canvas, ctx, width: displayWidth, height: displayHeight };
}
