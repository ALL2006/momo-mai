/**
 * @module EndScene
 * @description 结算场景——墨脉主题：深色墨底+暗色宣纸纹理，展示画作统计
 *              统计数据：墨灵数量、笔画数量、回路数量
 *              「再画一幅」按钮切换回PlayScene
 *              数据从 store.stats 读取（PlayScene 结束时写入）
 *              场景流转：PlayScene → 完成按钮 → EndScene → 再画一幅 → PlayScene
 * @exports EndScene
 * @dependencies Scene, store, config
 * @status complete
 */

import { Scene } from '../core/Scene.js';
import { store } from '../store.js';
import { config } from '../config.js';

/** 淡入动画速度（透明度/秒） */
const FADE_SPEED = 1.8;

/** 结算场景文案 */
const TEXTS = {
  title: '画作完成',
  spiritLabel: '墨灵',
  strokeLabel: '笔画',
  loopLabel: '回路',
  replay: '再画一幅',
  hint: '点击按钮开始新画作',
};

export class EndScene extends Scene {
  enter() {
    super.enter();

    /** 淡入透明度（0→1） */
    this._alpha = 0;
    /** 全局时间（秒，用于呼吸动画） */
    this._time = 0;
    /** 是否正在切换场景（防止重复触发） */
    this._transitioning = false;

    /** 统计数据（从 store 读取） */
    this._stats = store.get('stats') || {
      spiritCount: 0,
      strokeCount: 0,
      loopCount: 0,
    };

    /** 按钮碰撞区域（render时计算） */
    this._btnArea = null;

    /** 统计项浮动动画的随机偏移（让三个数据项的呼吸不同步） */
    this._statPhases = [
      Math.random() * Math.PI * 2,
      Math.random() * Math.PI * 2,
      Math.random() * Math.PI * 2,
    ];

    // 生成暗色宣纸纹理（离屏Canvas，一次性生成）
    this._generateDarkPaper();
  }

  /**
   * 每帧更新——淡入动画 + 按钮点击检测
   * @param {number} dt
   */
  update(dt) {
    this._time += dt;

    // 淡入动画
    this._alpha = Math.min(this._alpha + dt * FADE_SPEED, 1);

    // 按钮点击检测（淡入完成后才允许交互）
    if (this.input.justPressed && !this._transitioning && this._alpha >= 0.8) {
      if (this._btnArea && this._hitTest(this.input.x, this.input.y, this._btnArea)) {
        this._transitioning = true;
        import('./PlayScene.js').then(({ PlayScene }) => {
          this.game.sceneManager.change(PlayScene);
        });
      }
    }
  }

  /**
   * 渲染——深墨背景 → 暗色宣纸纹理 → 标题 → 装饰线 → 统计 → 按钮 → 提示
   * @param {CanvasRenderingContext2D} ctx
   */
  render(ctx) {
    const { width, height } = this.game;
    const cfg = config.endScene;

    // 1. 深墨色背景
    ctx.fillStyle = cfg.bgColor;
    ctx.fillRect(0, 0, width, height);

    // 2. 暗色宣纸纹理（增加质感和深度）
    if (this._paperCanvas) {
      ctx.drawImage(this._paperCanvas, 0, 0);
    }

    ctx.save();
    ctx.globalAlpha = this._alpha;

    // ─── 3. 标题「画作完成」───
    // 标题使用衬线字体，大气简洁
    ctx.fillStyle = cfg.titleColor;
    ctx.font = 'bold 30px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(TEXTS.title, width / 2, height * 0.18);

    // ─── 4. 装饰分隔线（金色，两侧对称）───
    const lineY = height * 0.235;
    const lineW = width * 0.18;
    ctx.strokeStyle = 'rgba(255,215,0,0.25)';
    ctx.lineWidth = 0.8;

    ctx.beginPath();
    ctx.moveTo(width / 2 - lineW, lineY);
    ctx.lineTo(width / 2 + lineW, lineY);
    ctx.stroke();

    // 中间小菱形装饰
    const diamond = 3;
    ctx.fillStyle = 'rgba(255,215,0,0.35)';
    ctx.beginPath();
    ctx.moveTo(width / 2, lineY - diamond);
    ctx.lineTo(width / 2 + diamond, lineY);
    ctx.lineTo(width / 2, lineY + diamond);
    ctx.lineTo(width / 2 - diamond, lineY);
    ctx.closePath();
    ctx.fill();

    // ─── 5. 统计数据区域 ───
    const statsStartY = height * 0.34;
    const statsSpacing = 56;

    // 三项统计配置
    const statItems = [
      { label: TEXTS.spiritLabel, value: this._stats.spiritCount, icon: '✦' },
      { label: TEXTS.strokeLabel, value: this._stats.strokeCount, icon: '✎' },
      { label: TEXTS.loopLabel,   value: this._stats.loopCount,   icon: '◎' },
    ];

    for (let i = 0; i < statItems.length; i++) {
      const item = statItems[i];
      const baseY = statsStartY + i * statsSpacing;

      // 微浮动效果（每项不同相位，错落有致）
      const floatOffset = Math.sin(this._time * 1.5 + this._statPhases[i]) * 2;
      const y = baseY + floatOffset;

      // 半透明卡片背景
      const cardW = width * 0.6;
      const cardH = 44;
      const cardX = (width - cardW) / 2;
      const cardY = y - cardH / 2;

      ctx.fillStyle = 'rgba(245,240,232,0.04)';
      this._roundRect(ctx, cardX, cardY, cardW, cardH, 12);
      ctx.fill();

      // 图标（金色系）
      ctx.fillStyle = 'rgba(255,215,0,0.55)';
      ctx.font = '17px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(item.icon, cardX + 30, y);

      // 标签（浅色）
      ctx.fillStyle = cfg.statsColor;
      ctx.font = '15px serif';
      ctx.textAlign = 'left';
      ctx.fillText(item.label, cardX + 52, y);

      // 数值（金色，较大字体）
      ctx.fillStyle = cfg.statValueColor;
      ctx.font = 'bold 22px serif';
      ctx.textAlign = 'right';
      ctx.fillText(`${item.value}`, cardX + cardW - 24, y);
    }

    // ─── 6. 「再画一幅」按钮 ───
    const btnW = width * 0.48;
    const btnH = 48;
    const btnX = (width - btnW) / 2;
    const btnY = height * 0.72;
    const btnR = cfg.buttonRadius;

    // 保存按钮区域供点击检测
    this._btnArea = { x: btnX, y: btnY, w: btnW, h: btnH };

    // 按钮呼吸发光效果
    const btnGlow = 0.6 + Math.sin(this._time * 2) * 0.15;

    // 按钮背景（圆角矩形 + 半透明）
    ctx.fillStyle = cfg.buttonBg;
    this._roundRect(ctx, btnX, btnY, btnW, btnH, btnR);
    ctx.fill();

    // 按钮边框
    ctx.strokeStyle = cfg.buttonBorder;
    ctx.lineWidth = 1;
    this._roundRect(ctx, btnX, btnY, btnW, btnH, btnR);
    ctx.stroke();

    // 按钮文字
    ctx.globalAlpha = this._alpha * btnGlow;
    ctx.fillStyle = cfg.buttonTextColor;
    ctx.font = '18px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(TEXTS.replay, width / 2, btnY + btnH / 2);

    // ─── 7. 底部提示（呼吸闪烁） ───
    const blinkAlpha = 0.25 + Math.sin(this._time * 2) * 0.12;
    ctx.globalAlpha = this._alpha * blinkAlpha;
    ctx.font = '12px serif';
    ctx.fillStyle = cfg.statsColor;
    ctx.textAlign = 'center';
    ctx.fillText(TEXTS.hint, width / 2, height * 0.87);

    // 恢复默认
    ctx.textAlign = 'start';
    ctx.textBaseline = 'alphabetic';
    ctx.restore();
  }

