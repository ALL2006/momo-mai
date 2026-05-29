/**
 * @module InputManager
 * @description 触摸/鼠标输入抽象——统一处理移动端touch和PC端mouse
 *              提供justPressed/justReleased/prevX/prevY/speed，供墨迹渲染使用
 * @exports InputManager
 * @dependencies 无
 * @status complete
 */

export class InputManager {
  /**
   * @param {HTMLCanvasElement} canvas
   */
  constructor(canvas) {
    this.canvas = canvas;

    /** 是否正在按下 */
    this.isDown = false;
    /** 当前触摸/点击位置（逻辑坐标，CSS像素） */
    this.x = 0;
    this.y = 0;
    /** 上一帧位置 */
    this.prevX = 0;
    this.prevY = 0;
    /** 当前移动速度（px/s） */
    this.speed = 0;

    /** 本帧刚按下（一帧有效） */
    this.justPressed = false;
    /** 本帧刚松开（一帧有效） */
    this.justReleased = false;

    // 事件标记（在事件回调中设置，update中消费）
    this._pendingJustPressed = false;
    this._pendingJustReleased = false;

    // 上一帧结束时的位置（用于speed计算）
    this._prevFrameX = 0;
    this._prevFrameY = 0;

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

  /**
   * 获取逻辑坐标（CSS像素）
   * 注意：ctx已被DPR scale过，所有绘制用逻辑坐标，所以输入也用逻辑坐标
   */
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
    // 直接用CSS偏移，不需要乘DPR（因为ctx已经scale过）
    return {
      x: clientX - rect.left,
      y: clientY - rect.top,
    };
  }

  _onPointerDown(e) {
    e.preventDefault();
    const pos = this._getPos(e);
    this.isDown = true;
    this.x = pos.x;
    this.y = pos.y;
    this._prevFrameX = pos.x;
    this._prevFrameY = pos.y;
    this._pendingJustPressed = true;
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
    this.x = pos.x;
    this.y = pos.y;
    this.isDown = false;
    this._pendingJustReleased = true;
  }

  /**
   * 每帧调用——消费事件标记、计算速度、保存帧位置
   * @param {number} dt - 帧间隔（秒）
   */
  update(dt) {
    // 消费事件标记
    this.justPressed = this._pendingJustPressed;
    this.justReleased = this._pendingJustReleased;
    this._pendingJustPressed = false;
    this._pendingJustReleased = false;

    // 计算速度
    if (dt > 0 && this.isDown) {
      const dx = this.x - this._prevFrameX;
      const dy = this.y - this._prevFrameY;
      this.speed = Math.sqrt(dx * dx + dy * dy) / dt;
    } else if (!this.isDown) {
      this.speed = 0;
    }

    // 保存帧位置
    this.prevX = this._prevFrameX;
    this.prevY = this._prevFrameY;
    this._prevFrameX = this.x;
    this._prevFrameY = this.y;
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
