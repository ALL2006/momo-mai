# Worker提示词 Part1：基础视觉打磨（6项）

> 对墨脉游戏进行基础视觉打磨。共6项独立工作。
> 完成后请 `npm run build` 确认0错误。

---

## 项目基本信息

- **项目路径**：`E:\douyin-ai-hackathon-2026`
- **技术栈**：纯离线 HTML5 Canvas + Vite，ZIP ≤ 8MB（当前4.7MB）
- **构建命令**：`npm run dev` / `npm run build`

### 必读文件

1. `src/scenes/PrologueScene.js` — 开场动画场景
2. `src/scenes/MenuScene.js` — 主菜单
3. `src/ui/FinishButton.js` — 游戏中完成按钮
4. `src/ui/GuideButton.js` — 图鉴按钮
5. `src/ui/InkMeter.js` — 墨量条
6. `src/config.js` — 可调参数
7. `src/store.js` — 状态管理

---

## 任务清单

### 1.1 开场动画字体放大 + 停留时间翻倍

**场景**：PrologueScene.js
**问题**：开场叙事文字太小看不清，一闪而过来不及读。
**改动**：
- 找到 NarrativeRenderer 中渲染字幕文字的字号，增大 30%~50%
- 将每个字幕步骤的 `hold` 时间翻倍（至少翻倍）
- 不改 NarrativeRenderer.js 的核心架构，只调参数

### 1.2 菜单首页标题上移 + 字体放大

**场景**：MenuScene.js
**问题**：标题位置偏低（当前在 height×0.35），点击后四个模式卡片堆在下方，布局拥挤。
**改动**：
- 标题Y位置从 `height * 0.35` 上移到约 `height * 0.22`
- 标题字号适当放大
- 确保标题上移后，四个模式卡片和底部按钮区间距合理、不拥挤

### 1.3 墨脉创世动画的重看入口

**场景**：PrologueScene.js 是首次进入的开场动画，之后再也看不到。
**问题**：用户想重温但找不到入口。
**解决方案**（任选最合理的方案）：
- 方案A：在 MenuScene 的设置/秘籍面板中加一个"重看开场"按钮
- 方案B：在 MenuScene 底部按钮区增加一个小图标入口

跳转到 PrologueScene 时需确保它能正常播放后回到 MenuScene。

### 1.4 完成/返回按钮移到墨量条下方 + 美化

**当前**：FinishButton 在左上角，半径14px，`rgba(30,30,30,0.25)` 背景 + ✓图标
**改动**：
- Y位置移到 InkMeter（墨量条）的下方（墨量条底部 + 8px间距）
- X位置保持左侧
- 视觉美化：增大到半径18px，图标改为更清晰的"←"返回箭头
- 点击检测区域（hitRadius）也相应增大
- **注意**：InkMeter 和 FinishButton 的Y位置可能需要配合 config.js 中的参数调整

### 1.5 墨量条美化

**当前**：InkMeter.js — 简单半透明胶囊 + 填充色 + 液面波动
**改动**（自由发挥，让它更好看）：
- 参考中国水墨风格：加宣纸质感的边框
- 液面波动增强，加入墨迹晕染感（边缘模糊）
- 墨量高时显示"浓墨"状态（更深颜色+微光），低时"淡墨"（颜色变淡变细）
- 保持功能不变，纯视觉提升

### 1.6 图鉴按钮改为透明风格

**当前**：GuideButton.js 用 `icon-guide.png` 图片渲染，有不透明背景
**改动**：
- 按钮本身半透明（alpha 0.5~0.7），hover/触摸时变亮
- 如果图片有不透明背景，用 `globalCompositeOperation` 或 `globalAlpha` 处理
- 目标：按钮融入画布背景，不突兀，但能被找到

---

## 禁忌

1. 不修改 store.js、constants.js
2. 不修改 EndScene.js、GuideScene.js、PlayScene.js（FinishButton的位置可改config参数）
3. ZIP最终大小必须 ≤ 8MB
4. 不删除任何现有功能

## 验证

1. `npm run build` 0错误
2. 开场动画文字更大、停留更久
3. 菜单标题上移，四个模式卡片不拥挤
4. 墨脉创世动画有重看入口
5. 返回按钮在墨量条下方，清晰可见
6. 墨量条有水墨质感
7. 图鉴按钮半透明融入背景
