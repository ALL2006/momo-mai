# 墨脉项目：InkScroll推倒重写 + 存档流程打通 — 完整任务书

## 项目路径
`E:\douyin-ai-hackathon-2026`

## 背景
这是一个抖音AI黑客松参赛作品——纯Canvas水墨风格互动画布游戏。运行在抖音WebView内，零后端零API纯离线。

当前 InkScroll（墨脉长卷）是一个40px高的横向窄条，上面排列3-7px的彩色小点。用户极其不满，原话："白色衣服上的污点"。现在已生成20张精美美术资源，需要推倒重写 InkScroll 为真正的纵向卷轴形态。

## 关键约束
- **纯离线**：禁止fetch/XMLHttpRequest/外部CDN
- **ZIP ≤ 8MB**：当前submit.zip = 3.9MB
- **Canvas渲染**：60fps，所有UI用Canvas 2D API绘制
- **不要碰的文件**：ZenScene.js / FixedPlayScene.js / ChallengeScene.js / ChallengeManager.js / SaveManager.js — 这些已被另一个AI改完，不要动

## 任务清单（按顺序）

### 任务1：重写 InkScroll.js（核心任务）

**文件**：`src/effects/InkScroll.js`（当前345行，全部推倒重写）

**设计目标**：从"横向窄条+彩色小点"改为"纵向卷轴+图片文字混合渲染"

**新渲染布局**（纵向）：

```
┌─── scroll-frame.png（红木雕花顶边框，400×25）
│
│  scroll-rod-left.png   内容区域           scroll-rod-right.png
│  (30×400,左侧竖杆)                        (44×400,右侧含卷纸)
│  ┌──────────────────────────────────────────────┐
│  │  [scroll-border-h.png 顶部细线装饰]           │
│  │                                               │
│  │  段落1: 回路闭合 → seal-loop.png + "经脉通"   │
│  │  段落2: 墨灵诞生 → seal-spirit.png + 墨灵名   │
│  │            + 墨灵小图(spirit-moyu.png等)       │
│  │  段落3: 融合 → seal-fusion.png + "两灵相融"   │
│  │  段落4: 墨色解锁 → ink-unlock-xxx.png色带      │
│  │            + 解锁文案                          │
│  │  段落间: scroll-divider.png 祥云分隔线         │
│  │                                               │
│  │  [scroll-border-h.png 底部细线装饰]           │
│  └──────────────────────────────────────────────┘
│
└─── scroll-frame.png（红木雕花底边框）
```

**段落类型渲染规则**（5种segment.type）：

| type | 渲染内容 | 美术资源 |
|------|----------|----------|
| `loop` | seal-loop.png（朱文方印30×30）+ 墨色名+"经脉通" | `seal-loop.png` |
| `spirit` | seal-spirit.png（圆形墨印36×36）+ 墨灵名称 + 墨灵小图(24×24) + 稀有度星号 | `seal-spirit.png` + `spirit-{type}.png` |
| `fusion` | seal-fusion.png（金色太极40×40）+ "两灵相融" | `seal-fusion.png` |
| `rare` | seal-rare.png（金色菱形45×45）+ "首见★★★" | `seal-rare.png` |
| `inkUnlock` | ink-unlock-{inkType}.png（竖向色带100×400，裁剪显示60px高）+ 解锁文案 | `ink-unlock-{inkType}.png` |

**段落高度**：每段约60-80px，段落间用 scroll-divider.png（400×25，缩小到宽度80%）

**展开动画**：纵向展开——内容区域从0高度逐步展开到底，底部卷轴杆同步下移。速度约100px/秒。展开前沿有金色径向渐变光效。

**对外接口**（保持兼容，参数扩展）：

```javascript
// 本局长卷
setData(segments, rating = 'D')    // segments 是数组，rating 是 'S'/'A'/'B'/'C'/'D'

// 跨局长卷（拼接多局）
setTotalData(totalSegments, rating = 'D')  // totalSegments 结构同 store.scrollData.totalSegments

// 每帧更新
update(dt)

// 渲染 —— 注意新增 maxHeight 参数
render(ctx, x, y, maxWidth, maxHeight, alpha = 1)

// 开始展开动画
startReveal()

// 清理
clear()
```

**图片加载**：所有图片用 `new Image()` + `src` 设置路径（相对路径 `./assets/images/xxx.png`）。图片加载是异步的，未加载完成时用 Canvas 绘制占位符（对应颜色的圆形）。参考现有代码中的图片加载模式（项目中已有 bgImage.js 工具）。

**宣纸底纹**：内容区域背景用 scroll-paper-strip.png 平铺（400×79），不是纯色填充。

