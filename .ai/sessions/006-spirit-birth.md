# Session 006 — 墨灵系统 SpiritManager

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

**项目根路径：`E:\douyin-ai-hackathon-2026\``**

---

## 作品当前状态

Canvas引擎+宣纸+墨迹渲染完成。笔画管理器+端点连接+回路检测+金色光晕完成。气流光点引擎完成。四种墨切换+底部墨色栏完成。现在需要实现核心玩法——墨灵系统：回路闭合时诞生墨灵，墨灵有自主行为（呼吸+漫游），是游戏最核心的交互对象。

## 本轮任务

### Part 1：墨灵数据模型 + SpiritManager

1. **`src/entities/SpiritManager.js`** — 墨灵管理器
   - 维护墨灵列表（Array<Spirit>）
   - `spawnSpirit(loopData, inkType)` — 在回路中心诞生墨灵
   - `update(dt, nodePositions)` — 更新所有墨灵
   - `render(ctx)` — 渲染所有墨灵
   - `getSpiritCount()` — 返回墨灵总数（金墨解锁用）
   - `clear()` — 清空
   - 当墨灵总数>=3时调用 InkBar.unlockJin()

2. **墨灵数据结构**：
   ```js
   {
     x, y,           // 当前位置
     homeX, homeY,   // 诞生点（回路中心）
     radius: 12,     // 碰撞/渲染半径
     inkType,        // 墨色类型
     phase: 'born',  // born → idle → wander
     bornTime,       // 诞生时间
     age: 0,         // 存活时间（秒）
     angle: 0,       // 漫游方向
     breathPhase,    // 呼吸动画相位（随机）
   }
   ```

### Part 2：墨灵行为状态机

每个墨灵有3个阶段：

1. **born（诞生）**：0~1秒
   - 从回路中心快速膨胀出现（radius 0→12）
   - 透明度 0→1 淡入
   - 1秒后自动转入 idle

2. **idle（待机）**：持续
   - 原地微浮动（sin上下波动±3px）
   - 呼吸脉动（半径 ±1px）
   - 有概率（每秒5%）进入 wander

3. **wander（漫游）**：3~5秒后回到idle
   - 从home位置向外缓慢移动（15px/s）
   - 最远不超过80px
   - 移动结束后返回idle

### Part 3：墨灵渲染

每个墨灵渲染为：
- 主体：发光的圆形（根据墨色类型取 INK_CONFIG 的 color）
- 用 shadowBlur 实现外发光
- 中心有白色高光点
- idle时微微呼吸缩放（1.0 ± 0.08）
- born时有膨胀动画

### Part 4：集成到 PlayScene

1. PlayScene 实例化 SpiritManager
2. 监听 `LOOP_DETECTED` 事件，在回调中调用 `spiritMgr.spawnSpirit(data, this._inkType)`
3. update() 中调用 `spiritMgr.update(dt, this._nodePositions)`
4. render() 中在气流光点之后、回路光晕之前渲染墨灵
5. exit() 清理

### Part 5：配置

`config.js` 新增：
```js
spirit: {
  radius: 12,
  bornDuration: 1.0,
  floatAmp: 3,
  floatFreq: 2.0,
  breathAmp: 0.08,
  breathFreq: 1.5,
  wanderSpeed: 15,
  wanderMaxDist: 80,
  wanderDuration: [3, 5],  // 随机3~5秒
  idleToWanderChance: 0.05, // 每秒5%
  glowBlur: 10,
}
```

### Part 6：验证

1. 画一个闭合回路，回路中心出现墨灵（膨胀动画）
2. 墨灵稳定后微微浮动+呼吸
3. 过一会儿墨灵开始漫游
4. 用不同墨色画回路，墨灵颜色不同
5. 诞生3只墨灵后金墨解锁
6. 无console报错

---

## 不做的事情（本轮不做）

- ❌ 不做墨灵交互（点击/拖拽）
- ❌ 不做音效
- ❌ 不做图鉴系统
- ❌ 不做粒子爆发
- ❌ 不做 EndScene

## 约束

- 纯 Canvas 2D，不用第三方库
- 所有文件顶部加标准化注释头
- 注释用中文
- 不引入新的 npm 包
