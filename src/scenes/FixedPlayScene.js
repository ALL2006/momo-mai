/**
 * @module FixedPlayScene
 * @description 定纸修行模式——有限画布·墨灵栖息地
 *              继承PlayScene，覆盖Camera为固定模式（禁用缩放/平移）
 *              墨量起始减半，画布下方增加墨灵栖息地
 *              结束条件：墨量耗尽 或 手动结束
 * @exports FixedPlayScene
 * @dependencies PlayScene, config, constants, eventBus
 * @status complete
 */

import { PlayScene } from './PlayScene.js';
import { config } from '../config.js';
import { SPIRIT_CONFIG, INK_CONFIG, INK_TYPES } from '../constants.js';
import { eventBus } from '../eventBus.js';

export class FixedPlayScene extends PlayScene {
  enter() {
    super.enter();

    // ─── 覆盖Camera为固定模式 ───
    // 禁用缩放和平移：Camera保持在默认位置（scale=1, offset=0）
    this._fixedCamera = true;

    // ─── 墨量减半 ───
    const fixedCfg = config.modeConfig.fixed;
    const halfInk = Math.round(config.inkMeter.maxInk * fixedCfg.inkRatio);
    if (this._inkMeter) {
      this._inkMeter._ink = halfInk;
      this._inkMeter._maxInk = halfInk;
    }

    // ─── 墨灵栖息地 ───
    this._habitatSpirits = []; // 栖息地中的墨灵数据
    this._habitatTime = 0;

    // ─── 缓存Canvas尺寸 ───
    this._canvasHeight = fixedCfg.canvasHeight;
    this._habitatHeight = fixedCfg.habitatHeight;
    this._habitatY = this.height - this._habitatHeight;

    // ─── 墨灵图片预加载（栖息地缩略图用） ───
    this._habitatImages = new Map();
    for (const [type, conf] of Object.entries(SPIRIT_CONFIG)) {
      if (conf.imagePath) {
        const img = new Image();
        img.src = conf.imagePath;
        this._habitatImages.set(type, img);
      }
    }

    // ─── 监听墨灵诞生，添加到栖息地 ───
    this._unsubHabitatSpirit = eventBus.on('spirit:born', (data) => {
      // data 由 SpiritManager.spawnSpirit 触发后、PlayScene的LOOP_DETECTED里spawnSpirit返回bornType
      // 我们在 LOOP_DETECTED 的处理之后通过自己的回调来追踪
    });
  }

  /**
   * 覆盖update——禁用Camera缩放/平移，重置Camera到默认
   */
  update(dt, input) {
    // 强制Camera保持在固定位置
    if (this._camera) {
      this._camera.scale = 1;
      this._camera.offsetX = 0;
      this._camera.offsetY = 0;
      this._camera._targetScale = 1;
    }

    // 跳过双指缩放处理
    input.resetPinchState();

    this._habitatTime += dt;

    // 调用父类update（但Camera固定，所以世界坐标=屏幕坐标）
    super.update(dt, input);
  }

  /**
   * 覆盖render——在画布下方渲染墨灵栖息地
   */
  render(ctx) {
    // 先调用父类render
    super.render(ctx);

    // 渲染墨灵栖息地
    this._renderHabitat(ctx);
  }

  /**
   * 渲染墨灵栖息地——画布下方的动态区域
   */
  _renderHabitat(ctx) {
    const cfg = config.modeConfig.fixed;
    const w = this.width;
    const hY = this._habitatY;

    ctx.save();

    // ─── 栖息地背景 ───
    ctx.fillStyle = cfg.habitatBg;
    ctx.fillRect(0, hY, w, this._habitatHeight);

    // 分隔线
    ctx.strokeStyle = 'rgba(26,26,26,0.1)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, hY);
    ctx.lineTo(w, hY);
    ctx.stroke();

    // ─── 栖息地标题 ───
    ctx.fillStyle = 'rgba(26,26,26,0.3)';
    ctx.font = '10px serif';
    ctx.textAlign = 'center';
    ctx.fillText('墨灵栖息地', w / 2, hY + 14);

    // ─── 收集到的墨灵在栖息地中游荡 ───
    // 从SpiritManager获取当前所有墨灵
    const spirits = this._spiritMgr ? this._spiritMgr._spirits : [];
    if (spirits.length === 0) {
      ctx.fillStyle = 'rgba(26,26,26,0.15)';
      ctx.font = '11px serif';
      ctx.fillText('尚未有墨灵栖息', w / 2, hY + this._habitatHeight / 2 + 8);
      ctx.restore();
      return;
    }

    // 将墨灵按比例映射到栖息地区域
    const padding = 16;
    const area = {
      x: padding,
      y: hY + 22,
      w: w - padding * 2,
      h: this._habitatHeight - 30,
    };

    // 计算栖息地色调——根据墨灵种类决定
    this._renderHabitatSpirits(ctx, spirits, area);

    ctx.restore();
  }

