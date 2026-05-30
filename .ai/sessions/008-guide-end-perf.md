# Session 008 — 图鉴按钮 + EndScene + 性能优化 + 构建打包

日期：2026-05-30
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

**项目根路径：`E:\douyin-ai-hackathon-2026\`**

---

## 作品当前状态

Canvas引擎+宣纸+墨迹渲染完成。笔画管理+端点连接+回路检测+金色光晕完成。气流光点引擎完成。四种墨切换+底部墨色栏完成。墨灵系统完成。**墨灵点击交互+粒子爆发+音效系统完成。** 核心玩法（画→连→闭合→墨灵→交互→音效）已全部串通。

现在需要完善场景流转闭环（图鉴+EndScene）+ 性能优化 + 构建打包。

## 本轮任务

### Part 1：图鉴按钮

1. **`src/ui/GuideButton.js`** — 右上角图鉴按钮
   - 圆形按钮，半径20px，半透明深色背景
   - 内部用Canvas绘制简化「书」图标（方形+中线）
   - 点击触发事件 `EVENTS.GUIDE_OPEN`
   - 在PlayScene的render()中最顶层渲染（墨色栏之前）
   - 位置：右上角，距边缘16px

2. **PlayScene 集成**：
   - 实例化 GuideButton
   - update() 中处理按钮输入（在墨灵检测之前）
   - 点击按钮时暂停游戏 + 打开GuideScene
   - render() 中渲染
   - exit() 清理

### Part 2：EndScene 更新

1. **`src/scenes/EndScene.js`** — 重写为墨脉主题
   - 深色背景（墨色）+ 宣纸纹理
   - 显示统计：
     - 收集的墨灵数量
     - 画了多少条笔画
     - 检测到多少个回路
   - 「再画一幅」按钮 → 切换回PlayScene
   - 数据从store.js读取（PlayScene退出时写入）

2. **数据流**：
   - PlayScene 在特定触发时（如双击墨栏区域或其他交互）写入统计到store
   - EndScene 读取store中的统计数据

3. **场景流转**：
   - MenuScene → 点击开始 → PlayScene
   - PlayScene → 触发结束 → EndScene
   - EndScene → 点击重玩 → PlayScene

### Part 3：性能优化

1. **离屏Canvas缓存已完成笔画**：
   - 每次笔画完成后，将所有已完成笔画渲染到离屏Canvas
   - render() 时直接 drawImage 而不是逐笔画重绘
   - 只在笔画列表变化时重新生成缓存

2. **对象池（粒子）**：
   - ParticleBurst 中粒子用预分配数组，减少GC
   - 死亡粒子标记为inactive而非splice移除

3. **帧率稳定**：
   - 确保shadowBlur只在小范围内使用（墨灵、粒子）
   - 已完成笔画缓存后shadowBlur几乎不触发

### Part 4：构建打包

1. **安装terser**：
   ```
   npm install -D terser
   ```

2. **构建测试**：
   ```
   npx vite build
   ```

3. **ZIP打包验证**：
   ```
   npm run zip
   ```
   确认 submit.zip ≤ 8MB

4. **修复所有构建警告/错误**

---

## 不做的事情（本轮不做）

- ❌ 不做拖拽墨灵
- ❌ 不做复杂图鉴面板（只做触发按钮和基础场景框架）
- ❌ 不做背景音乐
- ❌ 不用任何音频文件

## 约束

- 纯 Canvas 2D，不用第三方库
- 所有文件顶部加标准化注释头
- 注释用中文
- 不引入新的 npm 包（terser除外，它是devDependency构建工具）
- ZIP ≤ 8MB
