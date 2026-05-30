/**
 * @module ChallengeManager
 * @description 挑战目标管理器——墨灵祈唤模式的核心驱动
 *              管理一系列从简单到困难的目标，完成后弹出墨灵故事卡片
 * @exports ChallengeManager
 * @dependencies config, constants
 * @status complete
 */

import { config } from '../config.js';
import { SPIRIT_TYPES, SPIRIT_CONFIG, INK_TYPES } from '../constants.js';
import { loadBgImage, drawBgImage } from '../utils/bgImage.js';

/**
 * 挑战目标定义——从简单到困难串联
 * condition: 判定条件类型
 * params: 判定参数
 * story: 完成后的墨灵故事文案
 */
const CHALLENGES = [
  {
    id: 'loop_any',
    title: '初试灵笔',
    desc: '画任意一个回路',
    condition: 'anyLoop',
    params: {},
    story: '墨迹流转，第一只墨灵在笔尖苏醒。你感受到了墨脉的跳动。',
  },
  {
    id: 'loop_three',
    title: '三环聚灵',
    desc: '画出3个回路',
    condition: 'loopCount',
    params: { count: 3 },
    story: '三只墨灵聚在一起，它们开始互相注视，似乎在交流什么。',
  },
  {
    id: 'loop_zhu',
    title: '朱砂唤灵',
    desc: '用朱墨画一个回路',
    condition: 'inkLoop',
    params: { inkType: INK_TYPES.ZHU },
    story: '朱砂入墨，墨灵们被这鲜活的色彩吸引，纷纷靠近。',
  },
  {
    id: 'spirit_rare',
    title: '稀世之灵',
    desc: '唤醒一只★★★稀有墨灵',
    condition: 'rarity',
    params: { rarity: 3 },
    story: '紫气萦绕，一只稀有的墨灵从深邃的墨色中浮现，它的眼睛闪烁着神秘的光芒。',
  },
  {
    id: 'spirit_fusion',
    title: '融合之道',
    desc: '完成一次墨灵融合',
    condition: 'fusion',
    params: {},
    story: '两灵相融，化为新灵。你领悟了墨灵之间更深层的联系。',
  },
  {
    id: 'summon_mofeng',
    title: '凤鸣九天',
    desc: '召唤一只墨凤',
    condition: 'summon',
    params: { spiritType: SPIRIT_TYPES.MOFENG },
    story: '金光冲天，墨凤从墨脉深处振翅而出，它的羽翼划过天际，留下点点金墨。',
  },
  {
    id: 'summon_molong',
    title: '龙脉初现',
    desc: '召唤一只墨龙',
    condition: 'summon',
    params: { spiritType: SPIRIT_TYPES.MOLONG },
    story: '大地颤动，墨龙从深邃的墨脉中缓缓升起，它的眼中映照着千年的墨韵。',
  },
  {
    id: 'nested_loops',
    title: '环中套环',
    desc: '画出一个嵌套回路（回路内套回路）',
    condition: 'nestedLoop',
    params: {},
    story: '环中有环，墨脉在此交汇。你触碰到了空间折叠的奥秘。',
  },
];

export class ChallengeManager {
  constructor() {
    /** 当前挑战索引 */
    this._currentIndex = 0;
    /** 已完成的目标ID集合 */
    this._completed = new Set();
    /** 当前挑战进度数据 */
    this._progress = {
      loopCount: 0,
      fusionCount: 0,
      spawnedTypes: [],
      spawnedRarities: [],
      inkLoopTypes: new Set(),
      hasNestedLoop: false,
    };
    /** 是否正在显示故事卡片 */
    this._showingStory = false;
    /** 故事卡片透明度 */
    this._storyAlpha = 0;
    /** 故事卡片显示计时 */
    this._storyTimer = 0;
    /** 故事卡片持续时间（秒） */
    this._storyDuration = 3.0;
    /** 当前显示的故事文本 */
    this._currentStory = '';
    /** 当前显示的故事标题 */
    this._currentStoryTitle = '';
    /** 是否全部完成 */
    this._allComplete = false;

    // ─── 美化背景图片 ───
    this._bgStoryCard = loadBgImage('./assets/images/bg-story-card.jpg');
    this._bgChallengeBar = loadBgImage('./assets/images/bg-challenge-bar.jpg');
  }

  /**
   * 获取当前挑战目标
   * @returns {object|null}
   */
  getCurrentChallenge() {
    if (this._allComplete || this._currentIndex >= CHALLENGES.length) {
      this._allComplete = true;
      return null;
    }
    return CHALLENGES[this._currentIndex];
  }

  /**
   * 获取所有挑战定义
   * @returns {Array}
   */
  getAllChallenges() {
    return CHALLENGES;
  }

  /**
   * 获取当前挑战索引
   * @returns {number}
   */
  getCurrentIndex() {
    return this._currentIndex;
  }

