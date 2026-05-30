# 项目状态 — 墨脉 · 抖音AI创变者黑客松

> 每轮AI会话结束后更新此文件。新AI启动时先读本文件。
> 最后更新：2026-05-30（Session 021 — 深度分析+美化背景图集成+部署）

## 完成度：100%（产品建议全部完成）+ 叙事系统扩展 + 多模式扩展

```
项目骨架      ██████████ 100%  — 完成
Canvas引擎    ██████████ 100%  — 完成（Game循环+场景管理+输入管理+resize）
宣纸+墨迹     ██████████ 100%  — 完成（宣纸纹理+速度→粗细+平滑路径+呼吸波动+发光效果）
场景流转      ██████████ 100%  — 完成（Boot→Menu→Play→End→Play 完整闭环）
笔画管理+检测  ██████████ 100%  — 完成（StrokeManager+ConnectionDetector+LoopDetector+光晕）
气流动画      ██████████ 100%  — 完成（QiFlowEngine：光点沿回路流动+拖尾+发光）
四种墨切换     ██████████ 100%  — 完成（InkBar滑动切换+脉冲光晕+墨色名称动画）
墨灵系统      ██████████ 100%  — 完成（7种墨灵+图片渲染+去背景+行为差异化+融合系统）
墨灵交互      ██████████ 100%  — 完成（hitTest+react：弹跳缩放+发光闪烁+连锁反应）
粒子爆发      ██████████ 100%  — 完成（ParticleBurst：8~12粒子散射+衰减+发光+对象池优化）
音效系统      ██████████ 100%  — 完成（AudioManager：OscillatorNode生成3种音效+延迟初始化）
UI覆盖层      ██████████ 100%  — 完成（图鉴按钮+完成按钮+墨色栏+分数HUD）
结算场景      ██████████ 100%  — 完成（EndScene：评级徽章+墨脉长卷+里程碑+自动保存）
性能优化      ██████████ 100%  — 完成（离屏Canvas缓存笔画+对象池+呼吸参数化）
提交打包      ██████████ 100%  — 完成（terser+相对路径+ZIP+零fetch+7张墨灵PNG）
飘字特效      ██████████ 100%  — 完成（FloatText：实际得分金色上飘+淡入淡出+缩放+发光）
图鉴面板      ██████████ 100%  — 完成（GuideScene：7种墨灵图鉴+已发现/未发现+push/pop流转）
笔画特效      ██████████ 100%  — 完成（起笔墨滴+溅射3点+收笔渐隐+发光效果）
墨灵分布+行为 ██████████ 100%  — 完成（全局扩散+排斥力+探索行为+活跃度提升）
诞生飞入动画  ██████████ 100%  — 完成（回路边缘smoothstep飞入中心）
稀有度视觉    ██████████ 100%  — 完成（★★光环+★★★脉冲+★★★★粒子环绕+glowBlur差异化）
画布缩放平移  ██████████ 100%  — 完成（Camera类+双指pinch+三层渲染+坐标转换）
积分评级系统  ██████████ 100%  — 完成（回路得分×稀有度倍率+分数HUD+评级S/A/B/C/D）
墨灵融合      ██████████ 100%  — 完成（碰撞融合+稀有度升级+金色光环动画+2秒冷却）
墨色切换创新  ██████████ 100%  — 完成（滑动切换+墨色名称动画+脉冲光晕）
叙事里程碑    ██████████ 100%  — 完成（MILESTONES常量表+跨局持久化+✦前缀叙事+EndScene展示）
墨脉长卷      ██████████ 100%  — 完成（InkScroll可视化+5种标记+展开动画+跨局拼接）
存档体系      ██████████ 100%  — 完成（SaveManager+最多5存档+自动命名+画卷档案面板）
模式选择      ██████████ 100%  — 完成（4模式卡片+选择面板+汇聚过渡→对应场景）
定纸修行      ██████████ 100%  — 完成（FixedPlayScene+Camera固定+墨量减半+墨灵栖息地）
墨灵祈唤      ██████████ 100%  — 完成（ChallengeScene+ChallengeManager+5串联目标+故事卡片）
禅墨模式      ██████████ 100%  — 完成（ZenScene+无分数+无墨量+笔画永存+截图预留）
```

## 产品建议完成状态（13/13 全部完成）

