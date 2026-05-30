# Worker提示词：BootScene加载页修复 + MenuScene首页叙事化增强

> 总控3输出，供worker AI执行
> 涉及文件：`src/scenes/BootScene.js`、`src/scenes/MenuScene.js`

---

## 一、BootScene.js 修改（加载页）

### 修改1：停留时间 +1秒

**当前状态**：
- `WRITE_DURATION = 0.6`（书写动画时长）
- `HOLD_DURATION = 0.35`（停顿时长）
- `TOTAL_DURATION = 0.95`秒
- `_readyTimer = 300ms`
- 实际最短停留 = max(0.95, 0.3) ≈ 1秒

**目标**：总停留时间增加到约2秒

**具体修改**：
```javascript
// 第14-16行，修改常量
const WRITE_DURATION = 0.8;    // 0.6 → 0.8，书写动画更从容
const HOLD_DURATION = 0.8;     // 0.35 → 0.8，停顿更久让用户看清
const TOTAL_DURATION = WRITE_DURATION + HOLD_DURATION;  // = 1.6秒

// 第32行，修改readyTimer
this._readyTimer = setTimeout(() => { this._ready = true; }, 1500);  // 300 → 1500ms
```

实际停留 = max(1.6, 1.5) = **1.6秒**。加上书写动画本身就在展示内容，用户感知到的总展示时间约2秒。

### 修改2：墨脉大字上移，避免与"墨韵初开..."和进度条重叠

**当前布局**（所有位置基于 `height` 百分比）：
- "墨脉"大字：Y = `height * 0.38`
- 进度条：Y = `height * 0.52`
- "墨韵初开..."：Y = `height * 0.52 + 32`（约 height*0.56）

**问题**：在小屏手机上（设计稿375x812），0.38和0.52之间只有约113px，"墨脉"大字（42px字号+上下留白）和进度条之间的距离不够，视觉上显得拥挤甚至重叠。

**具体修改**：

```javascript
// _prerenderTitle() 方法中，第68行附近
// 原代码：
const textY = th / scale / 2;

// 无需修改——_prerenderTitle是预渲染到离屏Canvas，实际位置在render中控制


// _renderWritingTitle() 方法中，第146行
// 原代码：
const titleY = height * 0.38;

// 修改为：
const titleY = height * 0.30;  // 0.38 → 0.30，上移
```

```javascript
// _renderInkProgress() 方法中，第216行
// 原代码：
const barY = height * 0.52;

// 修改为：
const barY = height * 0.50;  // 进度条也微调
```

```javascript
// render() 方法中的提示文字位置，第134行
// 原代码：
ctx.fillText('墨韵初开...', width / 2, height * 0.52 + 32);

// 修改为：
ctx.fillText('墨韵初开...', width / 2, height * 0.50 + 36);  // 紧跟进度条下方
```

**修改后的布局**：
- "墨脉"大字：height * 0.30（上移了8%屏高≈65px）
- 进度条：height * 0.50
- "墨韵初开..."：height * 0.50 + 36
- "墨脉"和进度条间距：20%屏高≈162px，完全不会重叠

---

## 二、MenuScene.js 修改（首页叙事化增强）

### 当前首页文字分析

用户看到的首页（开场动画结束后）：
- "墨脉" — 36px bold（标题）
- "以笔唤灵，以墨化境" — 13px，透明度0.45*0.6=0.27（副标题，几乎看不清）
- 墨师境界名 — 12px，金色，透明度0.4（太小）
- "点此落笔" — 16px，呼吸闪烁
- 底部"墨脉旅程 · 已历N局" — 10px（极小）
- 底部跨局长卷 — 40px高

**问题**：字太少、太小。用户看到的就是一个大标题+一行几乎看不清的副标题+一个闪烁提示。缺乏叙事感。

### 设计思路：围绕"叙事化"增强

核心目标：让用户在首页停留的几秒内，感受到"这是一个有故事的游戏"。

### 修改1：副标题放大 + 透明度提升

```javascript
// render() 方法中，第392-400行
// 原代码：
ctx.globalAlpha = this._subtitleAlpha * 0.45;
ctx.fillStyle = 'rgba(26,26,26,0.6)';
ctx.font = '13px serif';
ctx.fillText('以笔唤灵，以墨化境', width / 2, this._dropTargetY + 36);

// 修改为：
ctx.globalAlpha = this._subtitleAlpha * 0.6;  // 0.45 → 0.6，更清晰
ctx.fillStyle = 'rgba(26,26,26,0.65)';        // 0.6 → 0.65
ctx.font = '15px serif';                       // 13px → 15px
ctx.fillText('以笔唤灵，以墨化境', width / 2, this._dropTargetY + 38);
```

