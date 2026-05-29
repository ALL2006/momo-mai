# Session 004 — 气流动画 QiFlowEngine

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

Canvas引擎+宣纸+墨迹渲染已完成。笔画管理器+端点连接检测+回路检测已完成。用户画出的墨迹端点可以自动连接，闭合回路会触发金色光晕。现在需要让回路"活"起来——光点沿回路循环流动。

## 本轮任务

### Part 1：QiFlowEngine 气流引擎

1. **`src/effects/QiFlowEngine.js`** — 气流光点系统
   - 管理所有气流粒子（光点）
   - 每个光点沿笔画路径移动，有拖尾效果（3~5个衰减尾迹点）
   - 光点到达节点时，沿邻接图的连接分支到相邻节点
   - 光点颜色跟随所在回路的墨色（默认玄墨黑色，用glowColor）

2. **粒子参数**：
   - 每个回路产生2~4个光点
   - 光点速度：50~80px/s（可配置）
   - 光点半径：2~3px
   - 拖尾长度：4个历史位置，透明度递减
   - 光点用 `ctx.shadowBlur` 实现发光效果

3. **气流引擎接口**：
   - `addLoop(loop)` — 回路检测到时调用，为其创建光点
   - `update(dt)` — 更新所有光点位置
   - `render(ctx)` — 绘制光点+拖尾
   - `clear()` — 清空所有光点

### Part 2：集成到 PlayScene

1. PlayScene 监听 LOOP_DETECTED 事件，调用 qiFlow.addLoop()
2. update(dt) 中调用 qiFlow.update(dt)
3. render() 中在连接线和光晕之间调用 qiFlow.render(ctx)
4. exit() 中清理

### Part 3：配置参数

在 config.js 中添加：
```js
qi: {
  speed: 60,        // 光点速度 px/s
  count: 3,         // 每个回路产生的光点数
  radius: 2.5,      // 光点半径
  trailLength: 4,   // 拖尾点数
  glowBlur: 6,      // 发光模糊半径
}
```

### Part 4：验证

1. 画三角形回路，看到3个金色光点沿三条边循环流动
2. 每个光点有4个渐隐的拖尾点
3. 画第二个回路，两组光点同时流动互不干扰
4. 无console报错

---

## 不做的事情（本轮不做）

- ❌ 不做墨灵系统
- ❌ 不做四种墨切换
- ❌ 不做音效
- ❌ 不做UI
- ❌ 不做粒子爆发（只做光点流动）

## 约束

- 纯 Canvas 2D，不用第三方库
- 所有文件顶部加标准化注释头
- 注释用中文
- 光点数量合理（总光点<50），不卡顿
- 新模块放在 `src/effects/` 目录下
