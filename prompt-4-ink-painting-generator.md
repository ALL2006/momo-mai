# 提示词 4：水墨画壁纸生成器

## 你的任务
在项目 `E:\douyin-ai-hackathon-2026` 中实现"水墨画壁纸生成器"功能。这是一个独立场景，用Canvas程序化生成独特的水墨山水画。用户可以调参（或摇一摇），每次生成不同的画作。

## 项目背景
- 抖音AI黑客松参赛作品，水墨风Canvas游戏"墨脉"
- **纯离线HTML5 Canvas**，ZIP ≤ 8MB，运行在抖音APP WebView
- **技术栈**：Vite构建，纯Canvas渲染（60fps requestAnimationFrame），无DOM、无框架
- **架构**：Scene驱动，每个页面是一个Scene类，通过SceneManager切换
- **数据**：集中状态管理在 `store.js`（localStorage持久化）
- **构建**：`npm run build` 构建，`npm run zip` 打包

## 硬性约束
1. ZIP ≤ 8MB（当前5.3MB，新增功能不能引入新图片资源，纯Canvas程序化绘制）
2. 纯离线运行，禁止fetch/XMLHttpRequest/外部CDN
3. 移动端竖屏自适应（设计稿375×812）
4. 事件监听器在Scene.exit()时必须清理
5. 代码注释用中文
6. 每个文件顶部必须有标准化注释头：
```js
/**
 * @module PaintScene
 * @description 水墨画生成器——程序化生成独特水墨山水画
 * @exports PaintScene
 * @dependencies Scene, store, config, constants
 * @status complete
 */
```

## 需要先读的文件（了解项目架构）
1. `CLAUDE.md` — 项目规则
2. `src/store.js` — 重点看 `getNarrative('perSpiritCounts')`（可用的墨灵数据）、`getNarrative('totalSpiritCount')`
3. `src/constants.js` — `INK_CONFIG`（7种墨色的颜色值）、`SPIRIT_CONFIG`（墨灵图片路径）
4. `src/config.js` — 看 `modeConfig.modes`、`paper`（宣纸纹理参数）
5. `src/core/Scene.js` — Scene基类
6. `src/scenes/MenuScene.js` — 参考 `_generatePaperTexture()` 宣纸纹理生成方法
7. `src/scenes/ZenScene.js` — 禅墨模式（最接近"自由作画"的场景，参考其画布/笔画系统）
8. `src/effects/ParticleBurst.js` — 粒子效果
9. `src/utils/imageUtils.js` — `preloadTransparentSpiritImagesWithCache()` 和 `getSpiritImage(type)` 获取透明墨灵图片

## 水墨画生成器功能设计

### 入口
- 在 `config.js` 的 `modeConfig.modes` 数组中新增 `{ id: 'paint', name: '墨韵画坊', desc: 'AI水墨，一幅一世界', icon: '🖌' }`
- 在 `src/scenes/MenuScene.js` 的 `_switchToMode()` 方法中新增 `case 'paint'` 路由
- 动态import：`import('./PaintScene.js').then(({ PaintScene }) => { this.game.sceneManager.change(PaintScene); })`

### 核心算法：程序化水墨山水画

用Canvas绘制一幅完整的水墨山水画，分层绘制（从远到近）：

#### 层1：天空/留白（最底层）
- 宣纸色渐变底 `#f5f0e8` → 上方略灰
- 可选：淡淡的云纹（多个半透明椭圆叠加）

#### 层2：远山（最远，最淡）
- 用 **Perlin噪声简化版**（或多个正弦波叠加）生成山脊轮廓
- `rgba(26,26,26,0.08)` 超淡墨色填充山体
- 山脊线用 `ctx.bezierCurveTo` 绘制平滑曲线
- 远山2-3层，每层颜色加深一点点

#### 层3：中景山水
- 山体更实，`rgba(26,26,26,0.15~0.25)`
- 山上可有**墨点树**：小圆点簇（3-7个随机偏移的圆），模拟远处的树林
- 水面：水平带状区域，用淡墨+倒影（山体翻转+低透明度）

