/**
 * @module MenuScene
 * @description 开始菜单——深度重设计版：
 *              开场序列：墨滴落下→晕开→毛笔书写标题→副标题渐入→提示出现（≤3秒）
 *              背景：缓慢流动的淡墨纹理 + 半透明墨灵剪影游荡
 *              墨师境界：标题下方显示当前境界名称
 *              点击标题→模式选择面板→选择模式→进入对应场景
 *              右下角画卷档案按钮→存档面板
 *              底部展示跨局墨脉长卷
 * @exports MenuScene
 * @dependencies Scene, PlayScene, FixedPlayScene, ChallengeScene, ZenScene, config, store, constants
 * @status complete
 */

import { Scene } from '../core/Scene.js';
import { config } from '../config.js';
import { INK_CONFIG, INK_TYPES } from '../constants.js';
import { store } from '../store.js';
import { SaveManager } from '../systems/SaveManager.js';
import { InkScroll } from '../effects/InkScroll.js';
import { loadBgImage, drawBgImage } from '../utils/bgImage.js';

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

/** 模式卡片布局参数 */
const CARD_LAYOUT = {
  height: 72,
  gap: 10,
  paddingX: 28,
  radius: 12,
  bgColor: 'rgba(245,240,232,0.6)',
  borderColor: 'rgba(26,26,26,0.12)',
  activeBorderColor: 'rgba(196,149,58,0.6)',
  activeBgColor: 'rgba(245,240,232,0.85)',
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

    // ─── 美化背景图片 ───
    this._bgMenuPaper = loadBgImage('./assets/images/bg-menu-paper.jpg');
    this._bgModeCard = loadBgImage('./assets/images/bg-mode-card.jpg');
    this._bgArchive = loadBgImage('./assets/images/bg-archive.jpg');

    // ─── 模式选择状态 ───
    /** 是否显示模式选择面板 */
    this._showModeSelect = false;
    /** 面板淡入进度 */
    this._panelAlpha = 0;
    /** 选中的模式ID */
    this._selectedMode = null;
    /** 卡片点击动画 */
    this._cardTapAnim = null;

    // ─── 画卷档案按钮 ───
    this._archiveBtnArea = null;
    this._showArchivePanel = false;

    // ─── 跨局长卷（菜单底部展示） ───
    this._totalScroll = new InkScroll();
    const totalSegments = store.getTotalScrollSegments();
    if (totalSegments.length > 0) {
      this._totalScroll.setTotalData(totalSegments);
    }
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

    // ─── 模式选择面板淡入 ───
    if (this._showModeSelect && this._panelAlpha < 1) {
      this._panelAlpha = Math.min(1, this._panelAlpha + dt * 3);
    }

    // ─── 卡片点击动画 ───
    if (this._cardTapAnim) {
      this._cardTapAnim.progress += dt * 4;
      if (this._cardTapAnim.progress >= 1) {
        this._cardTapAnim = null;
      }
    }

    // ─── 汇聚动画更新 ───
    if (this._converging) {
      this._convergeProgress += dt * 2.0;
      if (this._convergeProgress >= 1) {
        this._converging = false;
        this._switchToMode();
        return;
      }
    }

    // ─── 点击事件（开场序列完成后） ───
    if (this._time >= INTRO.tapStart && this.input.justPressed && !this._transitioning && !this._converging) {
      // 先检查是否点击了画卷档案按钮
      if (this._archiveBtnArea && this._hitTest(this.input.x, this.input.y, this._archiveBtnArea)) {
        this._showArchivePanel = !this._showArchivePanel;
      } else if (this._showArchivePanel) {
        // 点击面板外部关闭
        this._showArchivePanel = false;
      } else if (this._showModeSelect) {
        // 检测模式卡片点击
        this._handleCardClick(this.input.x, this.input.y);
      } else {
        // 第一次点击：显示模式选择面板
        this._showModeSelect = true;
      }
    }

    // ─── 长卷更新 ───
    this._totalScroll.update(dt);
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
   * 处理模式卡片点击
   */
  _handleCardClick(x, y) {
    const modes = config.modeConfig.modes;
    const startY = this._getModePanelStartY();

    for (let i = 0; i < modes.length; i++) {
      const cardY = startY + i * (CARD_LAYOUT.height + CARD_LAYOUT.gap);
      const cardX = CARD_LAYOUT.paddingX;
      const cardW = this.width - CARD_LAYOUT.paddingX * 2;

      if (x >= cardX && x <= cardX + cardW && y >= cardY && y <= cardY + CARD_LAYOUT.height) {
        this._selectedMode = modes[i].id;
        this._cardTapAnim = { index: i, progress: 0 };

        // 触发汇聚动画然后切换
        this._converging = true;
        this._convergeProgress = 0;
        this._convergeX = x;
        this._convergeY = y;
        break;
      }
    }
  }

  /**
   * 获取模式面板起始Y坐标
   */
  _getModePanelStartY() {
    const modes = config.modeConfig.modes;
    const totalH = modes.length * CARD_LAYOUT.height + (modes.length - 1) * CARD_LAYOUT.gap;
    return this.height * 0.42 - totalH / 2 + totalH / 2 + 30;
  }

  /**
   * 根据选择的模式切换到对应场景
   */
  _switchToMode() {
    if (this._transitioning) return;
    this._transitioning = true;

    const mode = this._selectedMode || 'free';

    switch (mode) {
      case 'fixed':
        import('./FixedPlayScene.js').then(({ FixedPlayScene }) => {
          this.game.sceneManager.change(FixedPlayScene);
        });
        break;
      case 'challenge':
        import('./ChallengeScene.js').then(({ ChallengeScene }) => {
          this.game.sceneManager.change(ChallengeScene);
        });
        break;
      case 'zen':
        import('./ZenScene.js').then(({ ZenScene }) => {
          this.game.sceneManager.change(ZenScene);
        });
        break;
      case 'free':
      default:
        import('./PlayScene.js').then(({ PlayScene }) => {
          this.game.sceneManager.change(PlayScene);
        });
        break;
    }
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

    // 1.5 美化：带墨迹的宣纸背景叠加
    drawBgImage(ctx, this._bgMenuPaper, 0, 0, width, height, 0.25);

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

    // 7. "选择你的墨路" 提示（带呼吸闪烁，未显示模式面板时）
    if (this._tapAlpha > 0 && !this._showModeSelect) {
      const blink = 0.4 + Math.sin(this._time * 2.5) * 0.2;
      ctx.save();
      ctx.globalAlpha = this._tapAlpha * blink;
      ctx.fillStyle = 'rgba(26,26,26,0.6)';
      ctx.font = '16px serif';
      ctx.textAlign = 'center';
      ctx.fillText('点此落笔', width / 2, height * 0.55);
      ctx.restore();
    }

    // 8. 模式选择面板
    if (this._showModeSelect) {
      this._renderModeSelect(ctx, width, height);
    }

    // 9. 汇聚效果（点击后的场景切换动画）
    if (this._converging) {
      this._renderConverge(ctx);
    }

    // 10. 画卷档案按钮（开场完成后显示）
    if (this._tapAlpha > 0 && !this._converging) {
      this._renderArchiveButton(ctx, width, height);
    }

    // 11. 墨脉旅程提示（菜单底部，简洁文字替代粗糙进度条）
    if (this._subtitleAlpha > 0.5 && !this._converging) {
      this._renderJourneyHint(ctx, width, height);
    }

    // 12. 存档面板（点击按钮后弹出）
    if (this._showArchivePanel) {
      this._renderArchivePanel(ctx, width, height);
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
   * 渲染模式选择面板
   */
  _renderModeSelect(ctx, width, height) {
    ctx.save();
    ctx.globalAlpha = this._panelAlpha;

    const modes = config.modeConfig.modes;
    const startY = this._getModePanelStartY();

    // ─── 面板标题 ───
    ctx.fillStyle = 'rgba(26,26,26,0.6)';
    ctx.font = '14px serif';
    ctx.textAlign = 'center';
    ctx.fillText('选择你的墨路', width / 2, startY - 16);

    // ─── 渲染每个模式卡片 ───
    for (let i = 0; i < modes.length; i++) {
      const mode = modes[i];
      const cardY = startY + i * (CARD_LAYOUT.height + CARD_LAYOUT.gap);
      const cardX = CARD_LAYOUT.paddingX;
      const cardW = width - CARD_LAYOUT.paddingX * 2;
      const cardH = CARD_LAYOUT.height;

      const isSelected = this._selectedMode === mode.id;
      const isTapping = this._cardTapAnim && this._cardTapAnim.index === i;

      // 点击缩放效果
      let scale = 1;
      if (isTapping) {
        const p = this._cardTapAnim.progress;
        scale = p < 0.3 ? 1 - p * 0.1 : 0.97 + (p - 0.3) * 0.03 / 0.7;
      }

      ctx.save();
      if (scale < 1) {
        const cardCX = cardX + cardW / 2;
        const cardCY = cardY + cardH / 2;
        ctx.translate(cardCX, cardCY);
        ctx.scale(scale, scale);
        ctx.translate(-cardCX, -cardCY);
      }

      // 卡片背景
      ctx.fillStyle = isSelected ? CARD_LAYOUT.activeBgColor : CARD_LAYOUT.bgColor;
      ctx.beginPath();
      this._roundedRect(ctx, cardX, cardY, cardW, cardH, CARD_LAYOUT.radius);
      ctx.fill();

      // 美化：水墨竹兰纹卡片背景
      if (!isSelected) {
        ctx.save();
        ctx.beginPath();
        this._roundedRect(ctx, cardX, cardY, cardW, cardH, CARD_LAYOUT.radius);
        ctx.clip();
        drawBgImage(ctx, this._bgModeCard, cardX, cardY, cardW, cardH, 0.3);
        ctx.restore();
      }

      // 卡片边框
      ctx.strokeStyle = isSelected ? CARD_LAYOUT.activeBorderColor : CARD_LAYOUT.borderColor;
      ctx.lineWidth = isSelected ? 2 : 1;
      ctx.beginPath();
      this._roundedRect(ctx, cardX, cardY, cardW, cardH, CARD_LAYOUT.radius);
      ctx.stroke();

      // 图标
      ctx.fillStyle = 'rgba(26,26,26,0.7)';
      ctx.font = '24px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(mode.icon, cardX + 32, cardY + cardH / 2);

      // 模式名称
      ctx.fillStyle = 'rgba(26,26,26,0.85)';
      ctx.font = 'bold 15px serif';
      ctx.textAlign = 'left';
      ctx.fillText(mode.name, cardX + 58, cardY + cardH / 2 - 10);

      // 模式描述
      ctx.fillStyle = 'rgba(26,26,26,0.45)';
      ctx.font = '11px serif';
      ctx.fillText(mode.desc, cardX + 58, cardY + cardH / 2 + 12);

      ctx.restore();
    }

    ctx.restore();
  }

  /**
   * 绘制圆角矩形路径
   */
  _roundedRect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.arcTo(x + w, y, x + w, y + r, r);
    ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
    ctx.lineTo(x + r, y + h);
    ctx.arcTo(x, y + h, x, y + h - r, r);
    ctx.arcTo(x, y, x + r, y, r);
    ctx.closePath();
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
   * 渲染画卷档案按钮（最小化按钮，右下角）
   */
  _renderArchiveButton(ctx, width, height) {
    const btnW = 72;
    const btnH = 26;
    const btnX = width - btnW - 12;
    const btnY = height - btnH - 16;
    const btnR = 13;

    this._archiveBtnArea = { x: btnX, y: btnY, w: btnW, h: btnH };

    ctx.save();
    ctx.globalAlpha = 0.5 + Math.sin(this._time * 1.5) * 0.1;

    ctx.fillStyle = 'rgba(26,26,26,0.15)';
    ctx.beginPath();
    ctx.moveTo(btnX + btnR, btnY);
    ctx.lineTo(btnX + btnW - btnR, btnY);
    ctx.arcTo(btnX + btnW, btnY, btnX + btnW, btnY + btnR, btnR);
    ctx.arcTo(btnX + btnW, btnY + btnH, btnX + btnW - btnR, btnY + btnH, btnR);
    ctx.lineTo(btnX + btnR, btnY + btnH);
    ctx.arcTo(btnX, btnY + btnH, btnX, btnY + btnR, btnR);
    ctx.arcTo(btnX, btnY, btnX + btnR, btnY, btnR);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(26,26,26,0.5)';
    ctx.font = '11px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('画卷档案', btnX + btnW / 2, btnY + btnH / 2);

    ctx.restore();
  }

  /**
   * 渲染墨脉旅程提示（简洁文字，替代粗糙进度条）
   */
  _renderJourneyHint(ctx, width, height) {
    const totalGames = store.get('narrative.gamesPlayed') || 0;
    if (totalGames <= 0) return;

    const alpha = Math.min((this._subtitleAlpha - 0.5) * 2, 1) * 0.4;
    if (alpha <= 0) return;

    ctx.save();
    ctx.globalAlpha = alpha;

    // 细线装饰
    const lineW = width * 0.25;
    ctx.strokeStyle = 'rgba(196,149,58,0.15)';
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(width / 2 - lineW, height * 0.67);
    ctx.lineTo(width / 2 + lineW, height * 0.67);
    ctx.stroke();

    // 文字
    ctx.fillStyle = 'rgba(26,26,26,0.3)';
    ctx.font = '10px serif';
    ctx.textAlign = 'center';
    ctx.fillText(`墨脉旅程 · 已历 ${totalGames} 局`, width / 2, height * 0.70);

    ctx.restore();
  }

  /**
   * 渲染存档面板（简单卡片列表）
   */
  _renderArchivePanel(ctx, width, height) {
    ctx.save();

    // 半透明遮罩
    ctx.fillStyle = 'rgba(245,240,232,0.85)';
    ctx.fillRect(0, 0, width, height);

    // 美化：古籍书页背景
    drawBgImage(ctx, this._bgArchive, 0, 0, width, height, 0.4);

    // 面板标题
    ctx.fillStyle = 'rgba(26,26,26,0.85)';
    ctx.font = 'bold 20px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('画卷档案', width / 2, height * 0.10);

    // 关闭提示
    ctx.fillStyle = 'rgba(26,26,26,0.4)';
    ctx.font = '12px serif';
    ctx.fillText('点击空白处关闭', width / 2, height * 0.16);

    const saves = SaveManager.listSaves();
    const cardH = 70;
    const cardW = width * 0.78;
    const cardX = (width - cardW) / 2;
    const startY = height * 0.22;
    const gap = 10;

    if (saves.length === 0) {
      ctx.fillStyle = 'rgba(26,26,26,0.4)';
      ctx.font = '14px serif';
      ctx.fillText('尚无存档', width / 2, height * 0.35);
      ctx.font = '11px serif';
      ctx.fillText('完成第一局后自动保存', width / 2, height * 0.40);
    } else {
      for (let i = 0; i < saves.length; i++) {
        const save = saves[i];
        const summary = SaveManager.getSaveSummary(save);
        const cy = startY + i * (cardH + gap);

        // 卡片背景
        ctx.fillStyle = 'rgba(26,26,26,0.04)';
        ctx.beginPath();
        const r = 10;
        ctx.moveTo(cardX + r, cy);
        ctx.lineTo(cardX + cardW - r, cy);
        ctx.arcTo(cardX + cardW, cy, cardX + cardW, cy + r, r);
        ctx.arcTo(cardX + cardW, cy + cardH, cardX + cardW - r, cy + cardH, r);
        ctx.lineTo(cardX + r, cy + cardH);
        ctx.arcTo(cardX, cy + cardH, cardX, cy + cardH - r, r);
        ctx.arcTo(cardX, cy, cardX + r, cy, r);
        ctx.closePath();
        ctx.fill();

        // 存档名称
        ctx.fillStyle = 'rgba(26,26,26,0.8)';
        ctx.font = 'bold 14px serif';
        ctx.textAlign = 'left';
        ctx.fillText(summary.name, cardX + 14, cy + 20);

        // 统计信息
        ctx.fillStyle = 'rgba(26,26,26,0.5)';
        ctx.font = '10px serif';
        ctx.fillText(
          `${summary.gamesPlayed}局 · ${summary.spiritCount}灵 · ${SaveManager.formatTime(summary.lastPlayed)}`,
          cardX + 14, cy + 40
        );

        // 评级标记
        if (summary.sGradeCount > 0) {
          ctx.fillStyle = 'rgba(255,215,0,0.7)';
          ctx.font = '10px serif';
          ctx.textAlign = 'right';
          ctx.fillText(`S×${summary.sGradeCount}`, cardX + cardW - 14, cy + 20);
        }

        // 图鉴进度
        ctx.fillStyle = 'rgba(26,26,26,0.4)';
        ctx.font = '10px serif';
        ctx.textAlign = 'right';
        ctx.fillText(`${summary.discoveredCount}/15`, cardX + cardW - 14, cy + 40);

        // 墨灵进度条
        const barW = cardW - 28;
        const barH = 3;
        const barX = cardX + 14;
        const barY = cy + cardH - 14;
        ctx.fillStyle = 'rgba(26,26,26,0.08)';
        ctx.fillRect(barX, barY, barW, barH);
        ctx.fillStyle = 'rgba(196,149,58,0.5)';
        ctx.fillRect(barX, barY, barW * (summary.discoveredCount / 15), barH);
      }
    }

    ctx.restore();
  }

  /**
   * 矩形区域点击检测
   */
  _hitTest(x, y, area) {
    return x >= area.x && x <= area.x + area.w &&
           y >= area.y && y <= area.y + area.h;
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
    if (this._totalScroll) {
      this._totalScroll.clear();
      this._totalScroll = null;
    }
  }
}
