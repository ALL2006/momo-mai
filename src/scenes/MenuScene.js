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

/** 执笔秘籍章节内容（结构化，供Canvas渲染） */
const GUIDE_SECTIONS = [
  {
    title: '壹·墨脉世界',
    blocks: [
      { type: 'text', content: '墨脉是一片由笔墨构成的生灵世界。' },
      { type: 'text', content: '你执笔于宣纸之上，画下笔画——笔画首尾相连，便形成经脉。灵气在经脉中流转不息。当两条经脉交汇，交汇之处便会诞生一种生灵——墨灵。' },
      { type: 'text', content: '墨灵不是画出来的，而是经脉交汇后自然生成的。你只管画，灵气自会感应。' },
      { type: 'text', content: '每一种墨灵有不同的性情：有的温顺如墨鱼，只在近处游荡；有的灵动如墨蝶，翩翩远去；有的沉静如墨龟，缓缓呼吸；更有传说中的墨龙，若你能画出嵌套回路——回路之内再套回路——便有机会唤醒它。' },
      { type: 'text', content: '你的每一次落笔，都在书写一卷只属于你的修行长卷。', style: 'emphasis' },
    ],
  },
  {
    title: '贰·自在墨绘',
    subtitle: '无限画布，随心而画',
    blocks: [
      { type: 'heading', content: '第一课：画经脉' },
      { type: 'text', content: '在宣纸上按住并滑动手指，便是在画经脉。松手后，笔画会缓缓淡去——但若你的笔画首尾相连，便会形成一条闭合回路。' },
      { type: 'text', content: '回路一旦闭合，灵气便在其中流转。你会看到墨滴沿着经脉脉动，如心跳一般。' },

      { type: 'heading', content: '第二课：唤醒墨灵' },
      { type: 'text', content: '回路交汇之处，墨灵自生。两条经脉的交叉点，就是墨灵诞生的温床。' },
      { type: 'text', content: '共有15种墨灵，4个稀有度（★至★★★★）。最稀有的墨龙（★★★★），需要金墨+嵌套回路才能唤醒，千载难逢。' },
      { type: 'list', items: [
        '墨鱼（★）— 任意圆形回路',
        '墨蛇（★）— 长条形回路',
        '墨蝶（★★）— 三角形回路',
        '墨鹿（★）— 赭墨+圆形回路',
        '墨熊（★★）— 赭墨+小回路',
        '墨雀（★★）— 朱墨+圆形回路',
        '墨狐（★★）— 朱墨+有尖角',
        '墨鹤（★★）— 碧墨+长宽比>2.5',
        '墨蛙（★）— 碧墨+圆形回路',
        '墨龟（★★）— 青墨+圆形回路',
        '墨鲸（★★）— 青墨+大回路',
        '墨蛛（★★★）— 紫墨+节点>=5',
        '墨蝠（★★★）— 紫墨+嵌套回路',
        '墨凤（★★★）— 金墨+大回路',
        '墨龙（★★★★）— 金墨+嵌套回路',
      ]},

      { type: 'heading', content: '第三课：融合之道' },
      { type: 'text', content: '两只不同的墨灵靠近彼此，便会触发融合——两灵相融，新灵诞生。融合会回收墨量，让你能画更多笔画。善用融合，是高手的关键。' },

      { type: 'heading', content: '第四课：七种墨色' },
      { type: 'text', content: '你最初只有玄墨——纯粹的黑色。随着唤醒的墨灵越来越多，新的墨色逐一解锁：' },
      { type: 'list', items: [
        '玄墨（默认）— 平稳，万物之始',
        '赭墨（3只墨灵）— 沉厚，笔画更粗',
        '朱墨（5只墨灵）— 脉动更强',
        '碧墨（8只墨灵）— 墨灵漫游更远',
        '青墨（12只墨灵）— 墨量消耗低',
        '紫墨（18只墨灵）— 可跨墨色融合',
        '金墨（25只墨灵）— 传说墨灵将现',
      ]},

      { type: 'heading', content: '第五课：评级与境界' },
      { type: 'text', content: '每局结束评级：S（150+）、A（80+）、B（40+）、C（15+）、D。★★★★墨龙的价值是★墨鱼的20倍。' },
      { type: 'text', content: '跨局累计总分决定墨师境界：' },
      { type: 'list', items: [
        '初学墨童 → 识墨学徒 → 御墨行者',
        '唤灵墨师 → 化境墨师 → 墨脉宗师',
        '万灵墨圣 → 天墨之主',
      ]},
    ],
  },
  {
    title: '叁·定纸修行',
    subtitle: '有限画布，笔墨珍贵',
    blocks: [
      { type: 'text', content: '与自在墨绘规则相同，但有三个关键区别：' },
      { type: 'text', content: '画布固定。你不再拥有无限延展的画布，而是在一张有限的宣纸上修行。每一笔都要斟酌。', style: 'emphasis' },
      { type: 'text', content: '墨量减半。起始墨量只有自在墨绘的一半。笔墨珍贵，不可挥霍。', style: 'emphasis' },
      { type: 'text', content: '栖息地生态。画布下方有栖息地，墨灵在那里安家。同类墨灵相互吸引，异类墨灵相互排斥，同种墨灵有几率繁衍后代。', style: 'emphasis' },
      { type: 'text', content: '定纸修行考验的不是画的多少，而是画的精不精。' },
    ],
  },
  {
    title: '肆·墨灵祈唤',
    subtitle: '目标驱动，召唤墨灵',
    blocks: [
      { type: 'text', content: '七关挑战，从易到难：' },
      { type: 'list', items: [
        '第一关·经脉初成 — 画出第一条闭合回路',
        '第二关·三脉交汇 — 同时维持三条回路',
        '第三关·朱墨经脉 — 用朱墨画出回路',
        '第四关·★★★墨灵 — 唤醒三星墨灵',
        '第五关·融合之道 — 让两只墨灵融合',
        '第六关·墨凤祈唤 — 唤醒墨凤',
        '第七关·墨龙降世 — 唤醒墨龙（金墨+嵌套回路）',
      ]},
      { type: 'text', content: '七关全通，你便有资格称自己为真正的墨师。' },
    ],
  },
  {
    title: '伍·禅墨',
    subtitle: '无拘无束，纯粹体验',
    blocks: [
      { type: 'text', content: '没有目标，没有墨量限制，没有评分。墨灵永远不会消失。你只需要画，感受笔墨在宣纸上流淌的触感。' },
      { type: 'text', content: '禅墨模式可以随时截图保存你的水墨画作。这不是修行，是留白——给自己一刻宁静。' },
    ],
  },
  {
    title: '陆·画卷档案',
    blocks: [
      { type: 'text', content: '你每一次落笔，每一只墨灵的诞生，每一次融合，都会被记录在你的修行长卷上。' },
      { type: 'text', content: '长卷是一幅纵向卷轴，以印章、墨灵小图、色带标记你的每一次突破。它不只是一份存档——它是你的修行之卷，每一笔都被记录，每一次蜕变都有痕迹。' },
      { type: 'text', content: '在首页点击"画卷档案"按钮，可以查看你所有的存档。每个存档都有自己的卷名——从最初的"初墨之卷"到最终的"万灵之卷"。', style: 'emphasis' },
      { type: 'text', content: '你的画卷，就是你墨脉之路的证明。' },
    ],
  },
];

