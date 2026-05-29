/**
 * @module constants
 * @description 事件名/状态枚举/提示文案——所有魔法字符串集中管理
 * @exports EVENTS, STATES, TEXTS
 * @dependencies 无
 * @status scaffold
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

  /** 分数 */
  SCORE_CHANGE: 'score:change',

  /** 输入 */
  INPUT_TAP: 'input:tap',
  INPUT_SWIPE: 'input:swipe',
};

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
  LOADING: '加载中...',
  TAP_TO_START: '点击开始',
  GAME_OVER: '游戏结束',
  SCORE: '得分',
  BEST: '最高分',
  RESTART: '再来一次',
  BACK: '返回',
};
