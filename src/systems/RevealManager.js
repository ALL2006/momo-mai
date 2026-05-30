/**
 * @module RevealManager
 * @description 渐进揭示管理器——控制UI元素的分阶段显示
 *              解决"一眼看到全部"的核心问题：所有UI不再同时出现
 *              揭示顺序：纯画布 → 墨色栏（首笔） → 分数HUD（首笔完成） → 图鉴+完成按钮（首回路）
 *              每个阶段有独立的动画过渡
 * @exports RevealManager
 * @dependencies REVEAL_STAGES, config
 * @status complete
 */

import { REVEAL_STAGES } from '../constants.js';
import { config } from '../config.js';

/** 揭示阶段顺序（控制揭示的先后关系） */
const STAGE_ORDER = [
  REVEAL_STAGES.IMMERSION,
  REVEAL_STAGES.INK_BAR,
  REVEAL_STAGES.SCORE_HUD,
  REVEAL_STAGES.GUIDE_FINISH,
];

export class RevealManager {
  constructor() {
    /**
     * 已揭示的阶段集合
     * @type {Set<string>}
     */
    this._revealed = new Set();

    /**
     * 各阶段的揭示动画进度（0→1）
     * @type {Map<string, number>}
     */
    this._animProgress = new Map();

    /**
     * 各阶段的回调（揭示时触发）
     * @type {Map<string, Function>}
     */
    this._callbacks = new Map();

    /**
     * 引导文字状态
     * @type {{ visible:boolean, alpha:number, text:string }}
     */
    this._guideText = {
      visible: true,
      alpha: 1,
      text: '在宣纸上画出你的第一笔',
    };

    /**
     * 墨色栏滑入偏移（从底部往上，初始值=完全隐藏）
     * 正值=隐藏（向下偏移），0=完全显示
     * @type {number}
     */
    this._inkBarSlideOffset = 60;

    /**
     * 分数HUD淡入透明度
     * @type {number}
     */
    this._scoreHudAlpha = 0;

    /**
     * 按钮（图鉴+完成）弹出缩放
     * @type {number}
     */
    this._buttonScale = 0;
  }

  /**
   * 注册阶段揭示回调
   * @param {string} stage - REVEAL_STAGES枚举值
   * @param {Function} callback - 揭示时调用的函数
   */
  onReveal(stage, callback) {
    this._callbacks.set(stage, callback);
  }

  /**
   * 手动触发某个阶段的揭示
   * 如果该阶段已经揭示过，则忽略
   * @param {string} stage - REVEAL_STAGES枚举值
   */
  reveal(stage) {
    if (this._revealed.has(stage)) return;

    this._revealed.add(stage);
    this._animProgress.set(stage, 0);

    // 触发回调
    const cb = this._callbacks.get(stage);
    if (cb) cb();

    // 更新引导文字
    this._updateGuideText(stage);
  }

  /**
   * 检查某个阶段是否已揭示
   * @param {string} stage
   * @returns {boolean}
   */
  isRevealed(stage) {
    return this._revealed.has(stage);
  }

  /**
   * 获取阶段揭示动画进度（0→1）
   * @param {string} stage
   * @returns {number}
   */
  getProgress(stage) {
    return this._animProgress.get(stage) || (this._revealed.has(stage) ? 1 : 0);
  }

  /**
   * 获取墨色栏滑入偏移量（0=完全显示，正值=向下隐藏）
   * @returns {number}
   */
  get inkBarSlideOffset() {
    return this._inkBarSlideOffset;
  }

  /**
   * 获取分数HUD透明度
   * @returns {number}
   */
  get scoreHudAlpha() {
    return this._scoreHudAlpha;
  }

  /**
   * 获取按钮弹出缩放
   * @returns {number}
   */
  get buttonScale() {
    return this._buttonScale;
  }

  /**
   * 获取引导文字状态
   * @returns {{ visible:boolean, alpha:number, text:string }}
   */
  get guideText() {
    return this._guideText;
  }

