# 墨脉项目：存档流程打通 + UI修复 — 修正版任务书 v2

> 总控2审校于 2026-05-31。基于 save-flow-prompt.md 修正6处代码冲突后输出。

## ✅ 前置依赖已满足：InkScroll 重写已完成

InkScroll.js 已被另一个AI重写为纵向卷轴形态（814行），你可以直接开始。
以下是你需要知道的当前代码状态：
- `src/effects/InkScroll.js` — 已重写，**不要动这个文件**
- `src/store.js` — 已被改过（addScrollSegment 补充了字段 + _pendingThumbnail），**不要动这个文件**
- `src/scenes/PlayScene.js` — 已被改过（补了5处长卷写入点），**不要动这个文件**

## 项目路径
`E:\douyin-ai-hackathon-2026`

## 背景

用户核心痛点（原话）：
- "每次游戏完之后只有左上角返回按钮"
- "连提交都没有还谈什么存档系统"
- "整个系统割裂了完全不是一体化的"

当前问题：
1. EndScene没有存档UI——自动保存在后台静默执行，用户看不见
2. 自动保存提示文字10px字号+0.3透明度，手机上根本看不见
3. 只有一个"再画一幅"按钮，没有保存确认环节
4. MenuScene的"画卷档案"按钮72×26px太小，用户找不到
5. 存档系统和游戏流程完全割裂——存档是后台功能，不是用户体验的一部分

## 关键约束
- **纯离线**：禁止fetch/XMLHttpRequest/外部CDN
- **Canvas渲染**：60fps，所有UI用Canvas 2D API绘制
- **不要碰的文件**：
  - `src/effects/InkScroll.js` — 另一个AI刚重写完，不要动
  - `src/scenes/ZenScene.js` — 已被其他AI改过
  - `src/scenes/FixedPlayScene.js` — 已被其他AI改过
  - `src/scenes/ChallengeScene.js` — 已被其他AI改过
  - `src/systems/ChallengeManager.js` — 已被其他AI改过
  - `src/systems/SaveManager.js` — 已被其他AI改过（缩略图功能），不要动
  - `src/store.js` — 已被其他AI改过（addScrollSegment补充字段+_pendingThumbnail），不要动
  - `src/scenes/PlayScene.js` — 已被其他AI改过（补了回路/解锁/稀有写入点），不要动

## 任务清单（按顺序）

### 任务1：EndScene存档确认步骤

**文件**：`src/scenes/EndScene.js`

#### 1a. 时间线(TIMELINE)调整

找到第30-44行的 `const TIMELINE = { ... }` 常量块，添加一个新节点 + 推后 button：

```javascript
const TIMELINE = {
  fadeIn: 0.3,
  rating: 0.6,
  ratingEnd: 2.0,
  scoreReveal: 2.2,
  scrollReveal: 2.4,
  paintingSlide: 2.8,
  statsStart: 3.2,
  statsInterval: 0.12,
  milestones: 4.0,
  achievements: 4.2,
  realmUp: 4.3,
  autoSave: 4.4,
  saveConfirm: 4.5,  // ← 新增：存档确认步骤
  button: 4.8,        // ← 从4.6改为4.8，给存档确认让出时间
};
```

#### 1b. 构造函数新增状态

在 `enter()` 方法中（第112行 `this._btnArea = null;` 附近），新增：

```javascript
/** 存档确认卡片状态 */
this._saveConfirmed = false;
this._saveName = '';
```

#### 1c. 自动保存改为带反馈

找到 `_doAutoSave()` 方法（第207行）。**⚠️ 当前代码有缩略图逻辑，必须保留。**

当前代码：
```javascript
_doAutoSave() {
  const activeId = store.get('activeSaveId');
  if (activeId) {
    const canvas = this.game ? this.game.canvas : null;
    const thumbnail = SaveManager.captureCanvasThumbnail(canvas);
    if (thumbnail) {
      store._pendingThumbnail = thumbnail;
    }
    SaveManager.saveToActiveSlot();
  }
}
```

