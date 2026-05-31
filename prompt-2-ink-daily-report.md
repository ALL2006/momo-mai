# 提示词 2：墨脉日报（数据可视化）

## 你的任务
在项目 `E:\douyin-ai-hackathon-2026` 中实现"墨脉日报"功能。这是一个独立场景，基于用户跨局游戏数据生成可视化的个人修行报告，包含图表和AI风格评语。

## 项目背景
- 抖音AI黑客松参赛作品，水墨风Canvas游戏"墨脉"
- **纯离线HTML5 Canvas**，ZIP ≤ 8MB，运行在抖音APP WebView
- **技术栈**：Vite构建，纯Canvas渲染（60fps requestAnimationFrame），无DOM、无框架
- **架构**：Scene驱动，每个页面是一个Scene类，通过SceneManager切换
- **数据**：集中状态管理在 `store.js`（localStorage持久化）
- **构建**：`npm run build` 构建，`npm run zip` 打包

## 硬性约束
1. ZIP ≤ 8MB（当前5.3MB，新增功能不能引入新图片资源，纯Canvas绘制所有图表）
2. 纯离线运行，禁止fetch/XMLHttpRequest/外部CDN
3. 移动端竖屏自适应（设计稿375×812）
4. 事件监听器在Scene.exit()时必须清理
5. 代码注释用中文
6. 每个文件顶部必须有标准化注释头：
```js
/**
 * @module ReportScene
 * @description 墨脉日报——跨局游戏数据可视化报告
 * @exports ReportScene
 * @dependencies Scene, store, config, constants
 * @status complete
 */
```

## 需要先读的文件（了解项目架构）
1. `CLAUDE.md` — 项目规则
2. `src/store.js` — **重点**！所有数据来源：
   - `getNarrative('gamesPlayed')` — 总局数
   - `getNarrative('totalScore')` — 累计总分
   - `getNarrative('totalSpiritCount')` — 累计墨灵数
   - `getNarrative('perSpiritCounts')` — 每种墨灵的累计数量 `{ moyu: 15, moshe: 3, ... }`
   - `getNarrative('fusionCountTotal')` — 跨局融合次数
   - `getNarrative('sGradeCount')` — S级次数
   - `getNarrative('discoveredAllTime')` — 已发现墨灵类型列表
   - `getNarrative('milestoneLog')` — 里程碑日志 `[{id, text, time, gameIndex}]`
   - `getNarrative('achievementLog')` — 成就日志
   - `getNarrative('unlockedInks')` — 已解锁墨色
   - `getInkRealm()` — 当前境界
   - `getMomaiBalance()` — 墨脉余额
   - `getTotalScrollSegments()` — 跨局长卷数据
3. `src/constants.js` — `SPIRIT_CONFIG`（墨灵属性）、`SPIRIT_ORDER`、`ACHIEVEMENTS`
4. `src/config.js` — `realms`（8个境界）、`scoring.ratings`
5. `src/core/Scene.js` — Scene基类
6. `src/scenes/EndScene.js` — 参考结算场景的UI风格和动画节奏（分阶段揭示、统计数据渲染）
7. `src/utils/imageUtils.js` — `preloadTransparentSpiritImagesWithCache()` 和 `getSpiritImage(type)`

## 墨脉日报功能设计

### 入口
- 在 `config.js` 的 `modeConfig.modes` 数组中新增 `{ id: 'report', name: '墨脉日报', desc: '修行数据，一目了然', icon: '📊' }`
- 在 `src/scenes/MenuScene.js` 的 `_switchToMode()` 方法中新增 `case 'report'` 路由
- 动态import：`import('./ReportScene.js').then(({ ReportScene }) => { this.game.sceneManager.change(ReportScene); });`

### 场景布局（纵向滚动卡片，分阶段揭示动画）
报告标题："墨脉修行报告"，下方副标题根据当前境界动态变化。

#### 卡片1：总览仪表盘
- **局数** / **累计分数** / **墨灵总数** — 三个大数字横排
- 数字用**计数动画**从0滚动到实际值（参考EndScene的评级动画节奏）
- 金色数字 + 宣纸色背景

#### 卡片2：墨灵收集柱状图
- **水平柱状图**：每种已发现的墨灵一行，柱长度 = 数量比例
- 每行：墨灵透明小图 + 墨灵名 + 数量 + 彩色柱（用墨色对应颜色）
- 未发现的墨灵显示灰色虚线柱
- 柱状图从左到右**生长动画**

#### 卡片3：墨色解锁进度
- 7个墨色的解锁状态环形进度条
- 已解锁的显示实心彩色圆 + 名称
- 未解锁的显示虚线圆 + "???"
- 中心显示解锁比例 "4/7"

#### 卡片4：里程碑时间线
- 纵向时间线，按gameIndex排序
- 每个里程碑：金色圆点 + 文字 + "第N局"标签
- 最多显示最近8条

#### 卡片5：AI风格评语（**重点亮点**）
根据用户数据生成一段个性化评语，**纯模板匹配不需要AI API**：
```
模板选择逻辑：
- totalSpiritCount >= 100: "百灵墨师，你的笔触已能唤醒远方的墨灵"
- sGradeCount >= 3: "三度化境，墨脉在你手中已是随心之物"
- perSpiritCounts.molong >= 1: "唤龙者！千载难逢的奇遇已被你收入囊中"
- fusionCountTotal >= 10: "融合大师，两灵相融的奥秘已被你掌握"
- discoveredAllTime.length >= 10: "图鉴达人，你已发现{X}/15种墨灵"
- gamesPlayed >= 20: "修行不辍，{X}局的坚持已铸就你的墨脉之路"
- 默认: "墨路初启，每一笔都在书写属于你的修行长卷"
```
评语用金色毛笔字风格渲染（shadowBlur + serif字体）。

#### 底部：境界卡片
- 当前境界名 + 描述
- 下一境界的进度条（当前总分/下一境界阈值）
- "距下一境界还需 {X} 分"

### 视觉风格
- 深色背景（和EndScene一致 `#1a1a1a`）— 报告类用深色更有"数据感"
- 卡片用 `rgba(245,240,232,0.04)` 半透明背景
- 数字用金色 `rgba(255,215,0,0.85)`
- 图表柱用各墨色对应颜色
- 分阶段揭示：每张卡片间隔0.3秒从下方淡入滑入

### 交互
- 上下滑动滚动查看报告（实现简单的touch拖拽滚动）
- 点击任意处不可交互（纯展示）
- 底部"返回墨路"按钮

## Canvas图表绘制指南（无第三方库）
- **柱状图**：`ctx.fillRect(x, y, width, height)` + 动画width从0增长
- **进度条**：`ctx.fillRect` 背景 + `ctx.fillRect` 前景（宽度按比例）
- **环形进度**：`ctx.arc()` 画圆弧，`startAngle` 到 `endAngle`
- **时间线**：竖线 `ctx.moveTo/lineTo` + 圆点 `ctx.arc`
- 所有图表动画用 `requestAnimationFrame` + 进度系数 0→1

## 完成后
1. `npm run build` 确保构建成功
2. 检查 submit.zip 大小是否仍 < 8MB
3. git commit 并 push
