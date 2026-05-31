# 物理晃动手机 → 墨灵真实物理响应

## 项目背景

这是一个抖音AI创变者大赛（2026）的参赛作品——墨脉（水墨风Canvas游戏），使用 Phaser.js 风格但自研引擎（纯Canvas 2D渲染，无DOM UI）。项目路径：`E:\douyin-ai-hackathon-2026`

## 需求描述

实现"物理晃动手机，墨灵会真实物理晃动"的效果，甚至更好。分三个层次：

### 基础层
- 使用 `DeviceMotion API`（`window.addEventListener('devicemotion', ...)`）读取手机加速度计
- 晃动方向 = 墨灵被"推"的方向（加速度x/y映射到画布坐标）
- 晃动幅度 = 推力大小，带阻尼衰减（力不会无限累积）
- 静止时墨灵自然回归原位（弹簧力）

### 进阶层
- **不同稀有度的墨灵惯性不同**：
  - ★（墨鱼/墨蛇等）：惯性系数小，轻飘飘一晃就飞，像水中浮游
  - ★★（墨蝶/墨狐等）：中等惯性，晃动时有优雅的延迟跟随
  - ★★★（墨蛛/墨蝠/墨凤）：较大惯性，只做小幅漂移
  - ★★★★（墨龙）：几乎不动，只有微微颤动，像山岳般沉稳
- 晃动时墨灵的呼吸动画频率加快（像受惊了）
- 加速度变化时墨灵有短暂的"惊恐"状态渲染（眼睛变大或发光增强）

### 极致层
- **"震落"效果**：剧烈摇晃（加速度超过阈值）时：
  - 所有idle状态的墨灵被"震"成wander状态，向随机方向飞散
  - 晃动时墨灵间距离缩短，如果两灵被震到碰撞距离内，有概率触发**融合**
  - 融合时播放特殊"震融"粒子效果（与普通融合不同，更剧烈的爆裂感）
- **墨滴飞溅**：剧烈晃动时，墨灵身上甩出小墨滴粒子（用已有的ParticleBurst）
- **音效反馈**：晃动时播放低沉的"嗡"声（用AudioManager）

## 关键文件和代码结构

### 必须阅读的文件（按优先级）
1. `src/entities/SpiritManager.js` — 墨灵管理器，管理所有墨灵的生成/更新/渲染/融合
   - `Spirit` 类（内部类）：每个墨灵实体，有 phase(born→idle→wander)、position(x,y)、homeX/homeY、radius、spiritConf 等属性
   - `update(dt)` 方法：遍历所有墨灵更新状态机、漫游逻辑、排斥力
   - `spawnSpirit()` 方法：回路闭合时调用，判定墨灵类型
   - 融合检测在 `update()` 内部
2. `src/scenes/PlayScene.js` — 主游戏场景，持有 SpiritManager 实例
   - `this._spiritMgr` — SpiritManager 实例
   - `update(dt, input)` — 每帧更新
   - 墨灵生成已改为队列模式（`_spawnQueue` + `_processSpawnQueue`）
3. `src/config.js` — 所有参数集中管理，新参数应加在这里
   - `config.spirit` — 墨灵参数（radius/bornDuration/wanderSpeed/rarityGlow等）
4. `src/constants.js` — 墨灵类型定义（SPIRIT_CONFIG），每个墨灵有：
   - `rarity`：稀有度 1-4
   - `behavior.radius`：碰撞半径
   - `behavior.wanderSpeed`：漫游速度
   - `inkType`：对应墨色
5. `src/core/AudioManager.js` — 音效管理器

### 需要新建的文件
- `src/systems/DeviceShake.js` — 设备晃动检测模块

### 需要修改的文件
- `src/entities/SpiritManager.js` — Spirit类添加外力/加速度属性，update中施加DeviceShake的力
- `src/config.js` — 添加 `config.deviceShake` 参数块
- `src/scenes/PlayScene.js` — 在enter中初始化DeviceShake，在update中传递数据

## 技术约束

1. **纯Canvas 2D渲染**，所有UI都是Canvas绘制的，没有DOM
2. **移动端优先**，DeviceMotion API在iOS 13+需要用户授权（`DeviceMotionEvent.requestPermission()`）
3. **桌面端兼容**：没有加速度计时，用鼠标快速移动模拟（记录鼠标速度变化）
4. **性能**：墨灵数量可能到30+，每帧计算不能太重
5. **不要引入新的npm依赖**
6. **使用已有的系统**：ParticleBurst做粒子、AudioManager做音效、eventBus做事件通信

## 实现建议

### DeviceShake 模块设计
```javascript
// src/systems/DeviceShake.js
export class DeviceShake {
  constructor() {
    this._ax = 0; this._ay = 0;  // 平滑后的加速度
    this._rawAx = 0; this._rawAy = 0;  // 原始加速度
    this._intensity = 0;  // 晃动强度 0~1
    this._isShaking = false;  // 是否正在剧烈晃动
    this._permissionGranted = false;
    this._available = false;
    this._damping = 0.92;  // 阻尼系数
  }
  
  async requestPermission() { /* iOS授权 */ }
  
  update(dt) {
    // 1. 原始加速度 → 平滑加速度（低通滤波）
    // 2. 计算晃动强度 intensity = |a|的滑动平均
    // 3. 检测剧烈晃动（intensity > threshold → isShaking = true）
    // 4. 阻尼衰减
  }
  
  getForce() { return { x: this._ax, y: this._ay }; }
  getIntensity() { return this._intensity; }
  isShaking() { return this._isShaking; }
}
```

### Spirit 墨灵惯性系数设计
```javascript
// 在 config.spirit 中添加
deviceShake: {
  // 每种稀有度的惯性系数（越大越难推动）
  inertiaByRarity: { 1: 0.8, 2: 0.5, 3: 0.3, 4: 0.1 },
  // 弹簧回复力系数（越小回弹越慢）
  springForce: 0.03,
  // 剧烈晃动阈值
  shakeThreshold: 15,  // m/s²
  // 融合触发距离倍率（晃动时更容易触发融合）
  fusionDistanceMultiplier: 1.5,
}
```

### Spirit update 中的力的施加
在 Spirit 的位置更新中：
```
// 外力 = DeviceShake的加速度 × (1 / 惯性系数)
externalForce = shakeForce × (1 - inertiaByRarity[rarity])
// 弹簧回复力（拉回home位置）
springForce = (homePos - currentPos) × springCoefficient
// 最终位移 += (externalForce + springForce) × dt
```

## 重要提示

- 改完后运行 `npx vite build` 验证无语法错误
- iOS Safari 需要用户手势触发 `requestPermission()`，建议在第一次触摸画布时请求
- 在模拟器/桌面端没有加速度计，需要优雅降级（不报错，只是不生效）
- 动画参数用 easeOut 缓动，墨灵被推开后缓慢回弹，不要线性运动
