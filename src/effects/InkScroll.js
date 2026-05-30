/**
 * @module InkScroll
 * @description 墨脉长卷渲染系统——将每局操作可视化为一幅从右向左展开的画卷
 *              每次回路闭合/融合/解锁在长卷上留下独特标记
 *              支持：单局长卷渲染（EndScene）+ 跨局拼接长卷（MenuScene/存档详情）
 *              标记类型：墨点(回路) → 短线 → 墨灵标记(圆点) → 融合标记(大点) → 纹章(稀有)
 * @exports InkScroll
 * @dependencies INK_CONFIG, INK_TYPES
 * @status complete
 */

import { INK_CONFIG, INK_TYPES } from '../constants.js';

/** 长卷渲染参数 */
const SCROLL_CONFIG = {
  /** 长卷高度（px） */
  height: 40,
  /** 每个标记之间的最小间距（px） */
  segmentSpacing: 16,
  /** 墨点基础半径（回路闭合标记） */
  dotRadius: 3,
  /** 墨灵标记半径 */
  spiritMarkRadius: 5,
  /** 融合标记半径 */
  fusionMarkRadius: 7,
  /** 稀有纹章半径 */
  rareMarkRadius: 6,
  /** 长卷背景色（深色宣纸） */
  bgColor: 'rgba(30,28,25,0.6)',
  /** 长卷边框色 */
  borderColor: 'rgba(196,149,58,0.2)',
  /** 长卷背景噪点强度 */
  noiseStrength: 4,
  /** 展开动画速度（像素/秒） */
  revealSpeed: 120,
};

/**
 * 根据段落数据获取对应的颜色
 */
function getSegmentColor(segment) {
  const inkType = segment.inkType || INK_TYPES.XUAN;
  const conf = INK_CONFIG[inkType];
  return conf ? conf.color : 'rgba(26,26,26,0.85)';
}

/**
 * 根据段落数据获取发光颜色
 */
function getSegmentGlowColor(segment) {
  const inkType = segment.inkType || INK_TYPES.XUAN;
  const conf = INK_CONFIG[inkType];
  return conf ? conf.glowColor : 'rgba(26,26,26,0.3)';
}

export class InkScroll {
  constructor() {
    /** 段落数据 */
    this._segments = [];
    /** 长卷总宽度（像素） */
    this._totalWidth = 0;
    /** 展开动画进度（像素，从右侧展开） */
    this._revealX = 0;
    /** 是否正在播放展开动画 */
    this._animating = false;
    /** 评级（影响长卷装饰华丽程度） */
    this._rating = 'D';
    /** 离屏宣纸纹理 */
    this._paperCanvas = null;
  }

  /**
   * 设置长卷数据并准备渲染
   * @param {array} segments - 段落数组
   * @param {string} rating - 评级 S/A/B/C/D
   */
  setData(segments, rating = 'D') {
    this._segments = segments || [];
    this._rating = rating;
    this._totalWidth = Math.max(
      this._segments.length * SCROLL_CONFIG.segmentSpacing + 20,
      60
    );
    this._revealX = 0;
    this._animating = true;
  }

  /**
   * 设置跨局长卷数据（拼接多局）
   * @param {array} totalSegments - 跨局段落数组
   * @param {string} rating
   */
  setTotalData(totalSegments, rating = 'D') {
    // 将所有局的段落拼接
    const allSegments = [];
    if (totalSegments) {
      for (const game of totalSegments) {
        if (game.segments) {
          allSegments.push(...game.segments);
        }
      }
    }
    this.setData(allSegments, rating);
  }

  /**
   * 开始展开动画
   */
  startReveal() {
    this._revealX = 0;
    this._animating = true;
  }

  /**
   * 每帧更新
   * @param {number} dt
   */
  update(dt) {
    if (this._animating) {
      this._revealX += SCROLL_CONFIG.revealSpeed * dt;
      if (this._revealX >= this._totalWidth) {
        this._revealX = this._totalWidth;
        this._animating = false;
      }
    }
  }

