/**
 * @module constants
 * @description 事件名/状态枚举/墨色类型/墨灵类型——所有魔法字符串集中管理
 *              7种墨色：玄/赭/朱/碧/青/紫/金（渐进解锁）
 *              15种墨灵：每种墨色至少2种，按回路形状区分
 * @exports EVENTS, STATES, INK_TYPES, INK_CONFIG, SPIRIT_TYPES, SPIRIT_CONFIG, SPIRIT_ORDER, TEXTS, INK_UNLOCK_ORDER
 * @dependencies 无
 * @status complete
 */

/** 事件名——模块间通信用 */
export const EVENTS = {
  /** 场景切换 */
  SCENE_CHANGE: 'scene:change',
  SCENE_PUSH: 'scene:push',
  SCENE_POP: 'scene:pop',

  /** 游戏状态 */
  GAME_START: 'game:start',
  GAME_PAUSE: 'game:pause',
  GAME_RESUME: 'game:resume',
  GAME_OVER: 'game:over',
  GAME_RESTART: 'game:restart',

  /** 笔画生命周期 */
  STROKE_START: 'stroke:start',
  STROKE_MOVE: 'stroke:move',
  STROKE_END: 'stroke:end',

  /** 核心机制 */
  LOOP_DETECTED: 'loop:detected',
  SPIRIT_BORN: 'spirit:born',

  /** 墨色切换 */
  INK_CHANGED: 'ink:changed',

  /** 图鉴/结算 */
  GUIDE_OPEN: 'guide:open',
  GAME_END: 'game:end',

  /** 墨灵融合 */
  SPIRIT_FUSION: 'spirit:fusion',

  /** 积分变化 */
  SCORE_CHANGE: 'score:change',

  /** 叙事提示 */
  NARRATIVE_PROMPT: 'narrative:prompt',

  /** 墨色解锁 */
  INK_UNLOCKED: 'ink:unlocked',

  /** 渐进揭示阶段 */
  REVEAL_STAGE: 'reveal:stage',

  /** 输入 */
  INPUT_TAP: 'input:tap',
  INPUT_SWIPE: 'input:swipe',
};

/** 墨色类型枚举（7种，按解锁顺序排列） */
export const INK_TYPES = {
  /** 玄墨（黑）— 默认经脉，气平稳流动 */
  XUAN: 'xuan',
  /** 赭墨（赭）— 累计3只墨灵解锁，笔画更粗 */
  ZHE: 'zhe',
  /** 朱墨（红）— 累计5只墨灵解锁，脉动更强 */
  ZHU: 'zhu',
  /** 碧墨（绿）— 累计8只墨灵解锁，墨灵漫游更远 */
  BI: 'bi',
  /** 青墨（蓝绿）— 累计12只墨灵解锁，墨量消耗低 */
  QING: 'qing',
  /** 紫墨（紫）— 累计18只墨灵解锁，跨墨色融合 */
  ZI: 'zi',
  /** 金墨（金）— 累计25只墨灵解锁，稀有墨灵 */
  JIN: 'jin',
};

/** 墨色解锁顺序（不含默认解锁的玄墨） */
export const INK_UNLOCK_ORDER = [
  INK_TYPES.ZHE,
  INK_TYPES.ZHU,
  INK_TYPES.BI,
  INK_TYPES.QING,
  INK_TYPES.ZI,
  INK_TYPES.JIN,
];

