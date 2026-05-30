/**
 * @module ZenScene
 * @description 禅墨模式——纯粹体验
 *              继承PlayScene
 *              移除：分数HUD、完成按钮、墨量限制
 *              保留：墨色栏、图鉴按钮、墨灵系统
 *              墨灵永不消失（注释掉渐隐逻辑）
 *              增加截图按钮（预留）
 * @exports ZenScene
 * @dependencies PlayScene, config, constants, eventBus
 * @status complete
 */

import { PlayScene } from './PlayScene.js';
import { config } from '../config.js';
import { REVEAL_STAGES } from '../constants.js';

export class ZenScene extends PlayScene {
  enter() {
    super.enter();

    // ─── 禅墨模式：墨量无限 ───
    // 覆盖InkMeter的消耗逻辑——让它永不耗尽
    this._zenInk = true;
    if (this._inkMeter) {
      // 设置极大的墨量
      this._inkMeter._ink = 99999;
      this._inkMeter._maxInk = 99999;
    }

    // ─── 隐藏完成按钮（禅墨不结束） ───
    this._finishBtn.setVisible(false);

    // ─── 笔画永不渐隐 ───
    this._zenNoFade = true;

    // ─── 立即显示所有UI ───
    this._reveal.reveal(REVEAL_STAGES.INK_BAR);
    this._reveal.reveal(REVEAL_STAGES.SCORE_HUD);
    this._reveal.reveal(REVEAL_STAGES.GUIDE_FINISH);
    this._inkBar.setVisible(true);
    this._guideBtn.setVisible(true);

    // ─── 截图按钮预留 ───
    this._screenshotBtnVisible = true;
    this._screenshotBtnAlpha = 0;

    // ─── 墨灵永不消失标记 ───
    // 在SpiritManager中，我们通过让出生时间设为当前时间来防止渐隐
    this._zenSpiritImmortal = true;
  }

  update(dt, input) {
    this._time += dt;

    // ─── 截图按钮渐显 ───
    if (this._screenshotBtnAlpha < 1) {
      this._screenshotBtnAlpha = Math.min(1, this._screenshotBtnAlpha + dt * 2);
    }

    // ─── 覆盖：禁用双指缩放，锁定Camera ───
    input.resetPinchState();
    if (this._camera) {
      this._camera.scale = 1;
      this._camera.offsetX = 0;
      this._camera.offsetY = 0;
      this._camera._targetScale = 1;
      this._camera.update(dt);
    }

    // ─── 墨色栏 ───
    this._inkBar.update(dt, input);
    this._inkType = this._inkBar.getCurrentInk();

    // ─── 墨量计（禅墨模式下永不耗尽） ───
    // 每帧恢复满墨量
    if (this._inkMeter) {
      this._inkMeter._ink = 99999;
      this._inkMeter._depleted = false;
      this._inkMeter.setInkType(this._inkType);
      this._inkMeter.reveal();
      this._inkMeter.update(dt);
    }

    const inBar = this._inkBar.containsPoint(input.x, input.y);

    // ─── UI按钮 ───
    let inputConsumed = false;
    if (input.justPressed && !inBar && !this._transitioning) {
      // 图鉴按钮
      if (this._guideBtn.containsPoint(input.x, input.y)) {
        this._guideBtn.update(dt, input);
        inputConsumed = true;
      }
      // 完成按钮（禅墨模式下也可以结束，但隐藏了）
      else if (this._finishBtn.update(dt, input)) {
        inputConsumed = true;
        this._triggerEnd();
      }
    }

    // 隐藏完成按钮
    this._finishBtn.setVisible(false);

    // ─── 墨灵点击 ───
    if (input.justPressed && !inBar && !inputConsumed) {
      const worldPos = this._camera.screenToWorld(input.x, input.y);
      const hitSpirit = this._spiritMgr.hitTest(worldPos.x, worldPos.y, this._time);
      if (hitSpirit) {
        this._spiritMgr.react(hitSpirit, this._time);
        this._audioMgr.playSpiritTap();
      } else {
        // 开始新笔画（不检查墨量）
        const worldPt = this._camera.screenToWorld(input.x, input.y);
        this._currentStroke = {
          points: [{ x: worldPt.x, y: worldPt.y, time: this._time }],
          inkType: this._inkType,
        };
        this._audioMgr.init();
      }
    }

    // ─── 持续记录笔画点 ───
    if (input.isDown && this._currentStroke) {
      const worldPos = this._camera.screenToWorld(input.x, input.y);
      const pts = this._currentStroke.points;
      const last = pts[pts.length - 1];
      const dx = worldPos.x - last.x;
      const dy = worldPos.y - last.y;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d >= config.ink.minSampleDist) {
        pts.push({ x: worldPos.x, y: worldPos.y, time: this._time });
      }
    }

