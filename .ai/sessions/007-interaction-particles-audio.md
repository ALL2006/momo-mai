# Session 007 — 墨灵交互 + 粒子爆发 + 音效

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

Canvas引擎+宣纸+墨迹渲染完成。笔画管理器+端点连接+回路检测+金色光晕完成。气流光点引擎完成。四种墨切换+底部墨色栏完成。**墨灵系统（SpiritManager）完成**——回路闭合诞生墨灵，born→idle→wander状态机，呼吸浮动漫游行为。现在需要给墨灵加入交互反馈和视听增强。

## 本轮任务

### Part 1：墨灵点击交互

1. **SpiritManager 新增方法**：
   - `hitTest(x, y)` → 返回命中的Spirit或null
   - 点击墨灵触发「欢喜」反应：
     - 快速缩放弹跳（1.0→1.3→0.9→1.0，0.4秒完成）
     - 短暂亮度提升（0.4秒内 glowBlur 从10→20→10）
   - Spirit数据结构新增：`reacting: false, reactStart: 0`
   - 在update中处理reacting状态（0.4秒后恢复）
   - 在render中应用reacting的scale和glowBlur变化

2. **PlayScene 集成**：
   - 在 update() 中检测 `input.justPressed` 且不在墨栏区域
   - 先检测墨灵命中（在笔画逻辑之前），如果命中则不开始笔画
   - 命中时调用 spirit 的 react 方法

### Part 2：墨灵诞生粒子爆发

1. **`src/effects/ParticleBurst.js`** — 粒子爆发效果
   - 一次性生成 8~12 个粒子，从中心向外散射
   - 每个粒子：位置、速度方向（均匀随机角度）、初速度、颜色、生命周期
   - 粒子更新：移动+透明度衰减+半径缩小
   - 粒子死亡后从列表移除
   - `trigger(x, y, color)` — 在指定位置触发爆发
   - `update(dt)` — 更新所有活跃粒子
   - `render(ctx)` — 渲染所有粒子（发光圆点）
   - `clear()` — 清空

2. **配置**：
   ```js
   particle: {
     count: [8, 12],       // 粒子数量范围
     speed: [40, 80],      // 初速度范围 px/s
     life: 0.5,            // 生命周期（秒）
     radius: 3,            // 初始半径
     glowBlur: 4,          // 发光模糊
   }
   ```

3. **PlayScene 集成**：
   - 实例化 ParticleBurst
   - LOOP_DETECTED 回调中调用 `particleBurst.trigger(cx, cy, inkColor)`
   - render() 中在墨灵之后渲染粒子
   - exit() 清理

### Part 3：音效系统骨架

1. **`src/core/AudioManager.js`** — Web Audio API 骨架
   - `init()` — 创建 AudioContext（延迟到用户交互后创建，避免autoplay政策）
   - `playLoopClose()` — 回路闭合音（低沉弦音）
     - OscillatorNode: triangle波，200Hz → 150Hz下滑，0.3秒，gain 0.2→0
   - `playSpiritBorn()` — 墨灵诞生音（清脆铃声）
     - OscillatorNode: sine波，800Hz，0.2秒，gain 0.15→0
   - `playSpiritTap()` — 点击墨灵音（柔和叮声）
     - OscillatorNode: sine波，600Hz + 900Hz叠加，0.15秒，gain 0.1→0
   - 所有音效用 OscillatorNode 程序生成，**不依赖任何音频文件**
   - 配置项：
     ```js
     audio: {
       enabled: true,
       masterVolume: 0.3,
     }
     ```

2. **PlayScene 集成**：
   - import AudioManager
   - 在 enter() 中实例化
   - LOOP_DETECTED → playLoopClose()
   - spawnSpirit 之后 → playSpiritBorn()
   - 点击墨灵 → playSpiritTap()
   - exit() 中调用 audioManager.dispose()

### Part 4：验证

1. 画闭合回路 → 墨灵诞生 + 粒子爆发 + 闭合音 + 诞生音
2. 点击墨灵 → 弹跳反应 + 叮声
3. 音效不刺耳，音量适中
4. 粒子0.5秒内完全消失
5. vite build 无报错
6. 无 console 报错

---

## 不做的事情（本轮不做）

- ❌ 不做拖拽墨灵
- ❌ 不做图鉴系统
- ❌ 不做 EndScene
- ❌ 不做背景音乐
- ❌ 不用任何音频文件

## 约束

- 纯 Canvas 2D，不用第三方库
- 所有文件顶部加标准化注释头
- 注释用中文
- 不引入新的 npm 包
- 音效纯 OscillatorNode 生成
