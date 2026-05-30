# 墨脉序章·创世传说 — 完整脚本 + 实现提示词

> 本文档 = 创世传说的完整叙事脚本 + 游戏自动化演示的技术实现提示词。
> 交给AI时，AI照着做就行。

---

## 一、技术可行性确认

**结论：完全可行。** 核心调用链：

```
StrokeManager.addStroke(points, inkType)  →  添加笔画（等同于用户画了一笔）
ConnectionDetector.detect(allNodes)       →  建立邻接图
LoopDetector.detect(adjacency, positions) →  检测回路，自动触发 EVENTS.LOOP_DETECTED
  → PlayScene 监听器自动调用 SpiritManager.spawnSpirit()
    → 墨灵诞生 → 粒子爆发 → 飘字 → 计分 → 墨量回收 → 长卷记录
```

系统再调用 `_performFusion(a, b)` 即可触发融合（设置 `_lastFusionTime=0` 绕过冷却）。

NarrativeRenderer 已有 `trigger(text, inkType, holdDuration)` 方法，可直接复用来渲染序章字幕。

**不需要改任何现有代码的内部逻辑**。只需要新建一个 `PrologueScene`，在内部调用 PlayScene 的各 Manager 方法来驱动自动演示。

---

## 二、序章系统架构

### 新增文件

```
src/scenes/PrologueScene.js    — 序章场景，包含自动演示引擎 + 字幕渲染
src/data/prologue-script.js    — 序章脚本数据（时间轴+操作+字幕）
```

### 不修改的现有文件

所有现有文件不改动。PrologueScene 通过 import 复用现有的：
- `StrokeManager` — 添加笔画
- `ConnectionDetector` + `LoopDetector` — 回路检测
- `SpiritManager` — 墨灵管理
- `NarrativeRenderer` — 字幕渲染（复用其 trigger 方法和动画系统）
- `InkScroll` — 长卷渲染
- `store` — 状态管理
- `config` — 所有参数
- `constants` — 常量

### 菜单入口

在 MenuScene 的模式选择中增加第5个模式卡片：

```js
{ id: 'prologue', name: '墨脉序章', desc: '入墨脉，知来路', icon: '📖' }
```

或者更好的方式：**检测 `store.getNarrative('gamesPlayed') === 0`（从未玩过）时，首页直接进入序章**，跳过模式选择。玩过一局后恢复正常菜单。

---

## 三、PrologueScene 核心机制

### 3.1 自动画笔引擎

序章场景不使用 Input 系统。而是由脚本驱动，按时间轴自动执行：

```js
/**
 * 模拟画一笔回路
 * @param {Array<{x:number, y:number}>} points - 预定义的路径点
 * @param {string} inkType - 墨色类型
 * @param {number} duration - 画这一笔的总时长（秒）
 */
async _autoStroke(points, inkType, duration) {
  const startTime = this._prologueTime;
  const pointCount = points.length;

  // 逐步添加点，模拟书写过程
  this._autoStrokePoints = [];
  this._autoStrokeInkType = inkType;

  return new Promise(resolve => {
    const interval = duration / pointCount;
    let idx = 0;
    this._autoStrokeTimer = setInterval(() => {
      if (idx >= pointCount) {
        clearInterval(this._autoStrokeTimer);
        // 笔画完成，送入 StrokeManager
        const strokePoints = points.map((p, i) => ({
          ...p,
          time: startTime + (i / pointCount) * duration
        }));
        const stroke = this._strokeMgr.addStroke(strokePoints, inkType);
        // 触发回路检测
        this._runDetection();
        this._autoStrokePoints = null;
        resolve(stroke);
        return;
      }
      this._autoStrokePoints.push(points[idx]);
      idx++;
    }, interval * 1000);
  });
}
```

**渲染自动笔画**：在 `render()` 中，如果 `_autoStrokePoints` 存在，用 InkRenderer 渲染这些点为正在书写的笔画（带笔锋效果），这样用户能看到笔画正在被"画出来"，而不是瞬间出现。

