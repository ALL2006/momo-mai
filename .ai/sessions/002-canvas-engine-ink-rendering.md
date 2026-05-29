# Session 002 — 墨脉 Canvas 引擎 + 墨迹渲染

日期：2026-05-29
前置阅读：CLAUDE.md → docs/momo-product-foundation.md → 本文档

---

## ⚠️ 强制规则

每轮AI在完成代码后必须做：
1. 写 `.ai/sessions/{N}-done.md`
2. 更新 `.ai/STATUS.md`
3. 生成 `.ai/sessions/{N+1}-xxx.md`（含强制规则段）
4. 判断标准：下一个AI读了旧文档会做错事，就必须更新

---

## 作品当前状态

项目骨架已搭建（CLAUDE.md + Vite配置 + 目录结构 + 模板文件），但所有源码文件都是空的或只有骨架。需要实现核心引擎。

## 产品设计文档

读取 `docs/momo-product-foundation.md` 了解完整的游戏设计。

## ⚠️ 路径声明

**项目根路径：`E:\douyin-ai-hackathon-2026\`**
严禁使用 `douyin-ai-hackathon-2025` 或任何其他路径。

---

## 本轮任务

### Part 1：Canvas 引擎核心

实现 `src/core/` 下的引擎层，让游戏能跑起来：

1. **`src/core/Game.js`** — 游戏主循环
   - requestAnimationFrame 循环，计算 dt
   - 持有 SceneManager、InputManager 实例
   - try-catch 全局错误处理
   - 暴露 start() / destroy()

2. **`src/core/Scene.js`** — 场景基类
   - 生命周期：enter() → update(dt, input) → render(ctx) → pause() → resume() → exit()
   - 持有 game 引用

3. **`src/core/SceneManager.js`** — 场景栈管理
   - push(scene) / pop() / switch(scene)
   - 委托 update/render 到当前场景

4. **`src/core/InputManager.js`** — 触摸/鼠标输入
   - touchstart/touchmove/touchend 事件
   - mousedown/mousemove/mouseup 兼容桌面调试
   - 提供当前触摸点坐标 isDown/x/y/prevX/prevY/speed
   - bind() / unbind() 绑定解绑

5. **`src/main.js`** — 启动入口
   - 获取 canvas 元素，设置全屏
   - 处理 DPR（devicePixelRatio）
   - 创建 Game 实例并 start()
   - 窗口 resize 自适应

6. **`src/config.js`** — 配置常量
   - canvas 背景色（宣纸色：#f5f0e8）
   - DPR 上限
   - 默认笔画宽度范围
   - FPS 目标

7. **`src/constants.js`** — 事件名和枚举
   - STROKE_START / STROKE_MOVE / STROKE_END
   - LOOP_DETECTED / SPIRIT_BORN
   - INK_TYPES: { XUAN, ZHU, QING, JIN }

8. **`src/eventBus.js`** — 简单发布订阅
   - on(event, callback) / off(event, callback) / emit(event, data)

### Part 2：宣纸背景 + 墨迹渲染

1. **宣纸背景**（在 PlayScene 的 render 中实现）
   - 用 Canvas 噪点生成宣纸纹理（不用图片，省空间）
   - 颜色底色 #f5f0e8，叠加随机微小色差模拟纸纹

2. **`src/scenes/PlayScene.js`** — 主画布场景
   - enter() 时初始化宣纸背景
   - update() 中处理输入事件，收集笔画点
   - render() 中绘制宣纸背景 + 所有已有墨迹 + 当前正在画的墨迹

3. **墨迹渲染逻辑**（先写在 PlayScene 里，后续重构到 InkRenderer）
   - 记录触摸轨迹的点序列（含时间戳）
   - 根据两点间速度计算笔画宽度：速度快→细（2px），速度慢→粗（12px）
   - 用 quadraticCurveTo 平滑连接点
   - 墨迹颜色：默认玄墨 rgba(26,26,26,0.85)
   - 墨迹边缘有微弱的 sin 波动效果（呼吸感）

### Part 3：验证

1. `npm run dev` 启动开发服务器
2. 浏览器打开看到宣纸背景（浅黄带噪点纹理）
3. 鼠标/手指在画布上画线，能看到平滑的墨迹
4. 速度快的地方线细，速度慢的地方线粗
5. 无 console 报错，帧率稳定 60fps

---

## 不做的事情（本轮不做）

- ❌ 不做回路检测
- ❌ 不做气流动画
- ❌ 不做墨灵
- ❌ 不做四种墨切换
- ❌ 不做 MenuScene/BootScene
- ❌ 不做音效

## 约束

- 纯 Canvas 2D，不用第三方库
- 所有文件顶部加标准化注释头（@module/@description/@exports/@dependencies/@status）
- 注释用中文
- 代码简洁，不过度设计
