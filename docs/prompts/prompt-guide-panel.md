# 墨脉入门·执笔秘籍 — 游戏内面板实现提示词

## 任务

在 MenuScene 的模式选择面板**左下角**添加一个"执笔秘籍"按钮，点击后弹出一个全屏可滚动的秘籍面板，以水墨卷轴风格展示游戏玩法指南。

---

## 必读文件

1. `E:\douyin-ai-hackathon-2026\src\scenes\MenuScene.js` — 在此文件中添加按钮渲染、点击检测和秘籍面板渲染
2. `E:\douyin-ai-hackathon-2026\docs\narrative-guide.md` — 秘籍的完整文字内容（数据源，不是渲染文件）
3. `E:\douyin-ai-hackathon-2026\src\config.js` — CARD_LAYOUT 等布局参数
4. `E:\douyin-ai-hackathon-2026\src\constants.js` — 墨灵类型、墨色配置（秘籍面板中需要引用的数据）
5. `E:\douyin-ai-hackathon-2026\src\effects\InkScroll.js` — 参考其纵向卷轴渲染风格（宣纸底纹、金色描边、分隔线）

---

## 改动范围

**只改一个文件**：`src/scenes/MenuScene.js`

不新建场景类，不新建数据文件。秘籍的文字内容作为 `MenuScene` 内部的常量数组定义，秘籍面板作为 MenuScene 的一个子面板渲染（与现有的存档面板 `_renderArchivePanel` 同级）。

---

## 具体改动

### 改动1：秘籍文字内容 — 定义为类外常量

在 `MenuScene.js` 文件顶部（`import` 之后、`const INTRO` 之前）定义秘籍章节数据。**不要原样搬运 narrative-guide.md 的 markdown 格式**，而是将内容拆解为 Canvas 可渲染的结构化数据——标题段落、正文段落、列表项、分隔线。