    // ─── 结束笔画 ───
    if (input.justReleased && this._currentStroke) {
      if (this._currentStroke.points.length > 1) {
        // 不消耗墨量
        const stroke = this._strokeMgr.addStroke(this._currentStroke.points, this._currentStroke.inkType);
        stroke.createdAt = this._time;
        this._strokeCount++;
        this._strokeCacheDirty = true;

        // 检测连接和回路
        const allNodes = this._strokeMgr.getNodes();
        const result = this._connDetector.detect(allNodes);
        this._nodePositions.clear();
        for (const node of allNodes) {
          this._nodePositions.set(node.id, { x: node.x, y: node.y });
        }
        this._loopDetector.detect(result.adjacency, this._nodePositions);
      }
      this._currentStroke = null;
    }

    // ─── 清理过期光晕 ───
    this._glows = this._glows.filter(g => (this._time - g.startTime) < 0.8);

    // ─── 禅墨模式：不渐隐笔画 ───
    // 跳过 _checkStrokeFading

    // ─── 更新子系统 ───
    this._qiFlow.update(dt);
    this._spiritMgr.update(dt, this._nodePositions);
    this._particleBurst.update(dt);
    this._floatText.update(dt);
    this._narrative.update(dt, this._time);
    this._reveal.update(dt);

    // ─── 同步UI组件 ───
    this._inkBar.setRevealOffset(this._reveal.inkBarSlideOffset);
    this._guideBtn.setScale(this._reveal.buttonScale);

    // ─── 物理碰撞 ───
    this._updatePhysics(dt);

    // ─── 返回按钮检测 ───
    if (input.justPressed && this._backBtnArea && !this._transitioning) {
      const a = this._backBtnArea;
      if (input.x >= a.x && input.x <= a.x + a.w && input.y >= a.y && input.y <= a.y + a.h) {
        this._transitioning = true;
        import('./MenuScene.js').then(({ MenuScene }) => {
          this.game.sceneManager.change(MenuScene);
        });
      }
    }
  }

  render(ctx) {
    // ─── 背景层 ───
    if (this._paperCanvas) {
      ctx.drawImage(this._paperCanvas, 0, 0);
    }

    // ─── 世界层 ───
    ctx.save();
    ctx.translate(this._camera.offsetX, this._camera.offsetY);
    ctx.scale(this._camera.scale, this._camera.scale);

    this._ensureStrokeCache();
    if (this._strokeCache) {
      ctx.drawImage(this._strokeCache, -CACHE_OX, -CACHE_OY);
    }

    this._renderConnections(ctx);
    this._renderDynamicPoints(ctx);
    this._qiFlow.render(ctx);
    this._spiritMgr.render(ctx, this._time);
    this._particleBurst.render(ctx);
    this._renderGlows(ctx);
    this._floatText.render(ctx);

    if (this._currentStroke) {
      this._renderStroke(ctx, this._currentStroke, true);
    }

    ctx.restore();

    // ─── UI层 ───
    this._renderBackBtn(ctx);
    this._guideBtn.render(ctx);
    this._inkBar.render(ctx);
    // 不渲染墨量计
    // this._inkMeter.render(ctx);

    // 不渲染分数HUD
    // this._renderScoreHUD(ctx, 1);

    // ─── 禅墨标识 ───
    this._renderZenLabel(ctx);

    // ─── 截图按钮（预留） ───
    this._renderScreenshotBtn(ctx);

    // 叙事提示
    this._narrative.render(ctx, this._time);
  }

  /**
   * 渲染"禅墨"标识（右上角小字）
   */
  _renderZenLabel(ctx) {
    ctx.save();
    ctx.globalAlpha = 0.2;
    ctx.fillStyle = 'rgba(26,26,26,0.6)';
    ctx.font = '10px serif';
    ctx.textAlign = 'right';
    ctx.fillText('禅墨', this.width - 16, 20);
    ctx.restore();
  }

  /**
   * 渲染截图按钮（右上角，图鉴按钮下方）
   */
  _renderScreenshotBtn(ctx) {
    if (!this._screenshotBtnVisible) return;

    const btnX = this.width - 16;
    const btnY = 62;
    const r = 16;

    ctx.save();
    ctx.globalAlpha = this._screenshotBtnAlpha * 0.6;

    // 背景
    ctx.fillStyle = 'rgba(30,30,30,0.3)';
    ctx.beginPath();
    ctx.arc(btnX - r, btnY, r, 0, Math.PI * 2);
    ctx.fill();

    // 相机图标（简化）
    ctx.strokeStyle = 'rgba(245,240,232,0.7)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(btnX - r - 6, btnY - 4, 12, 8);
    ctx.beginPath();
    ctx.arc(btnX - r, btnY, 3, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
  }

  exit() {
    super.exit();
  }
}
