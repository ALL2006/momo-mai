# 提示词 3：墨灵召唤仪式（抽卡系统）

## 你的任务
在项目 `E:\douyin-ai-hackathon-2026` 中实现"墨灵召唤仪式"功能。这是一个独立场景，用户消耗墨脉在Canvas上画符文，完成仪式后随机召唤一只墨灵。本质是抽卡系统，但包装成水墨风祈灵仪式。

## 项目背景
- 抖音AI黑客松参赛作品，水墨风Canvas游戏"墨脉"
- **纯离线HTML5 Canvas**，ZIP ≤ 8MB，运行在抖音APP WebView
- **技术栈**：Vite构建，纯Canvas渲染（60fps requestAnimationFrame），无DOM、无框架
- **架构**：Scene驱动，每个页面是一个Scene类，通过SceneManager切换
- **数据**：集中状态管理在 `store.js`（localStorage持久化）
- **构建**：`npm run build` 构建，`npm run zip` 打包

## 硬性约束
1. ZIP ≤ 8MB（当前5.3MB，新增功能不能引入新图片资源，纯Canvas绘制）
2. 纯离线运行，禁止fetch/XMLHttpRequest/外部CDN
3. 移动端竖屏自适应（设计稿375×812）
4. 事件监听器在Scene.exit()时必须清理
5. 代码注释用中文
6. 每个文件顶部必须有标准化注释头：
```js
/**
 * @module SummonScene
 * @description 墨灵召唤仪式——画符祈灵，召唤随机墨灵
 * @exports SummonScene
 * @dependencies Scene, store, config, constants
 * @status complete
 */
```

## 需要先读的文件（了解项目架构）
1. `CLAUDE.md` — 项目规则
2. `src/store.js` — 重点看：
   - `getMomaiBalance()` — 墨脉余额（召唤消耗墨脉）
   - `getAvailableSpiritCount()` — 可用墨灵数
   - `getNarrative('perSpiritCounts')` — 每种墨灵累计数量
   - `getNarrative('unlockedInks')` — 已解锁墨色
   - `addTotalSpiritCount(delta)` — 增加墨灵总数
   - `getNarrative('discoveredAllTime')` — 已发现类型
3. `src/constants.js` — `SPIRIT_CONFIG`（15种墨灵含稀有度1-4）、`SPIRIT_ORDER`、`SPIRIT_TYPES`
4. `src/config.js` — 看 `modeConfig.modes`、`exchange`（兑换参数参考）
5. `src/core/Scene.js` — Scene基类，`enter()/update(dt)/render(ctx)/exit()`
6. `src/scenes/PlayScene.js` — 重点参考 **笔画绘制系统**（StrokeManager），召唤仪式需要类似的Canvas画线逻辑
7. `src/scenes/MatchScene.js` — 参考另一个小游戏场景的结构
8. `src/utils/imageUtils.js` — `preloadTransparentSpiritImagesWithCache()` 和 `getSpiritImage(type)`

## 墨灵召唤仪式功能设计

### 入口
- 在 `config.js` 的 `modeConfig.modes` 数组中新增 `{ id: 'summon', name: '墨灵祈唤仪式', desc: '画符祈灵，召唤墨灵', icon: '⊛' }`
- 在 `src/scenes/MenuScene.js` 的 `_switchToMode()` 方法中新增 `case 'summon'` 路由
- 动态import：`import('./SummonScene.js').then(({ SummonScene }) => { this.game.sceneManager.change(SummonScene); })`

### 场景布局（从上到下）
1. **顶部HUD**：标题"祈灵仪式" + 墨脉余额显示 `✦{balance}`
2. **画符区域**（屏幕中央，占约40%高度）：
   - 一个圆形"法阵"区域（Canvas绘制发光圆环+旋转符文）
   - 用户在法阵内按住并画线（复用笔画渲染逻辑——参考PlayScene的StrokeManager简化版）
   - 法阵背景：缓慢旋转的同心圆环 + 散落的光点粒子
3. **状态提示**：
   - 初始："消耗3墨脉，画下符文召唤墨灵"
   - 绘制中："灵气聚集中..."
   - 完成后：显示结果
4. **底部**：历史召唤记录（最近5次，小图标横排）

### 交互流程
1. **检查墨脉**：余额 < 3 时显示"墨脉不足，需要3墨脉"，按钮灰化
2. **用户画符**：在法阵区域按住滑动，记录笔画路径（和核心玩法类似但简化）
3. **检测笔画形状**：
   - 分析笔画的路径特征（路径长度、包围面积、交叉次数）
   - 简单分类：大圆→高稀有度概率提升，小圆→普通，乱画→保底
   - **不追求精确识别**，只是视觉反馈——本质是随机抽卡
4. **召唤动画**（~3秒）：
   - 笔画消散为粒子
   - 法阵旋转加速，发光增强
   - 中心墨色旋涡（随机墨色）
   - **粒子爆发** + 墨灵从中心浮现（scale从0到1弹跳动画）
5. **结果展示**：
   - 墨灵透明大图居中（用 `getSpiritImage(type)` 获取）
   - 名字 + 稀有度星星（★到★★★★）
   - 稀有度越高，金色光效越强（★★★★有全屏金色粒子雨）
   - 底部"确认"按钮关闭结果
6. **Store更新**：
   - 扣除3墨脉：直接操作 `store._state.narrative.momaiBalance -= 3; store._save()`
   - 新墨灵计入：`store.addTotalSpiritCount(1)`
   - 更新 `perSpiritCounts`

### 抽卡概率表
```
保底机制：
- 基础概率：★ 50%、★★ 30%、★★★ 15%、★★★★ 5%
- 画符面积越大（笔画越长），高稀有度概率微调（最多+10%给★★★）
- 连续5次未出★★★及以上，第6次保底★★★
- ★★★★（墨凤/墨龙）始终只有3%基础概率
```
简化实现：用加权随机数即可。

### 笔画渲染（简化版）
不需要完整的StrokeManager，只需要：
- 记录触摸路径点 `[{x, y, time}]`
- 渲染为带呼吸的墨色线条（参考 `config.ink` 的参数：宽度随速度变化）
- 笔画用金色 `rgba(196,149,58,0.7)` 而不是墨色（仪式感）
- 笔画在"确认"后渐隐消散

### 视觉风格
- 深色背景（比宣纸暗，`rgba(20,18,15,1)`）——仪式感需要暗色调
- 法阵用金色光环 `rgba(196,149,58,0.x)`
- 笔画用金色带发光 `shadowBlur`
- 墨灵出现时对应墨色的径向光晕
- 稀有度光效：
  - ★：简单淡入
  - ★★：弹跳 + 光环
  - ★★★：弹跳 + 光环 + 粒子
  - ★★★★：弹跳 + 金色粒子雨 + 全屏闪光

### 在 config.js 新增配置
```js
summon: {
  cost: 3,              // 墨脉消耗
  animDuration: 3.0,    // 召唤动画时长
  probabilities: {
    1: 0.50,  // ★
    2: 0.30,  // ★★
    3: 0.15,  // ★★★
    4: 0.05,  // ★★★★
  },
  pityThreshold: 5,     // 保底阈值
}
```

## 完成后
1. `npm run build` 确保构建成功
2. 检查 submit.zip 大小是否仍 < 8MB
3. git commit 并 push
