# Session 019：多代理全面代码审计 + 真机验证 + 最终提交

> 优先级：P0（截止：5.31 12:00）
> 预计时长：1-2轮
> ⚠️ 必须使用 Workflow 多代理审计，不要单代理逐文件读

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

### Part 1：多代理全面代码审计（用 Workflow）

**必须用 Workflow 工具启动多代理并行审计**，至少覆盖以下维度：

#### 维度1：运行时崩溃风险
- 审查所有场景文件（PlayScene/FixedPlayScene/ChallengeScene/ZenScene/MenuScene/EndScene/GuideScene/BootScene）
- 检查：空值解引用、除零、NaN 传播、数组越界、undefined 属性访问
- 检查：事件监听 exit() 清理是否完整
- 检查：try-catch 是否覆盖所有可能失败的操作

#### 维度2：Canvas 性能隐患
- 检查：每帧是否有对象创建（new Array/new Object/闭包）导致 GC 抖动
- 检查：离屏 Canvas 缓存是否正确使用和清理
- 检查：shadowBlur/filter 等高开销操作是否在热路径中被滥用
- 检查：requestAnimationFrame 是否稳定运行

#### 维度3：场景流转完整性
- 检查：BootScene→MenuScene→模式选择→对应PlayScene→EndScene→MenuScene 完整闭环
- 检查：每个场景的 enter()/exit() 配对是否正确
- 检查：再次进入同一模式是否正常（状态重置）
- 检查：跨模式切换是否有残留状态

#### 维度4：墨灵系统完整性
- 检查：15个墨灵的判定规则是否都能触发
- 检查：墨灵图片加载失败时是否有回退（圆形占位）
- 检查：墨灵融合逻辑是否正确（碰撞检测+稀有度升级+冷却）
- 检查：图鉴面板 GuideScene 是否显示全部15个墨灵

**审计结果要汇总成问题清单，按严重程度排序（P0崩溃/P1功能异常/P2性能/P3体验）。**

### Part 2：修复 + 真机验证
1. 修复 Part 1 发现的所有 P0/P1 问题
2. 手机访问 https://www.masyun.site/momo/?v=19 验证
3. 验证 4 种模式都能正常进入和退出
4. 验证 15 种墨灵图片正常显示

### Part 3：最终提交
1. 修复后重新 `npm run build && npm run zip`
2. 确认 submit.zip < 8MB
3. 同步到服务器 deploy 分支

## 验收标准
- 多代理审计完成，问题清单已生成
- 所有 P0/P1 问题已修复
- 真机 4 模式流畅运行
- submit.zip 就绪，准备最终提交
