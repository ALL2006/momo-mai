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
    /** 最细笔画宽度（速度快时）— 模拟毛笔快拉笔锋 */
    minWidth: 1.5,
    /** 最粗笔画宽度（速度慢时）— 模拟毛笔按压 */
    maxWidth: 16,
    /** 速度阈值（px/s），超过此速度笔画达到最细 */
    speedThreshold: 600,
    /** 宽度平滑系数（0~1，越小越平滑，越大越跟随原始值） */
    widthSmooth: 0.3,
    /** 默认墨色 RGBA */
    color: 'rgba(26,26,26,0.85)',
    /** 边缘呼吸波动幅度（px） */
    breathAmp: 0.6,
    /** 边缘呼吸频率 */
    breathFreq: 2.5,
    /** 采样最小间距（px），小于此距离不记录新点 */
    minSampleDist: 2,
    /** 路径平滑迭代次数（Chaikin角切割，2次=柔和曲线） */
    smoothIterations: 2,
    /** 笔画渐隐延迟（秒），完成后经过此时间开始淡出 */
    strokeFadeDelay: 25,
    /** 笔画渐隐持续时间（秒），从开始淡出到完全消失 */
    strokeFadeDuration: 15,
    /** 笔画数量上限，超过后最早的笔画加速渐隐 */
    strokeMaxCount: 30,
  },

  /** 不同墨色的呼吸差异化参数（7种） */
  inkVariants: {
    /** 玄墨（黑）— 默认，平稳 */
    xuan: { breathAmp: 0.6, breathFreq: 2.5 },
    /** 赭墨（赭）— 沉厚，笔画更粗 */
    zhe:  { breathAmp: 0.3, breathFreq: 1.8, maxWidthMultiplier: 1.2 },
    /** 朱墨（红）— 更剧烈的脉动 */
    zhu:  { breathAmp: 1.2, breathFreq: 4.0 },
    /** 碧墨（绿）— 清灵，墨灵漫游更远 */
    bi:   { breathAmp: 0.8, breathFreq: 2.2, wanderDistMultiplier: 1.3 },
    /** 青墨（蓝绿）— 缓慢柔和 */
    qing: { breathAmp: 0.3, breathFreq: 1.5 },
    /** 紫墨（紫）— 神秘，跨墨色融合 */
    zi:   { breathAmp: 1.0, breathFreq: 2.8, crossInkFusion: true },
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

  /** 气流（脉）参数——墨滴沿回路脉动流动 */
  qi: {
    /** 墨滴移动速度（px/s） */
    speed: 50,
    /** 每个回路产生的墨滴数 */
    count: 3,
    /** 墨滴基础半径（px） */
    radius: 3,
    /** 拖尾历史点数 */
    trailLength: 6,
    /** 发光模糊半径（shadowBlur） */
    glowBlur: 4,
    /** 默认墨滴颜色（深墨色，会被回路墨色覆盖） */
    glowColor: 'rgba(50,40,30,0.7)',
    /** 心跳脉冲速度（Hz） */
    pulseSpeed: 1.2,
    /** 心跳脉冲幅度（半径倍数） */
    pulseAmp: 0.35,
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
    idleToWanderChance: 0.12,
    /** 漫游结束后继续探索的概率 */
    exploreChance: 0.2,
    /** 墨灵间排斥力系数（防止扎堆） */
    repulsionStrength: 1.0,
    /** 漫游时横向正弦波幅度（px，增加流动感） */
    wanderWaveAmp: 5,
    /** 漫游时横向正弦波频率 */
    wanderWaveFreq: 3.0,
    /** 点击连锁反应半径（px） */
    chainReactRadius: 80,
    /** 外发光模糊半径（shadowBlur） */
    glowBlur: 10,
    /** 不同稀有度的发光强度 */
    rarityGlow: { 1: 10, 2: 14, 3: 18, 4: 22 },
    /** 墨龙环绕粒子数（★★★★特效） */
    orbitParticleCount: 3,
    /** 解锁金墨所需墨灵数量（旧版兼容，实际使用 unlocks 配置） */
    unlockJinCount: 3,
  },

  /** 多级解锁阈值——累计墨灵数量达到时解锁对应墨色 */
  unlocks: [
    { inkType: 'zhe', threshold: 3,  narrativeKey: 'zheUnlock' },
    { inkType: 'zhu', threshold: 5,  narrativeKey: 'zhuUnlock' },
    { inkType: 'bi',  threshold: 8,  narrativeKey: 'biUnlock' },
    { inkType: 'qing', threshold: 12, narrativeKey: 'qingUnlock' },
    { inkType: 'zi',  threshold: 18, narrativeKey: 'ziUnlock' },
    { inkType: 'jin', threshold: 25, narrativeKey: 'jinUnlock' },
  ],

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

  /** 图鉴按钮参数（右上角圆形按钮） */
  guideButton: {
    /** 按钮视觉半径（px） */
    radius: 20,
    /** 距边缘距离（px） */
    margin: 16,
    /** 背景色（半透明深色） */
    bgColor: 'rgba(30,30,30,0.4)',
    /** 图标颜色 */
    iconColor: 'rgba(245,240,232,0.8)',
    /** 碰撞半径（比视觉大，方便触摸点击） */
    hitRadius: 28,
  },

  /** 完成按钮参数（墨量条下方圆形按钮） */
  finishButton: {
    /** 按钮视觉半径（px） */
    radius: 22,
    /** 距边缘距离（px） */
    margin: 16,
    /** 背景色（半透明深色） */
    bgColor: 'rgba(30,30,30,0.35)',
    /** 图标颜色 */
    iconColor: 'rgba(245,240,232,0.85)',
    /** 碰撞半径 */
    hitRadius: 32,
    /** 显示按钮所需的最少笔画数 */
    minStrokes: 1,
  },

  /** 结算场景参数 */
  endScene: {
    /** 背景色（深墨色） */
    bgColor: '#1a1a1a',
    /** 标题颜色 */
    titleColor: 'rgba(245,240,232,0.9)',
    /** 统计标签颜色 */
    statsColor: 'rgba(245,240,232,0.65)',
    /** 统计数值颜色（金色） */
    statValueColor: 'rgba(255,215,0,0.85)',
    /** 按钮背景色 */
    buttonBg: 'rgba(245,240,232,0.08)',
    /** 按钮边框色 */
    buttonBorder: 'rgba(245,240,232,0.25)',
    /** 按钮文字色 */
    buttonTextColor: 'rgba(245,240,232,0.85)',
    /** 按钮圆角半径（px） */
    buttonRadius: 24,
  },

  /** 飘字特效参数（墨灵诞生时"+1"上飘） */
  floatText: {
    /** 持续时间（秒） */
    duration: 1.0,
    /** 上飘距离（px） */
    floatDist: 40,
    /** 字体大小（px） */
    fontSize: 18,
    /** 文字颜色（金色） */
    color: '#FFD700',
    /** 发光颜色 */
    glowColor: 'rgba(255,215,0,0.6)',
    /** 发光模糊半径（shadowBlur） */
    glowBlur: 8,
  },

  /** 图鉴面板参数 */
  guideScene: {
    /** 面板背景色（暗色宣纸质感） */
    panelBg: 'rgba(30,28,25,0.92)',
    /** 面板边框色 */
    panelBorder: 'rgba(255,215,0,0.15)',
    /** 面板圆角半径 */
    panelRadius: 16,
    /** 标题颜色 */
    titleColor: 'rgba(245,240,232,0.9)',
    /** 统计标签颜色 */
    statsColor: 'rgba(245,240,232,0.65)',
    /** 统计数值颜色（金色） */
    statValueColor: 'rgba(255,215,0,0.85)',
    /** 提示文字颜色 */
    hintColor: 'rgba(245,240,232,0.35)',
    /** 按钮背景色 */
    buttonBg: 'rgba(245,240,232,0.08)',
    /** 按钮边框色 */
    buttonBorder: 'rgba(245,240,232,0.2)',
    /** 按钮文字色 */
    buttonTextColor: 'rgba(245,240,232,0.8)',
    /** 按钮圆角半径 */
    buttonRadius: 20,
  },

  /** 墨量系统参数 */
  inkMeter: {
    /** 每局起始墨量（滴） */
    maxInk: 100,
    /** 墨色消耗系数：玄墨×1.0 / 赭墨×1.1 / 朱墨×1.2 / 碧墨×1.0 / 青墨×0.7 / 紫墨×1.5 / 金墨×2.5 */
    inkCostMultiplier: { xuan: 1.0, zhe: 1.1, zhu: 1.2, bi: 1.0, qing: 0.7, zi: 1.5, jin: 2.5 },
    /** 每像素路径消耗的墨量（×消耗系数） */
    costPerPixel: 0.08,
    /** 回路闭合墨量回收：周长 × 回收系数 */
    loopRecoveryRate: 0.1,
    /** 融合墨量回收（固定值） */
    fusionRecovery: 15,
    /** 低墨量警告阈值（低于此比例闪烁警告） */
    warningRatio: 0.3,
    /** 墨量条高度（px） */
    barHeight: 8,
    /** 墨量条宽度占屏幕比例 */
    barWidthRatio: 0.35,
    /** 墨量条距顶部距离（px） */
    barTopMargin: 10,
    /** 墨量条Y位置（在分数HUD下方） */
    barY: 42,
    /** 墨量耗尽后自动结算延迟（秒） */
    autoEndDelay: 2.0,
    /** 浓墨阈值（>此比例线条清晰） */
    thickThreshold: 0.7,
    /** 淡墨阈值（>此比例线条变细变淡） */
    thinThreshold: 0.3,
  },

  /** 物理碰撞参数 */
  physics: {
    /** 力的影响半径（px） */
    forceRadius: 50,
    /** 弹簧回复力系数 */
    springForce: 3.0,
    /** 速度阻尼系数（0~1，越大衰减越快） */
    damping: 0.95,
    /** 墨灵质量配置（按类型） */
    spiritMass: {
      moyu: 1.0, moshe: 0.6, modie: 0.5,
      molu: 0.8, moxiong: 2.0,
      moque: 1.0, mohu: 0.7,
      mohe: 0.6, mowa: 1.5,
      mogui: 2.0, mojing: 3.0,
      mozhu: 0.8, mofu: 0.5,
      mofeng: 1.2, molong: 2.5,
    },
    /** 碰撞溅射粒子数 */
    splashCount: 5,
    /** 速度阈值（低于此值视为静止，回归缓存） */
    restThreshold: 0.5,
    /** 物理检测频率（每N帧检测一次，墨灵>15时降频） */
    detectInterval: 1,
  },

  /** 叙事提示系统参数 */
  narrative: {
    /** 提示文字淡入时长（秒） */
    promptFadeIn: 0.5,
    /** 提示文字停留时长（秒） */
    promptHold: 1.5,
    /** 提示文字淡出时长（秒） */
    promptFadeOut: 0.5,
    /** 提示文字Y位置（屏幕高度比例） */
    promptY: 0.28,
    /** 提示文字字体大小 */
    promptFontSize: 25,
    /** 提示文字发光模糊半径 */
    promptGlowBlur: 6,
  },

  /** 渐进揭示参数 */
  reveal: {
    /** 引导文字持续时间（秒） */
    guideTextDuration: 2.5,
    /** 墨色栏滑入时长（秒） */
    inkBarSlideDuration: 0.5,
    /** 分数HUD淡入时长（秒） */
    scoreFadeInDuration: 0.5,
    /** 按钮弹入时长（秒） */
    buttonPopDuration: 0.3,
  },

  /** 墨师境界系统参数 */
  realms: [
    { threshold: 0, name: '初学墨童', desc: '刚开始接触墨灵' },
    { threshold: 200, name: '识墨学徒', desc: '能辨识不同墨色' },
    { threshold: 500, name: '御墨行者', desc: '墨灵愿意亲近你' },
    { threshold: 1000, name: '唤灵墨师', desc: '能唤醒高级墨灵' },
    { threshold: 2000, name: '化境墨师', desc: '能使用墨灵技能' },
    { threshold: 5000, name: '墨脉宗师', desc: '金墨随心' },
    { threshold: 10000, name: '万灵墨圣', desc: '所有墨灵臣服' },
    { threshold: 20000, name: '天墨之主', desc: '传说中的境界' },
  ],

  /** 菜单场景参数 */
  menuScene: {
    /** 开场动画：墨滴落下时长（秒） */
    dropDuration: 0.5,
    /** 开场动画：晕开时长（秒） */
    spreadDuration: 0.5,
    /** 开场动画：标题书写时长（秒） */
    writeDuration: 0.8,
    /** 开场动画：副标题渐入时长（秒） */
    subtitleDuration: 0.5,
    /** 开场动画总时长（秒，≤3） */
    totalIntroDuration: 3.0,
    /** 背景流动墨纹速度 */
    flowSpeed: 0.3,
    /** 背景墨灵剪影数量 */
    silhouetteCount: 3,
  },

  /** 设备晃动参数 */
  deviceShake: {
    /** 每种稀有度的惯性系数（0~1，越大越难推动）
     *  ★: 0.2 — 轻飘飘一晃就飞，像水中浮游
     *  ★★: 0.5 — 中等惯性，优雅延迟跟随
     *  ★★★: 0.75 — 较大惯性，小幅漂移
     *  ★★★★: 0.92 — 几乎不动，微微颤动，山岳般沉稳
     */
    inertiaByRarity: { 1: 0.2, 2: 0.5, 3: 0.75, 4: 0.92 },
    /** 弹簧回复力系数（越小回弹越慢） */
    springForce: 0.04,
    /** 晃动速度阻尼（0~1，越大衰减越快） */
    damping: 0.90,
    /** 力的缩放系数（将设备加速度映射到画布像素力） */
    forceScale: 3.0,
    /** 低通滤波平滑系数（0~1，越大响应越快但越抖） */
    smoothing: 0.15,
    /** 加速度归一化上限（m/s²），用于计算intensity 0~1 */
    maxAccel: 20,
    /** 剧烈晃动阈值（m/s²），超过此值触发"震落"效果 */
    shakeThreshold: 15,
    /** 剧烈晃动冷却时间（秒），防止连续触发 */
    shakeCooldown: 1.0,
    /** 震落时墨灵飞散速度倍率 */
    scatterSpeedMultiplier: 3.0,
    /** 晃动时融合距离倍率（晃动时更容易触发融合） */
    fusionDistanceMultiplier: 1.8,
    /** 墨滴飞溅粒子数（剧烈晃动时每个墨灵甩出的粒子数） */
    splashParticleCount: 4,
    /** 呼吸加速倍率（晃动时呼吸频率加快） */
    breathSpeedMultiplier: 2.5,
    /** 惊恐状态持续时间（秒） */
    startledDuration: 0.6,
    /** 惊恐眼睛放大倍率 */
    startledEyeScale: 1.5,
    /** 惊恐发光增强倍率 */
    startledGlowMultiplier: 2.0,
    /** 桌面端鼠标加速度缩放因子 */
    mouseAccelScale: 0.02,
  },

  /** 调试模式 */
  debug: {
    enabled: false,
    showFPS: false,
    showHitbox: false,
  },

  /** 画布摄像机参数（缩放+平移） */
  camera: {
    /** 最小缩放比例 */
    minScale: 0.4,
    /** 最大缩放比例 */
    maxScale: 2.0,
    /** 平滑过渡系数（0~1，越小越平滑） */
    smoothFactor: 0.15,
  },

  /** 积分系统参数 */
  scoring: {
    /** 回路基础得分 */
    basePoints: 10,
    /** 稀有度倍率：★=×1, ★★=×3, ★★★=×8, ★★★★=×20 */
    rarityMultiplier: { 1: 1, 2: 3, 3: 8, 4: 20 },
    /** 融合额外奖励分数 */
    fusionBonus: 25,
    /** 评级阈值（从高到低） */
    ratings: [
      { grade: 'S', min: 150, color: '#FFD700' },
      { grade: 'A', min: 80, color: '#C0C0C0' },
      { grade: 'B', min: 40, color: '#CD7F32' },
      { grade: 'C', min: 15, color: 'rgba(245,240,232,0.6)' },
      { grade: 'D', min: 0, color: 'rgba(245,240,232,0.4)' },
    ],
  },

  /** 多模式参数 */
  modeConfig: {
    /** 模式定义 */
    modes: [
      {
        id: 'free',
        name: '自在墨绘',
        desc: '无限画布，随心而画',
        icon: '🌊',
      },
      {
        id: 'fixed',
        name: '定纸修行',
        desc: '有限画布，笔墨珍贵',
        icon: '📜',
      },
      {
        id: 'challenge',
        name: '墨灵祈唤',
        desc: '目标驱动，召唤墨灵',
        icon: '🎯',
      },
      {
        id: 'zen',
        name: '禅墨',
        desc: '无拘无束，纯粹体验',
        icon: '☸',
      },
      {
        id: 'match',
        name: '墨灵消消乐',
        desc: '三消集灵，限时挑战',
        icon: '✦',
      },
      {
        id: 'report',
        name: '墨脉日报',
        desc: '修行数据，一目了然',
        icon: '📊',
      },
      {
        id: 'summon',
        name: '祈灵仪式',
        desc: '画符祈灵，召唤墨灵',
        icon: '⊛',
      },
      {
        id: 'fusion',
        name: '融合实验室',
        desc: '两灵相融，新灵诞生',
        icon: '◈',
      },
      {
        id: 'paint',
        name: '墨韵画坊',
        desc: 'AI水墨，一幅一世界',
        icon: '🖌',
      },
    ],
    /** 定纸修行模式参数 */
    fixed: {
      /** 画布固定尺寸（逻辑像素） */
      canvasWidth: 375,
      canvasHeight: 500,
      /** 起始墨量比例（相对于默认maxInk） */
      inkRatio: 0.5,
      /** 墨灵栖息地高度（px） */
      habitatHeight: 120,
      /** 栖息地背景色 */
      habitatBg: 'rgba(26,26,26,0.06)',
    },
    /** 墨灵祈唤模式参数 */
    challenge: {
      /** 画布固定尺寸 */
      canvasWidth: 375,
      canvasHeight: 500,
      /** 起始墨量比例 */
      inkRatio: 0.6,
      /** 目标面板高度（px） */
      panelHeight: 70,
      /** 目标面板背景色 */
      panelBg: 'rgba(30,28,25,0.85)',
    },
    /** 禅墨模式参数 */
    zen: {
      /** 墨灵永不消失 */
      spiritImmortal: true,
    },
  },

  /** 融合参数 */
  fusion: {
    /** 融合触发距离（px，两墨灵中心距离小于此值时触发） */
    triggerDist: 22,
    /** 融合动画时长（秒） */
    animDuration: 0.6,
  },

  /** 墨灵召唤仪式参数 */
  summon: {
    /** 墨脉消耗 */
    cost: 3,
    /** 召唤动画时长（秒） */
    animDuration: 3.0,
    /** 稀有度概率表 */
    probabilities: {
      1: 0.50,  // ★
      2: 0.30,  // ★★
      3: 0.15,  // ★★★
      4: 0.05,  // ★★★★
    },
    /** 保底阈值（连续N次未出★★★及以上，第N+1次保底★★★） */
    pityThreshold: 5,
  },

  /** 兑换商城参数 */
  exchange: {
    /** 墨灵→墨脉兑换比（10墨灵 = 1墨脉） */
    spiritToMomaiRate: 10,
    /** 每次兑换的最小墨灵数 */
    minExchange: 10,
    /** 商品网格列数 */
    gridColumns: 2,
    /** 商品卡片间距（px） */
    gridGap: 12,
    /** 商品卡片圆角半径 */
    cardRadius: 12,
    /** 地址表单字段 */
    addressFields: ['name', 'phone', 'region', 'detail'],
  },
};
