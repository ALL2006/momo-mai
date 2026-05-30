# Session 016-C 完成 — 叙事里程碑+墨脉长卷+存档体系+模式选择合并

## 完成时间
2026-05-30

## 完成内容

### 计划③④⑤合并执行（全部完成）

#### 1. store.js 改造
- 扩展 `narrative` 字段：milestoneLog/fusionCountTotal/maxRarityEver/discoveredAllTime/sGradeCount/perSpiritCounts
- 新增 `scrollData` 字段：currentRun（本局段落）/ totalSegments（跨局汇总）
- 新增 `saves` + `activeSaveId` 多存档支持
- 完整向后兼容旧存档（所有新字段都有默认值检查）
- 新增方法：checkAndRecordMilestone/isMilestoneAchieved/addScrollSegment/commitNarrativeProgress增强/createSave/loadSave/deleteSave/saveToActiveSlot等

#### 2. 叙事里程碑系统（计划④）
- constants.js 新增 MILESTONES 常量表（18个里程碑定义）
- PlayScene 中回路闭合后检查墨灵数量/稀有度/墨龙特殊里程碑
- PlayScene 中融合后检查融合次数里程碑
- 触发时通过 NarrativeRenderer 显示 ✦ 前缀金色文字
- store.narrative.milestoneLog 持久化，刷新不丢失
- EndScene 展示本局新达成的里程碑列表

#### 3. 墨脉长卷系统（计划③）
- 新增 InkScroll.js（5种标记类型：回路墨点/墨灵标记/融合标记/稀有纹章/墨色解锁）
- PlayScene 每次操作写入 store.scrollData.currentRun
- EndScene 长卷展开动画（从右向左+边缘金色发光+评级装饰）
- 跨局长卷拼接（每局保存到 totalSegments，保留最近50局）
- MenuScene 底部展示跨局墨脉旅程

#### 4. 存档体系（计划⑤）
- 新增 SaveManager.js（创建/加载/删除/自动命名/摘要）
- store.js 支持多存档切换
- 自动命名规则（万灵之卷/龙吟之卷/化灵之卷等10级）
- MenuScene 右下角"画卷档案"按钮+存档面板（卡片列表）
- 游戏结束时自动保存+提示

#### 5. 模式选择（016-B合并）
- config.js 新增 modeConfig（自由/挑战/禅修三种模式）
- 新增 FixedPlayScene/ZenScene/ChallengeScene + ChallengeManager
- MenuScene 模式选择面板（卡片列表+选中动画+汇聚过渡）

## 改动文件清单

| 文件 | 操作 | 说明 |
|------|------|------|
| src/store.js | 重大改造 | +459行，里程碑+长卷+多存档 |
| src/constants.js | 追加 | +35行，MILESTONES常量表 |
| src/effects/InkScroll.js | 新增 | +260行，墨脉长卷渲染系统 |
| src/systems/SaveManager.js | 新增 | +100行，存档管理器 |
| src/scenes/PlayScene.js | 改造 | +94行，里程碑检查+长卷写入+融合累计 |
| src/scenes/EndScene.js | 重写 | +243行，长卷+里程碑+自动保存+时间线重构 |
| src/scenes/MenuScene.js | 改造 | +345行，档案按钮+长卷+存档面板+模式选择(016-B) |
| src/config.js | 追加 | +60行，modeConfig(016-B) |
| src/scenes/FixedPlayScene.js | 新增 | (016-B) |
| src/scenes/ZenScene.js | 新增 | (016-B) |
| src/scenes/ChallengeScene.js | 新增 | (016-B) |
| src/systems/ChallengeManager.js | 新增 | (016-B) |

## 发现问题

1. InkScroll._renderScrollBg 中使用 getImageData 做噪点，在高DPR下可能略慢——但因为只渲染一次展开动画，实际无影响
2. EndScene 时间线紧密（4.6秒内12个阶段），可能在低端设备上堆积渲染——暂无问题

## 验收检查

- [x] store.js 支持叙事里程碑+长卷数据+多存档
- [x] 里程碑系统正确触发并持久化
- [x] 长卷数据在 PlayScene 中写入，EndScene 中展示
- [x] 存档可创建/加载/删除
- [x] 刷新页面数据不丢失
- [x] 构建成功（37 modules, 19.93s）
- [x] git push 完成
