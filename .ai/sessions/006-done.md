# Session 006 — 墨灵系统 SpiritManager ✅

日期：2026-05-30
状态：**全部完成**

## 完成内容

### Part 1：config.js 墨灵配置
- ✅ `config.js` 新增 `spirit` 配置块：
  - radius: 12, bornDuration: 1.0, floatAmp: 3, breathAmp: 0.08
  - wanderSpeed: 15, wanderMaxDist: 80, wanderDuration: [3, 5]
  - idleToWanderChance: 0.05, glowBlur: 10, unlockJinCount: 3

### Part 2：SpiritManager.js 墨灵管理器
- ✅ `src/entities/SpiritManager.js` — 完整实现
  - `spawnSpirit(data, inkType)` — 在回路中心诞生墨灵（坐标取节点平均值）
  - `update(dt, nodePositions)` — 更新所有墨灵行为状态机
  - `render(ctx, globalTime)` — 渲染所有墨灵（发光圆+白色高光）
  - `getSpiritCount()` — 返回墨灵总数
  - `setUnlockJinCallback(fn)` — 设置金墨解锁回调
  - `clear()` — 清空所有墨灵

### Part 3：墨灵行为状态机
- ✅ **born（诞生）**：0~1秒，膨胀动画（scale 0→1.1 easeOutBack）+ 透明度淡入
- ✅ **idle（待机）**：sin浮动 ±3px + 呼吸缩放 ±0.08，每秒5%概率进入wander
- ✅ **wander（漫游）**：15px/s向外移动，最远80px，3~5秒后回到home→idle

### Part 4：墨灵渲染
- ✅ 主体：发光圆形（shadowBlur + inkConf.color）
- ✅ 外发光：根据墨色类型取 INK_CONFIG.glowColor
- ✅ 中心白色高光点（偏左上，半径0.3×renderRadius）
- ✅ idle呼吸缩放 + born膨胀动画
- ✅ 不同墨色回路产生不同颜色墨灵

### Part 5：PlayScene 集成
- ✅ 导入 SpiritManager，enter() 中实例化
- ✅ LOOP_DETECTED 回调增加 `spiritMgr.spawnSpirit(data, this._inkType)`
- ✅ update() 中调用 `spiritMgr.update(dt, this._nodePositions)`
- ✅ render() 中第5层渲染墨灵（气流光点之后、回路光晕之前）
- ✅ setUnlockJinCallback → InkBar.unlockJin()
- ✅ exit() 中 `spiritMgr.clear()`

### Part 6：验证
- ✅ vite build 成功（598ms，无报错）
- ✅ dist/ 640K，远低于 8MB 限制
- ✅ SpiritManager 出现在构建产物中（8处引用）

## 改动文件清单

| 文件 | 操作 | 说明 |
|------|------|------|
| `src/config.js` | 修改 | 新增 spirit 配置块（15个参数） |
| `src/entities/SpiritManager.js` | 新增 | 墨灵管理器（~260行） |
| `src/scenes/PlayScene.js` | 修改 | 集成SpiritManager（import/enter/update/render/exit） |

## 架构决策

| 决策 | 原因 |
|------|------|
| Spirit作为内部类不单独导出 | 生命周期由SpiritManager统一管理，外部不需要直接操作Spirit |
| idle→wander概率用 (1-p)^dt | 帧率无关的概率转换，60fps和30fps体验一致 |
| wander结束瞬移回home | 本轮不做过渡动画（保持简单），后续可加缓动 |
| unlockJinCallback通过setter注入 | 解耦SpiritManager和InkBar，SpiritManager不知道InkBar的存在 |
| 回路中心取节点坐标平均值 | 简单高效，对三角形/四边形回路效果良好 |
| born膨胀用easeOutBack过冲 | 给诞生一种"弹出"的生命感，比线性增长更有灵气 |

## 下一步：Session 007 — 墨灵交互 + 粒子爆发 + 音效

墨灵已能诞生和自主行为，但缺少与玩家的交互。下一步做：

### Part 1：墨灵点击交互
- `SpiritManager.hitTest(x, y)` — 点击命中检测
- 点击墨灵触发「欢喜」反应：快速缩放弹跳 + 短暂变色闪烁
- PlayScene 的 INPUT_TAP 事件中调用 hitTest

### Part 2：墨灵诞生粒子爆发
- `src/effects/ParticleBurst.js` — 诞生时从中心向外散射粒子（8~12个）
- 粒子颜色跟随墨色，渐隐消失（0.5秒生命周期）
- 在 LOOP_DETECTED 中触发

### Part 3：音效系统骨架
- `src/core/AudioManager.js` — Web Audio API 骨架
- 回路闭合音（低沉的古琴弦音）+ 墨灵诞生音（清脆铃声）
- 音效用程序生成（oscillator），不依赖音频文件

### Part 4：配置 + 集成 + 验证
- config.js 新增 particle、audio 配置块
- PlayScene 集成粒子+音效
- 构建验证无报错
