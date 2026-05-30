# Worker提示词：成就点亮系统实现

> 总控3输出。你需要在墨脉游戏中实现一个完整的成就系统。
> 这是一个代码实现任务，需要修改多个文件。

---

## 一、项目基本信息

- **项目路径**：`E:\douyin-ai-hackathon-2026`
- **技术栈**：纯离线 HTML5 Canvas + Vite，ZIP ≤ 8MB
- **入口**：`src/main.js` → `Game.js` → `BootScene` → `MenuScene`
- **构建命令**：`npm run dev` / `npm run build`

### 关键文件（必须先读）

1. `E:\douyin-ai-hackathon-2026\src\store.js` — 状态管理，已有 `milestoneLog` 数组和 `checkAndRecordMilestone()` 方法
2. `E:\douyin-ai-hackathon-2026\src\constants.js` — 已有 `MILESTONES` 常量（25个里程碑定义）
3. `E:\douyin-ai-hackathon-2026\src\config.js` — 墨师境界8级定义
4. `E:\douyin-ai-hackathon-2026\src\scenes\PlayScene.js` — 已有里程碑检测逻辑
5. `E:\douyin-ai-hackathon-2026\src\scenes\MenuScene.js` — 主菜单，已有秘籍面板
6. `E:\douyin-ai-hackathon-2026\src\scenes\EndScene.js` — 结算场景
7. `E:\douyin-ai-hackathon-2026\src\scenes\GuideScene.js` — 图鉴场景（已有墨灵列表）
8. `E:\douyin-ai-hackathon-2026\src\effects\FloatText.js` — 飘字特效（可复用）

### 20个成就图标（已准备好）

路径：`E:\douyin-ai-hackathon-2026\public\assets\images\achievement-*.png`
全部128×128 PNG，已裁剪水印。

| 文件名 | 成就名 | 分类 |
|--------|--------|------|
| achievement-first-loop.png | 首次闭合回路 | 初见 |
| achievement-first-spirit.png | 墨灵初生 | 初见 |
| achievement-first-fusion.png | 融合之道 | 初见 |
| achievement-first-ink.png | 新墨觉醒 | 初见 |
| achievement-first-s.png | 一局封神 | 初见 |
| achievement-spirit-5.png | 五灵聚首 | 收集 |
| achievement-spirit-10.png | 十灵归位 | 收集 |
| achievement-spirit-all.png | 万灵图鉴 | 收集 |
| achievement-all-ink.png | 七墨贯通 | 收集 |
| achievement-star1-all.png | 玄墨入门 | 收集 |
| achievement-realm-3.png | 墨师之路 | 境界 |
| achievement-realm-4.png | 化境之师 | 境界 |
| achievement-realm-5.png | 墨脉宗师 | 境界 |
| achievement-realm-7.png | 天墨之主 | 境界 |
| achievement-molong.png | 唤龙者 | 传说 |
| achievement-triple-s.png | 三度化境 | 传说 |
| achievement-spirit-500.png | 千灵之主 | 传说 |
| achievement-games-1.png | 初墨之卷 | 征程 |
| achievement-games-10.png | 十卷修行 | 征程 |
| achievement-games-50.png | 墨脉长卷 | 征程 |

---

## 二、已有的基础设施（直接复用，不要重写）

### store.js 已有的方法

- `store.checkAndRecordMilestone(id, text)` — 检查并记录里程碑，返回 `[]`(已存在) 或 `[milestoneObj]`(新解锁)
- `store.isMilestoneAchieved(id)` — 检查是否已达成
- `store.getMilestoneLog()` — 获取所有已达成里程碑
- `store.getTotalSpiritCount()` — 获取累计墨灵数
- `store.get('gamesPlayed')` — 获取总局数
- `store.get('totalScore')` — 获取总分（用于判断境界）
- `store.get('sGrades')` — 获取S级次数

### PlayScene.js 已有的触发点

- 回路闭合时：`EVENTS.LOOP_DETECTED` 回调中有 `_checkPlayMilestones(bornType, rarity)` 调用
- 融合时：`EVENTS.SPIRIT_FUSION` 回调中有融合里程碑检查
- `_checkPlayMilestones` 方法已有逻辑检查 spiritCount/rarityFirst/special 里程碑

