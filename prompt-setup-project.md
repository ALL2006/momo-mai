# 任务：搭建黑客松项目完整工程化体系

## ⚠️ 路径声明（必须遵守）

**项目根路径：`E:\douyin-ai-hackathon-2026\`**

所有文件操作必须使用这个路径。**严禁使用 `douyin-ai-hackathon-2025` 或任何其他路径。** mkdir、Write、Read 等所有操作一律以 `E:\douyin-ai-hackathon-2026\` 为根。如果你在任何操作中写入了 `2025`，立即修正为 `2026`。

## 背景

你正在为「抖音AI创变者·全国联赛 山西站（晋客松）」搭建项目工程。这是一个2.5天极限开发、全程AI辅助的黑客松比赛。

比赛已开始（2026年5月29日14:40），项目路径：`E:\douyin-ai-hackathon-2026\`

该路径下已有：
- `docs/competition-rules.md` — 完整赛规

## 第一步：读取赛规

读取 `E:\douyin-ai-hackathon-2026\docs\competition-rules.md`，理解技术硬性约束（8MB ZIP、纯离线、禁止网络请求等）。

## 第二步：创建项目目录结构

在 `E:\douyin-ai-hackathon-2026\` 下创建以下完整目录结构：

```
E:\douyin-ai-hackathon-2026\
├── CLAUDE.md                    ← AI宪法（下面有完整内容）
├── .ai/
│   ├── STATUS.md                ← 进度地图
│   └── sessions/                ← 会话文件目录（先建空目录）
├── index.html                   ← 入口HTML（先建骨架）
├── package.json                 ← Vite + 依赖管理
├── vite.config.js               ← 构建配置（输出到dist/）
├── .gitignore
├── src/
│   ├── main.js                  ← 启动入口
│   ├── config.js                ← 所有可调参数集中管理
│   ├── constants.js             ← 事件名/状态枚举/提示文案
│   ├── eventBus.js              ← 模块间解耦通信
│   ├── tween.js                 ← 补间动画工具
│   ├── store.js                 ← 集中状态（分数/关卡/设置）
│   ├── _templates/              ← 模块蓝图
│   │   ├── _template-scene.js
│   │   ├── _template-entity.js
│   │   ├── _template-ui.js
│   │   └── _template-effect.js
│   ├── core/                    ← 引擎层
│   │   ├── Game.js              ← 游戏循环 + 生命周期
│   │   ├── Scene.js             ← 场景基类（enter/update/render/exit）
│   │   ├── SceneManager.js      ← 场景栈管理
│   │   ├── InputManager.js      ← 触摸/点击抽象
│   │   ├── AudioManager.js      ← 音效管理
│   │   └── AssetLoader.js       ← 资源预加载
│   ├── scenes/                  ← 业务场景（继承Scene基类）
│   │   ├── BootScene.js         ← 加载屏
│   │   ├── MenuScene.js         ← 开始菜单
│   │   ├── PlayScene.js         ← 主玩法
│   │   └── EndScene.js          ← 结算
│   ├── entities/                ← 游戏对象
│   ├── ui/                      ← UI组件（按钮/弹窗/Toast/计分板）
│   ├── effects/                 ← 视觉特效（粒子/震动/闪烁）
│   ├── utils/
│   │   ├── canvas.js            ← 画布适配/DPR
│   │   ├── math.js              ← 数学工具
│   │   └── storage.js           ← localStorage封装
│   └── styles/
│       └── main.css
├── public/
│   └── assets/
│       ├── images/
│       ├── audio/
│       └── data/
├── docs/
│   └── competition-rules.md     ← 已有
└── README.md                    ← 项目说明
```

## 第三步：写入 CLAUDE.md

将以下完整内容写入 `E:\douyin-ai-hackathon-2026\CLAUDE.md`：

```markdown
# 抖音AI创变者·山西站黑客松作品

## 作品定位
**墨脉** — 水墨风格互动画布。你画的每一笔墨都是活的经脉，能量在经脉中流动，当经脉闭合形成回路，墨灵从画中诞生。在宣纸上画经脉，让墨活过来。

完整产品设计见 `docs/momo-product-foundation.md`

