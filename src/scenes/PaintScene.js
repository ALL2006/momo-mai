/**
 * @module PaintScene
 * @description 水墨画生成器——程序化生成独特水墨山水画
 *              分层绘制：天空留白→远山→中景→近景→墨灵点缀→印章→题字
 *              支持三种风格：淡墨/浓墨/彩墨
 *              支持摇一摇/点击重新生成
 * @exports PaintScene
 * @dependencies Scene, store, config, constants
 * @status complete
 */

import { Scene } from '../core/Scene.js';
import { config } from '../config.js';
import { store } from '../store.js';
import { getSpiritImage } from '../utils/imageUtils.js';
import { DeviceShake } from '../systems/DeviceShake.js';

/** 题字模板列表 */
const TITLE_TEMPLATES = [
  '墨韵山居图',
  '灵山问道',
  '碧水墨韵',
  '墨脉修行图',
  '千灵万化图',
  '云山墨意',
  '幽谷听泉',
  '松风墨韵',
];

/** 风格定义：淡墨/浓墨/彩墨 */
const STYLES = [
  { id: 'light', name: '淡墨', alphaScale: 0.7, colorMode: 'mono' },
  { id: 'heavy', name: '浓墨', alphaScale: 1.3, colorMode: 'mono' },
  { id: 'color', name: '彩墨', alphaScale: 1.0, colorMode: 'color' },
];

/**
 * 简化版噪声函数（多正弦波叠加）
 * @param {number} x - 输入值
 * @param {number} seed - 随机种子
 * @returns {number} 噪声值 [-1, 1] 范围
 */
function simpleNoise(x, seed) {
  return Math.sin(x * 0.01 + seed) * 0.3
       + Math.sin(x * 0.03 + seed * 2.1) * 0.15
       + Math.sin(x * 0.07 + seed * 0.7) * 0.08
       + Math.sin(x * 0.15 + seed * 3.3) * 0.04;
}

/**
 * 生成山脊路径点
 * @param {number} width - 画布宽度
 * @param {number} baseY - 山脊基准Y坐标
 * @param {number} amplitude - 振幅
 * @param {number} seed - 随机种子
 * @returns {Array<{x:number, y:number}>}
 */
function generateMountainPath(width, baseY, amplitude, seed) {
  const points = [];
  for (let x = -10; x <= width + 10; x += 4) {
    const y = baseY - (simpleNoise(x, seed) + 1) * amplitude;
    points.push({ x, y });
  }
  return points;
}

export class PaintScene extends Scene {
  enter() {
    super.enter();

    /** 全局时间（秒） */
    this._time = 0;

    /** 当前风格索引 */
    this._styleIndex = 0;

    /** 随机种子 */
    this._seed = Math.random() * 10000;

    /** 选中的题字 */
    this._titleText = TITLE_TEMPLATES[Math.floor(Math.random() * TITLE_TEMPLATES.length)];

    /** 离屏画布（生成的画作） */
    this._paintCanvas = null;

    /** 宣纸纹理画布 */
    this._paperCanvas = null;

    /** 渲染揭示进度（0→1，模拟从上到下逐行渲染） */
    this._revealProgress = 1;

    /** 是否正在播放揭示动画 */
    this._revealing = false;

    /** 是否正在播放卷轴切换动画 */
    this._switchingAnim = false;
    /** 卷轴切换动画进度 */
    this._switchProgress = 0;

    /** 设备晃动检测 */
    this._deviceShake = new DeviceShake();
    this._deviceShake.requestPermission();

    /** 上次晃动触发时间（防抖） */
    this._lastShakeTime = 0;

    /** UI按钮区域缓存 */
    this._btnAreas = {
      back: null,
      regenerate: null,
      style: null,
    };

    /** 墨脉余额 */
    this._momaiBalance = store.getMomaiBalance ? store.getMomaiBalance() : 0;

    // 生成宣纸纹理
    this._generatePaperTexture();

    // 生成初始画作
    this._generatePainting();
  }

