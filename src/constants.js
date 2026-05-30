/**
 * @module constants
 * @description 事件名/状态枚举/墨色类型/墨灵类型——所有魔法字符串集中管理
 * @exports EVENTS, STATES, INK_TYPES, INK_CONFIG, SPIRIT_TYPES, SPIRIT_CONFIG, SPIRIT_ORDER, TEXTS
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

  /** 输入 */
  INPUT_TAP: 'input:tap',
  INPUT_SWIPE: 'input:swipe',
};

/** 墨色类型枚举 */
export const INK_TYPES = {
  /** 玄墨（黑）— 默认经脉，气平稳流动 */
  XUAN: 'xuan',
  /** 朱墨（红）— 放大器，气经过时能量翻倍 */
  ZHU: 'zhu',
  /** 青墨（蓝绿）— 气变慢但传播到所有连接经脉 */
  QING: 'qing',
  /** 金墨（金）— 诞生3只墨灵后解锁，稀有墨灵 */
  JIN: 'jin',
};

/** 墨色视觉配置 */
export const INK_CONFIG = {
  [INK_TYPES.XUAN]: {
    name: '玄墨',
    color: 'rgba(26,26,26,0.85)',
    glowColor: 'rgba(26,26,26,0.3)',
  },
  [INK_TYPES.ZHU]: {
    name: '朱墨',
    color: 'rgba(194,58,43,0.85)',
    glowColor: 'rgba(232,69,58,0.3)',
  },
  [INK_TYPES.QING]: {
    name: '青墨',
    color: 'rgba(42,110,110,0.85)',
    glowColor: 'rgba(63,191,191,0.3)',
  },
  [INK_TYPES.JIN]: {
    name: '金墨',
    color: 'rgba(196,149,58,0.85)',
    glowColor: 'rgba(255,215,0,0.3)',
  },
};

/** 墨灵类型枚举（7种） */
export const SPIRIT_TYPES = {
  /** 墨鱼 — 玄墨+小圆形回路 ★ */
  MOYU: 'moyu',
  /** 墨蛇 — 玄墨+长条形回路 ★ */
  MOSHE: 'moshe',
  /** 墨蝶 — 玄墨+三角形回路(3节点) ★★ */
  MODIE: 'modie',
  /** 墨雀 — 朱墨回路 ★★ */
  MOQUE: 'moque',
  /** 墨龟 — 青墨回路 ★★ */
  MOGUI: 'mogui',
  /** 墨凤 — 金墨+大回路(周长>500px) ★★★ */
  MOFENG: 'mofeng',
  /** 墨龙 — 金墨+嵌套回路(回路内套回路) ★★★★ */
  MOLONG: 'molong',
};

/** 墨灵配置表——每种类型的属性和行为参数 */
export const SPIRIT_CONFIG = {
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
  [SPIRIT_TYPES.MOQUE]: {
    name: '墨雀',
    rarity: 2,
    inkType: INK_TYPES.ZHU,
    imagePath: './assets/images/spirit-moque.png',
    behavior: { radius: 13, wanderSpeed: 25, wanderMaxDist: 110, floatAmp: 4, floatFreq: 2.5 },
  },
  [SPIRIT_TYPES.MOGUI]: {
    name: '墨龟',
    rarity: 2,
    inkType: INK_TYPES.QING,
    imagePath: './assets/images/spirit-mogui.png',
    behavior: { radius: 14, wanderSpeed: 8, wanderMaxDist: 50, floatAmp: 1, floatFreq: 1.0 },
  },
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

/** 墨灵显示顺序（图鉴面板用，从★到★★★★排列） */
export const SPIRIT_ORDER = [
  SPIRIT_TYPES.MOYU,
  SPIRIT_TYPES.MOSHE,
  SPIRIT_TYPES.MODIE,
  SPIRIT_TYPES.MOQUE,
  SPIRIT_TYPES.MOGUI,
  SPIRIT_TYPES.MOFENG,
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
