# Worker提示词 v2：禅墨模式不能用 — 彻底修复

> 总控3输出，v2版本。v1的CACHE_OX修复已应用但问题仍在。
> 涉及文件：`src/scenes/ZenScene.js`、`src/scenes/PlayScene.js`（最小改动）

---

## 一、当前状态

1. ✅ `CACHE_OX`/`CACHE_OY` 已在 ZenScene.js 顶部添加本地定义（第20-21行）
2. ✅ `npm run build` 42模块零错误
3. ✅ Playwright测试：导入ZenScene零报错，无ReferenceError
4. ❌ **用户反馈：禅墨模式还是不能用**

## 二、根因分析（总控3逐行对比PlayScene.update()和ZenScene.update()）

### 核心问题：ZenScene.update() 不调 super.update()，手动复制了部分逻辑但有遗漏

PlayScene.update() 有约180行逻辑，ZenScene.update() 只复制了约140行。遗漏的关键部分：

#### 遗漏1：缺少 eventBus.emit(EVENTS.STROKE_START/END)

PlayScene 在开始新笔画时（第384行）：
```javascript
eventBus.emit(EVENTS.STROKE_START, { x: worldPt.x, y: worldPt.y });
```

PlayScene 在结束笔画时（第440行）：
```javascript
eventBus.emit(EVENTS.STROKE_END);
```

ZenScene 的 update() 中**两处都缺失**。如果这些事件被其他系统（如音频初始化、叙事触发器等）依赖，会导致功能缺失。

#### 遗漏2：缺少 _inkMeter.reveal() 调用

PlayScene 在笔画结束时（第418行）：
```javascript
this._inkMeter.reveal();
```

ZenScene 的 enter() 中设置了墨量99999，但没有调用 `_inkMeter.reveal()`（虽然 enter 中调了，但笔画结束时缺少对墨量计的 reveal 刷新）。

#### 遗漏3：缺少 _renderAmbientInk 和 _reveal.renderGuideText

PlayScene.render() 有（第510-513行）：
```javascript
this._renderAmbientInk(ctx);
this._reveal.renderGuideText(ctx, this.width, this.height);
```

ZenScene.render() 直接跳到世界层，缺少这两行。虽然不是崩溃级bug，但背景会缺少宣纸纹理上的动态墨纹。

#### 遗漏4：缺少 _finishBtn.render() 和 _finishBtn.setRevealScale()

PlayScene 在 update() 中（第494行）和 render() 中（第542行）处理了完成按钮。ZenScene 虽然隐藏了完成按钮但没在 render 中调用 `_finishBtn.render()`，这不会导致崩溃。

#### 遗漏5：ZenScene.render() 缺少 SCORE_HUD 渲染条件

PlayScene.render() 第548-550行：
```javascript
if (this._reveal.isRevealed(REVEAL_STAGES.SCORE_HUD)) {
  this._renderScoreHUD(ctx, this._reveal.scoreHudAlpha);
}
```

ZenScene 已经用空方法覆盖了 `_renderScoreHUD`，所以这行即使加了也不显示。不是问题。

## 三、修复方案：让ZenScene调super.update()然后覆盖特定行为

这是最稳健的方案。改两个文件，每个文件改动极小。

### 修改1：PlayScene.js — 在 _checkStrokeFading 中尊重 zen 标记

**只加一行判断**，在 `_checkStrokeFading()` 方法的最开头：

```javascript
// PlayScene.js _checkStrokeFading() 方法
_checkStrokeFading() {
  if (this._zenNoFade) return;  // ← 新增这一行
  const strokes = this._strokeMgr.getStrokes();
  // ... 后面原有代码不变 ...
}
```

找到方法位置：搜索 `_checkStrokeFading()` 在 PlayScene.js 中，在第一行（`const strokes` 之前）插入这个判断。

### 修改2：PlayScene.js — 在墨量耗尽检查中尊重 zen 标记

在 PlayScene.update() 中找到墨量耗尽自动结算逻辑（约第443-449行）：

```javascript
// ─── ⑥½ 墨量耗尽自动结算 ───
if (this._inkMeter.isDepleted()) {
```

改为：

```javascript
// ─── ⑥½ 墨量耗尽自动结算 ───
if (!this._zenInk && this._inkMeter.isDepleted()) {
```

### 修改3：PlayScene.js — 在开始笔画时尊重 zen 无限墨量

在 PlayScene.update() 中找到开始新笔画的墨量检查（约第378行）：

```javascript
if (this._inkMeter.isDepleted()) return;
```

改为：

```javascript
if (!this._zenInk && this._inkMeter.isDepleted()) return;
```

### 修改4：ZenScene.js — 完全重写 update()，改为调 super.update() 后覆盖

**用下面的代码完全替换 ZenScene.update() 方法**（第60-200行）：