| # | 建议 | 优先级 | 状态 |
|---|------|--------|------|
| 1 | 笔画路径平滑 | 高 | ✅ Session 012 |
| 2 | 长时间卡顿修复 | 高 | ✅ Session 012 |
| 3 | 墨灵融合生成新角色 | 高 | ✅ Session 013 |
| 4 | 线条渐隐消失 | 高 | ✅ Session 012 |
| 5 | 关卡+积分系统 | 高 | ✅ Session 013 |
| 6 | 墨线动态效果 | 中 | ✅ Session 013（笔画发光） |
| 7 | 物理碰撞 | 中 | ⏭ 跳过（复杂度过高风险大） |
| 8 | 数据看板美化 | 中 | ✅ Session 013（评级徽章+详细统计） |
| 9 | 墨灵流动感 | 高 | ✅ Session 012 |
| 10 | 墨灵点击连锁反应 | 高 | ✅ Session 012 |
| 11 | 气流光点重设计 | 高 | ✅ Session 012 |
| 12 | 压感模拟 | 高 | ✅ Session 012 |
| 13 | 墨色切换创新 | 高 | ✅ Session 013（滑动+名称动画） |

## 已完成

（保留所有历史完成记录，新增 Session 016-B）

- [x] **多模式扩展**（Session 016-B）
  - [x] config.js新增modeConfig配置块（4模式定义+各模式参数）
  - [x] ChallengeManager挑战目标管理器（5串联目标+故事卡片+进度追踪）
  - [x] FixedPlayScene定纸修行模式（Camera固定+墨量减半+墨灵栖息地）
  - [x] ChallengeScene墨灵祈唤模式（继承FixedPlayScene+ChallengeManager集成）
  - [x] ZenScene禅墨模式（无分数+无墨量+笔画永存+截图预留）
  - [x] MenuScene模式选择界面（4卡片竖排+点击动画+汇聚过渡→对应场景）
  - [x] 保留016-C的所有功能（SaveManager/InkScroll/画卷档案）

- [x] **叙事里程碑系统**（Session 016-C）
  - [x] MILESTONES常量表：墨灵数量(9级)/融合次数(3级)/稀有度首次(3级)/特殊里程碑
  - [x] store.narrative扩展：milestoneLog/fusionCountTotal/maxRarityEver/discoveredAllTime/sGradeCount/perSpiritCounts
  - [x] PlayScene中回路闭合+融合后检查里程碑
  - [x] 跨局累计数据持久化（刷新不丢失）
  - [x] 里程碑触发时通过NarrativeRenderer显示✦前缀金色文字
  - [x] EndScene展示本局新达成的里程碑列表
- [x] **墨脉长卷系统**（Session 016-C）
  - [x] InkScroll.js：5种标记类型（回路墨点/墨灵标记/融合标记/稀有纹章/墨色解锁）
  - [x] PlayScene中每次操作写入长卷数据到store.scrollData.currentRun
  - [x] EndScene中长卷展开动画（从右向左展开+边缘发光）
  - [x] 跨局长卷拼接：每局保存到scrollData.totalSegments（保留最近50局）
  - [x] MenuScene底部展示跨局墨脉旅程长卷
- [x] **存档体系**（Session 016-C）
  - [x] SaveManager.js：创建/加载/删除/自动命名/摘要
  - [x] store.js多存档支持（saves列表+activeSaveId）
  - [x] 最多5个存档限制
  - [x] 自动命名规则（根据内容特征：万灵之卷/龙吟之卷/化灵之卷等）
  - [x] MenuScene右下角画卷档案按钮+存档面板
  - [x] 游戏结束时自动保存提示
- [x] **模式选择系统**（Session 016-B，合并提交）
  - [x] config.modeConfig：自由/挑战/禅修三种模式
  - [x] FixedPlayScene/ZenScene/ChallengeScene + ChallengeManager
  - [x] MenuScene模式选择面板（卡片列表+选中动画+汇聚过渡）
- [x] **墨灵融合系统**（Session 013）
  - [x] 融合检测：两墨灵距离<22px且不在born阶段时触发
  - [x] 融合规则：max(稀有度A, 稢有度B)+1，上限★★★★
  - [x] 融合动画：金色双层扩散光环+中心闪光（0.6秒）
  - [x] 2秒冷却防止连续融合
  - [x] ★★★★不参与融合（已最顶级）
- [x] **积分评级系统**（Session 013）
  - [x] 回路得分：基础分10 × 稀有度倍率(1/3/8/20)
  - [x] 融合奖励：25分
  - [x] PlayScene顶部金色分数HUD（半透明胶囊背景）
  - [x] 飘字显示实际得分而非固定"+1"
  - [x] 评级系统：S(≥150)/A(≥80)/B(≥40)/C(≥15)/D