  /**
   * 生成宣纸纹理（离屏Canvas，复用MenuScene的方法）
   */
  _generatePaperTexture() {
    const w = Math.ceil(this.width);
    const h = Math.ceil(this.height);

    this._paperCanvas = document.createElement('canvas');
    this._paperCanvas.width = w;
    this._paperCanvas.height = h;

    const pctx = this._paperCanvas.getContext('2d');
    pctx.fillStyle = config.paper.baseColor;
    pctx.fillRect(0, 0, w, h);

    // 噪点
    const imageData = pctx.getImageData(0, 0, w, h);
    const data = imageData.data;
    const strength = config.paper.noiseStrength;
    for (let i = 0; i < data.length; i += 4) {
      const noise = (Math.random() - 0.5) * strength;
      data[i] = Math.min(255, Math.max(0, data[i] + noise));
      data[i + 1] = Math.min(255, Math.max(0, data[i + 1] + noise));
      data[i + 2] = Math.min(255, Math.max(0, data[i + 2] + noise));
    }
    pctx.putImageData(imageData, 0, 0);

    // 纤维线条
    pctx.globalAlpha = 0.025;
    pctx.strokeStyle = '#8B7355';
    for (let i = 0; i < config.paper.fiberCount; i++) {
      const x = Math.random() * w;
      const y = Math.random() * h;
      const len = 15 + Math.random() * 50;
      const angle = Math.random() * Math.PI;
      pctx.beginPath();
      pctx.moveTo(x, y);
      pctx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
      pctx.lineWidth = 0.3 + Math.random() * 0.8;
      pctx.stroke();
    }
    pctx.globalAlpha = 1;
  }