```js
/** 执笔秘籍章节内容（结构化，供Canvas渲染） */
const GUIDE_SECTIONS = [
  {
    title: '壹·墨脉世界',
    blocks: [
      { type: 'text', content: '墨脉是一片由笔墨构成的生灵世界。' },
      { type: 'text', content: '你执笔于宣纸之上，画下笔画——笔画首尾相连，便形成经脉。灵气在经脉中流转不息。当两条经脉交汇，交汇之处便会诞生一种生灵——墨灵。' },
      { type: 'text', content: '墨灵不是画出来的，而是经脉交汇后自然生成的。你只管画，灵气自会感应。' },
      { type: 'text', content: '每一种墨灵有不同的性情：有的温顺如墨鱼，只在近处游荡；有的灵动如墨蝶，翩翩远去；有的沉静如墨龟，缓缓呼吸；更有传说中的墨龙，若你能画出嵌套回路——回路之内再套回路——便有机会唤醒它。' },
      { type: 'text', content: '你的每一次落笔，都在书写一卷只属于你的修行长卷。', style: 'emphasis' },
    ],
  },
  {
    title: '贰·自在墨绘',
    subtitle: '无限画布，随心而画',
    blocks: [
      { type: 'heading', content: '第一课：画经脉' },
      { type: 'text', content: '在宣纸上按住并滑动手指，便是在画经脉。松手后，笔画会缓缓淡去——但若你的笔画首尾相连，便会形成一条闭合回路。' },
      { type: 'text', content: '回路一旦闭合，灵气便在其中流转。你会看到墨滴沿着经脉脉动，如心跳一般。' },

      { type: 'heading', content: '第二课：唤醒墨灵' },
      { type: 'text', content: '回路交汇之处，墨灵自生。两条经脉的交叉点，就是墨灵诞生的温床。' },
      { type: 'text', content: '共有15种墨灵，4个稀有度（★至★★★★）。最稀有的墨龙（★★★★），需要金墨+嵌套回路才能唤醒，千载难逢。' },
      // 墨灵列表——用 list 类型渲染
      { type: 'list', items: [
        '墨鱼（★）— 任意圆形回路',
        '墨蛇（★）— 长条形回路',
        '墨蝶（★★）— 三角形回路',
        '墨鹿（★）— 赭墨+圆形回路',
        '墨熊（★★）— 赭墨+小回路',
        '墨雀（★★）— 朱墨+圆形回路',
        '墨狐（★★）— 朱墨+有尖角',
        '墨鹤（★★）— 碧墨+长宽比>2.5',
        '墨蛙（★）— 碧墨+圆形回路',
        '墨龟（★★）— 青墨+圆形回路',
        '墨鲸（★★）— 青墨+大回路',
        '墨蛛（★★★）— 紫墨+节点>=5',
        '墨蝠（★★★）— 紫墨+嵌套回路',
        '墨凤（★★★）— 金墨+大回路',
        '墨龙（★★★★）— 金墨+嵌套回路',
      ]},

      { type: 'heading', content: '第三课：融合之道' },
      { type: 'text', content: '两只不同的墨灵靠近彼此，便会触发融合——两灵相融，新灵诞生。融合会回收墨量，让你能画更多笔画。善用融合，是高手的关键。' },

      { type: 'heading', content: '第四课：七种墨色' },
      { type: 'text', content: '你最初只有玄墨——纯粹的黑色。随着唤醒的墨灵越来越多，新的墨色逐一解锁：' },
      { type: 'list', items: [
        '玄墨（默认）— 平稳，万物之始',
        '赭墨（3只墨灵）— 沉厚，笔画更粗',
        '朱墨（5只墨灵）— 脉动更强',
        '碧墨（8只墨灵）— 墨灵漫游更远',
        '青墨（12只墨灵）— 墨量消耗低',
        '紫墨（18只墨灵）— 可跨墨色融合',
        '金墨（25只墨灵）— 传说墨灵将现',
      ]},

      { type: 'heading', content: '第五课：评级与境界' },
      { type: 'text', content: '每局结束评级：S（150+）、A（80+）、B（40+）、C（15+）、D。★★★★墨龙的价值是★墨鱼的20倍。' },
      { type: 'text', content: '跨局累计总分决定墨师境界：' },
      { type: 'list', items: [
        '初学墨童 → 识墨学徒 → 御墨行者',
        '唤灵墨师 → 化境墨师 → 墨脉宗师',
        '万灵墨圣 → 天墨之主',
      ]},
    ],
  },
  {
    title: '叁·定纸修行',
    subtitle: '有限画布，笔墨珍贵',
    blocks: [
      { type: 'text', content: '与自在墨绘规则相同，但有三个关键区别：' },
      { type: 'text', content: '画布固定。你不再拥有无限延展的画布，而是在一张有限的宣纸上修行。每一笔都要斟酌。', style: 'emphasis' },
      { type: 'text', content: '墨量减半。起始墨量只有自在墨绘的一半。笔墨珍贵，不可挥霍。', style: 'emphasis' },
      { type: 'text', content: '栖息地生态。画布下方有栖息地，墨灵在那里安家。同类墨灵相互吸引，异类墨灵相互排斥，同种墨灵有几率繁衍后代。', style: 'emphasis' },
      { type: 'text', content: '定纸修行考验的不是画的多少，而是画的精不精。' },
    ],
  },
  {
    title: '肆·墨灵祈唤',
    subtitle: '目标驱动，召唤墨灵',
    blocks: [
      { type: 'text', content: '七关挑战，从易到难：' },
      { type: 'list', items: [
        '第一关·经脉初成 — 画出第一条闭合回路',
        '第二关·三脉交汇 — 同时维持三条回路',
        '第三关·朱墨经脉 — 用朱墨画出回路',
        '第四关·★★★墨灵 — 唤醒三星墨灵',
        '第五关·融合之道 — 让两只墨灵融合',
        '第六关·墨凤祈唤 — 唤醒墨凤',
        '第七关·墨龙降世 — 唤醒墨龙（金墨+嵌套回路）',
      ]},
      { type: 'text', content: '七关全通，你便有资格称自己为真正的墨师。' },
    ],
  },
  {
    title: '伍·禅墨',
    subtitle: '无拘无束，纯粹体验',
    blocks: [
      { type: 'text', content: '没有目标，没有墨量限制，没有评分。墨灵永远不会消失。你只需要画，感受笔墨在宣纸上流淌的触感。' },
      { type: 'text', content: '禅墨模式可以随时截图保存你的水墨画作。这不是修行，是留白——给自己一刻宁静。' },
    ],
  },
  {
    title: '陆·画卷档案',
    blocks: [
      { type: 'text', content: '你每一次落笔，每一只墨灵的诞生，每一次融合，都会被记录在你的修行长卷上。' },
      { type: 'text', content: '长卷是一幅纵向卷轴，以印章、墨灵小图、色带标记你的每一次突破。它不只是一份存档——它是你的修行之卷，每一笔都被记录，每一次蜕变都有痕迹。' },
      { type: 'text', content: '在首页点击"画卷档案"按钮，可以查看你所有的存档。每个存档都有自己的卷名——从最初的"初墨之卷"到最终的"万灵之卷"。', style: 'emphasis' },
      { type: 'text', content: '你的画卷，就是你墨脉之路的证明。' },
    ],
  },
];
```

