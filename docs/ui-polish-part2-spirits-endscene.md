# Worker提示词 Part2：墨灵系统+结算页打磨（6项）

> 对墨脉游戏的墨灵图片、计数器、结算页面进行全面优化。
> 依赖Part1的完成，但可以独立执行。共6项工作。
> 完成后请 `npm run build` 确认0错误。

---

## 项目基本信息

- **项目路径**：`E:\douyin-ai-hackathon-2026`
- **技术栈**：纯离线 HTML5 Canvas + Vite，ZIP ≤ 8MB（当前4.7MB）
- **构建命令**：`npm run dev` / `npm run build`

### 必读文件

1. `src/scenes/PlayScene.js` — `_renderScoreHUD` 在 ~L691（墨灵计数器渲染）
2. `src/scenes/EndScene.js` — 结算场景（长卷+墨灵合影+按钮）
3. `src/scenes/GuideScene.js` — 图鉴场景（墨灵图鉴Tab）
4. `src/systems/SpiritManager.js` — 墨灵管理器（getSpiritCount返回当前画布存活墨灵数）
5. `src/effects/InkScroll.js` — 墨脉长卷效果
6. `src/store.js` — 状态管理
7. `src/constants.js` — SPIRIT_CONFIG / SPIRIT_ORDER
8. `src/config.js` — 结算场景参数 `config.endScene`

### 15张墨灵图片现状（★★★ 必读）

路径：`public/assets/images/spirit-*.png`
**全部15张都是 256×256 RGB PNG，没有Alpha透明通道。**
这意味着在任何非白色背景上，墨灵图片会露出不透明方块背景，非常难看。

---

## 任务清单

### 2.1 墨灵图片运行时透明化（★★★ 最高优先级，其他任务依赖此）

**问题**：15张墨灵图片全是 RGB（无Alpha），有白色/浅色不透明背景。

**解决方案**：创建一个通用的图片透明化工具函数，运行时用Canvas逐像素处理：

```javascript
/**
 * 将图片的白色/浅色背景变透明
 * @param {HTMLImageElement} img - 原始图片
 * @param {number} threshold - 亮度阈值（0~255），高于此值的像素变透明，默认230
 * @returns {HTMLImageElement} 处理后的图片（新Image对象）
 */
_makeTransparent(img, threshold = 230) {
  const c = document.createElement('canvas');
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0);
  const data = ctx.getImageData(0, 0, c.width, c.height);
  for (let i = 0; i < data.data.length; i += 4) {
    const r = data.data[i], g = data.data[i+1], b = data.data[i+2];
    if (r > threshold && g > threshold && b > threshold) {
      data.data[i+3] = 0;
    }
  }
  ctx.putImageData(data, 0, 0);
  const result = new Image();
  result.src = c.toDataURL('image/png');
  return result;
}
```

**放置位置建议**：
- 写成一个独立的工具函数放在 `src/utils/imageUtils.js` 中导出
- 或者直接写在 PlayScene/GuideScene/EndScene 都能访问的地方

**需要生效的场景**（必须全部统一使用处理后的图片）：
- GuideScene.js 图鉴Tab中的墨灵缩略图
- EndScene.js 墨灵合影区域（`_renderSpiritLineup`）
- EndScene.js 长卷中的墨灵图标（如果有）
- PlayScene.js 画布上的墨灵渲染（如果有用到图片的话）

**注意**：图片处理是异步的（`new Image()` + `onload`），需要等图片加载完成后再使用。可以在场景的 `enter()` 中预加载并缓存处理后的图片。

### 2.2 墨灵计数器Bug修复 + 确保计数准确

**问题**：用户报告"显示共收集12只墨灵，结果列表里有5个墨鱼、4个墨蝶"。
这说明"总数"统计可能有问题，或者图鉴面板的文案有歧义。

**根因分析方向**：
- PlayScene 的 `_renderScoreHUD` 用 `this._spiritMgr.getSpiritCount()` 显示画布上实时墨灵数（这个应该是正确的）
- GuideScene 的统计显示 `stats.spiritCount`（本局墨灵**总数**，包含同类重复的，比如5只墨鱼=5）
- 但标题写的是"已收集墨灵"，用户期望看到的是"种类数"

**需要做的事**：
1. **读 SpiritManager.js**，确认 `getSpiritCount()` 只计算当前存活墨灵（不含已消失的）
2. **确认计数逻辑**：回路闭合→新墨灵诞生→+1，墨灵消失→-1，融合→-1(或-2)+1
3. **GuideScene 文案修正**：如果显示的是总数，标题改为"本局墨灵"而非"已收集墨灵"
4. **确保画布计数器准确**：`_renderScoreHUD` 的数字 = `SpiritManager.getSpiritCount()` = 画布上实际存在的墨灵数

