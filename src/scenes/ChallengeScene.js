/**
 * @module ChallengeScene
 * @description 墨灵祈唤模式——目标驱动·召唤特定墨灵
 *              继承FixedPlayScene（固定画布+有限墨量）
 *              ChallengeManager显示当前目标，完成后弹出墨灵故事卡片
 *              多个目标串联（简单→困难）
 * @exports ChallengeScene
 * @dependencies FixedPlayScene, config, constants, eventBus, ChallengeManager
 * @status complete
 */

import { FixedPlayScene } from './FixedPlayScene.js';
import { config } from '../config.js';
import { SPIRIT_CONFIG, INK_TYPES, EVENTS } from '../constants.js';
import { eventBus } from '../eventBus.js';
import { ChallengeManager } from '../systems/ChallengeManager.js';
import { dist } from '../utils/math.js';

export class ChallengeScene extends FixedPlayScene {
  enter() {
    super.enter();

    // ─── 挑战管理器 ───
    this._challengeMgr = new ChallengeManager();

    // ─── 覆盖墨量为祈唤模式 ───
    const challengeCfg = config.modeConfig.challenge;
    const inkAmount = Math.round(config.inkMeter.maxInk * challengeCfg.inkRatio);
    if (this._inkMeter) {
      this._inkMeter._ink = inkAmount;
      this._inkMeter._maxInk = inkAmount;
    }

    // ─── 覆盖LOOP_DETECTED监听——通知ChallengeManager + 嵌套检测 ───
    // 父类已经监听了LOOP_DETECTED，我们在这里额外通知ChallengeManager
    this._unsubChallengeLoop = eventBus.on(EVENTS.LOOP_DETECTED, (data) => {
      this._challengeMgr.onLoopDetected(this._inkType);

      // 嵌套回路检测：判断新回路中心是否在已有回路内
      if (!this._challengeMgr._progress.hasNestedLoop && data.loop && data.loop.nodes) {
        const loops = this._loopDetector.getLoops();
        if (loops.length >= 2) {
          // 计算新回路中心
          const newNodes = data.loop.nodes;
          let ncx = 0, ncy = 0;
          for (const n of newNodes) { ncx += n.x; ncy += n.y; }
          ncx /= newNodes.length;
          ncy /= newNodes.length;

          // 检查新回路中心是否在某个已有回路内部（点在多边形内）
          for (const existingLoop of loops) {
            if (existingLoop.nodes === newNodes) continue; // 跳过自己
            if (this._pointInPolygon(ncx, ncy, existingLoop.nodes)) {
              this._challengeMgr.onNestedLoop();
              break;
            }
          }
        }
      }
    });

    // ─── 监听墨灵诞生——通知ChallengeManager ───
    // SpiritManager在spawnSpirit时emit SPIRIT_BORN
    this._unsubChallengeSpirit = eventBus.on(EVENTS.SPIRIT_BORN, (data) => {
      if (data && data.spiritType) {
        this._challengeMgr.onSpiritBorn(data.spiritType);
      }
    });

    // ─── 监听融合事件 ───
    this._unsubChallengeFusion = eventBus.on(EVENTS.SPIRIT_FUSION, (data) => {
      this._challengeMgr.onFusion();
    });

    // ─── 面板尺寸 ───
    this._panelHeight = challengeCfg.panelHeight;
  }

  update(dt, input) {
    super.update(dt, input);

    // ─── 更新挑战管理器 ───
    this._challengeMgr.update(dt);
  }

  render(ctx) {
    super.render(ctx);

    // ─── 渲染挑战目标面板（在栖息地上方） ───
    const panelY = this.height - this._habitatHeight - this._panelHeight;
    this._challengeMgr.renderPanel(ctx, this.width, panelY);

    // ─── 渲染故事卡片（全屏覆盖） ───
    this._challengeMgr.renderStoryCard(ctx, this.width, this.height);
  }

  exit() {
    super.exit();
    if (this._unsubChallengeLoop) this._unsubChallengeLoop();
    if (this._unsubChallengeSpirit) this._unsubChallengeSpirit();
    if (this._unsubChallengeFusion) this._unsubChallengeFusion();
    if (this._challengeMgr) this._challengeMgr.clear();
  }

  /**
   * 点在多边形内检测（射线法）
   */
  _pointInPolygon(px, py, polygon) {
    if (!polygon || polygon.length < 3) return false;
    let inside = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      const xi = polygon[i].x, yi = polygon[i].y;
      const xj = polygon[j].x, yj = polygon[j].y;
      if (((yi > py) !== (yj > py)) &&
          (px < (xj - xi) * (py - yi) / (yj - yi) + xi)) {
        inside = !inside;
      }
    }
    return inside;
  }
}
