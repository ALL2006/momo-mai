# 项目状态 — 墨脉 · 抖音AI创变者黑客松

> 每轮AI会话结束后更新此文件。新AI启动时先读本文件。
> 最后更新：2026-05-30（Session 008 — 图鉴按钮+EndScene+性能优化+构建打包）

## 完成度：85%

```
项目骨架      ██████████ 100%  — 完成
Canvas引擎    ██████████ 100%  — 完成（Game循环+场景管理+输入管理+resize）
宣纸+墨迹     ██████████ 100%  — 完成（宣纸纹理+速度→粗细+平滑路径+呼吸波动）
场景流转      ██████████ 100%  — 完成（Boot→Menu→Play→End→Play 完整闭环）
笔画管理+检测  ██████████ 100%  — 完成（StrokeManager+ConnectionDetector+LoopDetector+光晕）
气流动画      ██████████ 100%  — 完成（QiFlowEngine：光点沿回路流动+拖尾+发光）
四种墨切换     ██████████ 100%  — 完成（InkBar底部墨色栏+差异化呼吸参数+金墨锁定）
墨灵系统      ██████████ 100%  — 完成（SpiritManager：born→idle→wander状态机+呼吸浮动漫游+金墨解锁）
墨灵交互      ██████████ 100%  — 完成（hitTest+react：弹跳缩放+发光闪烁）
粒子爆发      ██████████ 100%  — 完成（ParticleBurst：8~12粒子散射+衰减+发光+对象池优化）
音效系统      ██████████ 100%  — 完成（AudioManager：OscillatorNode生成3种音效+延迟初始化）
UI覆盖层      ██████████ 100%  — 完成（图鉴按钮+完成按钮+墨色栏）
结算场景      ██████████ 100%  — 完成（EndScene：暗色宣纸+统计展示+再画一幅按钮）
性能优化      ██████████ 100%  — 完成（离屏Canvas缓存笔画+对象池+呼吸参数化）
提交打包      ██████████ 100%  — 完成（terser+相对路径+15KB ZIP）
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
- [x] **墨灵系统 SpiritManager**（Session 006）
  - [x] SpiritManager.js — 墨灵管理器（spawn/update/render/getSpiritCount/clear）
  - [x] 墨灵数据模型（x/y/homeX/homeY/radius/inkType/phase/age/angle/breathPhase）
  - [x] 行为状态机：born(1s膨胀淡入) → idle(sin浮动+呼吸+概率转wander) → wander(15px/s漫游)
  - [x] 渲染：发光圆形+墨色+白色高光+shadowBlur外发光+呼吸缩放
  - [x] 墨灵>=3自动解锁金墨（callback注入InkBar.unlockJin）
  - [x] config.js 新增 spirit 配置块（15个参数）
  - [x] PlayScene 完整集成（LOOP_DETECTED→spawnSpirit+update+render层5+exit清理）
- [x] **墨灵交互 + 粒子爆发 + 音效系统**（Session 007）
  - [x] SpiritManager.hitTest(x, y, globalTime) — 渲染位置+1.5倍碰撞半径，从后往前检测
  - [x] SpiritManager.react(spirit, globalTime) — 触发欢喜反应
  - [x] _reactScale() — 三段式弹跳：1.0→1.3→0.9→1.0（0.4秒）
  - [x] _reactGlow() — 正弦脉冲：glowBlur 10→20→10（0.4秒）
  - [x] Spirit数据新增：reacting / reactStart
  - [x] ParticleBurst.js — 8~12粒子散射+透明度衰减+半径缩小+发光圆点渲染
  - [x] AudioManager.js — Web Audio API骨架（延迟初始化+autoplay政策处理）
  - [x] playLoopClose() — triangle波200→150Hz，0.3秒
  - [x] playSpiritBorn() — sine波800Hz，0.2秒
  - [x] playSpiritTap() — 双音叠加600+900Hz，0.15秒
  - [x] PlayScene集成：墨灵点击优先于笔画+粒子爆发+音效触发+exit清理
  - [x] config.js 新增 particle + audio 配置块
- [x] **图鉴按钮 + EndScene + 性能优化 + 构建打包**（Session 008）
  - [x] GuideButton.js — 右上角圆形按钮，书本图标，点击触发 GUIDE_OPEN 事件
  - [x] FinishButton.js — 左上角圆形按钮，✓图标，画≥1笔后淡入显示，点击触发结束
  - [x] EndScene.js — 完全重写为墨脉主题（暗色宣纸+统计展示+再画一幅按钮）
  - [x] store.js — 新增 stats 字段 + setStats() 方法
  - [x] constants.js — 新增 GUIDE_OPEN / GAME_END 事件
  - [x] config.js — 新增 guideButton / finishButton / endScene 配置块
  - [x] PlayScene 离屏Canvas笔画缓存（增量更新+静态渲染+resize全量重建）
  - [x] ParticleBurst 对象池优化（预分配60+inactive标记+零splice）
  - [x] _renderStroke breathing 参数化（缓存模式跳过呼吸计算）
  - [x] vite.config.js base:'./'（ZIP内相对路径）
  - [x] terser 安装 + vite build 0error 0warning
  - [x] submit.zip 15KB << 8MB 限制

## 未开始

- [ ] **图鉴面板 GuideScene** — 显示已收集的墨灵列表（只做基础框架即可）
- [ ] **视觉打磨** — 墨灵诞生飘字、笔画起笔/收笔特效
- [ ] **比赛提交** — 海报(40cm×50cm)、飞书项目说明文档、Demo视频

## 已知问题

1. ~~InputManager坐标乘DPR导致偏移~~ → **已修复**（Session 002）
2. 宣纸纹理噪点在截图/录屏中不太明显（真实体验肉眼可见）
3. Playwright模拟鼠标速度均匀，线条粗细变化需真实触摸体现
4. ~~terser未安装~~ → **已安装**（Session 008）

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
| Spirit作为内部类不导出 | 生命周期由SpiritManager统一管理，外部不直接操作 |
| idle→wander概率用(1-p)^dt | 帧率无关的概率转换，60fps和30fps体验一致 |
| wander结束瞬移回home | 保持简单，后续可加缓动过渡 |
| unlockJinCallback通过setter注入 | SpiritManager不依赖InkBar，完全解耦 |
| 回路中心取节点坐标平均值 | 简单高效，对三角形/四边形效果良好 |
| born膨胀用easeOutBack过冲 | 给诞生"弹出"生命感，比线性增长更有灵气 |
| hitTest从后往前遍历 | 后渲染的墨灵在视觉上层，优先命中符合直觉 |
| hitTest用渲染位置+1.5倍碰撞半径 | 包含浮动偏移，放大碰撞区域让点击更容易 |
| reacting在render()中处理 | render已有globalTime，不需要在update中额外传参 |
| AudioContext延迟到首次触摸初始化 | 避免浏览器autoplay政策拦截 |
| 诞生音延迟100ms播放 | 与闭合音错开，避免叠加刺耳 |
| 音效纯OscillatorNode生成 | 零音频文件依赖，ZIP体积最小 |
| 完成按钮左上角+图鉴按钮右上角 | 对称布局，视觉平衡 |
| 完成按钮≥1笔才显示 | 防止误触，引导玩家先画再结束 |
| 缓存笔画不含呼吸 | 性能核心收益，呼吸在已完成笔画上视觉影响微小 |
| 增量缓存（只渲染新增笔画） | 避免全量重绘，笔画越多收益越大 |
| 粒子池MAX=60 | 覆盖5次爆发(12/次)，极少耗尽 |
| EndScene暗色宣纸噪点6 | 暗背景下噪点更明显，降低强度保持含蓄 |
| store.stats 兼容旧存档 | _load()中检测缺失字段补默认值 |
| vite base='./' | ZIP内资源路径必须是相对路径 |

## 下一步

→ 见 `.ai/sessions/009-polish-submit.md`
