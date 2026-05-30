# 墨脉项目：存档流程打通 + UI修复 — 完整任务书

## ✅ 前置依赖已满足：InkScroll 重写已完成

InkScroll.js 已被另一个AI重写为纵向卷轴形态（~550行），你可以直接开始。
以下是你需要知道的当前代码状态：
- `src/effects/InkScroll.js` — 已重写，**不要动这个文件**
- `src/store.js` — 已被改过（addScrollSegment 补充了字段），**不要动这个文件**
- `src/scenes/PlayScene.js` — 已被改过（补了3处长卷写入点），**不要动这个文件**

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
  - `src/systems/SaveManager.js` — 已被其他AI改过（缩略图功能）
    - `src/store.js` — 已被其他AI改过（addScrollSegment补充字段+_pendingThumbnail），不要动
  - `src/scenes/PlayScene.js` — 已被其他AI改过（补了回路/解锁/稀有写入点），不要动

## 任务清单（按顺序）

### 任务1：EndScene存档确认步骤

**文件**：`src/scenes/EndScene.js`

#### 1a. 时间线(TIMELINE)调整

找到 `const TIMELINE = { ... }` 常量块，添加两个新节点：

```javascript
const TIMELINE = {
  // ... 现有节点保持不变 ...
  autoSave: 4.4,     // 保持
  saveConfirm: 4.5,  // 新增：存档确认步骤
  button: 4.8,       // 原来是4.6，推后到4.8给存档确认让出时间
};
```

#### 1b. 构造函数新增状态

在 `enter()` 方法中（`this._autoSaved = false;` 附近），新增：

```javascript
/** 存档确认卡片状态 */
this._saveConfirmed = false;
this._saveName = '';
```

#### 1c. 自动保存改为带反馈

找到 `_doAutoSave()` 方法，当前代码：

```javascript
_doAutoSave() {
  const activeId = store.get('activeSaveId');
  if (activeId) {
    SaveManager.saveToActiveSlot();
  }
}
```

改为：

