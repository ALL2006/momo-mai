# 计划 ④：叙事记录所有操作

> 优先级：P1（可与计划③⑤合并执行）
> 预计改动文件：store.js, constants.js, NarrativeRenderer.js, PlayScene.js, EndScene.js

## 目标

将叙事系统从"只在首次触发"扩展为"记录所有里程碑"。每个里程碑不是冷冰冰的数字，而是一段故事文字。刷新页面不丢失。

## 叙事里程碑设计

### 墨灵数量里程碑

| 累计数 | 叙事文字 | 级别 |
|--------|----------|------|
| 1 | "第一只墨灵从墨迹中苏醒" | 首次 |
| 3 | "墨灵渐成气候，你的笔触已有了灵性" | 小事 |
| 10 | "十灵齐聚，墨脉在你的笔下流淌" | 小事 |
| 25 | "你的笔已能唤醒远方的墨灵" | 中事 |
| 50 | "墨脉如河，灵气涌动不息" | 中事 |
| 100 | "百灵齐聚，宣纸已成一方墨境" | 大事 |
| 500 | "五百灵聚，你的名字已传入墨脉传说" | 大事 |
| 1000 | "千灵万化，你已是传说中的墨师" | 大事 |
| 5000 | "五千灵归一，天地间的墨灵都知晓你的名号" | 传说 |

### 墨灵种类里程碑

| 条件 | 叙事文字 |
|------|----------|
| 首次发现每种墨灵 | "你与{墨灵名}初次相遇" |
| 集齐★所有墨灵 | "低阶墨灵已尽归你笔下" |
| 集齐★★所有墨灵 | "中等灵兽皆已臣服" |
| 集齐★★★所有墨灵 | "高等灵兽也向你低首" |
| 全图鉴(15/15) | "万灵归位，你是真正的墨脉之主" |

### 特殊操作里程碑

| 条件 | 叙事文字 |
|------|----------|
| 首次融合 | "两灵相融，新灵诞生" |
| 10次融合 | "你已掌握融合之道" |
| 50次融合 | "融合大师，百灵合一" |
| 首次生成每种稀有度墨灵 | "你首次唤醒了{稀有度}墨灵" |
| 累计10只墨龙 | "十龙聚首，千年难遇的奇景" |
| 单局S级评价 | "一局封神，墨脉贯通" |
| 累计3次S级 | "墨神降临，三度化境大成" |

### 墨色解锁里程碑

| 条件 | 叙事文字 |
|------|----------|
| 解锁赭墨 | "大地之色，赭墨初成" |
| 解锁朱墨 | "朱砂入墨，灵性觉醒" |
| 解锁碧墨 | "碧色如翠，墨灵更灵动" |
| 解锁青墨 | "青出于蓝，沉静致远" |
| 解锁紫墨 | "紫气东来，万灵可融" |
| 解锁金墨 | "金墨觉醒，传说中的墨灵将现" |

## 需要改动的文件

### 1. store.js
- narrative字段扩展：
  ```js
  narrative: {
    // 已有
    firstLoopEver: true,
    firstFusionEver: true,
    // 新增
    milestoneLog: [],        // 所有已触发的里程碑 [{id, text, time}]
    spiritCountTotal: 0,     // 跨局累计墨灵总数
    fusionCountTotal: 0,     // 跨局累计融合次数
    maxRarityEver: 0,        // 历史最高稀有度
    discoveredAllTime: [],   // 跨局累计发现的墨灵类型
    sGradeCount: 0,          // S级评价次数
    perSpiritCounts: {},     // 每种墨灵的累计数量 {moyu: 15, molong: 2, ...}
  }
  ```

### 2. constants.js
- 新增 MILESTONES 常量表（所有里程碑定义）

### 3. PlayScene.js
- 每次回路闭合后检查里程碑
- 每次融合后检查里程碑
- 触发里程碑时调用 NarrativeRenderer 显示

### 4. EndScene.js
- 游戏结束时检查跨局里程碑
- 显示本局新达成的里程碑列表

### 5. NarrativeRenderer.js
- 支持里程碑触发（与首次触发复用同一渲染逻辑）
- 里程碑文字有特殊金色前缀（如"✦ "）

## 里程碑触发机制

```js
// 在 PlayScene 中，每次回路闭合后：
function checkMilestones(spiritType, spiritCount) {
  const milestones = MILESTONES.filter(m => {
    if (m.type === 'spiritCount' && spiritCount >= m.threshold) return true;
    if (m.type === 'spiritType' && spiritType === m.spiritType && !achieved(m.id)) return true;
    // ...
  });
  for (const m of milestones) {
    if (!store.isMilestoneAchieved(m.id)) {
      store.recordMilestone(m.id, m.text);
      narrative.trigger('✦ ' + m.text, inkType, time);
    }
  }
}
```

## 验收标准
- [ ] 所有里程碑定义在MILESTONES常量表中
- [ ] 里程碑触发后写入store并持久化到localStorage
- [ ] 里程碑文字通过NarrativeRenderer显示
- [ ] 刷新页面后已触发的里程碑不再重复触发
- [ ] EndScene显示本局新达成的里程碑
