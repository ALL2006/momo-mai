1 墨脉（MoMai）— 项目深度彻底分析

> 分析人：Claude Code (GLM-5.1) | 日期：2026-05-30 | Session 021
> 目的：从架构、设计、实现、产品、创意等全方位深度理解此项目

---

## 一、项目全景

### 1.1 一句话描述

**墨脉**是一款纯离线 HTML5 Canvas 水墨画创意互动游戏——用户在宣纸纹理画布上用手指画墨线，当墨线交叉形成闭合回路时，回路中会诞生"墨灵"（15种水墨风格的小精灵），玩家通过收集、融合墨灵来追求更高稀有度，体验一个以笔墨为媒的东方美学世界。

### 1.2 一段话描述

墨脉是一个完整的"画→检测→诞生→收集→融合"游戏循环。用户用手指在宣纸纹理的画布上绘制墨迹，系统实时检测笔画交叉点（ConnectionDetector）和闭合回路（LoopDetector），回路形成时自动诞生一只墨灵——类型由墨色和回路形状共同决定（17条规则，7种墨色×不同形状→15种墨灵）。墨灵有自主行为（呼吸浮动+漫游探索），点击触发连锁反应。两个墨灵靠近可融合为更高稀有度的墨灵（最高★★★★）。积分/评级/叙事/存档/多模式形成完整的游戏体验。

### 1.3 核心创意来源

水墨画+Canvas+AI创意的三合一结合点：
- **水墨画**的"留白"、"晕染"、"墨分五色"美学 → 用Canvas 2D技术模拟宣纸纹理、墨迹粗细变化、呼吸脉动
- **回路检测**作为核心交互创新 → 笔画交叉形成闭合区域触发"诞生"，将"画"和"游戏"统一
- **收集/融合**作为驱动力 → 15种墨灵×4级稀有度，形成"画更多→发现更多→融合更强"的正反馈循环

### 1.4 参赛背景

- 赛事：**抖音AI创变者黑客松·山西站**（2026年5月）
- 硬性约束：
  - ZIP ≤ 8MB（最终1.6MB）
  - 纯离线运行（禁止fetch/XHR/WebSocket/CDN）
  - 禁止外部跳转
  - 移动端竖屏自适应
  - 只能用localStorage存储
  - 运行在抖音APP WebView内
- 开发时间：2026-05-29~05-30（约2天，20个AI Session）

---

## 二、架构深度分析

### 2.1 整体架构设计

项目采用 **场景驱动 + 事件总线 + 集中配置 + 集中状态** 的四层架构：

```
┌──────────────────────────────────────────────────┐
│                    main.js                        │  ← 入口：初始化Canvas + 创建Game
├──────────────────────────────────────────────────┤
│                   core/ 引擎层                     │
│  Game → SceneManager → Scene (基类)               │
│  InputManager | AudioManager | AssetLoader | Camera│
├──────────────────────────────────────────────────┤
│                  scenes/ 业务层                    │
│  Boot → Menu → Play/FixedPlay/Challenge/Zen       │
│                    → End / Guide (push/pop)        │
├──────────────────────────────────────────────────┤
│   entities/    systems/      effects/      ui/    │
│  StrokeMgr   ConnDetector  ParticleBurst  InkBar  │
│  SpiritMgr   LoopDetector  FloatText     InkMeter │
│              NarrativeRend  QiFlowEngine  Buttons  │
│              RevealManager  InkScroll     SaveMgr  │
│              ChallengeMgr                         │
├──────────────────────────────────────────────────┤
│          config.js  constants.js  store.js        │
│          eventBus.js  tween.js                    │
└──────────────────────────────────────────────────┘
```

### 2.2 为什么选这个架构

| 对比维度 | 墨脉架构 | Phaser/PixiJS等游戏框架 | 纯React/Vue |
|---------|---------|----------------------|-------------|
| 包体积 | 0KB外部依赖 | 200KB~1MB | 需构建工具链 |
| 离线运行 | 天然支持 | 需打包 | 需构建 |
| Canvas控制 | 完全透明 | 封装层厚 | 不擅长Canvas |
| 定制度 | 100%定制 | 受框架限制 | DOM为主 |
| 学习成本 | 架构简洁直观 | 需学框架API | 不适合游戏 |

**核心原因**：8MB ZIP + 纯离线 + Canvas 2D → 零外部依赖是硬性要求，必须自建引擎。

### 2.3 模块依赖关系图

