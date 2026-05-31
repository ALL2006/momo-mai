/**
 * @module imageUtils
 * @description 图片处理工具函数——运行时将白色/浅色背景变透明
 *              用于墨灵图片（256×256 RGB PNG，无Alpha通道）
 *              处理后的图片会被缓存，避免重复处理
 * @exports getTransparentImage
 */

/** 缓存已处理的透明图片 Map<srcString, HTMLImageElement> */
const _cache = new Map();

/**
 * 将图片的白色/浅色背景变透明（运行时Canvas逐像素处理）
 * 返回的图片对象可能尚未加载完成，通过 Promise 版本 getTransparentImageAsync 获取确保加载的图片
 *
 * @param {HTMLImageElement} img - 原始图片（需已加载完成）
 * @param {number} [threshold=230] - 亮度阈值（0~255），高于此值的像素变透明
 * @returns {HTMLImageElement} 处理后的新 Image 对象（可能尚未加载完成）
 */
export function makeTransparent(img, threshold = 200) {
  // 防御：图片未加载完成则直接返回原图
  if (!img || !img.complete || !img.naturalWidth) return img;

  // 用原始src做缓存key
  const cacheKey = img.src + '_t' + threshold;
  if (_cache.has(cacheKey)) return _cache.get(cacheKey);

  const c = document.createElement('canvas');
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0);
  const imageData = ctx.getImageData(0, 0, c.width, c.height);
  const d = imageData.data;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2];
    // 亮度高于阈值的像素变透明（白色/浅色背景）
    if (r > threshold && g > threshold && b > threshold) {
      d[i + 3] = 0;
    }
    // 对接近阈值的像素做渐变过渡，避免硬边
    const avg = (r + g + b) / 3;
    if (avg > threshold - 30 && avg <= threshold) {
      const t = (avg - (threshold - 30)) / 30;
      d[i + 3] = Math.round(d[i + 3] * (1 - t * t));
    }
  }
  ctx.putImageData(imageData, 0, 0);

  const result = new Image();
  result.src = c.toDataURL('image/png');
  _cache.set(cacheKey, result);
  return result;
}

/**
 * 异步版本——等待透明化图片加载完成后返回
 * @param {HTMLImageElement} img - 原始图片（需已加载完成）
 * @param {number} [threshold=230] - 亮度阈值
 * @returns {Promise<HTMLImageElement>} 处理后且已加载完成的图片
 */
export function makeTransparentAsync(img, threshold = 230) {
  return new Promise((resolve) => {
    const result = makeTransparent(img, threshold);
    if (result === img) {
      // 原图未加载，直接返回
      resolve(img);
      return;
    }
    if (result.complete) {
      resolve(result);
      return;
    }
    result.onload = () => resolve(result);
    // 如果dataURL是同步的（通常都是），可能已经complete
    resolve(result);
  });
}

/**
 * 批量预加载并透明化墨灵图片
 * 返回 Map<spiritType, HTMLImageElement>（全部已加载）
 *
 * @param {Object} spiritConfig - SPIRIT_CONFIG 常量
 * @param {number} [threshold=230] - 亮度阈值
 * @returns {Promise<Map<string, HTMLImageElement>>}
 */
export async function preloadTransparentSpiritImages(spiritConfig, threshold = 200) {
  const map = new Map();
  const promises = [];

  for (const [type, conf] of Object.entries(spiritConfig)) {
    promises.push(new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const transparent = makeTransparent(img, threshold);
        if (transparent.complete) {
          map.set(type, transparent);
          resolve();
        } else {
          transparent.onload = () => {
            map.set(type, transparent);
            resolve();
          };
        }
      };
      img.onerror = () => resolve(); // 加载失败静默跳过
      img.src = conf.imagePath;
    }));
  }

  await Promise.all(promises);
  return map;
}

/**
 * 获取单个已缓存的透明图片（同步，需先通过 preloadTransparentSpiritImages 预加载）
 * @param {string} spiritType
 * @returns {HTMLImageElement|undefined}
 */
export function getCachedTransparentImage(spiritType) {
  // 遍历缓存寻找匹配的（因为缓存key是src+threshold）
  // 更好的方式是维护一个 type→img 的映射
  return _typeCache.get(spiritType);
}

/** type→透明图片 映射（由 preloadTransparentSpiritImages 填充） */
const _typeCache = new Map();

/**
 * 覆写版 preload——同时填充 _typeCache
 */
export async function preloadTransparentSpiritImagesWithCache(spiritConfig, threshold = 200) {
  const map = await preloadTransparentSpiritImages(spiritConfig, threshold);
  for (const [type, img] of map) {
    _typeCache.set(type, img);
  }
  return map;
}

/**
 * 同步获取已缓存的透明墨灵图片
 * @param {string} spiritType
 * @returns {HTMLImageElement|null}
 */
export function getSpiritImage(spiritType) {
  return _typeCache.get(spiritType) || null;
}