**评级装饰**：S/A级长卷外框用金色描边，内容区域顶部加 seal-saved.png 风格的金色装饰。

**性能注意**：
- 图片只加载一次（构造函数或setData时），不要每帧创建Image
- 离屏Canvas缓存静态部分（卷轴杆、边框、底纹）
- 段落内容随展开动画逐段渲染，未展开的段落不渲染

### 任务2：更新 store.js 的 addScrollSegment

**文件**：`src/store.js`

当前 addScrollSegment（约第350行）接收的 segment 对象：
```javascript
{ type, inkType, spiritType?, rarity?, position:{x,y} }
```

需要扩展写入时自动补充字段（在 addScrollSegment 方法内部补，不改变调用方签名）：

```javascript
addScrollSegment(segment) {
  // ... 现有逻辑不变 ...

  // 自动补充字段
  const enhanced = { ...segment, timestamp: Date.now() };

  // 如果是 spirit 类型，补充墨灵名称和稀有度标签
  if (segment.type === 'spirit' && segment.spiritType) {
    const SPIRIT_CONFIG = /* 从 constants.js 导入 */;
    const conf = SPIRIT_CONFIG[segment.spiritType];
    if (conf) {
      enhanced.spiritName = conf.name;        // "墨鱼""墨龙"等
      enhanced.rarityLabel = '★'.repeat(conf.rarity);  // "★" "★★" "★★★" "★★★★"
    }
  }

  // 如果是 inkUnlock 类型，补充解锁文案
  if (segment.type === 'inkUnlock' && segment.inkType) {
    const NARRATIVE_PROMPTS = /* 从 constants.js 导入 */;
    const key = segment.inkType + 'Unlock';  // "zheUnlock" "zhuUnlock" 等
    enhanced.narrativeText = NARRATIVE_PROMPTS[key] || '';
  }

  this._state.scrollData.currentRun.push(enhhanced);
  this._save();
}
```

**注意**：store.js 顶部已经有 `import { EVENTS } from './constants.js'`，扩展这个 import 加上 SPIRIT_CONFIG 和 NARRATIVE_PROMPTS。

### 任务3：更新 PlayScene.js 的长卷写入

**文件**：`src/scenes/PlayScene.js`

当前有2处 `store.addScrollSegment` 调用（约第228行和第278行）。

**不需要改调用方式**（因为任务2在store内部自动补充字段），但需要确认：

1. 回路闭合时也要写入长卷。当前代码中回路闭合（LOOP_DETECTED事件处理）没有 addScrollSegment，需要加上：
```javascript
store.addScrollSegment({
  type: 'loop',
  inkType: this._inkType,
  rarity: 1,
  position: { x: cx, y: cy },  // 回路中心坐标
});
```

2. 墨色解锁时也要写入长卷。搜索 INK_UNLOCKED 事件或 unlockInk 调用处，加上：
```javascript
store.addScrollSegment({
  type: 'inkUnlock',
  inkType: newInkType,  // 新解锁的墨色类型
});
```

3. 稀有度突破时写入。如果当前代码中已有稀有度检查（rarity >= 3），在该处加：
```javascript
store.addScrollSegment({
  type: 'rare',
  inkType: this._inkType,
  rarity: rarity,
  position: { x: cx, y: cy },
});
```

**关键**：搜索 PlayScene.js 中所有可能产生长卷段落的时机，确保5种 type 都有写入点。

### 任务4：更新 EndScene.js 长卷渲染

**文件**：`src/scenes/EndScene.js`

当前长卷渲染在 `_renderInkScroll` 方法（约第423-447行），用一行调用旧版 InkScroll：
```javascript
this._inkScroll.render(ctx, scrollX, scrollY, scrollW, this._alpha * revealAlpha);
```

需要改为：
```javascript
// 新版接口多了 maxHeight 参数
const scrollMaxH = height * 0.35;  // 长卷最大占屏幕35%高度
this._inkScroll.render(ctx, scrollX, scrollY, scrollW, scrollMaxH, this._alpha * revealAlpha);
```

**时间线调整**（TIMELINE常量，约第30-44行）：
```javascript
scrollReveal: 2.4,   // 保持不变，长卷展开起始时间
```
展开动画持续时间由新版 InkScroll 内部控制（根据段落数量自适应）。

**布局调整**：
- 长卷从屏幕22%位置开始 → 改为屏幕18%位置（给评级更多空间）
- 长卷宽度82% → 保持不变
- 长卷不再只是48px高的一条线，而是自适应高度（最大35%屏幕高）
- 长卷下方的墨灵合影（paintingSlide）起始位置需要根据长卷实际高度动态调整

