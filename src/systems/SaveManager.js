/**
 * @module SaveManager
 * @description 存档管理器——画卷档案系统的核心逻辑
 *              封装存档的创建/加载/删除/自动命名等操作
 *              通过 store.js 持久化到 localStorage
 *              最多5个存档，每个约5KB（不含缩略图约20KB）
 * @exports SaveManager
 * @dependencies store
 * @status complete
 */

import { store } from '../store.js';

/** 最大存档数量 */
const MAX_SAVES = 5;

/**
 * 存档管理器（纯逻辑层，不直接渲染UI）
 */
export class SaveManager {
  /**
   * 获取所有存档列表
   * @returns {array} 存档对象数组
   */
  static listSaves() {
    return store.getSaves();
  }

  /**
   * 创建新存档（保存当前叙事+长卷数据）
   * @returns {object|null} 新存档对象，或null（已满）
   */
  static createSave() {
    return store.createSave();
  }

  /**
   * 加载存档（恢复叙事+长卷数据到当前状态）
   * @param {string} id - 存档ID
   * @returns {boolean} 是否成功
   */
  static loadSave(id) {
    return store.loadSave(id);
  }

  /**
   * 删除存档
   * @param {string} id
   * @returns {boolean}
   */
  static deleteSave(id) {
    return store.deleteSave(id);
  }

  /**
   * 保存当前进度到活动存档槽
   * 通常在游戏结束时调用
   */
  static saveToActiveSlot() {
    store.saveToActiveSlot();
  }

  /**
   * 获取当前活动存档ID
   * @returns {string|null}
   */
  static getActiveSaveId() {
    return store.get('activeSaveId');
  }

  /**
   * 检查是否还能创建新存档
   * @returns {boolean}
   */
  static canCreateSave() {
    return (store.getSaves() || []).length < MAX_SAVES;
  }

  /**
   * 获取存档统计摘要（用于UI展示）
   * @param {object} save - 存档对象
   * @returns {object} 摘要数据
   */
  static getSaveSummary(save) {
    if (!save) return null;

    const nar = save.narrative || {};
    return {
      name: save.name || '未命名之卷',
      gamesPlayed: nar.gamesPlayed || 0,
      totalScore: nar.totalScore || 0,
      spiritCount: nar.totalSpiritCount || 0,
      fusionCount: nar.fusionCountTotal || 0,
      discoveredCount: (nar.discoveredAllTime || []).length,
      sGradeCount: nar.sGradeCount || 0,
      created: save.created,
      lastPlayed: save.lastPlayed,
      realmIndex: nar.lastRealmIndex || 0,
    };
  }

  /**
   * 格式化存档的最后游玩时间
   * @param {number} timestamp - 时间戳
   * @returns {string} 格式化字符串
   */
  static formatTime(timestamp) {
    if (!timestamp) return '—';
    const d = new Date(timestamp);
    const month = d.getMonth() + 1;
    const day = d.getDate();
    const hours = d.getHours().toString().padStart(2, '0');
    const mins = d.getMinutes().toString().padStart(2, '0');
    return `${month}/${day} ${hours}:${mins}`;
  }

  /**
   * 捕获Canvas缩略图（150×200 JPEG，约6KB）
   * @param {HTMLCanvasElement} canvas - 游戏主Canvas
   * @returns {string|null} base64 JPEG dataURL，或null（失败时）
   */
  static captureCanvasThumbnail(canvas) {
    if (!canvas) return null;
    try {
      const thumbW = 150;
      const thumbH = 200;
      const thumbCanvas = document.createElement('canvas');
      thumbCanvas.width = thumbW;
      thumbCanvas.height = thumbH;
      const tctx = thumbCanvas.getContext('2d');
      tctx.drawImage(canvas, 0, 0, thumbW, thumbH);
      return thumbCanvas.toDataURL('image/jpeg', 0.6);
    } catch (e) {
      return null;
    }
  }
}