- [x] **墨色切换创新**（Session 013）
  - [x] 底部墨栏支持左右滑动切换（>25px滑动距离）
  - [x] 切换时显示墨色名称动画（上浮淡出）
  - [x] 选中按钮脉冲发光光晕（sin波动）
  - [x] 保留原有点击切换（双模式）
- [x] **EndScene增强**（Session 013）
  - [x] 评级徽章（彩色圆形+字母，带发光）
  - [x] 总分金色大字显示
  - [x] 游戏时长统计（M:SS格式）
  - [x] 发现种类统计（N/7）
  - [x] 按钮位置自适应统计项数量
  - [x] 无分数时显示副标题
  - [x] "再画一幅"重置分数
- [x] **笔画发光效果**（Session 013）
  - [x] 当前笔画(breathing=true)添加shadowBlur=4微弱发光
  - [x] 缓存笔画无发光（不影响性能）

## 未开始

- [ ] **比赛提交** — 海报(40cm×50cm)、飞书项目说明文档、Demo视频（非代码交付物）

## 已知问题

1. ~~InputManager坐标乘DPR导致偏移~~ → **已修复**（Session 002）
2. ~~图片路径404~~ → **已修复**（Session 010：绝对路径→相对路径）
3. ~~图片矩形边框~~ → **已修复**（Session 010：ctx.clip()圆形裁剪）
4. ~~去背景后Canvas回退圆圈~~ → **已修复**（Session 010：Canvas无.complete属性兼容）
5. ~~墨灵扎堆不散开~~ → **已修复**（Session 011：wander不回原点+排斥力+探索行为）
6. ~~缩放后区域无法画笔画~~ → **已修复**（Session 011：缓存3倍扩大+原点偏移）
7. 宣纸纹理噪点在截图/录屏中不太明显（真实体验肉眼可见）
8. Playwright模拟鼠标速度均匀，线条粗细变化需真实触摸体现

## 关键架构决策（新增）

| 决策 | 原因 |
|------|------|
| 融合触发距离22px | 两个墨灵碰撞半径之和约24px，22px确保视觉重叠时触发 |
| 融合冷却2秒 | 防止连续融合导致墨灵数量快速减少 |
| ★★★★不参与融合 | 最顶级墨灵不应被消耗，保持收藏价值 |
| 积分倍率{1:1,2:3,3:8,4:20} | 指数级增长激励玩家追求稀有墨灵 |
| 融合奖励25分（固定） | 不随稀有度变化，简化计算 |
| 滑动切换阈值25px | 移动端手指精度约10px，25px足够区分滑动和点击 |
| 墨色名称动画1秒淡出 | 足够阅读，不遮挡画布 |
| 笔画发光shadowBlur=4 | 微弱发光不影响性能，缓存笔画无发光 |
| 物理碰撞跳过 | 需要修改笔画缓存系统，风险大，时间紧迫 |
| EndScene自适应布局 | 按钮位置根据统计项数量动态计算，避免溢出 |
| store.resetRun()在新局开始时 | EndScene→PlayScene时清零分数+清空本局长卷，保留bestScore |
| 里程碑ID字符串唯一 | store.isMilestoneAchieved(id)通过milestoneLog.some(m => m.id === id)判断 |
| 长卷段落类型5种 | loop/spirit/fusion/rare/inkUnlock对应不同视觉标记 |
| 跨局长卷保留最近50局 | 避免localStorage过大，50局约50×10=500个段落 |
| 存档最多5个 | 每个约5KB，总计25KB，localStorage 5MB绰绰有余 |
| 存档自动命名优先级 | 万灵>化境>龙吟>化灵>百灵>封神>融灵>灵涌>墨灵>初墨 |
| commitNarrativeProgress在enter时调用 | EndScene.enter时立即持久化跨局数据，确保刷新不丢失 |
| 里程碑叙事用✦前缀 | 区别于普通叙事提示，金色调强化成就感 |

## 部署工作流（Session 017 建立）

| 步骤 | 命令 |
|------|------|
| 本地构建 | `npm run build` |
| 推送构建产物 | `cd dist && git init && git add -A && git commit -m "deploy: xxx" && git branch -M deploy && git push -f origin deploy` |
| 服务器拉取 | `sudo rm -rf /var/www/momo/* && cd /var/www/momo && git clone -b deploy --single-branch <repo> tmp && cp -r tmp/* . && rm -rf tmp && sudo chown -R www-data:www-data .` |
| 线上地址 | https://www.masyun.site/momo/ |
| 打包提交 | `npm run zip` → submit.zip (1.56MB) |

