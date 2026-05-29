# Session 003 — 笔画管理器 + 端点检测 + 回路检测

日期：2026-05-29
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

Canvas引擎+宣纸+墨迹渲染已完成。用户可以在宣纸上画平滑的墨迹，速度→粗细映射正常。场景流转 Boot→Menu→Play 工作正常。现在需要让墨迹"活"起来——笔画端点自动连接，闭合回路触发效果。

## 本轮任务

### Part 1：StrokeManager 笔画管理器

1. **`src/entities/StrokeManager.js`** — 笔画数据管理
   - 管理所有已完成的笔画列表
   - 每条笔画存储：{ id, points: [{x,y,time,width}], inkType, nodes: [{x,y}] }
   - `nodes` 是笔画的端点和拐点（简化后的关键点）
   - 提供 `addStroke(points, inkType)` → 提取nodes → 返回stroke对象
   - 提供 `getNodes()` → 返回所有笔画的所有节点（供回路检测用）

2. **节点提取算法**：
   - 起点=第一个点，终点=最后一个点
   - 中间拐点：每隔 N 个点或方向变化>45°时取一个节点
   - 节点数控制在合理范围（单条笔画2~8个节点）

### Part 2：端点检测 + 自动连接

1. **`src/systems/ConnectionDetector.js`** — 端点连接检测
   - 遍历所有笔画的节点，找距离<20px的节点对
   - 自动连接：在两个节点间画一条半透明的连接线
   - 构建邻接图：`Map<nodeId, Set<nodeId>>` — 无向图
   - 笔画完成时触发检测（eventBus STROKE_END事件）

2. **连接线渲染**：
   - 在PlayScene.render()中，绘制连接线（虚线，低透明度）
   - 让用户看到"端点已连接"

### Part 3：回路检测算法

1. **`src/systems/LoopDetector.js`** — 回路检测
   - 输入：邻接图
   - 用 DFS 检测所有简单环（长度>=3的环）
   - 新环触发 `eventBus.emit(EVENTS.LOOP_DETECTED, { loop, nodes })`
   - 记录已检测到的环ID（避免重复触发）

2. **回路闭合特效（简化版）**：
   - 回路区域短暂发光（半透明光晕填充）
   - 0.5秒后消退
   - 后续session再增强（粒子爆发+音效+墨灵诞生）

### Part 4：集成到 PlayScene

1. PlayScene 使用 StrokeManager 管理笔画数据
2. 笔画完成时调用 ConnectionDetector → LoopDetector
3. render() 中绘制：宣纸 → 已有笔画 → 连接线 → 回路光晕 → 当前笔画

### Part 5：验证

1. 画一条线，无连接无回路（正常）
2. 画两条线，端点靠近（<20px），看到连接虚线
3. 画三条线形成三角形，检测到回路，看到光晕
4. 画一个圆（起点终点靠近），检测到回路
5. 无console报错

---

## 不做的事情（本轮不做）

- ❌ 不做气流动画
- ❌ 不做墨灵
- ❌ 不做四种墨切换
- ❌ 不做粒子爆发特效（只做简单光晕）
- ❌ 不做音效
- ❌ 不做MenuScene/BootScene改动

## 约束

- 纯 Canvas 2D，不用第三方库
- 所有文件顶部加标准化注释头
- 注释用中文
- 回路检测算法时间复杂度合理（笔画数<50时不卡顿）
- 新模块放在 `src/entities/` 和 `src/systems/` 目录下