```
main.js
  └→ Game.js (core/)
       ├→ SceneManager.js → Scene.js (场景基类)
       ├→ InputManager.js (触摸/鼠标统一抽象)
       └→ BootScene.js → MenuScene.js → PlayScene.js (主流程)

PlayScene.js（依赖最多的文件，~1083行）
  ├→ core/Camera.js              (缩放平移)
  ├→ entities/StrokeManager.js    (笔画管理)
  ├→ entities/SpiritManager.js    (墨灵管理)
  ├→ systems/ConnectionDetector.js (连接检测)
  ├→ systems/LoopDetector.js      (回路检测)
  ├→ systems/NarrativeRenderer.js  (叙事渲染)
  ├→ systems/RevealManager.js     (渐进揭示)
  ├→ effects/QiFlowEngine.js      (气流动画)
  ├→ effects/ParticleBurst.js     (粒子爆发)
  ├→ effects/FloatText.js         (飘字特效)
  ├→ ui/InkBar.js                 (墨色栏)
  ├→ ui/InkMeter.js               (墨量计)
  ├→ ui/GuideButton.js            (图鉴按钮)
  ├→ ui/FinishButton.js           (完成按钮)
  ├→ core/AudioManager.js         (音效)
  └→ store.js + config.js + constants.js + eventBus.js

SpiritManager.js (最复杂的实体文件，~1568行)
  └→ config.js + constants.js + eventBus.js + store.js
```

### 2.4 数据流向

```
用户手指触摸
    ↓
InputManager (统一touch/mouse → isDown/x/y/speed)
    ↓
PlayScene.update(dt, input)
    ├→ Camera.screenToWorld() 坐标变换
    ├→ StrokeManager.addStroke() 记录笔画
    ├→ ConnectionDetector.detect() 检测交叉
    ├→ LoopDetector.detect() DFS寻找回路
    │       ↓ 发现回路
    │   eventBus.emit(LOOP_DETECTED)
    │       ↓
    ├→ SpiritManager.spawnSpirit() 诞生墨灵
    │       ↓ 判定类型（17条规则）
    │   eventBus.emit(SPIRIT_BORN)
    │       ↓
    ├→ store.addScore() 积分
    ├→ ParticleBurst.trigger() 粒子特效
    ├→ FloatText.trigger() 飘字
    ├→ AudioManager.playLoopClose() + playSpiritBorn() 音效
    ├→ QiFlowEngine.addLoop() 气流
    ├→ NarrativeRenderer.trigger() 叙事提示
    └→ InkMeter.recover() 墨量回收
```

---

## 三、核心系统逐一分析

### 3.1 Canvas渲染引擎

**文件**：[core/Game.js](src/core/Game.js)（154行）+ [core/Scene.js](src/core/Scene.js)（62行）+ [core/SceneManager.js](src/core/SceneManager.js)（76行）

**做什么**：60fps主循环，场景生命周期管理（enter→update→render→exit），场景栈（change/push/pop）。

**关键实现**：
- `requestAnimationFrame` 驱动，非`setInterval`（保证与屏幕刷新同步）
- dt上限0.1s防止切后台回来一帧跳太大（`Game.js:65`）
- dt防负值 `Math.max(0, ...)`（Session 019审计修复）
- `try-catch`包裹单个场景的update/render，防止单场景崩溃影响主循环
- SceneManager实现真正的**栈**语义：push暂停当前场景，pop恢复

**设计权衡**：
- 不用`setInterval` → 避免帧率不准、后台浪费CPU
- 场景栈而非平面切换 → GuideScene可以push在PlayScene之上，返回时PlayScene状态保留

### 3.2 宣纸纹理系统

**文件**：`PlayScene.js:_generatePaperTexture()` + `MenuScene.js:_generatePaperTexture()`

**做什么**：生成逼真的宣纸纹理背景。

**关键实现**：
- 离屏Canvas缓存（`_paperCanvas`），生成一次，每帧直接`drawImage`
- RGB噪点：遍历每个像素，±12随机偏移（`config.paper.noiseStrength: 12`）
- 纤维线条：60条随机角度/长度的半透明线条模拟纸纤维
- 底色`#f5f0e8`（温暖的米黄色，模拟宣纸）

**设计权衡**：
- 用离屏Canvas而非每帧重新生成 → 性能从O(W×H)每帧变为O(1)
- 噪点强度12是肉眼可见但不干扰画笔的平衡点

### 3.3 墨迹笔画系统

**文件**：[entities/StrokeManager.js](src/entities/StrokeManager.js)（370行）+ `PlayScene.js:_renderStroke()`

**做什么**：用户手指画的墨迹——速度→粗细映射、路径平滑、呼吸波动、梯形连接。