  /**
   * 每帧更新——推进各阶段的动画进度
   * @param {number} dt
   */
  update(dt) {
    // 更新已揭示阶段的动画进度
    for (const [stage, progress] of this._animProgress.entries()) {
      if (progress < 1) {
        // 不同阶段使用不同的动画速度
        let speed;
        switch (stage) {
          case REVEAL_STAGES.INK_BAR:
            speed = 1 / config.reveal.inkBarSlideDuration;
            break;
          case REVEAL_STAGES.SCORE_HUD:
            speed = 1 / config.reveal.scoreFadeInDuration;
            break;
          case REVEAL_STAGES.GUIDE_FINISH:
            speed = 1 / config.reveal.buttonPopDuration;
            break;
          default:
            speed = 3.0; // 默认快速度
        }
        const newProgress = Math.min(1, progress + dt * speed);
        this._animProgress.set(stage, newProgress);
      }
    }

    // 更新墨色栏滑入偏移（使用 INK_BAR 阶段进度）
    const inkBarProgress = this.getProgress(REVEAL_STAGES.INK_BAR);
    // 缓出曲线：快滑入，末尾减速
    const easedProgress = 1 - Math.pow(1 - inkBarProgress, 3);
    this._inkBarSlideOffset = 60 * (1 - easedProgress);

    // 更新分数HUD透明度
    const scoreProgress = this.getProgress(REVEAL_STAGES.SCORE_HUD);
    this._scoreHudAlpha = scoreProgress;

    // 更新按钮弹出缩放（弹性效果）
    const btnProgress = this.getProgress(REVEAL_STAGES.GUIDE_FINISH);
    if (btnProgress < 1) {
      // 弹性缓出：overshoot → settle
      const t = btnProgress;
      if (t < 0.6) {
        // 快速放大
        this._buttonScale = (t / 0.6) * 1.2;
      } else if (t < 0.8) {
        // 回弹缩小
        this._buttonScale = 1.2 - ((t - 0.6) / 0.2) * 0.3;
      } else {
        // 恢复到1.0
        this._buttonScale = 0.9 + ((t - 0.8) / 0.2) * 0.1;
      }
    } else {
      this._buttonScale = 1;
    }

    // 引导文字淡出逻辑
    if (this._revealed.has(REVEAL_STAGES.INK_BAR) && this._guideText.visible) {
      // 墨色栏出现后引导文字开始淡出
      this._guideText.alpha -= dt * 1.5;
      if (this._guideText.alpha <= 0) {
        this._guideText.alpha = 0;
        this._guideText.visible = false;
      }
    }
  }

  /**
   * 更新引导文字内容（根据当前阶段）
   * @param {string} stage - 刚揭示的阶段
   */
  _updateGuideText(stage) {
    switch (stage) {
      case REVEAL_STAGES.IMMERSION:
        this._guideText.text = '在宣纸上画出你的第一笔';
        break;
      case REVEAL_STAGES.INK_BAR:
        // 引导文字即将消失，不需要更新
        break;
      default:
        break;
    }
  }

  /**
   * 渲染引导文字（在UI层，宣纸背景之上，其他UI之下）
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} width
   * @param {number} height
   */
  renderGuideText(ctx, width, height) {
    if (!this._guideText.visible || this._guideText.alpha <= 0) return;

    ctx.save();
    ctx.globalAlpha = this._guideText.alpha * 0.45;

    ctx.fillStyle = 'rgba(26,26,26,0.7)';
    ctx.font = '16px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(this._guideText.text, width / 2, height * 0.45);

    ctx.restore();
  }

  /** 重置所有状态（新游戏时调用） */
  reset() {
    this._revealed.clear();
    this._animProgress.clear();
    this._inkBarSlideOffset = 60;
    this._scoreHudAlpha = 0;
    this._buttonScale = 0;
    this._guideText = {
      visible: true,
      alpha: 1,
      text: '在宣纸上画出你的第一笔',
    };
  }
}