/** 墨色视觉配置（7种） */
export const INK_CONFIG = {
  [INK_TYPES.XUAN]: {
    name: '玄墨',
    color: 'rgba(26,26,26,0.85)',
    glowColor: 'rgba(26,26,26,0.3)',
  },
  [INK_TYPES.ZHE]: {
    name: '赭墨',
    color: 'rgba(139,90,43,0.85)',
    glowColor: 'rgba(139,90,43,0.3)',
  },
  [INK_TYPES.ZHU]: {
    name: '朱墨',
    color: 'rgba(194,58,43,0.85)',
    glowColor: 'rgba(232,69,58,0.3)',
  },
  [INK_TYPES.BI]: {
    name: '碧墨',
    color: 'rgba(46,139,87,0.85)',
    glowColor: 'rgba(46,139,87,0.3)',
  },
  [INK_TYPES.QING]: {
    name: '青墨',
    color: 'rgba(42,110,110,0.85)',
    glowColor: 'rgba(63,191,191,0.3)',
  },
  [INK_TYPES.ZI]: {
    name: '紫墨',
    color: 'rgba(106,50,142,0.85)',
    glowColor: 'rgba(106,50,142,0.3)',
  },
  [INK_TYPES.JIN]: {
    name: '金墨',
    color: 'rgba(196,149,58,0.85)',
    glowColor: 'rgba(255,215,0,0.3)',
  },
};

/** 墨灵类型枚举（15种） */
export const SPIRIT_TYPES = {
  // ─── 玄墨系（3种） ───
  /** 墨鱼 — 玄墨+圆形/默认回路 ★ */
  MOYU: 'moyu',
  /** 墨蛇 — 玄墨+长条形回路(长宽比>3) ★ */
  MOSHE: 'moshe',
  /** 墨蝶 — 玄墨+三角形回路(3节点) ★★ */
  MODIE: 'modie',
  // ─── 赭墨系（2种） ───
  /** 墨鹿 — 赭墨+圆形/默认回路 ★ */
  MOLU: 'molu',
  /** 墨熊 — 赭墨+小回路(周长<150px) ★★ */
  MOXIONG: 'moxiong',
  // ─── 朱墨系（2种） ───
  /** 墨雀 — 朱墨+圆形/默认回路 ★★ */
  MOQUE: 'moque',
  /** 墨狐 — 朱墨+有尖角(内角<60°) ★★ */
  MOHU: 'mohu',
  // ─── 碧墨系（2种） ───
  /** 墨鹤 — 碧墨+长宽比>2.5 ★★ */
  MOHE: 'mohe',
  /** 墨蛙 — 碧墨+圆形/默认回路 ★ */
  MOWA: 'mowa',
  // ─── 青墨系（2种） ───
  /** 墨龟 — 青墨+圆形/默认回路 ★★ */
  MOGUI: 'mogui',
  /** 墨鲸 — 青墨+大回路(周长>400px) ★★ */
  MOJING: 'mojing',
  // ─── 紫墨系（2种） ───
  /** 墨蛛 — 紫墨+节点数>=5 ★★★ */
  MOZHU: 'mozhu',
  /** 墨蝠 — 紫墨+嵌套回路 ★★★ */
  MOFU: 'mofu',
  // ─── 金墨系（2种） ───
  /** 墨凤 — 金墨+周长>500px ★★★ */
  MOFENG: 'mofeng',
  /** 墨龙 — 金墨+嵌套回路(回路内套回路) ★★★★ */
  MOLONG: 'molong',
};