  /**
   * 渲染栖息地中的墨灵
   */
  _renderHabitatSpirits(ctx, spirits, area) {
    const t = this._habitatTime;

    for (let i = 0; i < spirits.length; i++) {
      const s = spirits[i];
      const spiritConf = SPIRIT_CONFIG[s.type];
      if (!spiritConf) continue;

      // 在栖息地区域中均匀分布+小幅度游荡
      const cols = Math.ceil(Math.sqrt(spirits.length));
      const row = Math.floor(i / cols);
      const col = i % cols;
      const cellW = area.w / cols;
      const cellH = area.h / Math.ceil(spirits.length / cols);
      const cx = area.x + col * cellW + cellW / 2;
      const cy = area.y + row * cellH + cellH / 2;

      // 微小游荡
      const wanderX = Math.sin(t * 1.5 + i * 2.1) * 6;
      const wanderY = Math.cos(t * 1.2 + i * 1.7) * 4;

      const x = cx + wanderX;
      const y = cy + wanderY;
      const r = Math.min(8, Math.min(cellW, cellH) / 2.5);

      // 墨灵颜色
      const inkConf = INK_CONFIG[spiritConf.inkType] || INK_CONFIG[INK_TYPES.XUAN];

      // 墨灵图片或彩色圆点
      ctx.save();
      ctx.shadowColor = inkConf.glowColor;
      ctx.shadowBlur = 4 + spiritConf.rarity * 3;

      const img = this._habitatImages.get(s.type);
      if (img && img.complete && img.naturalWidth > 0) {
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(img, x - r, y - r, r * 2, r * 2);
      } else {
        ctx.fillStyle = inkConf.color;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 稀有度光环
      if (spiritConf.rarity >= 3) {
        const pulseAlpha = 0.3 + Math.sin(t * 2 + i) * 0.15;
        ctx.strokeStyle = `rgba(255,215,0,${pulseAlpha})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(x, y, r + 3, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.restore();
    }

    // 栖息地整体色调——根据墨灵种类混合
    this._renderHabitatAmbience(ctx, spirits, area);
  }

  /**
   * 渲染栖息地氛围光效
   */
  _renderHabitatAmbience(ctx, spirits, area) {
    if (spirits.length < 2) return;

    // 统计稀有度
    let hasRarity3 = false;
    let inkTypes = new Set();
    for (const s of spirits) {
      const conf = SPIRIT_CONFIG[s.type];
      if (conf) {
        inkTypes.add(conf.inkType);
        if (conf.rarity >= 3) hasRarity3 = true;
      }
    }

    // 多种墨色→色彩斑斓
    if (inkTypes.size >= 3) {
      ctx.save();
      const gradient = ctx.createLinearGradient(area.x, 0, area.x + area.w, 0);
      gradient.addColorStop(0, 'rgba(139,90,43,0.04)');
      gradient.addColorStop(0.3, 'rgba(46,139,87,0.04)');
      gradient.addColorStop(0.6, 'rgba(42,110,110,0.04)');
      gradient.addColorStop(1, 'rgba(196,149,58,0.04)');
      ctx.fillStyle = gradient;
      ctx.fillRect(area.x, area.y, area.w, area.h);
      ctx.restore();
    }

    // 稀有墨灵→光芒
    if (hasRarity3) {
      ctx.save();
      const cx = area.x + area.w / 2;
      const cy = area.y + area.h / 2;
      const pulseR = 20 + Math.sin(this._habitatTime * 1.5) * 8;
      const gradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, pulseR);
      gradient.addColorStop(0, 'rgba(255,215,0,0.08)');
      gradient.addColorStop(1, 'rgba(255,215,0,0)');
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(cx, cy, pulseR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  onResize(width, height) {
    super.onResize(width, height);
    this._habitatY = height - this._habitatHeight;
  }

  exit() {
    super.exit();
    if (this._unsubHabitatSpirit) this._unsubHabitatSpirit();
  }
}
