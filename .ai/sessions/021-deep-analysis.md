# Session 021：深度彻底分析当前项目

> 优先级：P0
> 预计时长：1轮
> 目的：纯研究分析，不写代码，不修改任何文件

## 启动指令

先读 `E:\douyin-ai-hackathon-2026\CLAUDE.md` 和 `E:\douyin-ai-hackathon-2026\.ai\STATUS.md`。

## 背景

这是一个已经完工的抖音AI创变者黑客松参赛作品——"墨脉"（MoMai），一个纯离线HTML5 Canvas水墨画创意互动游戏。项目从 Session 001 到 Session 020 经历了完整的开发周期，现已提交。

用户要求：**深度彻底分析了解此项目**。不是代码审查，不是找bug，不是优化建议。是要从架构、设计、实现、产品、创意等全方位深度理解这个项目是什么、怎么做的、为什么这样做。

## 分析维度（全部都要覆盖）

### 1. 项目全景
- 这个项目到底是什么？一句话、一段话、一篇文章分别怎么描述
- 核心创意从哪来？水墨画+Canvas+AI创意的结合点
- 参赛背景和约束条件

### 2. 架构深度分析
- 整体架构设计（Scene驱动、事件总线、集中配置、状态管理）
- 为什么选这个架构？和其他游戏框架对比
- 模块依赖关系图（谁依赖谁）
- 数据流向（用户输入 → 场景 → 渲染）

### 3. 核心系统逐一分析
每个系统要讲清楚：做什么、怎么做的、关键实现细节、设计权衡

- **Canvas渲染引擎**：Game循环、Scene管理、Camera缩放平移、DPR适配
- **宣纸纹理系统**：噪点生成、离屏Canvas缓存
- **墨迹笔画系统**：速度→粗细映射、路径平滑、呼吸波动、宽度缓存复用、梯形连接
- **回路检测系统**：ConnectionDetector + LoopDetector 的工作原理
- **墨灵系统**：15种墨灵、稀有度差异化、行为系统（idle/wander/born）、碰撞检测、融合升级
- **气流动画**：QiFlowEngine 光点沿回路流动
- **粒子系统**：ParticleBurst 对象池、分批渲染优化
- **音效系统**：AudioManager Web Audio API OscillatorNode 生成音效
- **叙事系统**：里程碑、跨局持久化、墨脉长卷
- **存档系统**：SaveManager、localStorage、最多5存档
- **4种模式**：自由墨韵/定纸修行/墨灵祈唤/禅墨的差异

### 4. 性能优化历程
- 离屏Canvas缓存笔画
- 对象池（ParticleBurst）
- shadowBlur热路径优化3处（Session 020）
- 呼吸参数化
- _calcWidths缓存复用
- QiFlowEngine环形缓冲区零GC

### 5. 产品设计分析
- 4种模式的设计意图和目标用户差异
- 墨灵稀有度系统（★★★★）的收集驱动力
- 融合系统的社交分享潜力
- 评分/评级系统的正反馈循环
- 叙事里程碑的情感连接

### 6. 代码质量评估
- 代码组织（目录结构、文件职责划分）
- 注释规范（中文注释、文件头标准注释）
- 错误处理（try-catch兜底）
- 事件清理（Scene.exit移除监听）
- 已知的技术债（P2/P3未修项）

### 7. 完整功能清单
- 列出每一个可交互的功能点
- 每个功能点的触发条件和视觉反馈

### 8. 技术约束下的创意解决方案
- 纯离线、ZIP≤8MB 约束下的音效方案（OscillatorNode合成）
- 15种墨灵的图片资源管理（去背景PNG）
- 移动端竖屏自适应
- 无外部依赖的完整游戏引擎

### 9. 项目演进历程
- 从 Session 001 到 Session 020 的关键里程碑
- 哪些决策改变了项目方向
- 哪些功能是被砍掉的（如物理碰撞）

## 输出要求

- 将完整分析写入 `.ai/sessions/021-analysis.md`
- 分析要详尽到"让完全不了解这个项目的人读完就能完全理解"的程度
- 不要遗漏任何一个系统或模块
- 对每个关键实现细节，指出具体文件和行号
- 不修改任何源码文件

## 仓库结构

```
src/
├── main.js          # 启动入口
├── config.js        # 所有可调参数
├── constants.js     # 事件名/状态枚举
├── eventBus.js      # 事件总线
├── tween.js         # 补间动画
├── store.js         # 集中状态
├── core/            # 引擎层
│   ├── Game.js      # 游戏主循环
│   ├── Scene.js     # 场景基类
│   ├── InputManager.js  # 输入管理
│   ├── AudioManager.js  # 音效管理
│   └── AssetManager.js  # 资源管理
├── scenes/          # 业务场景
│   ├── BootScene.js
│   ├── MenuScene.js
│   ├── PlayScene.js
│   ├── FixedPlayScene.js
│   ├── ChallengeScene.js
│   ├── ZenScene.js
│   ├── EndScene.js
│   └── GuideScene.js
├── entities/        # 游戏对象
│   ├── SpiritManager.js
│   ├── StrokeManager.js
│   ├── ConnectionDetector.js
│   ├── LoopDetector.js
│   ├── QiFlowEngine.js
│   └── InkMeter.js
├── effects/         # 视觉特效
│   ├── ParticleBurst.js
│   ├── FloatText.js
│   ├── NarrativeRenderer.js
│   └── InkScroll.js
├── ui/              # UI组件
│   ├── InkBar.js
│   ├── SpiritGuide.js
│   ├── SaveManager.js
│   └── ChallengeManager.js
├── utils/           # 工具函数
└── styles/          # CSS
```
