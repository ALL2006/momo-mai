/**
 * @module BootScene
 * @description 加载屏——品牌展示"墨脉"，水墨笔画动态书写 + 墨迹进度条
 * @exports BootScene
 * @dependencies Scene, MenuScene, config
 * @status complete
 */

import { Scene } from '../core/Scene.js';
import { config } from '../config.js';
import { loadBgImage, drawBgImage } from '../utils/bgImage.js';

/** 书写动画时长（秒） */
const WRITE_DURATION = 0.8;
/** 书写完成后的停顿时长（秒） */
const HOLD_DURATION = 0.8;
/** 进度条总时长 = 书写 + 停顿 */
const TOTAL_DURATION = WRITE_DURATION + HOLD_DURATION;

export class BootScene extends Scene {
  enter() {
    super.enter();
    this._progress = 0;
    this._elapsed = 0;
    this._ready = false;
    /** 书写动画进度（0→1） */
    this._writeProgress = 0;
    /** 防止重复触发场景切换 */
    this._transitioning = false;

    // 无外部资源需要加载，300ms后标记就绪
    this._readyTimer = setTimeout(() => { this._ready = true; }, 1500);

    // ─── 美化背景图片 ───
    this._bgBoot = loadBgImage('./assets/images/bg-boot.jpg');

    // ─── 预渲染墨脉书写路径的离屏Canvas ───
    this._prerenderTitle();
  }

  /**
   * 预渲染「墨脉」二字到离屏Canvas
   * 用渐变遮罩实现从左到右的笔画揭示
   */
  _prerenderTitle() {
    const { width, height } = this.game;
    // 使用2倍分辨率确保清晰
    const scale = 2;
    const tw = Math.ceil(width * scale);
    const th = Math.ceil(height * 0.3 * scale);

    this._titleCanvas = document.createElement('canvas');
    this._titleCanvas.width = tw;
    this._titleCanvas.height = th;
    this._titleScale = scale;

    const tctx = this._titleCanvas.getContext('2d');
    tctx.scale(scale, scale);

    // 绘制「墨脉」二字的完整形态
    const fontSize = Math.min(width * 0.15, 42);
    tctx.fillStyle = 'rgba(26,26,26,0.75)';
    tctx.font = `bold ${fontSize}px "STKaiti", "KaiTi", "楷体", serif`;
    tctx.textAlign = 'center';
    tctx.textBaseline = 'middle';

    const textY = th / scale / 2;
    tctx.fillText('墨脉', width / 2, textY);
  }

  update(dt) {
    this._elapsed += dt;
    this._progress = Math.min(this._elapsed / TOTAL_DURATION, 1);

    // 书写动画进度（只在书写阶段推进）
    if (this._elapsed <= WRITE_DURATION) {
      // 使用缓动函数模拟毛笔节奏：起笔慢→运笔快→收笔慢
      const raw = this._elapsed / WRITE_DURATION;
      this._writeProgress = this._brushEase(raw);
    } else {
      this._writeProgress = 1;
    }

    if (this._ready && this._progress >= 1 && !this._transitioning) {
      this._transitioning = true;
      import('./MenuScene.js').then(({ MenuScene }) => {
        this.game.sceneManager.change(MenuScene);
      });
    }
  }

  /**
   * 毛笔节奏缓动：起笔慢→中段快→收笔稍慢
   * 模拟真实毛笔书写的速度曲线
   */
  _brushEase(t) {
    // 三次贝塞尔近似：0.42, 0, 0.58, 1 的变体
    if (t < 0.15) {
      // 起笔：缓慢蘸墨
      return (t / 0.15) * (t / 0.15) * 0.1;
    } else if (t < 0.85) {
      // 运笔：流畅快速
      const mt = (t - 0.15) / 0.7;
      return 0.1 + mt * 0.8;
    } else {
      // 收笔：减速提笔
      const et = (t - 0.85) / 0.15;
      return 0.9 + et * et * 0.1;
    }
  }

  render(ctx) {
    const { width, height } = this.game;

    // 宣纸色背景
    ctx.fillStyle = config.canvas.bgColor;
    ctx.fillRect(0, 0, width, height);

    // 美化背景图
    drawBgImage(ctx, this._bgBoot, 0, 0, width, height, 0.7);

    // ─── 书写动画：「墨脉」二字 ───
    this._renderWritingTitle(ctx, width, height);

    // ─── 墨迹进度条 ───
    this._renderInkProgress(ctx, width, height);

    // 提示文字（书写完成后淡入）
    if (this._writeProgress > 0.7) {
      const hintAlpha = Math.min((this._writeProgress - 0.7) / 0.3, 1) * 0.35;
      ctx.font = '12px serif';
      ctx.fillStyle = `rgba(26,26,26,${hintAlpha})`;
      ctx.textAlign = 'center';
      ctx.fillText('墨韵初开...', width / 2, height * 0.50 + 36);
      ctx.textAlign = 'start';
    }
  }

