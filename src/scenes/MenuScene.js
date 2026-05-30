/**
 * @module MenuScene
 * @description 开始菜单——深度重设计版：
 *              开场序列：墨滴落下→晕开→毛笔书写标题→副标题渐入→提示出现（≤3秒）
 *              背景：缓慢流动的淡墨纹理 + 半透明墨灵剪影游荡
 *              墨师境界：标题下方显示当前境界名称
 *              点击任意位置→墨纹汇聚→切换到PlayScene
 * @exports MenuScene
 * @dependencies Scene, PlayScene, config, store, constants
 * @status complete
 */

import { Scene } from '../core/Scene.js';
import { config } from '../config.js';
import { INK_CONFIG, INK_TYPES } from '../constants.js';
import { store } from '../store.js';

/** 开场序列时间线（秒） */
const INTRO = {
  dropStart: 0.0,
  dropEnd: 0.5,
  spreadStart: 0.5,
  spreadEnd: 1.0,
  writeStart: 1.0,
  writeEnd: 1.8,
  subtitleStart: 1.8,
  subtitleEnd: 2.3,
  tapStart: 2.5,
};

export class MenuScene extends Scene {
  enter() {
    super.enter();
    /** 全局时间（秒） */
    this._time = 0;
    /** 防止重复触发场景切换 */
    this._transitioning = false;

    // ─── 开场动画状态 ───
    /** 墨滴Y位置（从上方落下） */
    this._dropY = -20;
    /** 墨滴落下目标Y */
    this._dropTargetY = this.height * 0.35;
    /** 晕开半径 */
    this._spreadR = 0;
    /** 标题书写进度（0→1） */
    this._writeProgress = 0;
    /** 副标题透明度 */
    this._subtitleAlpha = 0;
    /** "点此落笔"透明度 */
    this._tapAlpha = 0;

    // ─── 墨师境界 ───
    const realm = store.getInkRealm();
    this._realmName = realm.name;

    // ─── 流动背景 ───
    /** 墨纹粒子（缓慢扩散的圆形） */
    this._flowParticles = [];
    for (let i = 0; i < 5; i++) {
      this._flowParticles.push(this._createFlowParticle());
    }

    // ─── 墨灵剪影 ───
    /** 背景游荡的半透明墨灵剪影 */
    this._silhouettes = [];
    for (let i = 0; i < 3; i++) {
      this._silhouettes.push({
        x: Math.random() * this.width,
        y: Math.random() * this.height * 0.7 + this.height * 0.1,
        vx: (Math.random() - 0.5) * 8,
        vy: (Math.random() - 0.5) * 4,
        r: 10 + Math.random() * 8,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.03 + Math.random() * 0.04,
      });
    }

    // ─── 点击汇聚效果 ───
    /** 是否正在播放汇聚动画 */
    this._converging = false;
    /** 汇聚动画进度（0→1） */
    this._convergeProgress = 0;
    /** 汇聚中心坐标 */
    this._convergeX = 0;
    this._convergeY = 0;

    // ─── 宣纸纹理 ───
    this._generatePaperTexture();
  }

  /**
   * 创建一个流动墨纹粒子
   */
  _createFlowParticle() {
    return {
      x: Math.random() * this.width,
      y: Math.random() * this.height,
      r: 20 + Math.random() * 60,
      maxR: 80 + Math.random() * 80,
      speed: 3 + Math.random() * 8,
      alpha: 0.015 + Math.random() * 0.02,
      phase: Math.random() * Math.PI * 2,
    };
  }

  update(dt) {
    this._time += dt;

    // ─── 开场动画更新 ───
    this._updateIntro(dt);

    // ─── 流动背景更新 ───
    this._updateFlowParticles(dt);

    // ─── 墨灵剪影更新 ───
    this._updateSilhouettes(dt);

    // ─── 汇聚动画更新 ───
    if (this._converging) {
      this._convergeProgress += dt * 2.0;
      if (this._convergeProgress >= 1) {
        this._converging = false;
        this._switchToPlay();
        return;
      }
    }

    // ─── 点击开始（开场序列完成后） ───
    if (this._time >= INTRO.tapStart && this.input.justPressed && !this._transitioning && !this._converging) {
      this._converging = true;
      this._convergeProgress = 0;
      this._convergeX = this.input.x;
      this._convergeY = this.input.y;
    }
  }

