# 画卷档案格局提升 — 实现提示词

## 任务

修改墨脉项目的存档命名机制，采用"方案C：长卷追加卷名记录"。核心思路：存档名仍然动态计算（不改 `_autoNameSave`），但每局结束时在长卷开头追加一条"第N局·XXX之卷"的段落，让玩家翻开长卷能看到每次名称变化的轨迹。

## 必读文件

1. `E:\douyin-ai-hackathon-2026\src\store.js` — 存档系统，重点关注 `commitNarrativeProgress()` 方法和 `_autoNameSave()` 方法
2. `E:\douyin-ai-hackathon-2026\src\effects\InkScroll.js` — 长卷渲染，重点关注 `_renderOneSegment()` 的 switch 分支和各段落的渲染方法
3. `E:\douyin-ai-hackathon-2026\src\constants.js` — 段落类型常量，无需修改但需理解

## 具体改动

### 改动1：store.js — commitNarrativeProgress() 中追加卷名段落

在 `commitNarrativeProgress()` 方法中，**保存本局长卷到跨局汇总之前**（即 `scroll.totalSegments.push(...)` 之前），做两件事：

1. 在 `scroll.currentRun` 数组的**开头**插入一条段落：
```js
scroll.currentRun.unshift({
  type: 'chapterTitle',
  text: `第${nar.gamesPlayed + 1}局·${this._autoNameSave()}`,
  gameIndex: nar.gamesPlayed + 1,
  timestamp: Date.now(),
});
```

注意 `gamesPlayed` 在这个方法里是在插入之后才自增的（`nar.gamesPlayed++` 在后面），所以这里用 `nar.gamesPlayed + 1`。确认插入位置在 `gamesPlayed++` 之前。

2. 不改动 `_autoNameSave()` 本身，保持动态计算逻辑不变。

### 改动2：InkScroll.js — 支持 chapterTitle 段落类型渲染

1. 在 `_renderOneSegment()` 的 switch 中新增 `case 'chapterTitle'`：
```js
case 'chapterTitle':
  this._renderChapterTitleSegment(ctx, segment, x, y, w, h, padding);
  break;
```

2. 新增 `_renderChapterTitleSegment()` 方法。渲染风格要求：
   - 段落高度比普通段落稍高（用现有的 `segmentHeight` 即可，不够再加）
   - 左侧画一个小型金色菱形装饰（参考 `_renderRareSegment` 中的菱形画法，但尺寸更小，约12px）
   - 右侧用 `bold 13px serif` 渲染 `segment.text`（如"第3局·灵涌之卷"）
   - 文字颜色用金色 `rgba(196,149,58,0.85)`
   - 文字下方用 `10px serif` 渲染时间戳（可选，用 `new Date(segment.timestamp).toLocaleDateString('zh-CN')` 格式化），颜色用 `subTextColor`
   - 段落上下各画一条细线（`rgba(196,149,58,0.15)`），与普通段落做视觉区分

3. 在横向紧凑模式 `renderHorizontal()` 的 `_renderSegmentDot()` 中也新增 `case 'chapterTitle'`：
   - 渲染为一个稍大的金色圆点（半径比 loop 稍大），表示这是一局的起点
   ```js
   case 'chapterTitle': {
     const r = Math.max(2, 4 * scale);
     ctx.fillStyle = 'rgba(196,149,58,0.6)';
     ctx.beginPath();
     ctx.arc(cx, cy, r, 0, Math.PI * 2);
     ctx.fill();
     break;
   }
   ```

### 改动3：不改动的内容（明确声明）

- `_autoNameSave()` 不改，保持覆盖式动态计算
- `createSave()` 和 `saveToActiveSlot()` 不改
- 常量文件不改，`chapterTitle` 不是枚举值，只是一个字符串字面量
- 长卷段落结构 `{type, text, gameIndex, timestamp}` 是新格式，不影响现有段落类型的渲染

## 验证方式

改完后在浏览器中：
1. 打开游戏，玩一局并结束
2. 在结算画面看长卷——第一段应该是"第1局·初墨之卷"（如果是第一次玩）
3. 回到菜单，打开画卷档案，查看横向长卷——应该能看到一个金色圆点标记开局
4. 再玩几局，确认每局开头都有"第N局·XXX之卷"段落
5. 当累计墨灵超过阈值导致卷名变化时，确认不同局的卷名确实不同（如"第2局·初墨之卷"→"第5局·墨灵之卷"）

## 注意事项

- `commitNarrativeProgress()` 中 `gamesPlayed++` 的位置要确认——chapterTitle 插入必须在自增之前，否则局号会错
- 长卷最多保留50局（`scroll.totalSegments.length > 50` 时截断），chapterTitle 段落也会随之截断，这是预期行为
- InkScroll 中如果 `segmentHeight`（68px）对 chapterTitle 不够用，不要改全局常量，在这个单独的渲染方法里自行处理布局即可