### 3.2 回路检测

复用 PlayScene 的检测链：

```js
_runDetection() {
  const allNodes = this._strokeMgr.getNodes();
  const result = this._connDetector.detect(allNodes);
  const nodePositions = new Map();
  for (const node of allNodes) {
    nodePositions.set(node.id, { x: node.x, y: node.y });
  }
  this._loopDetector.detect(result.adjacency, nodePositions);
  // LOOP_DETECTED 事件会自动触发墨灵生成
}
```

### 3.3 融合触发

```js
async _autoFusion(indexA, indexB) {
  const spirits = this._spiritMgr._spirits;
  if (spirits.length <= Math.max(indexA, indexB)) return;
  const a = spirits[indexA];
  const b = spirits[indexB];
  if (!a || !b) return;
  this._spiritMgr._lastFusionTime = 0; // 绕过冷却
  this._spiritMgr._performFusion(a, b);
}
```

### 3.4 字幕系统

复用 NarrativeRenderer 的 `trigger()` 方法。但序章字幕的 holdDuration 需要更长（4-6秒而非默认1.5秒），以便观众看清。

```js
/**
 * 显示字幕
 * @param {string} text - 字幕文本
 * @param {string} inkType - 墨色（影响文字颜色）
 * @param {number} hold - 停留时长（秒）
 */
async _showSubtitle(text, inkType = 'xuan', hold = 4.0) {
  this._narrativeRenderer.trigger(text, inkType, hold);
  // 等待字幕播完
  await this._wait(hold + 1.5); // fade_in + hold + fade_out
}
```

### 3.5 等待工具

```js
_wait(seconds) {
  return new Promise(resolve => {
    setTimeout(resolve, seconds * 1000);
  });
}
```

### 3.6 用户介入检测

序章运行期间，每帧检测 `input.justPressed`。如果用户点击了屏幕：

```js
// 在 update() 中
if (this._input.justPressed && this._prologuePhase !== 'finished') {
  this._skipToFreePlay();
}
```

`_skipToFreePlay()` 清理定时器，将当前序章中已生成的笔画和墨灵保留，直接切换到自由游玩模式（无缝过渡，不清空画布）。

**但序章结束时的自然过渡更好**：脚本播完后显示"现在，轮到你了"，然后进入等待用户输入的状态。此时不再自动画，用户画第一笔时无缝变成自由游玩。

---

## 四、创世传说完整脚本

### 脚本数据结构