  /**
   * 生成完整的水墨山水画（离屏Canvas）
   */
  _generatePainting() {
    const w = Math.ceil(this.width);
    // 画作区域：顶部留出工具栏60px，底部留出提示40px
    const paintH = Math.ceil(this.height - 100);
    const style = STYLES[this._styleIndex];

    // 创建离屏画布
    this._paintCanvas = document.createElement('canvas');
    this._paintCanvas.width = w;
    this._paintCanvas.height = paintH;

    const ctx = this._paintCanvas.getContext('2d');
    const seed = this._seed;

    // ─── 层1：天空/留白底 ───
    this._drawSky(ctx, w, paintH);

    // ─── 层2：云纹（可选） ───
    this._drawClouds(ctx, w, paintH, seed);

    // ─── 层3：远山（2-3层） ───
    this._drawFarMountains(ctx, w, paintH, seed, style);

    // ─── 层4：中景山水 ───
    this._drawMidMountains(ctx, w, paintH, seed, style);

    // ─── 层5：近景 ───
    this._drawNearScene(ctx, w, paintH, seed, style);

    // ─── 层6：水面 ───
    this._drawWater(ctx, w, paintH, seed, style);

    // ─── 层7：墨灵点缀 ───
    this._drawSpirits(ctx, w, paintH);

    // ─── 层8：印章 ───
    this._drawSeal(ctx, w, paintH);

    // ─── 层9：题字 ───
    this._drawTitle(ctx, w, paintH);

    // ─── 叠加宣纸纹理 ───
    ctx.save();
    ctx.globalAlpha = 0.15;
    // 创建一个纹理副本并叠加
    const texCanvas = document.createElement('canvas');
    texCanvas.width = w;
    texCanvas.height = paintH;
    const tctx = texCanvas.getContext('2d');
    tctx.fillStyle = config.paper.baseColor;
    tctx.fillRect(0, 0, w, paintH);
    const imgData = tctx.getImageData(0, 0, w, paintH);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (Math.random() - 0.5) * 8;
      d[i] = Math.min(255, Math.max(0, d[i] + n));
      d[i + 1] = Math.min(255, Math.max(0, d[i + 1] + n));
      d[i + 2] = Math.min(255, Math.max(0, d[i + 2] + n));
    }
    tctx.putImageData(imgData, 0, 0);
    ctx.drawImage(texCanvas, 0, 0);
    ctx.restore();
  }

  /**
   * 层1：天空渐变底
   */
  _drawSky(ctx, w, h) {
    // 宣纸色底→上方略灰
    const gradient = ctx.createLinearGradient(0, 0, 0, h);
    gradient.addColorStop(0, '#ece6da');
    gradient.addColorStop(0.3, '#f0eae0');
    gradient.addColorStop(1, '#f5f0e8');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, h);
  }

  /**
   * 层2：淡淡云纹
   */
  _drawClouds(ctx, w, h, seed) {
    ctx.save();
    const cloudCount = 2 + Math.floor(seed % 3);
    for (let i = 0; i < cloudCount; i++) {
      const cx = (w * 0.2) + (seed * (i + 1) * 7.3) % (w * 0.6);
      const cy = h * 0.08 + (i * h * 0.06);
      const rx = 40 + (seed * (i + 1) * 3.7) % 60;
      const ry = 15 + (seed * (i + 1) * 2.1) % 15;

      ctx.globalAlpha = 0.04 + (i * 0.01);
      ctx.fillStyle = 'rgba(26,26,26,1)';
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();

      // 叠加更小的椭圆
      ctx.globalAlpha = 0.03;
      ctx.beginPath();
      ctx.ellipse(cx + rx * 0.3, cy + ry * 0.2, rx * 0.6, ry * 0.5, 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /**
   * 获取当前风格下的墨色
   * @param {number} baseAlpha - 基础透明度
   * @param {string} [layerType] - 'mountain'|'tree'|'water' 用于彩墨模式
   * @returns {string}
   */
  _getInkColor(baseAlpha, layerType = 'mountain') {
    const style = STYLES[this._styleIndex];
    let alpha = baseAlpha * style.alphaScale;
    alpha = Math.min(0.85, Math.max(0.03, alpha));

    if (style.colorMode === 'color') {
      // 彩墨模式：根据层次类型使用不同色调
      switch (layerType) {
        case 'mountain':
          return `rgba(42,110,110,${alpha})`; // 青墨
        case 'tree':
          return `rgba(46,139,87,${alpha})`; // 碧墨
        case 'water':
          return `rgba(42,110,110,${alpha * 0.6})`; // 青墨淡
        case 'near':
          return `rgba(26,26,26,${alpha})`; // 近景仍用墨色
        default:
          return `rgba(26,26,26,${alpha})`;
      }
    }
    return `rgba(26,26,26,${alpha})`;
  }

  /**
   * 层3：远山（2-3层，最淡）
   */
  _drawFarMountains(ctx, w, h, seed, style) {
    const layers = 2 + Math.floor(seed % 2); // 2-3层

    for (let i = 0; i < layers; i++) {
      const baseY = h * (0.28 + i * 0.08);
      const amplitude = 20 + i * 15 + (seed * (i + 1) * 1.3) % 20;
      const layerSeed = seed + i * 100;
      const points = generateMountainPath(w, baseY, amplitude, layerSeed);

      // 填充山体
      ctx.save();
      ctx.fillStyle = this._getInkColor(0.06 + i * 0.03, 'mountain');
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      for (let j = 1; j < points.length; j++) {
        // 使用二次贝塞尔曲线平滑
        const prev = points[j - 1];
        const curr = points[j];
        const cpx = (prev.x + curr.x) / 2;
        const cpy = (prev.y + curr.y) / 2;
        ctx.quadraticCurveTo(prev.x, prev.y, cpx, cpy);
      }
      // 闭合到画布底部
      ctx.lineTo(w + 10, h);
      ctx.lineTo(-10, h);
      ctx.closePath();
      ctx.fill();

      // 山脊线（更淡）
      ctx.strokeStyle = this._getInkColor(0.04 + i * 0.02, 'mountain');
      ctx.lineWidth = 0.5;
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      for (let j = 1; j < points.length; j++) {
        const prev = points[j - 1];
        const curr = points[j];
        const cpx = (prev.x + curr.x) / 2;
        const cpy = (prev.y + curr.y) / 2;
        ctx.quadraticCurveTo(prev.x, prev.y, cpx, cpy);
      }
      ctx.stroke();
      ctx.restore();
    }
  }

  /**
   * 层4：中景山水（更实，带墨点树）
   */
  _drawMidMountains(ctx, w, h, seed, style) {
    const baseY = h * 0.42;
    const amplitude = 35 + (seed * 1.7) % 30;
    const points = generateMountainPath(w, baseY, amplitude, seed + 500);

    // 填充山体
    ctx.save();
    ctx.fillStyle = this._getInkColor(0.15, 'mountain');
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let j = 1; j < points.length; j++) {
      const prev = points[j - 1];
      const curr = points[j];
      const cpx = (prev.x + curr.x) / 2;
      const cpy = (prev.y + curr.y) / 2;
      ctx.quadraticCurveTo(prev.x, prev.y, cpx, cpy);
    }
    ctx.lineTo(w + 10, h);
    ctx.lineTo(-10, h);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // 墨点树（山脊上的远树林）
    ctx.save();
    ctx.fillStyle = this._getInkColor(0.12, 'tree');
    for (let i = 0; i < points.length; i += 8 + Math.floor(seed % 5)) {
      const p = points[i];
      if (!p) continue;
      // 小圆点簇（3-7个随机偏移的圆）
      const count = 3 + Math.floor((seed * (i + 1) * 1.1) % 5);
      for (let c = 0; c < count; c++) {
        const ox = ((seed * (i + c + 1) * 3.7) % 12) - 6;
        const oy = ((seed * (i + c + 1) * 2.3) % 10) - 5;
        const r = 1.5 + (seed * (i + c + 1) * 1.9) % 3;
        ctx.beginPath();
        ctx.arc(p.x + ox, p.y + oy - 2, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  /**
   * 层5：近景（最实的山/石 + 松树/竹子）
   */
  _drawNearScene(ctx, w, h, seed, style) {
    // 近景山/石（左侧或右侧）
    const side = seed % 2 === 0 ? 'left' : 'right';
    const baseX = side === 'left' ? w * 0.05 : w * 0.75;
    const baseY = h * 0.72;

    ctx.save();

    // 画近景岩石
    ctx.fillStyle = this._getInkColor(0.35, 'near');
    ctx.beginPath();
    if (side === 'left') {
      ctx.moveTo(-10, h);
      ctx.lineTo(-10, baseY + 30);
      ctx.bezierCurveTo(w * 0.05, baseY, w * 0.12, baseY - 20, w * 0.18, baseY + 10);
      ctx.bezierCurveTo(w * 0.22, baseY + 40, w * 0.2, baseY + 60, w * 0.25, h);
    } else {
      ctx.moveTo(w + 10, h);
      ctx.lineTo(w + 10, baseY + 30);
      ctx.bezierCurveTo(w * 0.95, baseY, w * 0.88, baseY - 20, w * 0.82, baseY + 10);
      ctx.bezierCurveTo(w * 0.78, baseY + 40, w * 0.8, baseY + 60, w * 0.75, h);
    }
    ctx.closePath();
    ctx.fill();

    // 岩石纹理（几条斜线）
    ctx.strokeStyle = this._getInkColor(0.2, 'near');
    ctx.lineWidth = 0.8;
    const texCount = 3 + Math.floor(seed % 4);
    for (let i = 0; i < texCount; i++) {
      const tx = baseX + w * 0.05 + (seed * (i + 1) * 2.3) % (w * 0.08);
      const ty = baseY + 15 + i * 12;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(tx + 15 + (seed * (i + 1) * 1.7) % 15, ty + 8);
      ctx.stroke();
    }

    // 在近景岩石上画松树或竹子
    const treeType = seed % 3; // 0=松树, 1=竹子, 2=枯树
    const treeX = side === 'left' ? w * 0.1 + (seed % 20) : w * 0.88 - (seed % 20);
    const treeBaseY = baseY - 5;

    if (treeType === 0) {
      this._drawPineTree(ctx, treeX, treeBaseY, seed);
    } else if (treeType === 1) {
      this._drawBamboo(ctx, treeX, treeBaseY, seed);
    } else {
      this._drawDeadTree(ctx, treeX, treeBaseY, seed);
    }

    ctx.restore();
  }

  /**
   * 画松树
   */
  _drawPineTree(ctx, x, baseY, seed) {
    ctx.save();

    // 树干（粗线条，微弯曲）
    ctx.strokeStyle = this._getInkColor(0.45, 'near');
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, baseY);
    ctx.bezierCurveTo(
      x - 3, baseY - 30,
      x + 5, baseY - 60,
      x + 2, baseY - 90
    );
    ctx.stroke();

    // 分支
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(x, baseY - 40);
    ctx.lineTo(x - 20, baseY - 55);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + 1, baseY - 60);
    ctx.lineTo(x + 18, baseY - 72);
    ctx.stroke();

    // 松针（短斜线簇）
    ctx.strokeStyle = this._getInkColor(0.35, 'tree');
    ctx.lineWidth = 1;
    const needleClusters = [
      { cx: x - 20, cy: baseY - 55, r: 12 },
      { cx: x + 18, cy: baseY - 72, r: 10 },
      { cx: x + 2, cy: baseY - 90, r: 14 },
      { cx: x - 5, cy: baseY - 75, r: 10 },
    ];

    for (const cluster of needleClusters) {
      const count = 8 + Math.floor(seed % 6);
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 / count) * i + (seed * (i + 1) * 0.3) % 0.5;
        const len = 4 + (seed * (i + 1) * 1.1) % 5;
        const startR = cluster.r * 0.3 + (seed * (i + 1) * 0.7) % (cluster.r * 0.4);
        const sx = cluster.cx + Math.cos(angle) * startR;
        const sy = cluster.cy + Math.sin(angle) * startR;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + Math.cos(angle) * len, sy + Math.sin(angle) * len);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  /**
   * 画竹子
   */
  _drawBamboo(ctx, x, baseY, seed) {
    ctx.save();

    const bambooColor = this._getInkColor(0.4, 'tree');
    const leafColor = this._getInkColor(0.3, 'tree');

    // 画2-3根竹竿
    const count = 2 + Math.floor(seed % 2);
    for (let b = 0; b < count; b++) {
      const bx = x + b * 12 - 6;
      const bSeed = seed + b * 50;

      ctx.strokeStyle = bambooColor;
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';

      // 竹竿（直线+微弯）
      const topY = baseY - 100 - (bSeed % 30);
      ctx.beginPath();
      ctx.moveTo(bx, baseY);
      ctx.bezierCurveTo(bx + 2, baseY - 40, bx - 1, baseY - 70, bx + 1, topY);
      ctx.stroke();

      // 竹节标记
      const nodeCount = 4 + Math.floor(bSeed % 3);
      for (let n = 1; n <= nodeCount; n++) {
        const ny = baseY - (baseY - topY) * (n / (nodeCount + 1));
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(bx - 3, ny);
        ctx.lineTo(bx + 3, ny);
        ctx.stroke();
      }

      // 竹叶（短弧线，分布在节点处）
      ctx.strokeStyle = leafColor;
      ctx.lineWidth = 1.2;
      for (let n = 2; n <= nodeCount; n += 2) {
        const ny = baseY - (baseY - topY) * (n / (nodeCount + 1));
        // 每个节点画2-3片叶子
        const leafCount = 2 + Math.floor((bSeed * n) % 2);
        for (let l = 0; l < leafCount; l++) {
          const dir = l % 2 === 0 ? 1 : -1;
          const leafLen = 10 + (bSeed * (n + l) * 1.3) % 8;
          ctx.beginPath();
          ctx.moveTo(bx, ny);
          ctx.quadraticCurveTo(
            bx + dir * leafLen * 0.6, ny - 3,
            bx + dir * leafLen, ny + 2
          );
          ctx.stroke();
        }
      }
    }

    ctx.restore();
  }

  /**
   * 画枯树
   */
  _drawDeadTree(ctx, x, baseY, seed) {
    ctx.save();

    ctx.strokeStyle = this._getInkColor(0.4, 'near');
    ctx.lineCap = 'round';

    // 主干
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, baseY);
    ctx.bezierCurveTo(x - 2, baseY - 40, x + 3, baseY - 70, x + 1, baseY - 85);
    ctx.stroke();

    // 枯枝（无叶，几条弯曲的线）
    const branches = [
      { startY: -30, angle: -0.6, len: 25 },
      { startY: -50, angle: 0.5, len: 20 },
      { startY: -65, angle: -0.4, len: 18 },
      { startY: -80, angle: 0.7, len: 22 },
    ];

    ctx.lineWidth = 1.5;
    for (const b of branches) {
      const bx = x + 1;
      const by = baseY + b.startY;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      const endX = bx + Math.cos(b.angle) * b.len;
      const endY = by + Math.sin(b.angle) * b.len * 0.5 - 5;
      ctx.quadraticCurveTo(
        (bx + endX) / 2, by - 8,
        endX, endY
      );
      ctx.stroke();
    }

    ctx.restore();
  }

  /**
   * 层6：水面
   */
  _drawWater(ctx, w, h, seed, style) {
    // 水面区域在中景山脚下
    const waterY = h * 0.68;
    const waterH = h * 0.12;

    ctx.save();

    // 水面底色
    const gradient = ctx.createLinearGradient(0, waterY, 0, waterY + waterH);
    gradient.addColorStop(0, this._getInkColor(0.03, 'water'));
    gradient.addColorStop(0.5, this._getInkColor(0.05, 'water'));
    gradient.addColorStop(1, this._getInkColor(0.02, 'water'));
    ctx.fillStyle = gradient;
    ctx.fillRect(0, waterY, w, waterH);

    // 水波纹（几条水平淡线）
    ctx.strokeStyle = this._getInkColor(0.04, 'water');
    ctx.lineWidth = 0.5;
    for (let i = 0; i < 5; i++) {
      const wy = waterY + 5 + i * (waterH / 5);
      ctx.beginPath();
      ctx.moveTo(w * 0.1, wy);
      for (let x = w * 0.1; x <= w * 0.9; x += 10) {
        const offsetY = Math.sin(x * 0.05 + seed + i * 2) * 1.5;
        ctx.lineTo(x, wy + offsetY);
      }
      ctx.stroke();
    }

    ctx.restore();
  }

  /**
   * 层7：墨灵点缀
   */
  _drawSpirits(ctx, w, h) {
    // 获取用户拥有的墨灵数据
    const perSpiritCounts = store.getNarrative('perSpiritCounts') || {};
    const totalSpiritCount = store.getNarrative('totalSpiritCount') || 0;

    if (totalSpiritCount < 1) return; // 没有墨灵则跳过

    // 找到用户拥有最多的墨灵类型
    let topType = null;
    let topCount = 0;
    for (const [type, count] of Object.entries(perSpiritCounts)) {
      if (count > topCount) {
        topCount = count;
        topType = type;
      }
    }

    // 确定要显示的墨灵列表（最多3只）
    const spiritTypes = [];
    if (topType) spiritTypes.push(topType);

    // 补充其他拥有的墨灵
    for (const type of Object.keys(perSpiritCounts)) {
      if (type !== topType && spiritTypes.length < 3) {
        spiritTypes.push(type);
      }
    }

    if (spiritTypes.length === 0) return;

    ctx.save();

    // 在画面中散落墨灵
    for (let i = 0; i < spiritTypes.length; i++) {
      const type = spiritTypes[i];
      const img = getSpiritImage(type);

      // 随机位置（避开边缘和印章/题字区域）
      const sx = 30 + ((this._seed * (i + 1) * 7.3) % (w - 60));
      const sy = h * 0.35 + ((this._seed * (i + 1) * 3.1) % (h * 0.3));
      const size = 18 + Math.floor(this._seed * (i + 1) * 1.7) % 10; // 18-28px

      if (img && img.complete && img.naturalWidth) {
        ctx.globalAlpha = 0.35 + (i * 0.1); // 若隐若现
        ctx.drawImage(img, sx - size / 2, sy - size / 2, size, size);
      } else {
        // 没有图片时用墨点代替
        ctx.globalAlpha = 0.2;
        ctx.fillStyle = 'rgba(26,26,26,0.3)';
        ctx.beginPath();
        ctx.arc(sx, sy, size / 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  /**
   * 层8：印章（右下角红色方块+文字）
   */
  _drawSeal(ctx, w, h) {
    const sealSize = 28;
    const sealX = w - sealSize - 20;
    const sealY = h - sealSize - 25;

    ctx.save();

    // 红色方块
    ctx.fillStyle = 'rgba(194,58,43,0.7)';
    ctx.fillRect(sealX, sealY, sealSize, sealSize);

    // 方块边框
    ctx.strokeStyle = 'rgba(194,58,43,0.5)';
    ctx.lineWidth = 1;
    ctx.strokeRect(sealX + 2, sealY + 2, sealSize - 4, sealSize - 4);

    // 印章内文字"墨脉"（竖排两字）
    ctx.fillStyle = 'rgba(245,240,232,0.9)';
    ctx.font = `bold ${Math.floor(sealSize * 0.42)}px serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('墨', sealX + sealSize / 2, sealY + sealSize * 0.33);
    ctx.fillText('脉', sealX + sealSize / 2, sealY + sealSize * 0.7);

    ctx.restore();
  }

  /**
   * 层9：题字（左上方竖排）
   */
  _drawTitle(ctx, w, h) {
    const text = this._titleText;
    const chars = text.split('');

    // 竖排位置：从右到左排列在左上角
    const startX = 35;
    const startY = 25;
    const charGap = 22;

    ctx.save();
    ctx.fillStyle = 'rgba(26,26,26,0.55)';
    ctx.font = '16px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';

    for (let i = 0; i < chars.length; i++) {
      ctx.fillText(chars[i], startX, startY + i * charGap);
    }

    ctx.restore();
  }

  /**
   * 重新生成画作（用新种子）
   */
  _regenerate() {
    if (this._revealing) return;

    this._seed = Math.random() * 10000;
    this._titleText = TITLE_TEMPLATES[Math.floor(Math.random() * TITLE_TEMPLATES.length)];

    // 触发切换动画
    this._switchingAnim = true;
    this._switchProgress = 0;
  }

  /**
   * 切换风格
   */
  _cycleStyle() {
    this._styleIndex = (this._styleIndex + 1) % STYLES.length;
    this._regenerate();
  }

  update(dt, input) {
    this._time += dt;

    // ─── 揭示动画更新 ───
    if (this._revealing) {
      this._revealProgress += dt / 1.5; // 1.5秒完成
      if (this._revealProgress >= 1) {
        this._revealProgress = 1;
        this._revealing = false;
      }
    }

    // ─── 卷轴切换动画 ───
    if (this._switchingAnim) {
      this._switchProgress += dt * 3; // 约0.33秒
      if (this._switchProgress >= 1) {
        this._switchingAnim = false;
        this._switchProgress = 0;
        // 动画结束后重新生成
        this._generatePainting();
        this._revealing = true;
        this._revealProgress = 0;
      }
    }

    // ─── 设备晃动检测 ───
    this._deviceShake.update(dt);
    if (this._deviceShake._isShaking && !this._revealing && !this._switchingAnim) {
      const now = Date.now();
      if (now - this._lastShakeTime > 1500) {
        this._lastShakeTime = now;
        this._regenerate();
      }
    }

    // ─── 点击事件处理 ───
    if (input.justPressed && !this._revealing && !this._switchingAnim) {
      const { x, y } = input;

      // 返回按钮
      if (this._btnAreas.back && this._hitTest(x, y, this._btnAreas.back)) {
        import('./MenuScene.js').then(({ MenuScene }) => {
          this.game.sceneManager.change(MenuScene);
        });
        return;
      }

      // 重新生成按钮
      if (this._btnAreas.regenerate && this._hitTest(x, y, this._btnAreas.regenerate)) {
        this._regenerate();
        return;
      }

      // 风格切换按钮
      if (this._btnAreas.style && this._hitTest(x, y, this._btnAreas.style)) {
        this._cycleStyle();
        return;
      }
    }
  }

  render(ctx) {
    const { width, height } = this.game;

    // ─── 1. 宣纸色背景 ───
    if (this._paperCanvas) {
      ctx.drawImage(this._paperCanvas, 0, 0);
    } else {
      ctx.fillStyle = config.canvas.bgColor;
      ctx.fillRect(0, 0, width, height);
    }

    // ─── 2. 工具栏（顶部60px） ───
    this._renderToolbar(ctx, width);

    // ─── 3. 画作区域 ───
    const paintY = 60;
    const paintH = height - 100;

    if (this._switchingAnim) {
      // 卷轴切换动画：当前画作卷起
      this._renderSwitchAnim(ctx, width, paintY, paintH);
    } else if (this._paintCanvas) {
      if (this._revealing) {
        // 揭示动画：从上到下逐行显示
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, paintY, width, paintH * this._revealProgress);
        ctx.clip();
        ctx.drawImage(this._paintCanvas, 0, paintY);
        ctx.restore();

        // 揭示边缘墨晕效果
        if (this._revealProgress < 1) {
          const revealY = paintY + paintH * this._revealProgress;
          ctx.save();
          const grad = ctx.createLinearGradient(0, revealY - 15, 0, revealY + 5);
          grad.addColorStop(0, 'rgba(26,26,26,0)');
          grad.addColorStop(0.5, 'rgba(26,26,26,0.06)');
          grad.addColorStop(1, 'rgba(26,26,26,0)');
          ctx.fillStyle = grad;
          ctx.fillRect(0, revealY - 15, width, 20);
          ctx.restore();
        }
      } else {
        ctx.drawImage(this._paintCanvas, 0, paintY);
      }
    }

    // ─── 4. 底部提示 ───
    this._renderBottomHint(ctx, width, height);
  }

  /**
   * 渲染顶部工具栏
   */
  _renderToolbar(ctx, width) {
    const barH = 60;

    ctx.save();

    // 半透明背景
    ctx.fillStyle = 'rgba(245,240,232,0.7)';
    ctx.fillRect(0, 0, width, barH);

    // 底部分隔线
    ctx.strokeStyle = 'rgba(26,26,26,0.08)';
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(0, barH);
    ctx.lineTo(width, barH);
    ctx.stroke();

    // 返回按钮（左上角）
    const backX = 12;
    const backY = 18;
    const backW = 50;
    const backH = 28;
    this._btnAreas.back = { x: backX, y: backY, w: backW, h: backH };

    ctx.fillStyle = 'rgba(26,26,26,0.08)';
    this._fillRoundRect(ctx, backX, backY, backW, backH, 8);
    ctx.fillStyle = 'rgba(26,26,26,0.6)';
    ctx.font = '13px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('← 返回', backX + backW / 2, backY + backH / 2);

    // 重新生成按钮（中间）
    const regenW = 80;
    const regenH = 32;
    const regenX = (width - regenW) / 2;
    const regenY = 14;
    this._btnAreas.regenerate = { x: regenX, y: regenY, w: regenW, h: regenH };

    ctx.fillStyle = 'rgba(26,26,26,0.1)';
    this._fillRoundRect(ctx, regenX, regenY, regenW, regenH, 10);

    ctx.fillStyle = 'rgba(26,26,26,0.7)';
    ctx.font = '14px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('✦ 新画', regenX + regenW / 2, regenY + regenH / 2);

    // 风格切换按钮（右侧）
    const style = STYLES[this._styleIndex];
    const styleText = style.name;
    ctx.font = '13px serif';
    const styleW = Math.max(55, ctx.measureText(styleText).width + 24);
    const styleH = 28;
    const styleX = width - styleW - 12;
    const styleY = 18;
    this._btnAreas.style = { x: styleX, y: styleY, w: styleW, h: styleH };

    ctx.fillStyle = style.colorMode === 'color' ? 'rgba(42,110,110,0.12)' : 'rgba(26,26,26,0.1)';
    this._fillRoundRect(ctx, styleX, styleY, styleW, styleH, 8);

    ctx.fillStyle = style.colorMode === 'color' ? 'rgba(42,110,110,0.7)' : 'rgba(26,26,26,0.6)';
    ctx.font = '13px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(styleText, styleX + styleW / 2, styleY + styleH / 2);

    ctx.restore();
  }

  /**
   * 渲染底部提示
   */
  _renderBottomHint(ctx, width, height) {
    const hintY = height - 35;

    ctx.save();

    // 半透明背景
    ctx.fillStyle = 'rgba(245,240,232,0.6)';
    ctx.fillRect(0, height - 50, width, 50);

    // 提示文字（带呼吸效果）
    const blink = 0.4 + Math.sin(this._time * 2) * 0.15;
    ctx.globalAlpha = blink;
    ctx.fillStyle = 'rgba(26,26,26,0.5)';
    ctx.font = '12px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('摇一摇或点击✦新画，生成新的水墨画', width / 2, hintY);

    ctx.restore();
  }

  /**
   * 渲染卷轴切换动画
   */
  _renderSwitchAnim(ctx, width, paintY, paintH) {
    const p = this._switchProgress;

    if (this._paintCanvas) {
      ctx.save();
      // 旧画作逐渐向上卷起+透明度降低
      ctx.globalAlpha = 1 - p;
      const scrollOffset = p * paintH * 0.3;
      ctx.drawImage(this._paintCanvas, 0, paintY - scrollOffset);
      ctx.restore();
    }

    // 卷轴边缘效果（一条粗黑线从上往下扫）
    ctx.save();
    const lineY = paintY + paintH * p;
    ctx.strokeStyle = 'rgba(26,26,26,0.15)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, lineY);
    ctx.lineTo(width, lineY);
    ctx.stroke();

    // 晕开效果
    const grad = ctx.createLinearGradient(0, lineY - 20, 0, lineY + 10);
    grad.addColorStop(0, 'rgba(26,26,26,0)');
    grad.addColorStop(0.4, 'rgba(26,26,26,0.05)');
    grad.addColorStop(1, 'rgba(26,26,26,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, lineY - 20, width, 30);
    ctx.restore();
  }

  /**
   * 辅助：填充圆角矩形
   */
  _fillRoundRect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.arcTo(x + w, y, x + w, y + r, r);
    ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
    ctx.lineTo(x + r, y + h);
    ctx.arcTo(x, y + h, x, y + h - r, r);
    ctx.arcTo(x, y, x + r, y, r);
    ctx.closePath();
    ctx.fill();
  }

  /**
   * 点击检测
   */
  _hitTest(x, y, area) {
    return x >= area.x && x <= area.x + area.w &&
           y >= area.y && y <= area.y + area.h;
  }

  onResize(width, height) {
    this._generatePaperTexture();
    this._generatePainting();
  }

  exit() {
    super.exit();
    this._paintCanvas = null;
    this._paperCanvas = null;
    if (this._deviceShake) {
      this._deviceShake.dispose();
      this._deviceShake = null;
    }
  }
}