改为（保留缩略图逻辑，新增自动创建存档 + 反馈）：
```javascript
_doAutoSave() {
  const activeId = store.get('activeSaveId');
  if (activeId) {
    // 保留缩略图逻辑
    const canvas = this.game ? this.game.canvas : null;
    const thumbnail = SaveManager.captureCanvasThumbnail(canvas);
    if (thumbnail) {
      store._pendingThumbnail = thumbnail;
    }
    SaveManager.saveToActiveSlot();
    this._saveConfirmed = true;
    this._saveName = this._getActiveSaveName();
  } else {
    // 没有活动存档，自动创建一个
    const newSave = store.createSave();
    if (newSave) {
      this._saveConfirmed = true;
      this._saveName = newSave.name;
    }
  }
}

/** 获取活动存档名称 */
_getActiveSaveName() {
  const saves = store.getSaves() || [];
  const activeId = store.get('activeSaveId');
  const save = saves.find(s => s.id === activeId);
  return save ? save.name : '';
}
```

#### 1d. 存档确认渲染

在 `render()` 方法中，找到第320-323行：
```javascript
// ─── 11. 自动保存提示 ───
if (t >= TIMELINE.autoSave && this._autoSaved) {
  this._renderAutoSaveHint(ctx, width, height, cfg);
}
```

替换为：
```javascript
// ─── 11. 存档确认卡片（替代旧的自动保存提示） ───
if (t >= TIMELINE.saveConfirm && this._saveConfirmed) {
  this._renderSaveConfirm(ctx, width, height, cfg);
}
```

新增方法 `_renderSaveConfirm`：

```javascript
/**
 * 渲染存档确认卡片——让用户知道进度已保存
 */
_renderSaveConfirm(ctx, width, height, cfg) {
  const t = this._time;
  const revealAlpha = Math.min((t - TIMELINE.saveConfirm) / 0.4, 1);

  // 2.5秒后淡出
  const holdEnd = TIMELINE.saveConfirm + 2.5;
  const fadeOutAlpha = t > holdEnd ? Math.max(0, 1 - (t - holdEnd) / 0.5) : 1;
  const alpha = this._alpha * revealAlpha * fadeOutAlpha;
  if (alpha <= 0) return;

  ctx.save();
  ctx.globalAlpha = alpha;

  const text = this._saveName ? `已保存为「${this._saveName}」` : '已保存';
  ctx.fillStyle = 'rgba(196,149,58,0.8)';  // 金色，0.8透明度——能看见！
  ctx.font = '14px serif';                  // 14px，不是10px！
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, width / 2, height * 0.60);

  ctx.restore();
}
```

#### 1e. "再画一幅"改为两个按钮

找到 `_renderReplayButton` 方法（第775行）。当前只有一个按钮：
- `btnW = width * 0.48`，`btnH = 48`
- 有呼吸发光 `btnGlow = 0.6 + Math.sin(this._time * 2) * 0.15`
- 有圆角描边 `_roundRect`
- 文字 '再画一幅'，18px serif

**保留所有这些风格品质**，改为两个按钮并排：

```javascript
_renderReplayButton(ctx, width, height, cfg) {
  const revealAlpha = Math.min((this._time - TIMELINE.button) / 0.3, 1);

  const btnW = width * 0.35;
  const btnH = 44;
  const gap = 16;
  const totalW = btnW * 2 + gap;
  const startX = (width - totalW) / 2;
  const btnY = Math.min(height * 0.88, height - 60);
  const btnR = cfg.buttonRadius;

  // 两个按钮区域
  this._btnAreas = [
    { x: startX, y: btnY, w: btnW, h: btnH, action: 'save_and_menu' },
    { x: startX + btnW + gap, y: btnY, w: btnW, h: btnH, action: 'replay' },
  ];
  // 兼容旧代码可能引用 _btnArea
  this._btnArea = this._btnAreas[1];

  const labels = ['返回', '再来一局'];

  for (let i = 0; i < 2; i++) {
    const area = this._btnAreas[i];
    ctx.save();
    ctx.globalAlpha = this._alpha * revealAlpha;

    // 按钮呼吸发光（保留现有风格）
    const btnGlow = 0.6 + Math.sin(this._time * 2) * 0.15;

    // 背景
    ctx.fillStyle = cfg.buttonBg;
    this._roundRect(ctx, area.x, area.y, area.w, area.h, btnR);
    ctx.fill();

    // 边框
    ctx.strokeStyle = cfg.buttonBorder;
    ctx.lineWidth = 1;
    this._roundRect(ctx, area.x, area.y, area.w, area.h, btnR);
    ctx.stroke();

    // 文字（带呼吸发光）
    ctx.globalAlpha = this._alpha * revealAlpha * btnGlow;
    ctx.fillStyle = cfg.buttonTextColor;
    ctx.font = '14px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(labels[i], area.x + area.w / 2, area.y + area.h / 2);

    ctx.restore();
  }
}
```

