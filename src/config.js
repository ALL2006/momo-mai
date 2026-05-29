/**
 * @module config
 * @description 所有可调参数集中管理——AI调参只改这一个文件
 * @exports config
 * @dependencies 无
 * @status scaffold
 */

export const config = {
  /** 画布相关 */
  canvas: {
    /** 设计稿宽度（逻辑像素），所有坐标基于此设计稿 */
    designWidth: 375,
    /** 设计稿高度 */
    designHeight: 667,
    /** 背景色 */
    bgColor: '#1A1A2E',
  },

  /** 游戏通用 */
  game: {
    /** 帧率上限（0=不限） */
    maxFPS: 60,
    /** 目标帧时间（毫秒） */
    targetFrameTime: 1000 / 60,
  },

  /** 场景过渡动画时长（秒） */
  transition: {
    duration: 0.3,
  },

  /** 调试模式 */
  debug: {
    enabled: false,
    showFPS: false,
    showHitbox: false,
  },
};
