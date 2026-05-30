# Session 018：代码质量检查 + 真机效果验证

> 优先级：P0（截止：5.31 12:00）
> 预计时长：1-2轮

## 启动指令

先读 E:\douyin-ai-hackathon-2026\CLAUDE.md 和 E:\douyin-ai-hackathon-2026\.ai\STATUS.md。

## 背景

- Session 017 完成了构建验证 + 打包 + 服务器部署
- submit.zip (832KB) 已就绪
- 服务器已更新：https://www.masyun.site/momo/
- **作品硬性截止：5.31（明天）12:00**

## 开发工作流（务必遵守）

### 本地开发
1. `npm run dev` 启动开发服务器（port 3000）
2. 浏览器访问 http://localhost:3000
3. 修改 src/ 下的代码，HMR 自动刷新

### 本地构建
1. `npm run build` — 构建到 dist/
2. `npm run zip` — 构建 + 打包 submit.zip

### 本地代码与仓库同步
1. 代码在 src/ 下修改
2. `git add . && git commit -m "描述" && git push` — 推送到 gitee main 分支

### 服务器部署（只拉构建产物）
1. 本地构建后，进入 dist/ 目录：
   ```bash
   cd E:\douyin-ai-hackathon-2026\dist
   git init
   git add -A
   git commit -m "deploy: 描述"
   git branch -M deploy
   git remote add origin https://gitee.com/haobinjun/momo-mai.git
   git push -f origin deploy
   ```
2. 服务器拉取：
   ```bash
   sudo rm -rf /var/www/momo/*
   cd /var/www/momo
   git clone -b deploy --single-branch https://gitee.com/haobinjun/momo-mai.git tmp
   cp -r tmp/* .
   rm -rf tmp
   sudo chown -R www-data:www-data /var/www/momo/
   ```
3. 访问 https://www.masyun.site/momo/ 验证

**注意**：服务器 `/home/ubuntu/momo-mai/` 已有源码仓库（main 分支），不要混淆。部署只用 deploy 分支的构建产物。

## 任务

### Part 1：代码质量检查
1. 逐一审查 4 个模式场景的代码质量：
   - PlayScene.js（主模式，~58KB）
   - FixedPlayScene.js（定纸修行）
   - ChallengeScene.js（墨灵祈唤）
   - ZenScene.js（禅墨）
2. 重点检查：
   - 是否有未处理的边界情况（空值、除零、越界）
   - 是否有死代码或未使用的变量
   - Canvas 渲染是否有性能隐患（每帧创建对象、频繁 GC）
   - 事件监听是否正确清理
3. 检查 MenuScene 模式选择面板的 4 卡片点击区域是否正确
4. 检查 EndScene → MenuScene → 再次进入各模式的流转是否完整

### Part 2：真机效果验证
1. 手机访问 https://www.masyun.site/momo/（加 ?v=18 清缓存）
2. 验证 4 种模式都能正常进入和退出
3. 验证触摸绘画（手指画墨迹→回路闭合→墨灵诞生）
4. 检查移动端竖屏布局是否正确（不能有横向滚动条）
5. 如果发现 bug，立即修复并重新部署

### Part 3：最终提交确认
1. 修复 Part 1/2 发现的所有问题后重新 `npm run build && npm run zip`
2. 确认 submit.zip < 8MB
3. 确认 dist/ 产物已同步到服务器 deploy 分支

## 验收标准
- 代码审查无严重问题
- 真机 4 种模式都能正常运行
- submit.zip 就绪，准备提交