  /**
   * 渲染书写动画——用clip遮罩从左到右揭示预渲染的文字
   */
  _renderWritingTitle(ctx, width, height) {
    if (!this._titleCanvas) return;

    const wp = this._writeProgress;
    const titleY = height * 0.30;
    const th = this._titleCanvas.height / this._titleScale;

    ctx.save();

    // 用clip实现从左到右的揭示效果
    ctx.beginPath();
    // 揭示区域从左边缘到当前书写进度位置
    // 加一些不规则感：不是纯直线，而是微微波浪
    const revealX = width * wp;
    ctx.rect(0, 0, revealX, height);
    ctx.clip();

    // 绘制预渲染的文字Canvas
    ctx.drawImage(
      this._titleCanvas,
      0, 0, this._titleCanvas.width, this._titleCanvas.height,
      0, titleY, width, th
    );

    // 在书写前沿添加墨迹边缘效果
    if (wp > 0.05 && wp < 1) {
      const edgeX = revealX;
      const edgeY = titleY + th / 2;

      // 墨迹晕染边缘
      const gradient = ctx.createRadialGradient(edgeX, edgeY, 0, edgeX, edgeY, 12);
      gradient.addColorStop(0, 'rgba(26,26,26,0.15)');
      gradient.addColorStop(0.5, 'rgba(26,26,26,0.06)');
      gradient.addColorStop(1, 'rgba(26,26,26,0)');
      ctx.fillStyle = gradient;
      ctx.fillRect(edgeX - 12, edgeY - 20, 24, 40);

      // 微小墨点溅射（在笔尖位置）
      this._renderInkSplatter(ctx, edgeX, edgeY, wp);
    }

    ctx.restore();
  }

  /**
   * 渲染笔尖处的微小墨点溅射
   */
  _renderInkSplatter(ctx, x, y, progress) {
    ctx.save();
    // 用progress做seed产生确定性的随机位置
    const seed = Math.floor(progress * 100);
    const count = 3;
    for (let i = 0; i < count; i++) {
      // 伪随机但确定性
      const angle = ((seed * 7 + i * 137) % 360) * Math.PI / 180;
      const dist = 3 + ((seed * 13 + i * 29) % 8);
      const px = x + Math.cos(angle) * dist;
      const py = y + Math.sin(angle) * dist;
      const r = 0.5 + ((seed * 3 + i * 11) % 3) * 0.3;
      const alpha = 0.1 + ((seed + i) % 5) * 0.03;

      ctx.fillStyle = `rgba(26,26,26,${alpha})`;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /**
   * 渲染墨迹进度条——从左到右的墨线，带毛笔笔触质感
   */
  _renderInkProgress(ctx, width, height) {
    const wp = this._writeProgress;
    const barY = height * 0.50;
    const barW = width * 0.3;
    const barX = (width - barW) / 2;
    const currentW = barW * wp;

    if (currentW <= 0) return;

    ctx.save();

    // 进度条底槽（极淡的墨迹）
    ctx.fillStyle = 'rgba(26,26,26,0.06)';
    this._roundRect(ctx, barX, barY - 1, barW, 2, 1);
    ctx.fill();

    // 进度条墨迹填充——模拟毛笔笔触的粗细变化
    const segments = 20;
    const segW = currentW / segments;

    for (let i = 0; i < segments; i++) {
      const x = barX + i * segW;
      // 毛笔笔触粗细：起笔粗→中段匀→收笔细
      const t = i / segments;
      let thickness;
      if (t < 0.1) {
        // 起笔：渐粗
        thickness = 1 + (t / 0.1) * 1.5;
      } else if (t > 0.85) {
        // 收笔：渐细（但不到0）
        const rt = (t - 0.85) / 0.15;
        thickness = 2.5 - rt * 1.5;
      } else {
        // 中段：均匀微波动
        thickness = 2.2 + Math.sin(t * 12) * 0.3;
      }

      // 墨色浓度变化：中段最浓，两端稍淡
      const inkDensity = 0.3 + Math.sin(t * Math.PI) * 0.25;

      ctx.fillStyle = `rgba(26,26,26,${inkDensity})`;
      ctx.fillRect(x, barY - thickness / 2, segW + 0.5, thickness);
    }

    // 进度条末端：墨滴晕开效果
    if (wp > 0.05 && wp < 0.98) {
      const tipX = barX + currentW;
      const tipR = 3;
      const gradient = ctx.createRadialGradient(tipX, barY, 0, tipX, barY, tipR);
      gradient.addColorStop(0, 'rgba(26,26,26,0.35)');
      gradient.addColorStop(0.6, 'rgba(26,26,26,0.1)');
      gradient.addColorStop(1, 'rgba(26,26,26,0)');
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(tipX, barY, tipR, 0, Math.PI * 2);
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

  exit() {
    super.exit();
    if (this._readyTimer) { clearTimeout(this._readyTimer); this._readyTimer = null; }
    this._titleCanvas = null;
  }
}