```js
// src/data/prologue-script.js

/**
 * 序章脚本——墨脉创世传说
 * 每个步骤包含：延迟、操作（画笔/融合/等待）、字幕
 * 坐标基于 375×812 设计稿
 */

export const PROLOGUE_SCRIPT = {
  /** 序章总时长（秒），约 120 秒 */
  totalDuration: 120,

  steps: [
    // ──────────────────────────────────────────
    // 第一章：起笔
    // ──────────────────────────────────────────
    {
      id: 'silence',
      delay: 1.0,
      subtitle: null,
    },
    {
      id: 'first_stroke_intro',
      delay: 0.5,
      subtitle: { text: '有人于宣纸前落笔', inkType: 'xuan', hold: 3.5 },
    },
    {
      id: 'first_stroke',
      delay: 0.5,
      action: {
        type: 'stroke',
        /** 一个小圆形回路——玄墨 */
        points: generateCircle(187, 300, 50, 20),
        inkType: 'xuan',
        drawDuration: 2.5,
      },
      subtitle: { text: '笔走龙蛇，首尾相连', inkType: 'xuan', hold: 3.0 },
    },
    {
      id: 'first_spirit_pause',
      delay: 1.0,
      subtitle: { text: '经脉方成', inkType: 'xuan', hold: 2.5 },
    },
    {
      id: 'first_loop_pause',
      delay: 2.0,
      subtitle: { text: '经脉交汇之处，灵体自生', inkType: 'xuan', hold: 3.0 },
    },

    // ──────────────────────────────────────────
    // 第二章：回路
    // ──────────────────────────────────────────
    {
      id: 'second_stroke_intro',
      delay: 1.5,
      subtitle: { text: '一脉既成，再起一脉', inkType: 'xuan', hold: 2.5 },
    },
    {
      id: 'second_stroke',
      delay: 0.5,
      action: {
        type: 'stroke',
        /** 长条形回路——玄墨（会诞生墨蛇） */
        points: generateEllipse(187, 400, 30, 80, 24),
        inkType: 'xuan',
        drawDuration: 3.0,
      },
      subtitle: { text: '灵气交融，万物渐显', inkType: 'xuan', hold: 3.0 },
    },
    {
      id: 'third_stroke_intro',
      delay: 1.0,
      subtitle: { text: '三脉汇聚', inkType: 'xuan', hold: 2.0 },
    },
    {
      id: 'third_stroke',
      delay: 0.3,
      action: {
        type: 'stroke',
        /** 三角形回路（3节点）——玄墨（会诞生墨蝶★★） */
        points: [
          { x: 120, y: 480 },
          { x: 254, y: 480 },
          { x: 187, y: 410 },
          { x: 120, y: 480 },
        ],
        inkType: 'xuan',
        drawDuration: 2.0,
      },
      subtitle: null,
    },
    {
      id: 'third_spirit_born',
      delay: 2.0,
      subtitle: { text: '三灵齐聚，墨脉已初具气象', inkType: 'xuan', hold: 3.0 },
    },

    // ──────────────────────────────────────────
    // 第三章：墨色觉醒
    // ──────────────────────────────────────────
    {
      id: 'zhe_unlock_intro',
      delay: 1.5,
      subtitle: { text: '墨色渐丰', inkType: 'xuan', hold: 2.0 },
    },
    {
      id: 'zhe_stroke',
      delay: 0.5,
      action: {
        type: 'stroke',
        points: generateCircle(280, 320, 35, 16),
        inkType: 'zhe',
        drawDuration: 2.0,
      },
      subtitle: { text: '大地之色，赭墨初成', inkType: 'zhe', hold: 3.0 },
    },
    {
      id: 'zhu_stroke',
      delay: 1.0,
      action: {
        type: 'stroke',
        points: generateCircle(100, 350, 40, 18),
        inkType: 'zhu',
        drawDuration: 2.0,
      },
      subtitle: { text: '朱砂入墨，灵性觉醒', inkType: 'zhu', hold: 3.0 },
    },
    {
      id: 'spirits_gathering',
      delay: 2.0,
      subtitle: { text: '墨灵成群，它们开始互相靠近', inkType: 'zhu', hold: 3.5 },
    },

    // ──────────────────────────────────────────
    // 第四章：融合
    // ──────────────────────────────────────────
    {
      id: 'fusion_intro',
      delay: 1.0,
      subtitle: { text: '异灵相逢', inkType: 'xuan', hold: 2.0 },
    },
    {
      id: 'first_fusion',
      delay: 1.5,
      action: {
        type: 'fusion',
        spiritIndexA: 0,
        spiritIndexB: 1,
      },
      subtitle: { text: '化而为一', inkType: 'xuan', hold: 3.0 },
    },
    {
      id: 'fusion_result',
      delay: 2.0,
      subtitle: { text: '两灵相融，新灵诞生', inkType: 'xuan', hold: 3.0 },
    },

    // ──────────────────────────────────────────
    // 第五章：万象
    // ──────────────────────────────────────────
    {
      id: 'many_spirits_intro',
      delay: 1.0,
      subtitle: { text: '碧色如翠，墨灵更灵动', inkType: 'bi', hold: 2.5 },
    },
    {
      id: 'bi_strokes',
      delay: 0.3,
      action: {
        type: 'burst', // 快速连续画3条回路
        strokes: [
          { points: generateCircle(60, 250, 30, 14), inkType: 'bi' },
          { points: generateCircle(315, 450, 25, 12), inkType: 'bi' },
          { points: generateEllipse(187, 550, 60, 25, 18), inkType: 'bi' },
        ],
        interval: 0.8,
        drawDuration: 1.2,
      },
      subtitle: null,
    },
    {
      id: 'qing_unlock',
      delay: 1.5,
      subtitle: { text: '青出于蓝，沉静致远', inkType: 'qing', hold: 2.5 },
    },
    {
      id: 'qing_stroke',
      delay: 0.3,
      action: {
        type: 'stroke',
        points: generateCircle(187, 380, 55, 20),
        inkType: 'qing',
        drawDuration: 2.0,
      },
      subtitle: null,
    },

    // ──────────────────────────────────────────
    // 第六章：紫气东来
    // ──────────────────────────────────────────
    {
      id: 'zi_intro',
      delay: 2.0,
      subtitle: { text: '紫气东来', inkType: 'zi', hold: 2.5 },
    },
    {
      id: 'zi_stroke',
      delay: 0.3,
      action: {
        type: 'stroke',
        /** 5节点回路——紫墨（会诞生墨蛛★★★） */
        points: generatePolygon(187, 500, 40, 5),
        inkType: 'zi',
        drawDuration: 2.5,
      },
      subtitle: { text: '万灵可融', inkType: 'zi', hold: 2.5 },
    },
    {
      id: 'zi_fusion',
      delay: 1.0,
      action: {
        type: 'fusion',
        spiritIndexA: 0,
        spiritIndexB: 1,
      },
      subtitle: { text: '跨色融合，前所未见', inkType: 'zi', hold: 3.0 },
    },

    // ──────────────────────────────────────────
    // 第七章：金墨降世
    // ──────────────────────────────────────────
    {
      id: 'jin_intro',
      delay: 2.0,
      subtitle: { text: '金墨觉醒', inkType: 'jin', hold: 2.5 },
    },
    {
      id: 'jin_stroke',
      delay: 0.5,
      action: {
        type: 'stroke',
        /** 大回路（周长>500px）——金墨（会诞生墨凤★★★） */
        points: generateCircle(187, 350, 80, 30),
        inkType: 'jin',
        drawDuration: 3.0,
      },
      subtitle: { text: '传说中的墨灵，将应声而现', inkType: 'jin', hold: 3.0 },
    },
    {
      id: 'jin_nested_intro',
      delay: 2.0,
      subtitle: { text: '回路之内，再画回路', inkType: 'jin', hold: 2.5 },
    },
    {
      id: 'jin_nested_stroke',
      delay: 0.5,
      action: {
        type: 'stroke',
        /** 嵌套回路——金墨（回路在之前的金墨大回路内部，会诞生墨龙★★★★） */
        points: generateCircle(187, 350, 35, 16),
        inkType: 'jin',
        drawDuration: 2.0,
      },
      subtitle: null,
    },
    {
      id: 'molong_born',
      delay: 3.0,
      subtitle: { text: '墨龙', inkType: 'jin', hold: 5.0 },
    },

    // ──────────────────────────────────────────
    // 第八章：众生
    // ──────────────────────────────────────────
    {
      id: 'world_intro',
      delay: 2.0,
      subtitle: { text: '从一人执笔，到万灵汇聚', inkType: 'xuan', hold: 4.0 },
    },
    {
      id: 'world_burst',
      delay: 1.0,
      action: {
        type: 'burst',
        strokes: [
          { points: generateCircle(80, 280, 25, 12), inkType: 'xuan' },
          { points: generateCircle(295, 280, 25, 12), inkType: 'zhe' },
          { points: generateCircle(187, 200, 30, 14), inkType: 'zhu' },
          { points: generateCircle(60, 420, 20, 10), inkType: 'bi' },
          { points: generateCircle(315, 420, 20, 10), inkType: 'qing' },
          { points: generatePolygon(140, 520, 25, 5), inkType: 'zi' },
          { points: generateCircle(240, 520, 30, 14), inkType: 'jin' },
        ],
        interval: 0.5,
        drawDuration: 0.8,
      },
      subtitle: { text: '这便是墨脉', inkType: 'xuan', hold: 4.0 },
    },
    {
      id: 'philosophy_1',
      delay: 2.0,
      subtitle: { text: '一笔画去，是一人的修行', inkType: 'xuan', hold: 3.5 },
    },
    {
      id: 'philosophy_2',
      delay: 1.0,
      subtitle: { text: '回路交汇，是众生的相遇', inkType: 'zhu', hold: 3.5 },
    },
    {
      id: 'philosophy_3',
      delay: 1.0,
      subtitle: { text: '墨灵诞生，是因缘的化现', inkType: 'zi', hold: 3.5 },
    },
    {
      id: 'philosophy_4',
      delay: 1.0,
      subtitle: { text: '三千张宣纸，三千条墨脉', inkType: 'jin', hold: 3.5 },
    },

    // ──────────────────────────────────────────
    // 过渡：轮到你了
    // ──────────────────────────────────────────
    {
      id: 'transition',
      delay: 2.0,
      subtitle: { text: '现在，轮到你了', inkType: 'xuan', hold: 5.0 },
    },
    {
      id: 'hint',
      delay: 2.0,
      subtitle: { text: '画一个圈，首尾相连', inkType: 'xuan', hold: 6.0 },
    },
    // 用户画第一笔后，序章自然结束
  ],
};

// ──────────────────────────────────────────
// 辅助函数：生成预设路径点
// ──────────────────────────────────────────

/** 生成圆形回路点 */
function generateCircle(cx, cy, r, numPoints) {
  const points = [];
  for (let i = 0; i <= numPoints; i++) {
    const angle = (i / numPoints) * Math.PI * 2;
    points.push({
      x: Math.round(cx + Math.cos(angle) * r),
      y: Math.round(cy + Math.sin(angle) * r),
    });
  }
  return points;
}

/** 生成椭圆回路点 */
function generateEllipse(cx, cy, rx, ry, numPoints) {
  const points = [];
  for (let i = 0; i <= numPoints; i++) {
    const angle = (i / numPoints) * Math.PI * 2;
    points.push({
      x: Math.round(cx + Math.cos(angle) * rx),
      y: Math.round(cy + Math.sin(angle) * ry),
    });
  }
  return points;
}

/** 生成正多边形回路点 */
function generatePolygon(cx, cy, r, sides) {
  const points = [];
  for (let i = 0; i <= sides; i++) {
    const angle = (i / sides) * Math.PI * 2 - Math.PI / 2;
    points.push({
      x: Math.round(cx + Math.cos(angle) * r),
      y: Math.round(cy + Math.sin(angle) * r),
    });
  }
  return points;
}
```

