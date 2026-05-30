# Session 011 — 画布拖拽缩放 + 墨灵全局分布 + 视觉增强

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

## 当前问题（用户实测反馈）

1. **墨灵扎堆**：所有墨灵在诞生点附近漫游后又回到原点，不散开，看不到7种类型分布全图
2. **画布太小**：手机屏幕375×812逻辑像素，画不了多少回路就满了
3. **墨灵行为单调**：只有简单的idle→wander→回原点，没有"活"的感觉

---

## 改动1：墨灵全局分布 + 行为升级（优先级最高）

### 问题根因

SpiritManager._updateWander 中漫游结束后：
```js
s.x = s.homeX;  // 直接回到home点
s.y = s.homeY;  // 永远在诞生点附近
```

### 修改方案

**SpiritManager.js**：
- `_updateWander`：漫游结束后 **更新home为新位置**（不再回到原点），墨灵逐步扩散到全图
- 新增 `_updateRepulsion`：墨灵间排斥力——距离<2倍radius时互相推开，防止扎堆
- `_updateIdle`：增大 idleToWanderChance（0.05→0.15），让墨灵更频繁地漫游探索
- `_updateWander`：漫游结束后有20%概率随机改变方向再漫游一段（"探索"行为）
- 新增边界约束：墨灵不跑出画布范围（clamp到可见区域）

**具体算法**：
```
wander结束 → homeX=s.x, homeY=s.y（更新锚点为新位置）
repulsion: for each pair (a, b):
  dist = distance(a, b)
  if dist < minDist (a.radius + b.radius + 10):
    push apart by (minDist - dist) / 2 each
```

**config.js**：
- spirit.idleToWanderChance: 0.05 → 0.12（更活跃）
- 新增 spirit.repulsionStrength: 1.0（排斥力系数）

### 改动文件
- `src/entities/SpiritManager.js`
- `src/config.js`

---

## 改动2：画布拖拽 + 缩放

### 架构设计

**新建 `src/core/Camera.js`**：
```js
class Camera {
  offsetX: 0    // 画布平移X（世界坐标偏移）
  offsetY: 0    // 画布平移Y
  scale: 1.0    // 缩放比例（0.5~2.0）
  
  screenToWorld(sx, sy) → {x, y}   // 屏幕坐标→世界坐标
  worldToScreen(wx, wy) → {x, y}   // 世界坐标→屏幕坐标
  pan(dx, dy)                        // 平移
  zoom(delta, cx, cy)                // 缩放（以cx,cy为中心）
}
```

**修改 `src/core/InputManager.js`**：
- 新增双指检测：记录 touch0/touch1 的坐标
- 双指距离变化 → pinch缩放
- 双指中点移动 → pan平移
- 单指 → 画墨迹（保持现有逻辑）
- 新增属性：`isPinching`（双指缩放中）、`pinchScale`（缩放变化量）、`panDx/panDy`（平移量）

**修改 `src/scenes/PlayScene.js`**：
- 新增 `this._camera = new Camera()`
- render中：先 `ctx.save()` → `ctx.scale(camera.scale)` → `ctx.translate(-camera.offsetX, -camera.offsetY)` → 渲染世界内容 → `ctx.restore()` → 渲染UI层（不受camera影响）
- update中：检测双指 → 调用 camera.pan()/camera.zoom()
- 画笔画时：`camera.screenToWorld(input.x, input.y)` 得到世界坐标
- hitTest时：墨灵坐标是世界坐标，点击是屏幕坐标，需要转换
- 笔画缓存：因为有了camera变换，缓存策略需要调整——cache笔画在世界坐标系中，渲染时整体变换

**宣纸纹理**：
- 改为 tile 模式：生成小尺寸纹理(256×256)然后重复平铺，跟随camera偏移
- 或者简单处理：宣纸纹理不跟随camera（固定背景，只有墨迹和墨灵移动）

**简化方案（推荐）**：
- 宣纸纹理固定不动（背景层不受camera影响）
- 只对"墨迹笔画 + 连接线 + 气流 + 墨灵 + 粒子 + 光晕"应用camera变换
- 这样宣纸永远是满屏的，不需要平铺
- UI层（墨色栏/按钮/图鉴）在camera变换后渲染，不受影响

