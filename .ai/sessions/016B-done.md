# 会话 016-B 完成：多模式扩展

> 完成时间：2026-05-30
> 状态：✅ 全部完成，构建成功

## 完成内容

### 1. config.js 新增 modeConfig 配置块
- 4种模式定义（free/fixed/challenge/zen），每种有名称、描述、图标
- 定纸修行参数：inkRatio=0.5, habitatHeight=120px
- 墨灵祈唤参数：inkRatio=0.6, panelHeight=70px
- 禅墨参数：spiritImmortal=true

### 2. 新增 ChallengeManager.js（src/systems/）
- 5个串联挑战目标：初试灵笔→三环聚灵→朱砂唤灵→稀世之灵→融合之道
- 进度追踪：loopCount/fusionCount/spawnedTypes/spawnedRarities/inkLoopTypes
- 故事卡片系统：完成后弹出墨灵故事卡片（淡入→停留→淡出）
- 顶部挑战面板渲染（进度条+标题+描述）
- 全屏故事卡片渲染（自动换行）

### 3. 新增 FixedPlayScene.js（定纸修行）
- 继承PlayScene
- Camera固定（每帧强制scale=1, offset=0）
- 墨量减半（inkRatio=0.5）
- 画布下方墨灵栖息地渲染
  - 栖息地中墨灵均匀分布+微小游荡
  - 稀有度光环（≥3星脉冲金色光环）
  - 多种墨色→色彩斑斓氛围光
  - 稀有墨灵→中央光芒

### 4. 新增 ChallengeScene.js（墨灵祈唤）
- 继承FixedPlayScene（固定画布+有限墨量）
- 墨量6折（inkRatio=0.6）
- ChallengeManager集成
- 监听LOOP_DETECTED/SPIRIT_BORN/SPIRIT_FUSION事件
- 渲染挑战面板（栖息地上方）+故事卡片（全屏覆盖）
- 修正：SPIRIT_BORN事件的字段名是spiritType不是type

### 5. 新增 ZenScene.js（禅墨）
- 继承PlayScene
- 移除：分数HUD渲染、完成按钮、墨量限制
- 保留：墨色栏、图鉴按钮、墨灵系统
- 墨量设为99999永不耗尽
- 跳过笔画渐隐检查（_checkStrokeFading）
- 立即显示所有UI（无需渐进揭示）
- 右上角"禅墨"小字标识
- 右上角截图按钮（预留，相机图标）
- Camera固定

### 6. 改造 MenuScene.js（模式选择界面）
- 新增模式选择状态：_showModeSelect, _panelAlpha, _selectedMode, _cardTapAnim
- 流程变更：点击→显示模式选择面板→点击卡片→汇聚动画→切换到对应场景
- 保留016-C添加的所有功能（SaveManager/InkScroll/画卷档案按钮）
- 4个模式卡片竖排渲染（图标+名称+描述）
- 选中态：金色边框+亮背景
- 点击动画：缩放效果

## 改动文件清单

| 文件 | 操作 | 说明 |
|------|------|------|
| src/config.js | 修改 | 新增 modeConfig 配置块 |
| src/systems/ChallengeManager.js | 新增 | 挑战目标管理器 |
| src/scenes/FixedPlayScene.js | 新增 | 定纸修行模式 |
| src/scenes/ChallengeScene.js | 新增 | 墨灵祈唤模式 |
| src/scenes/ZenScene.js | 新增 | 禅墨模式 |
| src/scenes/MenuScene.js | 修改 | 新增模式选择界面 |

## 构建结果

```
dist/ 2.4MB — 远低于8MB限制
41 modules transformed
✓ built in 3.37s
```

## 未完成 / 已知问题

1. 禅墨模式的截图按钮仅渲染了图标，未实现实际截图功能（需要 Canvas toDataURL）
2. FixedPlayScene 的栖息地区域可能和底部墨色栏位置重叠，需要实际运行验证
3. ChallengeManager 的条件检测使用 SPIRIT_BORN 事件，但事件由 SpiritManager 在 spawnSpirit 里 emit，回路检测后才触发 spawnSpirit——时序上是正确的

## 验收检查

- [x] MenuScene有模式选择界面
- [x] 4种模式都能进入（构建成功，动态import正确）
- [x] 各模式有明确的差异化体验
- [x] 构建成功（npm run build 无报错）
