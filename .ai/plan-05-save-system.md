# 计划 ⑤：存档体系——画卷档案

> 优先级：P2（依赖计划③④完成后开始，可合并执行）
> 预计改动文件：store.js, MenuScene.js, 新增 SaveManager.js

## 目标

建立存档体系，每个存档是一段独一无二的画卷故事。存档是活的，可以"展开画卷"重新进入继续。

## 存档数据模型

```js
{
  id: 'auto-generated-uuid',
  name: '墨寂之卷',           // 自动命名（根据内容特征）
  created: 1717000000,         // 创建时间戳
  lastPlayed: 1717100000,      // 最后游玩时间

  // 游戏数据
  narrative: {
    totalScore: 450,
    gamesPlayed: 3,
    realmIndex: 2,              // 境界：御墨行者
    spiritCountTotal: 47,
    fusionCountTotal: 12,
    discoveredAllTime: ['moyu','moshe','modie','moque','mogui','mofeng'],
    perSpiritCounts: { moyu: 15, moshe: 10, modie: 8, moque: 6, mogui: 5, mofeng: 2, molong: 1 },
    sGradeCount: 1,
    milestoneLog: [...],        // 所有已触发里程碑
  },

  // 长卷数据（本存档的墨脉长卷）
  scrollSegments: [...],       // 每局的长卷数据

  // 缩略图（最后一局的画布快照）
  thumbnail: 'data:image/png;base64,...',

  // 墨灵栖息地状态（定纸修行模式用）
  habitat: {
    spirits: [...],
    colorBias: 'xuan',         // 主色调倾向
    rarest: 'mofeng',          // 最稀有墨灵
  }
}
```

## 自动命名规则

根据存档内容的特征自动生成有意义的名称：

| 特征 | 名称示例 |
|------|----------|
| 主要用玄墨+墨灵少 | "墨寂之卷" |
| 墨灵种类丰富 | "百灵之卷" |
| 出过墨龙 | "龙吟之卷" |
| 融合次数多 | "化灵之卷" |
| 多种墨色均衡使用 | "七彩之卷" |
| 以挑战模式为主 | "试炼之卷" |
| 纯禅墨模式 | "心画之卷" |
| 累计>1000只墨灵 | "万灵之卷" |
| S级次数多 | "化境之卷" |

## 存档管理界面

在MenuScene中添加"画卷档案"入口：

### 档案列表
- 竖向滚动的存档卡片列表
- 每个卡片显示：名称、境界、最后游玩时间、缩略图
- 点击可展开查看详情
- 可选操作：继续游玩 / 查看长卷 / 删除

### 档案详情
- 墨脉长卷展示（拼接所有局）
- 叙事里程碑列表（"第3局召唤了第一只墨龙"）
- 墨灵图鉴进度（15/N）
- 境界进度
- 统计数据

## 需要改动的文件

### 1. 新增 src/systems/SaveManager.js
- createSave(): 创建新存档
- listSaves(): 列出所有存档
- loadSave(id): 加载存档
- deleteSave(id): 删除存档
- autoNameSave(narrative): 根据内容自动命名
- saveCurrentRun(): 当前局数据写入存档

### 2. store.js
- 支持多存档（当前改为活动存档ID + 存档列表）
- 切换存档时恢复对应数据

### 3. MenuScene.js
- 新增"画卷档案"按钮
- 存档列表界面
- 存档详情界面

### 4. PlayScene.js / EndScene.js
- 游戏结束时自动保存到当前活动存档

## 存档数量限制

- 最多5个存档（避免localStorage爆满）
- 每个存档约5KB数据（不含缩略图约20KB）
- 总计约125KB，localStorage 5MB限制内绰绰有余

## 验收标准
- [ ] 可以创建新存档
- [ ] 存档自动命名符合内容特征
- [ ] 可以查看存档列表和详情
- [ ] 可以继续已有存档（境界/累计数据正确恢复）
- [ ] 可以删除存档
- [ ] 游戏结束自动保存
- [ ] 刷新页面存档不丢失
- [ ] 最多5个存档限制
