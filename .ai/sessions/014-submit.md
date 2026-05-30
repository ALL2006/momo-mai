# Session 014 — 比赛提交（海报+飞书文档+Demo视频）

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

## 当前状态

- **所有代码功能已完成**（13/13 产品建议已实施）
- 构建通过，线上 200 OK：https://www.masyun.site/momo/
- Git：已push到origin/main
- ZIP：submit.zip 已生成

## ⚠️ 截止时间

- **海报截止**：5.30（今天）17:30
- **作品硬性截止**：5.31（明天）12:00

## 任务：非代码交付物

### Part 1：飞书项目说明文档更新

- **飞书链接**: https://bcnzlgjq74c3.feishu.cn/wiki/RMYawr6dtiuvWekL3JBcyTlgnzh
- **documentId**: `NUAMdUhQXop3CNxOuU9ciMwsnie`
- **读写方式**: `mcp__feishu-mcp__get_feishu_document_blocks` / `batch_update_feishu_block_text`
- 先读飞书文档确认当前内容，然后更新：
  - 产品功能列表（新增：融合系统、积分评级、墨色切换创新）
  - 技术亮点（纯Canvas2D、零依赖、融合算法）
  - 可能需要截图/录屏辅助

### Part 2：海报提示词准备

- 海报规格：40cm×50cm
- 需要设计海报提示词（给豆包/DALL-E等工具）
- 主题：水墨画+AI，墨脉作品
- 关键词：宣纸纹理、墨灵、回路、融合、金墨

### Part 3：Demo演示视频

- 录制操作视频（手机录屏）
- 展示核心玩法：画墨迹→回路闭合→墨灵诞生→融合→积分评级
- 上传到视频平台或直接提交

## 约束

- ZIP ≤ 8MB（已满足，当前 submit.zip 约 823KB）
- 所有文件顶部加标准化注释头
- 注释用中文
