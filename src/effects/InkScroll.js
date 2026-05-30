/**
 * @module InkScroll
 * @description 墨脉长卷渲染系统——纵向卷轴形态
 *              每次回路闭合/墨灵诞生/融合/稀有突破/墨色解锁在卷轴上留下独特段落
 *              纵向展开动画，宣纸底纹，图片+文字混合渲染
 *              支持：单局长卷渲染（EndScene）+ 跨局拼接长卷（MenuScene）
 * @exports InkScroll
 * @dependencies INK_CONFIG, INK_TYPES, SPIRIT_CONFIG, NARRATIVE_PROMPTS
 * @status complete
 */

import { INK_CONFIG, INK_TYPES, SPIRIT_CONFIG, NARRATIVE_PROMPTS } from '../constants.js';
import { loadBgImage, drawBgImage } from '../utils/bgImage.js';
import { preloadTransparentSpiritImagesWithCache } from '../utils/imageUtils.js';

/** 长卷渲染参数 */
const SCROLL_CONFIG = {
  /** 展开动画速度（像素/秒） */
  revealSpeed: 100,
  /** 每段高度（px） */
  segmentHeight: 68,
  /** 段落间距（分隔线高度） */
  segmentGap: 20,
  /** 顶部/底部边框高度 */
  frameHeight: 12,
  /** 水平细线边框高度 */
  borderHHeight: 8,
  /** 卷轴杆宽度 */
  rodLeftW: 16,
  rodRightW: 22,
  /** 左右杆内边距 */
  rodPadding: 6,
  /** 印章渲染尺寸 */
  sealSize: 26,
  /** 墨灵小图尺寸 */
  spiritIconSize: 20,
  /** 色带显示高度 */
  inkBandH: 40,
  /** 色带显示宽度 */
  inkBandW: 14,
  /** 长卷背景色（宣纸色调） */
  bgColor: 'rgba(235,225,205,0.9)',
  /** 金色描边色 */
  goldColor: 'rgba(196,149,58,0.8)',
  /** 文字颜色 */
  textColor: 'rgba(40,30,20,0.85)',
  /** 副文字颜色 */
  subTextColor: 'rgba(80,60,40,0.65)',
};

/**
 * 根据墨色类型获取颜色
 */
function getInkColor(inkType) {
  const conf = INK_CONFIG[inkType];
  return conf ? conf.color : 'rgba(26,26,26,0.85)';
}

export class InkScroll {
  constructor() {
    /** 段落数据 */
    this._segments = [];
    /** 评级 */
    this._rating = 'D';
    /** 展开动画进度（已展开的像素高度） */
    this._revealY = 0;
    /** 长卷内容总高度 */
    this._contentHeight = 0;
    /** 是否正在播放展开动画 */
    this._animating = false;
    /** 离屏Canvas缓存（静态框架） */
    this._frameCanvas = null;
    /** 框架是否需要重绘 */
    this._frameDirty = true;
    /** 上次渲染的宽度（用于检测是否需要重绘框架） */
    this._lastFrameW = 0;
    /** 上次渲染的最大高度 */
    this._lastMaxH = 0;

    // ─── 图片资源（构造时加载一次） ───
    this._images = {
      frame:       loadBgImage('./assets/images/scroll-frame.png'),
      rodLeft:     loadBgImage('./assets/images/scroll-rod-left.png'),
      rodRight:    loadBgImage('./assets/images/scroll-rod-right.png'),
      paper:       loadBgImage('./assets/images/scroll-paper-strip.png'),
      borderH:     loadBgImage('./assets/images/scroll-border-h.png'),
      divider:     loadBgImage('./assets/images/scroll-divider.png'),
      titleDeco:   loadBgImage('./assets/images/scroll-title-deco.png'),
      sealLoop:    loadBgImage('./assets/images/seal-loop.png'),
      sealSpirit:  loadBgImage('./assets/images/seal-spirit.png'),
      sealFusion:  loadBgImage('./assets/images/seal-fusion.png'),
      sealRare:    loadBgImage('./assets/images/seal-rare.png'),
      sealSaved:   loadBgImage('./assets/images/seal-saved.png'),
      inkUnlockXuan: loadBgImage('./assets/images/ink-unlock-xuan.png'),
      inkUnlockZhe:  loadBgImage('./assets/images/ink-unlock-zhe.png'),
      inkUnlockZhu:  loadBgImage('./assets/images/ink-unlock-zhu.png'),
      inkUnlockBi:   loadBgImage('./assets/images/ink-unlock-bi.png'),
      inkUnlockQing: loadBgImage('./assets/images/ink-unlock-qing.png'),
      inkUnlockZi:   loadBgImage('./assets/images/ink-unlock-zi.png'),
      inkUnlockJin:  loadBgImage('./assets/images/ink-unlock-jin.png'),
    };

    // 墨灵图片（15种，透明化处理）
    this._spiritImages = {};
    const spiritTypes = [
      'moyu','moshe','modie','molu','moxiong',
      'moque','mohu','mohe','mowa',
      'mogui','mojing','mozhu','mofu',
      'mofeng','molong',
    ];
    // 先用原图初始化，异步替换为透明图片
    for (const t of spiritTypes) {
      this._spiritImages[t] = loadBgImage(`./assets/images/spirit-${t}.png`);
    }
    // 异步加载透明化图片替换原图
    preloadTransparentSpiritImagesWithCache(SPIRIT_CONFIG).then(map => {
      for (const [type, img] of map) {
        this._spiritImages[type] = img;
      }
    });

    /** 墨灵图标交互区域（render时填充，供外部读取） */
    this._spiritIconAreas = [];
  }

