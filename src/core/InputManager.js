/**
 * @module InputManager
 * @description 触摸/点击输入抽象——统一处理移动端touch和PC端mouse
 * @exports InputManager
 * @dependencies 无
 * @status partial
 */

export class InputManager {
  /**
   * @param {HTMLCanvasElement} canvas
   */
  constructor(canvas) {
    this.canvas = canvas;

    /** 是否正在按下 */
    this.isDown = false;
    /** 当前触摸/点击位置（逻辑坐标） */
    this.x = 0;
    this.y = 0;
    /** 本帧是否刚点击（消费后重置） */
    this.tapped = false;
    /** 滑动数据 */
    this.swipe = null;

    this._startX = 0;
    this._startY = 0;
    this._startTime = 0;

    // 绑定事件
    this._onPointerDown = this._onPointerDown.bind(this);
    this._onPointerMove = this._onPointerMove.bind(this);
    this._onPointerUp = this._onPointerUp.bind(this);

    canvas.addEventListener('touchstart', this._onPointerDown, { passive: false });
    canvas.addEventListener('touchmove', this._onPointerMove, { passive: false });
    canvas.addEventListener('touchend', this._onPointerUp, { passive: false });
    canvas.addEventListener('mousedown', this._onPointerDown);
    canvas.addEventListener('mousemove', this._onPointerMove);
    canvas.addEventListener('mouseup', this._onPointerUp);
  }

  /** 获取逻辑坐标 */
  _getPos(e) {
    const rect = this.canvas.getBoundingClientRect();
    let clientX, clientY;
    if (e.touches && e.touches.length > 0) {
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    } else if (e.changedTouches && e.changedTouches.length > 0) {
      clientX = e.changedTouches[0].clientX;
      clientY = e.changedTouches[0].clientY;
    } else {
      clientX = e.clientX;
      clientY = e.clientY;
    }
    // 转换为canvas逻辑坐标
    const scaleX = this.canvas.width / rect.width;
    const scaleY = this.canvas.height / rect.height;
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
    };
  }

  _onPointerDown(e) {
    e.preventDefault();
    const pos = this._getPos(e);
    this.isDown = true;
    this.x = pos.x;
    this.y = pos.y;
    this._startX = pos.x;
    this._startY = pos.y;
    this._startTime = Date.now();
    this.tapped = true;
    this.swipe = null;
  }

  _onPointerMove(e) {
    e.preventDefault();
    if (!this.isDown) return;
    const pos = this._getPos(e);
    this.x = pos.x;
    this.y = pos.y;
  }

  _onPointerUp(e) {
    e.preventDefault();
    const pos = this._getPos(e);
    const dx = pos.x - this._startX;
    const dy = pos.y - this._startY;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const elapsed = Date.now() - this._startTime;

    // 检测滑动
    if (dist > 30 && elapsed < 300) {
      this.swipe = { dx, dy, dist };
    }

    this.isDown = false;
  }

  /** 每帧调用——重置tapped标记 */
  update() {
    this.tapped = false;
    this.swipe = null;
  }

  /** 销毁——移除所有事件监听 */
  destroy() {
    this.canvas.removeEventListener('touchstart', this._onPointerDown);
    this.canvas.removeEventListener('touchmove', this._onPointerMove);
    this.canvas.removeEventListener('touchend', this._onPointerUp);
    this.canvas.removeEventListener('mousedown', this._onPointerDown);
    this.canvas.removeEventListener('mousemove', this._onPointerMove);
    this.canvas.removeEventListener('mouseup', this._onPointerUp);
  }
}