## Session 019 审计修复记录

### 已修复（10个）
| # | 严重度 | 文件 | 修复 |
|---|--------|------|------|
| 1 | P0 | EndScene.js:186 | "再画一幅"跳MenuScene（原跳PlayScene） |
| 2 | P1 | SpiritManager.js:575 | ★★★★融合 `&&` → `||` |
| 3 | P1 | SpiritManager.js | sessionDiscoveredTypes Set只增不减 |
| 4 | P1 | SpiritManager.js:1429 | getDiscoveredTypes从Set读 |
| 5 | P1 | BootScene.js | exit清理setTimeout |
| 6 | P1 | QiFlowEngine.js | 环形缓冲区零GC |
| 7 | P1 | PlayScene.js:914 | _calcWidths缓存复用 |
| 8 | P2 | Game.js:65 | dt防负值 |
| 9 | P2 | EndScene.js:334 | hex颜色兼容 |
| 10 | P2 | PlayScene.js:621 | score默认0 |

### 未修复（有意跳过）
- P1 shadowBlur热路径优化(3处) → **已修复（Session 020）**
- P2/P3 防御性编码+体验优化 ~34处 → 不影响功能

## Session 021 美化图集成记录

### 新增文件
| # | 文件 | 用途 |
|---|------|------|
| 1 | src/utils/bgImage.js | 背景图加载+绘制工具（loadBgImage + drawBgImage） |
| 2 | docs/beautification-plan.md | 美化方案计划文档 |

### 集成17张美化背景图
| # | 图片 | 场景 |
|---|------|------|
| 1 | bg-end-dark.jpg | EndScene 夜间水墨山水 |
| 2 | bg-story-card.jpg | ChallengeManager 古卷故事卡 |
| 3 | bg-menu-paper.jpg | MenuScene 宣纸叠加 |
| 4 | bg-guide-panel.jpg | GuideScene 暗色丝绸面板 |
| 5-8 | badge-rating-*.jpg | EndScene S/A/B/C评级印章 |
| 9 | bg-challenge-bar.jpg | ChallengeManager 卷轴条 |
| 10 | bg-mode-card.jpg | MenuScene 竹兰纹模式卡片 |
| 11 | bg-archive.jpg | MenuScene 古籍档案面板 |
| 12 | bg-spirit-scroll.jpg | GuideScene 墨灵卷轴 |
| 13 | fx-realm-glow.jpg | 通用金光特效 |
| 14 | bg-dark-overlay.jpg | 通用暗色遮罩 |
| 15 | bg-inkbar.jpg | InkBar 砚台纹理 |
| 16 | bg-stats-card.jpg | EndScene 统计卡片 |

### 改动文件
- `src/scenes/EndScene.js` — 夜间山水背景+评级印章+金色光环
- `src/scenes/MenuScene.js` — 宣纸叠加+古籍面板+竹兰纹卡片
- `src/scenes/GuideScene.js` — 暗色丝绸面板+水墨晕染遮罩
- `src/systems/ChallengeManager.js` — 古卷故事卡+卷轴条
- `src/ui/InkBar.js` — 砚台纹理背景

## Session 020 修复记录

### 已修复（3处 shadowBlur 热路径优化）
| # | 位置 | 优化方式 |
|---|------|----------|
| 1 | ParticleBurst.js render() | 分批渲染：发光批+高光批，2N次save/restore→2次 |
| 2 | SpiritManager.js ★★★★轨道粒子 | shadowBlur/shadowColor/fillStyle提到循环外，3×→1× |
| 3 | PlayScene.js _renderStroke() | 发光覆盖层（合并路径单次fill），~100次shadowBlur→1次 |

## 提交状态

- ✅ submit.zip (1.6MB) 就绪
- ✅ 服务器 https://www.masyun.site/momo/ 已部署（含17张美化图）
- ✅ 源码 main 分支已 push（ee6b4cc）
- ⏳ 海报 5.30 17:30 截止
- ⏳ 作品 5.31 12:00 截止

## 下一步

→ Session 022：等待用户指定（项目已100%完工+部署）
→ 比赛非代码交付物：海报+飞书文档+Demo视频
→ 作品硬性截止：5.31（明天）12:00
