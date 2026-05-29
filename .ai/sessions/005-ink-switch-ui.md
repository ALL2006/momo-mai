# Session 005 — 四种墨切换 + 底部墨色栏UI

日期：2026-05-29
前置阅读：CLAUDE.md → STATUS.md → 本文档

---

## ⚠️ 强制规则

每轮AI在完成代码后必须做：
1. 写 `.ai/sessions/{N}-done.md`
2. 更新 `.ai/STATUS.md`
3. 生成 `.ai/sessions/{N+1}-xxx.md`（含强制规则段）
4. 判断标准：下一个AI读了旧文档会做错事，就必须更新

---

## ⚠️ 路径声明

**项目根路径：`E:\douyin-ai-hackathon-2026\``**

---

## 作品当前状态

Canvas引擎+宣纸+墨迹渲染完成。笔画管理器+端点连接+回路检测+金色光晕完成。气流光点引擎完成（光点沿回路流动+拖尾+发光）。现在需要让用户能切换四种墨——玄墨/朱墨/青墨/金墨，底部墨色栏UI。

## 本轮任务

### Part 1：底部墨色栏 UI

1. **`src/ui/InkBar.js`** — 底部墨色选择栏
   - 固定在画布底部，4个圆形墨色按钮（玄/朱/青/金）
   - 当前选中墨色有高亮边框 + 微放大效果
   - 金墨默认锁定（灰色+锁图标），诞生3只墨灵后解锁
   - 触摸/点击切换墨色，触发 `INK_CHANGED` 事件
   - 不遮挡画布绘制区域（点击墨栏区域不画笔画）

2. **InkBar 渲染**：
   - 背景：半透明暗色条（`rgba(30,30,30,0.3)`），高度56px
   - 每个墨色按钮：圆形（直径36px），间距均匀
   - 选中状态：外圈发光（`shadowBlur:8`），scale 1.1
   - 锁定状态：降低透明度0.4，中心画小锁图标（简单两条线即可）

3. **InkBar 接口**：
   - `constructor(width, height)` — 传入画布尺寸
   - `update(dt, input)` — 处理输入，检测是否点击了墨色按钮
   - `render(ctx)` — 绘制墨色栏
   - `getCurrentInk()` — 返回当前墨色类型
   - `unlockJin()` — 解锁金墨
   - `containsPoint(x, y)` — 判断点是否在墨栏区域内（PlayScene用，防止穿透）

### Part 2：集成到 PlayScene

1. PlayScene 实例化 InkBar
2. `update(dt, input)` 中先检查 `inkBar.containsPoint()`，如果点在墨栏上则不开始笔画
3. 墨色切换时更新 `_inkType`
4. `render()` 最后调用 `inkBar.render(ctx)`
5. `exit()` 中清理

### Part 3：不同墨色的视觉效果差异

在 `config.js` 的 `ink` 中为每种墨添加差异化参数：
```js
inkVariants: {
  xuan: { breathAmp: 0.6, breathFreq: 2.5 },   // 默认，平稳
  zhu:  { breathAmp: 1.2, breathFreq: 4.0 },   // 更剧烈的脉动
  qing: { breathAmp: 0.3, breathFreq: 1.5 },   // 缓慢柔和
  jin:  { breathAmp: 0.8, breathFreq: 3.0 },   // 华丽闪光
}
```
PlayScene 的 `_renderStroke` 根据当前墨色类型使用对应参数。

### Part 4：配置与常量

1. `constants.js` 新增 `EVENTS.INK_CHANGED = 'ink:changed'`
2. `config.js` 新增 `inkBar` 配置：
```js
inkBar: {
  height: 56,
  buttonSize: 18,   // 半径
  spacing: 20,      // 按钮间距
  bgColor: 'rgba(30,30,30,0.3)',
  activeGlow: 8,
  lockAlpha: 0.4,
}
```

### Part 5：验证

1. 底部出现4个墨色圆形按钮，默认选中玄墨（黑色）
2. 点击朱墨按钮，墨色变红，画出的笔画是红色
3. 点击青墨按钮，墨色变蓝绿
4. 金墨灰色锁定状态，点击无反应
5. 点击画布其他区域正常画笔画，不误触墨色栏
6. 无console报错

---

## 不做的事情（本轮不做）

- ❌ 不做墨灵系统
- ❌ 不做音效
- ❌ 不做粒子爆发
- ❌ 不做图鉴系统
- ❌ 金墨解锁条件只写方法签名，不实现诞生计数逻辑

## 约束

- 纯 Canvas 2D，不用第三方库
- 所有文件顶部加标准化注释头
- 注释用中文
- 不引入新的 npm 包
