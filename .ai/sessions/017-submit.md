# Session 017 启动提示词

## 背景
Session 016-C 完成了叙事里程碑+墨脉长卷+存档体系+模式选择的全部实现。项目代码功能100%完成。

## 当前状态
- 构建成功，git已push
- 所有产品建议已完成
- 叙事系统扩展已完成（里程碑+长卷+存档+模式选择）
- **比赛提交截止：5.31（明天）12:00**

## Part 1：比赛提交准备（优先级最高）
1. 验证ZIP打包：`npm run zip`，检查 submit.zip ≤ 8MB
2. 验证离线运行：在本地浏览器打开 dist/index.html，确认无网络请求
3. 准备飞书项目说明文档（按要求格式）
4. 检查所有功能是否正常（模式选择→游戏→结算→长卷→存档→刷新持久化）

## Part 2：如有时间——最终打磨
- 如果ZIP体积超限，检查并优化图片资源
- 如果发现bug，立即修复
- 优化EndScene时间线节奏（当前12个阶段在4.6秒内，可能太快）

## 不要做的事
- 不要新增功能
- 不要重构已有代码
- 不要修改UI布局（风险大于收益，截止时间紧迫）

## 关键文件
- `E:\douyin-ai-hackathon-2026\CLAUDE.md` — 项目约束和提交清单
- `E:\douyin-ai-hackathon-2026\.ai\STATUS.md` — 完整状态
- `E:\douyin-ai-hackathon-2026\src\store.js` — 集中状态管理
- `E:\douyin-ai-hackathon-2026\src\effects\InkScroll.js` — 长卷渲染
- `E:\douyin-ai-hackathon-2026\src\systems\SaveManager.js` — 存档管理
