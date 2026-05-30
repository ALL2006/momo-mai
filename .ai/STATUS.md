# 项目状态 — 墨脉 · 抖音AI创变者黑客松

> 每轮AI会话结束后更新此文件。新AI启动时先读本文件。
> 最后更新：2026-05-30（Session 005 — 四种墨切换 + 底部墨色栏）

## 完成度：50%

```
项目骨架      ██████████ 100%  — 完成
Canvas引擎    ██████████ 100%  — 完成（Game循环+场景管理+输入管理+resize）
宣纸+墨迹     ██████████ 100%  — 完成（宣纸纹理+速度→粗细+平滑路径+呼吸波动）
场景流转      ██████░░░░  60%  — Boot/Menu/Play可用，EndScene未更新
笔画管理+检测  ██████████ 100%  — 完成（StrokeManager+ConnectionDetector+LoopDetector+光晕）
气流动画      ██████████ 100%  — 完成（QiFlowEngine：光点沿回路流动+拖尾+发光）
四种墨切换     ██████████ 100%  — 完成（InkBar底部墨色栏+差异化呼吸参数+金墨锁定）
UI覆盖层      ███░░░░░░░  30%  — 墨色栏完成，图鉴按钮/图鉴面板未开始
墨灵系统      ░░░░░░░░░░   0%  — 未开始
音效          ░░░░░░░░░░   0%  — 未开始
性能优化      ░░░░░░░░░░   0%  — 未开始
提交打包      ░░░░░░░░░░   0%  — 未开始
```

## 已完成

- [x] 目录结构搭建（src/core, src/scenes, src/entities, src/ui, src/effects, src/utils, src/styles, public/assets）
- [x] CLAUDE.md — AI宪法
- [x] .ai/STATUS.md — 进度地图
- [x] package.json / vite.config.js / .gitignore / index.html / README.md
- [x] 4个模板文件（_template-scene/entity/ui/effect.js）
- [x] npm install 完成
- [x] 产品设计文档 `docs/momo-product-foundation.md`
- [x] **Canvas引擎核心**（Session 002）
  - [x] Game.js — 60fps rAF循环、dt计算、try-catch、resize支持
  - [x] Scene.js — 完整生命周期（enter/update/render/pause/resume/exit）
  - [x] SceneManager.js — change/push/pop场景栈管理
  - [x] InputManager.js — touch+mouse统一、justPressed/Released、prevX/Y/speed、坐标修复
  - [x] config.js — 宣纸色/墨迹参数/DPR上限/调试开关
  - [x] constants.js — STROKE事件/INK_TYPES枚举/INK_CONFIG视觉
  - [x] eventBus.js — 发布/订阅
  - [x] main.js — 启动+resize防抖
  - [x] utils/canvas.js — DPR上限+setTransform
- [x] **宣纸纹理+墨迹渲染**（Session 002）
  - [x] PlayScene — 宣纸背景(底色+像素噪点+纤维线条) + 墨迹引擎(圆+梯形填充)
  - [x] 速度→宽度映射（快→细2px，慢→粗12px，指数平滑）
  - [x] 边缘sin呼吸波动效果
  - [x] BootScene/MenuScene — 墨脉主题配色
  - [x] main.css — 宣纸色背景
- [x] store.js / tween.js / utils/math.js / utils/storage.js — scaffold完成
- [x] **笔画管理+端点检测+回路检测**（Session 003）
  - [x] StrokeManager.js — 笔画数据管理 + 节点提取（方向变化>45°取拐点）
  - [x] ConnectionDetector.js — 端点距离<20px自动连接 + 无向邻接图
  - [x] LoopDetector.js — DFS检测简单环（长度>=3）+ 去重
  - [x] PlayScene集成 — 笔画完成→连接检测→回路检测→金色光晕0.8s淡出
  - [x] 连接虚线渲染（跨笔画端点间虚线）
  - [x] 回路光晕渲染（金色多边形填充+描边）
