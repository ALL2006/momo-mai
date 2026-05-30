/**
 * @module store
 * @description 集中状态管理——分数/关卡/设置/游戏统计等全局状态
 *              PlayScene 结束时写入 stats，EndScene 读取展示
 * @exports store
 * @dependencies eventBus, storage
 * @status complete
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
  /** 游戏统计数据——PlayScene 写入，EndScene/GuideScene 读取 */
  stats: {
    /** 收集的墨灵数量 */
    spiritCount: 0,
    /** 画的笔画数量 */
    strokeCount: 0,
    /** 检测到的回路数量 */
    loopCount: 0,
    /** 各墨色的墨灵数量分布 */
    inkDistribution: {},
    /** 各墨灵类型的数量分布 */
    spiritTypeDistribution: {},
    /** 已发现的墨灵类型列表 */
    discoveredTypes: [],
    /** 游戏时长（秒） */
    duration: 0,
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

  /**
   * 写入游戏统计数据（PlayScene 结束时调用）
   * @param {{ spiritCount:number, strokeCount:number, loopCount:number }} stats
   */
  setStats(stats) {
    this._state.stats = { ...stats };
    this._save();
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
      // 确保 stats 字段结构完整（兼容旧存档）
      if (!this._state.stats) {
        this._state.stats = { ...defaultState.stats };
      }
      // 兼容旧存档中缺少 inkDistribution 的情况
      if (!this._state.stats.inkDistribution) {
        this._state.stats.inkDistribution = {};
      }
      // 兼容旧存档中缺少 spiritTypeDistribution 的情况
      if (!this._state.stats.spiritTypeDistribution) {
        this._state.stats.spiritTypeDistribution = {};
      }
      // 兼容旧存档中缺少 discoveredTypes 的情况
      if (!this._state.stats.discoveredTypes) {
        this._state.stats.discoveredTypes = [];
      }
      // 兼容旧存档中缺少 duration 的情况
      if (!this._state.stats.duration) {
        this._state.stats.duration = 0;
      }
    }
  }

  /** 保存到localStorage */
  _save() {
    saveJSON(STORAGE_KEY, this._state);
  }
}

/** 全局单例 */
export const store = new Store();
