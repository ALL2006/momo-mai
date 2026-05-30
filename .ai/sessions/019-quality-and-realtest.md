# Session 019：代码质量 + 真机验证 + 最终提交

> 优先级：P0（截止：5.31 12:00）
> 预计时长：1-2轮

## 启动指令

先读 E:\douyin-ai-hackathon-2026\CLAUDE.md 和 E:\douyin-ai-hackathon-2026\.ai\STATUS.md。

## 背景

- Session 017：构建验证+打包+服务器部署工作流 ✅
- Session 018：15墨灵完整性验证+清理非游戏资源（49MB→1.56MB）✅
- submit.zip (1.56MB) 已就绪
- 服务器已更新：https://www.masyun.site/momo/
- **作品硬性截止：5.31（明天）12:00**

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
3. 访问：https://www.masyun.site/momo/?v=19

**注意**：`public/assets/images/` 只能放 spirit-*.png 游戏资源，绝不能放海报/归档等非游戏文件（会被 Vite 打包进 dist，上次导致 ZIP 膨胀到 49MB）。

## 任务

### Part 1：代码质量审查
1. 重点审查 PlayScene.js（58KB，核心场景）：
   - Canvas 每帧是否有对象创建导致 GC 抖动
   - 事件监听 exit() 是否完整清理
   - 边界情况：空数组、除零、NaN 传播
2. 审查 4 个子模式的覆盖逻辑（FixedPlayScene/ChallengeScene/ZenScene）
3. 审查 EndScene → MenuScene → 再次进入各模式的流转是否完整
4. 审查图鉴面板 GuideScene 是否支持 15 个墨灵

### Part 2：真机效果验证
1. 手机访问 https://www.masyun.site/momo/?v=19
2. 验证：
   - BootScene → MenuScene 开场动画流畅
   - 点击进入模式选择 → 4 卡片显示
   - 逐一进入 4 种模式，绘画+回路闭合+墨灵诞生
   - 15 种墨灵是否能正常显示图片（不只是圆圈占位）
   - EndScene 评级+长卷展示正常
   - 返回 MenuScene → 再次进入不报错
3. 移动端竖屏布局：无横向滚动条、触摸响应流畅

### Part 3：最终提交
1. 修复所有发现的问题
2. 重新 `npm run build && npm run zip`
3. 确认 submit.zip < 8MB
4. 同步到服务器

## 验收标准
- 代码无严重质量问题
- 真机 4 模式流畅运行
- submit.zip 就绪，准备最终提交
