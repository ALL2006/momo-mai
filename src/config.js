/**
 * @module config
 * @description 所有可调参数集中管理——AI调参只改这一个文件
 * @exports config
 * @dependencies 无
 * @status complete
 */

export const config = {
  /** 画布相关 */
  canvas: {
    /** 设计稿宽度（逻辑像素），所有坐标基于此设计稿 */
    designWidth: 375,
    /** 设计稿高度 */
    designHeight: 812,
    /** 背景色（宣纸色） */
    bgColor: '#f5f0e8',
    /** DPR上限（避免高分辨率设备像素过多导致性能问题） */
    maxDPR: 3,
  },

  /** 墨迹参数 */
  ink: {
    /** 最细笔画宽度（速度快时） */
    minWidth: 2,
    /** 最粗笔画宽度（速度慢时） */
    maxWidth: 12,
    /** 速度阈值（px/s），超过此速度笔画达到最细 */
    speedThreshold: 800,
    /** 宽度平滑系数（0~1，越小越平滑，越大越跟随原始值） */
    widthSmooth: 0.35,
    /** 默认墨色 RGBA */
    color: 'rgba(26,26,26,0.85)',
    /** 边缘呼吸波动幅度（px） */
    breathAmp: 0.6,
    /** 边缘呼吸频率 */
    breathFreq: 2.5,
    /** 采样最小间距（px），小于此距离不记录新点 */
    minSampleDist: 2,
  },

  /** 不同墨色的呼吸差异化参数 */
  inkVariants: {
    /** 玄墨（黑）— 默认，平稳 */
    xuan: { breathAmp: 0.6, breathFreq: 2.5 },
    /** 朱墨（红）— 更剧烈的脉动 */
    zhu:  { breathAmp: 1.2, breathFreq: 4.0 },
    /** 青墨（蓝绿）— 缓慢柔和 */
    qing: { breathAmp: 0.3, breathFreq: 1.5 },
    /** 金墨（金）— 华丽闪光 */
    jin:  { breathAmp: 0.8, breathFreq: 3.0 },
  },

  /** 底部墨色栏参数 */
  inkBar: {
    /** 墨栏高度（px） */
    height: 56,
    /** 墨色按钮半径（px） */
    buttonSize: 18,
    /** 按钮水平间距（px） */
    spacing: 20,
    /** 墨栏背景色 */
    bgColor: 'rgba(30,30,30,0.3)',
    /** 选中时发光半径 */
    activeGlow: 8,
    /** 锁定状态透明度 */
    lockAlpha: 0.4,
  },

  /** 宣纸纹理参数 */
  paper: {
    /** 底色 */
    baseColor: '#f5f0e8',
    /** 噪点强度（RGB偏移范围，±此值） */
    noiseStrength: 12,
    /** 纤维线条数量 */
    fiberCount: 60,
  },

  /** 游戏通用 */
  game: {
    /** 帧率上限（0=不限） */
    maxFPS: 60,
    /** 目标帧时间（毫秒） */
    targetFrameTime: 1000 / 60,
  },

  /** 气流光点参数 */
  qi: {
    /** 光点移动速度（px/s） */
    speed: 60,
    /** 每个回路产生的光点数 */
    count: 3,
    /** 光点半径（px） */
    radius: 2.5,
    /** 拖尾历史点数 */
    trailLength: 4,
    /** 发光模糊半径（shadowBlur） */
    glowBlur: 6,
    /** 光点发光颜色（RGBA） */
    glowColor: 'rgba(255,215,0,0.7)',
  },

  /** 墨灵参数 */
  spirit: {
    /** 墨灵渲染/碰撞半径（px） */
    radius: 12,
    /** 诞生膨胀动画时长（秒） */
    bornDuration: 1.0,
    /** idle时上下浮动幅度（px） */
    floatAmp: 3,
    /** idle时上下浮动频率 */
    floatFreq: 2.0,
    /** idle时呼吸缩放幅度（比例，1.0 ± 此值） */
    breathAmp: 0.08,
    /** idle时呼吸频率 */
    breathFreq: 1.5,
    /** 漫游移动速度（px/s） */
    wanderSpeed: 15,
    /** 漫游最大距离（px，从home出发） */
    wanderMaxDist: 80,
    /** 漫游持续时间范围（秒） */
    wanderDuration: [3, 5],
    /** idle→wander 转换概率（每秒） */
    idleToWanderChance: 0.05,
    /** 外发光模糊半径（shadowBlur） */
    glowBlur: 10,
    /** 解锁金墨所需墨灵数量 */
    unlockJinCount: 3,
  },

  /** 粒子爆发参数 */
  particle: {
    /** 粒子数量范围 [min, max] */
    count: [8, 12],
    /** 初速度范围 [min, max] px/s */
    speed: [40, 80],
    /** 粒子生命周期（秒） */
    life: 0.5,
    /** 初始半径（px） */
    radius: 3,
    /** 发光模糊半径（shadowBlur） */
    glowBlur: 4,
  },

  /** 音效参数 */
  audio: {
    /** 是否启用音效 */
    enabled: true,
    /** 主音量（0~1） */
    masterVolume: 0.3,
  },

  /** 调试模式 */
  debug: {
    enabled: false,
    showFPS: false,
    showHitbox: false,
  },
};
