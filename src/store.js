/**
 * @module store
 * @description 集中状态管理——分数/关卡/设置等全局状态
 * @exports store
 * @dependencies eventBus, storage
 * @status scaffold
 */

import { eventBus } from './eventBus.js';
import { EVENTS } from './constants.js';
import { loadJSON, saveJSON } from './utils/storage.js';

const STORAGE_KEY = 'game_save';

/** 默认状态 */
const defaultState = {
  score: 0,
  bestScore: 0,
  level: 1,
  settings: {
    soundEnabled: true,
    musicEnabled: true,
  },
};

class Store {
  constructor() {
    this._state = { ...defaultState };
    this._load();
  }

  /** 读取状态 */
  get(key) {
    return this._state[key];
  }

  /** 写入状态（同时触发事件） */
  set(key, value) {
    const oldValue = this._state[key];
    this._state[key] = value;
    this._save();

    if (key === 'score') {
      eventBus.emit(EVENTS.SCORE_CHANGE, { value, oldValue });
      // 更新最高分
      if (value > this._state.bestScore) {
        this._state.bestScore = value;
        this._save();
      }
    }
  }

  /** 增加分数 */
  addScore(delta) {
    this.set('score', this._state.score + delta);
  }

  /** 重置当前局（分数归零） */
  resetRun() {
    this._state.score = 0;
  }

  /** 从localStorage恢复 */
  _load() {
    const saved = loadJSON(STORAGE_KEY);
    if (saved) {
      this._state = { ...defaultState, ...saved };
    }
  }

  /** 保存到localStorage */
  _save() {
    saveJSON(STORAGE_KEY, this._state);
  }
}

/** 全局单例 */
export const store = new Store();
