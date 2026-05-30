# 墨脉项目：禅墨截图功能 — 任务书

## ✅ 前置依赖已满足：存档流程 + InkScroll 重写 + 其他模式全部完成

## 项目路径
`E:\douyin-ai-hackathon-2026`

## 背景

禅墨模式（ZenScene.js）是一个无目标、无分数、无墨量限制的纯粹体验模式。当前右上角有一个截图按钮的UI渲染（圆形+相机图标），但没有点击逻辑。

用户点击这个按钮后，应该把画布内容导出为图片，方便用户长按保存。

## 关键约束
- **纯离线**：禁止fetch/XMLHttpRequest/外部CDN
- **抖音WebView环境**：不能调起系统分享面板（`navigator.share` 大概率不可用）
- **Canvas渲染**：所有UI用Canvas 2D API绘制
- **不要碰的文件**：
  - `src/effects/InkScroll.js`
  - `src/scenes/ZenScene.js` 之外的场景文件（PlayScene/EndScene/MenuScene/FixedPlayScene/ChallengeScene）
  - `src/systems/SaveManager.js`
  - `src/store.js`

**只改一个文件：`src/scenes/ZenScene.js`**

## 当前截图按钮的状态

代码在 `src/scenes/ZenScene.js` 中：

1. **enter() 第44-46行**：初始化 `_screenshotBtnVisible = true`，`_screenshotBtnAlpha = 0`
2. **update() 第57-59行**：渐显动画，alpha 从0渐变到1
3. **render() 第233-234行**：调用 `_renderScreenshotBtn(ctx)`
4. **_renderScreenshotBtn() 第256-281行**：画了一个圆形背景 + 相机图标，位置在右上角 `(btnX - r, btnY)` = `(width - 32, 62)`，半径16px

**缺失**：update() 的点击检测中没有截图按钮的hitTest。按钮可见但不可交互。

## 任务清单

### 任务1：添加截图按钮点击检测

在 `update()` 方法中，找到第89行的 `if (input.justPressed && !inBar && !this._transitioning)` 块。

在图鉴按钮检测（第91行）之前，加入截图按钮的检测：

```javascript
// 截图按钮
if (this._screenshotBtnVisible && this._hitTestScreenshotBtn(input.x, input.y)) {
  this._doScreenshot();
  inputConsumed = true;
}
```

新增辅助方法 `_hitTestScreenshotBtn`：

```javascript
/**
 * 截图按钮碰撞检测
 */
_hitTestScreenshotBtn(x, y) {
  const btnCX = this.width - 32;
  const btnCY = 62;
  const r = 16;
  const dx = x - btnCX;
  const dy = y - btnCY;
  return dx * dx + dy * dy <= r * r;
}
```

### 任务2：实现截图功能

新增方法 `_doScreenshot`：

```javascript
/**
 * 截图——导出画布为图片，显示预览+长按保存提示
 */
_doScreenshot() {
  const canvas = this.game ? this.game.canvas : null;
  if (!canvas) return;

  try {
    const dataUrl = canvas.toDataURL('image/png');

    // 创建一个临时全屏覆盖层 Image 对象
    const img = new Image();
    img.onload = () => {
      this._screenshotPreview = img;
      this._screenshotPreviewTime = this._time;
    };
    img.src = dataUrl;

    // 同时创建一个可供长按保存的临时 <img> 元素
    this._showSaveHint(dataUrl);

  } catch (e) {
    // toDataURL 可能因为 tainted canvas 失败，静默处理
    console.warn('截图失败:', e);
  }
}
```

### 任务3：显示保存提示

新增方法 `_showSaveHint` 和相关渲染：

```javascript
/**
 * 显示保存提示——创建一个可长按保存的临时DOM元素
 */
_showSaveHint(dataUrl) {
  // 抖音WebView里最可靠的保存方式：创建一个全屏 <img>，用户长按即可保存
  const overlay = document.createElement('div');
  overlay.id = 'screenshot-overlay';
  overlay.style.cssText = `
    position: fixed;
    top: 0; left: 0; right: 0; bottom: 0;
    background: rgba(0,0,0,0.7);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    z-index: 9999;
  `;

  const img = document.createElement('img');
  img.src = dataUrl;
  img.style.cssText = `
    max-width: 90%;
    max-height: 70vh;
    border: 2px solid rgba(196,149,58,0.6);
    border-radius: 4px;
  `;

  const hint = document.createElement('div');
  hint.textContent = '长按图片保存 · 点击空白关闭';
  hint.style.cssText = `
    color: rgba(245,240,232,0.7);
    font-size: 14px;
    margin-top: 16px;
    font-family: serif;
  `;

  overlay.appendChild(img);
  overlay.appendChild(hint);

  // 点击空白关闭
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) {
      overlay.remove();
    }
  });

  document.body.appendChild(overlay);
}
```

### 任务4：添加Canvas内预览反馈（可选增强）

在 `render()` 方法的 `_renderScreenshotBtn(ctx)` 调用之后，添加截图闪白反馈：

```javascript
// ─── 截图闪白反馈 ───
if (this._screenshotPreview && this._time - this._screenshotPreviewTime < 0.3) {
  const flashAlpha = 1 - (this._time - this._screenshotPreviewTime) / 0.3;
  ctx.save();
  ctx.globalAlpha = flashAlpha * 0.4;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, this.width, this.height);
  ctx.restore();
}
```

在 `enter()` 中初始化：
```javascript
this._screenshotPreview = null;
this._screenshotPreviewTime = -999;
```

### 任务5：构建验证

```bash
cd E:\douyin-ai-hackathon-2026
npm run build
npm run zip
```

验证点：
1. 构建无报错
2. submit.zip ≤ 8MB
3. 进入禅墨模式，右上角截图按钮可点击
4. 点击后画布闪白 → 弹出图片预览 → 长按可保存 → 点击空白关闭

## 文件改动清单

| 文件 | 改动类型 |
|------|----------|
| src/scenes/ZenScene.js | **小改**（~60行新增代码） |

**只改这一个文件。**