  /**
   * 获取墨色解锁色带图片
   */
  _getInkUnlockImage(inkType) {
    const map = {
      xuan: this._images.inkUnlockXuan,
      zhe:  this._images.inkUnlockZhe,
      zhu:  this._images.inkUnlockZhu,
      bi:   this._images.inkUnlockBi,
      qing: this._images.inkUnlockQing,
      zi:   this._images.inkUnlockZi,
      jin:  this._images.inkUnlockJin,
    };
    return map[inkType] || null;
  }

  /**
   * 设置长卷数据并准备渲染
   * @param {array} segments - 段落数组
   * @param {string} rating - 评级 S/A/B/C/D
   */
  setData(segments, rating = 'D') {
    this._segments = segments || [];
    this._rating = rating;
    this._recalcHeight();
    this._revealY = 0;
    this._animating = true;
    this._frameDirty = true;
  }

  /**
   * 设置跨局长卷数据（拼接多局）
   * @param {array} totalSegments - 跨局段落数组
   * @param {string} rating
   */
  setTotalData(totalSegments, rating = 'D') {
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
   * 重新计算内容总高度
   */
  _recalcHeight() {
    const cfg = SCROLL_CONFIG;
    if (this._segments.length === 0) {
      this._contentHeight = 0;
      return;
    }
    // 顶部细线边框 + 段落×高度 + 分隔线×(n-1) + 底部细线边框
    this._contentHeight =
      cfg.borderHHeight +
      this._segments.length * cfg.segmentHeight +
      Math.max(0, this._segments.length - 1) * cfg.segmentGap +
      cfg.borderHHeight;
  }

  /**
   * 开始展开动画
   */
  startReveal() {
    this._revealY = 0;
    this._animating = true;
  }

  /**
   * 获取墨灵图标交互区域（每次render后更新）
   * @returns {array} [{x, y, w, h, spiritType}]
   */
  getSpiritIconAreas() {
    return this._spiritIconAreas;
  }

  /**
   * 每帧更新
   * @param {number} dt
   */
  update(dt) {
    if (this._animating) {
      this._revealY += SCROLL_CONFIG.revealSpeed * dt;
      if (this._revealY >= this._contentHeight) {
        this._revealY = this._contentHeight;
        this._animating = false;
      }
    }
  }

  /**
   * 获取当前展开后的实际高度（含框架）
   */
  getRevealedHeight() {
    const cfg = SCROLL_CONFIG;
    const contentH = Math.min(this._revealY, this._contentHeight);
    if (contentH <= 0) return 0;
    return cfg.frameHeight + contentH + cfg.frameHeight;
  }

  /**
   * 渲染纵向卷轴长卷
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} x - 左上角X
   * @param {number} y - 左上角Y
   * @param {number} maxWidth - 最大可用宽度
   * @param {number} maxHeight - 最大可用高度
   * @param {number} [alpha=1] - 整体透明度
   */
  render(ctx, x, y, maxWidth, maxHeight, alpha = 1) {
    if (this._segments.length === 0) return;
    if (this._contentHeight <= 0) return;

    const cfg = SCROLL_CONFIG;

    // 内容区域可用宽度（去掉左右杆）
    const rodTotal = cfg.rodLeftW + cfg.rodRightW;
    const contentW = maxWidth - rodTotal;
    if (contentW <= 0) return;

    // 实际展开的内容高度
    const revealContentH = Math.min(this._revealY, this._contentHeight);
    if (revealContentH <= 0) return;

    // 整体高度 = 顶框 + 内容 + 底框
    const totalH = cfg.frameHeight + revealContentH + cfg.frameHeight;
    // 受 maxHeight 限制
    const clampedH = Math.min(totalH, maxHeight);
    // 如果被截断了，内容区域也相应缩小
    const effectiveContentH = clampedH - cfg.frameHeight * 2;
    if (effectiveContentH <= 0) return;

    ctx.save();
    ctx.globalAlpha = alpha;

    // 内容区域起点
    const contentX = x + cfg.rodLeftW;
    const contentY = y + cfg.frameHeight;

    // ─── 1. 宣纸底纹（内容区域） ───
    this._renderPaperBg(ctx, contentX, contentY, contentW, effectiveContentH);

    // ─── 2. 段落内容（裁剪到展开区域） ───
    ctx.save();
    ctx.beginPath();
    ctx.rect(contentX, contentY, contentW, effectiveContentH);
    ctx.clip();

    this._renderSegments(ctx, contentX, contentY, contentW, effectiveContentH);

    ctx.restore();

    // ─── 3. 展开前沿金色光效 ───
    if (this._animating && revealContentH > 0) {
      const edgeY = contentY + effectiveContentH;
      const glow = ctx.createRadialGradient(
        contentX + contentW / 2, edgeY, 0,
        contentX + contentW / 2, edgeY, 30
      );
      glow.addColorStop(0, 'rgba(196,149,58,0.25)');
      glow.addColorStop(1, 'rgba(196,149,58,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(contentX, edgeY - 30, contentW, 60);
    }

    // ─── 4. 左右卷轴杆 ───
    this._renderRods(ctx, x, y, maxWidth, clampedH);

    // ─── 5. 顶/底红木边框 ───
    this._renderFrame(ctx, x, y, maxWidth, clampedH);

    // ─── 6. S/A级金色描边装饰 ───
    if (this._rating === 'S' || this._rating === 'A') {
      ctx.strokeStyle = cfg.goldColor;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 1, y + 1, maxWidth - 2, clampedH - 2);

      // 顶部金色装饰
      drawBgImage(ctx, this._images.sealSaved, contentX + contentW / 2 - 40, y + cfg.frameHeight - 4, 80, 8, 0.4);
    }

    ctx.restore();
  }

  /**
   * 横向紧凑模式渲染（用于 MenuScene 底部）
   * 用彩色标记点简化版，不用美术资源
   */
  renderHorizontal(ctx, x, y, maxWidth, height, alpha = 1) {
    if (this._segments.length === 0) return;

    const spacing = Math.min(16, maxWidth / (this._segments.length + 1));
    const scrollW = Math.min(this._segments.length * spacing + 20, maxWidth);
    const scale = scrollW / Math.max(this._segments.length * spacing + 20, 60);

    ctx.save();
    ctx.globalAlpha = alpha;

    // 背景
    ctx.fillStyle = 'rgba(30,28,25,0.5)';
    this._roundRect(ctx, x, y, scrollW, height, 4);
    ctx.fill();

    // 渐变
    const gradient = ctx.createLinearGradient(x, y, x, y + height);
    gradient.addColorStop(0, 'rgba(245,240,232,0.03)');
    gradient.addColorStop(1, 'rgba(0,0,0,0.08)');
    ctx.save();
    ctx.beginPath();
    this._roundRect(ctx, x, y, scrollW, height, 4);
    ctx.clip();
    ctx.fillStyle = gradient;
    ctx.fillRect(x, y, scrollW, height);
    ctx.restore();

    // 标记点
    const startX = x + 10;
    const cy = y + height / 2;
    for (let i = 0; i < this._segments.length; i++) {
      const seg = this._segments[i];
      const sx = startX + i * spacing * scale;
      if (sx > x + scrollW) break;
      this._renderSegmentDot(ctx, seg, sx, cy, scale);
    }

    ctx.restore();
  }

  /**
   * 渲染宣纸底纹（平铺 scroll-paper-strip.png）
   */
  _renderPaperBg(ctx, x, y, w, h) {
    // 先用纯色打底
    ctx.fillStyle = SCROLL_CONFIG.bgColor;
    ctx.fillRect(x, y, w, h);

    // 平铺宣纸底纹
    const paperImg = this._images.paper;
    if (paperImg && paperImg._loaded && paperImg.complete) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, w, h);
      ctx.clip();

      const stripH = 40; // 缩小到40px高平铺
      const rows = Math.ceil(h / stripH) + 1;
      for (let row = 0; row < rows; row++) {
        ctx.drawImage(paperImg, x, y + row * stripH, w, stripH);
      }
      ctx.restore();
    }
  }

  /**
   * 渲染所有段落
   */
  _renderSegments(ctx, contentX, contentY, contentW, visibleH) {
    const cfg = SCROLL_CONFIG;
    // 每次渲染前清空交互区域
    this._spiritIconAreas = [];
    let curY = contentY + cfg.borderHHeight; // 顶部细线边框后开始

    for (let i = 0; i < this._segments.length; i++) {
      const seg = this._segments[i];

      // 段落顶部Y
      const segTopY = curY;

      // 如果段落顶部已超出可见区域，停止
      if (segTopY - contentY > visibleH) break;

      // 段落底部Y
      const segBottomY = segTopY + cfg.segmentHeight;

      // 渲染这个段落
      this._renderOneSegment(ctx, seg, contentX, segTopY, contentW, cfg.segmentHeight);

      // 分隔线（非最后一个段落）
      if (i < this._segments.length - 1) {
        const divY = segBottomY;
        if (divY - contentY < visibleH) {
          this._renderDivider(ctx, contentX, divY, contentW, cfg.segmentGap);
        }
      }

      curY = segBottomY + cfg.segmentGap;
    }
  }

  /**
   * 渲染单个段落
   */
  _renderOneSegment(ctx, segment, x, y, w, h) {
    const cfg = SCROLL_CONFIG;
    const padding = 8;
    const type = segment.type;

    ctx.save();

    // 裁剪到段落区域
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();

    switch (type) {
      case 'loop':
        this._renderLoopSegment(ctx, segment, x, y, w, h, padding);
        break;
      case 'spirit':
        this._renderSpiritSegment(ctx, segment, x, y, w, h, padding);
        break;
      case 'fusion':
        this._renderFusionSegment(ctx, segment, x, y, w, h, padding);
        break;
      case 'rare':
        this._renderRareSegment(ctx, segment, x, y, w, h, padding);
        break;
      case 'inkUnlock':
        this._renderInkUnlockSegment(ctx, segment, x, y, w, h, padding);
        break;
      case 'chapterTitle':
        this._renderChapterTitleSegment(ctx, segment, x, y, w, h, padding);
        break;
      default:
        // 未知类型：小圆点占位
        ctx.fillStyle = getInkColor(segment.inkType);
        ctx.beginPath();
        ctx.arc(x + w / 2, y + h / 2, 3, 0, Math.PI * 2);
        ctx.fill();
    }

    ctx.restore();
  }

  /**
   * 回路闭合段落：seal-loop + 墨色名 + "经脉通"
   */
  _renderLoopSegment(ctx, seg, x, y, w, h, pad) {
    const cfg = SCROLL_CONFIG;
    const sealSize = cfg.sealSize;
    const cx = x + pad;
    const cy = y + h / 2;

    // 印章图片
    const sealImg = this._images.sealLoop;
    if (sealImg && sealImg._loaded && sealImg.complete) {
      ctx.drawImage(sealImg, cx, cy - sealSize / 2, sealSize, sealSize);
    } else {
      // 占位：朱红色方印
      ctx.fillStyle = 'rgba(194,58,43,0.7)';
      ctx.fillRect(cx, cy - sealSize / 2, sealSize, sealSize);
    }

    // 文字
    const textX = cx + sealSize + 8;
    const inkName = this._getInkName(seg.inkType);
    ctx.fillStyle = cfg.textColor;
    ctx.font = 'bold 12px serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${inkName} · 经脉通`, textX, cy);
  }

  /**
   * 墨灵诞生段落：seal-spirit + 墨灵名 + 墨灵小图 + 稀有度
   */
  _renderSpiritSegment(ctx, seg, x, y, w, h, pad) {
    const cfg = SCROLL_CONFIG;
    const sealSize = cfg.sealSize;
    const cx = x + pad;
    const cy = y + h / 2;

    // 印章图片
    const sealImg = this._images.sealSpirit;
    if (sealImg && sealImg._loaded && sealImg.complete) {
      ctx.drawImage(sealImg, cx, cy - sealSize / 2, sealSize, sealSize);
    } else {
      ctx.fillStyle = getInkColor(seg.inkType);
      ctx.beginPath();
      ctx.arc(cx + sealSize / 2, cy, sealSize / 2, 0, Math.PI * 2);
      ctx.fill();
    }

    // 墨灵小图
    const iconX = cx + sealSize + 6;
    const iconSize = cfg.spiritIconSize;
    const spiritImg = seg.spiritType ? this._spiritImages[seg.spiritType] : null;
    const imgReady = spiritImg && (spiritImg._loaded || spiritImg.complete) && spiritImg.naturalWidth;
    if (imgReady) {
      ctx.drawImage(spiritImg, iconX, cy - iconSize / 2, iconSize, iconSize);
    } else {
      // 占位小圆
      ctx.fillStyle = getInkColor(seg.inkType);
      ctx.beginPath();
      ctx.arc(iconX + iconSize / 2, cy, iconSize / 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // 墨灵名称 + 稀有度
    const textX = iconX + iconSize + 6;
    const name = seg.spiritName || this._getSpiritName(seg.spiritType);
    const rarityLabel = seg.rarityLabel || (seg.rarity ? '★'.repeat(seg.rarity) : '★');

    ctx.fillStyle = cfg.textColor;
    ctx.font = 'bold 12px serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(name, textX, cy - 6);

    ctx.fillStyle = cfg.goldColor;
    ctx.font = '10px serif';
    ctx.fillText(rarityLabel, textX, cy + 10);

    // 追踪墨灵图标交互区域
    if (seg.spiritType) {
      this._spiritIconAreas.push({
        x: iconX,
        y: cy - iconSize / 2,
        w: iconSize,
        h: iconSize,
        spiritType: seg.spiritType,
      });
    }
  }

  /**
   * 融合段落：seal-fusion + "两灵相融"
   */
  _renderFusionSegment(ctx, seg, x, y, w, h, pad) {
    const cfg = SCROLL_CONFIG;
    const sealSize = cfg.sealSize + 4; // 融合印稍大
    const cx = x + pad;
    const cy = y + h / 2;

    const sealImg = this._images.sealFusion;
    if (sealImg && sealImg._loaded && sealImg.complete) {
      ctx.drawImage(sealImg, cx, cy - sealSize / 2, sealSize, sealSize);
    } else {
      // 金色太极占位
      ctx.fillStyle = 'rgba(196,149,58,0.7)';
      ctx.beginPath();
      ctx.arc(cx + sealSize / 2, cy, sealSize / 2, 0, Math.PI * 2);
      ctx.fill();
    }

    const textX = cx + sealSize + 8;
    ctx.fillStyle = cfg.goldColor;
    ctx.font = 'bold 12px serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('两灵相融', textX, cy);
  }

  /**
   * 稀有突破段落：seal-rare + "首见★★★"
   */
  _renderRareSegment(ctx, seg, x, y, w, h, pad) {
    const cfg = SCROLL_CONFIG;
    const sealSize = cfg.sealSize + 6; // 稀有印最大
    const cx = x + pad;
    const cy = y + h / 2;

    const sealImg = this._images.sealRare;
    if (sealImg && sealImg._loaded && sealImg.complete) {
      ctx.drawImage(sealImg, cx, cy - sealSize / 2, sealSize, sealSize);
    } else {
      // 金色菱形占位
      ctx.fillStyle = 'rgba(255,215,0,0.7)';
      ctx.beginPath();
      ctx.moveTo(cx + sealSize / 2, cy - sealSize / 2);
      ctx.lineTo(cx + sealSize, cy);
      ctx.lineTo(cx + sealSize / 2, cy + sealSize / 2);
      ctx.lineTo(cx, cy);
      ctx.closePath();
      ctx.fill();
    }

    const textX = cx + sealSize + 8;
    const rarity = seg.rarity || 3;
    ctx.fillStyle = cfg.goldColor;
    ctx.font = 'bold 12px serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`首见${'★'.repeat(rarity)}`, textX, cy - 6);

    ctx.fillStyle = cfg.subTextColor;
    ctx.font = '10px serif';
    ctx.fillText(`${this._getInkName(seg.inkType)}突破`, textX, cy + 10);
  }

  /**
   * 墨色解锁段落：色带 + 解锁文案
   */
  _renderInkUnlockSegment(ctx, seg, x, y, w, h, pad) {
    const cfg = SCROLL_CONFIG;
    const cx = x + pad;
    const cy = y + h / 2;

    // 色带图片（竖向，裁剪显示）
    const bandImg = this._getInkUnlockImage(seg.inkType);
    const bandW = cfg.inkBandW;
    const bandH = cfg.inkBandH;
    if (bandImg && bandImg._loaded && bandImg.complete) {
      // 色带原始尺寸 100×400，裁剪中间部分显示
      const srcY = 180; // 从中间裁剪
      const srcH = 80;
      ctx.drawImage(bandImg, 30, srcY, 40, srcH, cx, cy - bandH / 2, bandW, bandH);
    } else {
      // 占位色条
      ctx.fillStyle = getInkColor(seg.inkType);
      ctx.fillRect(cx, cy - bandH / 2, bandW, bandH);
    }

    // 解锁文案
    const textX = cx + bandW + 10;
    const inkName = this._getInkName(seg.inkType);
    const narrativeText = seg.narrativeText || `${inkName}初成`;

    ctx.fillStyle = cfg.textColor;
    ctx.font = 'bold 12px serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${inkName}解锁`, textX, cy - 6);

    ctx.fillStyle = cfg.subTextColor;
    ctx.font = '10px serif';
    ctx.fillText(narrativeText, textX, cy + 10);
  }

  /**
   * 卷名标题段落：金色菱形 + "第N局·XXX之卷" + 时间戳
   */
  _renderChapterTitleSegment(ctx, seg, x, y, w, h, pad) {
    const cfg = SCROLL_CONFIG;

    // 上方细线
    ctx.strokeStyle = 'rgba(196,149,58,0.15)';
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(x + pad, y + 2);
    ctx.lineTo(x + w - pad, y + 2);
    ctx.stroke();

    // 左侧金色菱形装饰（12px）
    const dSize = 12;
    const cx = x + pad + 8;
    const cy = y + h / 2 - 4;
    ctx.fillStyle = 'rgba(196,149,58,0.85)';
    ctx.beginPath();
    ctx.moveTo(cx, cy - dSize / 2);
    ctx.lineTo(cx + dSize / 2, cy);
    ctx.lineTo(cx, cy + dSize / 2);
    ctx.lineTo(cx - dSize / 2, cy);
    ctx.closePath();
    ctx.fill();

    // 卷名文字
    const textX = cx + dSize / 2 + 10;
    ctx.fillStyle = 'rgba(196,149,58,0.85)';
    ctx.font = 'bold 13px serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(seg.text || '', textX, cy);

    // 时间戳
    if (seg.timestamp) {
      ctx.fillStyle = cfg.subTextColor;
      ctx.font = '10px serif';
      ctx.fillText(new Date(seg.timestamp).toLocaleDateString('zh-CN'), textX, cy + 16);
    }

    // 下方细线
    ctx.strokeStyle = 'rgba(196,149,58,0.15)';
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(x + pad, y + h - 2);
    ctx.lineTo(x + w - pad, y + h - 2);
    ctx.stroke();
  }

  /**
   * 渲染段落间分隔线（祥云纹）
   */
  _renderDivider(ctx, x, y, w, h) {
    const divImg = this._images.divider;
    const divW = w * 0.8;
    const divX = x + (w - divW) / 2;
    const divY = y + (h - 8) / 2; // 居中，8px高

    if (divImg && divImg._loaded && divImg.complete) {
      ctx.drawImage(divImg, divX, divY, divW, 8);
    } else {
      // 占位虚线
      ctx.strokeStyle = 'rgba(196,149,58,0.2)';
      ctx.lineWidth = 0.5;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(divX, y + h / 2);
      ctx.lineTo(divX + divW, y + h / 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  /**
   * 渲染左右卷轴杆
   */
  _renderRods(ctx, x, y, totalW, totalH) {
    const cfg = SCROLL_CONFIG;
    const rodLeftW = cfg.rodLeftW;
    const rodRightW = cfg.rodRightW;

    // 左杆
    const leftImg = this._images.rodLeft;
    if (leftImg && leftImg._loaded && leftImg.complete) {
      ctx.drawImage(leftImg, x, y, rodLeftW, totalH);
    } else {
      ctx.fillStyle = 'rgba(120,60,30,0.7)';
      ctx.fillRect(x, y, rodLeftW, totalH);
    }

    // 右杆
    const rightImg = this._images.rodRight;
    const rightX = x + totalW - rodRightW;
    if (rightImg && rightImg._loaded && rightImg.complete) {
      ctx.drawImage(rightImg, rightX, y, rodRightW, totalH);
    } else {
      ctx.fillStyle = 'rgba(120,60,30,0.7)';
      ctx.fillRect(rightX, y, rodRightW, totalH);
    }
  }

  /**
   * 渲染顶/底红木边框
   */
  _renderFrame(ctx, x, y, totalW, totalH) {
    const cfg = SCROLL_CONFIG;
    const frameH = cfg.frameHeight;

    // 顶框
    const frameImg = this._images.frame;
    if (frameImg && frameImg._loaded && frameImg.complete) {
      ctx.drawImage(frameImg, x, y, totalW, frameH);
      ctx.drawImage(frameImg, x, y + totalH - frameH, totalW, frameH);
    } else {
      ctx.fillStyle = 'rgba(120,40,20,0.8)';
      ctx.fillRect(x, y, totalW, frameH);
      ctx.fillRect(x, y + totalH - frameH, totalW, frameH);
    }
  }

  /**
   * 渲染横向模式的单个标记点（简化版）
   */
  _renderSegmentDot(ctx, segment, cx, cy, scale) {
    const type = segment.type;
    const color = getInkColor(segment.inkType);
    const rarity = segment.rarity || 1;

    ctx.save();

    switch (type) {
      case 'loop': {
        const r = Math.max(1.5, 3 * scale);
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'spirit': {
        const r = Math.max(2, 5 * scale);
        ctx.fillStyle = color;
        ctx.shadowColor = color;
        ctx.shadowBlur = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
        if (rarity >= 3) {
          ctx.strokeStyle = 'rgba(255,215,0,0.5)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(cx, cy, r + 2, 0, Math.PI * 2);
          ctx.stroke();
        }
        break;
      }
      case 'fusion': {
        const r = Math.max(2.5, 7 * scale);
        ctx.fillStyle = 'rgba(255,215,0,0.7)';
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'rare': {
        const r = Math.max(2, 6 * scale);
        ctx.fillStyle = 'rgba(255,215,0,0.7)';
        ctx.beginPath();
        ctx.moveTo(cx, cy - r);
        ctx.lineTo(cx + r, cy);
        ctx.lineTo(cx, cy + r);
        ctx.lineTo(cx - r, cy);
        ctx.closePath();
        ctx.fill();
        break;
      }
      case 'inkUnlock': {
        ctx.strokeStyle = color;
        ctx.lineWidth = 2 * scale;
        ctx.beginPath();
        ctx.moveTo(cx, cy - 8 * scale);
        ctx.lineTo(cx, cy + 8 * scale);
        ctx.stroke();
        break;
      }
      case 'chapterTitle': {
        const r = Math.max(2, 4 * scale);
        ctx.fillStyle = 'rgba(196,149,58,0.6)';
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      default: {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(cx, cy, 2 * scale, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  /**
   * 获取墨色名称
   */
  _getInkName(inkType) {
    const conf = INK_CONFIG[inkType];
    return conf ? conf.name : '墨';
  }

  /**
   * 获取墨灵名称
   */
  _getSpiritName(spiritType) {
    if (!spiritType) return '墨灵';
    const conf = SPIRIT_CONFIG[spiritType];
    return conf ? conf.name : '墨灵';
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
    this._contentHeight = 0;
    this._revealY = 0;
    this._animating = false;
    this._frameCanvas = null;
    this._frameDirty = true;
    this._spiritIconAreas = [];
  }
}