---

## 五、PrologueScene 完整实现方案

### 5.1 类结构

```js
// src/scenes/PrologueScene.js

import { Scene } from '../core/Scene.js';
import { store } from '../store.js';
import { config } from '../config.js';
import { EVENTS, INK_TYPES, INK_CONFIG } from '../constants.js';
import { StrokeManager } from '../entities/StrokeManager.js';
import { ConnectionDetector } from '../systems/ConnectionDetector.js';
import { LoopDetector } from '../systems/LoopDetector.js';
import { SpiritManager } from '../entities/SpiritManager.js';
import { NarrativeRenderer } from '../systems/NarrativeRenderer.js';
import { InkRenderer } from '../effects/InkRenderer.js';
import { eventBus } from '../eventBus.js';
import { PROLOGUE_SCRIPT } from '../data/prologue-script.js';

export class PrologueScene extends Scene {
  enter() {
    super.enter();

    // ─── 核心系统（与 PlayScene 相同） ───
    this._strokeMgr = new StrokeManager();
    this._connDetector = new ConnectionDetector();
    this._loopDetector = new LoopDetector();
    this._spiritMgr = new SpiritManager();
    this._narrativeRenderer = new NarrativeRenderer();
    this._inkRenderer = new InkRenderer();

    // ─── 序章状态 ───
    this._prologueTime = 0;
    this._scriptIndex = 0;
    this._isRunning = true;
    this._autoStrokePoints = null;  // 当前正在自动绘制的点
    this._autoStrokeInkType = 'xuan';

    // ─── 宣纸纹理 ───
    this._generatePaperTexture();

    // ─── 注册事件监听（与 PlayScene 相同） ───
    this._registerListeners();

    // ─── 开始播放脚本 ───
    this._playScript();
  }

  // ... (update, render, _playScript, _autoStroke, _runDetection 等方法见下文)
}
```