**速度→粗细映射**（`PlayScene.js:_calcWidths()`）：
- 快速划动→细笔锋（`minWidth: 1.5px`）
- 慢速按压→粗笔触（`maxWidth: 16px`）
- 线性插值 + 平滑系数（`widthSmooth: 0.3`，越小越平滑）

**路径平滑**（`StrokeManager.js:smoothPath()`）：
- **Chaikin角切割算法**，2次迭代
- 每次在相邻两点之间插入3/4和1/4位置的新点
- 效果：锯齿折线→平滑曲线

**呼吸波动**（`PlayScene.js:_renderStroke()`）：
- `sin(time × breathFreq + i × 0.3) × breathAmp`
- 7种墨色各有不同的breathFreq和breathAmp
- 玄墨(0.6, 2.5) → 平稳；朱墨(1.2, 4.0) → 剧烈脉动

**梯形连接**：
- 相邻两个圆点之间，用梯形填充间隙，避免断线
- 计算两点连线方向，垂直方向取两个半径的端点形成梯形

**宽度缓存复用**（`_calcWidths`）：
- `this._widthsBuf` 缓存数组，只在长度变化时重新分配
- 避免每帧为每条笔画创建新数组（Session 019优化）

**笔画渐隐**（`PlayScene.js:_checkStrokeFading()`）：
- 25秒延迟后开始淡出，15秒完全消失
- 上限30条笔画，超过后最早的加速淡出

### 3.4 回路检测系统

**文件**：[systems/ConnectionDetector.js](src/systems/ConnectionDetector.js)（133行）+ [systems/LoopDetector.js](src/systems/LoopDetector.js)（160行）

**两阶段检测**：

**阶段1：ConnectionDetector** — 笔画交叉检测
- 从StrokeManager获取所有节点（每条笔画提取端点+转角点，最多8个）
- 不同笔画的节点之间距离<20px → 建立连接
- 构建无向图的邻接表（adjacency）

**阶段2：LoopDetector** — DFS回路检测
- 在邻接表上执行DFS，寻找所有长度≥3的简单环
- **规范化环ID**：节点ID排序后拼接字符串，防止重复检测同一个环
- 发现新环 → `eventBus.emit(LOOP_DETECTED)`

**设计权衡**：
- 两阶段分离 → 连接检测和回路检测各自独立可测
- O(n²)成对检测 → 笔画数有限（≤30条×8节点=240节点），性能可接受
- 距离阈值20px → 平衡精度和容错（手指画线不会完美交叉）

### 3.5 墨灵系统

**文件**：[entities/SpiritManager.js](src/entities/SpiritManager.js)（1568行）— 项目中最大最复杂的文件

#### 15种墨灵·17条判定规则

墨灵类型由 **墨色 + 回路形状特征** 共同决定：

| 墨色 | 特征条件 | 墨灵 | 稀有度 |
|------|---------|------|--------|
| 金墨 | 嵌套回路 | **墨龙** | ★★★★ |
| 金墨 | 周长>500px | 墨凤 | ★★★ |
| 金墨 | 兜底 | 墨凤 | ★★★ |
| 紫墨 | 嵌套回路 | 墨蝠 | ★★★ |
| 紫墨 | 节点≥5 | 墨蛛 | ★★★ |
| 紫墨 | 兜底 | 墨蛛 | ★★★ |
| 青墨 | 周长>400px | 墨鲸 | ★★ |
| 青墨 | 兜底 | 墨龟 | ★★ |
| 碧墨 | 宽高比>2.5 | 墨鹤 | ★★ |
| 碧墨 | 兜底 | 墨蛙 | ★ |
| 朱墨 | 有尖角(<60°) | 墨狐 | ★★ |
| 朱墨 | 兜底 | 墨雀 | ★★ |
| 赭墨 | 周长<150px | 墨熊 | ★★ |
| 赭墨 | 兜底 | 墨鹿 | ★ |
| 玄墨 | 3节点(三角形) | 墨蝶 | ★★ |
| 玄墨 | 宽高比>3 | 墨蛇 | ★ |
| 玄墨 | 兜底 | 墨鱼 | ★ |

**形状特征计算**（`SpiritManager.determineSpiritType()`）：
- 周长（perimeter）：相邻节点间距求和含首尾闭合
- 宽高比（aspectRatio）：AABB包围盒 max(w,h)/min(w,h)
- 节点数（nodeCount）
- 嵌套（isNested）：射线法判断新回路中心是否在已有回路内部
- 尖角（hasSharpAngle）：三向量夹角计算，内角<60°

#### 行为状态机

```
born(1秒) → idle(原地浮动) → wander(向外漫游) → idle → wander → ...
```

