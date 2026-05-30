/**
 * @module bgImage
 * @description 背景图片加载工具——统一加载和绘制美化背景图
 * @exports loadBgImage, drawBgImage
 * @dependencies 无
 * @status complete
 */

/**
 * 加载背景图片（静默失败，不阻塞渲染）
 * @param {string} src - 图片路径（相对路径）
 * @returns {HTMLImageElement|null} 加载成功返回img元素，否则null
 */
export function loadBgImage(src) {
  const img = new Image();
  img.onload = () => { img._loaded = true; };
  img.onerror = () => { console.warn(`[bgImage] 加载失败: ${src}`); };
  img.src = src;
  return img;
}

/**
 * 批量加载背景图片
 * @param {Object<string, string>} map - { name: src } 映射
 * @returns {Object<string, HTMLImageElement>}
 */
export function loadBgImages(map) {
  const result = {};
  for (const [name, src] of Object.entries(map)) {
    result[name] = loadBgImage(src);
  }
  return result;
}

/**
 * 绘制背景图片（自动拉伸到目标区域，仅在图片加载完成后绘制）
 * @param {CanvasRenderingContext2D} ctx
 * @param {HTMLImageElement} img
 * @param {number} x
 * @param {number} y
 * @param {number} w
 * @param {number} h
 * @param {number} [alpha=1] - 透明度
 * @returns {boolean} 是否成功绘制
 */
export function drawBgImage(ctx, img, x, y, w, h, alpha = 1) {
  if (!img || !img._loaded || !img.complete) return false;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.drawImage(img, x, y, w, h);
  ctx.restore();
  return true;
}
