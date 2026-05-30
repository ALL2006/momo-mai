/**
 * @module InputManager
 * @description 触摸/鼠标输入抽象——统一处理移动端touch和PC端mouse
 *              提供justPressed/justReleased/prevX/prevY/speed，供墨迹渲染使用
 *              双指检测：pinch缩放 + pan平移
 *              单指 → 画墨迹（保持现有逻辑）
 *              双指 → 缩放+平移（设置isPinching标记，阻止笔画）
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

    // ─── 双指缩放/平移 ───
    /** 是否正在双指缩放 */
    this.isPinching = false;
    /** 双指缩放变化量（正=放大，负=缩小） */
    this.pinchScale = 0;
    /** 双指平移量 */
    this.panDx = 0;
    this.panDy = 0;

    // 双指内部状态
    this._touch0 = null; // 第一根手指位置
    this._touch1 = null; // 第二根手指位置
    this._lastPinchDist = 0; // 上一帧双指距离
    this._lastPinchCenter = null; // 上一帧双指中点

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

  /**
   * 计算两个触摸点之间的距离
   */
  _getTouchDist(touch0, touch1) {
    const dx = touch1.clientX - touch0.clientX;
    const dy = touch1.clientY - touch0.clientY;
    return Math.sqrt(dx * dx + dy * dy);
  }

  /**
   * 计算两个触摸点的中点（逻辑坐标）
   */
  _getTouchCenter(touch0, touch1) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: (touch0.clientX + touch1.clientX) / 2 - rect.left,
      y: (touch0.clientY + touch1.clientY) / 2 - rect.top,
    };
  }

  _onPointerDown(e) {
    e.preventDefault();

    // 双指检测：touch事件
    if (e.touches && e.touches.length >= 2) {
      // 进入双指模式
      this.isPinching = true;
      this._touch0 = { clientX: e.touches[0].clientX, clientY: e.touches[0].clientY };
      this._touch1 = { clientX: e.touches[1].clientX, clientY: e.touches[1].clientY };
      this._lastPinchDist = this._getTouchDist(this._touch0, this._touch1);
      this._lastPinchCenter = this._getTouchCenter(this._touch0, this._touch1);
      // 取消正在画的笔画
      this.isDown = false;
      this._pendingJustReleased = true;
      return;
    }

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

    // 双指移动 → 缩放+平移
    if (e.touches && e.touches.length >= 2) {
      const t0 = { clientX: e.touches[0].clientX, clientY: e.touches[0].clientY };
      const t1 = { clientX: e.touches[1].clientX, clientY: e.touches[1].clientY };
      const newDist = this._getTouchDist(t0, t1);
      const newCenter = this._getTouchCenter(t0, t1);

      // 缩放变化量
      if (this._lastPinchDist > 0) {
        this.pinchScale = newDist - this._lastPinchDist;
      }

      // 平移变化量
      if (this._lastPinchCenter) {
        this.panDx = newCenter.x - this._lastPinchCenter.x;
        this.panDy = newCenter.y - this._lastPinchCenter.y;
      }

      this._touch0 = t0;
      this._touch1 = t1;
      this._lastPinchDist = newDist;
      this._lastPinchCenter = newCenter;
      return;
    }

    if (!this.isDown) return;
    const pos = this._getPos(e);
    this.x = pos.x;
    this.y = pos.y;
  }

  _onPointerUp(e) {
    e.preventDefault();

    // 双指松开
    if (this.isPinching) {
      // 检查是否还有手指在屏幕上
      if (e.touches && e.touches.length === 0) {
        this.isPinching = false;
        this._touch0 = null;
        this._touch1 = null;
        this._lastPinchDist = 0;
        this._lastPinchCenter = null;
      } else if (e.touches && e.touches.length === 1) {
        // 还剩一根手指 → 退回单指模式
        this.isPinching = false;
        this._touch0 = null;
        this._touch1 = null;
        this._lastPinchDist = 0;
        this._lastPinchCenter = null;
        // 不开始笔画，等下一次touchstart
      }
      return;
    }

    const pos = this._getPos(e);
    this.x = pos.x;
    this.y = pos.y;
    this.isDown = false;
    this._pendingJustReleased = true;
  }

  /**
   * 每帧调用——消费事件标记、计算速度、保存帧位置、重置pinch状态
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

    // pinch状态在update末尾重置（PlayScene在这一帧消费pinchScale/panDx/panDy）
    // 不在这里重置——让PlayScene先消费
  }

  /**
   * 重置双指状态（PlayScene消费后调用）
   */
  resetPinchState() {
    this.pinchScale = 0;
    this.panDx = 0;
    this.panDy = 0;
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