- [x] **气流动画 QiFlowEngine**（Session 004）
  - [x] QiFlowEngine.js — 光点沿回路节点链路匀速循环移动
  - [x] 拖尾效果：4个历史位置，透明度0.1→0.5渐变
  - [x] 发光效果：ctx.shadowBlur + 中心白色高亮
  - [x] 每回路3个光点均匀分布，速度60px/s
  - [x] 光点总数上限50，防性能问题
  - [x] PlayScene完整集成（事件监听+update+render+exit清理）
  - [x] config.js 新增 qi 配置块
- [x] **四种墨切换 + 底部墨色栏**（Session 005）
  - [x] InkBar.js — 底部4个圆形墨色按钮（玄/朱/青/金）
  - [x] 选中高亮（发光+微放大+白色边框）
  - [x] 金墨默认锁定（低透明度+锁图标，点击无反应）
  - [x] 点击切换触发 INK_CHANGED 事件
  - [x] 墨栏区域点击不穿透到画布绘制
  - [x] config.js 新增 inkVariants（每种墨色独立呼吸参数）+ inkBar 配置
  - [x] constants.js 新增 INK_CHANGED 事件
  - [x] PlayScene 完整集成（墨栏优先处理+同步墨色+最顶层渲染+resize/exit清理）

## 未开始

- [ ] **墨灵系统 SpiritManager** — 诞生逻辑+行为状态机+渲染
- [ ] **图鉴系统** — 图鉴按钮+GuideScene+图鉴面板
- [ ] **音效系统** — Web Audio API（回路闭合音+墨灵诞生音）
- [ ] **性能优化** — 对象池、离屏Canvas、帧率稳定
- [ ] **构建打包测试** — vite build + ZIP ≤ 8MB
- [ ] **EndScene** — 更新为墨脉主题或移除

## 已知问题

1. ~~InputManager坐标乘DPR导致偏移~~ → **已修复**（Session 002）
2. 宣纸纹理噪点在截图/录屏中不太明显（真实体验肉眼可见）
3. Playwright模拟鼠标速度均匀，线条粗细变化需真实触摸体现
4. terser未安装，需要 `npx vite build --minify false` 或安装terser

## 关键架构决策

| 决策 | 原因 |
|------|------|
| 墨迹用「圆+梯形」填充而非ctx.stroke() | 避免lineWidth切换产生接缝 |
| 速度映射用指数平滑(widthSmooth=0.35) | 防止宽度突变，模拟毛笔笔锋过渡 |
| 宣纸纹理离屏Canvas一次性生成 | 避免每帧重算噪点 |
| DPR上限3 | 避免超高分屏(4K手机)性能问题 |
| 坐标用CSS像素(clientX-rect.left) | ctx已被DPR scale，不需要额外缩放 |
| 节点提取用方向变化>45° | 拐点检测简单高效，单条笔画2~8个节点 |
| 连接距离阈值20px | 手机屏幕上手指精度约10px，20px给足够容错 |
| 环ID用排序后拼接 | 同一个环无论遍历方向得到相同ID |
| 每次笔画完成重新全量检测 | 笔画数<50时性能可接受，避免增量维护复杂度 |
| 气流光点用归一化进度 | 回路形状任意，归一化后速度一致；跨段插值O(1) |
| 气流拖尾记录历史位置 | 比反向计算更准确，自动适应帧率波动 |
| 光点上限50 | 回路数×3，50个覆盖15+回路，不卡顿 |
| InkBar在update()中最先处理 | 确保墨栏点击被消费，containsPoint()阻止笔画穿透 |
| 墨色差异化用config.inkVariants | 不同墨色呼吸效果独立可调，不改渲染核心逻辑 |
| 金墨锁定在InkBar内部管理 | unlockJin()方法由外部墨灵系统调用，解耦 |

## 下一步

→ 见 `.ai/sessions/006-xxx.md`
