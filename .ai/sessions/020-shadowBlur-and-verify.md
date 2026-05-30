# Session 020：shadowBlur性能优化 + 真机验证 + 最终提交

> 优先级：P0（截止：5.31 12:00）
> 预计时长：1轮
> ⚠️ 这是提交前最后一轮代码修改

## 启动指令

先读 `E:\douyin-ai-hackathon-2026\CLAUDE.md` 和 `E:\douyin-ai-hackathon-2026\.ai\STATUS.md`。

## 背景

- Session 019：多代理4维度审计完成，修复10个P0/P1/P2问题
- submit.zip (1.56MB) 已就绪，服务器已更新
- **作品硬性截止：5.31（明天）12:00**
- 服务器地址：https://www.masyun.site/momo/?v=20

## 开发工作流

### 本地开发
1. `npm run dev` → http://localhost:3000
2. 修改 src/ → HMR 自动刷新

### 本地构建+打包
1. `npm run build` → dist/
2. `npm run zip` → submit.zip

### 本地代码→仓库
1. `git add . && git commit -m "描述" && git push`（main 分支，源码）

### 服务器部署（只拉构建产物）
1. 本地：`cd dist && git init && git add -A && git commit -m "deploy: 描述" && git branch -M deploy && git remote add origin https://gitee.com/haobinjun/momo-mai.git && git push -f origin deploy`
2. 服务器：`sudo chown -R ubuntu:ubuntu /var/www/momo/ && cd /var/www/momo && sudo rm -rf * && git clone -b deploy --single-branch https://gitee.com/haobinjun/momo-mai.git tmp && cp -r tmp/* . && rm -rf tmp && sudo chown -R www-data:www-data /var/www/momo/`
3. 访问：https://www.masyun.site/momo/?v=21

**注意**：`public/assets/images/` 只能放 spirit-*.png 游戏资源，绝不能放海报/归档等非游戏文件。

## 任务

### Part 1：shadowBlur 热路径优化（3处P1）

这3处是每帧渲染的高开销操作，优化后可显著降低移动端GPU负担。

#### 1a. ParticleBurst.js — 粒子发光分批渲染
**当前问题**：每个粒子都单独 save/restore + 设 shadowBlur → 每个粒子2次 shadowBlur 状态切换
**修复方案**：分两批渲染——先一批画所有粒子的发光（shadowBlur=cfg.glowBlur），再一批画所有粒子的高光点（shadowBlur=0）。把 2*N 次状态切换降为 2 次。

文件：`src/effects/ParticleBurst.js`，render() 方法，约 line 169-197

#### 1b. SpiritManager.js — 墨灵发光批量绘制
**当前问题**：每个墨灵都设 shadowBlur，★★★ 脉冲环加 shadowBlur=8，★★★★ 轨道粒子每个 shadowBlur=6
**修复方案**：收集所有需要 glow 的元素，在一个 save/restore 块里统一画完。轨道粒子的3个小点共享一次 shadowBlur 设置。

文件：`src/entities/SpiritManager.js`，render() 方法，约 line 940-1010

#### 1c. PlayScene.js — 笔画呼吸发光
**当前问题**：当前笔画(breathing=true)的每个点圆和梯形都带着 shadowBlur=4 渲染，一个笔画20-80+个点 = 40-160+次 shadowBlur 绘制
**修复方案**：先不带 shadowBlur 画完笔画主体，然后画一个带 shadowBlur 的模糊覆盖层（比如画一次完整的笔画轮廓path带发光）。或者更简单：只在最后画一个模糊的描边版本覆盖上去。

文件：`src/scenes/PlayScene.js`，`_renderStroke()` 方法，约 line 818-911

**⚠️ 重要：每修完一处就 `npm run build` 确认不报错，然后浏览器打开看效果是否正常。不要一次性改完再测。**

### Part 2：真机验证（手机浏览器）
1. 手机访问 https://www.masyun.site/momo/?v=21
2. 验证 4 种模式完整闭环：
   - **自由墨韵**：画回路→墨灵诞生→点"完成"→EndScene→"再画一幅"→回到MenuScene ✅
   - **定纸修行**：进入→画→结束→回MenuScene ✅
   - **墨灵祈唤**：挑战目标→完成→结束→回MenuScene ✅
   - **禅墨**：无限画→结束→回MenuScene ✅
3. 验证 15 种墨灵图片正常显示（打开图鉴面板看）
4. 验证画面流畅度是否改善（特别是画笔画时+多墨灵场景）

### Part 3：最终提交
1. `npm run build && npm run zip`
2. 确认 submit.zip < 8MB
3. 同步到服务器 deploy 分支
4. git push 源码

## Session 019 审计剩余问题（可选修复）

以下是 P2/P3 级别，时间够就修，不够就跳过：

### P2 可选
- `src/effects/InkScroll.js:205` — getImageData 每帧调用（应缓存为离屏Canvas）
- `src/scenes/MenuScene.js:825` — 宣纸纹理Canvas未限制最大尺寸
- `src/scenes/MenuScene.js:419` — 每帧 createRadialGradient + 字符串插值GC
- `src/scenes/FixedPlayScene.js:28` — 直接访问 InkMeter 私有属性
- `src/scenes/EndScene.js:690` — realmUp result 无 null check
- `src/scenes/EndScene.js:145` — _calcRating 空数组兜底

### P3 可选
- GuideScene 不使用 `store.narrative.discoveredAllTime` 跨局累积展示

## 验收标准
- shadowBlur 3处优化完成，视觉效果无回退
- 真机 4 模式流畅运行
- submit.zip 就绪
- 源码已 push
