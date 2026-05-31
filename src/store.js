/**
 * @module store
 * @description 集中状态管理——分数/关卡/设置/游戏统计/叙事状态/长卷数据/多存档
 *              PlayScene 结束时写入 stats，EndScene 读取展示
 *              叙事状态：首次体验标记/累计积分/墨师境界/里程碑日志（跨局持久化）
 *              长卷数据：每局操作的可视化记录
 *              多存档：画卷档案系统（最多5个存档）
 * @exports store
 * @dependencies eventBus, storage, config
 * @status complete
 */

import { eventBus } from './eventBus.js';
import { EVENTS, SPIRIT_CONFIG, NARRATIVE_PROMPTS } from './constants.js';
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
    /** 里程碑日志——所有已触发的里程碑 [{id, text, time, gameIndex}] */
    milestoneLog: [],
    /** 跨局累计融合次数 */
    fusionCountTotal: 0,
    /** 历史最高稀有度 */
    maxRarityEver: 0,
    /** 跨局累计发现的墨灵类型（去重集合） */
    discoveredAllTime: [],
    /** S级评价次数 */
    sGradeCount: 0,
    /** 成就日志——所有已解锁的成就 [{id, time}] */
    achievementLog: [],
    /** 每种墨灵的累计数量 { moyu: 15, moshe: 2, ... } */
    perSpiritCounts: {},
    /** 已兑换消耗的墨灵总数（避免重复兑换） */
    exchangedSpiritCount: 0,
    /** 墨脉余额（中间货币，10墨灵=1墨脉） */
    momaiBalance: 0,
    /** 兑换订单记录 [{id, itemId, price, orderInfo, timestamp}] */
    exchangeOrders: [],
  },
  /** 长卷数据——每局操作的可视化记录 */
  scrollData: {
    /** 本局长卷段落 [{type, inkType, spiritType?, rarity?, position:{x,y}, timestamp}] */
    currentRun: [],
    /** 跨局长卷汇总——每局一段 [{gameIndex, segments, rating, timestamp}] */
    totalSegments: [],
  },
  /** 多存档支持 */
  saves: [],
  /** 当前活动存档ID（null=无存档，使用全局状态） */
  activeSaveId: null,
};