## 技术栈
- **纯离线HTML5 Canvas**（单文件或多文件，ZIP ≤ 8MB）
- **构建工具**：Vite（开发时HMR，构建输出静态文件到dist/）
- **无后端、无API调用、无网络请求**
- 运行在抖音APP WebView内（移动端竖屏）

## 硬性约束（不可违反）
1. **ZIP ≤ 8MB**，入口 `index.html` 在根目录
2. **纯离线运行**：禁止 fetch / XMLHttpRequest / WebSocket / 外部CDN
3. **禁止外部跳转**：无 <a> 标签、无 window.location
4. **移动端自适应**：竖屏优先，不能出现横向滚动条
5. **try-catch 错误处理**：出错显示"哎呀，出错了，请重启试试吧~"
6. **数据存储**：只能用 localStorage
7. **内容合规**：无违法/侵权/不良内容

## 核心架构原则
1. **60fps Canvas渲染**：requestAnimationFrame，不用setInterval
2. **场景驱动**：所有页面都是Scene（BootScene→MenuScene→PlayScene→EndScene）
3. **事件解耦**：模块间通过eventBus通信，不直接调用
4. **配置集中**：所有可调参数在 config.js，AI调参只改这一个文件
5. **文件头注释规范**：每个文件顶部必须有标准化的 @module/@exports/@dependencies/@status 注释

## 项目结构
```
src/
├── main.js                 # 启动入口
├── config.js               # 所有可调参数
├── constants.js            # 事件名/状态枚举
├── eventBus.js             # 事件总线
├── tween.js                # 补间动画
├── store.js                # 集中状态
├── _templates/             # 模块蓝图（AI创建新模块时先读模板）
├── core/                   # 引擎层（Game/Scene/Input/Audio/Asset）
├── scenes/                 # 业务场景
├── entities/               # 游戏对象
├── ui/                     # UI组件
├── effects/                # 视觉特效
├── utils/                  # 工具函数
└── styles/                 # CSS
public/assets/              # 静态资源（图片/音频/数据）
```

## 开发规则

### ⚠️ 文档驱动原则（最重要 — 每轮必做）

每轮AI会话结束后，必须按顺序做以下4件事：

1. **写 `.ai/sessions/{N}-done.md`** — 本轮完成记录（完成/未完成/发现问题/改动文件清单）
2. **更新 `.ai/STATUS.md`** — 把新完成的内容标记为已完成，更新完成度
3. **生成 `.ai/sessions/{N+1}-xxx.md`** — 下一轮启动提示词（⚠️ 漏了这个等于接力断了！）
4. **判断标准：如果下一个AI读了旧文档会做错事，就必须更新CLAUDE.md或STATUS.md**

⚠️ **强制规则：AI在done.md末尾必须自己判断下一步做什么，写出下一轮的具体任务描述（Part 1/2/3）。下一个AI是你的分身，你要让它拿到就能干。不要列ABC方向让用户选，直接决定。**

### 代码规则
- Canvas操作只用 requestAnimationFrame
- 事件监听器在Scene.exit()时必须移除
- 注释用中文（评委是中国人）
- 颜色值统一HEX或RGBA，不混用
- 每个文件顶部必须有标准化注释头：
  ```js
  /**
   * @module PlayScene
   * @description 主玩法场景
   * @exports PlayScene
   * @dependencies SceneManager, EventBus, InputManager
   * @status scaffold    ← scaffold | partial | complete
   */
  ```

### 提交相关
- `npm run dev` 开发（HMR热更新）
- `npm run build` 构建到 dist/
- `npm run zip` 构建+打包为 submit.zip
- 提交时裁剪：只留 dist/ 内容，删 src/、docs/、.ai/、scripts/、node_modules/
- 海报截止：5.30（周六）17:30
- 作品硬性截止：5.31（周日）12:00

## 提交清单
- [ ] 海报（40cm×50cm，5.30 17:30截止）
- [ ] 项目说明文档（飞书文档链接）
- [ ] Demo演示视频
- [ ] 互动空间作品二维码（抖音虚拟创作平台）

