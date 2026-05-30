# 墨脉（MoMai）美化方案 — 文生图提示词

> 生成日期：2026-05-30 | 基于 021-analysis 全量代码验证

---

## 🎯 高优先级（最大视觉提升）

### 1. 结算场景全屏背景 — 夜间水墨山水

**用途**：EndScene 全屏背景（当前纯色 `#1a1a1a` + 程序噪点）
**尺寸**：375 × 812 px（可放大2x生成）
**位置**：替换 `_generateDarkPaper()` 的纯黑底色

**文生图提示词**：

```
A dark atmospheric Chinese ink wash painting background, traditional shuimo style, nighttime mountain landscape silhouettes in deep black ink, misty clouds swirling in dark gray tones, barely visible mountain ridges fading into darkness, subtle ink splatter textures on dark xuan paper, the center area slightly lighter suggesting moonlight glow, edges darker with ink bleeding effect, vertical composition, moody and ethereal atmosphere, no text, no characters, pure background texture, 4K quality
```

**中文版**（给豆包等国产模型）：

```
一幅暗色调的中国水墨画背景，传统写意山水风格，夜间山峦剪影用浓墨呈现，淡灰色云雾缭绕，山脊若隐若现融入黑暗，暗色宣纸上有细微的墨点飞溅纹理，中央区域略亮暗示月光照耀，边缘更暗带有墨迹晕染效果，竖版构图，意境空灵幽远，无文字无人物，纯背景纹理，4K高清
```

---

### 2. 挑战故事卡片背景 — 古卷书法纸

**用途**：ChallengeScene 故事卡片（当前 `rgba(245,240,232,0.95)` 纯色矩形）
**尺寸**：300 × 160 px
**位置**：`ChallengeManager.renderStoryCard()` 的卡片背景

**文生图提示词**：

```
Traditional Chinese calligraphy paper background, aged xuan paper texture with warm beige tone, subtle decorative border with classical Chinese cloud patterns (ruyi) in gold ink at corners, thin vertical gold dividing line on the left side, visible paper fiber texture, very faint ink stains suggesting previous calligraphy practice, elegant and scholarly atmosphere, no text, no characters, antique scroll paper texture, high detail, seamless
```

**中文版**：

```
传统中国书法宣纸背景，泛黄的宣纸纹理带温暖米色调，四角有淡金色如意云纹装饰边框，左侧有细竖金色分隔线，可见的纸张纤维纹理，隐约的旧墨痕暗示曾有人在此练字，雅致书卷气息，无文字无人物，古卷纸张质感，高清细节
```

---

### 3. 菜单场景增强背景 — 带墨迹的宣纸

**用途**：MenuScene 全屏背景（增强当前程序生成的宣纸纹理）
**尺寸**：375 × 812 px
**位置**：`_generatePaperTexture()` 底层或叠加层

**文生图提示词**：

```
Premium Chinese xuan rice paper texture background, warm ivory beige color, highly detailed paper fiber texture, natural ink splashes and blots at edges as if an artist's workspace, subtle ink wash gradient from bottom suggesting distant mountains in light gray ink, clean center area for text placement, traditional East Asian aesthetic, no text, no characters, warm lighting, photorealistic paper texture, 4K quality
```

**中文版**：

```
高级中国宣纸纹理背景，温暖象牙白米色，高度细腻的纸张纤维纹理，边缘有自然墨点飞溅如同艺术家的工作台，底部有淡淡的水墨渐变暗示远山，中央区域干净留白便于放置文字，传统东方美学，无文字无人物，温暖光线，逼真纸张质感，4K高清
```

---

### 4. 图鉴面板背景 — 暗色丝绸质感

**用途**：GuideScene 主面板（当前 `rgba(30,28,25,0.92)` 纯色填充）
**尺寸**：319 × 666 px
**位置**：GuideScene 面板背景区域

**文生图提示词**：

```
Dark Chinese silk brocade texture background, deep charcoal black with subtle sheen, very faint traditional cloud and dragon pattern woven into the fabric, elegant dark lacquerware aesthetic, minimal gold thread accents, luxurious texture with visible weave pattern, dark and moody atmosphere suitable for displaying collectible items, no text, no characters, high quality fabric texture, seamless
```

**中文版**：

```
深色中国丝绸锦缎纹理背景，深炭黑色带微妙光泽，极淡的传统云龙纹暗纹织入面料，雅致的暗色漆器美学，少量金线点缀，奢华质感可见织物纹理，暗沉氛围适合展示收藏品，无文字无人物，高质量面料纹理
```

---

### 5. 评级徽章背景 — 中国印章

**用途**：EndScene 评级徽章 S/A/B/C/D（当前简单的颜色圆圈）
**尺寸**：80 × 80 px
**位置**：`_renderRatingAnim()` 徽章背后

**文生图提示词**（S级金色）：

```
Traditional Chinese seal stamp decorative frame, circular ornamental border with classical Chinese cloud patterns, gold and red color scheme for highest grade, detailed engraving-style border design, vintage seal aesthetic, the center area is empty for a letter to be placed, no text inside, premium gold metallic finish, 4K quality
```

**中文版**（S级金色）：

```
传统中国印章装饰框，圆形花纹边框带经典中式云纹，金红色调配给最高评级，精细的雕刻风格边框设计，古典印章美学，中央空白留给字母放置，内部无文字，高级金色金属质感，4K高清
```

**其他评级变体**：

- A级：银色+蓝灰 — 把 gold 改为 silver, red 改为 blue-gray
- B级：铜色+绿 — gold → bronze, red → green
- C/D级：暗灰 — 降低饱和度即可

---

## 🔵 中优先级（明显改进）

### 6. 挑战面板背景 — 任务卷轴条

