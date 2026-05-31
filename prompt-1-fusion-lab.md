# 提示词 1：墨灵融合实验室

## 你的任务
在项目 `E:\douyin-ai-hackathon-2026` 中实现"墨灵融合实验室"功能。这是一个独立场景，用户从已收集的墨灵中选两只拖拽到融合台，播放融合动画后产生新墨灵。

## 项目背景
- 抖音AI黑客松参赛作品，水墨风Canvas游戏"墨脉"
- **纯离线HTML5 Canvas**，ZIP ≤ 8MB，运行在抖音APP WebView
- **技术栈**：Vite构建，纯Canvas渲染（60fps requestAnimationFrame），无DOM、无框架
- **架构**：Scene驱动，每个页面是一个Scene类，通过SceneManager切换
- **数据**：集中状态管理在 `store.js`（localStorage持久化）
- **构建**：`npm run build` 构建，`npm run zip` 打包

## 硬性约束
1. ZIP ≤ 8MB（当前5.3MB，新增功能不能引入新图片资源，纯Canvas绘制）
2. 纯离线运行，禁止fetch/XMLHttpRequest/外部CDN
3. 移动端竖屏自适应（设计稿375×812）
4. 事件监听器在Scene.exit()时必须清理
5. 代码注释用中文
6. 每个文件顶部必须有标准化注释头：
```js
/**
 * @module FusionLabScene
 * @description 墨灵融合实验室——拖拽两只墨灵到融合台，产生新墨灵
 * @exports FusionLabScene
 * @dependencies Scene, store, config, constants
 * @status complete
 */
```

## 需要先读的文件（了解项目架构）
1. `CLAUDE.md` — 项目规则
2. `src/store.js` — 集中状态管理，重点看 `perSpiritCounts`（每种墨灵累计数量）、`getAvailableSpiritCount()`、`addFusionCountTotal()`
3. `src/constants.js` — `SPIRIT_CONFIG`（15种墨灵的属性）、`SPIRIT_ORDER`、`SPIRIT_TYPES`、`INK_CONFIG`
4. `src/config.js` — 看 `modeConfig.modes`（模式列表）、`fusion`（融合参数）
5. `src/core/Scene.js` — Scene基类，了解 `enter()/update(dt)/render(ctx)/exit()` 生命周期
6. `src/scenes/MatchScene.js` — 参考其他小游戏场景的写法（Grid渲染、动画状态机、粒子系统）
7. `src/scenes/ExchangeScene.js` — 参考商城场景的UI风格（卡片布局、按钮交互）
8. `src/utils/imageUtils.js` — `preloadTransparentSpiritImagesWithCache()` 和 `getSpiritImage(type)` 用于加载透明墨灵PNG

## 融合实验室功能设计

### 入口
- 在 `config.js` 的 `modeConfig.modes` 数组中新增 `{ id: 'fusion', name: '融合实验室', desc: '两灵相融，新灵诞生', icon: '◈' }`
- 在 `src/scenes/MenuScene.js` 的 `_switchToMode()` 方法中新增 `case 'fusion'` 路由
- 动态import：`import('./FusionLabScene.js').then(({ FusionLabScene }) => { this.game.sceneManager.change(FusionLabScene); });`

### 场景布局（从上到下）
1. **顶部HUD**：标题"融合实验室" + 墨灵库存总数
2. **融合台区域**（屏幕中央偏上）：一个圆形融合台（Canvas绘制发光圆环），分左槽和右槽
3. **墨灵选择区**（屏幕下半部分）：横向滚动或网格展示已收集的墨灵（从 `store.get('narrative.perSpiritCounts')` 获取有数量的类型）
4. **融合按钮**：当两个槽都有墨灵时，底部出现"融合"按钮
5. **返回按钮**：左上角返回模式选择

### 交互流程
1. 用户点击下方墨灵，第一个放入左槽（带飞行动画）
2. 再点一个不同类型的墨灵，放入右槽
3. 点击"融合"按钮
4. **融合动画**（~2秒）：
   - 两只墨灵向中心飞入
   - 中心出现墨色旋涡（两种墨色的径向渐变旋转混合）
   - 粒子爆发
   - 新墨灵从旋涡中浮现（弹跳动画）
5. **融合结果**：根据两只输入墨灵查表确定输出墨灵类型，展示结果卡片（墨灵图+名字+稀有度）
6. 更新Store：`store.addFusionCountTotal(1)`，更新 `perSpiritCounts`

### 融合配方表（确定性查表，不是随机）
核心思路：两只相同墨色的墨灵融合，产生该墨色的更高级墨灵；跨墨色融合产生紫墨系墨灵。
```
// 同色融合（升级）
moyu + moshe → modie     // 玄墨★ + 玄墨★ → 玄墨★★
molu + moxiong → ?(随机高稀有)  // 赭墨系融合
moque + mohu → ?(随机高稀有)    // 朱墨系融合
mohe + mowa → ?(随机高稀有)     // 碧墨系融合
mogui + mojing → ?              // 青墨系融合

// 跨色融合 → 紫墨/金墨
任意★ + 任意★ → 同色★★
任意★★ + 任意★★ → 随机★★★
任意★★★ + 任意★★★ → 随机★★★★（极小概率墨龙）
```
简单实现：取两只输入墨灵的最高稀有度+1，从对应稀有度的墨灵池中随机选一个。

### 视觉风格
- 宣纸色背景 `#f5f0e8`（和项目一致）
- 融合台用金色 `rgba(196,149,58,0.x)` 光环
- 墨灵使用透明PNG图片（通过 `getSpiritImage(type)` 获取）
- 融合动画用 Canvas rotate + scale + globalAlpha 渐变
- 粒子用已有模式（参考MatchScene的 `_spawnParticles`）

### Store更新
- 融合成功后调用 `store.addFusionCountTotal(1)`
- 更新 `perSpiritCounts`：两个输入墨灵各-1（如果有），输出墨灵+1
- 注意：只有当 `perSpiritCounts[inputType] > 0` 时才能选择该墨灵

## 完成后
1. `npm run build` 确保构建成功
2. 检查 submit.zip 大小是否仍 < 8MB
3. git commit 并 push
