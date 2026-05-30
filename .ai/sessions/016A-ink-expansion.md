# 会话 016-A：墨色+墨灵体系扩展

> 优先级：P0 基础（所有后续依赖此完成）
> 预计时长：1-2轮
> 可并行：❌ 必须先完成，其他会话依赖此

## 启动指令

先读 E:\douyin-ai-hackathon-2026\CLAUDE.md 和 E:\douyin-ai-hackathon-2026\.ai\STATUS.md，再读 E:\douyin-ai-hackathon-2026\.ai\plan-01-ink-expansion.md。

## 任务

按照 plan-01-ink-expansion.md 的设计，将墨色从4种扩展到7种，墨灵从7种扩展到15种。

## 关键改动文件

1. `E:\douyin-ai-hackathon-2026\src\constants.js` — INK_TYPES新增ZHE/BI/ZI, INK_CONFIG新增3种, SPIRIT_TYPES新增8种, SPIRIT_CONFIG新增8种, SPIRIT_ORDER更新为15种, NARRATIVE_PROMPTS新增6个解锁提示
2. `E:\douyin-ai-hackathon-2026\src\entities\SpiritManager.js` — 重写determineSpiritType()支持7墨15灵, 新增8种fallback绘制, 多级解锁_checkUnlocks()
3. `E:\douyin-ai-hackathon-2026\src\ui\InkBar.js` — 支持7个按钮(间距调整), 多级解锁逻辑
4. `E:\douyin-ai-hackathon-2026\src\config.js` — inkVariants新增赭/碧/紫, inkMeter.inkCostMultiplier新增, unlocks配置
5. `E:\douyin-ai-hackathon-2026\src\store.js` — narrative新增多级解锁追踪字段
6. `E:\douyin-ai-hackathon-2026\src\scenes\PlayScene.js` — 解锁回调从单一金墨改为多级解锁

## 注意事项

- 每种墨色的墨灵fallback形状必须有辨识度（不能都是圆形）
- 新增的PNG图片暂时不存在，用fallback绘制即可，不要报错
- 构建必须成功，npm run build 无报错
- ZIP < 8MB
- 每个文件顶部保持标准化注释头

## 验收标准

- npm run build 成功
- 7种墨色可正确显示（含锁定状态）
- 每种墨色至少2种墨灵按回路形状区分
- 15种墨灵全部有fallback绘制
- 解锁条件正确触发