- **born**：前半段从回路边缘smoothstep飞入中心，后半段膨胀到正常大小
- **idle**：多层正弦浮动（主频+副频叠加），有概率进入wander（每秒12%概率）
- **wander**：向外漫游，超时/超距后更新锚点（**不回原点**），20%概率继续探索

#### 融合系统

- 触发条件：两个非born阶段墨灵距离<22px + 2秒冷却
- 融合规则：`新稀有度 = min(max(A稀有度, B稀有度) + 1, 4)`
- ★★★★不参与融合（任一方是★★★★都跳过，Session 019修复`&&`→`||`的bug）
- 紫墨系可跨墨色融合（`_canFusion`方法）
- 融合动画：金色双层扩散光环+中心闪光，0.6秒

#### 稀有度视觉差异化

| 稀有度 | 发光blur | 特效 |
|--------|---------|------|
| ★ | 10px | 基础发光 |
| ★★ | 14px | +稍大发光光圈 |
| ★★★ | 18px | +脉冲光环(sin波动) |
| ★★★★ | 22px | +金色粒子环绕(3点) |

#### 图片去背景

- 预加载15张PNG → `_removeBackground()`处理（⚠️ 实际位于SpiritManager.js而非AssetLoader.js，AssetLoader仅提供通用加载基础设施）
- 采样四角5×5像素取平均背景色
- 色差阈值55，<55全透明，55~88半透明（羽化）
- 失败时静默降级为15种代码绘制fallback形状

#### 墨灵间排斥力

O(n²)成对检测，距离<两半径+10px时互相推开，同时更新锚点防止弹回。

### 3.6 气流动画系统

**文件**：[effects/QiFlowEngine.js](src/effects/QiFlowEngine.js)（320行）

**做什么**：回路闭合后，光点沿回路路径脉动流动，模拟"气"的流动。

**关键实现**：
- 每个回路产生3个光点，沿路径匀速移动
- 路径插值：预计算每段长度，通过进度百分比定位
- **心跳脉冲**：双脉冲节奏（lub-dub），模拟真实心跳
- **拖尾效果**：环形缓冲区（Ring Buffer）存储最近6个历史位置，**零GC**

**设计权衡**：
- 环形缓冲区替代数组push/shift → 避免每帧GC（Session 019优化）
- 最多50个粒子 → 性能上限

### 3.7 粒子系统

**文件**：[effects/ParticleBurst.js](src/effects/ParticleBurst.js)（208行）

**做什么**：回路闭合/墨灵诞生时的粒子爆发效果。

**关键实现**：
- **对象池**：预分配60个粒子对象，通过`active`标记管理
- 每次爆发8~12个粒子，向四周散射，0.5秒衰减
- **两阶段批渲染**（Session 020优化）：
  - 第1批：所有发光圆（带shadowBlur）
  - 第2批：所有高光点（无shadowBlur）
  - 优化：2N次save/restore → 2次

### 3.8 音效系统

**文件**：[core/AudioManager.js](src/core/AudioManager.js)（173行）

**做什么**：纯代码生成3种音效，零音频文件。

**三种音效**（全部使用Web Audio API的OscillatorNode）：

| 音效 | 波形 | 频率 | 时长 | 特点 |
|------|------|------|------|------|
| 回路闭合 | triangle | 200→150Hz下滑 | 0.3s | 低沉弦音 |
| 墨灵诞生 | sine | 800Hz固定 | 0.2s | 清脆铃声 |
| 点击墨灵 | sine×2 | 600+900Hz叠加 | 0.15s | 和弦叮声 |

**延迟初始化**：AudioContext在首次用户交互后才创建，避免autoplay政策拦截。

### 3.9 叙事系统

**文件**：[systems/NarrativeRenderer.js](src/systems/NarrativeRenderer.js)（199行）+ `store.js`叙事部分

**做什么**：在关键游戏节点显示毛笔风格叙事文字，建立情感连接。

**触发节点**：
- 首次回路闭合 → "第一只墨灵从墨迹中苏醒"
- 墨色解锁（6个）→ "大地之色，赭墨初成" 等
- 墨龙诞生 → "墨龙！千载难逢的奇遇"
- 融合/数量里程碑 → ✦前缀金色文字

**实现**：
- smoothstep插值实现平滑淡入淡出
- 最多同时显示2条叙事（FIFO队列）
- 文字颜色跟随当前墨色

**里程碑系统**（`constants.js:MILESTONES`，19个里程碑）：
- 累计墨灵数（9级：1/3/10/25/50/100/500/1000/5000）
- 融合次数（3级：1/10/50）
- 稀有度首次（3级：★★/★★★/★★★★）
- 特殊（4个：墨龙×10、S级单局、S级三连、全图鉴）
- 总计 9+3+3+4 = **19个里程碑**（验证更正：原文写17个不准确）

