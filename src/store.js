/**
 * @module store
 * @description 集中状态管理——分数/关卡/设置/游戏统计/叙事状态等全局状态
 *              PlayScene 结束时写入 stats，EndScene 读取展示
 *              叙事状态：首次体验标记/累计积分/墨师境界（跨局持久化）
 * @exports store
 * @dependencies eventBus, storage, config
 * @status complete
 */

import { eventBus } from './eventBus.js';
import { EVENTS } from './constants.js';
import { config } from './config.js';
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
  /** 叙事状态——跨局持久化 */
  narrative: {
    /** 是否从未闭合过回路（首次体验标记） */
    firstLoopEver: true,
    /** 是否从未融合过墨灵 */
    firstFusionEver: true,
    /** 是否从未解锁过金墨 */
    firstJinUnlockEver: true,
    /** 累计总分（跨局求和，用于墨师境界计算） */
    totalScore: 0,
    /** 累计游戏局数 */
    gamesPlayed: 0,
    /** 上一次达到的境界索引（用于检测境界提升） */
    lastRealmIndex: 0,
    /** 累计墨灵总数（跨局求和，用于多级解锁判定） */
    totalSpiritCount: 0,
    /** 已解锁的墨色类型集合（跨局持久化，默认只有玄墨） */
    unlockedInks: ['xuan'],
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

  // ──────────────────────────────────────────
  //  叙事状态管理
  // ──────────────────────────────────────────

  /**
   * 获取叙事状态字段
   * @param {string} key - narrative 对象内的字段名
   * @returns {*}
   */
  getNarrative(key) {
    return this._state.narrative[key];
  }

  /**
   * 设置叙事标记为已完成（firstLoopEver→false 等）
   * @param {string} key - narrative 对象内的字段名
   */
  markNarrativeDone(key) {
    if (this._state.narrative[key] !== undefined) {
      this._state.narrative[key] = false;
      this._save();
    }
  }

  /**
   * 游戏结束时更新叙事累计数据
   * 累加总分 + 局数 + 累计墨灵 + 检测境界提升
   * @param {number} spiritCount - 本局墨灵总数
   * @returns {{ realmUp:boolean, oldRealm:string, newRealm:string }} 境界提升信息
   */
  commitNarrativeProgress(spiritCount = 0) {
    const nar = this._state.narrative;
    const score = this._state.score;

    const oldRealmIndex = this.getInkRealmIndex();
    const oldRealm = this.getInkRealm();

    nar.totalScore += score;
    nar.gamesPlayed++;
    nar.totalSpiritCount += spiritCount;

    const newRealmIndex = this.getInkRealmIndex();
    const newRealm = this.getInkRealm();

    const realmUp = newRealmIndex > oldRealmIndex;
    nar.lastRealmIndex = newRealmIndex;

    this._save();
    return { realmUp, oldRealm: oldRealm.name, newRealm: newRealm.name };
  }

  /**
   * 根据累计总分计算当前墨师境界索引
   * @returns {number} 境界索引（0~7）
   */
  getInkRealmIndex() {
    const total = this._state.narrative.totalScore;
    const realms = config.realms;
    let idx = 0;
    for (let i = realms.length - 1; i >= 0; i--) {
      if (total >= realms[i].threshold) {
        idx = i;
        break;
      }
    }
    return idx;
  }

  /**
   * 获取当前墨师境界对象
   * @returns {{ threshold:number, name:string, desc:string }}
   */
  getInkRealm() {
    const idx = this.getInkRealmIndex();
    return config.realms[idx] || config.realms[0];
  }

  // ──────────────────────────────────────────
  //  多级解锁管理
  // ──────────────────────────────────────────

  /**
   * 获取累计墨灵总数（跨局）
   * @returns {number}
   */
  getTotalSpiritCount() {
    return this._state.narrative.totalSpiritCount || 0;
  }

  /**
   * 增加本局累计墨灵数（由 SpiritManager 调用）
   * @param {number} delta
   */
  addTotalSpiritCount(delta) {
    this._state.narrative.totalSpiritCount = (this._state.narrative.totalSpiritCount || 0) + delta;
    this._save();
  }

  /**
   * 检查墨色是否已解锁
   * @param {string} inkType
   * @returns {boolean}
   */
  isInkUnlocked(inkType) {
    return (this._state.narrative.unlockedInks || []).includes(inkType);
  }

  /**
   * 解锁墨色（持久化）
   * @param {string} inkType
   */
  unlockInk(inkType) {
    if (!this._state.narrative.unlockedInks) {
      this._state.narrative.unlockedInks = ['xuan'];
    }
    if (!this._state.narrative.unlockedInks.includes(inkType)) {
      this._state.narrative.unlockedInks.push(inkType);
      this._save();
    }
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
      if (!this._state.stats.inkDistribution) {
        this._state.stats.inkDistribution = {};
      }
      if (!this._state.stats.spiritTypeDistribution) {
        this._state.stats.spiritTypeDistribution = {};
      }
      if (!this._state.stats.discoveredTypes) {
        this._state.stats.discoveredTypes = [];
      }
      if (!this._state.stats.duration) {
        this._state.stats.duration = 0;
      }
      // 兼容旧存档中缺少 narrative 的情况
      if (!this._state.narrative) {
        this._state.narrative = { ...defaultState.narrative };
      }
      if (this._state.narrative.firstLoopEver === undefined) {
        this._state.narrative.firstLoopEver = true;
      }
      if (this._state.narrative.firstFusionEver === undefined) {
        this._state.narrative.firstFusionEver = true;
      }
      if (this._state.narrative.firstJinUnlockEver === undefined) {
        this._state.narrative.firstJinUnlockEver = true;
      }
      if (this._state.narrative.totalScore === undefined) {
        this._state.narrative.totalScore = 0;
      }
      if (this._state.narrative.gamesPlayed === undefined) {
        this._state.narrative.gamesPlayed = 0;
      }
      if (this._state.narrative.lastRealmIndex === undefined) {
        this._state.narrative.lastRealmIndex = 0;
      }
      // 多级解锁字段兼容旧存档
      if (this._state.narrative.totalSpiritCount === undefined) {
        this._state.narrative.totalSpiritCount = 0;
      }
      if (!this._state.narrative.unlockedInks || !Array.isArray(this._state.narrative.unlockedInks)) {
        this._state.narrative.unlockedInks = ['xuan'];
      }
      // 兼容旧版：如果旧存档已有金墨解锁标记但没有在 unlockedInks 中，补上
      if (!this._state.narrative.firstJinUnlockEver && !this._state.narrative.unlockedInks.includes('jin')) {
        this._state.narrative.unlockedInks.push('jin');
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
