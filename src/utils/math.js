/**
 * @module math
 * @description 数学工具函数——随机数、距离、角度、插值等
 * @exports rand, randInt, dist, lerp, clamp, degToRad, radToDeg
 * @dependencies 无
 * @status partial
 */

/** 返回 [min, max) 之间的随机浮点数 */
export function rand(min = 0, max = 1) {
  return min + Math.random() * (max - min);
}

/** 返回 [min, max] 之间的随机整数 */
export function randInt(min, max) {
  return Math.floor(min + Math.random() * (max - min + 1));
}

/** 两点间距离 */
export function dist(x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  return Math.sqrt(dx * dx + dy * dy);
}

/** 线性插值 */
export function lerp(a, b, t) {
  return a + (b - a) * t;
}

/** 限制在 [min, max] 范围内 */
export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

/** 角度转弧度 */
export function degToRad(deg) {
  return deg * Math.PI / 180;
}

/** 弧度转角度 */
export function radToDeg(rad) {
  return rad * 180 / Math.PI;
}

/** 判断点是否在矩形内 */
export function pointInRect(px, py, rx, ry, rw, rh) {
  return px >= rx && px <= rx + rw && py >= ry && py <= ry + rh;
}

/** 判断点是否在圆内 */
export function pointInCircle(px, py, cx, cy, r) {
  return dist(px, py, cx, cy) <= r;
}
