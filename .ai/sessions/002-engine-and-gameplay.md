# Session 002 启动提示词 — 确定创意 + 实现引擎核心

> 接上一轮（001-done.md），项目骨架已搭建完成，所有模块可运行。
> 本轮目标：确定创意方向 → 完善引擎 → 实现核心玩法

## 前置：读取上下文

1. 先读 `CLAUDE.md`（AI宪法）
2. 再读 `.ai/STATUS.md`（当前进度）
3. 再读 `.ai/sessions/001-done.md`（上轮完成记录）

## Part 1：确定创意方向（需要用户参与）

当前 PlayScene.js 是占位代码。在写任何玩法前，必须先确定创意方向。

### 约束条件
- 2.5天极限开发（截止5.31 12:00）
- 纯离线Canvas，ZIP ≤ 8MB
- 抖音WebView竖屏，移动端触摸操作
- 关键词：别人点开能立即理解、愿意体验、愿意分享

### 适合2.5天的游戏类型
- **反应类**：颜色匹配/方向判断/快速点击（Flappy Bird式）
- **消除类**：三消/2048/滑动拼接
- **弹跳类**：球弹跳/平台跳跃（Doodle Jump式）
- **节奏类**：按键跟随节拍
- **物理类**：重力球/弹弓投射

### 用户确定创意后要做的
1. 写 `docs/game-flow.md`（完整游戏流程文档）
2. 更新 `CLAUDE.md` 的「作品定位」
3. 更新 `STATUS.md`

## Part 2：完善引擎核心

无论选什么创意，引擎核心需要以下完善：

### Game.js 生命周期
- 添加 `document.visibilitychange` 监听——切后台自动pause，回来自动resume
- 添加全局错误边界（try-catch包裹update/render，出错显示友好提示）

### InputManager 增强
- 添加 `hitTest(x, y, rect)` 便捷方法——判断点击是否在矩形区域内
- 添加 `hitTestCircle(x, y, cx, cy, r)` 圆形点击检测

### Canvas resize 监听
- 在 `utils/canvas.js` 添加 `onResize` 回调
- Game.js 启动时监听 `window.resize`，重新计算画布尺寸

## Part 3：实现主玩法（依赖创意确定）

创意确定后：
1. 设计游戏实体（entities/）
2. 在 PlayScene.js 实现核心逻辑
3. 接入 store 分数系统
4. 添加基础视觉效果（effects/）

## 完成后必须做的
1. 写 `.ai/sessions/002-done.md`
2. 更新 `.ai/STATUS.md`
3. 写 `.ai/sessions/003-xxx.md`（AI自己判断下一步）
