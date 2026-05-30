# Worker提示词：图鉴图标修复 + 返回按钮透明化

> 总控3输出，供worker AI执行
> 涉及文件：`src/scenes/GuideScene.js`、`src/scenes/PlayScene.js`（返回按钮部分）

---

## 一、图鉴图标问题分析

### 当前状态
- GuideScene的墨灵图标尺寸：`iconSize = 12`（半径），即24x24px显示
- 图片加载有fallback机制：如果图片加载失败显示彩色圆点
- 图片路径来自 `constants.js` 的 `SPIRIT_CONFIG[].imagePath`

### 需要排查的问题

1. **图标是否显示为图片还是彩色圆点？**
   - 检查 `_preloadImages()` 方法中图片加载是否成功
   - 检查 `imagePath` 路径是否正确（相对于构建后的路径）
   - 在Vite构建中，`./assets/images/spirit-xxx.png` 会被正确处理吗？

2. **24x24px是否太小？**
   - 在手机屏幕上24px非常小，用户可能看不清墨灵的细节
   - 建议放大到至少40x40px（iconSize = 20）

### 具体修改

```javascript
// GuideScene.js 中，找到 iconSize 的定义（在render方法或_getPanelLayout中）
// 原代码应该是类似：
const iconSize = 12;  // 半径

// 修改为：
const iconSize = 20;  // 半径，显示为40x40px
```

同时需要调整行间距，因为图标变大了：
```javascript
// 原代码的行间距
const rowGap = 24;

// 修改为
const rowGap = 32;  // 行间距加大以适配更大的图标
```

3. **如果图片确实没加载成功**：检查路径问题
   - `constants.js` 中 imagePath 是 `'./assets/images/spirit-moyu.png'` 这样的相对路径
   - 在Vite中，如果图片在 `public/assets/images/` 下，路径应该是 `/assets/images/spirit-moyu.png`（绝对路径，从public根开始）
   - **排查**：检查Vite配置中是否有静态资源处理的特殊设置
   - 如果需要修改路径，在 `constants.js` 中把 `./assets/images/` 改为 `/assets/images/`

**注意**：constants.js 的修改只限于 imagePath 前缀，不要改其他内容。

---

## 二、返回按钮（btn-back.png）处理

### 当前状态
- `public/assets/images/btn-back.png` 存在（40.87KB），但代码中**没有引用它**
- 当前返回按钮在 PlayScene.js 的 `_renderBackBtn()` 方法中是用Canvas绘制的圆形+箭头
- 用户说"AI没完成"——btn-back.png放好了但没接入代码

### 目标
1. 在代码中引用 `btn-back.png` 作为返回按钮的图标
2. 图片只保留箭头本身，背景透明

### 具体修改（PlayScene.js）

在 `_renderBackBtn()` 方法中：

```javascript
// 在 enter() 方法或类初始化时预加载图片
this._backBtnImg = new Image();
this._backBtnImg.src = './assets/images/btn-back.png';
```

```javascript
// 在 _renderBackBtn() 方法中，替换原来的Canvas绘制箭头逻辑
// 原代码是用Canvas画箭头，改为用图片渲染

_renderBackBtn(ctx) {
  // ... 保留原有的碰撞区域计算 ...

  // 检查图片是否加载完成
  if (this._backBtnImg && this._backBtnImg.complete && this._backBtnImg.naturalWidth > 0) {
    ctx.save();
    ctx.globalAlpha = 0.6;  // 半透明，与原设计一致
    const imgSize = bR * 1.2;  // 根据按钮大小缩放
    ctx.drawImage(
      this._backBtnImg,
      bX - imgSize / 2,
      bY - imgSize / 2,
      imgSize,
      imgSize
    );
    ctx.restore();
  } else {
    // fallback: 原来的Canvas绘制逻辑（保持不变作为降级方案）
    // ... 保留原代码 ...
  }
}
```

**注意**：
- 保留原来的fallback绘制逻辑，图片加载失败时不至于没有按钮
- `btn-back.png` 的背景需要是透明的（如果当前不是透明的，需要先处理图片）
- 如果 `btn-back.png` 背景不是透明的，用CSS Canvas处理：创建一个离屏Canvas，用globalCompositeOperation去掉白色背景

### btn-back.png 背景透明化

如果btn-back.png的背景不是透明的，在加载时做处理：

```javascript
// 在enter()中
this._backBtnImg = new Image();
this._backBtnImg.crossOrigin = 'anonymous';
this._backBtnImg.onload = () => {
  // 创建透明版本
  const c = document.createElement('canvas');
  c.width = this._backBtnImg.naturalWidth;
  c.height = this._backBtnImg.naturalHeight;
  const cctx = c.getContext('2d');
  cctx.drawImage(this._backBtnImg, 0, 0);
  const imageData = cctx.getImageData(0, 0, c.width, c.height);
  const data = imageData.data;
  // 将接近白色的像素设为透明
  for (let i = 0; i < data.length; i += 4) {
    if (data[i] > 230 && data[i+1] > 230 && data[i+2] > 230) {
      data[i+3] = 0;  // alpha设为0
    }
  }
  cctx.putImageData(imageData, 0, 0);
  const transparentImg = new Image();
  transparentImg.src = c.toDataURL('image/png');
  this._backBtnImgTransparent = transparentImg;
};
this._backBtnImg.src = './assets/images/btn-back.png';
```

---

## 三、禁忌

1. **不修改** `InkScroll.js`、`ZenScene.js`、`FixedPlayScene.js`、`ChallengeScene.js`、`ChallengeManager.js`、`SaveManager.js`、`store.js`
2. 修改 `constants.js` 只限 imagePath 路径前缀（如果有路径问题的话）
3. `GuideScene.js` 只改图标尺寸和行间距
4. `PlayScene.js` 只改 `_renderBackBtn()` 方法和 `enter()` 中新增图片加载
5. **不要**修改 ZenScene.js 中的返回按钮（ZenScene继承PlayScene，改PlayScene就够了）

## 四、验证

1. `npm run build` 0错误
2. `npm run dev` 本地验证：
   - 图鉴中墨灵图标是否显示为图片（而非彩色圆点）
   - 图标大小是否舒适（40x40px左右）
   - 游戏中返回按钮是否使用btn-back.png图片
   - 返回按钮背景是否透明
   - 原有功能（点击返回、碰撞检测）正常