**尺寸**：375 × 70 px

```
Horizontal Chinese scroll banner background, dark aged paper texture, subtle gold border lines at top and bottom, faint traditional wave pattern, mission scroll aesthetic, dark charcoal brown tones, no text, seamless horizontal strip
```

**中文**：横向中国卷轴条背景，暗色旧纸纹理，上下有细金边线，淡传统波浪纹，任务卷轴美学，深炭棕色调，无文字

### 7. 菜单模式卡片背景 — 水墨竹兰纹

**尺寸**：319 × 72 px

```
Subtle Chinese ink wash decorative background strip, very light semi-transparent ink bamboo or orchid strokes on warm paper, minimalist traditional painting accent on the left edge, clean area for text on the right, elegant scholarly atmosphere, semi-transparent overlay suitable for UI cards, no text
```

**中文**：淡雅水墨装饰背景条，半透明水墨竹子或兰花笔触在温暖纸面上，左侧有极简传统画作点缀，右侧干净区域放文字，雅致书卷气息，半透明适合UI卡片

### 8. 菜单档案面板背景 — 古籍页面

**尺寸**：375 × 812 px

```
Aged Chinese book page background, vintage xuan paper with visible binding thread holes on the left edge, warm yellowed tone, subtle foxing and aging marks, traditional thread-bound book aesthetic, faint vertical guide lines for calligraphy, antique scholarly atmosphere, no text, photorealistic aged paper texture
```

**中文**：泛黄的中国古籍书页背景，旧宣纸左侧可见装订线孔，温暖泛黄色调，淡淡的岁月痕迹和老化斑点，传统线装书美学，隐约的竖排书法格线，古典学术气息，无文字

### 9. 结算墨灵阵容背景 — 展开画卷

**尺寸**：330 × 60 px

```
Horizontal Chinese hand scroll painting unfurled, dark background, visible scroll roller ends on both sides with wooden texture, thin silk border at top and bottom, dark painted interior suitable for displaying small figures, traditional scroll mounting style, no text, no figures inside the scroll
```

**中文**：横向中国手卷展开效果，暗色背景，两端可见木纹卷轴端头，上下有细丝边框，暗色绘画内部适合展示小图案，传统卷轴装裱风格，无文字，卷内无图案

### 10. 境界提升光环 — 金色水墨旋涡

**尺寸**：160 × 100 px

```
Golden ink swirl mandala pattern, concentric spiral rings in gold color on dark background, Chinese cloud motif rotating outward from center, warm golden glow at center fading to transparent at edges, mystical energy burst effect, traditional Eastern spiritual aesthetic, no text, radial symmetry
```

**中文**：金色墨旋涡曼荼罗图案，金色同心螺旋环在暗色背景上，中式云纹从中心向外旋转，中心温暖金光渐变到边缘透明，神秘能量爆发效果，东方精神美学，无文字

### 11. 图鉴/挑战场景暗色遮罩 — 水墨晕染

**尺寸**：375 × 812 px

```
Dark ink wash overlay texture, deep black ink bleeding and spreading in water, subtle ink diffusion patterns, semi-transparent dark watercolor effect, moody and atmospheric, Chinese ink painting dark wash technique, no text, suitable as semi-transparent overlay background
```

**中文**：深色水墨晕染遮罩纹理，浓墨在水中扩散晕开，微妙的墨迹扩散图案，半透明深色水彩效果，意境深远，中国水墨画深色渲染技法，无文字，适合做半透明遮罩背景

---

## 🔷 低优先级（细微优化）

### 12. 墨色栏背景 — 砚台纹理

**尺寸**：375 × 56 px

```
Chinese inkstone (yan) surface texture background strip, dark gray stone with subtle metallic sheen, faint grinding marks suggesting ink preparation, stone material texture, traditional calligraphy tool aesthetic, dark atmospheric tone, no text, seamless horizontal
```

**中文**：中国砚台表面纹理背景条，深灰石材带微弱金属光泽，隐约磨墨痕迹，石材质感，传统书法工具美学，暗沉氛围

### 13. 结算统计卡片背景 — 细宣纸纹理

**尺寸**：206 × 28 px（极小）

```
Tiny aged paper card background, very subtle xuan paper texture, warm beige tone with faint ink stains, semi-transparent, minimalist, no text, small card format
```

---

## 📋 实施指南

### 使用方式

1. 用**豆包/文心一格**等国产工具生成中文提示词版本
2. 用**Midjourney/DALL-E**等国际工具生成英文提示词版本
3. 生成后导出 PNG，放入 `public/assets/images/bg-xxx.png`
4. 在对应 Scene 的 render 方法中：
   ```js
   // 先绘制背景图（如果已加载）
   if (this._bgImage) {
     ctx.drawImage(this._bgImage, 0, 0, w, h);
   }
   ```

### 注意事项

- 所有图片计入 8MB ZIP 限制（当前 submit.zip = 1.6MB，有 **6.4MB 余量**）
- 建议每张图片压缩到 100-200KB（用 TinyPNG）
- 高优先级 5 张约 500KB-1MB，完全够用
- 保持 PNG 格式（需要透明通道的场景用 PNG，纯背景可用 JPG）
- 暗色背景用 JPG（更小），有透明需求的用 PNG

### 预估效果

高优先级 5 项完成后的视觉提升：

- 结算场景从"黑底白字"→"夜间水墨山水画廊"
- 挑战故事从"白纸片"→"古卷书法信笺"
- 图鉴面板从"暗色方块"→"暗色丝绸锦缎"
- 评级徽章从"颜色圆圈"→"金漆印章"
- 菜单背景从"程序噪点纸"→"艺术家工作台宣纸"