### 5.2 脚本播放引擎

```js
async _playScript() {
  const steps = PROLOGUE_SCRIPT.steps;

  for (let i = 0; i < steps.length; i++) {
    if (!this._isRunning) break; // 用户提前介入

    const step = steps[i];

    // 等待延迟
    if (step.delay > 0) {
      await this._wait(step.delay);
    }

    // 显示字幕
    if (step.subtitle) {
      this._narrativeRenderer.trigger(
        step.subtitle.text,
        step.subtitle.inkType,
        step.subtitle.hold
      );
    }

    // 执行操作
    if (step.action) {
      await this._executeAction(step.action);
    }
  }

  // 脚本播完，进入等待用户输入状态
  this._scriptIndex = steps.length;
  // 此时 _isRunning 仍为 true，update() 中会检测用户输入
}
```

### 5.3 操作执行器

```js
async _executeAction(action) {
  switch (action.type) {
    case 'stroke':
      await this._autoStroke(
        action.points,
        action.inkType,
        action.drawDuration
      );
      break;

    case 'fusion':
      await this._autoFusion(action.spiritIndexA, action.spiritIndexB);
      break;

    case 'burst':
      // 快速连续画多条回路
      for (const s of action.strokes) {
        await this._autoStroke(s.points, s.inkType, action.drawDuration || 1.0);
        await this._wait(action.interval || 0.5);
      }
      break;
  }
}
```