  /**
   * 渲染长卷（在指定区域内）
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} x - 左上角X
   * @param {number} y - 左上角Y
   * @param {number} maxWidth - 最大可用宽度
   * @param {number} [alpha=1] - 整体透明度
   */
  render(ctx, x, y, maxWidth, alpha = 1) {
    if (this._segments.length === 0) return;

    const h = SCROLL_CONFIG.height;
    const scrollW = Math.min(this._totalWidth, maxWidth);
    const scale = scrollW / this._totalWidth;

    ctx.save();
    ctx.globalAlpha = alpha;

    // 背景圆角矩形
    this._renderScrollBg(ctx, x, y, scrollW, h);

    // 裁剪区域（展开动画用）
    ctx.save();
    const revealW = this._revealX * scale;
    ctx.beginPath();
    ctx.rect(x, y, revealW, h);
    ctx.clip();

    // 渲染每个标记
    const startX = x + 10;
    for (let i = 0; i < this._segments.length; i++) {
      const seg = this._segments[i];
      const segX = startX + i * SCROLL_CONFIG.segmentSpacing * scale;
      const segY = y + h / 2;

      if (segX > x + scrollW) break;

      this._renderSegment(ctx, seg, segX, segY, scale);
    }

    ctx.restore(); // 恢复裁剪

    // 展开边缘发光效果
    if (this._animating && revealW > 0) {
      const edgeX = x + revealW;
      const glow = ctx.createRadialGradient(edgeX, y + h / 2, 0, edgeX, y + h / 2, 15);
      glow.addColorStop(0, 'rgba(196,149,58,0.3)');
      glow.addColorStop(1, 'rgba(196,149,58,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(edgeX - 15, y, 30, h);
    }

    // 评级装饰（S/A级长卷有金色边框）
    if (this._rating === 'S' || this._rating === 'A') {
      ctx.strokeStyle = 'rgba(196,149,58,0.3)';
      ctx.lineWidth = 1;
      this._roundRect(ctx, x, y, scrollW, h, 4);
      ctx.stroke();
    }

    ctx.restore();
  }

  /**
   * 渲染长卷背景（深色宣纸质感）
   */
  _renderScrollBg(ctx, x, y, w, h) {
    ctx.fillStyle = SCROLL_CONFIG.bgColor;
    this._roundRect(ctx, x, y, w, h, 4);
    ctx.fill();

    // 轻微噪点纹理
    ctx.save();
    ctx.beginPath();
    this._roundRect(ctx, x, y, w, h, 4);
    ctx.clip();

    const imgData = ctx.getImageData(Math.floor(x), Math.floor(y), Math.ceil(w), Math.ceil(h));
    const data = imgData.data;
    const strength = SCROLL_CONFIG.noiseStrength;
    for (let i = 0; i < data.length; i += 16) { // 每4个像素处理一个（性能优化）
      const noise = (Math.random() - 0.5) * strength;
      data[i] = Math.min(255, Math.max(0, data[i] + noise));
      data[i + 1] = Math.min(255, Math.max(0, data[i + 1] + noise));
      data[i + 2] = Math.min(255, Math.max(0, data[i + 2] + noise));
    }
    ctx.putImageData(imgData, Math.floor(x), Math.floor(y));

    ctx.restore();
  }

  /**
   * 渲染单个长卷段落标记
   */
  _renderSegment(ctx, segment, cx, cy, scale) {
    const type = segment.type;
    const color = getSegmentColor(segment);
    const glowColor = getSegmentGlowColor(segment);
    const rarity = segment.rarity || 1;

    ctx.save();

    switch (type) {
      case 'loop':
        // 回路标记：小墨点
        {
          const r = SCROLL_CONFIG.dotRadius * scale;
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(cx, cy, Math.max(1.5, r), 0, Math.PI * 2);
          ctx.fill();
        }
        break;

      case 'spirit':
        // 墨灵诞生标记：彩色圆点
        {
          const r = SCROLL_CONFIG.spiritMarkRadius * scale;
          ctx.fillStyle = color;
          ctx.shadowColor = glowColor;
          ctx.shadowBlur = 3;
          ctx.beginPath();
          ctx.arc(cx, cy, Math.max(2, r), 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;

          // 稀有度高的有外环
          if (rarity >= 3) {
            ctx.strokeStyle = 'rgba(255,215,0,0.5)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.arc(cx, cy, Math.max(3, r + 2), 0, Math.PI * 2);
            ctx.stroke();
          }
        }
        break;

      case 'fusion':
        // 融合标记：两个合并的大点
        {
          const r = SCROLL_CONFIG.fusionMarkRadius * scale;
          ctx.fillStyle = 'rgba(255,215,0,0.7)';
          ctx.shadowColor = 'rgba(255,215,0,0.3)';
          ctx.shadowBlur = 4;
          ctx.beginPath();
          ctx.arc(cx, cy, Math.max(2.5, r), 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
        }
        break;

      case 'rare':
        // 稀有纹章标记：特殊形状
        {
          const r = SCROLL_CONFIG.rareMarkRadius * scale;
          ctx.fillStyle = color;
          ctx.shadowColor = 'rgba(255,215,0,0.5)';
          ctx.shadowBlur = 5;
          // 菱形
          ctx.beginPath();
          ctx.moveTo(cx, cy - r);
          ctx.lineTo(cx + r, cy);
          ctx.lineTo(cx, cy + r);
          ctx.lineTo(cx - r, cy);
          ctx.closePath();
          ctx.fill();
          ctx.shadowBlur = 0;
        }
        break;

      case 'inkUnlock':
        // 墨色解锁标记：竖线纹理
        {
          ctx.strokeStyle = color;
          ctx.lineWidth = 2 * scale;
          ctx.globalAlpha = 0.6;
          ctx.beginPath();
          ctx.moveTo(cx, cy - 8 * scale);
          ctx.lineTo(cx, cy + 8 * scale);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
        break;

      default:
        // 默认小点
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(cx, cy, 2 * scale, 0, Math.PI * 2);
        ctx.fill();
    }

    ctx.restore();
  }

  /**
   * 绘制圆角矩形路径
   */
  _roundRect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.arcTo(x + w, y, x + w, y + r, r);
    ctx.lineTo(x + w, y + h - r);
    ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
    ctx.lineTo(x + r, y + h);
    ctx.arcTo(x, y + h, x, y + h - r, r);
    ctx.lineTo(x, y + r);
    ctx.arcTo(x, y, x + r, y, r);
    ctx.closePath();
  }

  /** 清理资源 */
  clear() {
    this._segments = [];
    this._totalWidth = 0;
    this._revealX = 0;
    this._animating = false;
    this._paperCanvas = null;
  }
}