/** 墨灵配置表——15种类型的属性和行为参数 */
export const SPIRIT_CONFIG = {
  // ─── 玄墨系 ───
  [SPIRIT_TYPES.MOYU]: {
    name: '墨鱼',
    rarity: 1,
    inkType: INK_TYPES.XUAN,
    imagePath: './assets/images/spirit-moyu.png',
    behavior: { radius: 12, wanderSpeed: 15, wanderMaxDist: 80, floatAmp: 3, floatFreq: 2.0 },
  },
  [SPIRIT_TYPES.MOSHE]: {
    name: '墨蛇',
    rarity: 1,
    inkType: INK_TYPES.XUAN,
    imagePath: './assets/images/spirit-moshe.png',
    behavior: { radius: 10, wanderSpeed: 20, wanderMaxDist: 100, floatAmp: 2, floatFreq: 1.5 },
  },
  [SPIRIT_TYPES.MODIE]: {
    name: '墨蝶',
    rarity: 2,
    inkType: INK_TYPES.XUAN,
    imagePath: './assets/images/spirit-modie.png',
    behavior: { radius: 11, wanderSpeed: 30, wanderMaxDist: 120, floatAmp: 5, floatFreq: 3.0 },
  },
  // ─── 赭墨系 ───
  [SPIRIT_TYPES.MOLU]: {
    name: '墨鹿',
    rarity: 1,
    inkType: INK_TYPES.ZHE,
    imagePath: './assets/images/spirit-molu.png',
    behavior: { radius: 12, wanderSpeed: 18, wanderMaxDist: 90, floatAmp: 3, floatFreq: 2.2 },
  },
  [SPIRIT_TYPES.MOXIONG]: {
    name: '墨熊',
    rarity: 2,
    inkType: INK_TYPES.ZHE,
    imagePath: './assets/images/spirit-moxiong.png',
    behavior: { radius: 14, wanderSpeed: 8, wanderMaxDist: 50, floatAmp: 1, floatFreq: 1.0 },
  },
  // ─── 朱墨系 ───
  [SPIRIT_TYPES.MOQUE]: {
    name: '墨雀',
    rarity: 2,
    inkType: INK_TYPES.ZHU,
    imagePath: './assets/images/spirit-moque.png',
    behavior: { radius: 13, wanderSpeed: 25, wanderMaxDist: 110, floatAmp: 4, floatFreq: 2.5 },
  },
  [SPIRIT_TYPES.MOHU]: {
    name: '墨狐',
    rarity: 2,
    inkType: INK_TYPES.ZHU,
    imagePath: './assets/images/spirit-mohu.png',
    behavior: { radius: 11, wanderSpeed: 28, wanderMaxDist: 120, floatAmp: 4, floatFreq: 2.8 },
  },
  // ─── 碧墨系 ───
  [SPIRIT_TYPES.MOHE]: {
    name: '墨鹤',
    rarity: 2,
    inkType: INK_TYPES.BI,
    imagePath: './assets/images/spirit-mohe.png',
    behavior: { radius: 13, wanderSpeed: 22, wanderMaxDist: 140, floatAmp: 5, floatFreq: 2.0 },
  },
  [SPIRIT_TYPES.MOWA]: {
    name: '墨蛙',
    rarity: 1,
    inkType: INK_TYPES.BI,
    imagePath: './assets/images/spirit-mowa.png',
    behavior: { radius: 11, wanderSpeed: 12, wanderMaxDist: 70, floatAmp: 2, floatFreq: 1.8 },
  },
  // ─── 青墨系 ───
  [SPIRIT_TYPES.MOGUI]: {
    name: '墨龟',
    rarity: 2,
    inkType: INK_TYPES.QING,
    imagePath: './assets/images/spirit-mogui.png',
    behavior: { radius: 14, wanderSpeed: 8, wanderMaxDist: 50, floatAmp: 1, floatFreq: 1.0 },
  },
  [SPIRIT_TYPES.MOJING]: {
    name: '墨鲸',
    rarity: 2,
    inkType: INK_TYPES.QING,
    imagePath: './assets/images/spirit-mojing.png',
    behavior: { radius: 16, wanderSpeed: 15, wanderMaxDist: 100, floatAmp: 3, floatFreq: 1.2 },
  },
  // ─── 紫墨系 ───
  [SPIRIT_TYPES.MOZHU]: {
    name: '墨蛛',
    rarity: 3,
    inkType: INK_TYPES.ZI,
    imagePath: './assets/images/spirit-mozhu.png',
    behavior: { radius: 12, wanderSpeed: 18, wanderMaxDist: 90, floatAmp: 3, floatFreq: 2.5 },
  },
  [SPIRIT_TYPES.MOFU]: {
    name: '墨蝠',
    rarity: 3,
    inkType: INK_TYPES.ZI,
    imagePath: './assets/images/spirit-mofu.png',
    behavior: { radius: 13, wanderSpeed: 30, wanderMaxDist: 130, floatAmp: 5, floatFreq: 3.0 },
  },
  // ─── 金墨系 ───
  [SPIRIT_TYPES.MOFENG]: {
    name: '墨凤',
    rarity: 3,
    inkType: INK_TYPES.JIN,
    imagePath: './assets/images/spirit-mofeng.png',
    behavior: { radius: 14, wanderSpeed: 20, wanderMaxDist: 130, floatAmp: 4, floatFreq: 2.0 },
  },
  [SPIRIT_TYPES.MOLONG]: {
    name: '墨龙',
    rarity: 4,
    inkType: INK_TYPES.JIN,
    imagePath: './assets/images/spirit-molong.png',
    behavior: { radius: 15, wanderSpeed: 45, wanderMaxDist: 200, floatAmp: 6, floatFreq: 2.5 },
  },
};