```javascript
update(dt, input) {
  // ─── 截图按钮渐显 ───
  if (this._screenshotBtnAlpha < 1) {
    this._screenshotBtnAlpha = Math.min(1, this._screenshotBtnAlpha + dt * 2);
  }

  // ─── 调用父类完整 update（处理所有子系统） ───
  super.update(dt, input);

  // ─── 覆盖：禅墨模式特殊行为（在 super.update 之后） ───

  // 1. 锁定Camera（禁用缩放，覆盖父类的缩放逻辑）
  this._camera.scale = 1;
  this._camera.offsetX = 0;
  this._camera.offsetY = 0;
  this._camera._targetScale = 1;

  // 2. 恢复满墨量（覆盖父类的消耗逻辑）
  if (this._inkMeter) {
    this._inkMeter._ink = 99999;
    this._inkMeter._depleted = false;
  }

  // 3. 隐藏完成按钮（覆盖父类的显示逻辑）
  this._finishBtn.setVisible(false);
}
```

**为什么这样改**：
- `super.update(dt, input)` 处理了PlayScene的所有180行逻辑：笔画记录、连接检测、回路检测、墨灵生成、事件触发、子系统更新、物理碰撞、返回按钮等
- 调完super之后，再覆盖禅墨模式需要特殊处理的3件事：锁Camera、恢复墨量、隐藏完成按钮
- 这样ZenScene就不需要手动复制180行逻辑，不会再有遗漏

### 修改5：ZenScene.js — render() 也改为调 super.render() 后覆盖

**用下面的代码完全替换 ZenScene.render() 方法**（第202-260行）：

```javascript
render(ctx) {
  // 调用父类完整 render
  super.render(ctx);

  // ─── 覆盖：禅墨模式不渲染分数HUD ───
  // super.render 已经调了 _renderScoreHUD，但 ZenScene 覆盖该方法为空（第395-397行），所以不会显示

  // ─── 禅墨标识（右上角小字） ───
  this._renderZenLabel(ctx);

  // ─── 截图按钮 ───
  this._renderScreenshotBtn(ctx);

  // ─── 截图闪白反馈 ───
  if (this._screenshotPreview && this._time - this._screenshotPreviewTime < 0.3) {
    const flashAlpha = 1 - (this._time - this._screenshotPreviewTime) / 0.3;
    ctx.save();
    ctx.globalAlpha = flashAlpha * 0.4;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, this.width, this.height);
    ctx.restore();
  }
}
```

**为什么这样改**：
- super.render() 会渲染背景、笔画缓存、连接、墨灵、粒子、光晕、飘字、返回按钮、完成按钮、图鉴按钮、墨色栏、墨量计、分数HUD、叙事提示
- ZenScene 覆盖了 `_renderScoreHUD` 为空方法，所以分数不会显示
- 墨量计虽然被渲染，但因为每帧都恢复99999，显示效果就是满的
- 然后再叠加禅墨特有元素：禅墨标识、截图按钮、截图闪白

### 修改6：ZenScene.js — 删除不再需要的代码

因为现在调super了，ZenScene.update()中手动复制的那些逻辑都不需要了。但以下方法**保留不动**：
- `_renderZenLabel()` — 保留，禅墨标识
- `_renderScreenshotBtn()` — 保留，截图按钮
- `_hitTestScreenshotBtn()` — 保留，截图碰撞
- `_doScreenshot()` — 保留，截图功能
- `_showSaveHint()` — 保留，保存提示
- `_renderScoreHUD()` — 保留，空覆盖阻止分数显示
- `enter()` — 保留，禅墨初始化逻辑
- `exit()` — 保留

## 四、PlayScene.js 的改动汇总（极小）

| 位置 | 改动 | 行数 |
|------|------|------|
| `_checkStrokeFading()` 第一行 | 加 `if (this._zenNoFade) return;` | +1行 |
| update() 第378行 墨量检查 | `if` 条件加 `!this._zenInk &&` | 改1行 |
| update() 第443行 自动结算 | `if` 条件加 `!this._zenInk &&` | 改1行 |

**总计改动PlayScene.js：+1行，改2行。其余不动。**

## 五、禁忌

1. **不修改** PlayScene.js 中除上述3处之外的任何代码
2. **不修改** InkScroll.js、FixedPlayScene.js、ChallengeScene.js、ChallengeManager.js、SaveManager.js、store.js、constants.js、config.js
3. ZenScene.js 只改 update() 和 render() 方法，其他方法保留不动
4. 不删除 ZenScene.js 中已有的截图相关方法

## 六、验证

1. `npm run build` 0错误
2. `npm run dev` 本地验证：
   - 主菜单→选禅墨→能正常进入（不白屏）
   - 画笔画→笔画能显示且不渐隐
   - 画回路→回路能检测→墨灵能生成且不消失
   - 右上角有"禅墨"小字
   - 截图按钮能点击→闪白→出现保存提示
   - 返回按钮能点击→回到主菜单
   - 控制台无错误
3. **同时验证其他模式不受影响**：
   - 自在墨绘模式正常（画笔画、回路、墨灵、融合都能用）
   - 定纸修行正常
   - 墨灵祈唤正常
   - 如果其他模式出问题，说明PlayScene.js的改动影响了它们，需要回退
