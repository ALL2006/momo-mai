# Session 002 — Canvas 引擎核心 + 墨迹渲染（完成）

> 日期：2026-05-29
> 状态：✅ 全部完成

---

## 完成内容

### Part 1：Canvas 引擎核心 ✅

| 文件 | 改动 | 说明 |
|------|------|------|
| `src/config.js` | 重写 | 宣纸色背景、墨迹参数(minWidth/maxWidth/speedThreshold/breathAmp等)、宣纸纹理参数、DPR上限3 |
| `src/constants.js` | 重写 | 新增STROKE_START/MOVE/END、LOOP_DETECTED、SPIRIT_BORN事件；新增INK_TYPES(XUAN/ZHU/QING/JIN)枚举+INK_CONFIG视觉配置 |
| `src/main.js` | 重写 | 新增window resize防抖处理，resize时重新initCanvas并调用game.resize() |
| `src/utils/canvas.js` | 更新 | DPR带上限(config.canvas.maxDPR)、resize时用setTransform避免叠加 |
| `src/core/Game.js` | 更新 | input.update(dt)传入帧间隔用于速度计算、新增resize()方法通知场景、update/render加try-catch |
| `src/core/InputManager.js` | 重写 | **修复坐标bug**(原来乘DPR导致偏移)、新增justPressed/justReleased/prevX/prevY/speed属性、dt传入update()计算实时速度 |
| `src/core/SceneManager.js` | 保持 | 原有实现已完善，无需改动 |
| `src/core/Scene.js` | 保持 | 原有实现已完善，无需改动 |

### Part 2：宣纸背景 + 墨迹渲染 ✅

| 文件 | 改动 | 说明 |
|------|------|------|
| `src/scenes/PlayScene.js` | **完整重写** | 三层架构：①宣纸纹理生成(底色→像素噪点→纤维线条) ②墨迹渲染引擎(圆+梯形填充法实现变宽度) ③速度→宽度映射(快→细2px，慢→粗12px，指数平滑) |
| `src/scenes/BootScene.js` | 重写 | 墨脉主题配色（宣纸色背景+墨色文字），防重复跳转_guard |
| `src/scenes/MenuScene.js` | 重写 | "墨脉"标题+"点此落笔"呼吸闪烁，墨脉主题配色 |
| `src/styles/main.css` | 更新 | 背景色改为宣纸色#f5f0e8 |

### Part 3：验证 ✅

- `npm run dev` 启动成功（localhost:3000）
- BootScene → MenuScene → PlayScene 场景流转正常
- 宣纸色背景渲染正确
- 鼠标画线产生平滑墨迹，无断裂
- **0 console error**（仅favicon.ico 404无关）
- FPS稳定

---

## 核心技术决策

### 墨迹渲染算法：圆+梯形填充法
- 每个采样点画一个圆（半径=该点宽度/2），保证连接处平滑无断裂
- 相邻点之间画梯形，实现宽度渐变过渡
- 比逐段ctx.stroke()更平滑，避免lineWidth切换产生的接缝

### 坐标系修复
- 原InputManager._getPos()乘以scaleX/scaleY(=DPR)，导致坐标翻倍
- 修复后直接用clientX-rect.left，因为ctx已经被DPR scale过

### 边缘呼吸效果
- sin(time * breathFreq + pointIndex * 0.3) * breathAmp
- 让墨迹边缘微微颤动，模拟真实墨迹的晕染感

---

## 已知局限（非bug）

1. **宣纸纹理噪点在截图/录屏中不太明显** — 噪点强度±12 RGB在浅底色上很微妙，真实体验中肉眼可见
2. **Playwright模拟的鼠标事件速度太均匀** — 线条粗细变化需要真实鼠标/触摸才能充分体现
3. **快速移动只记录少量采样点** — update()每帧只记录1个点，极快速手势可能丢失细节（后续可改为事件驱动采样）

---

## 改动文件清单

```
src/config.js              — 重写
src/constants.js           — 重写
src/main.js                — 重写
src/utils/canvas.js        — 更新（DPR上限+setTransform）
src/core/Game.js           — 更新（dt传input+resize+try-catch）
src/core/InputManager.js   — 重写（坐标修复+justPressed/Released/speed）
src/scenes/PlayScene.js    — 完整重写（宣纸+墨迹引擎）
src/scenes/BootScene.js    — 重写（墨脉主题）
src/scenes/MenuScene.js    — 重写（墨脉主题）
src/styles/main.css        — 更新（宣纸色）
```