### 3.10 存档系统

**文件**：[systems/SaveManager.js](src/systems/SaveManager.js) + `store.js`存档部分

**做什么**：localStorage持久化，最多5个存档，自动命名。

**自动命名优先级**（按成就匹配）：
万灵之卷 > 化境之卷 > 龙吟之卷 > 化灵之卷 > 百灵之卷 > 封神之卷 > 融灵之卷 > 灵涌之卷 > 墨灵之卷 > 初墨之卷

**存档内容**：叙事数据 + 长卷数据（JSON深拷贝），每存档约5KB。

### 3.11 渐进揭示系统

**文件**：[systems/RevealManager.js](src/systems/RevealManager.js)（270行）

**做什么**：UI元素不是一开始就全部显示，而是随游戏进展逐步出现。

**揭示顺序**：
1. `IMMERSION`：只有宣纸+引导文字"在纸上画一笔"
2. `INK_BAR`：首笔开始画 → 墨色栏从底部滑入（cubic缓动）
3. `SCORE_HUD`：首笔完成 → 分数HUD淡入
4. `GUIDE_FINISH`：首次回路闭合 → 图鉴按钮+完成按钮弹性弹入

**设计意图**：降低首屏信息密度，引导用户自然发现功能。

### 3.12 墨量系统

**文件**：[ui/InkMeter.js](src/ui/InkMeter.js)（257行）

**做什么**：用墨量限制，增加策略性。

- 起始100滴，每像素消耗`costPerPixel × inkCostMultiplier`
- 7种墨色消耗不同：青墨×0.7（省墨）→ 金墨×2.5（奢侈）
- 回路闭合回收墨量（周长×0.1系数）
- 融合回收15滴
- 低墨量（<30%）闪烁警告
- 耗尽后2秒自动结算

### 3.13 4种模式

**模式定义**（`config.modeConfig.modes`）：

| 模式 | 场景 | 特点 | 目标用户 |
|------|------|------|---------|
| 🌊 自在墨绘 | PlayScene | 无限画布，Camera可缩放平移 | 休闲探索型 |
| 📜 定纸修行 | FixedPlayScene | Camera固定，墨量减半，墨灵栖息地 | 限挑战战型 |
| 🎯 墨灵祈唤 | ChallengeScene | 继承FixedPlay + 5串联挑战目标 | 目标驱动型 |
| ☸ 禅墨 | ZenScene | 无分数无墨量，笔画永存 | 纯创作型 |

**继承关系**：
```
PlayScene (自由)
  └→ FixedPlayScene (固定画布+栖息地)
       └→ ChallengeScene (挑战目标)
  └→ ZenScene (无限墨量+不朽墨灵)
```

---

## 四、性能优化历程

### 4.1 离屏Canvas缓存笔画

**位置**：`PlayScene.js:_ensureStrokeCache()`

- 所有已完成笔画渲染到离屏Canvas（3倍设计尺寸，容纳缩放后的笔画）
- 每帧只需`drawImage`一次缓存即可显示所有笔画
- 新笔画追加到缓存尾部（增量更新）
- 笔画淡出时触发全量重建

### 4.2 对象池（ParticleBurst）

- 预分配60个粒子对象，`active`标记管理
- 避免每帧创建/销毁对象→减少GC暂停

### 4.3 shadowBlur热路径优化（Session 020，3处）

这是最关键的性能优化，shadowBlur是Canvas 2D中最昂贵的操作：

**① ParticleBurst分批渲染**：
- 之前：每个粒子独立save/set shadowBlur/fill/restore → 2N次
- 之后：先批量渲染所有发光圆（1次save+shadowBlur设置），再批量渲染高光点 → 2次

**② SpiritManager★★★★轨道粒子**：
- 之前：循环内每个粒子设置shadowBlur/shadowColor/fillStyle → 3×状态切换
- 之后：提到循环外，统一设置1次

**③ PlayScene笔画发光覆盖层**：
- 之前：每个圆点+梯形都触发shadowBlur ≈ 100次
- 之后：所有圆点合并为一条Path2D路径，单次fill触发1次shadowBlur

### 4.4 呼吸参数化

- 呼吸波动幅度/频率作为配置参数，7种墨色差异化
- 避免硬编码`sin(time * 2 + i * 0.3) * 0.6`

### 4.5 _calcWidths缓存复用

- `this._widthsBuf`数组缓存，只在点数增长时重新分配
- 避免每帧每条笔画创建新Float64Array

