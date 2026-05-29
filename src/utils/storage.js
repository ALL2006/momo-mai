/**
 * @module storage
 * @description localStorage封装——安全的读写操作
 * @exports loadJSON, saveJSON, loadValue, saveValue, removeKey
 * @dependencies 无
 * @status partial
 */

const PREFIX = 'hackathon_';

/**
 * 读取JSON数据
 * @param {string} key
 * @returns {*} 解析后的数据，失败返回null
 */
export function loadJSON(key) {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/**
 * 保存JSON数据
 * @param {string} key
 * @param {*} value
 */
export function saveJSON(key, value) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch (e) {
    console.warn('[storage] 保存失败:', e);
  }
}

/**
 * 读取简单值
 * @param {string} key
 * @param {string} [defaultValue='']
 */
export function loadValue(key, defaultValue = '') {
  return localStorage.getItem(PREFIX + key) || defaultValue;
}

/**
 * 保存简单值
 * @param {string} key
 * @param {string} value
 */
export function saveValue(key, value) {
  try {
    localStorage.setItem(PREFIX + key, value);
  } catch (e) {
    console.warn('[storage] 保存失败:', e);
  }
}

/**
 * 删除键
 * @param {string} key
 */
export function removeKey(key) {
  localStorage.removeItem(PREFIX + key);
}