  /**
   * 开场动画更新——墨滴落下→晕开→标题书写
   */
  _updateIntro(dt) {
    const t = this._time;

    // 阶段1：墨滴落下（0.0~0.5s）
    if (t >= INTRO.dropStart && t < INTRO.dropEnd) {
      const progress = (t - INTRO.dropStart) / (INTRO.dropEnd - INTRO.dropStart);
      // 重力加速缓入
      this._dropY = -20 + (this._dropTargetY + 20) * (progress * progress);
    } else if (t >= INTRO.dropEnd) {
      this._dropY = this._dropTargetY;
    }

    // 阶段2：墨滴晕开（0.5~1.0s）
    if (t >= INTRO.spreadStart && t < INTRO.spreadEnd) {
      const progress = (t - INTRO.spreadStart) / (INTRO.spreadEnd - INTRO.spreadStart);
      this._spreadR = progress * 45;
    } else if (t >= INTRO.spreadEnd) {
      this._spreadR = 45;
    }

    // 阶段3：标题书写（1.0~1.8s）
    if (t >= INTRO.writeStart && t < INTRO.writeEnd) {
      const progress = (t - INTRO.writeStart) / (INTRO.writeEnd - INTRO.writeStart);
      this._writeProgress = 1 - Math.pow(1 - progress, 2);
    } else if (t >= INTRO.writeEnd) {
      this._writeProgress = 1;
    }

    // 阶段4：副标题渐入（1.8~2.3s）
    if (t >= INTRO.subtitleStart) {
      const progress = Math.min((t - INTRO.subtitleStart) / (INTRO.subtitleEnd - INTRO.subtitleStart), 1);
      this._subtitleAlpha = progress;
    }

    // 阶段5：提示出现（2.5s后）
    if (t >= INTRO.tapStart) {
      this._tapAlpha = 1;
    }
  }

  /**
   * 更新流动墨纹粒子
   */
  _updateFlowParticles(dt) {
    for (const p of this._flowParticles) {
      p.r += p.speed * dt;
      if (p.r > p.maxR) {
        Object.assign(p, this._createFlowParticle());
      }
    }
  }

  /**
   * 更新墨灵剪影位置
   */
  _updateSilhouettes(dt) {
    for (const s of this._silhouettes) {
      s.x += s.vx * dt;
      s.y += s.vy * dt + Math.sin(this._time * 1.5 + s.phase) * 0.3;

      if (s.x < -20) s.x = this.width + 20;
      if (s.x > this.width + 20) s.x = -20;
      if (s.y < 0) s.vy = Math.abs(s.vy);
      if (s.y > this.height * 0.85) s.vy = -Math.abs(s.vy);
    }
  }

  /**
   * 切换到PlayScene
   */
  _switchToPlay() {
    if (this._transitioning) return;
    this._transitioning = true;
    import('./PlayScene.js').then(({ PlayScene }) => {
      this.game.sceneManager.change(PlayScene);
    });
  }

  render(ctx) {
    const { width, height } = this.game;

    // 1. 宣纸色背景
    if (this._paperCanvas) {
      ctx.drawImage(this._paperCanvas, 0, 0);
    } else {
      ctx.fillStyle = config.canvas.bgColor;
      ctx.fillRect(0, 0, width, height);
    }

    // 2. 流动墨纹（背景层）
    this._renderFlowInk(ctx);

    // 3. 墨灵剪影（背景层）
    this._renderSilhouettes(ctx);

    // 4. 开场动画（墨滴+晕开+标题）
    this._renderIntro(ctx);

    // 5. 墨师境界（标题下方）
    if (this._subtitleAlpha > 0.5) {
      this._renderRealm(ctx, width);
    }

    // 6. 副标题
    if (this._subtitleAlpha > 0) {
      ctx.save();
      ctx.globalAlpha = this._subtitleAlpha * 0.45;
      ctx.fillStyle = 'rgba(26,26,26,0.6)';
      ctx.font = '13px serif';
      ctx.textAlign = 'center';
      ctx.fillText('以笔唤灵，以墨化境', width / 2, this._dropTargetY + 36);
      ctx.restore();
    }

    // 7. "点此落笔" 提示（带呼吸闪烁）
    if (this._tapAlpha > 0) {
      const blink = 0.4 + Math.sin(this._time * 2.5) * 0.2;
      ctx.save();
      ctx.globalAlpha = this._tapAlpha * blink;
      ctx.fillStyle = 'rgba(26,26,26,0.6)';
      ctx.font = '16px serif';
      ctx.textAlign = 'center';
      ctx.fillText('点此落笔', width / 2, height * 0.6);
      ctx.restore();
    }

    // 8. 汇聚效果（点击后的场景切换动画）
    if (this._converging) {
      this._renderConverge(ctx);
    }
  }