### FloatText.js

- `this._floatText.trigger(x, y, text)` — 在画布指定位置弹出飘字
- 可复用来显示成就解锁飘字

---

## 三、需要实现的内容

### 3.1 成就定义（在 constants.js 中新增）

在 `constants.js` 末尾（`MILESTONES` 之后）新增 `ACHIEVEMENTS` 常量：

```javascript
export const ACHIEVEMENTS = [
  // 初见系列（5个）
  { id: 'ach_first_loop', name: '首次闭合回路', desc: '画出生平第一个回路', icon: 'achievement-first-loop', category: 'first', unlockId: 'spirit_1' },
  { id: 'ach_first_spirit', name: '墨灵初生', desc: '第一只墨灵从墨迹中苏醒', icon: 'achievement-first-spirit', category: 'first', unlockId: 'spirit_1' },
  { id: 'ach_first_fusion', name: '融合之道', desc: '首次见证两只墨灵融合', icon: 'achievement-first-fusion', category: 'first', unlockId: 'fusion_1' },
  { id: 'ach_first_ink', name: '新墨觉醒', desc: '首次解锁新墨色', icon: 'achievement-first-ink', category: 'first' },
  { id: 'ach_first_s', name: '一局封神', desc: '首次获得S级评价', icon: 'achievement-first-s', category: 'first', unlockId: 'sGradeSingle' },
  // 收集系列（5个）
  { id: 'ach_spirit_5', name: '五灵聚首', desc: '发现5种不同的墨灵', icon: 'achievement-spirit-5', category: 'collect' },
  { id: 'ach_spirit_10', name: '十灵归位', desc: '发现10种不同的墨灵', icon: 'achievement-spirit-10', category: 'collect' },
  { id: 'ach_spirit_all', name: '万灵图鉴', desc: '集齐全部15种墨灵', icon: 'achievement-spirit-all', category: 'collect', unlockId: 'allSpirits' },
  { id: 'ach_all_ink', name: '七墨贯通', desc: '解锁全部7种墨色', icon: 'achievement-all-ink', category: 'collect' },
  { id: 'ach_star1_all', name: '玄墨入门', desc: '集齐全部★墨灵', icon: 'achievement-star1-all', category: 'collect' },
  // 境界系列（4个）
  { id: 'ach_realm_3', name: '墨师之路', desc: '达到"御墨行者"境界', icon: 'achievement-realm-3', category: 'realm' },
  { id: 'ach_realm_4', name: '化境之师', desc: '达到"化境墨师"境界', icon: 'achievement-realm-4', category: 'realm' },
  { id: 'ach_realm_5', name: '墨脉宗师', desc: '达到"墨脉宗师"境界', icon: 'achievement-realm-5', category: 'realm' },
  { id: 'ach_realm_7', name: '天墨之主', desc: '达到最高境界"天墨之主"', icon: 'achievement-realm-7', category: 'realm' },
  // 传说系列（3个）
  { id: 'ach_molong', name: '唤龙者', desc: '唤醒传说中的墨龙', icon: 'achievement-molong', category: 'legend', unlockId: 'rarity_4' },
  { id: 'ach_triple_s', name: '三度化境', desc: '累计3次S级评价', icon: 'achievement-triple-s', category: 'legend', unlockId: 'sGradeTriple' },
  { id: 'ach_spirit_500', name: '千灵之主', desc: '累计500只墨灵', icon: 'achievement-spirit-500', category: 'legend' },
  // 征程系列（3个）
  { id: 'ach_games_1', name: '初墨之卷', desc: '完成第一局游戏', icon: 'achievement-games-1', category: 'journey' },
  { id: 'ach_games_10', name: '十卷修行', desc: '完成10局游戏', icon: 'achievement-games-10', category: 'journey' },
  { id: 'ach_games_50', name: '墨脉长卷', desc: '完成50局游戏', icon: 'achievement-games-50', category: 'journey' },
];
```