#### 层4：近景
- 最实的山/石：`rgba(26,26,26,0.3~0.5)`
- **松树/竹子**：
  - 树干：粗线条（lineWidth 3-5），微弯曲
  - 松针：短斜线簇，或圆形墨点簇
  - 竹子：直线+节点标记+竹叶（短弧线）
- 可以在画面角落画一两棵树

#### 层5：墨灵点缀
- 根据用户已收集的墨灵，在画面中散落1-3只小墨灵（用 `getSpiritImage`）
- 墨灵尺寸很小（15-25px），半透明，若隐若现
- 选用户拥有最多的墨灵类型

#### 层6：印章
- 右下角画一个红色方形印章（`rgba(194,58,43,0.7)` 方块 + 里面写"墨脉"）
- 这是中国水墨画的传统元素，增加文化感

#### 层7：题字（可选）
- 画面左上方竖排题字，内容从模板随机选：
  - "墨韵山居图"
  - "灵山问道"
  - "碧水墨韵"
  - "墨脉修行图"
  - "千灵万化图"
- 用竖排文字（每个字一行，从右到左排列）

### 程序化生成的关键函数

```js
// 简化版噪声（多个正弦波叠加，不需要完整Perlin）
function simpleNoise(x, seed) {
  return Math.sin(x * 0.01 + seed) * 0.3
       + Math.sin(x * 0.03 + seed * 2.1) * 0.15
       + Math.sin(x * 0.07 + seed * 0.7) * 0.08
       + Math.sin(x * 0.15 + seed * 3.3) * 0.04;
}

// 生成山脊路径
function generateMountainPath(canvasWidth, baseY, amplitude, seed) {
  const points = [];
  for (let x = 0; x <= canvasWidth; x += 4) {
    const y = baseY - (simpleNoise(x, seed) + 1) * amplitude;
    points.push({ x, y });
  }
  return points;
}
```

### 场景布局
1. **顶部工具栏**：
   - "重新生成" 按钮（刷新图标）
   - "风格"切换：淡墨/浓墨/彩墨（影响整体色调参数）
   - 墨脉余额显示
2. **画布区域**（占屏幕80%）：生成的画作
3. **底部提示**："摇一摇重新生成" 或 "点击重新生成"

### 交互
1. **点击"重新生成"**：用新的随机种子重新绘制（动画：宣纸卷起+展开效果）
2. **风格切换**：
   - 淡墨：所有墨色alpha降低30%
   - 浓墨：所有墨色alpha提高30%
   - 彩墨：山体用碧墨/青墨色调而非纯黑
3. **设备晃动重生成**：已有 `src/systems/DeviceShake.js`，可以import使用

### 生成动画（加分项）
画作不是瞬间出现，而是**从上到下逐行渲染**（模拟毛笔从上到下书写）：
- 用 `ctx.clip()` 逐行揭示
- 渲染总时长1.5秒
- 行进到山脊线时墨色"晕开"（一个小动画）

### 视觉风格
- 宣纸色底 `#f5f0e8`（和项目其他场景一致）
- 所有墨色使用 `rgba(26,26,26,0.x)` 系列（黑白灰为主）
- 彩墨模式才引入碧/青色调
- 印章红色 `rgba(194,58,43,0.7)`
- 整体风格参考中国画：留白多、层次分明

### 技术实现提示
- **离屏Canvas**：先在离屏Canvas上生成完整画作，然后一次性绘制到主Canvas
- **随机种子**：用 `Date.now()` 或简单递增数作为种子
- **性能**：生成计算只在用户触发时运行，不需要每帧计算
- **纹理**：复用MenuScene的宣纸噪声纹理生成方法，叠加在画作上增加纸张质感

## 完成后
1. `npm run build` 确保构建成功
2. 检查 submit.zip 大小是否仍 < 8MB
3. git commit 并 push
