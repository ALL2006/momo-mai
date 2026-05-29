# 抖音AI创变者·山西站黑客松作品

## 作品定位
{待定——确定创意后填写：做什么、给谁用、一句话说清}

## 技术栈
- **纯离线HTML5 Canvas**（单文件或多文件，ZIP ≤ 8MB）
- **构建工具**：Vite（开发时HMR，构建输出静态文件到dist/）
- **无后端、无API调用、无网络请求**
- 运行在抖音APP WebView内（移动端竖屏）

## 硬性约束（不可违反）
1. **ZIP ≤ 8MB**，入口 `index.html` 在根目录
2. **纯离线运行**：禁止 fetch / XMLHttpRequest / WebSocket / 外部CDN
3. **禁止外部跳转**：无 <a> 标签、无 window.location
4. **移动端自适应**：竖屏优先，不能出现横向滚动条
5. **try-catch 错误处理**：出错显示"哎呀，出错了，请重启试试吧~"
6. **数据存储**：只能用 localStorage
7. **内容合规**：无违法/侵权/不良内容

## 核心架构原则
1. **60fps Canvas渲染**：requestAnimationFrame，不用setInterval
2. **场景驱动**：所有页面都是Scene（BootScene→MenuScene→PlayScene→EndScene）
3. **事件解耦**：模块间通过eventBus通信，不直接调用
4. **配置集中**：所有可调参数在 config.js，AI调参只改这一个文件
5. **文件头注释规范**：每个文件顶部必须有标准化的 @module/@exports/@dependencies/@status 注释

## 项目结构
```
src/
├── main.js                 # 启动入口
├── config.js               # 所有可调参数
├── constants.js            # 事件名/状态枚举
├── eventBus.js             # 事件总线
├── tween.js                # 补间动画
├── store.js                # 集中状态
├── _templates/             # 模块蓝图（AI创建新模块时先读模板）
├── core/                   # 引擎层（Game/Scene/Input/Audio/Asset）
├── scenes/                 # 业务场景
├── entities/               # 游戏对象
├── ui/                     # UI组件
├── effects/                # 视觉特效
├── utils/                  # 工具函数
└── styles/                 # CSS
public/assets/              # 静态资源（图片/音频/数据）
```

## 开发规则

### ⚠️ 文档驱动原则（最重要 — 每轮必做）

每轮AI会话结束后，必须按顺序做以下4件事：

1. **写 `.ai/sessions/{N}-done.md`** — 本轮完成记录（完成/未完成/发现问题/改动文件清单）
2. **更新 `.ai/STATUS.md`** — 把新完成的内容标记为已完成，更新完成度
3. **生成 `.ai/sessions/{N+1}-xxx.md`** — 下一轮启动提示词（⚠️ 漏了这个等于接力断了！）
4. **判断标准：如果下一个AI读了旧文档会做错事，就必须更新CLAUDE.md或STATUS.md**

⚠️ **强制规则：AI在done.md末尾必须自己判断下一步做什么，写出下一轮的具体任务描述（Part 1/2/3）。下一个AI是你的分身，你要让它拿到就能干。不要列ABC方向让用户选，直接决定。**

### 代码规则
- Canvas操作只用 requestAnimationFrame
- 事件监听器在Scene.exit()时必须移除
- 注释用中文（评委是中国人）
- 颜色值统一HEX或RGBA，不混用
- 每个文件顶部必须有标准化注释头：
  ```js
  /**
   * @module PlayScene
   * @description 主玩法场景
   * @exports PlayScene
   * @dependencies SceneManager, EventBus, InputManager
   * @status scaffold    ← scaffold | partial | complete
   */
  ```

### 提交相关
- `npm run dev` 开发（HMR热更新）
- `npm run build` 构建到 dist/
- `npm run zip` 构建+打包为 submit.zip
- 提交时裁剪：只留 dist/ 内容，删 src/、docs/、.ai/、scripts/、node_modules/
- 海报截止：5.30（周六）17:30
- 作品硬性截止：5.31（周日）12:00

## 提交清单
- [ ] 海报（40cm×50cm，5.30 17:30截止）
- [ ] 项目说明文档（飞书文档链接）
- [ ] Demo演示视频
- [ ] 互动空间作品二维码（抖音虚拟创作平台）

## 关键链接

| 名称 | 链接 |
|------|------|
| 赛事指南 | https://rcnsc6ukcciy.feishu.cn/wiki/G9PqwSviAiGXCCknzAHckKPEnVb |
| 队伍报名表 | https://rcnsc6ukcciy.feishu.cn/share/base/form/shrcnv0njnUWlWqlgqHf4bba4Zb |
| 虚拟创作平台加白 | https://bytedance.larkoffice.com/share/base/form/shrcnLwvovqfB2UN3XxJwpE54Rh |
| 海报提交 | https://bytedance.larkoffice.com/share/base/form/shrcnJ316a5d54Yx1kdps0Nl0Qh |
| 作品提交 | https://bytedance.larkoffice.com/share/base/form/shrcn1lDGrpMOnTnoESmSfTtC0b |