```javascript
_doAutoSave() {
  const activeId = store.get('activeSaveId');
  if (activeId) {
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

在 `render()` 方法中，找到长卷渲染之后、墨灵合影之前的位置（大约 `_renderInkScroll` 调用之后），添加：

```javascript
// ─── 存档确认卡片 ───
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

  // 2秒后淡出
  const holdEnd = TIMELINE.saveConfirm + 2.5;
  const fadeOutAlpha = t > holdEnd ? Math.max(0, 1 - (t - holdEnd) / 0.5) : 1;
  const alpha = this._alpha * revealAlpha * fadeOutAlpha;
  if (alpha <= 0) return;

  ctx.save();
  ctx.globalAlpha = alpha;

  // 卷名文字（金色，能看见！）
  const text = this._saveName ? `已保存为「${this._saveName}」` : '已保存';
  ctx.fillStyle = 'rgba(196,149,58,0.8)';  // 金色，透明度0.8
  ctx.font = '14px serif';                  // 14px，不是10px！
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // 位置：长卷区域下方、统计区域上方，具体Y值根据长卷高度动态计算
  // 如果不确定位置，先用 height * 0.60
  const textY = height * 0.60;
  ctx.fillText(text, width / 2, textY);

  // 小印章装饰（seal-saved.png）
  // 如果 seal-saved 图片已加载，在文字右侧渲染一个30×30的小印章
  // 如果图片没加载或不想做，跳过也行，文字本身已经够用

  ctx.restore();
}
```

#### 1e. "再画一幅"改为两个按钮

找到 `_renderReplayButton` 方法。当前只有一个按钮"再画一幅"，有呼吸发光效果、48px高、48%宽度。

改为两个按钮并排，**保留现有的呼吸发光和圆角描边风格**：

```javascript
_renderReplayButton(ctx, width, height, cfg) {
  const revealAlpha = Math.min((this._time - TIMELINE.button) / 0.3, 1);

  const btnW = width * 0.35;
  const btnH = 44;
  const gap = 16;
  const totalW = btnW * 2 + gap;
  const startX = (width - totalW) / 2;
  const btnY = Math.min(height * 0.88, height - 60);

  // 用数组存储两个按钮区域
  this._btnAreas = [
    { x: startX, y: btnY, w: btnW, h: btnH, action: 'save_and_menu' },
    { x: startX + btnW + gap, y: btnY, w: btnW, h: btnH, action: 'replay' },
  ];
  // 兼容旧代码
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
    this._roundRect(ctx, area.x, area.y, area.w, area.h, cfg.buttonRadius);
    ctx.fill();
    ctx.strokeStyle = cfg.buttonBorder;
    ctx.lineWidth = 1;
    this._roundRect(ctx, area.x, area.y, area.w, area.h, cfg.buttonRadius);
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

找到 update() 中的按钮点击检测（约第193行），当前只检测一个 `_btnArea`。

改为遍历 `_btnAreas` 数组。**注意：当前代码用动态import加载MenuScene，保持这个模式：**

```javascript
// 按钮点击检测
if (this._time >= TIMELINE.button && this.input.justPressed && !this._transitioning && this._alpha >= 0.8) {
  if (this._btnAreas) {
    for (const area of this._btnAreas) {
      if (this._hitTest(this.input.x, this.input.y, area)) {
        this._transitioning = true;

        // 确保保存
        if (!this._autoSaved) {
          this._doAutoSave();
        }

        store.resetRun();
        // 保持现有的动态 import 模式
        import('./MenuScene.js').then(({ MenuScene }) => {
          this.game.sceneManager.change(MenuScene);
        });
        break;
      }
    }
  }
}
```

**注意**：不需要在文件顶部加 `import { MenuScene }`。当前代码已经用 `import('./MenuScene.js').then(...)` 动态导入，保持这个模式即可。

#### 1g. 删除旧的自动保存提示渲染

找到 `_renderAutoSaveHint` 方法，整个方法体清空或删除对应的渲染调用。因为存档确认卡片（1d）已经替代了它。

如果不想删方法，可以在 render() 中把旧的自动保存提示渲染注释掉：
```javascript
// ─── 11. 旧自动保存提示（已被存档确认卡片替代） ───
// if (t >= TIMELINE.autoSave && this._autoSaved) {
//   this._renderAutoSaveHint(ctx, width, height, cfg);
// }
```

### 任务2：画卷档案按钮放大

**文件**：`src/scenes/MenuScene.js`

找到 `_renderArchiveButton` 方法。当前参数：

```javascript
const btnW = 72;   // 太小！
const btnH = 26;   // 太小！
```

改为：

```javascript
const btnW = 100;   // 放大
const btnH = 36;    // 放大
```

同时修改文字样式：
```javascript
// 旧的：
ctx.font = '11px serif';        // 太小！
ctx.globalAlpha = 0.5 + ...;    // 太淡！

// 改为：
ctx.font = '14px serif';                    // 放大
ctx.globalAlpha = 0.75 + Math.sin(...) * 0.1;  // 提高基础透明度
```

**注意**：只改 `_renderArchiveButton` 方法内部的尺寸和样式参数，不要改其他任何方法。

### 任务3：存档面板交互完善

**文件**：`src/scenes/MenuScene.js`

另一个AI的T6已经加了"展开画卷"按钮。确认以下交互完整：

1. **点击存档卡片** → 加载存档 → 进入模式选择（T6应该已做）
2. **如果没有存档** → 面板中显示"尚无存档，完成第一局后自动保存"（当前已有，确认还在）
3. **存档卡片显示的信息**：
   - 卷名（加粗14px）
   - 统计：N局·N灵·时间
   - S级次数（金色标记）
   - 图鉴进度 N/15 + 进度条
   - **新增**：缩略图（T5已加）

如果T6已经完整实现了以上功能，跳过此任务。

### 任务4：构建验证

所有改动完成后：

```bash
cd E:\douyin-ai-hackathon-2026
npm run dev        # 开发服务器，确认无报错
npm run build      # 构建，确认无报错
npm run zip        # 打包，确认 submit.zip ≤ 8MB
```

在开发服务器中验证：
1. 打一局游戏 → EndScene 显示评级+长卷+**金色"已保存为XX之卷"文字（14px，能看见）**
2. 确认 EndScene 底部有两个按钮："返回" 和 "再来一局"
3. 点"返回"→ 回到MenuScene
4. MenuScene右下角"画卷档案"按钮**100×36px，14px字号，明显可见**
5. 点击"画卷档案"→ 面板弹出，存档卡片有缩略图+统计+图鉴进度
6. 点击"展开画卷"按钮→ 加载存档→进入模式选择

## 文件改动清单

| 文件 | 改动类型 | 任务 |
|------|----------|------|
| src/scenes/EndScene.js | **中改** | 任务1（存档确认+双按钮+保存流程） |
| src/scenes/MenuScene.js | **小改** | 任务2（按钮放大）+ 任务3（交互确认） |

**只改这2个文件。不要动其他文件。**