class Store {
  constructor() {
    this._state = { ...defaultState };
    /** 待写入存档的缩略图（base64 JPEG dataURL） */
    this._pendingThumbnail = null;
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

  /** 重置当前局（分数归零，清空本局长卷） */
  resetRun() {
    this._state.score = 0;
    this._state.scrollData.currentRun = [];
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
   * 累加总分 + 局数 + 累计墨灵 + 检测境界提升 + 里程碑检查
   * @param {number} spiritCount - 本局墨灵总数
   * @param {object} spiritTypeDistribution - 本局各墨灵类型数量
   * @param {object} discoveredTypes - 本局发现的墨灵类型
   * @returns {{ realmUp:boolean, oldRealm:string, newRealm:string, newMilestones:array }}
   */
  commitNarrativeProgress(spiritCount = 0, spiritTypeDistribution = {}, discoveredTypes = []) {
    const nar = this._state.narrative;
    const score = this._state.score;

    const oldRealmIndex = this.getInkRealmIndex();
    const oldRealm = this.getInkRealm();

    nar.totalScore += score;

    // 在本局长卷开头追加卷名标题（必须在 gamesPlayed++ 之前，用 +1 得到正确局号）
    this._state.scrollData.currentRun.unshift({
      type: 'chapterTitle',
      text: `第${nar.gamesPlayed + 1}局·${this._autoNameSave()}`,
      gameIndex: nar.gamesPlayed + 1,
      timestamp: Date.now(),
    });

    nar.gamesPlayed++;
    nar.totalSpiritCount += spiritCount;

    // 累计S级
    const rating = this._calcRating(score);
    if (rating.grade === 'S') {
      nar.sGradeCount = (nar.sGradeCount || 0) + 1;
    }

    // 累计各墨灵类型
    if (!nar.perSpiritCounts) nar.perSpiritCounts = {};
    for (const [type, count] of Object.entries(spiritTypeDistribution)) {
      nar.perSpiritCounts[type] = (nar.perSpiritCounts[type] || 0) + count;
    }

    // 跨局累计发现
    if (!nar.discoveredAllTime) nar.discoveredAllTime = [];
    for (const type of discoveredTypes) {
      if (!nar.discoveredAllTime.includes(type)) {
        nar.discoveredAllTime.push(type);
      }
    }

    // 保存本局长卷到跨局汇总
    const scroll = this._state.scrollData;
    if (scroll.currentRun.length > 0) {
      if (!scroll.totalSegments) scroll.totalSegments = [];
      scroll.totalSegments.push({
        gameIndex: nar.gamesPlayed,
        segments: [...scroll.currentRun],
        rating: rating.grade,
        timestamp: Date.now(),
      });
      // 保留最近50局
      if (scroll.totalSegments.length > 50) {
        scroll.totalSegments = scroll.totalSegments.slice(-50);
      }
    }

    const newRealmIndex = this.getInkRealmIndex();
    const newRealm = this.getInkRealm();

    const realmUp = newRealmIndex > oldRealmIndex;
    nar.lastRealmIndex = newRealmIndex;

    // 检查本局新达成的里程碑
    const newMilestones = this._checkEndGameMilestones(nar, rating);

    this._save();
    return { realmUp, oldRealm: oldRealm.name, newRealm: newRealm.name, newMilestones };
  }

  /**
   * 检查游戏结束时触发的里程碑
   * @returns {array} 新达成的里程碑列表
   */
  _checkEndGameMilestones(nar, rating) {
    const newMilestones = [];
    // 单局S级
    if (rating.grade === 'S') {
      newMilestones.push(...this._tryMilestone('sGradeSingle', '一局封神，墨脉贯通'));
      if (nar.sGradeCount >= 3) {
        newMilestones.push(...this._tryMilestone('sGradeTriple', '墨神降临，三度化境大成'));
      }
    }
    // 跨局墨灵数量里程碑
    const total = nar.totalSpiritCount;
    const countMilestones = [
      { id: 'spirit_25', threshold: 25, text: '你的笔已能唤醒远方的墨灵' },
      { id: 'spirit_50', threshold: 50, text: '墨脉如河，灵气涌动不息' },
      { id: 'spirit_100', threshold: 100, text: '百灵齐聚，宣纸已成一方墨境' },
      { id: 'spirit_500', threshold: 500, text: '五百灵聚，你的名字已传入墨脉传说' },
      { id: 'spirit_1000', threshold: 1000, text: '千灵万化，你已是传说中的墨师' },
      { id: 'spirit_5000', threshold: 5000, text: '五千灵归一，天地间的墨灵都知晓你的名号' },
    ];
    for (const m of countMilestones) {
      if (total >= m.threshold) {
        newMilestones.push(...this._tryMilestone(m.id, m.text));
      }
    }
    // 图鉴里程碑
    const discovered = (nar.discoveredAllTime || []).length;
    if (discovered >= 15) {
      newMilestones.push(...this._tryMilestone('allSpirits', '万灵归位，你是真正的墨脉之主'));
    }
    return newMilestones;
  }

  // ──────────────────────────────────────────
  //  里程碑系统
  // ──────────────────────────────────────────

  /**
   * 尝试触发里程碑（如果尚未触发则记录）
   * @param {string} id - 里程碑唯一ID
   * @param {string} text - 叙事文字
   * @returns {array} 新触发的里程碑（0或1条）
   */
  _tryMilestone(id, text) {
    const nar = this._state.narrative;
    if (!nar.milestoneLog) nar.milestoneLog = [];
    if (nar.milestoneLog.some(m => m.id === id)) return [];
    nar.milestoneLog.push({
      id,
      text,
      time: Date.now(),
      gameIndex: nar.gamesPlayed || 0,
    });
    this._save();
    return [{ id, text }];
  }

  /**
   * 检查并触发里程碑（由PlayScene调用）
   * @param {string} id - 里程碑ID
   * @param {string} text - 叙事文字
   * @returns {boolean} 是否为新触发的里程碑
   */
  checkAndRecordMilestone(id, text) {
    const result = this._tryMilestone(id, text);
    return result.length > 0;
  }

  /**
   * 检查里程碑是否已达成
   * @param {string} id
   * @returns {boolean}
   */
  isMilestoneAchieved(id) {
    const log = this._state.narrative.milestoneLog || [];
    return log.some(m => m.id === id);
  }

  /**
   * 获取所有已触发的里程碑
   * @returns {array}
   */
  getMilestoneLog() {
    return this._state.narrative.milestoneLog || [];
  }

  /**
   * 获取本局新达成的里程碑ID集合（用于EndScene高亮）
   * @returns {Set<string>}
   */
  getSessionMilestones() {
    return this._sessionMilestones || new Set();
  }

  /**
   * 记录本局里程碑（由PlayScene调用）
   * @param {string} id
   */
  markSessionMilestone(id) {
    if (!this._sessionMilestones) this._sessionMilestones = new Set();
    this._sessionMilestones.add(id);
  }

  /** 清空本局里程碑记录（新局开始时） */
  clearSessionMilestones() {
    this._sessionMilestones = new Set();
  }

  // ──────────────────────────────────────────
  //  成就系统
  // ──────────────────────────────────────────

  /**
   * 检查某个成就是否已解锁
   * @param {string} achId - 成就id（ach_xxx）
   * @returns {boolean}
   */
  isAchievementUnlocked(achId) {
    const log = this._state.narrative.achievementLog || [];
    return log.some(a => a.id === achId);
  }

  /**
   * 解锁成就（持久化）
   * @param {string} achId - 成就id
   * @returns {object|null} 新解锁的成就对象，或null（已存在）
   */
  unlockAchievement(achId) {
    if (!this._state.narrative.achievementLog) {
      this._state.narrative.achievementLog = [];
    }
    if (this.isAchievementUnlocked(achId)) return null;
    const entry = { id: achId, time: Date.now() };
    this._state.narrative.achievementLog.push(entry);
    this._save();
    return entry;
  }

  /**
   * 获取所有已解锁成就
   * @returns {array}
   */
  getAchievementLog() {
    return this._state.narrative.achievementLog || [];
  }

  /**
   * 获取成就总数和已解锁数
   * @returns {{ total: number, unlocked: number }}
   */
  getAchievementStats() {
    const total = 20; // ACHIEVEMENTS.length
    const unlocked = (this._state.narrative.achievementLog || []).length;
    return { total, unlocked };
  }

  // ──────────────────────────────────────────
  //  长卷数据管理
  // ──────────────────────────────────────────

  /**
   * 向本局长卷添加一个段落
   * @param {{ type:string, inkType:string, spiritType?:string, rarity?:number, position:{x,y} }} segment
   */
  addScrollSegment(segment) {
    if (!this._state.scrollData.currentRun) {
      this._state.scrollData.currentRun = [];
    }

    // 自动补充字段
    const enhanced = { ...segment, timestamp: Date.now() };

    // 如果是 spirit 类型，补充墨灵名称和稀有度标签
    if (segment.type === 'spirit' && segment.spiritType) {
      const conf = SPIRIT_CONFIG[segment.spiritType];
      if (conf) {
        enhanced.spiritName = conf.name;
        enhanced.rarityLabel = '★'.repeat(conf.rarity);
      }
    }

    // 如果是 inkUnlock 类型，补充解锁文案
    if (segment.type === 'inkUnlock' && segment.inkType) {
      const key = segment.inkType + 'Unlock';
      enhanced.narrativeText = NARRATIVE_PROMPTS[key] || '';
    }

    this._state.scrollData.currentRun.push(enhanced);
    this._save();
  }

  /**
   * 获取本局长卷数据
   * @returns {array}
   */
  getCurrentScrollSegments() {
    return (this._state.scrollData && this._state.scrollData.currentRun) || [];
  }

  /**
   * 获取跨局长卷汇总
   * @returns {array}
   */
  getTotalScrollSegments() {
    return (this._state.scrollData && this._state.scrollData.totalSegments) || [];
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
   * 增加跨局融合计数
   * @param {number} delta
   */
  addFusionCountTotal(delta) {
    this._state.narrative.fusionCountTotal = (this._state.narrative.fusionCountTotal || 0) + delta;
    this._save();
  }

  /**
   * 更新历史最高稀有度
   * @param {number} rarity
   */
  updateMaxRarity(rarity) {
    if (rarity > (this._state.narrative.maxRarityEver || 0)) {
      this._state.narrative.maxRarityEver = rarity;
      this._save();
    }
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

  // ──────────────────────────────────────────
  //  墨脉兑换系统
  // ──────────────────────────────────────────

  /**
   * 获取可用墨灵数（总量 - 已兑换消耗量）
   * @returns {number}
   */
  getAvailableSpiritCount() {
    const total = this._state.narrative.totalSpiritCount || 0;
    const exchanged = this._state.narrative.exchangedSpiritCount || 0;
    return Math.max(0, total - exchanged);
  }

  /**
   * 获取墨脉余额
   * @returns {number}
   */
  getMomaiBalance() {
    return this._state.narrative.momaiBalance || 0;
  }

  /**
   * 墨灵兑换墨脉
   * @param {number} spiritCount - 要兑换的墨灵数量（必须是rate的整数倍）
   * @returns {{ success: boolean, momaiGained: number, message: string }}
   */
  exchangeSpiritToMomai(spiritCount) {
    const rate = config.exchange.spiritToMomaiRate;
    const minExchange = config.exchange.minExchange;

    if (spiritCount < minExchange) {
      return { success: false, momaiGained: 0, message: `最少兑换${minExchange}墨灵` };
    }
    if (spiritCount % rate !== 0) {
      return { success: false, momaiGained: 0, message: `请兑换${rate}的整数倍` };
    }

    const available = this.getAvailableSpiritCount();
    if (spiritCount > available) {
      return { success: false, momaiGained: 0, message: '墨灵不足' };
    }

    const momaiGained = spiritCount / rate;
    this._state.narrative.exchangedSpiritCount = (this._state.narrative.exchangedSpiritCount || 0) + spiritCount;
    this._state.narrative.momaiBalance = (this._state.narrative.momaiBalance || 0) + momaiGained;
    this._save();

    return { success: true, momaiGained, message: `成功兑换${momaiGained}墨脉` };
  }

  /**
   * 用墨脉兑换商品
   * @param {string} itemId - 商品ID
   * @param {string} itemName - 商品名称
   * @param {number} price - 商品价格（墨脉）
   * @param {object} orderInfo - 订单信息（收货地址等）
   * @returns {{ success: boolean, message: string }}
   */
  exchangeItem(itemId, itemName, price, orderInfo) {
    const balance = this._state.narrative.momaiBalance || 0;
    if (price > balance) {
      return { success: false, message: '墨脉不足' };
    }

    // 扣除余额
    this._state.narrative.momaiBalance = balance - price;

    // 记录订单
    if (!this._state.narrative.exchangeOrders) {
      this._state.narrative.exchangeOrders = [];
    }
    this._state.narrative.exchangeOrders.push({
      id: 'order_' + Date.now(),
      itemId,
      itemName,
      price,
      orderInfo,
      timestamp: Date.now(),
    });

    this._save();
    return { success: true, message: '兑换成功' };
  }

  /**
   * 获取所有兑换订单
   * @returns {array}
   */
  getExchangeOrders() {
    return this._state.narrative.exchangeOrders || [];
  }

  // ──────────────────────────────────────────
  //  存档系统
  // ──────────────────────────────────────────

  /**
   * 获取所有存档
   * @returns {array}
   */
  getSaves() {
    return this._state.saves || [];
  }

  /**
   * 创建新存档
   * @returns {object} 新存档对象
   */
  createSave() {
    if (!this._state.saves) this._state.saves = [];
    if (this._state.saves.length >= 5) return null; // 最多5个

    const id = 'save_' + Date.now();
    const save = {
      id,
      name: this._autoNameSave(),
      created: Date.now(),
      lastPlayed: Date.now(),
      narrative: JSON.parse(JSON.stringify(this._state.narrative)),
      scrollData: {
        totalSegments: JSON.parse(JSON.stringify(
          (this._state.scrollData && this._state.scrollData.totalSegments) || []
        )),
      },
    };

    this._state.saves.push(save);
    this._state.activeSaveId = id;
    this._save();
    return save;
  }

  /**
   * 加载存档
   * @param {string} id - 存档ID
   * @returns {boolean} 是否成功
   */
  loadSave(id) {
    const saves = this._state.saves || [];
    const save = saves.find(s => s.id === id);
    if (!save) return false;

    // 恢复叙事数据
    if (save.narrative) {
      this._state.narrative = {
        ...this._state.narrative,
        ...save.narrative,
      };
    }
    // 恢复长卷数据
    if (save.scrollData) {
      this._state.scrollData.totalSegments = save.scrollData.totalSegments || [];
    }

    this._state.activeSaveId = id;
    save.lastPlayed = Date.now();
    this._save();
    return true;
  }

  /**
   * 保存当前状态到活动存档
   */
  saveToActiveSlot() {
    const activeId = this._state.activeSaveId;
    if (!activeId) return;
    const saves = this._state.saves || [];
    const save = saves.find(s => s.id === activeId);
    if (!save) return;

    save.narrative = JSON.parse(JSON.stringify(this._state.narrative));
    save.scrollData = {
      totalSegments: JSON.parse(JSON.stringify(
        (this._state.scrollData && this._state.scrollData.totalSegments) || []
      )),
    };
    save.lastPlayed = Date.now();
    save.name = this._autoNameSave();

    // 写入缩略图（如果有待写入的）
    if (this._pendingThumbnail) {
      save.thumbnail = this._pendingThumbnail;
      this._pendingThumbnail = null;
    }

    this._save();
  }

  /**
   * 删除存档
   * @param {string} id
   * @returns {boolean}
   */
  deleteSave(id) {
    if (!this._state.saves) return false;
    const idx = this._state.saves.findIndex(s => s.id === id);
    if (idx === -1) return false;
    this._state.saves.splice(idx, 1);
    if (this._state.activeSaveId === id) {
      this._state.activeSaveId = null;
    }
    this._save();
    return true;
  }

  /**
   * 根据叙事状态自动命名存档
   */
  _autoNameSave() {
    const nar = this._state.narrative;
    const spiritTotal = nar.totalSpiritCount || 0;
    const fusions = nar.fusionCountTotal || 0;
    const sGrades = nar.sGradeCount || 0;
    const discovered = (nar.discoveredAllTime || []).length;

    // 按优先级匹配
    if (spiritTotal >= 1000) return '万灵之卷';
    if (sGrades >= 3) return '化境之卷';
    if (nar.perSpiritCounts && nar.perSpiritCounts.molong >= 1) return '龙吟之卷';
    if (fusions >= 20) return '化灵之卷';
    if (discovered >= 12) return '百灵之卷';
    if (sGrades >= 1) return '封神之卷';
    if (fusions >= 5) return '融灵之卷';
    if (spiritTotal >= 50) return '灵涌之卷';
    if (spiritTotal >= 10) return '墨灵之卷';
    return '初墨之卷';
  }

  /**
   * 根据总分计算评级
   */
  _calcRating(score) {
    const ratings = config.scoring.ratings;
    for (const r of ratings) {
      if (score >= r.min) return r;
    }
    return ratings[ratings.length - 1];
  }

  // ──────────────────────────────────────────
  //  境界系统
  // ──────────────────────────────────────────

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
      // 里程碑系统兼容旧存档
      if (!this._state.narrative.milestoneLog) {
        this._state.narrative.milestoneLog = [];
      }
      if (this._state.narrative.fusionCountTotal === undefined) {
        this._state.narrative.fusionCountTotal = 0;
      }
      if (this._state.narrative.maxRarityEver === undefined) {
        this._state.narrative.maxRarityEver = 0;
      }
      if (!this._state.narrative.discoveredAllTime) {
        this._state.narrative.discoveredAllTime = [];
      }
      if (this._state.narrative.sGradeCount === undefined) {
        this._state.narrative.sGradeCount = 0;
      }
      if (!this._state.narrative.perSpiritCounts) {
        this._state.narrative.perSpiritCounts = {};
      }
      // 成就系统兼容旧存档
      if (!this._state.narrative.achievementLog) {
        this._state.narrative.achievementLog = [];
      }
      // 长卷数据兼容旧存档
      if (!this._state.scrollData) {
        this._state.scrollData = { currentRun: [], totalSegments: [] };
      }
      if (!this._state.scrollData.currentRun) {
        this._state.scrollData.currentRun = [];
      }
      if (!this._state.scrollData.totalSegments) {
        this._state.scrollData.totalSegments = [];
      }
      // 存档系统兼容旧存档
      if (!this._state.saves) {
        this._state.saves = [];
      }
      if (this._state.activeSaveId === undefined) {
        this._state.activeSaveId = null;
      }
      // 墨脉兑换系统兼容旧存档
      if (this._state.narrative.exchangedSpiritCount === undefined) {
        this._state.narrative.exchangedSpiritCount = 0;
      }
      if (this._state.narrative.momaiBalance === undefined) {
        this._state.narrative.momaiBalance = 0;
      }
      if (!this._state.narrative.exchangeOrders) {
        this._state.narrative.exchangeOrders = [];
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