/** 墨灵显示顺序（图鉴面板用，从★到★★★★排列，同类墨色相邻） */
export const SPIRIT_ORDER = [
  // ★
  SPIRIT_TYPES.MOYU,
  SPIRIT_TYPES.MOSHE,
  SPIRIT_TYPES.MOLU,
  SPIRIT_TYPES.MOWA,
  // ★★
  SPIRIT_TYPES.MODIE,
  SPIRIT_TYPES.MOXIONG,
  SPIRIT_TYPES.MOQUE,
  SPIRIT_TYPES.MOHU,
  SPIRIT_TYPES.MOHE,
  SPIRIT_TYPES.MOGUI,
  SPIRIT_TYPES.MOJING,
  // ★★★
  SPIRIT_TYPES.MOZHU,
  SPIRIT_TYPES.MOFU,
  SPIRIT_TYPES.MOFENG,
  // ★★★★
  SPIRIT_TYPES.MOLONG,
];

/** 游戏状态枚举 */
export const STATES = {
  BOOT: 'boot',
  MENU: 'menu',
  PLAYING: 'playing',
  PAUSED: 'paused',
  ENDED: 'ended',
};

/** 提示文案 */
export const TEXTS = {
  ERROR_GENERIC: '哎呀，出错了，请重启试试吧~',
  LOADING: '墨韵初开...',
  TAP_TO_START: '点此落笔',
  GAME_OVER: '游戏结束',
};

/** 叙事提示文案——关键节点飘浮的毛笔文字 */
export const NARRATIVE_PROMPTS = {
  /** 首次墨灵诞生 */
  firstSpirit: '第一只墨灵从墨迹中苏醒',
  /** 第3只墨灵（赭墨解锁） */
  thirdSpirit: '墨色渐丰，朱墨可用',
  /** 第5只墨灵（朱墨已解锁，墨灵成群） */
  fifthSpirit: '墨灵成群，它们开始互相靠近',
  /** 首次融合 */
  firstFusion: '两灵相融，新灵诞生',
  /** 赭墨解锁 */
  zheUnlock: '大地之色，赭墨初成',
  /** 朱墨解锁 */
  zhuUnlock: '朱砂入墨，灵性觉醒',
  /** 碧墨解锁 */
  biUnlock: '碧色如翠，墨灵更灵动',
  /** 青墨解锁 */
  qingUnlock: '青出于蓝，沉静致远',
  /** 紫墨解锁 */
  ziUnlock: '紫气东来，万灵可融',
  /** 金墨解锁 */
  jinUnlock: '金墨觉醒，传说中的墨灵将现',
  /** 墨龙诞生（极稀有） */
  molongBorn: '墨龙！千载难逢的奇遇',
};

/** 渐进揭示阶段枚举 */
export const REVEAL_STAGES = {
  /** 沉浸阶段——只有宣纸+引导文字 */
  IMMERSION: 'immersion',
  /** 墨色显现——墨色栏从底部滑入 */
  INK_BAR: 'inkBar',
  /** 分数初现——分数HUD淡入 */
  SCORE_HUD: 'scoreHud',
  /** 墨灵世界——图鉴按钮+完成按钮弹入 */
  GUIDE_FINISH: 'guideFinish',
};
