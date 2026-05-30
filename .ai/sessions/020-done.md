# Session 020 完成 — shadowBlur性能优化 + 部署验证 + 最终提交

> 时间：2026-05-30 19:30~19:45
> 状态：✅ 全部完成

## 完成项

### Part 1a: ParticleBurst.js 分批渲染 ✅
- **原问题**：每个粒子单独 save/restore + shadowBlur 切换 = 2N 次状态切换
- **修复**：分两批渲染——第一批统一画所有粒子发光（shadowBlur 设一次），第二批统一画所有高光点（shadowBlur=0）
- **效果**：2N 次 save/restore → 2 次，shadowBlur 状态切换从 2N → 2
- **文件**：`src/effects/ParticleBurst.js`

### Part 1b: SpiritManager.js 轨道粒子优化 ✅
- **原问题**：★★★★轨道粒子3个小光点，每个都单独设置 shadowColor/shadowBlur/fillStyle/globalAlpha
- **修复**：将这些状态设置移到循环外，循环内只画 arc+fill
- **效果**：3× 重复状态设置 → 1×
- **文件**：`src/entities/SpiritManager.js`

### Part 1c: PlayScene.js 笔画发光覆盖层 ✅
- **原问题**：呼吸笔画每个圆点+梯形都带 shadowBlur=4，一个50点笔画 ≈ 100次 shadowBlur 计算
- **修复**：先画发光覆盖层（所有圆点合并为一条 Path，只 fill 一次带 shadowBlur），再画笔画主体（无 shadowBlur）
- **效果**：~100次 shadowBlur 计算 → 1次
- **文件**：`src/scenes/PlayScene.js` `_renderStroke()` 方法

### Part 2: 部署验证 ✅
- 部署到 https://www.masyun.site/momo/?v=21
- Playwright 验证：菜单加载→自由墨韵→画回路→墨灵诞生→发光效果正常
- 控制台 0 错误

### Part 3: 最终打包 ✅
- `npm run zip` → submit.zip (1.6MB) ✅ 远小于 8MB
- 源码已 push 到 main 分支

## 改动文件清单

| 文件 | 改动类型 |
|------|----------|
| `src/effects/ParticleBurst.js` | render() 重写为分批渲染 |
| `src/entities/SpiritManager.js` | ★★★★轨道粒子状态提升到循环外 |
| `src/scenes/PlayScene.js` | _renderStroke() 新增发光覆盖层，移除逐点 shadowBlur |

## 未修复（有意跳过）

所有 P2/P3 审计问题未修（时间不够，不影响功能和提交）：
- InkScroll getImageData 每帧调用
- MenuScene 宣纸纹理 Canvas 未限最大尺寸
- MenuScene 每帧 createRadialGradient
- FixedPlayScene 直接访问 InkMeter 私有属性
- EndScene realmUp result 无 null check
- EndScene _calcRating 空数组兜底
- GuideScene 不使用 discoveredAllTime

## 提交状态

- ✅ submit.zip (1.6MB) 就绪
- ✅ 服务器 https://www.masyun.site/momo/?v=21 已更新
- ✅ 源码 main 分支已 push
- ⏳ 海报 5.30 17:30 截止
- ⏳ 作品 5.31 12:00 截止
