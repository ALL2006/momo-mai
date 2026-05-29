# 墨脉 — 让墨活过来

> 抖音AI创变者·全国联赛 山西站（晋客松）互动空间赛道参赛作品

一款水墨风格的互动画布。你画的每一笔墨都是活的经脉，能量在经脉中流动，当经脉闭合形成回路，墨灵从画中诞生。

**在宣纸上画经脉，让墨活过来。**

## 核心体验

### 画
手指在宣纸上滑动，墨迹跟随。速度快→细丝如游丝，速度慢→浓墨如泼墨。墨迹边缘微微波动，有呼吸感。光是画的过程本身就很爽。

### 连
墨迹即经脉。端点靠近自动连接，闭合回路触发光晕——气的循环开始。核心上头感：「差一笔就闭合了」——补上那一笔的瞬间爽感炸裂。

### 生
不同回路形状诞生不同墨灵。四种墨色（玄/朱/青/金）各有独特效果，墨灵沿经脉生活、互相影响，收集欲驱动不断尝试新形状。

## 技术实现

| 模块 | 说明 |
|------|------|
| Canvas引擎 | 60fps requestAnimationFrame 主循环，场景栈管理 |
| 宣纸渲染 | 离屏Canvas一次性生成——底色+像素噪点+纤维纹理三层叠加 |
| 墨迹引擎 | 圆+梯形填充法实现变宽度平滑路径，速度→粗细指数平滑映射，边缘sin呼吸波动 |
| 笔画管理 | 方向变化>45°自动提取拐点，每条笔画2~8个关键节点 |
| 端点检测 | 节点距离<20px自动连接，构建无向邻接图 |
| 回路检测 | DFS检测所有简单环（≥3节点），新环触发金色光晕特效 |

### 技术栈

- **纯 HTML5 Canvas** — 零依赖，纯 Canvas 2D API
- **Vite** — 开发时 HMR 热更新，构建输出静态文件
- **纯离线运行** — 无后端、无API调用、无网络请求
- **移动端竖屏** — 运行在抖音APP WebView 内

### 项目结构

```
src/
├── main.js                 # 启动入口
├── config.js               # 所有可调参数集中管理
├── constants.js            # 事件名/墨色枚举
├── eventBus.js             # 模块间解耦通信
├── tween.js                # 补间动画系统
├── store.js                # 集中状态管理
├── core/                   # 引擎层
│   ├── Game.js             # 60fps主循环
│   ├── Scene.js            # 场景基类（生命周期管理）
│   ├── SceneManager.js     # 场景栈（change/push/pop）
│   └── InputManager.js     # 触摸+鼠标统一输入
├── scenes/                 # 业务场景
│   ├── BootScene.js        # 加载屏
│   ├── MenuScene.js        # 主菜单
│   └── PlayScene.js        # 主画布（核心玩法）
├── entities/               # 游戏对象
│   └── StrokeManager.js    # 笔画数据+节点提取
├── systems/                # 系统逻辑
│   ├── ConnectionDetector.js  # 端点连接检测+邻接图
│   └── LoopDetector.js        # DFS回路检测
├── effects/                # 视觉特效
├── ui/                     # UI组件
├── utils/                  # 工具函数
└── styles/                 # CSS
```

## 开发

```bash
npm install
npm run dev      # 开发服务器 http://localhost:3000
npm run build    # 构建到 dist/
npm run zip      # 构建+打包 submit.zip（≤8MB）
```

## 提交约束

- ZIP ≤ 8MB，入口 `dist/index.html`
- 纯离线运行：禁止 fetch / XMLHttpRequest / WebSocket / 外部CDN
- 禁止外部跳转：无 `<a>` 标签、无 `window.location`
- 数据存储仅用 localStorage

## AI工程

本项目使用 Claude Code (AI) 进行开发，采用文档驱动的多轮会话接力模式：

- `CLAUDE.md` — AI开发宪法（架构规则+代码规范+提交规则）
- `.ai/STATUS.md` — 项目进度地图（每轮更新）
- `.ai/sessions/` — 每轮会话的完成记录和下一轮启动提示词

每轮AI完成后自动 commit + push，确保代码安全。
