# 会话 016-C：叙事记录+积分替代+存档体系（合并执行）

> 优先级：P1
> 依赖：会话016-A（墨色扩展）完成后才能开始
> 预计时长：2-3轮
> 可并行：✅ 可与会话016-B同时进行（注意MenuScene.js冲突）

## 启动指令

先读 E:\douyin-ai-hackathon-2026\CLAUDE.md 和 E:\douyin-ai-hackathon-2026\.ai\STATUS.md，再读以下三个计划文档：
- E:\douyin-ai-hackathon-2026\.ai\plan-03-ink-scroll.md（积分替代）
- E:\douyin-ai-hackathon-2026\.ai\plan-04-narrative-tracking.md（叙事记录）
- E:\douyin-ai-hackathon-2026\.ai\plan-05-save-system.md（存档体系）

⚠️ 确认 plan-01（墨色扩展）已完成后再开始。

## 为什么合并

③④⑤三个计划高度耦合：
- ③（积分替代）需要store.js持久化长卷数据
- ④（叙事记录）需要store.js持久化里程碑数据
- ⑤（存档体系）需要store.js管理多存档，存档内容包含③④的数据

合在一起做，避免反复改store.js导致冲突。

## 执行顺序（本会话内）

### 第1步：store.js改造（基础）
- 扩展narrative字段（里程碑日志/累计统计）
- 新增长卷数据结构（scrollData/totalScroll）
- 新增多存档支持（saves列表/activeSaveId）
- 确保向后兼容旧存档

### 第2步：叙事里程碑系统（计划④）
- constants.js新增MILESTONES常量表
- PlayScene中每次操作后检查里程碑
- NarrativeRenderer支持里程碑显示（✦前缀）
- EndScene展示本局新达成的里程碑

### 第3步：墨脉长卷系统（计划③）
- 新增 `E:\douyin-ai-hackathon-2026\src\effects\InkScroll.js`
- PlayScene中每次操作写入长卷数据
- EndScene用长卷可视化替代纯数字
- MenuScene展示跨局长卷（可选，先不做避免与016-B冲突）

### 第4步：存档体系（计划⑤）
- 新增 `E:\douyin-ai-hackathon-2026\src\systems\SaveManager.js`
- store.js支持多存档切换
- MenuScene新增"画卷档案"入口（⚠️ 等016-B完成后再做界面部分）
- 游戏结束时自动保存

## 关键改动文件及冲突规避

### 无冲突文件
- `E:\douyin-ai-hackathon-2026\src\effects\InkScroll.js`（新增）
- `E:\douyin-ai-hackathon-2026\src\systems\SaveManager.js`（新增）

### 需要协调的文件
- `E:\douyin-ai-hackathon-2026\src\store.js`：本会话独占改动（016-A不改store，016-B不改store）
- `E:\douyin-ai-hackathon-2026\src\constants.js`：新增MILESTONES常量（在016-A的改动基础上追加）
- `E:\douyin-ai-hackathon-2026\src\scenes\PlayScene.js`：在操作处插入里程碑检查和长卷写入
- `E:\douyin-ai-hackathon-2026\src\scenes\EndScene.js`：改造结算展示
- `E:\douyin-ai-hackathon-2026\src\scenes\MenuScene.js`：⚠️ 016-B也改此文件！→ 本会话只添加最小化的存档入口（一个按钮），016-B负责整体布局改造

### 冲突规避协议
- store.js：本会话独占，016-B不碰
- MenuScene.js：016-B做模式选择界面时留一个"画卷档案"按钮的位置，本会话实现按钮功能
- constants.js：本会话只添加MILESTONES块，不改动016-A已添加的墨色/墨灵相关内容

## 验收标准

- [ ] store.js支持叙事里程碑+长卷数据+多存档
- [ ] 里程碑系统正确触发并持久化
- [ ] 长卷数据在PlayScene中写入，EndScene中展示
- [ ] 存档可创建/加载/删除
- [ ] 刷新页面数据不丢失
- [ ] 构建成功