### 4.6 QiFlowEngine环形缓冲区零GC

- 拖尾历史用Ring Buffer而非push/shift
- 固定大小数组，写指针循环覆盖
- 每帧零内存分配

---

## 五、产品设计分析

### 5.1 四种模式的设计意图

| 维度 | 自在墨绘 | 定纸修行 | 墨灵祈唤 | 禅墨 |
|------|---------|---------|---------|------|
| **核心驱动** | 探索欲 | 资源珍惜感 | 目标成就感 | 创作自由 |
| **压力来源** | 无 | 墨量有限 | 挑战目标+墨量 | 无 |
| **重复游玩** | 中 | 高 | 高（挑战不同） | 低 |
| **新手友好** | ★★★★★ | ★★★ | ★★ | ★★★★ |
| **留存钩子** | 收集+融合 | 稀缺体验 | 挑战完成 | 分享截图 |

### 5.2 稀有度系统的收集驱动力

- ★×4种 → 容易获得，建立初步收集感
- ★★×7种 → 中等难度，需要特定墨色+形状组合
- ★★★×3种 → 高难度，需要紫墨/金墨+特殊条件
- ★★★★×1种（墨龙）→ 极稀有，需要金墨+嵌套回路

**倍率系统**（`rarityMultiplier: {1:1, 2:3, 3:8, 4:20}`）：
- 指数级增长激励玩家追求稀有墨灵
- ★★★★一个回路=200分≈10个★回路

### 5.3 融合系统的社交分享潜力

- 融合产生新墨灵 → "我融合出了墨龙！"的炫耀感
- 金色光环动画 → 视觉冲击力强，适合录屏分享
- 跨墨色融合（紫墨系）→ 增加策略深度

### 5.4 评分/评级系统的正反馈循环

```
画笔画 → 形成回路 → 诞生墨灵 → 获得分数 → 飘字(+N) → 粒子爆发 → 音效
    ↑                                                         ↓
    └───── 渐进揭示更多UI ←───── 评级(S/A/B/C/D) ←──── 总分汇总
```

### 5.5 叙事里程碑的情感连接

- 首次回路："第一只墨灵从墨迹中苏醒" → 惊喜感
- 墨色解锁："紫气东来，万灵可融" → 成就感
- 墨龙诞生："墨龙！千载难逢的奇遇" → 极端稀有事件的仪式感
- 跨局累计（500/1000/5000灵）→ 长期目标

---

## 六、代码质量评估

### 6.1 代码组织

```
src/                     共约 30+ 个模块文件
├── 根目录5个基础设施      main/config/constants/eventBus/tween/store
├── core/ 7个引擎层       Game/Scene/SceneManager/Input/Audio/Asset/Camera
├── scenes/ 8个场景       Boot/Menu/Play/FixedPlay/Challenge/Zen/End/Guide
├── entities/ 2个实体     StrokeManager/SpiritManager
├── systems/ 6个系统      Connection/Loop/Narrative/Reveal/Save/Challenge
├── effects/ 4个特效      ParticleBurst/FloatText/QiFlow/InkScroll
├── ui/ 4个UI组件         InkBar/InkMeter/GuideButton/FinishButton
├── utils/ 3个工具        math/storage/canvas
└── styles/ 1个CSS        main.css
```

**职责划分清晰**：
- `core/` → 不依赖任何业务逻辑，纯引擎功能
- `entities/` → 有状态的游戏对象（笔画、墨灵）
- `systems/` → 无状态的算法/检测/管理
- `effects/` → 纯视觉效果，无游戏逻辑
- `ui/` → 用户界面组件

### 6.2 注释规范

每个文件顶部都有标准化注释头：
```js
/**
 * @module PlayScene
 * @description 主玩法场景
 * @exports PlayScene
 * @dependencies SceneManager, EventBus, InputManager
 * @status complete
 */
```
- 中文注释（评委是中国人）
- 关键算法有详细说明
- 代码段落用`// ───`分隔线组织

### 6.3 错误处理

- `main.js` 全局try-catch兜底 → 显示"哎呀，出错了，请重启试试吧~"
- `Game._loop` 中每个场景的update/render各自try-catch
- `EventBus.emit` 中每个回调try-catch
- `AudioManager` Web Audio不可用时静默降级
- 图片加载失败时静默降级为fallback形状

### 6.4 事件清理

所有Scene.exit()中：
- 调用`eventBus.on()`返回的取消订阅函数（`_unsubLoop`/`_unsubGuide`/`_unsubFusion`）
- 清空各子系统（`_strokeMgr.clear()`/`_spiritMgr.clear()`等）
- 置null释放引用（`_paperCanvas = null`/`_strokeCache = null`）
- BootScene的`setTimeout`在exit中clearTimeout

