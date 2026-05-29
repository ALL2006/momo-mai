# 项目状态 — 抖音AI创变者黑客松作品

> 每轮AI会话结束后更新此文件。新AI启动时先读本文件。
> 最后更新：2026-05-29（Session 001 — 项目初始化）

## 完成度：5%

```
项目骨架      ██░░░░░░░░  10%  — 搭建中
Canvas引擎    ░░░░░░░░░░   0%  — 未开始
场景系统      ░░░░░░░░░░   0%  — 未开始
核心玩法      ░░░░░░░░░░   0%  — 未开始
交互系统      ░░░░░░░░░░   0%  — 未开始
视觉效果      ░░░░░░░░░░   0%  — 未开始
UI覆盖层      ░░░░░░░░░░   0%  — 未开始
音效          ░░░░░░░░░░   0%  — 未开始
性能优化      ░░░░░░░░░░   0%  — 未开始
提交打包      ░░░░░░░░░░   0%  — 未开始
```

## 已完成

- [x] 目录结构搭建（src/core, src/scenes, src/entities, src/ui, src/effects, src/utils, src/styles, public/assets/*）
- [x] CLAUDE.md — AI宪法
- [x] .ai/STATUS.md — 进度地图
- [x] package.json — Vite + 依赖管理
- [x] vite.config.js — 构建配置
- [x] .gitignore
- [x] index.html — 入口HTML
- [x] README.md
- [x] 4个模板文件（_template-scene/entity/ui/effect.js）
- [x] 核心模块scaffold（Game.js, Scene.js, SceneManager.js, InputManager.js, AudioManager.js, AssetLoader.js）
- [x] 场景scaffold（BootScene.js, MenuScene.js, PlayScene.js, EndScene.js）
- [x] 工具模块scaffold（canvas.js, math.js, storage.js）
- [x] 基础模块scaffold（main.js, config.js, constants.js, eventBus.js, tween.js, store.js）
- [x] main.css 基础样式
- [x] npm install 完成

## 未开始

- [ ] 确定创意方向（docs/game-flow.md）
- [ ] 实现Canvas引擎核心循环（core/Game.js 完善）
- [ ] 实现场景管理（core/Scene.js + SceneManager.js 完善）
- [ ] 实现输入管理（core/InputManager.js 完善）
- [ ] 实现主玩法逻辑（scenes/PlayScene.js）
- [ ] 视觉效果打磨（effects/）
- [ ] UI界面（ui/）
- [ ] 音效（core/AudioManager.js）
- [ ] 性能优化
- [ ] 构建打包测试
- [ ] 抖音虚拟创作平台上传

## 已知问题

（无）

## 下一步

- 确定创意方向
- 实现Canvas引擎核心循环（Game.js + canvas适配）
- 实现场景基类和场景管理器