#### 1f. 更新按钮点击逻辑

找到 update() 中第193-201行的按钮点击检测。当前只检测一个 `_btnArea`。

改为遍历 `_btnAreas` 数组，**保持现有的动态 import 模式**：

```javascript
// 按钮点击检测
if (this._time >= TIMELINE.button && this.input.justPressed && !this._transitioning && this._alpha >= 0.8) {
  // 兼容：优先检查新数组，fallback到旧的单一按钮
  const areas = this._btnAreas || (this._btnArea ? [this._btnArea] : []);
  for (const area of areas) {
    if (this._hitTest(this.input.x, this.input.y, area)) {
      this._transitioning = true;

      // 确保保存
      if (!this._autoSaved) {
        this._doAutoSave();
      }

      store.resetRun();
      // 保持现有的动态 import 模式——不要改成静态 import！
      import('./MenuScene.js').then(({ MenuScene }) => {
        this.game.sceneManager.change(MenuScene);
      });
      break;
    }
  }
}
```

#### 1g. 保留 _renderAutoSaveHint 方法体但不再调用

在 render() 中已经把旧的自动保存提示调用替换为存档确认卡片（1d步骤）。
`_renderAutoSaveHint` 方法体保留不动（删掉也行，不影响），关键是 render() 中不再调用它。

### 任务2：画卷档案按钮放大

**文件**：`src/scenes/MenuScene.js`

找到 `_renderArchiveButton` 方法（第691行）。当前参数：

```javascript
const btnW = 72;
const btnH = 26;
```

改为：
```javascript
const btnW = 100;
const btnH = 36;
```

同时修改文字样式（同一方法内，约第715-719行）：
```javascript
// 旧的：
ctx.globalAlpha = 0.5 + Math.sin(this._time * 1.5) * 0.1;
ctx.font = '11px serif';

// 改为：
ctx.globalAlpha = 0.75 + Math.sin(this._time * 1.5) * 0.1;
ctx.font = '14px serif';
```

**注意**：只改 `_renderArchiveButton` 方法内部的这4个数值（btnW/btnH/透明度/字号），不要改其他任何方法。

### 任务3：存档面板交互确认（可能跳过）

**文件**：`src/scenes/MenuScene.js`

MenuScene 的存档面板交互已基本完成（另一个AI的T5/T6已做）：
- ✅ 点击"画卷档案"按钮 → 切换面板显示
- ✅ 面板内"展开画卷"按钮 → `_continueFromSave(saveId)` 加载存档跳PlayScene
- ✅ 点击面板外部 → 关闭面板
- ✅ 无存档时显示"尚无存档，完成第一局后自动保存"

**检查项**（如果都OK就跳过此任务）：
1. 存档卡片是否显示缩略图？如果 T5 已加则跳过
2. 存档卡片是否显示统计信息（N局·N灵·图鉴进度）？
3. 长按删除是否实现？如果没有则**跳过**（不是必须的）

### 任务4：构建验证

所有改动完成后：

```bash
cd E:\douyin-ai-hackathon-2026
npm run build      # 构建，确认无报错
npm run zip        # 打包，确认 submit.zip ≤ 8MB
```

验证点：
1. 构建无报错
2. submit.zip ≤ 8MB
3. EndScene 渲染逻辑无死引用（TIMELINE.saveConfirm 被引用前已定义）

## 文件改动清单

| 文件 | 改动类型 | 任务 |
|------|----------|------|
| src/scenes/EndScene.js | **中改** | 任务1（TIMELINE+存档确认+双按钮+点击逻辑） |
| src/scenes/MenuScene.js | **小改** | 任务2（按钮放大）+ 任务3（交互确认，可能跳过） |

**只改这2个文件。不要动其他文件。**