  /**
   * 获取总挑战数量
   * @returns {number}
   */
  getTotalCount() {
    return CHALLENGES.length;
  }

  /**
   * 是否正在显示故事卡片
   * @returns {boolean}
   */
  isShowingStory() {
    return this._showingStory;
  }

  /**
   * 是否全部完成
   * @returns {boolean}
   */
  isAllComplete() {
    return this._allComplete;
  }

  /**
   * 记录回路闭合事件
   * @param {string} inkType - 回路使用的墨色
   */
  onLoopDetected(inkType) {
    this._progress.loopCount++;
    this._progress.inkLoopTypes.add(inkType);
    this._checkCondition();
  }

  /**
   * 记录墨灵诞生事件
   * @param {string} spiritType - 墨灵类型
   */
  onSpiritBorn(spiritType) {
    this._progress.spawnedTypes.push(spiritType);
    const rarity = SPIRIT_CONFIG[spiritType] ? SPIRIT_CONFIG[spiritType].rarity : 1;
    this._progress.spawnedRarities.push(rarity);
    this._checkCondition();
  }

  /**
   * 记录融合事件
   */
  onFusion() {
    this._progress.fusionCount++;
    this._checkCondition();
  }

  /**
   * 记录嵌套回路事件
   */
  onNestedLoop() {
    this._progress.hasNestedLoop = true;
    this._checkCondition();
  }

  /**
   * 检查当前挑战是否完成
   */
  _checkCondition() {
    if (this._allComplete) return;
    const challenge = this.getCurrentChallenge();
    if (!challenge) return;

    let met = false;

    switch (challenge.condition) {
      case 'anyLoop':
        met = this._progress.loopCount >= 1;
        break;
      case 'loopCount':
        met = this._progress.loopCount >= challenge.params.count;
        break;
      case 'inkLoop':
        met = this._progress.inkLoopTypes.has(challenge.params.inkType);
        break;
      case 'rarity':
        met = this._progress.spawnedRarities.includes(challenge.params.rarity);
        break;
      case 'fusion':
        met = this._progress.fusionCount >= 1;
        break;
      case 'summon':
        met = this._progress.spawnedTypes.includes(challenge.params.spiritType);
        break;
      case 'nestedLoop':
        met = this._progress.hasNestedLoop;
        break;
    }

    if (met) {
      this._completeChallenge(challenge);
    }
  }

  /**
   * 完成当前挑战
   * @param {object} challenge
   */
  _completeChallenge(challenge) {
    this._completed.add(challenge.id);
    this._showingStory = true;
    this._storyAlpha = 0;
    this._storyTimer = 0;
    this._currentStory = challenge.story;
    this._currentStoryTitle = challenge.title;

    // 延迟推进到下一个挑战
    this._currentIndex++;
    if (this._currentIndex >= CHALLENGES.length) {
      this._allComplete = true;
    }
  }

  /**
   * 每帧更新
   * @param {number} dt
   */
  update(dt) {
    if (this._showingStory) {
      this._storyTimer += dt;

      // 淡入
      if (this._storyTimer < 0.5) {
        this._storyAlpha = this._storyTimer / 0.5;
      }
      // 停留
      else if (this._storyTimer < this._storyDuration - 0.5) {
        this._storyAlpha = 1;
      }
      // 淡出
      else if (this._storyTimer < this._storyDuration) {
        this._storyAlpha = 1 - (this._storyTimer - (this._storyDuration - 0.5)) / 0.5;
      }
      // 结束
      else {
        this._showingStory = false;
        this._storyAlpha = 0;
      }
    }
  }

  /**
   * 渲染挑战目标面板（顶部）
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} width - 画布宽度
   * @param {number} offsetY - Y偏移（栖息地或画布顶部之下）
   */
  renderPanel(ctx, width, offsetY) {
    const challenge = this.getCurrentChallenge();
    const cfg = config.modeConfig.challenge;

    // ─── 背景面板 ───
    ctx.save();
    ctx.fillStyle = cfg.panelBg;
    const panelH = cfg.panelHeight;
    ctx.fillRect(0, offsetY, width, panelH);

    // 美化：任务卷轴条背景
    drawBgImage(ctx, this._bgChallengeBar, 0, offsetY, width, panelH, 0.5);

    if (this._allComplete) {
      // 全部完成
      ctx.fillStyle = '#FFD700';
      ctx.font = 'bold 16px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('所有祈唤已完成', width / 2, offsetY + panelH / 2 - 8);

      ctx.fillStyle = 'rgba(245,240,232,0.5)';
      ctx.font = '12px serif';
      ctx.fillText(`已完成 ${CHALLENGES.length}/${CHALLENGES.length}`, width / 2, offsetY + panelH / 2 + 12);
    } else if (challenge) {
      // ─── 进度条 ───
      const progressY = offsetY + 8;
      const progressH = 3;
      const progressW = width - 40;
      const progressX = 20;

      ctx.fillStyle = 'rgba(245,240,232,0.15)';
      ctx.fillRect(progressX, progressY, progressW, progressH);
      ctx.fillStyle = 'rgba(255,215,0,0.6)';
      ctx.fillRect(progressX, progressY, progressW * (this._currentIndex / CHALLENGES.length), progressH);

      // ─── 目标标题 ───
      ctx.fillStyle = 'rgba(245,240,232,0.9)';
      ctx.font = 'bold 15px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(challenge.title, width / 2, offsetY + panelH / 2 - 8);

      // ─── 目标描述 ───
      ctx.fillStyle = 'rgba(245,240,232,0.55)';
      ctx.font = '12px serif';
      ctx.fillText(challenge.desc, width / 2, offsetY + panelH / 2 + 12);
    }

    ctx.restore();
  }

