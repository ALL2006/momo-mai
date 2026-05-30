# 墨脉项目 — 总控3交接文档

> 总控2于 2026-05-31 编写。你是总控3，接手这个项目的代码审校和任务拆解工作。

## 一、项目基本信息

- **项目名**：墨脉（Momai）— "让墨活过来"
- **项目路径**：`E:\douyin-ai-hackathon-2026`
- **技术栈**：纯离线 HTML5 Canvas + Vite，ZIP ≤ 8MB，跑在抖音 WebView 里
- **架构**：场景驱动 + 事件解耦 + 配置集中，~45个源文件，~5500+行代码
- **线上地址**：https://www.masyun.site/momo/
- **构建命令**：`npm run dev` / `npm run build` / `npm run zip`

## 二、总控的角色定义

你的工作方式：

1. **审代码** — 读源码，找bug，找冲突
2. **拆任务** — 把用户的需求拆成可执行的提示词，喂给worker AI
3. **验结果** — worker交活后验证是否正确、是否跟已有代码冲突
4. **不管具体编码** — 你审、你拆、你验证，不动手写代码

每轮对话用户会告诉你"做什么"，你输出提示词文件到 `docs/` 目录，用户拿去新开会话喂给worker。

## 三、项目代码架构

```
src/
├── app.js                    # 入口，Canvas初始化 + 场景切换
├── config.js                 # 集中配置（墨色、评分、墨灵参数等）
├── constants.js              # 常量（墨灵定义SPIRIT_CONFIG、叙事文案、里程碑等）
├── store.js                  # 全局状态管理（localStorage持久化）
│
├── core/
│   ├── Scene.js              # 场景基类
│   ├── Camera.js             # 相机系统（缩放+平移）
│   └── RevealManager.js      # 渐进揭示系统
│
├── scenes/
│   ├── MenuScene.js          # 主菜单（42.9KB，最大文件）
│   ├── PlayScene.js          # 自在墨绘模式（61.1KB，核心游戏逻辑）
│   ├── FixedPlayScene.js     # 定纸修行模式（extends PlayScene）
│   ├── ChallengeScene.js     # 墨灵祈唤模式（extends FixedPlayScene）
│   ├── ZenScene.js           # 禅墨模式（extends PlayScene）
│   ├── EndScene.js           # 结算场景（评级+长卷+统计+里程碑）
│   └── GuideScene.js         # 图鉴场景
│
├── effects/
│   └── InkScroll.js          # 墨脉长卷（814行，纵向卷轴渲染）
│
├── systems/
│   ├── SpiritManager.js      # 墨灵管理（生成、行为、渲染）
│   ├── StrokeManager.js      # 笔画管理
│   ├── LoopDetector.js       # 回路检测
│   ├── ConnectionDetector.js # 连接检测
│   ├── InkMeter.js           # 墨量计
│   ├── ChallengeManager.js   # 挑战目标管理（7关）
│   ├── SaveManager.js        # 存档管理（CRUD+缩略图）
│   └── NarrativeRenderer.js  # 叙事文字渲染（毛笔字风格）
│
└── utils/
    ├── bgImage.js            # 背景图片加载工具
    └── ...
```

## 四、四种游戏模式（全部已完成）

### 模式一：自在墨绘 → PlayScene.js
无限画布（缩放+平移），15种墨灵，7种墨色渐进解锁，融合系统，墨量管理，渐进揭示UI。

### 模式二：定纸修行 → FixedPlayScene.js
固定画布+墨量减半+墨灵栖息地（墨潭）。栖息地有完整生态：同类吸引、异类排斥、2%/秒繁衍概率、后代rarity+1，上限20只。

### 模式三：墨灵祈唤 → ChallengeScene.js + ChallengeManager.js
5+2=7关串联挑战：画回路→3回路→朱墨回路→★★★墨灵→融合→**召唤墨凤**→**召唤墨龙**→嵌套回路。完成后弹出故事卡片。

### 模式四：禅墨 → ZenScene.js
无目标、无分数、无墨量限制。墨灵永不消失，笔画永不渐隐。右上角截图按钮（点击→canvas导出→DOM覆盖层长按保存）。

## 五、已完成的功能清单

以下是经过多轮AI接力后**全部完成**的功能，不需要再改：