字段说明：
- `id`：唯一标识，用 `ach_` 前缀区别于现有里程碑
- `name`：显示名（2-4字）
- `desc`：一行描述
- `icon`：对应 `public/assets/images/achievement-xxx.png` 的 xxx 部分
- `category`：分类（first/collect/realm/legend/journey）
- `unlockId`（可选）：如果成就直接对应已有的 MILESTONES 中的 id，则解锁条件就是该里程碑已触发

### 3.2 解锁检测逻辑（在 store.js 中新增方法）

```javascript
/**
 * 检查某个成就是否已解锁
 * @param {string} achId - 成就id（ach_xxx）
 * @returns {boolean}
 */
isAchievementUnlocked(achId) {
  const log = this._state.narrative.achievementLog || [];
  return log.some(a => a.id === achId);
}

/**
 * 解锁成就
 * @param {string} achId - 成就id
 * @returns {object|null} 新解锁的成就对象，或null（已存在）
 */
unlockAchievement(achId) {
  if (!this._state.narrative.achievementLog) {
    this._state.narrative.achievementLog = [];
  }
  if (this.isAchievementUnlocked(achId)) return null;
  const entry = { id: achId, time: Date.now() };
  this._state.narrative.achievementLog.push(entry);
  this._save();
  return entry;
}

/**
 * 获取所有已解锁成就
 */
getAchievementLog() {
  return this._state.narrative.achievementLog || [];
}

/**
 * 获取成就总数和已解锁数
 */
getAchievementStats() {
  const total = 20; // ACHIEVEMENTS.length
  const unlocked = (this._state.narrative.achievementLog || []).length;
  return { total, unlocked };
}
```

同时在 store 的 `_initState` 的 `narrative` 对象中新增 `achievementLog: []`。

### 3.3 成就解锁触发

**方案**：在各关键节点检测并解锁。不要改 PlayScene.js 的现有逻辑，而是利用已有的 MILESTONES 系统做桥接。

具体做法——在 `EndScene.js` 的结算时（那里已经有完整的统计数据）统一检测一次所有成就：

```javascript
// 在 EndScene.js 的 enter() 或结算逻辑中
import { ACHIEVEMENTS } from '../constants.js';

_checkAchievements() {
  const stats = {
    gamesPlayed: store.get('gamesPlayed') || 0,
    totalSpiritCount: store.getTotalSpiritCount(),
    totalScore: store.get('totalScore') || 0,
    sGrades: store.get('sGrades') || 0,
    discoveredTypes: store.get('discoveredTypes') || [],
    unlockedInks: store.get('unlockedInks') || ['xuan'],
    fusionCountTotal: store.get('fusionCountTotal') || 0,
  };
  
  const newlyUnlocked = [];
  
  for (const ach of ACHIEVEMENTS) {
    if (store.isAchievementUnlocked(ach.id)) continue;
    
    let unlocked = false;
    
    // 桥接已有里程碑
    if (ach.unlockId && store.isMilestoneAchieved(ach.unlockId)) {
      unlocked = true;
    }
    
    // 独立条件检测
    if (ach.id === 'ach_first_loop' && stats.totalSpiritCount >= 1) unlocked = true;
    if (ach.id === 'ach_spirit_5' && stats.discoveredTypes.length >= 5) unlocked = true;
    if (ach.id === 'ach_spirit_10' && stats.discoveredTypes.length >= 10) unlocked = true;
    if (ach.id === 'ach_spirit_all' && stats.discoveredTypes.length >= 15) unlocked = true;
    if (ach.id === 'ach_all_ink' && stats.unlockedInks.length >= 7) unlocked = true;
    if (ach.id === 'ach_spirit_500' && stats.totalSpiritCount >= 500) unlocked = true;
    if (ach.id === 'ach_games_1' && stats.gamesPlayed >= 1) unlocked = true;
    if (ach.id === 'ach_games_10' && stats.gamesPlayed >= 10) unlocked = true;
    if (ach.id === 'ach_games_50' && stats.gamesPlayed >= 50) unlocked = true;
    if (ach.id === 'ach_realm_3' && stats.totalScore >= 1500) unlocked = true;
    if (ach.id === 'ach_realm_4' && stats.totalScore >= 4000) unlocked = true;
    if (ach.id === 'ach_realm_5' && stats.totalScore >= 8000) unlocked = true;
    if (ach.id === 'ach_realm_7' && stats.totalScore >= 20000) unlocked = true;
    // 星1全墨灵检测：所有 rarity=1 的墨灵都已发现
    if (ach.id === 'ach_star1_all') {
      const star1Types = Object.keys(SPIRIT_CONFIG).filter(k => SPIRIT_CONFIG[k].rarity === 1);
      if (star1Types.every(t => stats.discoveredTypes.includes(t))) unlocked = true;
    }
    
    if (unlocked) {
      const result = store.unlockAchievement(ach.id);
      if (result) newlyUnlocked.push(ach);
    }
  }
  
  return newlyUnlocked;
}
```

