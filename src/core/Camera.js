/**
 * @module Camera
 * @description 画布摄像机——管理平移和缩放变换
 *              世界坐标系：墨迹和墨灵的真实坐标
 *              屏幕坐标系：Canvas渲染的像素坐标
 *              camera通过offset和scale将世界坐标映射到屏幕坐标
 *              宣纸背景层不受camera影响（固定满屏）
 *              UI层（墨色栏/按钮/图鉴）不受camera影响
 * @exports Camera
 * @dependencies config
 * @status complete
 */

import { config } from '../config.js';

export class Camera {
  constructor() {
    /** 配置引用 */
    this._cfg = config.camera;

    /** 世界坐标偏移（画布平移量） */
    this.offsetX = 0;
    this.offsetY = 0;

    /** 缩放比例（当前值，会平滑过渡到目标值） */
    this.scale = 1.0;

    /** 缩放目标值（pinch手势直接设置，lerp平滑过渡） */
    this._targetScale = 1.0;

    /** 平滑系数（0~1，越小越平滑） */
    this._smoothFactor = this._cfg ? this._cfg.smoothFactor : 0.15;
  }

  /**
   * 屏幕坐标 → 世界坐标
   * @param {number} sx - 屏幕X
   * @param {number} sy - 屏幕Y
   * @returns {{x: number, y: number}} 世界坐标
   */
  screenToWorld(sx, sy) {
    return {
      x: (sx - this.offsetX) / this.scale,
      y: (sy - this.offsetY) / this.scale,
    };
  }

  /**
   * 世界坐标 → 屏幕坐标
   * @param {number} wx - 世界X
   * @param {number} wy - 世界Y
   * @returns {{x: number, y: number}} 屏幕坐标
   */
  worldToScreen(wx, wy) {
    return {
      x: wx * this.scale + this.offsetX,
      y: wy * this.scale + this.offsetY,
    };
  }

  /**
   * 平移画布
   * @param {number} dx - 水平偏移（屏幕像素）
   * @param {number} dy - 垂直偏移（屏幕像素）
   */
  pan(dx, dy) {
    this.offsetX += dx;
    this.offsetY += dy;
  }

  /**
   * 缩放画布（以指定屏幕坐标为中心）
   * @param {number} delta - 缩放增量（正=放大，负=缩小）
   * @param {number} cx - 缩放中心X（屏幕坐标）
   * @param {number} cy - 缩放中心Y（屏幕坐标）
   */
  zoom(delta, cx, cy) {
    const oldScale = this._targetScale;
    const zoomFactor = 1 + delta * 0.005; // 每单位增量缩放0.5%
    this._targetScale *= zoomFactor;

    // 限制缩放范围
    this._targetScale = Math.max(
      this._cfg ? this._cfg.minScale : 0.4,
      Math.min(this._cfg ? this._cfg.maxScale : 2.0, this._targetScale)
    );

    // 以(cx,cy)为中心缩放：保持cx,cy对应的世界坐标不变
    const scaleChange = this._targetScale / oldScale;
    this.offsetX = cx - (cx - this.offsetX) * scaleChange;
    this.offsetY = cy - (cy - this.offsetY) * scaleChange;
  }

  /**
   * 每帧更新——平滑过渡缩放
   * @param {number} dt - 帧间隔（秒）
   */
  update(dt) {
    // lerp平滑过渡
    const t = Math.min(1, this._smoothFactor * 60 * dt); // 帧率无关平滑
    this.scale += (this._targetScale - this.scale) * t;
  }

  /**
   * 重置到初始状态
   */
  reset() {
    this.offsetX = 0;
    this.offsetY = 0;
    this.scale = 1.0;
    this._targetScale = 1.0;
  }
}