### 改动2：新增状态变量

在 `enter()` 方法中新增：

```js
/** 是否显示执笔秘籍面板 */
this._showGuidePanel = false;
/** 秘籍面板滚动偏移量（px） */
this._guideScrollY = 0;
/** 秘籍面板内容总高度（计算后缓存） */
this._guideContentHeight = 0;
/** 秘籍按钮点击区域 */
this._guideBtnArea = null;
/** 上一次触摸Y（用于计算滚动） */
this._guideLastTouchY = 0;
/** 是否正在拖动秘籍面板 */
this._guideDragging = false;
```

### 改动3：秘籍按钮渲染

在 `_renderModeSelect()` 方法的**最后**（所有卡片渲染完毕后），渲染秘籍按钮。按钮位于模式面板的左下角。

位置计算：最后一张卡片的底部Y + 一段间距，左侧对齐卡片左边界。

```js
// 在 _renderModeSelect() 末尾，ctx.restore() 之前添加：

// ─── 执笔秘籍按钮（面板左下角） ───
const lastCardY = startY + modes.length * (CARD_LAYOUT.height + CARD_LAYOUT.gap);
const guideBtnX = CARD_LAYOUT.paddingX;
const guideBtnY = lastCardY + 8;
const guideBtnW = 90;
const guideBtnH = 30;
const guideBtnR = 8;

this._guideBtnArea = { x: guideBtnX, y: guideBtnY, w: guideBtnW, h: guideBtnH };

ctx.fillStyle = 'rgba(196,149,58,0.12)';
ctx.beginPath();
this._roundedRect(ctx, guideBtnX, guideBtnY, guideBtnW, guideBtnH, guideBtnR);
ctx.fill();

ctx.strokeStyle = 'rgba(196,149,58,0.25)';
ctx.lineWidth = 0.8;
ctx.beginPath();
this._roundedRect(ctx, guideBtnX, guideBtnY, guideBtnW, guideBtnH, guideBtnR);
ctx.stroke();

ctx.fillStyle = 'rgba(196,149,58,0.65)';
ctx.font = '12px serif';
ctx.textAlign = 'center';
ctx.textBaseline = 'middle';
ctx.fillText('执笔秘籍', guideBtnX + guideBtnW / 2, guideBtnY + guideBtnH / 2);
```

### 改动4：点击检测 — update() 中

在 `update()` 方法中，找到模式选择面板激活时的点击处理逻辑（`this._showModeSelect` 为 true 的分支）。在 `_handleCardClick()` 调用之前，先检测是否点击了秘籍按钮：

```js
// 在 this._showModeSelect 分支的点击处理中，_handleCardClick 之前：
if (this._guideBtnArea && this._hitTest(this.input.x, this.input.y, this._guideBtnArea)) {
  this._showGuidePanel = true;
} else if (this._showGuidePanel) {
  // 秘籍面板打开时，点击空白区域关闭
  // （滚动拖拽由下面的 touch 逻辑处理）
} else {
  this._handleCardClick(this.input.x, this.input.y);
}
```

同时添加秘籍面板的滚动逻辑——在秘籍面板打开期间追踪触摸拖动：

```js
// 秘籍面板滚动处理
if (this._showGuidePanel) {
  if (this.input.justPressed) {
    this._guideDragging = true;
    this._guideLastTouchY = this.input.y;
  }
  if (this.input.isDown && this._guideDragging) {
    const dy = this.input.y - this._guideLastTouchY;
    this._guideScrollY += dy;
    this._guideLastTouchY = this.input.y;
    // 限制滚动范围
    const maxScroll = Math.max(0, this._guideContentHeight - this.height * 0.75);
    this._guideScrollY = Math.min(0, Math.max(-maxScroll, this._guideScrollY));
  }
  if (this.input.justReleased) {
    // 判断是点击还是拖拽
    if (Math.abs(this._guideScrollY - this._guideScrollY) < 3) {
      // 短点击：关闭面板
      this._showGuidePanel = false;
    }
    this._guideDragging = false;
  }
}
```