### 6.5 已知技术债

- P2/P3防御性编码+体验优化 ~34处 → 不影响功能，跳过
- 物理碰撞系统 → 设计了但跳过（复杂度过高风险大）
- 截图功能（ZenScene预留）→ 未实现

---

## 七、完整功能清单

### 7.1 可交互功能点

| # | 功能 | 触发条件 | 视觉反馈 |
|---|------|---------|---------|
| 1 | 画墨线 | 手指/鼠标按下拖动 | 墨迹随手指出现，速度影响粗细 |
| 2 | 回路检测 | 笔画交叉形成闭合区域 | 金色光晕填充回路 + 虚线连接 |
| 3 | 墨灵诞生 | 回路闭合 | 粒子爆发 + 飘字(+N) + 音效 + 从边缘飞入 |
| 4 | 墨灵浮动 | 自动（idle阶段） | 上下浮动 + 呼吸缩放 |
| 5 | 墨灵漫游 | 自动（wander阶段） | 向外缓慢移动 + 横向正弦波 |
| 6 | 点击墨灵 | 手指点击墨灵 | 弹跳缩放 + 亮度闪烁 + 连锁反应 |
| 7 | 墨色切换 | 点击/滑动底部墨栏 | 墨色名称上浮动画 + 脉冲光晕 |
| 8 | 墨灵融合 | 两个墨灵靠近(<22px) | 金色双层光环 + 中心闪光 |
| 9 | 画布缩放 | 双指pinch | 平滑缩放(0.4x~2.0x) |
| 10 | 画布平移 | 双指拖动 | 平滑平移 |
| 11 | 气流流动 | 回路闭合后自动 | 光点沿回路脉动流动 + 拖尾 |
| 12 | 墨量消耗 | 画笔画时 | 顶部墨量条下降 + 低墨量闪烁警告 |
| 13 | 墨量回收 | 回路闭合/融合 | 墨量条回升 |
| 14 | 笔画渐隐 | 笔画完成后25秒 | 缓慢淡出 |
| 15 | 叙事提示 | 首次回路/墨色解锁等 | 毛笔文字淡入淡出 |
| 16 | 图鉴面板 | 点击右上角图鉴按钮 | 15种墨灵图鉴 + 发现状态 |
| 17 | 结算画面 | 点击完成按钮/墨量耗尽 | 评级徽章 + 墨脉长卷 + 统计 |
| 18 | 模式选择 | 菜单点击标题 | 4模式卡片 + 汇聚过渡动画 |
| 19 | 存档面板 | 菜单右下角画卷档案 | 5个存档 + 自动命名 |
| 20 | 墨灵图鉴进度 | 图鉴面板 | 15种墨灵 + 发现/未发现状态 |
| 21 | 里程碑达成 | 跨局累计条件 | ✦前缀金色文字 + EndScene高亮 |
| 22 | 墨脉长卷 | 每局操作自动记录 | EndScene展开动画 + 菜单底部展示 |
| 23 | 挑战目标 | 墨灵祈唤模式 | 目标面板 + 进度追踪 + 故事卡片 |
| 24 | 墨灵栖息地 | 定纸修行模式 | 画布下方墨灵展示区 |
| 25 | 菜单开场动画 | 进入菜单时 | 墨滴落下→晕开→标题书写→副标题渐入 |
| 26 | 渐进揭示 | 首次操作触发 | UI元素逐步出现 |
| 27 | 墨师境界 | 跨局累计总分 | 菜单标题下方境界名称 |
| 28 | 笔画起笔特效 | 开始画笔画 | 墨滴+3点溅射 |
| 29 | 笔画收笔渐隐 | 松开手指 | 尾部渐隐 |

---

## 八、技术约束下的创意解决方案

### 8.1 纯离线、ZIP≤8MB下的音效方案

**问题**：不能加载音频文件（会增加包体积，且OscillatorNode更灵活）。

**解决**：Web Audio API的OscillatorNode纯代码生成音效：
- triangle波→低沉弦音（回路闭合）
- sine波→清脆铃声（墨灵诞生）
- 双sine波叠加→和弦叮声（点击墨灵）
- 延迟初始化AudioContext避免autoplay拦截
- 音效参数全部在config.js中可调

### 8.2 15种墨灵的图片资源管理

**问题**：15张PNG图片，需要去背景才能在宣纸上自然显示。