**注意**：境界阈值对照 `config.js` 中的 `inkRealmThresholds`：
- 墨师(realm 3) = 1500分
- 化境墨师(realm 4) = 4000分
- 墨脉宗师(realm 5) = 8000分
- 天墨之主(realm 7) = 20000分

### 3.4 成就面板UI（在 GuideScene.js 中新增"成就"Tab）

GuideScene.js 当前只显示墨灵图鉴。需要增加一个 Tab 切换，在"图鉴"和"成就"之间切换。

**布局**：
- 面板顶部增加两个Tab按钮："墨灵图鉴" | "成就"
- 默认显示图鉴（现有逻辑不变）
- 点击"成就"Tab显示成就面板

**成就面板渲染**：
- 4个分类标题：初见 / 收集 / 境界 / 传说+征程
- 每个成就一行：左侧图标（64x64）+ 右侧名称+描述
- 已解锁：正常显示图标（彩色），名称金色，描述白色
- 未解锁：图标灰色半透明（alpha=0.3），名称灰色，显示"???"
- 右上角显示 "已解锁 X/20"
- 支持触控滚动（已有墨灵图鉴的滚动模式可复用）

**图片预加载**：
```javascript
_preloadAchievementImages() {
  this._achImages = {};
  for (const ach of ACHIEVEMENTS) {
    const img = new Image();
    img.src = `./assets/images/${ach.icon}.png`;
    this._achImages[ach.id] = img;
  }
}
```

### 3.5 解锁通知（实时飘字）

当 `_checkAchievements()` 返回新解锁成就时，在 EndScene 中弹出金色飘字通知。

复用 `FloatText` 系统，或者用更醒目的方式：在结算画面上方显示一个金色成就卡片（带图标+名称），停留2秒后淡出。

```javascript
// 在 EndScene 的 render 中
if (this._newAchievements && this._newAchievements.length > 0) {
  this._renderAchievementPopup(ctx, width, height);
}
```

---

## 四、禁忌

1. **不修改** PlayScene.js 的现有逻辑（已有里程碑检测不动）
2. **不修改** InkScroll.js、FixedPlayScene.js、ChallengeScene.js、SaveManager.js
3. **不删除** constants.js 中现有的 MILESTONES（新的 ACHIEVEMENTS 是独立常量）
4. 修改 store.js 只允许新增方法，不修改已有方法
5. 修改 GuideScene.js 要保留现有墨灵图鉴功能
6. 修改 EndScene.js 要保留现有结算逻辑

## 五、允许修改的文件

| 文件 | 改动范围 |
|------|----------|
| `src/constants.js` | 末尾新增 `ACHIEVEMENTS` 常量 |
| `src/store.js` | narrative 对象新增 `achievementLog`，新增3-4个方法 |
| `src/scenes/EndScene.js` | 新增 `_checkAchievements()` 调用 + 成就弹窗渲染 |
| `src/scenes/GuideScene.js` | 新增"成就"Tab + 成就面板渲染 + 图片预加载 |

## 六、验证

1. `npm run build` 0错误
2. `npm run dev` 本地验证：
   - 图鉴场景有"图鉴"和"成就"两个Tab
   - 成就Tab显示20个成就，分类排列
   - 未解锁成就灰色+图标半透明
   - 已解锁成就金色+正常图标
   - 完成一局后结算画面弹出新解锁的成就通知
   - 解锁的成就持久化（刷新后仍在）
3. 不影响现有功能：墨灵图鉴、存档、长卷、四种模式均正常
