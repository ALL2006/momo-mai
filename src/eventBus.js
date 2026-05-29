/**
 * @module eventBus
 * @description 模块间解耦通信——简单发布/订阅模式
 * @exports eventBus
 * @dependencies 无
 * @status partial
 */

class EventBus {
  constructor() {
    /** @type {Map<string, Set<Function>>} */
    this._listeners = new Map();
  }

  /**
   * 订阅事件
   * @param {string} event - 事件名（建议用 constants.EVENTS 中的常量）
   * @param {Function} callback - 回调函数
   * @returns {Function} 取消订阅函数（方便在exit()中调用）
   */
  on(event, callback) {
    if (!this._listeners.has(event)) {
      this._listeners.set(event, new Set());
    }
    this._listeners.get(event).add(callback);

    // 返回取消订阅函数
    return () => this.off(event, callback);
  }

  /**
   * 取消订阅
   * @param {string} event
   * @param {Function} callback
   */
  off(event, callback) {
    const listeners = this._listeners.get(event);
    if (listeners) {
      listeners.delete(callback);
      if (listeners.size === 0) {
        this._listeners.delete(event);
      }
    }
  }

  /**
   * 触发事件
   * @param {string} event
   * @param {*} data - 事件数据
   */
  emit(event, data) {
    const listeners = this._listeners.get(event);
    if (listeners) {
      listeners.forEach(cb => {
        try {
          cb(data);
        } catch (err) {
          console.error(`[EventBus] 事件 "${event}" 回调出错:`, err);
        }
      });
    }
  }

  /** 清除所有监听（场景切换时可用） */
  clear() {
    this._listeners.clear();
  }
}

/** 全局单例 */
export const eventBus = new EventBus();