  /**
   * 矩形区域点击检测
   * @param {number} x
   * @param {number} y
   * @param {{x:number, y:number, w:number, h:number}} area
   * @returns {boolean}
   */
  _hitTest(x, y, area) {
    return x >= area.x && x <= area.x + area.w &&
           y >= area.y && y <= area.y + area.h;
  }

  /**
   * 绘制圆角矩形路径（不填充不描边，仅构建路径）
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} x
   * @param {number} y
   * @param {number} w
   * @param {number} h
   * @param {number} r - 圆角半径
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

  /**
   * 生成暗色宣纸纹理（离屏Canvas，一次性生成）
   * 三层叠加：深墨底色 → 微弱噪点 → 纤维线条
   * 比 PlayScene 的宣纸纹理更暗更稀疏，适合结算场景的沉静氛围
   */
  _generateDarkPaper() {
    const w = Math.ceil(this.width);
    const h = Math.ceil(this.height);

    this._paperCanvas = document.createElement('canvas');
    this._paperCanvas.width = w;
    this._paperCanvas.height = h;

    const pctx = this._paperCanvas.getContext('2d');

    // 第1层：深墨底色（微暖，不是纯黑）
    pctx.fillStyle = '#1e1e1c';
    pctx.fillRect(0, 0, w, h);

    // 第2层：像素级噪点（比 PlayScene 更微弱，增加暗色纸张质感）
    const imageData = pctx.getImageData(0, 0, w, h);
    const data = imageData.data;
    const strength = 6; // PlayScene 用12，这里用6
    for (let i = 0; i < data.length; i += 4) {
      const noise = (Math.random() - 0.5) * strength;
      data[i] = Math.min(255, Math.max(0, data[i] + noise));
      data[i + 1] = Math.min(255, Math.max(0, data[i + 1] + noise));
      data[i + 2] = Math.min(255, Math.max(0, data[i + 2] + noise));
    }
    pctx.putImageData(imageData, 0, 0);

    // 第3层：纤维纹理（暗色更稀疏更淡）
    pctx.globalAlpha = 0.012;
    pctx.strokeStyle = '#666';
    for (let i = 0; i < 25; i++) {
      const x = Math.random() * w;
      const y = Math.random() * h;
      const len = 20 + Math.random() * 60;
      const angle = Math.random() * Math.PI;
      pctx.beginPath();
      pctx.moveTo(x, y);
      pctx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
      pctx.lineWidth = 0.3 + Math.random() * 0.4;
      pctx.stroke();
    }
    pctx.globalAlpha = 1;
  }

  /**
   * 窗口resize回调——重新生成宣纸纹理
   * @param {number} width
   * @param {number} height
   */
  onResize(width, height) {
    this._generateDarkPaper();
  }

  exit() {
    super.exit();
    this._paperCanvas = null;
  }
}
