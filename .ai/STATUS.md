# 项目状态 — 墨脉 · 抖音AI创变者黑客松

> 每轮AI会话结束后更新此文件。新AI启动时先读本文件。
> 最后更新：2026-05-30（Session 010 — 7种墨灵完整系统+图片渲染+图鉴重写）

## 完成度：98%

```
项目骨架      ██████████ 100%  — 完成
Canvas引擎    ██████████ 100%  — 完成（Game循环+场景管理+输入管理+resize）
宣纸+墨迹     ██████████ 100%  — 完成（宣纸纹理+速度→粗细+平滑路径+呼吸波动）
场景流转      ██████████ 100%  — 完成（Boot→Menu→Play→End→Play 完整闭环）
笔画管理+检测  ██████████ 100%  — 完成（StrokeManager+ConnectionDetector+LoopDetector+光晕）
气流动画      ██████████ 100%  — 完成（QiFlowEngine：光点沿回路流动+拖尾+发光）
四种墨切换     ██████████ 100%  — 完成（InkBar底部墨色栏+差异化呼吸参数+金墨锁定）
墨灵系统      ██████████ 100%  — 完成（7种墨灵类型判定+图片渲染+去背景+行为差异化+金墨解锁）
墨灵交互      ██████████ 100%  — 完成（hitTest+react：弹跳缩放+发光闪烁）
粒子爆发      ██████████ 100%  — 完成（ParticleBurst：8~12粒子散射+衰减+发光+对象池优化）
音效系统      ██████████ 100%  — 完成（AudioManager：OscillatorNode生成3种音效+延迟初始化）
UI覆盖层      ██████████ 100%  — 完成（图鉴按钮+完成按钮+墨色栏）
结算场景      ██████████ 100%  — 完成（EndScene：暗色宣纸+统计展示+再画一幅按钮）
性能优化      ██████████ 100%  — 完成（离屏Canvas缓存笔画+对象池+呼吸参数化）
提交打包      ██████████ 100%  — 完成（terser+相对路径+821KB ZIP+零fetch+7张墨灵PNG）
飘字特效      ██████████ 100%  — 完成（FloatText：+1金色上飘+淡入淡出+缩放+发光）
图鉴面板      ██████████ 100%  — 完成（GuideScene：7种墨灵图鉴+已发现/未发现+push/pop流转）
笔画特效      ██████████ 100%  — 完成（起笔墨滴+溅射3点+收笔渐隐）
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
- [x] **宣纸纹理+墨迹渲染**（Session 002）
- [x] store.js / tween.js / utils/math.js / utils/storage.js — scaffold完成
- [x] **笔画管理+端点检测+回路检测**（Session 003）
- [x] **气流动画 QiFlowEngine**（Session 004）
- [x] **四种墨切换 + 底部墨色栏**（Session 005）
- [x] **墨灵系统 SpiritManager**（Session 006）
- [x] **墨灵交互 + 粒子爆发 + 音效系统**（Session 007）
- [x] **图鉴按钮 + EndScene + 性能优化 + 构建打包**（Session 008）
- [x] **飘字特效 + 图鉴面板 + 笔画特效 + 构建验证**（Session 009）
- [x] **7种墨灵完整系统 + 图片渲染 + 图鉴重写**（Session 010）
  - [x] SPIRIT_TYPES/SPIRIT_CONFIG/SPIRIT_ORDER 枚举配置
  - [x] determineSpiritType 类型判定（周长/宽高比/节点数/射线法嵌套检测）
  - [x] 7种墨灵图片PNG预加载 + 圆形clip裁剪 + 自动去背景（四角采样+羽化）
  - [x] fallback代码绘制（7种不同形状）
  - [x] 行为差异化（wanderSpeed/wanderMaxDist/floatAmp/floatFreq 各类型不同）
  - [x] 图鉴面板重写：7种墨灵+已发现亮色/未发现灰色剪影
  - [x] PlayScene传回路数据用于嵌套检测
  - [x] store新增spiritTypeDistribution/discoveredTypes
  - [x] 图片从2048×2048压缩到256×256（sharp，~100KB/张）
  - [x] 部署到 https://www.masyun.site/momo/

## 未开始

- [ ] **比赛提交** — 海报(40cm×50cm)、飞书项目说明文档、Demo视频（非代码交付物）

## 已知问题

1. ~~InputManager坐标乘DPR导致偏移~~ → **已修复**（Session 002）
2. ~~图片路径404~~ → **已修复**（Session 010：绝对路径→相对路径）
3. ~~图片矩形边框~~ → **已修复**（Session 010：ctx.clip()圆形裁剪）
4. ~~去背景后Canvas回退圆圈~~ → **已修复**（Session 010：Canvas无.complete属性兼容）
5. 宣纸纹理噪点在截图/录屏中不太明显（真实体验肉眼可见）
6. Playwright模拟鼠标速度均匀，线条粗细变化需真实触摸体现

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
| 气流光点用归一化进度 | 回路形状任意，归一化后速度一致 |
| 气流拖尾记录历史位置 | 比反向计算更准确，自动适应帧率波动 |
| 光点上限50 | 回路数×3，50个覆盖15+回路，不卡顿 |
| InkBar在update()中最先处理 | 确保墨栏点击被消费，阻止笔画穿透 |
| 墨色差异化用config.inkVariants | 不同墨色呼吸效果独立可调 |
| 金墨锁定在InkBar内部管理 | unlockJin()由外部墨灵系统调用，解耦 |
| Spirit作为内部类不导出 | 生命周期由SpiritManager统一管理 |
| idle→wander概率用(1-p)^dt | 帧率无关的概率转换 |
| wander结束瞬移回home | 保持简单 |
| unlockJinCallback通过setter注入 | SpiritManager不依赖InkBar，完全解耦 |
| 回路中心取节点坐标平均值 | 简单高效 |
| born膨胀用easeOutBack过冲 | 诞生"弹出"生命感 |
| hitTest从后往前+1.5倍碰撞半径 | 包含浮动偏移，放大碰撞区域 |
| AudioContext延迟到首次触摸初始化 | 避免浏览器autoplay政策拦截 |
| 诞生音延迟100ms | 与闭合音错开 |
| 音效纯OscillatorNode生成 | 零音频文件依赖，ZIP体积最小 |
| 缓存笔画不含呼吸 | 性能核心收益 |
| 增量缓存（只渲染新增笔画） | 避免全量重绘 |
| 粒子池MAX=60 | 覆盖5次爆发(12/次) |
| vite base='./' | ZIP内资源路径必须是相对路径 |
| modulePreload:false | 移除Vite注入的fetch调用，满足离线约束 |
| 墨灵类型用优先级判定（非查表） | 多条件交叉时清晰无歧义 |
| 嵌套检测用射线法(point-in-polygon) | 简单高效，判断中心点是否在已有回路内 |
| 图片路径用'./'相对路径 | 兼容子路径部署（/momo/） |
| 图片圆形clip裁剪 | 隐藏矩形边框，只显示圆形内墨灵 |
| 自动去背景（四角采样+阈值+羽化） | AI生成PNG有实心背景，运行时像素处理去掉 |
| Canvas元素检测用complete===undefined | 去背景后存Canvas无.complete属性，需兼容 |

## 下一步

→ 比赛提交（海报+飞书文档+Demo视频）——非代码交付物