**缩放范围限制**：
- config新增 camera: { minScale: 0.4, maxScale: 2.0, smoothFactor: 0.15 }
- 缩放时带平滑过渡（lerp）

### 改动文件
- 新建 `src/core/Camera.js`
- 修改 `src/core/InputManager.js`
- 修改 `src/scenes/PlayScene.js`
- 修改 `src/config.js`

---

## 改动3：稀有度视觉效果差异化

### 问题
7种墨灵视觉区分度不够——只有图片不同，行为和特效差异不明显。

### 修改方案

**SpiritManager.js render()**：

- ★★★★ 墨龙（molong）：持续金色粒子环绕（3个小光点绕圈）
- ★★★ 墨凤（mofeng）：外圈金色光环脉冲（sin周期缩放）
- ★★ 墨灵（modie/moque/mogui）：比★的发光半径稍大
- ★ 墨灵（moyu/moshe）：基础发光

在render的per-spirit循环中，根据 `s.spiritConf.rarity` 叠加额外特效：

```
if (rarity >= 4) → draw orbiting particles (3 golden dots circling)
if (rarity >= 3) → draw pulsing golden halo ring
if (rarity >= 2) → slightly larger glowBlur
```

**config.js**：
- 新增 spirit.rarityGlow: { 1: 10, 2: 14, 3: 18, 4: 22 }（不同稀有度的发光强度）
- 新增 spirit.orbitParticleCount: 3（墨龙环绕粒子数）

### 改动文件
- `src/entities/SpiritManager.js`
- `src/config.js`

---

## 改动4：墨灵诞生飞入动画

### 问题
墨灵在回路中心直接出现（born膨胀），没有"从回路边缘飞入"的感觉。

### 修改方案

**Spirit类新增字段**：
- `bornFromX/bornFromY`：诞生飞入的起始点（回路边缘随机一个节点）
- born阶段：从 (bornFromX, bornFromY) → (x, y) 飞入，同时缩放从0到1

**SpiritManager.spawnSpirit**：
- 随机选择回路的一个节点作为飞入起点
- `spirit.bornFromX = nodes[randomIdx].x`
- `spirit.bornFromY = nodes[randomIdx].y`

**SpiritManager._updateBorn**：
- born阶段前半段(0~0.6)：从bornFrom飞向home（线性插值）
- born阶段后半段(0.6~1.0)：到达home后继续膨胀（现有逻辑）

**SpiritManager.render**：
- born阶段渲染位置 = lerp(bornFrom, home, progress)

### 改动文件
- `src/entities/SpiritManager.js`

---

## 实现顺序

1. **改动1**（墨灵分布）—— 最简单改动最少，立竿见影
2. **改动4**（诞生飞入）—— 小改动，体验提升大
3. **改动3**（稀有度视觉）—— 中等改动，视觉丰富度提升
4. **改动2**（画布缩放）—— 最大改动，涉及新建Camera类+InputManager改造+PlayScene渲染重构

## 不做的事

- ❌ 不做路径跟随AI（太复杂，wander足够）
- ❌ 不做墨灵间深度社交互动
- ❌ 不加npm包
- ❌ 不改 EndScene

## 验证方式

1. `npm run build` — 0 error 0 warning
2. `npm run zip` — ZIP ≤ 8MB
3. 画5个回路 → 墨灵散开到画布不同位置，不扎堆
4. 双指缩放 → 画布缩放，墨迹和墨灵跟随缩放，UI层不动
5. 双指平移 → 画布移动，可以在更大空间画墨迹
6. 墨龙诞生 → 看到3个金色光点环绕
7. 墨凤 → 看到金色光环脉冲
8. 墨灵诞生 → 从回路边缘飞入中心（不是直接出现）
9. 点击图鉴 → 7种墨灵正确显示

## 约束

- 纯 Canvas 2D，不用第三方库
- ZIP ≤ 8MB
- 所有文件顶部加标准化注释头
- 注释用中文
- git commit + push 到远程