### 5.4 update() 和 render()

```js
update(dt) {
  this._prologueTime += dt;

  // 更新所有系统
  this._strokeMgr.update(dt);
  this._spiritMgr.update(dt);
  this._narrativeRenderer.update(dt);

  // 渲染自动笔画的中间状态
  if (this._autoStrokePoints && this._autoStrokePoints.length > 1) {
    // 笔画正在绘制中，不需要额外操作
    // render() 中会渲染这些点
  }

  // ─── 用户介入检测 ───
  if (this._scriptIndex >= PROLOGUE_SCRIPT.steps.length) {
    // 脚本已播完，等待用户画第一笔
    if (this.input.justPressed) {
      this._transitionToFreePlay();
      return;
    }
  } else {
    // 脚本播放中，用户点击跳过
    if (this.input.justPressed) {
      this._skipToEnd();
    }
  }
}

render(ctx) {
  const { width, height } = this.game;

  // 1. 宣纸背景
  if (this._paperCanvas) {
    ctx.drawImage(this._paperCanvas, 0, 0);
  } else {
    ctx.fillStyle = config.canvas.bgColor;
    ctx.fillRect(0, 0, width, height);
  }

  // 2. 笔画（已完成的）
  this._inkRenderer.render(ctx, this._strokeMgr.getStrokes(), width, height);

  // 3. 正在自动绘制的笔画（实时笔迹）
  if (this._autoStrokePoints && this._autoStrokePoints.length > 1) {
    this._inkRenderer.renderStrokePreview(
      ctx,
      this._autoStrokePoints,
      this._autoStrokeInkType
    );
  }

  // 4. 墨灵
  this._spiritMgr.render(ctx);

  // 5. 字幕
  this._narrativeRenderer.render(ctx, width, height);
}
```