**解决**：
- 四角采样法自动去背景（采样四角5×5像素取平均背景色）
- 色差阈值55 + 羽化过渡区（55~88）
- 失败时15种代码绘制fallback（每种有独特几何形状）
- 圆形裁剪（`ctx.clip()`）消除矩形边框

### 8.3 移动端竖屏自适应

- DPR适配：`initCanvas()`中根据devicePixelRatio缩放
- DPR上限3（避免高分辨率设备像素过多）
- 设计稿尺寸375×812（iPhone标准竖屏）
- resize防抖150ms

### 8.4 无外部依赖的完整游戏引擎

从零实现了：
- 60fps主循环 + 场景管理
- 事件总线（发布/订阅）
- 补间动画系统（6种缓动函数）
- 状态管理（localStorage持久化）
- 输入管理（touch/mouse统一 + 双指缩放）
- 摄像机系统（平移+缩放+平滑过渡）
- 粒子系统（对象池）
- 音效系统（OscillatorNode）

---

## 九、项目演进历程

### 9.1 关键里程碑

| Session | 日期 | 里程碑 | 影响 |
|---------|------|--------|------|
| 001 | 05-29 | 项目骨架 | 确定架构宪法（CLAUDE.md） |
| 005 | 05-30 | 墨色系统 | 从单色到多色，奠定玩法基础 |
| 010 | 05-30 | 墨灵系统完整版 | 从概念到可玩的核心突破 |
| 012 | 05-30 | 产品功能实现 | 路径平滑+气流重设计+压感模拟 |
| 013 | 05-30 | 游戏化增强 | 融合+积分+评级+墨色切换创新 |
| 016 | 05-30 | 内容深度扩展 | 4墨→7墨，7灵→15灵，+3模式 |
| 019 | 05-30 | 代码审计 | 10个P0/P1修复，ZIP构建 |
| 020 | 05-30 | 性能优化 | shadowBlur热路径3处优化 |

### 9.2 改变项目方向的决策

1. **Session 010**：从"画画工具"变成"画→检测→诞生"游戏 → 核心玩法确立
2. **Session 013**：加入积分/评级/融合 → 从"体验"变成"有目标的收集游戏"
3. **Session 016**：从单模式扩展到4模式 → 覆盖不同用户类型
4. **Session 013**：决定跳过物理碰撞 → 保护核心体验稳定性

### 9.3 被砍掉的功能

- **物理碰撞系统**（Session 013）：墨灵碰撞笔画使笔画变形，需要修改缓存系统，风险大，时间紧迫
- **更多视觉特效**：优先保证核心玩法稳定
- **截图分享**（ZenMode预留）：时间不够

---

## 十、统计数据

### 10.1 代码量

| 目录 | 文件数 | 估计行数 |
|------|--------|---------|
| 根目录基础 | 5 | ~1,450 |
| core/ | 7 | ~800 |
| scenes/ | 8 | ~3,200 |
| entities/ | 2 | ~1,940 |
| systems/ | 6 | ~1,430 |
| effects/ | 4 | ~990 |
| ui/ | 4 | ~960 |
| utils/ | 3 | ~100 |
| **总计** | **~39** | **~10,870** |

### 10.2 配置参数

- `config.js`：~505行，100+个可调参数
- `constants.js`：~397行，15种墨灵配置+17个里程碑+7种墨色

### 10.3 提交包

- submit.zip：1.6MB（限制8MB的20%）
- 在线地址：https://www.masyun.site/momo/?v=21

---

## 十一、架构亮点总结

1. **事件驱动的极致解耦**：模块间零直接依赖，全部通过eventBus通信。PlayScene不直接调用SpiritManager的方法，而是监听`LOOP_DETECTED`事件。
2. **配置集中到极致**：`config.js`包含100+个参数，AI调参只改这一个文件。
3. **渐进揭示的UX设计**：不是一上来就显示所有UI，而是随用户操作逐步出现——降低认知负荷。
4. **离线Canvas缓存**：笔画渲染到离屏Canvas，每帧O(1)显示，只在笔画变化时更新。
5. **对象池+批渲染**：粒子系统预分配+两阶段渲染，shadowBlur从O(N)降到O(1)。
6. **跨局持久化**：叙事进度/里程碑/墨色解锁/长卷数据全部跨局保存在localStorage。
7. **优雅降级**：图片加载失败→代码绘制fallback，Web Audio不可用→静默无音效。
8. **Scene栈**：push/pop支持场景叠加（GuideScene在PlayScene之上），返回时状态保留。

---

*本分析覆盖了墨脉项目的架构、设计、实现、产品、创意、性能、演进等全部维度。读者应能从本文完全理解此项目的技术全貌和设计哲学。*
