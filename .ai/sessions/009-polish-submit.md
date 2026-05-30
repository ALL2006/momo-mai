# Session 009 — 视觉打磨 + 图鉴面板 + 比赛提交准备

日期：2026-05-30
前置阅读：CLAUDE.md → STATUS.md → 本文档

---

## ⚠️ 强制规则

每轮AI在完成代码后必须做：
1. 写 `.ai/sessions/{N}-done.md`
2. 更新 `.ai/STATUS.md`
3. 生成 `.ai/sessions/{N+1}-xxx.md`（含强制规则段）
4. 判断标准：下一个AI读了旧文档会做错事，就必须更新

---

## ⚠️ 路径声明

**项目根路径：`E:\douyin-ai-hackathon-2026\`**

---

## 作品当前状态

核心玩法全部完成，场景流转闭环打通，性能优化完成，构建打包通过（15KB ZIP）。

**已完成的核心闭环**：BootScene → MenuScene → PlayScene（画→连→闭合→墨灵→交互→音效）→ EndScene（统计展示）→ 再画一幅 → PlayScene

**UI层完整**：图鉴按钮（右上角）+ 完成按钮（左上角）+ 墨色栏（底部）

## 本轮任务

### Part 1：墨灵诞生飘字（正反馈强化）

1. **`src/effects/FloatText.js`** — 飘字特效
   - "+1" 文字从墨灵诞生位置上飘
   - 淡入→上移→淡出，持续1秒
   - 金色文字，带轻微缩放（先放大再缩小）
   - 用 Canvas fillText 渲染，shadowBlur 发光
2. **PlayScene 集成**：
   - 在 LOOP_DETECTED 事件中触发飘字
   - 粒子爆发位置 = 飘字位置
   - update + render + exit 清理

### Part 2：图鉴面板基础框架

1. **`src/scenes/GuideScene.js`** — 简单图鉴面板
   - 半透明暗色覆盖层（PlayScene 暂停在下面）
   - 标题"墨灵图鉴"
   - 显示本局已收集的墨灵数量（从 store 读取）
   - 显示每种墨色的数量分布
   - 「返回」按钮 → pop 回 PlayScene
2. **场景流转**：
   - PlayScene → push GuideScene（PlayScene pause）
   - GuideScene → pop → PlayScene resume
3. **数据传递**：
   - PlayScene 在 push 前写入当前统计到 store
   - GuideScene 读取 store.stats

### Part 3：收笔特效

1. **笔画起笔墨滴**：起笔时在起始点画一个小墨滴（小圆+溅射3个小点）
2. **笔画收笔渐隐**：收笔时最后几个点的透明度渐隐（而非突然截断）

### Part 4：比赛提交

1. **最终构建**：`npm run build && npm run zip`
2. **验证 submit.zip 可离线运行**：无外部请求
3. **检查所有硬性约束**：
   - [ ] ZIP ≤ 8MB
   - [ ] 无 fetch/XMLHttpRequest/WebSocket
   - [ ] 无外部跳转
   - [ ] 移动端自适应
   - [ ] try-catch 全局兜底
   - [ ] 只用 localStorage

---

## 不做的事情（本轮不做）

- ❌ 不做背景音乐
- ❌ 不做复杂动画系统
- ❌ 不引入新的 npm 包

## 约束

- 纯 Canvas 2D，不用第三方库
- 所有文件顶部加标准化注释头
- 注释用中文
- ZIP ≤ 8MB