### 2.3 画布上的墨灵计数器视觉优化

**当前**：PlayScene.js ~L691 `_renderScoreHUD` — 半透明胶囊 + 4px小黑圆点 + 数字
**改动**：
- 把4px小黑圆点替换为一个小墨晕/墨滴图案（用径向渐变画一个小墨晕，比纯圆好看）
- 胶囊背景加微弱的毛笔描边效果
- 数字字号从13px增大到15px
- 保持素色（非金色），融入画布不抢眼

### 2.4 结算页面返回按钮显眼化

**场景**：EndScene.js 的 `_renderReplayButton`
**问题**：底部按钮背景透明度极低（`rgba(245,240,232,0.08)`），边框也暗（0.25），在深色背景上几乎看不见。
**改动**：
- 按钮背景透明度从 0.08 提到 0.15~0.20
- 边框亮度从 0.25 提到 0.40
- 文字亮度适当提升
- 或者给按钮区域底部加一条半透明渐变遮罩条（从透明渐变到深色），确保对比度
- 保持水墨风格

### 2.5 结算页面墨灵合影优化（透明图片+可点击放大）

**当前**：EndScene.js `_renderSpiritLineup` — 已发现墨灵用纯色墨色圆圈，未发现用灰色圆圈+问号

**已发现墨灵改动**：
- 用 2.1 中处理后的透明墨灵图片代替黑色圆圈
- 图片大小约 20×20px
- 间距增大到 26~28px
- 保留名称和数量标签

**未发现墨灵改动**（需要你设计好看方案）：
- 建议：墨晕剪影效果——虚线圆环 + 呼吸闪烁动画
- 或者半透明通用剪影轮廓 + 微弱脉动
- 目标：未发现的墨灵也有美感，激发收集欲望

**可点击放大**：
- 给每个已发现的墨灵添加点击碰撞区域（存在 `this._spiritLineupAreas` 数组中）
- 点击后弹出放大卡片（参考 GuideScene 的 `_renderEnlarged` 的跃动动画）
- 放大时墨灵有上下弹跳 + 左右摇摆动画
- 点击任意处关闭放大
- 需要在 EndScene 的 `update()` 中添加放大状态的输入处理

### 2.6 结算页面长卷中的墨灵图标可交互

**当前**：EndScene.js 中 InkScroll 渲染的长卷里，spirit段落只显示文字
**改动**：
- 在长卷渲染中，如果段落类型是 'spirit'，额外渲染一个透明墨灵小图标（约16×16px）
- 追踪这些图标的碰撞区域
- 点击后弹出放大卡片（复用 2.5 的放大弹窗逻辑）
- **注意**：InkScroll 的渲染在 `_renderInkScroll` 方法中。InkScroll.js 本身可能需要小幅修改来支持交互区域追踪

---

## 禁忌

1. **不修改** store.js 的已有方法签名和返回值
2. **不修改** config.js 中已有的参数名（可改值）
3. **不修改** constants.js 中 SPIRIT_CONFIG 的 imagePath 字段
4. 不删除任何现有功能
5. 图片透明化必须运行时用 Canvas API 做，不要替换源图片文件
6. ZIP最终大小必须 ≤ 8MB

## 允许修改的文件

| 文件 | 改动范围 |
|------|----------|
| `src/scenes/PlayScene.js` | `_renderScoreHUD` 计数器视觉 |
| `src/scenes/EndScene.js` | 按钮样式 + 墨灵合影 + 长卷交互 |
| `src/scenes/GuideScene.js` | 统一使用透明墨灵图片（仅改图片加载逻辑） |
| `src/effects/InkScroll.js` | 墨灵图标渲染 + 交互区域 |
| `src/systems/SpiritManager.js` | 只读确认计数逻辑，不修改 |
| `src/utils/imageUtils.js` | **新建**：图片透明化工具函数 |

## 验证

1. `npm run build` 0错误
2. 墨灵图片在图鉴和结算页面都是透明背景（无白色方块）
3. 画布上墨灵计数器数字和实际墨灵数量一致
4. 计数器旁边是好看的墨晕而不是黑圆点
5. 结算页面返回按钮清晰可见
6. 结算墨灵合影用的是图片（不是黑色圆圈），可点击放大+跃动
7. 未发现墨灵有美观的剪影/占位设计
8. 不影响现有功能：成就系统、存档、长卷、四种模式均正常
