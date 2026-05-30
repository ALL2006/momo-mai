# 会话 016-B：多模式扩展

> 优先级：P1
> 依赖：会话016-A（墨色扩展）完成后才能开始
> 预计时长：2-3轮
> 可并行：✅ 可与会话016-C同时进行（文件不冲突）

## 启动指令

先读 E:\douyin-ai-hackathon-2026\CLAUDE.md 和 E:\douyin-ai-hackathon-2026\.ai\STATUS.md，再读 E:\douyin-ai-hackathon-2026\.ai\plan-02-mode-expansion.md。
⚠️ 确认 plan-01（墨色扩展）已完成后再开始。

## 任务

按照 plan-02-mode-expansion.md 的设计，实现4种游戏模式。

## 关键改动文件

### 新增文件（无冲突）
1. `E:\douyin-ai-hackathon-2026\src\scenes\FixedPlayScene.js` — 定纸修行模式（有限画布）
2. `E:\douyin-ai-hackathon-2026\src\scenes\ChallengeScene.js` — 墨灵祈唤模式（目标驱动）
3. `E:\douyin-ai-hackathon-2026\src\scenes\ZenScene.js` — 禅墨模式（纯粹体验）
4. `E:\douyin-ai-hackathon-2026\src\systems\ChallengeManager.js` — 挑战目标管理器

### 改动文件（可能与016-C冲突！注意！）
5. `E:\douyin-ai-hackathon-2026\src\scenes\MenuScene.js` — 新增模式选择界面（⚠️ 016-C也改此文件）
6. `E:\douyin-ai-hackathon-2026\src\config.js` — 新增 modeConfig（⚠️ 016-A已改此文件）

### 冲突规避策略
- MenuScene.js（`E:\douyin-ai-hackathon-2026\src\scenes\MenuScene.js`）：016-B负责模式选择界面的渲染，016-C负责存档入口
  → 建议：016-B先做，016-C后做时在016-B基础上添加存档按钮
- config.js（`E:\douyin-ai-hackathon-2026\src\config.js`）：各自添加自己的配置块，不要改动对方的配置

## 模式差异设计

### FixedPlayScene（定纸修行）
- 继承PlayScene
- Camera固定（禁用缩放/平移）
- 墨量起始减半（maxInk: 50）
- 画布下方增加墨灵栖息地区域
- 结束条件：墨量耗尽 或 手动结束

### ChallengeScene（墨灵祈唤）
- 继承PlayScene（或FixedPlayScene）
- ChallengeManager显示当前目标
- 完成目标后弹出"墨灵故事卡片"
- 多个目标串联（简单→困难）

### ZenScene（禅墨）
- 继承PlayScene
- 移除：分数HUD、完成按钮、墨量限制
- 保留：墨色栏、图鉴按钮、墨灵系统
- 墨灵永不消失（注释掉渐隐逻辑）
- 增加截图按钮（未来功能）

## 验收标准

- MenuScene有模式选择界面
- 4种模式都能进入并正常运行
- 各模式有明确的差异化体验
- 构建成功