### 修改2：墨师境界名称放大

```javascript
// _renderRealm() 方法中
// 原代码：
ctx.font = '12px serif';
ctx.fillText(this._realmName, width / 2, this._dropTargetY + 54);

// 修改为：
ctx.font = '14px serif';   // 12px → 14px
ctx.fillText(this._realmName, width / 2, this._dropTargetY + 58);
```

### 修改3：新增叙事化诗句 — 在副标题下方

在副标题和"点此落笔"之间，增加一行叙事化的小字，根据玩家境界动态变化。

```javascript
// 在 render() 方法中，紧跟"墨师境界"渲染之后（约第389行之后）
// 新增代码块：

// 6.5 叙事诗句（境界下方，更淡更小）
if (this._subtitleAlpha > 0.7) {
  const verseAlpha = Math.min((this._subtitleAlpha - 0.7) / 0.3, 1) * 0.3;
  ctx.save();
  ctx.globalAlpha = verseAlpha;
  ctx.fillStyle = 'rgba(26,26,26,0.5)';
  ctx.font = '11px serif';
  ctx.textAlign = 'center';
  // 根据境界返回不同的诗句
  const verse = this._getRealmVerse();
  ctx.fillText(verse, width / 2, this._dropTargetY + 76);
  ctx.restore();
}
```

然后在MenuScene类中新增方法：

```javascript
/**
 * 根据当前墨师境界返回对应的叙事诗句
 */
_getRealmVerse() {
  const verses = [
    '执笔者，墨之始也',           // 初学墨童
    '一笔一画，皆是修行',         // 墨徒入门
    '墨灵初现，万物有灵',         // 灵墨师
    '回路已成，灵犀相通',         // 墨师
    '墨色渐深，道法自然',         // 大墨师
    '融灵化境，笔走龙蛇',         // 墨宗
    '万灵归一，墨化天下',         // 墨尊
    '天墨之主，执笔化境',         // 天墨之主
  ];
  const realmIndex = this._getRealmIndex();
  return verses[realmIndex] || verses[0];
}

/**
 * 获取当前境界索引（0-7）
 */
_getRealmIndex() {
  const score = store.get('totalScore') || 0;
  const thresholds = [0, 100, 500, 1500, 4000, 8000, 15000, 20000];
  for (let i = thresholds.length - 1; i >= 0; i--) {
    if (score >= thresholds[i]) return i;
  }
  return 0;
}
```

### 修改4："点此落笔"增加叙事化前缀

```javascript
// render() 方法中，第402-412行
// 原代码：
ctx.fillText('点此落笔', width / 2, height * 0.55);

// 修改为：
ctx.fillText('点此落笔，开启墨路', width / 2, height * 0.55);
```

### 修改5：底部旅程提示增强

找到 `_renderJourneyHint` 方法，把文字从纯统计改为叙事化。

```javascript
// 在 _renderJourneyHint 方法中
// 找到类似这行：
// ctx.fillText(`墨脉旅程 · 已历 ${gamesPlayed} 局`, ...)

// 修改为（如果方法里是这样写的）：
const gamesPlayed = store.get('gamesPlayed') || 0;
const spiritTotal = store.get('spiritTotal') || 0;
let journeyText;
if (gamesPlayed <= 0) {
  journeyText = '墨脉之旅，尚未起笔';
} else if (gamesPlayed === 1) {
  journeyText = '墨脉初启 · 第一笔已落';
} else {
  journeyText = `墨脉之旅 · 已历${gamesPlayed}局 · 墨灵${spiritTotal}只`;
}
```

**注意**：具体变量名和方法内容以实际代码为准，先用grep找到 `_renderJourneyHint` 的完整实现再改。

---

## 三、禁忌

1. **不修改** `PlayScene.js`、`InkScroll.js`、`FixedPlayScene.js`、`ChallengeScene.js`、`ChallengeManager.js`、`SaveManager.js`、`store.js`、`ZenScene.js`
2. **不修改** `constants.js` 和 `config.js` 中的游戏逻辑数值
3. 只修改 `BootScene.js` 和 `MenuScene.js` 两个文件
4. 保持所有现有功能不变，只做增强

## 四、验证

修改完成后：
1. `npm run build` 确保0错误
2. `npm run dev` 本地验证：
   - 加载页停留约1.6-2秒
   - "墨脉"大字明显在上半部分，不与进度条和"墨韵初开..."重叠
   - 首页副标题清晰可见（15px）
   - 境界名称下方有叙事诗句
   - 底部旅程文字有叙事化表达
