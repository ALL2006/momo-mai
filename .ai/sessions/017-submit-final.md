# 会话 017：最终打磨 + 提交准备

> 优先级：P0（截止日期紧迫）
> 预计时长：1-2轮

## 启动指令

先读 E:\douyin-ai-hackathon-2026\CLAUDE.md 和 E:\douyin-ai-hackathon-2026\.ai\STATUS.md。

## 背景

- plan-01（墨色扩展）✅ 完成
- plan-02（多模式扩展）✅ 完成（Session 016-B）
- plan-03（叙事持久化）✅ 完成（Session 016-C）
- **作品硬性截止：5.31（明天）12:00**
- **海报截止：5.30（今天）17:30**

## 任务

### Part 1：运行验证（必做）
1. `npm run dev` 启动开发服务器
2. 用 Playwright 打开 http://localhost:5173
3. 验证：
   - MenuScene模式选择面板显示正确（4个卡片）
   - 点击"自在墨绘"→PlayScene正常进入
   - 点击返回MenuScene→点击"定纸修行"→FixedPlayScene正常进入（Camera固定、底部栖息地）
   - 点击返回→点击"墨灵祈唤"→ChallengeScene正常进入（顶部挑战面板）
   - 点击返回→点击"禅墨"→ZenScene正常进入（无分数HUD、无墨量条）
4. 修复发现的任何运行时错误

### Part 2：最终构建
1. `npm run build` 确保构建成功
2. `npm run zip` 打包 submit.zip
3. 验证 ZIP < 8MB

### Part 3：发现并修复的已知问题
- FixedPlayScene栖息地可能与墨色栏位置重叠
- 禅墨模式截图按钮仅渲染图标，未实现功能（低优先级，时间紧可跳过）
- 检查所有模式的 EndScene→MenuScene→再次进入是否正常

## 验收标准
- 4种模式都能正常运行无报错
- submit.zip < 8MB
- 准备提交
