# Session 010 — 7种墨灵完整系统 + 图片渲染 + 图鉴重写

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

核心玩法闭环已完成（Session 009），34KB ZIP，全部硬性约束通过。

**当前问题**：所有墨灵都是同一种纯色圆圈，没有按产品设计文档实现7种不同类型。

## 本轮任务：7种墨灵完整系统

### 设计文档定义（`docs/momo-product-foundation.md`）

| 墨灵 | 诞生条件 | 稀有度 |
|------|---------|--------|
| 墨鱼 moyu | 玄墨 + 小圆形回路（周长<200px） | ★ |
| 墨蛇 moshe | 玄墨 + 长条形回路（长宽比>3:1） | ★ |
| 墨蝶 modie | 玄墨 + 三角形回路（3个节点） | ★★ |
| 墨雀 moque | 朱墨回路 | ★★ |
| 墨龟 mogui | 青墨回路 | ★★ |
| 墨凤 mofeng | 金墨 + 大回路（周长>500px） | ★★★ |
| 墨龙 molong | 金墨 + 嵌套回路（回路内套回路） | ★★★★ |

### 视觉：AI生成精美图片

用户会用AI生成7张墨灵PNG（256×256，透明背景），放到 `public/assets/images/`：
- `spirit-moyu.png` / `spirit-moshe.png` / `spirit-modie.png`
- `spirit-moque.png` / `spirit-mogui.png`
- `spirit-mofeng.png` / `spirit-molong.png`

**图片放好前用代码画的fallback形状替代，放好后自动切换为图片渲染。**

### 改动文件清单（6个文件）

#### 1. `src/constants.js` — 新增墨灵类型枚举和配置
- 新增 `SPIRIT_TYPES` 枚举（7种：moyu/moshe/modie/moque/mogui/mofeng/molong）
- 新增 `SPIRIT_CONFIG` 配置表：每种含 name/rarity(1-4)/inkType/imagePath/behavior(radius/wanderSpeed/wanderMaxDist/floatAmp/floatFreq)
- 新增 `SPIRIT_ORDER` 显示顺序（图鉴面板用，从★到★★★★排列）

#### 2. `src/entities/SpiritManager.js` — 核心重构

**Spirit类改动**：
- 新增 `spiritType` 和 `spiritConf` 字段
- 构造函数改为 `constructor(x, y, spiritType, now)`，inkType和radius从SPIRIT_CONFIG读取

**类型判定算法** `static determineSpiritType(data, inkType, existingLoops)`：
1. 计算回路周长（节点间距求和）
2. 计算宽高比（AABB: max(w,h)/min(w,h)）
3. 节点数 = nodes.length（3 = 三角形）
4. 嵌套检测：用射线法(point-in-polygon)判断新回路中心是否在已有回路面内
5. **优先级判断**（从高到低）：
   - 金墨 + 嵌套 → 墨龙（★★★★）
   - 金墨 + 周长>500px → 墨凤（★★★）
   - 金墨 + 其他（兜底）→ 墨凤（★★★）
   - 朱墨 → 墨雀（★★）
   - 青墨 → 墨龟（★★）
   - 玄墨 + 3节点 → 墨蝶（★★）
   - 玄墨 + 长宽比>3 → 墨蛇（★）
   - 默认 → 墨鱼（★）

**图片预加载** `preloadImages()`：
- 构造时加载7张PNG到 `_images` Map
- onload设置成功，onerror静默降级

**渲染改动** `render()`：
- 优先用 `ctx.drawImage(img, -r, -r, r*2, r*2)` 渲染图片
- 无图片时 `_drawFallback()` 按类型画不同简单形状（墨鱼=圆/墨蛇=椭圆/墨蝶=菱形/墨凤=圆+光环/墨龙=圆+双环）

**行为差异化**：
- `_updateWander` 使用 `s.spiritConf.behavior.wanderSpeed/wanderMaxDist`
- render中浮动参数使用 `s.spiritConf.behavior.floatAmp/floatFreq`
- 墨龟：慢(8px/s)近(50px)；墨龙：快(45px/s)远(200px)；墨蝶：飘(30px/s, amp=5)

**新增方法** `getSpiritTypeDistribution()`：返回各类型数量 `{moyu:2, moshe:1, ...}`

**保留** `getInkDistribution()` 不删（EndScene还在用）

#### 3. `src/scenes/PlayScene.js` — 传回路数据（最小改动）
- `spawnSpirit(data, this._inkType)` → `spawnSpirit(data, this._inkType, this._loopDetector.getLoops())`（一行）
- `_triggerEnd` 和 `GUIDE_OPEN` 的 stats 写入增加 `spiritTypeDistribution` 字段

#### 4. `src/store.js` — 新增状态字段
- stats 新增 `spiritTypeDistribution: {}` 和 `discoveredTypes: []`
- `_load()` 兼容旧存档（缺失字段补默认值 `{}` 和 `[]`）

#### 5. `src/scenes/GuideScene.js` — 图鉴面板重写
- 面板高度从 0.55 → 0.72（容纳7行）
- 替换 INK_ORDER 循环为 SPIRIT_ORDER 循环（7种）
- **已发现的**：显示图片(或彩色圆点fallback) + 名称 + 稀有度★☆ + 数量×N
- **未发现的**：灰色剪影 + "???" + 暗色星星 + 无数量
- 预加载墨灵图片用于面板缩略图显示

#### 6. `public/assets/images/` — 用户放7张PNG
- 用户用AI生成后放入，256×256，透明背景，约30KB/张

### 不做的事

- ❌ 不改 EndScene（保持现有3项统计即可）
- ❌ 不做路径跟随AI（保持wander行为足够）
- ❌ 不做墨灵间互动
- ❌ 不加npm包
- ❌ 不改 LoopDetector 核心算法

### 验证方式

1. `npm run build` — 0 error 0 warning
2. `npm run zip` — ZIP大小 << 8MB
3. 画小圆回路 → 墨鱼诞生
4. 画三角形回路(3节点) → 墨蝶诞生
5. 切朱墨画回路 → 墨雀诞生
6. 切青墨画回路 → 墨龟诞生
7. 3只墨灵解锁金墨 → 画大回路 → 墨凤诞生
8. 金墨画嵌套回路 → 墨龙诞生
9. 点击图鉴 → 7种类型显示，已发现亮色，未发现灰色剪影

## 约束

- 纯 Canvas 2D，不用第三方库
- ZIP ≤ 8MB（当前34KB，7张图~210KB，余量巨大）
- 所有文件顶部加标准化注释头
- 注释用中文
- git commit + push 到远程