**新增**：长卷区域标题"— 墨脉长卷 —"保持不变，但字号从10px提到13px。

### 任务5：更新 MenuScene.js 跨局长卷

**文件**：`src/scenes/MenuScene.js`

当前 MenuScene 中有 `this._totalScroll = new InkScroll()` 和 `setTotalData(totalSegments)` 调用（约第131行）。

新版 InkScroll 接口兼容，`setTotalData` 方法签名不变，只需要：
1. 确认 `setTotalData` 内部仍然将 totalSegments 展平为一维数组
2. 在 MenuScene 的渲染中，跨局长卷用横向紧凑模式渲染（宽度占屏幕80%，高度限制60px）

如果新版 InkScroll 的 `render` 方法默认是纵向的，可以新增一个 `renderHorizontal(ctx, x, y, maxWidth, height, alpha)` 方法用于 MenuScene 底部的横向展示——这不需要美术资源，用旧版的彩色标记点简化版即可。

**注意**：MenuScene.js 已被另一个AI改过（存档缩略图T5、续接按钮T6），不要覆盖那些改动。

## 可用的美术资源清单

所有图片在 `public/assets/images/` 目录：

| 文件名 | 尺寸 | 用途 |
|--------|------|------|
| scroll-rod-left.png | 30×400 | 卷轴左杆 |
| scroll-rod-right.png | 44×400 | 卷轴右杆（含卷纸） |
| scroll-paper-strip.png | 400×79 | 宣纸底纹（可平铺） |
| scroll-frame.png | 400×25 | 红木雕花边框（顶/底） |
| seal-loop.png | 400×400 | 回路闭合朱文方印 |
| seal-spirit.png | 400×400 | 墨灵诞生圆形墨印 |
| seal-fusion.png | 400×400 | 融合金色太极 |
| seal-rare.png | 400×400 | 稀有纹章金色菱形 |
| ink-unlock-xuan.png | 100×400 | 玄墨色带（黑） |
| ink-unlock-zhe.png | 100×400 | 赭墨色带（赭石） |
| ink-unlock-zhu.png | 100×400 | 朱墨色带（红） |
| ink-unlock-bi.png | 100×400 | 碧墨色带（绿） |
| ink-unlock-qing.png | 100×400 | 青墨色带（青绿） |
| ink-unlock-zi.png | 100×400 | 紫墨色带（紫） |
| ink-unlock-jin.png | 100×400 | 金墨色带（黑金） |
| scroll-divider.png | 400×25 | 祥云分隔线 |
| scroll-border-h.png | 400×25 | 上下细线边框 |
| scroll-title-deco.png | 400×25 | 竹节纹装饰 |
| seal-saved.png | 400×25 | "已存"印章 |
| save-card-bg.png | 400×25 | 存档卡片底纹 |
| save-thumbnail-frame.png | 300×400 | 存档缩略图边框 |

已有墨灵图片（15张，用于长卷中的墨灵小图）：
- spirit-moyu.png, spirit-moshe.png, spirit-modie.png
- spirit-molu.png, spirit-moxiong.png
- spirit-moque.png, spirit-mohu.png
- spirit-mohe.png, spirit-mowa.png
- spirit-mogui.png, spirit-mojing.png
- spirit-mozhu.png, spirit-mofu.png
- spirit-mofeng.png, spirit-molong.png

**注意**：印章图片(seal-*)是400×400的大图，渲染时需要缩放到30-45px。色带(ink-unlock-*)是100×400，渲染时裁剪显示约16×60的区域。

## 完成后的验证

1. `npm run dev` 启动开发服务器
2. 画几笔画，闭合回路产墨灵，确认长卷段落被写入（console.log store.getCurrentScrollSegments()）
3. 点"完成"进入 EndScene，确认长卷以卷轴形态纵向展开
4. 返回菜单，确认跨局长卷在底部正确渲染
5. `npm run build` 确认构建无报错
6. `npm run zip` 确认 submit.zip ≤ 8MB

## 文件改动清单

| 文件 | 改动类型 | 说明 |
|------|----------|------|
| src/effects/InkScroll.js | **全部重写** | 从345行横向窄条改为纵向卷轴 |
| src/store.js | 小改 | addScrollSegment 补充字段 + 扩展 import |
| src/scenes/PlayScene.js | 小改 | 补充3处长卷写入点 |
| src/scenes/EndScene.js | 中改 | 长卷渲染调用方式更新 + 布局调整 |
| src/scenes/MenuScene.js | 小改 | 跨局长卷渲染调用更新 |