## 关键链接
| 名称 | 链接 |
|------|------|
| 赛事指南 | https://rcnsc6ukcciy.feishu.cn/wiki/G9PqwSviAiGXCCknzAHckKPEnVb |
| 队伍报名表 | https://rcnsc6ukcciy.feishu.cn/share/base/form/shrcnv0njnUWlWqlgqHf4bba4Zb |
| 虚拟创作平台加白 | https://bytedance.larkoffice.com/share/base/form/shrcnLwvovqfB2UN3XxJwpE54Rh |
| 海报提交 | https://bytedance.larkoffice.com/share/base/form/shrcnJ316a5d54Yx1kdps0Nl0Qh |
| 作品提交 | https://bytedance.larkoffice.com/share/base/form/shrcn1lDGrpMOnTnoESmSfTtC0b |
```

## 第四步：写入 STATUS.md

将以下内容写入 `E:\douyin-ai-hackathon-2026\.ai\STATUS.md`：

```markdown
# 项目状态 — 抖音AI创变者黑客松作品

> 每轮AI会话结束后更新此文件。新AI启动时先读本文件。
> 最后更新：2026-05-29（Session 000 — 项目初始化）

## 完成度：0%

```
项目骨架      ░░░░░░░░░░   0%  — 待搭建
Canvas引擎    ░░░░░░░░░░   0%  — 未开始
场景系统      ░░░░░░░░░░   0%  — 未开始
核心玩法      ░░░░░░░░░░   0%  — 未开始
交互系统      ░░░░░░░░░░   0%  — 未开始
视觉效果      ░░░░░░░░░░   0%  — 未开始
UI覆盖层      ░░░░░░░░░░   0%  — 未开始
音效          ░░░░░░░░░░   0%  — 未开始
性能优化      ░░░░░░░░░░   0%  — 未开始
提交打包      ░░░░░░░░░░   0%  — 未开始
```

## 已完成

（无 — 项目刚初始化）

## 未开始

- [ ] 确定创意方向（docs/game-flow.md）
- [ ] 搭建项目骨架（目录+CLAUDE.md+STATUS.md）
- [ ] 实现Canvas引擎（core/Game.js）
- [ ] 实现场景管理（core/Scene.js + SceneManager.js）
- [ ] 实现输入管理（core/InputManager.js）
- [ ] 实现主玩法逻辑（scenes/PlayScene.js）
- [ ] 视觉效果打磨（effects/）
- [ ] UI界面（ui/）
- [ ] 音效（core/AudioManager.js）
- [ ] 性能优化
- [ ] 构建打包测试
- [ ] 抖音虚拟创作平台上传

## 已知问题

（无）

## 下一步

- 确定创意方向
- 搭建项目骨架（本session执行）
```

## 第五步：写入其余配置文件

### package.json
```json
{
  "name": "douyin-ai-hackathon-2026",
  "version": "1.0.0",
  "private": true,
  "description": "抖音AI创变者·山西站互动空间参赛作品",
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview",
    "zip": "vite build && cd dist && zip -r ../submit.zip . && echo 'submit.zip ready'"
  },
  "devDependencies": {
    "vite": "^6"
  }
}
```

### vite.config.js
```js
import { defineConfig } from 'vite';

export default defineConfig({
  root: '.',
  publicDir: 'public',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    assetsInlineLimit: 0,
    cssCodeSplit: false,
    minify: 'terser',
    rollupOptions: {
      output: {
        manualChunks: undefined,
        entryFileNames: 'js/app.js',
        chunkFileNames: 'js/[name].js',
        assetFileNames: (assetInfo) => {
          const ext = assetInfo.name.split('.').pop();
          if (/css/.test(ext)) return 'css/style.css';
          if (/(png|jpg|svg|gif|webp)/.test(ext)) return 'assets/images/[name].[ext]';
          if (/(mp3|wav|ogg)/.test(ext)) return 'assets/audio/[name].[ext]';
          return 'assets/[name].[ext]';
        }
      }
    }
  },
  server: {
    host: true,
    port: 3000
  }
});
```

### .gitignore
```
node_modules/
dist/
submit.zip
.DS_Store
*.log
```

### index.html
```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <meta name="format-detection" content="telephone=no" />
  <title>互动空间</title>