实际上滚动关闭判断比较复杂，用更简单的方案：**秘籍面板右上角放一个"收起"按钮**，点击关闭；触摸拖动只滚动不关闭。

### 改动5：秘籍面板渲染 — _renderGuidePanel()

新增方法，与 `_renderArchivePanel()` 同级。渲染逻辑：

```js
_renderGuidePanel(ctx, width, height) {
  ctx.save();

  // ─── 半透明遮罩 ───
  ctx.fillStyle = 'rgba(245,240,232,0.92)';
  ctx.fillRect(0, 0, width, height);

  // ─── 美化：古籍背景 ───
  drawBgImage(ctx, this._bgArchive, 0, 0, width, height, 0.3);

  // ─── 顶部标题栏 ───
  const headerH = 50;
  ctx.fillStyle = 'rgba(26,26,26,0.04)';
  ctx.fillRect(0, 0, width, headerH);

  ctx.fillStyle = 'rgba(26,26,26,0.8)';
  ctx.font = 'bold 18px serif';
  ctx.textAlign = 'center';
  ctx.fillText('执笔秘籍', width / 2, 32);

  // ─── 收起按钮（右上角） ───
  const closeBtnX = width - 40;
  const closeBtnY = 14;
  const closeBtnSize = 24;
  ctx.fillStyle = 'rgba(26,26,26,0.3)';
  ctx.font = '20px serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('×', closeBtnX + closeBtnSize / 2, closeBtnY + closeBtnSize / 2);
  this._guideCloseBtnArea = { x: closeBtnX, y: closeBtnY, w: closeBtnSize, h: closeBtnSize };

  // ─── 内容区域（裁剪+滚动） ───
  const contentX = 24;
  const contentW = width - 48;
  const contentY = headerH;
  const contentH = height - headerH - 20;

  ctx.save();
  ctx.beginPath();
  ctx.rect(contentX, contentY, contentW, contentH);
  ctx.clip();

  this._renderGuideContent(ctx, contentX, contentY, contentW, contentH);

  ctx.restore();

  // ─── 底部渐隐 ───
  const fadeH = 30;
  const fadeGradient = ctx.createLinearGradient(0, contentY + contentH - fadeH, 0, contentY + contentH);
  fadeGradient.addColorStop(0, 'rgba(245,240,232,0)');
  fadeGradient.addColorStop(1, 'rgba(245,240,232,0.9)');
  ctx.fillStyle = fadeGradient;
  ctx.fillRect(contentX, contentY + contentH - fadeH, contentW, fadeH);

  ctx.restore();
}
```

### 改动6：秘籍内容渲染 — _renderGuideContent()

这是核心渲染方法。遍历 `GUIDE_SECTIONS`，逐节渲染标题、副标题、正文、列表、分隔线。**所有文字使用 Canvas `fillText` + 手动换行**。

关键渲染参数：

```js
// 文字样式配置
const GUIDE_STYLE = {
  sectionTitle: { font: 'bold 16px serif', color: 'rgba(26,26,26,0.85)', marginTop: 28, marginBottom: 8 },
  subtitle: { font: 'italic 12px serif', color: 'rgba(196,149,58,0.6)', marginTop: 0, marginBottom: 12 },
  heading: { font: 'bold 13px serif', color: 'rgba(26,26,26,0.75)', marginTop: 16, marginBottom: 6 },
  text: { font: '12px serif', color: 'rgba(40,30,20,0.75)', lineHeight: 20, marginTop: 4, marginBottom: 4 },
  emphasis: { font: '12px serif', color: 'rgba(196,149,58,0.8)', lineHeight: 20, marginTop: 4, marginBottom: 4 },
  listItem: { font: '11px serif', color: 'rgba(60,50,40,0.7)', lineHeight: 18, marginTop: 2, marginBottom: 2, indent: 16 },
  divider: { marginTop: 20, marginBottom: 8, color: 'rgba(196,149,58,0.15)' },
};
```

渲染流程：

1. 维护一个 `curY` 变量，初始值 = `contentY + this._guideScrollY`
2. 遍历每个 section：渲染节标题 → 副标题 → 遍历 blocks
3. 每个 block 根据 type 渲染：
   - `'text'` / `'emphasis'`：手动换行（`_wrapText` 辅助方法），每行 `fillText`
   - `'heading'`：加粗，稍大字号
   - `'list'`：每个 item 前画一个小圆点（`arc` 半径2px，金色），然后 `fillText` 文字
   - 在 section 之间画分隔线（金色细线，宽度60%，居中）