  /**
   * 渲染流动墨纹背景
   */
  _renderFlowInk(ctx) {
    ctx.save();
    for (const p of this._flowParticles) {
      const gradient = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
      gradient.addColorStop(0, `rgba(26,26,26,${p.alpha})`);
      gradient.addColorStop(1, 'rgba(26,26,26,0)');
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /**
   * 渲染墨灵剪影
   */
  _renderSilhouettes(ctx) {
    ctx.save();
    for (const s of this._silhouettes) {
      ctx.globalAlpha = s.alpha;
      ctx.fillStyle = 'rgba(26,26,26,1)';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /**
   * 渲染开场动画——墨滴→晕开→标题书写
   */
  _renderIntro(ctx) {
    const cx = this.width / 2;
    const t = this._time;

    ctx.save();

    // 墨滴（晕开前可见）
    if (t < INTRO.spreadEnd && this._spreadR < 20) {
      const dropR = Math.max(2, 6 * (1 - this._spreadR / 20));
      ctx.fillStyle = 'rgba(26,26,26,0.85)';
      ctx.shadowColor = 'rgba(26,26,26,0.3)';
      ctx.shadowBlur = 4;
      ctx.beginPath();
      ctx.arc(cx, this._dropY, dropR, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }

    // 晕开效果
    if (this._spreadR > 0) {
      const gradient = ctx.createRadialGradient(cx, this._dropTargetY, 0, cx, this._dropTargetY, this._spreadR);
      gradient.addColorStop(0, 'rgba(26,26,26,0.12)');
      gradient.addColorStop(0.7, 'rgba(26,26,26,0.04)');
      gradient.addColorStop(1, 'rgba(26,26,26,0)');
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(cx, this._dropTargetY, this._spreadR, 0, Math.PI * 2);
      ctx.fill();
    }

    // 标题"墨脉"（用clip模拟笔画渐现）
    if (this._writeProgress > 0) {
      ctx.save();

      ctx.font = 'bold 36px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const titleY = this._dropTargetY;

      // clip从左到右逐渐显示
      const titleW = ctx.measureText('墨脉').width;
      const clipX = cx - titleW / 2;
      const clipW = titleW * this._writeProgress;

      ctx.beginPath();
      ctx.rect(clipX, titleY - 24, clipW, 48);
      ctx.clip();

      ctx.fillStyle = 'rgba(26,26,26,0.85)';
      ctx.fillText('墨脉', cx, titleY);

      // 书写末端发光
      if (this._writeProgress < 1) {
        const glowX = clipX + clipW;
        const glowGradient = ctx.createRadialGradient(glowX, titleY, 0, glowX, titleY, 12);
        glowGradient.addColorStop(0, 'rgba(26,26,26,0.3)');
        glowGradient.addColorStop(1, 'rgba(26,26,26,0)');
        ctx.fillStyle = glowGradient;
        ctx.fillRect(glowX - 12, titleY - 12, 24, 24);
      }

      ctx.restore();
    }

    ctx.restore();
  }

  /**
   * 渲染墨师境界名称
   */
  _renderRealm(ctx, width) {
    const realmAlpha = Math.min((this._subtitleAlpha - 0.5) * 2, 1) * 0.4;
    if (realmAlpha <= 0) return;

    ctx.save();
    ctx.globalAlpha = realmAlpha;
    ctx.fillStyle = 'rgba(196,149,58,0.7)';
    ctx.font = '12px serif';
    ctx.textAlign = 'center';
    ctx.fillText(this._realmName, width / 2, this._dropTargetY + 54);
    ctx.restore();
  }

  /**
   * 渲染点击汇聚效果
   */
  _renderConverge(ctx) {
    const p = this._convergeProgress;
    const alpha = 1 - p;

    ctx.save();
    ctx.globalAlpha = alpha;

    const flashR = 20 + p * 100;
    const gradient = ctx.createRadialGradient(
      this._convergeX, this._convergeY, 0,
      this._convergeX, this._convergeY, flashR
    );
    gradient.addColorStop(0, `rgba(26,26,26,${alpha * 0.3})`);
    gradient.addColorStop(1, 'rgba(26,26,26,0)');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(this._convergeX, this._convergeY, flashR, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  /**
   * 生成宣纸纹理（离屏Canvas）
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

  onResize(width, height) {
    this._dropTargetY = height * 0.35;
    this._generatePaperTexture();
  }

  exit() {
    super.exit();
    this._paperCanvas = null;
  }
}