| 功能 | 实现文件 | 状态 |
|------|----------|------|
| 墨脉长卷纵向卷轴（图片+文字混合渲染） | InkScroll.js (814行) | ✅ |
| 5种段落类型渲染（loop/spirit/fusion/rare/inkUnlock） | InkScroll.js | ✅ |
| 纵向展开动画（100px/秒+金色前沿光效） | InkScroll.js | ✅ |
| 横向紧凑模式（MenuScene底部跨局长卷） | InkScroll.renderHorizontal() | ✅ |
| S/A级金色描边装饰 | InkScroll.js | ✅ |
| store.addScrollSegment 自动补充字段 | store.js | ✅ |
| 5处长卷写入点（回路/墨灵/融合/稀有/解锁） | PlayScene.js | ✅ |
| EndScene存档确认卡片（金色14px"已保存为XX之卷"） | EndScene.js | ✅ |
| 双按钮布局（"返回"+"再来一局"） | EndScene.js | ✅ |
| MenuScene档案按钮放大（100×36，14px字号） | MenuScene.js | ✅ |
| 存档面板交互（点击加载/续接按钮/外部关闭） | MenuScene.js | ✅ |
| 15张墨灵PNG图片渲染 | SpiritManager.js | ✅ |
| 7种墨色色带+5种印章+卷轴杆+宣纸底纹 | InkScroll.js + assets/ | ✅ |
| 挑战7关（含墨凤/墨龙召唤） | ChallengeManager.js | ✅ |
| 栖息地生态（吸引排斥+繁衍） | FixedPlayScene.js | ✅ |
| 禅墨截图功能（闪白+DOM长按保存） | ZenScene.js | ✅ |
| 画布缩略图存档 | SaveManager.js | ✅ |
| 叙事里程碑系统（跨局持久化） | constants.js + NarrativeRenderer.js | ✅ |
| 自动命名存档（龙吟之卷/百灵之卷等） | store.js | ✅ |

**构建状态**：`npm run build` 42模块零错误，submit.zip = 3.9MB ≤ 8MB。

## 六、禁区文件（绝对不要动）

这些文件已被其他AI改完并验证通过，改了会破坏已有功能：

- `src/effects/InkScroll.js` — 纵向卷轴，刚重写完
- `src/scenes/ZenScene.js` — 禅墨模式，截图刚加完
- `src/scenes/FixedPlayScene.js` — 栖息地生态刚改完
- `src/scenes/ChallengeScene.js` — 挑战模式刚改完
- `src/systems/ChallengeManager.js` — 7关挑战定义
- `src/systems/SaveManager.js` — 缩略图+存档CRUD
- `src/store.js` — segment字段增强+_pendingThumbnail
- `src/scenes/PlayScene.js` — 5处长卷写入点

## 七、设计决策记录

以下不是bug，是有意为之的设计选择，不要试图"修复"：

1. **积分与长卷并存** — 墨脉长卷是视觉灵魂，传统数字积分+评级是游戏反馈。双轨并存比单轨更安全。
2. **存档最多5个** — `MAX_SAVES = 5`，有上限。
3. **截图用DOM覆盖层而非系统分享** — 抖音WebView里 `navigator.share` 不可靠，长按保存最稳妥。

## 八、美术资源清单

所有图片在 `public/assets/images/` 目录：

**卷轴素材**：scroll-rod-left.png, scroll-rod-right.png, scroll-paper-strip.png, scroll-frame.png, scroll-divider.png, scroll-border-h.png, scroll-title-deco.png

**印章素材**：seal-loop.png, seal-spirit.png, seal-fusion.png, seal-rare.png, seal-saved.png

**色带素材**：ink-unlock-xuan/zhe/zhu/bi/qing/zi/jin.png（各100×400）

**墨灵素材**：spirit-moyu/moshe/modie/molu/moxiong/moque/mohu/mohe/mowa/mogui/mojing/mozhu/mofu/mofeng/molong.png（共15张）

## 九、部署信息

- **服务器**：ubuntu@42.193.116.137
- **部署路径**：`/var/www/momo/`
- **线上地址**：https://www.masyun.site/momo/
- **Nginx配置**：`/etc/nginx/sites-enabled/masyun.conf` 中的 `location ^~ /momo/` 块
- **部署方式**：本地 `npm run build` → `tar czf` → `scp` → 服务器 `tar xzf` 到 `/var/www/momo/`

## 十、总控2的工作记录（供参考）

总控2在本轮对话中完成了：

1. 接手上一个总控的上下文，审校 `save-flow-prompt.md` 发现6处代码冲突（上一个总控只修了3处）
2. 输出修正版 `docs/save-flow-prompt-v2.md`，worker执行成功
3. 对照旧分析文档逐项核对代码，发现9个"未实现"中8个已被修掉
4. 输出 `docs/zen-screenshot-prompt.md`，worker执行成功
5. 部署到线上服务器，全部200验证通过

历史提示词文件（供参考格式）：
- `docs/save-flow-prompt.md` — 原版（有冲突，不要直接用）
- `docs/save-flow-prompt-v2.md` — 修正版（已执行完成）
- `docs/zen-screenshot-prompt.md` — 禅墨截图（已执行完成）

## 十一、总控3的工作起点

从这一行开始，是你的领域。用户会告诉你接下来要做什么。

你的第一个动作应该是：**读完这个文档，确认理解，然后等用户下达任务。**

输出提示词时，写到 `docs/` 目录下，文件名用 `[task-name]-prompt.md` 格式。