4. 渲染完成后计算 `_guideContentHeight = curY - contentY - this._guideScrollY`

**手动换行辅助方法**：

```js
_wrapText(ctx, text, maxWidth) {
  const words = text.split('');
  const lines = [];
  let currentLine = '';
  for (const char of words) {
    const testLine = currentLine + char;
    if (ctx.measureText(testLine).width > maxWidth) {
      lines.push(currentLine);
      currentLine = char;
    } else {
      currentLine = testLine;
    }
  }
  if (currentLine) lines.push(currentLine);
  return lines;
}
```

### 改动7：在 render() 主方法中调用

在 `render()` 方法中，与现有的存档面板同级位置添加：

```js
// 在 "12. 存档面板" 之后添加：
// 13. 执笔秘籍面板
if (this._showGuidePanel) {
  this._renderGuidePanel(ctx, width, height);
}
```

### 改动8：收起按钮点击检测

在 `update()` 的点击处理中，秘籍面板打开时，优先检测收起按钮：

```js
if (this._showGuidePanel) {
  if (this.input.justPressed) {
    if (this._guideCloseBtnArea && this._hitTest(this.input.x, this.input.y, this._guideCloseBtnArea)) {
      this._showGuidePanel = false;
      return; // 消费这次点击，不传递
    }
    // 否则开始滚动拖拽
    this._guideDragging = true;
    this._guideLastTouchY = this.input.y;
    this._guideScrollStartY = this._guideScrollY;
    this._guideTouchStartY = this.input.y;
  }
  if (this.input.isDown && this._guideDragging) {
    const dy = this.input.y - this._guideLastTouchY;
    this._guideScrollY += dy;
    this._guideLastTouchY = this.input.y;
    const maxScroll = Math.max(0, this._guideContentHeight - (this.height * 0.75));
    this._guideScrollY = Math.min(0, Math.max(-maxScroll, this._guideScrollY));
  }
  if (this.input.justReleased) {
    // 如果几乎没有移动（<5px），视为点击空白区域，关闭面板
    const totalMove = Math.abs(this.input.y - this._guideTouchStartY);
    if (totalMove < 5 && !this._hitTest(this.input.x, this.input.y, this._guideCloseBtnArea)) {
      // 不关闭——用户可能只是在点击内容。只有点收起按钮才关闭。
    }
    this._guideDragging = false;
  }
  return; // 秘籍面板打开时，消费所有输入，不穿透到下层
}
```

---

## 视觉风格要求

1. **整体风格**：与游戏一致——宣纸色背景 `#f5f0e8`、深墨色文字、金色强调色 `rgba(196,149,58,0.8)`
2. **节标题**：大号 serif 字体，深墨色，上方有金色细线分隔
3. **正文**：12px serif，行高20px，深褐灰色
4. **强调文字**（`style: 'emphasis'`）：金色文字，比正文稍醒目
5. **列表项**：左侧小圆点（金色，半径2px），缩进16px
6. **分隔线**：节与节之间画一条金色细线（宽度60%，居中，0.5px）
7. **底部渐隐**：内容区域底部有一个30px的从透明到宣纸色的渐变，暗示"还有更多内容可以滚动"
8. **滚动时有惯性**（可选加分项，不强制）：如果实现简单可以加上，不加也行

---

## 检查清单

- [ ] 模式选择面板左下角出现"执笔秘籍"按钮，风格与面板一致
- [ ] 点击按钮弹出全屏秘籍面板
- [ ] 面板内容可上下滚动（触摸拖拽）
- [ ] 右上角有"×"收起按钮，点击关闭面板回到模式选择
- [ ] 6个章节全部渲染：墨脉世界、自在墨绘、定纸修行、墨灵祈唤、禅墨、画卷档案
- [ ] 15种墨灵列表正确渲染（带星号稀有度标记）
- [ ] 7种墨色解锁条件列表正确渲染
- [ ] 8级墨师境界列表正确渲染
- [ ] 文字自动换行，不超出内容区域
- [ ] 长文本可滚动到底部，不截断
- [ ] 底部有渐隐效果
- [ ] 秘籍面板打开时，底层不响应触摸
- [ ] 在手机（375×812）上测试视觉效果和滚动流畅度