</head>
<body>
  <div id="app">
    <canvas id="game-canvas"></canvas>
  </div>
  <script type="module" src="/src/main.js"></script>
</body>
</html>
```

## 第六步：写入模板文件

在 `src/_templates/` 下创建4个模板文件，每个都包含标准化文件头注释 + 骨架代码。AI创建新模块时先读对应模板再填内容。

### _template-scene.js
```js
/**
 * @module {SceneName}
 * @description {场景描述}
 * @exports {SceneName}
 * @dependencies Scene, EventBus
 * @status scaffold
 */

import { Scene } from '../core/Scene.js';

export class {SceneName} extends Scene {
  /** 进入场景 */
  enter() {
    // 初始化资源、绑定事件
  }

  /** 每帧更新
   * @param {number} dt - 距上一帧的秒数
   * @param {InputManager} input - 输入状态
   */
  update(dt, input) {
    // 游戏逻辑
  }

  /** 渲染
   * @param {CanvasRenderingContext2D} ctx
   */
  render(ctx) {
    // 绘制逻辑
  }

  /** 暂停 */
  pause() {}

  /** 恢复 */
  resume() {}

  /** 退出场景 */
  exit() {
    // 清理资源、解绑事件
  }
}
```

### _template-entity.js
```js
/**
 * @module {EntityName}
 * @description {游戏对象描述}
 * @exports {EntityName}
 * @dependencies EventBus
 * @status scaffold
 */

export class {EntityName} {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.alive = true;
  }

  update(dt) {
    // 运动逻辑
  }

  render(ctx) {
    // 绘制逻辑
  }

  destroy() {
    this.alive = false;
  }
}
```

### _template-ui.js
```js
/**
 * @module {UIName}
 * @description {UI组件描述}
 * @exports {UIName}
 * @dependencies EventBus
 * @status scaffold
 */

export class {UIName} {
  constructor() {
    this.visible = false;
  }

  show() { this.visible = true; }
  hide() { this.visible = false; }

  update(dt) {}

  render(ctx) {
    if (!this.visible) return;
    // 绘制UI
  }
}
```

### _template-effect.js
```js
/**
 * @module {EffectName}
 * @description {特效描述}
 * @exports {EffectName}
 * @dependencies
 * @status scaffold
 */

export class {EffectName} {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.alive = true;
    this.elapsed = 0;
    this.duration = 1.0; // 秒
  }

  update(dt) {
    this.elapsed += dt;
    if (this.elapsed >= this.duration) {
      this.alive = false;
    }
  }

  render(ctx) {
    const progress = this.elapsed / this.duration;
    // 绘制特效（progress 0→1）
  }
}
```

## 第七步：写入 README.md

```markdown
# 抖音AI创变者·山西站黑客松作品

抖音AI创变者·全国联赛 山西站（晋客松）互动空间赛道

## 开发

```bash
npm install
npm run dev      # 开发服务器 http://localhost:3000
npm run build    # 构建到 dist/
npm run zip      # 构建+打包 submit.zip
```

## 约束

- ZIP ≤ 8MB，纯离线，禁止网络请求
- 入口 dist/index.html
- 运行在抖音APP WebView

## AI工程

- `CLAUDE.md` — AI根指令
- `.ai/STATUS.md` — 进度追踪
- `.ai/sessions/` — 会话记录
```

## 第八步：安装依赖

```bash
cd E:\douyin-ai-hackathon-2026
npm install
```

## 第九步：验证

1. 确认目录结构完整
2. 确认 `npm run dev` 能启动（页面空白但无报错）
3. 确认 `.ai/sessions/` 目录存在
4. 确认 CLAUDE.md 和 STATUS.md 内容正确

## 完成后必须做的事

1. 写 `.ai/sessions/001-init-project.md`（本session的启动提示词，内容就是本文档）
2. 写 `.ai/sessions/001-done.md`（记录你完成了什么）
3. 更新 `.ai/STATUS.md`（项目骨架标记为完成）
4. 写 `.ai/sessions/002-next-task.md`（下一轮任务：AI自己判断下一步应该做什么——应该是"确定创意方向+实现Canvas引擎核心循环"）