/** 秘籍面板文字样式配置 */
const GUIDE_STYLE = {
  sectionTitle: { font: 'bold 16px serif', color: 'rgba(26,26,26,0.85)', marginTop: 28, marginBottom: 8 },
  subtitle: { font: 'italic 12px serif', color: 'rgba(196,149,58,0.6)', marginTop: 0, marginBottom: 12 },
  heading: { font: 'bold 13px serif', color: 'rgba(26,26,26,0.75)', marginTop: 16, marginBottom: 6 },
  text: { font: '12px serif', color: 'rgba(40,30,20,0.75)', lineHeight: 20, marginTop: 4, marginBottom: 4 },
  emphasis: { font: '12px serif', color: 'rgba(196,149,58,0.8)', lineHeight: 20, marginTop: 4, marginBottom: 4 },
  listItem: { font: '11px serif', color: 'rgba(60,50,40,0.7)', lineHeight: 18, marginTop: 2, marginBottom: 2, indent: 16 },
  divider: { marginTop: 20, marginBottom: 8, color: 'rgba(196,149,58,0.15)' },
};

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
    this._dropTargetY = this.height * 0.22;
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
    /** 墨脉是否已上移到顶部（点击后移动） */
    this._titleMovedUp = false;
    /** 墨脉上移动画进度（0→1） */
    this._titleMoveProgress = 0;
    /** 选中的模式ID */
    this._selectedMode = null;
    /** 卡片点击动画 */
    this._cardTapAnim = null;

    // ─── 画卷档案按钮 ───
    this._archiveBtnArea = null;
    this._showArchivePanel = false;

    // ─── 存档续接按钮区域缓存 ───
    this._continueBtnAreas = [];

    // ─── 跨局长卷（菜单底部展示） ───
    this._totalScroll = new InkScroll();
    const totalSegments = store.getTotalScrollSegments();
    if (totalSegments.length > 0) {
      this._totalScroll.setTotalData(totalSegments);
    }

    // ─── 缩略图缓存 ───
    this._thumbCache = new Map();

    // ─── 序章入口（首次用户） ───
    /** 是否显示序章提示面板 */
    this._showProloguePrompt = false;

    // ─── 执笔秘籍面板 ───
    /** 是否显示执笔秘籍面板 */
    this._showGuidePanel = false;
    /** 秘籍面板滚动偏移量（px） */
    this._guideScrollY = 0;
    /** 秘籍面板内容总高度（计算后缓存） */
    this._guideContentHeight = 0;
    /** 秘籍按钮点击区域 */
    this._guideBtnArea = null;
    /** 收起按钮点击区域 */
    this._guideCloseBtnArea = null;
    /** 上一次触摸Y（用于计算滚动） */
    this._guideLastTouchY = 0;
    /** 触摸起始Y（用于区分点击和拖拽） */
    this._guideTouchStartY = 0;
    /** 是否正在拖动秘籍面板 */
    this._guideDragging = false;

    // ─── 从序章/游戏返回时直接进入模式选择 ───
    if (store.get('skipToModeSelect')) {
      store.set('skipToModeSelect', false);
      // 跳过开场动画，直接展示完成状态
      this._time = INTRO.tapStart + 1;
      this._dropY = this._dropTargetY;
      this._spreadR = 45;
      this._writeProgress = 1;
      this._subtitleAlpha = 1;
      this._tapAlpha = 1;
      this._showModeSelect = true;
      this._panelAlpha = 1;
      this._titleMovedUp = true;
      this._titleMoveProgress = 1;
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
      // 触发墨脉上移
      if (!this._titleMovedUp) {
        this._titleMovedUp = true;
      }
    }

    // ─── 墨脉上移动画 ───
    if (this._titleMovedUp && this._titleMoveProgress < 1) {
      this._titleMoveProgress = Math.min(1, this._titleMoveProgress + dt * 3);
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
      this._convergeProgress += dt * 4.0;  // 加速汇聚动画，降低延迟
      if (this._convergeProgress >= 1) {
        this._converging = false;
        this._switchToMode();
        return;
      }
    }

    // ─── 秘籍面板滚动处理（优先级最高） ───
    if (this._showGuidePanel) {
      if (this.input.justPressed) {
        // 检测收起按钮
        if (this._guideCloseBtnArea && this._hitTest(this.input.x, this.input.y, this._guideCloseBtnArea)) {
          this._showGuidePanel = false;
          return;
        }
        this._guideDragging = true;
        this._guideLastTouchY = this.input.y;
        this._guideTouchStartY = this.input.y;
      }
      if (this.input.isDown && this._guideDragging) {
        const dy = this.input.y - this._guideLastTouchY;
        this._guideScrollY += dy;
        this._guideLastTouchY = this.input.y;
        const maxScroll = Math.max(0, this._guideContentHeight - (this.height * 0.75));
        this._guideScrollY = Math.min(0, Math.max(-maxScroll, this._guideScrollY));
      }
      if (this.input.justReleased) {
        this._guideDragging = false;
      }
      // 秘籍面板打开时，消费所有输入，不穿透到下层
      this._totalScroll.update(dt);
      return;
    }

    // ─── 点击事件（开场序列完成后） ───
    if (this._time >= INTRO.tapStart && this.input.justPressed && !this._transitioning && !this._converging) {
      // 先检查是否点击了画卷档案按钮
      if (this._archiveBtnArea && this._hitTest(this.input.x, this.input.y, this._archiveBtnArea)) {
        this._showArchivePanel = !this._showArchivePanel;
      } else if (this._showArchivePanel) {
        // 检测"展开画卷"续接按钮点击
        let continueClicked = false;
        for (const btn of this._continueBtnAreas) {
          if (this._hitTest(this.input.x, this.input.y, btn)) {
            // 加载存档→跳转PlayScene续接
            this._continueFromSave(btn.saveId);
            continueClicked = true;
            break;
          }
        }
        if (!continueClicked) {
          // 点击面板外部关闭
          this._showArchivePanel = false;
        }
      } else if (this._showProloguePrompt) {
        // 序章提示面板：点击任意处进入序章
        this._startPrologue();
      } else if (this._showModeSelect) {
        // 先检测墨灵集市按钮
        if (this._exchangeBtnArea && this._hitTest(this.input.x, this.input.y, this._exchangeBtnArea)) {
          import('./ExchangeScene.js').then(({ ExchangeScene }) => {
            this.game.sceneManager.push(ExchangeScene);
          });
        } else if (this._guideBtnArea && this._hitTest(this.input.x, this.input.y, this._guideBtnArea)) {
          // 执笔秘籍按钮
          this._showGuidePanel = true;
          this._guideScrollY = 0;
        } else {
          // 检测模式卡片点击
          this._handleCardClick(this.input.x, this.input.y);
        }
      } else {
        // 第一次点击
        const gamesPlayed = store.get('narrative.gamesPlayed') || 0;
        const prologueCompleted = store.get('prologueCompleted') || false;
        if (gamesPlayed === 0 && !prologueCompleted) {
          // 首次用户：显示序章提示
          this._showProloguePrompt = true;
        } else {
          // 非首次用户：显示模式选择面板
          this._showModeSelect = true;
        }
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
   * 获取可用模式列表（含序章回放）
   */
  _getModes() {
    const modes = [...config.modeConfig.modes];
    const gamesPlayed = store.get('narrative.gamesPlayed') || 0;
    const prologueCompleted = store.get('prologueCompleted') || false;
    if (gamesPlayed > 0 || prologueCompleted) {
      modes.push({ id: 'prologue', name: '墨脉序章', desc: '入墨脉，知来路', icon: '📖' });
    }
    return modes;
  }

  /**
   * 处理模式卡片点击
   */
  _handleCardClick(x, y) {
    const modes = this._getModes();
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
    // 标题区域底部：标题+副标题+境界+诗句+间距
    const baseY = this._renderDropTargetY || this._dropTargetY;
    return baseY + 95;
  }

  /**
   * 根据选择的模式切换到对应场景
   */
  _switchToMode() {
    if (this._transitioning) return;
    this._transitioning = true;

    const mode = this._selectedMode || 'free';

    switch (mode) {
      case 'prologue':
        import('./PrologueScene.js').then(({ PrologueScene }) => {
          this.game.sceneManager.change(PrologueScene);
        });
        break;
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
      case 'match':
        import('./MatchScene.js').then(({ MatchScene }) => {
          this.game.sceneManager.change(MatchScene);
        });
        break;
      case 'report':
        import('./ReportScene.js').then(({ ReportScene }) => {
          this.game.sceneManager.change(ReportScene);
        });
        break;
      case 'fusion':
        import('./FusionLabScene.js').then(({ FusionLabScene }) => {
          this.game.sceneManager.change(FusionLabScene);
        });
        break;
      case 'paint':
        import('./PaintScene.js').then(({ PaintScene }) => {
          this.game.sceneManager.change(PaintScene);
        });
        break;
      case 'summon':
        import('./SummonScene.js').then(({ SummonScene }) => {
          this.game.sceneManager.change(SummonScene);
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

    // ─── 计算墨脉标题是否上移 ───
    // 上移目标：从 height*0.22 → height*0.08
    const normalDropY = height * 0.22;
    const movedUpDropY = height * 0.06;
    const easedMove = 1 - Math.pow(1 - this._titleMoveProgress, 2); // ease-out
    const currentDropTargetY = normalDropY + (movedUpDropY - normalDropY) * easedMove;
    // 覆盖 _dropTargetY（渲染时用这个）
    this._renderDropTargetY = this._titleMovedUp ? currentDropTargetY : this._dropTargetY;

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

    // 4. 开场动画（墨滴+晕开+标题）—— 使用上移后的Y
    this._renderIntro(ctx);

    // 5. 墨师境界（标题下方）
    if (this._subtitleAlpha > 0.5) {
      this._renderRealm(ctx, width);
    }

    // 5.5 叙事诗句（境界下方，更淡更小）
    if (this._subtitleAlpha > 0.7) {
      const verseAlpha = Math.min((this._subtitleAlpha - 0.7) / 0.3, 1) * 0.45;
      ctx.save();
      ctx.globalAlpha = verseAlpha;
      ctx.fillStyle = 'rgba(26,26,26,0.6)';
      ctx.font = '12px serif';  // 从11px略大
      ctx.textAlign = 'center';
      const verse = this._getRealmVerse();
      ctx.fillText(verse, width / 2, this._renderDropTargetY + 76);
      ctx.restore();
    }

    // 6. 副标题
    if (this._subtitleAlpha > 0) {
      ctx.save();
      ctx.globalAlpha = this._subtitleAlpha * 0.7;  // 从0.6提高
      ctx.fillStyle = 'rgba(26,26,26,0.75)';  // 从0.65加深
      ctx.font = '16px serif';  // 从15px略大
      ctx.textAlign = 'center';
      ctx.fillText('以笔唤灵，以墨化境', width / 2, this._renderDropTargetY + 38);
      ctx.restore();
    }

    // 7. "选择你的墨路" 提示（带呼吸闪烁，未显示模式面板时）
    if (this._tapAlpha > 0 && !this._showModeSelect) {
      const blink = 0.4 + Math.sin(this._time * 2.5) * 0.2;
      ctx.save();
      ctx.globalAlpha = this._tapAlpha * blink;
      ctx.fillStyle = 'rgba(26,26,26,0.7)';  // 从0.6加深
      ctx.font = '17px serif';  // 从16px略大
      ctx.textAlign = 'center';
      // 动态位置：标题下方合理间距
      const tapY = this._renderDropTargetY + 115;
      ctx.fillText('点此落笔，开启墨路', width / 2, tapY);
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

    // 13. 序章提示面板（首次用户）
    if (this._showProloguePrompt) {
      this._renderProloguePrompt(ctx, width, height);
    }

    // 14. 执笔秘籍面板
    if (this._showGuidePanel) {
      this._renderGuidePanel(ctx, width, height);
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
      const useY = this._renderDropTargetY || this._dropTargetY;
      const gradient = ctx.createRadialGradient(cx, useY, 0, cx, useY, this._spreadR);
      gradient.addColorStop(0, 'rgba(26,26,26,0.12)');
      gradient.addColorStop(0.7, 'rgba(26,26,26,0.04)');
      gradient.addColorStop(1, 'rgba(26,26,26,0)');
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(cx, useY, this._spreadR, 0, Math.PI * 2);
      ctx.fill();
    }

    // 标题"墨脉"（用clip模拟笔画渐现）
    if (this._writeProgress > 0) {
      ctx.save();

      ctx.font = 'bold 44px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const titleY = this._renderDropTargetY || this._dropTargetY;

      // clip从左到右逐渐显示
      const titleW = ctx.measureText('墨脉').width;
      const clipX = cx - titleW / 2;
      const clipW = titleW * this._writeProgress;

      ctx.beginPath();
      ctx.rect(clipX, titleY - 28, clipW, 56);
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
   * 根据当前墨师境界返回对应的叙事诗句
   */
  _getRealmVerse() {
    const verses = [
      '执笔者，墨之始也',           // 初学墨童
      '一笔一画，皆是修行',         // 墨徒入门
      '墨灵初现，万物有灵',         // 灵墨师
      '回路已成，灵犀相通',         // 墨师
      '墨色渐深，道法自然',         // 大墨师
      '融灵化境，笔走龙蛇',         // 墨宗
      '万灵归一，墨化天下',         // 墨尊
      '天墨之主，执笔化境',         // 天墨之主
    ];
    const realmIndex = this._getRealmIndex();
    return verses[realmIndex] || verses[0];
  }

  /**
   * 获取当前境界索引（0-7）
   */
  _getRealmIndex() {
    const score = store.get('totalScore') || 0;
    const thresholds = [0, 100, 500, 1500, 4000, 8000, 15000, 20000];
    for (let i = thresholds.length - 1; i >= 0; i--) {
      if (score >= thresholds[i]) return i;
    }
    return 0;
  }

  /**
   * 渲染墨师境界名称
   */
  _renderRealm(ctx, width) {
    const realmAlpha = Math.min((this._subtitleAlpha - 0.5) * 2, 1) * 0.4;
    if (realmAlpha <= 0) return;

    ctx.save();
    ctx.globalAlpha = realmAlpha;
    ctx.fillStyle = 'rgba(196,149,58,0.75)';  // 从0.7略深
    ctx.font = '15px serif';  // 从14px略大
    ctx.textAlign = 'center';
    ctx.fillText(this._realmName, width / 2, this._renderDropTargetY + 58);
    ctx.restore();
  }

  /**
   * 渲染模式选择面板
   */
  _renderModeSelect(ctx, width, height) {
    ctx.save();
    ctx.globalAlpha = this._panelAlpha;

    const modes = this._getModes();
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

    // ─── 执笔秘籍按钮（面板左下角） ───
    const lastCardY = startY + modes.length * (CARD_LAYOUT.height + CARD_LAYOUT.gap);
    const guideBtnX = CARD_LAYOUT.paddingX;
    const guideBtnY = lastCardY + 8;
    const guideBtnW = 90;
    const guideBtnH = 30;
    const guideBtnR = 8;

    this._guideBtnArea = { x: guideBtnX, y: guideBtnY, w: guideBtnW, h: guideBtnH };

    ctx.fillStyle = 'rgba(196,149,58,0.12)';
    ctx.beginPath();
    this._roundedRect(ctx, guideBtnX, guideBtnY, guideBtnW, guideBtnH, guideBtnR);
    ctx.fill();

    ctx.strokeStyle = 'rgba(196,149,58,0.25)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    this._roundedRect(ctx, guideBtnX, guideBtnY, guideBtnW, guideBtnH, guideBtnR);
    ctx.stroke();

    ctx.fillStyle = 'rgba(196,149,58,0.65)';
    ctx.font = '12px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('执笔秘籍', guideBtnX + guideBtnW / 2, guideBtnY + guideBtnH / 2);

    // ─── 墨灵集市按钮（执笔秘籍右侧） ───
    const exBtnGap = 10;
    const exBtnX = guideBtnX + guideBtnW + exBtnGap;
    const exBtnY = guideBtnY;
    const exBtnH2 = 30;
    const exBtnR = 8;

    // 获取墨脉余额
    const momaiBalance = store.getMomaiBalance ? store.getMomaiBalance() : 0;
    const exBtnText = `墨灵集市 ✦${momaiBalance}`;
    ctx.font = '12px serif';
    const exBtnW = Math.max(100, ctx.measureText(exBtnText).width + 20);

    this._exchangeBtnArea = { x: exBtnX, y: exBtnY, w: exBtnW, h: exBtnH2 };

    ctx.fillStyle = 'rgba(196,149,58,0.15)';
    ctx.beginPath();
    this._roundedRect(ctx, exBtnX, exBtnY, exBtnW, exBtnH2, exBtnR);
    ctx.fill();

    ctx.strokeStyle = 'rgba(196,149,58,0.35)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    this._roundedRect(ctx, exBtnX, exBtnY, exBtnW, exBtnH2, exBtnR);
    ctx.stroke();

    ctx.fillStyle = 'rgba(196,149,58,0.75)';
    ctx.font = '12px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(exBtnText, exBtnX + exBtnW / 2, exBtnY + exBtnH2 / 2);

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
    const btnW = 100;
    const btnH = 36;
    const btnX = width - btnW - 12;
    const btnY = height - btnH - 16;
    const btnR = 13;

    this._archiveBtnArea = { x: btnX, y: btnY, w: btnW, h: btnH };

    ctx.save();
    ctx.globalAlpha = 0.75 + Math.sin(this._time * 1.5) * 0.1;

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
    ctx.font = '14px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('画卷档案', btnX + btnW / 2, btnY + btnH / 2);

    ctx.restore();
  }

  /**
   * 渲染墨脉旅程提示 + 跨局长卷（底部横向紧凑展示）
   */
  _renderJourneyHint(ctx, width, height) {
    const totalGames = store.get('narrative.gamesPlayed') || 0;
    const spiritTotal = store.get('spiritTotal') || 0;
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

    // 叙事化旅程文字
    let journeyText;
    if (totalGames === 1) {
      journeyText = '墨脉初启 · 第一笔已落';
    } else {
      journeyText = `墨脉之旅 · 已历${totalGames}局 · 墨灵${spiritTotal}只`;
    }
    ctx.fillStyle = 'rgba(26,26,26,0.3)';
    ctx.font = '10px serif';
    ctx.textAlign = 'center';
    ctx.fillText(journeyText, width / 2, height * 0.70);

    // 跨局长卷（横向紧凑模式）
    if (this._totalScroll && this._totalScroll._segments && this._totalScroll._segments.length > 0) {
      const scrollW = width * 0.80;
      const scrollX = (width - scrollW) / 2;
      const scrollY = height * 0.73;
      const scrollH = 40;
      this._totalScroll.renderHorizontal(ctx, scrollX, scrollY, scrollW, scrollH, alpha);
    }

    ctx.restore();
  }

  /**
   * 渲染存档面板（简单卡片列表）
   */
  _renderArchivePanel(ctx, width, height) {
    // 重置续接按钮区域缓存
    this._continueBtnAreas = [];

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

        // 缩略图（卡片右侧，如果存在）
        if (save.thumbnail) {
          const thumbW = 40;
          const thumbH = 54;
          const thumbX = cardX + cardW - thumbW - 8;
          const thumbY = cy + (cardH - thumbH) / 2;
          try {
            const thumbImg = this._getThumbnailImage(save.thumbnail);
            if (thumbImg) {
              ctx.save();
              ctx.globalAlpha = 0.7;
              ctx.beginPath();
              ctx.moveTo(thumbX + 3, thumbY);
              ctx.lineTo(thumbX + thumbW - 3, thumbY);
              ctx.arcTo(thumbX + thumbW, thumbY, thumbX + thumbW, thumbY + 3, 3);
              ctx.arcTo(thumbX + thumbW, thumbY + thumbH, thumbX + thumbW - 3, thumbY + thumbH, 3);
              ctx.lineTo(thumbX + 3, thumbY + thumbH);
              ctx.arcTo(thumbX, thumbY + thumbH, thumbX, thumbY + thumbH - 3, 3);
              ctx.arcTo(thumbX, thumbY, thumbX + 3, thumbY, 3);
              ctx.clip();
              ctx.drawImage(thumbImg, thumbX, thumbY, thumbW, thumbH);
              ctx.restore();
            }
          } catch (e) { /* 缩略图渲染失败不影响其他 */ }
        }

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
          const rightOffset = save.thumbnail ? 56 : 14;
          ctx.fillText(`S×${summary.sGradeCount}`, cardX + cardW - rightOffset, cy + 20);
        }

        // 图鉴进度
        ctx.fillStyle = 'rgba(26,26,26,0.4)';
        ctx.font = '10px serif';
        ctx.textAlign = 'right';
        const rightOffset2 = save.thumbnail ? 56 : 14;
        ctx.fillText(`${summary.discoveredCount}/15`, cardX + cardW - rightOffset2, cy + 40);

        // 墨灵进度条
        const barW = cardW - 28;
        const barH = 3;
        const barX = cardX + 14;
        const barY = cy + cardH - 14;
        ctx.fillStyle = 'rgba(26,26,26,0.08)';
        ctx.fillRect(barX, barY, barW, barH);
        ctx.fillStyle = 'rgba(196,149,58,0.5)';
        ctx.fillRect(barX, barY, barW * (summary.discoveredCount / 15), barH);

        // "展开画卷"续接按钮（卡片底部右下角）
        const contBtnW = 56;
        const contBtnH = 18;
        const contBtnX = cardX + cardW - contBtnW - 8;
        const contBtnY = cy + cardH - contBtnH - 4;
        const contBtnR = 4;

        ctx.save();
        ctx.globalAlpha = 0.6;
        ctx.fillStyle = 'rgba(196,149,58,0.15)';
        ctx.beginPath();
        ctx.moveTo(contBtnX + contBtnR, contBtnY);
        ctx.lineTo(contBtnX + contBtnW - contBtnR, contBtnY);
        ctx.arcTo(contBtnX + contBtnW, contBtnY, contBtnX + contBtnW, contBtnY + contBtnR, contBtnR);
        ctx.arcTo(contBtnX + contBtnW, contBtnY + contBtnH, contBtnX + contBtnW - contBtnR, contBtnY + contBtnH, contBtnR);
        ctx.lineTo(contBtnX + contBtnR, contBtnY + contBtnH);
        ctx.arcTo(contBtnX, contBtnY + contBtnH, contBtnX, contBtnY + contBtnH - contBtnR, contBtnR);
        ctx.arcTo(contBtnX, contBtnY, contBtnX + contBtnR, contBtnY, contBtnR);
        ctx.closePath();
        ctx.fill();

        ctx.globalAlpha = 0.7;
        ctx.fillStyle = 'rgba(196,149,58,0.8)';
        ctx.font = '9px serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('展开画卷', contBtnX + contBtnW / 2, contBtnY + contBtnH / 2);
        ctx.restore();

        // 缓存按钮区域用于点击检测
        this._continueBtnAreas.push({
          x: contBtnX, y: contBtnY, w: contBtnW, h: contBtnH,
          saveId: save.id,
        });
      }
    }

    ctx.restore();
  }

  /**
   * 渲染执笔秘籍面板（全屏可滚动）
   */
  _renderGuidePanel(ctx, width, height) {
    ctx.save();

    // ─── 半透明遮罩 ───
    ctx.fillStyle = 'rgba(245,240,232,0.92)';
    ctx.fillRect(0, 0, width, height);

    // ─── 美化：古籍背景 ───
    drawBgImage(ctx, this._bgArchive, 0, 0, width, height, 0.3);

    // ─── 顶部标题栏 ───
    const headerH = 50;
    ctx.fillStyle = 'rgba(26,26,26,0.04)';
    ctx.fillRect(0, 0, width, headerH);

    ctx.fillStyle = 'rgba(26,26,26,0.8)';
    ctx.font = 'bold 18px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('执笔秘籍', width / 2, 32);

    // ─── 收起按钮（右上角） ───
    const closeBtnX = width - 44;
    const closeBtnY = 13;
    const closeBtnW = 28;
    const closeBtnH = 28;
    ctx.fillStyle = 'rgba(26,26,26,0.15)';
    ctx.beginPath();
    this._roundedRect(ctx, closeBtnX, closeBtnY, closeBtnW, closeBtnH, 14);
    ctx.fill();
    ctx.fillStyle = 'rgba(26,26,26,0.5)';
    ctx.font = '16px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('×', closeBtnX + closeBtnW / 2, closeBtnY + closeBtnH / 2);
    this._guideCloseBtnArea = { x: closeBtnX, y: closeBtnY, w: closeBtnW, h: closeBtnH };

    // ─── 内容区域（裁剪+滚动） ───
    const contentX = 24;
    const contentW = width - 48;
    const contentY = headerH;
    const contentH = height - headerH - 20;

    ctx.save();
    ctx.beginPath();
    ctx.rect(contentX - 4, contentY, contentW + 8, contentH);
    ctx.clip();

    this._renderGuideContent(ctx, contentX, contentY, contentW, contentH);

    ctx.restore();

    // ─── 顶部渐隐 ───
    const fadeTopH = 16;
    const fadeTopGrad = ctx.createLinearGradient(0, contentY, 0, contentY + fadeTopH);
    fadeTopGrad.addColorStop(0, 'rgba(245,240,232,0.9)');
    fadeTopGrad.addColorStop(1, 'rgba(245,240,232,0)');
    ctx.fillStyle = fadeTopGrad;
    ctx.fillRect(contentX - 4, contentY, contentW + 8, fadeTopH);

    // ─── 底部渐隐 ───
    const fadeH = 30;
    const fadeGrad = ctx.createLinearGradient(0, contentY + contentH - fadeH, 0, contentY + contentH);
    fadeGrad.addColorStop(0, 'rgba(245,240,232,0)');
    fadeGrad.addColorStop(1, 'rgba(245,240,232,0.9)');
    ctx.fillStyle = fadeGrad;
    ctx.fillRect(contentX - 4, contentY + contentH - fadeH, contentW + 8, fadeH);

    ctx.restore();
  }

  /**
   * 渲染秘籍内容（可滚动文字）
   */
  _renderGuideContent(ctx, contentX, contentY, contentW, contentH) {
    const textMaxW = contentW;
    let curY = contentY + this._guideScrollY;

    for (let si = 0; si < GUIDE_SECTIONS.length; si++) {
      const section = GUIDE_SECTIONS[si];

      // ─── 节之间分隔线（第一节除外） ───
      if (si > 0) {
        curY += GUIDE_STYLE.divider.marginTop;
        const divW = contentW * 0.6;
        const divX = contentX + (contentW - divW) / 2;
        ctx.strokeStyle = GUIDE_STYLE.divider.color;
        ctx.lineWidth = 0.5;
        ctx.beginPath();
        ctx.moveTo(divX, curY);
        ctx.lineTo(divX + divW, curY);
        ctx.stroke();
        curY += GUIDE_STYLE.divider.marginBottom;
      }

      // ─── 节标题 ───
      curY += GUIDE_STYLE.sectionTitle.marginTop;
      ctx.fillStyle = GUIDE_STYLE.sectionTitle.color;
      ctx.font = GUIDE_STYLE.sectionTitle.font;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      // 标题上方金色细线装饰
      const titleLineW = ctx.measureText(section.title).width;
      ctx.strokeStyle = 'rgba(196,149,58,0.3)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(contentX, curY);
      ctx.lineTo(contentX + titleLineW, curY);
      ctx.stroke();
      curY += 4;
      ctx.fillText(section.title, contentX, curY);
      curY += 20 + GUIDE_STYLE.sectionTitle.marginBottom;

      // ─── 副标题 ───
      if (section.subtitle) {
        curY += GUIDE_STYLE.subtitle.marginTop;
        ctx.fillStyle = GUIDE_STYLE.subtitle.color;
        ctx.font = GUIDE_STYLE.subtitle.font;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(section.subtitle, contentX, curY);
        curY += 18 + GUIDE_STYLE.subtitle.marginBottom;
      }

      // ─── 遍历 blocks ───
      for (const block of section.blocks) {
        if (block.type === 'heading') {
          curY += GUIDE_STYLE.heading.marginTop;
          ctx.fillStyle = GUIDE_STYLE.heading.color;
          ctx.font = GUIDE_STYLE.heading.font;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'top';
          const hLines = this._wrapText(ctx, block.content, textMaxW);
          for (const line of hLines) {
            ctx.fillText(line, contentX, curY);
            curY += 18;
          }
          curY += GUIDE_STYLE.heading.marginBottom;
        } else if (block.type === 'text' || block.type === 'emphasis') {
          const style = block.style === 'emphasis' ? GUIDE_STYLE.emphasis : GUIDE_STYLE.text;
          curY += style.marginTop;
          ctx.fillStyle = style.color;
          ctx.font = style.font;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'top';
          const lines = this._wrapText(ctx, block.content, textMaxW);
          for (const line of lines) {
            ctx.fillText(line, contentX, curY);
            curY += style.lineHeight;
          }
          curY += style.marginBottom;
        } else if (block.type === 'list') {
          for (const item of block.items) {
            curY += GUIDE_STYLE.listItem.marginTop;
            ctx.fillStyle = GUIDE_STYLE.listItem.color;
            ctx.font = GUIDE_STYLE.listItem.font;
            ctx.textAlign = 'left';
            ctx.textBaseline = 'top';

            // 小圆点
            const dotX = contentX + 6;
            const dotY = curY + 7;
            ctx.save();
            ctx.fillStyle = 'rgba(196,149,58,0.5)';
            ctx.beginPath();
            ctx.arc(dotX, dotY, 2, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();

            // 文字（缩进后）
            const itemLines = this._wrapText(ctx, item, textMaxW - GUIDE_STYLE.listItem.indent);
            for (let li = 0; li < itemLines.length; li++) {
              ctx.fillStyle = GUIDE_STYLE.listItem.color;
              ctx.font = GUIDE_STYLE.listItem.font;
              ctx.fillText(itemLines[li], contentX + GUIDE_STYLE.listItem.indent, curY);
              curY += GUIDE_STYLE.listItem.lineHeight;
            }
            curY += GUIDE_STYLE.listItem.marginBottom;
          }
        }
      }
    }

    // 缓存内容总高度
    this._guideContentHeight = curY - contentY - this._guideScrollY;
  }

  /**
   * 手动换行辅助——按字符拆分中文文本
   */
  _wrapText(ctx, text, maxWidth) {
    const chars = text.split('');
    const lines = [];
    let currentLine = '';
    for (const char of chars) {
      const testLine = currentLine + char;
      if (ctx.measureText(testLine).width > maxWidth && currentLine.length > 0) {
        lines.push(currentLine);
        currentLine = char;
      } else {
        currentLine = testLine;
      }
    }
    if (currentLine) lines.push(currentLine);
    return lines;
  }

  /**
   * 从存档续接——恢复叙事状态，进入PlayScene
   */
  _continueFromSave(saveId) {
    if (this._transitioning) return;
    this._transitioning = true;

    // 加载存档（恢复叙事+长卷数据）
    SaveManager.loadSave(saveId);

    // 跳转PlayScene（续接=恢复叙事状态，不是恢复画布画面）
    import('./PlayScene.js').then(({ PlayScene }) => {
      this.game.sceneManager.change(PlayScene);
    });
  }

  /**
   * 获取缩略图Image对象（带缓存）
   */
  _getThumbnailImage(dataUrl) {
    if (this._thumbCache.has(dataUrl)) {
      return this._thumbCache.get(dataUrl);
    }
    const img = new Image();
    img.src = dataUrl;
    this._thumbCache.set(dataUrl, img);
    return img;
  }

  /**
   * 矩形区域点击检测
   */
  _hitTest(x, y, area) {
    return x >= area.x && x <= area.x + area.w &&
           y >= area.y && y <= area.y + area.h;
  }

  /**
   * 渲染序章提示面板（首次用户点击后）
   */
  _renderProloguePrompt(ctx, width, height) {
    ctx.save();

    // 半透明遮罩
    ctx.fillStyle = 'rgba(245,240,232,0.88)';
    ctx.fillRect(0, 0, width, height);

    const cx = width / 2;
    const cy = height * 0.36; // 整体上移

    // 上装饰线（与标题间距拉大）
    ctx.strokeStyle = 'rgba(196,149,58,0.25)';
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(cx - 70, cy - 48);
    ctx.lineTo(cx + 70, cy - 48);
    ctx.stroke();

    // 标题（放大+加间距）
    ctx.fillStyle = 'rgba(26,26,26,0.88)';
    ctx.font = 'bold 26px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('墨脉创世传说', cx, cy - 18);

    // 副标题（放大+间距）
    ctx.fillStyle = 'rgba(26,26,26,0.45)';
    ctx.font = '14px serif';
    ctx.fillText('一段关于墨与灵的起源故事', cx, cy + 18);

    // 下装饰线（与标题间距拉大）
    ctx.strokeStyle = 'rgba(196,149,58,0.25)';
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(cx - 70, cy + 42);
    ctx.lineTo(cx + 70, cy + 42);
    ctx.stroke();

    // 点击提示（放大+下移更多，与装饰线拉开距离）
    const blink = 0.5 + Math.sin(this._time * 2.5) * 0.2;
    ctx.globalAlpha = blink;
    ctx.fillStyle = 'rgba(26,26,26,0.6)';
    ctx.font = '17px serif';
    ctx.fillText('点击开始', cx, cy + 85);

    ctx.restore();
  }

  /**
   * 启动序章场景
   */
  _startPrologue() {
    if (this._transitioning) return;
    this._transitioning = true;

    import('./PrologueScene.js').then(({ PrologueScene }) => {
      this.game.sceneManager.change(PrologueScene);
    });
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
    this._dropTargetY = height * 0.22;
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
