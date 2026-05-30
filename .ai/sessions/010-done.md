# Session 010 完成 — 7种墨灵完整系统 + 图片渲染 + 图鉴重写

> 日期：2026-05-30

## 完成内容

### 1. 7种墨灵类型系统（constants.js + SpiritManager.js）

- `SPIRIT_TYPES` 枚举：moyu/moshe/modie/moque/mogui/mofeng/molong
- `SPIRIT_CONFIG` 配置表：每种含 name/rarity/inkType/imagePath/behavior(radius/wanderSpeed/wanderMaxDist/floatAmp/floatFreq)
- `SPIRIT_ORDER` 显示顺序：从★到★★★★

### 2. 类型判定算法（SpiritManager.determineSpiritType）

- 计算回路周长（节点间距求和，含首尾闭合）
- 计算AABB宽高比（max(w,h)/min(w,h)）
- 节点数=3 → 三角形
- 嵌套检测：射线法(point-in-polygon)判断新回路中心是否在已有回路内
- 优先级：金墨+嵌套→墨龙 > 金墨+大回路→墨凤 > 朱墨→墨雀 > 青墨→墨龟 > 玄墨+3节点→墨蝶 > 玄墨+长宽比>3→墨蛇 > 默认→墨鱼

### 3. 图片渲染系统（SpiritManager）

- 预加载7张PNG到 `_images` Map
- 渲染优先用 `ctx.drawImage`，无图片时fallback代码绘制（7种不同形状）
- 圆形 `ctx.clip()` 裁剪消除矩形边框
- 自动去背景：采样四角5×5区域取平均背景色，色差<55全透明，55~88羽化半透明
- Canvas元素检测兼容（`img.complete === undefined`）

### 4. 行为差异化

- 墨龟：慢(8px/s)近(50px)
- 墨龙：快(45px/s)远(200px)
- 墨蝶：飘(30px/s, amp=5)
- 每种有独立 wanderSpeed/wanderMaxDist/floatAmp/floatFreq

### 5. 图鉴面板重写（GuideScene.js）

- 面板高度 0.55→0.72（容纳7行）
- 已发现：图片缩略图 + 名称 + 稀有度★☆ + 数量×N
- 未发现：灰色剪影 + "???" + 暗色星星

### 6. 改动文件清单

| 文件 | 改动 |
|------|------|
| `src/constants.js` | +SPIRIT_TYPES +SPIRIT_CONFIG +SPIRIT_ORDER |
| `src/entities/SpiritManager.js` | 完整重构：类型判定+图片预加载+去背景+圆形clip+fallback形状+行为差异化 |
| `src/scenes/PlayScene.js` | spawnSpirit传3参数 + stats新增spiritTypeDistribution/discoveredTypes |
| `src/store.js` | +spiritTypeDistribution +discoveredTypes +旧存档兼容 |
| `src/scenes/GuideScene.js` | 完整重写：7种墨灵图鉴面板 |
| `public/assets/images/` | 7张PNG(256×256, ~100KB/张) |

### 7. 部署

- Nginx路由：`/momo/` → `/var/www/momo/`
- HTTPS：https://www.masyun.site/momo/
- 图片路径修复：绝对路径`/assets/` → 相对路径`./assets/`

## 修复的问题

1. 图片路径404 — 绝对路径→相对路径（子路径部署）
2. 图片矩形边框 — ctx.clip()圆形裁剪
3. 去背景后Canvas回退圆圈 — Canvas无.complete属性，检测逻辑兼容

## 构建验证

- `npm run build` — 0 error 0 warning
- ZIP 821KB（远在8MB限制内）
- 7张PNG从2048×2048压缩到256×256（sharp）
- git push ✓

## 未完成 / 发现的问题

- 无