  /**
   * 渲染故事卡片（全屏覆盖）
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} width
   * @param {number} height
   */
  renderStoryCard(ctx, width, height) {
    if (!this._showingStory || this._storyAlpha <= 0) return;

    ctx.save();
    ctx.globalAlpha = this._storyAlpha;

    // 半透明黑色背景
    ctx.fillStyle = `rgba(26,26,26,${this._storyAlpha * 0.7})`;
    ctx.fillRect(0, 0, width, height);

    // 故事卡片区域
    const cardW = width * 0.8;
    const cardH = 160;
    const cardX = (width - cardW) / 2;
    const cardY = (height - cardH) / 2 - 40;

    // 卡片背景
    ctx.fillStyle = 'rgba(245,240,232,0.95)';
    ctx.beginPath();
    ctx.moveTo(cardX + 12, cardY);
    ctx.lineTo(cardX + cardW - 12, cardY);
    ctx.arcTo(cardX + cardW, cardY, cardX + cardW, cardY + 12, 12);
    ctx.arcTo(cardX + cardW, cardY + cardH, cardX + cardW - 12, cardY + cardH, 12);
    ctx.lineTo(cardX + 12, cardY + cardH);
    ctx.arcTo(cardX, cardY + cardH, cardX, cardY + cardH - 12, 12);
    ctx.arcTo(cardX, cardY, cardX + 12, cardY, 12);
    ctx.closePath();
    ctx.fill();

    // 美化：古卷书法纸卡片背景
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cardX + 12, cardY);
    ctx.lineTo(cardX + cardW - 12, cardY);
    ctx.arcTo(cardX + cardW, cardY, cardX + cardW, cardY + 12, 12);
    ctx.arcTo(cardX + cardW, cardY + cardH, cardX + cardW - 12, cardY + cardH, 12);
    ctx.lineTo(cardX + 12, cardY + cardH);
    ctx.arcTo(cardX, cardY + cardH, cardX, cardY + cardH - 12, 12);
    ctx.arcTo(cardX, cardY, cardX + 12, cardY, 12);
    ctx.clip();
    drawBgImage(ctx, this._bgStoryCard, cardX, cardY, cardW, cardH, 0.6);
    ctx.restore();

    // 装饰线
    ctx.strokeStyle = 'rgba(196,149,58,0.4)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // 标题
    ctx.fillStyle = 'rgba(26,26,26,0.85)';
    ctx.font = 'bold 16px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(this._currentStoryTitle, width / 2, cardY + 30);

    // 分隔线
    ctx.strokeStyle = 'rgba(196,149,58,0.3)';
    ctx.beginPath();
    ctx.moveTo(cardX + 30, cardY + 48);
    ctx.lineTo(cardX + cardW - 30, cardY + 48);
    ctx.stroke();

    // 故事文字
    ctx.fillStyle = 'rgba(26,26,26,0.7)';
    ctx.font = '13px serif';
    // 自动换行
    this._wrapText(ctx, this._currentStory, width / 2, cardY + 70, cardW - 50, 20);

    ctx.restore();
  }

  /**
   * 自动换行绘制文字
   */
  _wrapText(ctx, text, x, y, maxWidth, lineHeight) {
    let line = '';
    let lineY = y;

    for (let i = 0; i < text.length; i++) {
      const testLine = line + text[i];
      const metrics = ctx.measureText(testLine);
      if (metrics.width > maxWidth && line.length > 0) {
        ctx.fillText(line, x, lineY);
        line = text[i];
        lineY += lineHeight;
      } else {
        line = testLine;
      }
    }
    ctx.fillText(line, x, lineY);
  }

  /** 清理 */
  clear() {
    this._completed.clear();
    this._progress = {
      loopCount: 0,
      fusionCount: 0,
      spawnedTypes: [],
      spawnedRarities: [],
      inkLoopTypes: new Set(),
      hasNestedLoop: false,
    };
    this._currentIndex = 0;
    this._showingStory = false;
    this._allComplete = false;
  }
}