### 5.5 过渡到自由游玩

```js
_transitionToFreePlay() {
  this._isRunning = false;
  // 清理定时器
  if (this._autoStrokeTimer) clearInterval(this._autoStrokeTimer);

  // 保存序章中生成的叙事进度
  const spiritCount = this._spiritMgr._spirits.length;
  store.commitNarrativeProgress(spiritCount, {}, []);

  // 切换到 PlayScene（不清理画布数据，保持视觉连续性）
  import('./PlayScene.js').then(({ PlayScene }) => {
    this.game.sceneManager.change(PlayScene);
  });
}

_skipToEnd() {
  // 跳过剩余脚本，直接进入等待用户输入状态
  this._isRunning = false;
  if (this._autoStrokeTimer) clearInterval(this._autoStrokeTimer);
  this._scriptIndex = PROLOGUE_SCRIPT.steps.length;
  this._narrativeRenderer.trigger('现在，轮到你了', 'xuan', 5.0);
}
```

### 5.6 宣纸纹理生成

与 MenuScene 相同的 `_generatePaperTexture()` 方法，直接复制。

---

## 六、字幕文案汇总（脱离代码可独立使用）

以下文案是墨脉创世传说的完整文本，同时可用于：

- **抖音短视频字幕**（录屏直接用）
- **公众号文章正文**（配合截图）
- **品牌故事页**（个人主页上的项目介绍）

### 起笔

> 有人于宣纸前落笔。
> 笔走龙蛇，首尾相连。
> 经脉方成。
> 经脉交汇之处，灵体自生。

### 回路

> 一脉既成，再起一脉。
> 灵气交融，万物渐显。
> 三脉汇聚。
> 三灵齐聚，墨脉已初具气象。

### 墨色觉醒

> 墨色渐丰。
> 大地之色，赭墨初成。
> 朱砂入墨，灵性觉醒。
> 墨灵成群，它们开始互相靠近。

### 融合

> 异灵相逢。
> 化而为一。
> 两灵相融，新灵诞生。

### 万象

> 碧色如翠，墨灵更灵动。
> 青出于蓝，沉静致远。
> 紫气东来。
> 万灵可融。
> 跨色融合，前所未见。
> 金墨觉醒。
> 传说中的墨灵，将应声而现。
> 回路之内，再画回路。
> 墨龙。

### 众生

> 从一人执笔，到万灵汇聚。
> 这便是墨脉。
> 一笔画去，是一人的修行。
> 回路交汇，是众生的相遇。
> 墨灵诞生，是因缘的化现。
> 三千张宣纸，三千条墨脉。

### 过渡

> 现在，轮到你了。
> 画一个圈，首尾相连。

---

## 七、实现检查清单

完成以下所有项即为完成：

- [ ] 创建 `src/data/prologue-script.js`（脚本数据+辅助函数）
- [ ] 创建 `src/scenes/PrologueScene.js`（完整场景类）
- [ ] 在 `MenuScene.js` 中：当 `gamesPlayed === 0` 时首页直接进入序章（替代模式选择）；否则在模式列表中增加"墨脉序章"卡片
- [ ] 序章中的自动笔画有**实时笔迹渲染**（不是瞬间出现，而是像有人在画一样逐渐展开）
- [ ] 序章中的回路检测、墨灵诞生、融合、墨色解锁都走**真实游戏逻辑**（不是假动画）
- [ ] 字幕使用 NarrativeRenderer 的 trigger() 方法，复用现有的淡入淡出动画
- [ ] 脚本播完后画面静止，显示"现在，轮到你了"，等待用户输入
- [ ] 用户画第一笔后无缝过渡到自由模式（不清空画布）
- [ ] 脚本播放中用户点击可跳过（直接进入等待状态）
- [ ] 在手机（375×812视口）上测试序章全流程，确认约120秒播完
- [ ] 录制序章全程视频，确认可直出为抖音短视频素材
