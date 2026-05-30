/**
 * @module ZenScene
 * @description 禅墨模式——自在墨绘 + 无限墨量，没有别的
 * @exports ZenScene
 */

import { PlayScene } from './PlayScene.js';
import { REVEAL_STAGES } from '../constants.js';

export class ZenScene extends PlayScene {
  enter() {
    super.enter();

    this._zenInk = true;
    this._zenNoFade = true;

    this._inkMeter._ink = 99999;
    this._inkMeter._maxInk = 99999;

    this._reveal.reveal(REVEAL_STAGES.INK_BAR);
    this._reveal.reveal(REVEAL_STAGES.GUIDE_FINISH);
    this._inkBar.setVisible(true);
    this._guideBtn.setVisible(true);
  }

  update(dt, input) {
    super.update(dt, input);

    // 每帧恢复满墨量
    if (this._inkMeter) {
      this._inkMeter._ink = 99999;
      this._inkMeter._depleted = false;
    }

    // 隐藏完成按钮
    this._finishBtn.setVisible(false);
  }

  render(ctx) {
    super.render(ctx);
  }

  _renderScoreHUD() {}
}
