/**
 * @module DeviceShake
 * @description 设备晃动检测模块——读取加速度计数据，转换为墨灵物理力
 *              支持移动端 DeviceMotion API + 桌面端鼠标速度模拟
 *              iOS 13+ 需要用户手势触发 requestPermission()
 *              低通滤波平滑噪声 + 滑动窗口计算晃动强度
 *              剧烈晃动检测（超过阈值 → 触发"震落"等极致效果）
 * @exports DeviceShake
 * @dependencies config
 * @status complete
 */

import { config } from '../config.js';

export class DeviceShake {
  constructor() {
    /** 平滑后的加速度（画布坐标系：x=左右, y=上下） */
    this._ax = 0;
    this._ay = 0;

    /** 原始加速度 */
    this._rawAx = 0;
    this._rawAy = 0;

    /** 晃动强度 0~1（归一化后的加速度幅值） */
    this._intensity = 0;

    /** 是否正在剧烈晃动 */
    this._isShaking = false;

    /** 上次剧烈晃动结束时间（用于冷却） */
    this._lastShakeEndTime = 0;

    /** iOS授权状态 */
    this._permissionGranted = false;

    /** 设备加速度计是否可用 */
    this._available = false;

    /** 是否正在监听 */
    this._listening = false;

    /** 配置引用 */
    this._cfg = config.deviceShake;

    // ─── 桌面端鼠标模拟 ───
    /** 上一帧鼠标位置 */
    this._mousePrevX = 0;
    this._mousePrevY = 0;
    /** 上一帧时间戳（ms） */
    this._mousePrevTime = 0;
    /** 鼠标加速度（平滑后） */
    this._mouseVelX = 0;
    this._mouseVelY = 0;

    // ─── 滑动窗口（计算均方根强度） ───
    /** 加速度幅值历史（最近N帧） */
    this._magnitudeHistory = [];
    /** 滑动窗口大小 */
    this._windowSize = 10;
  }

  /**
   * 请求iOS设备动作权限
   * 必须在用户手势（touch/click）中调用
   * @returns {Promise<boolean>} 是否授权成功
   */
  async requestPermission() {
    // 检查是否需要请求权限（iOS 13+）
    if (typeof DeviceMotionEvent !== 'undefined' &&
        typeof DeviceMotionEvent.requestPermission === 'function') {
      try {
        const permission = await DeviceMotionEvent.requestPermission();
        if (permission === 'granted') {
          this._permissionGranted = true;
          this._startListening();
          return true;
        }
        return false;
      } catch (e) {
        console.warn('DeviceShake: requestPermission失败', e);
        return false;
      }
    }

    // 非iOS或旧版iOS，直接尝试监听
    this._startListening();
    return true;
  }

  /**
   * 开始监听设备运动事件
   * @private
   */
  _startListening() {
    if (this._listening) return;

    // 检测 DeviceMotion API 是否可用
    if (typeof DeviceMotionEvent !== 'undefined') {
      this._available = true;
      this._onDeviceMotion = this._handleDeviceMotion.bind(this);
      window.addEventListener('devicemotion', this._onDeviceMotion);
      this._listening = true;
    }

    // 桌面端：监听鼠标移动模拟晃动
    this._onMouseMove = this._handleMouseMove.bind(this);
    window.addEventListener('mousemove', this._onMouseMove);

    // 如果没有加速度计但有鼠标，标记为"部分可用"
    if (!this._available) {
      // 桌面模拟模式
      this._available = false; // 保持false，由getForce处理降级
    }
  }

  /**
   * 设备运动事件处理
   * 提取加速度（不含重力），映射到画布坐标系
   * @param {DeviceMotionEvent} e
   * @private
   */
  _handleDeviceMotion(e) {
    // accelerationWithoutGravity 更准确，但某些设备不支持
    const acc = e.accelerationIncludingGravity || e.acceleration;
    if (!acc) return;

    // 使用 acceleration（不含重力）优先
    const ax = e.acceleration ? e.acceleration.x : (acc.x || 0);
    const ay = e.acceleration ? e.acceleration.y : (acc.y || 0);

    // 设备坐标系 → 画布坐标系
    // 设备: x=左右(y正方向), y=前后
    // 画布: x=左右, y=上下
    // 竖屏模式下：设备x → 画布x, 设备y → 画布y（需要取反，因为设备y正方向朝上，画布朝下）
    this._rawAx = ax || 0;
    this._rawAy = -(ay || 0); // 取反：设备加速度朝上时，墨灵应该被推向下

    this._available = true;
  }

  /**
   * 鼠标移动事件处理（桌面端模拟晃动）
   * 记录鼠标速度变化，模拟加速度效果
   * @param {MouseEvent} e
   * @private
   */
  _handleMouseMove(e) {
    const now = performance.now();
    const dt = now - this._mousePrevTime;

    if (dt > 0 && dt < 100) { // 忽略过大的间隔（如切标签页回来）
      const dx = e.clientX - this._mousePrevX;
      const dy = e.clientY - this._mousePrevY;

      // 计算速度
      const vx = dx / (dt / 1000); // px/s
      const vy = dy / (dt / 1000);

      // 速度变化 = 近似加速度
      const dvx = vx - this._mouseVelX;
      const dvy = vy - this._mouseVelY;

      // 将像素加速度缩放到设备加速度的量级（大约 m/s²）
      const scaleFactor = this._cfg.mouseAccelScale || 0.02;
      this._rawAx = dvx * scaleFactor;
      this._rawAy = dvy * scaleFactor;

      // 平滑鼠标速度（用于下次计算加速度）
      const smooth = 0.3;
      this._mouseVelX = this._mouseVelX * (1 - smooth) + vx * smooth;
      this._mouseVelY = this._mouseVelY * (1 - smooth) + vy * smooth;
    }

    this._mousePrevX = e.clientX;
    this._mousePrevY = e.clientY;
    this._mousePrevTime = now;
  }

  /**
   * 每帧更新——低通滤波 + 强度计算 + 剧烈晃动检测
   * @param {number} dt - 帧间隔（秒）
   */
  update(dt) {
    const cfg = this._cfg;

    // ─── 1. 低通滤波：原始 → 平滑 ───
    const lerpFactor = cfg.smoothing || 0.15;
    this._ax += (this._rawAx - this._ax) * lerpFactor;
    this._ay += (this._rawAy - this._ay) * lerpFactor;

    // ─── 2. 原始加速度衰减（避免静止时残留） ───
    this._rawAx *= 0.85;
    this._rawAy *= 0.85;

    // ─── 3. 计算加速度幅值 ───
    const magnitude = Math.sqrt(this._ax * this._ax + this._ay * this._ay);

    // ─── 4. 滑动窗口 RMS 强度 ───
    this._magnitudeHistory.push(magnitude);
    if (this._magnitudeHistory.length > this._windowSize) {
      this._magnitudeHistory.shift();
    }
    let sumSq = 0;
    for (const m of this._magnitudeHistory) {
      sumSq += m * m;
    }
    const rms = Math.sqrt(sumSq / this._magnitudeHistory.length);

    // 归一化到 0~1
    const maxAccel = cfg.maxAccel || 20;
    this._intensity = Math.min(1, rms / maxAccel);

    // ─── 5. 剧烈晃动检测 ───
    const shakeThreshold = cfg.shakeThreshold || 15;
    const now = performance.now() / 1000;

    if (magnitude > shakeThreshold) {
      if (!this._isShaking) {
        this._isShaking = true;
      }
    } else {
      if (this._isShaking) {
        this._isShaking = false;
        this._lastShakeEndTime = now;
      }
    }
  }

  /**
   * 获取当前晃动力（画布坐标系，已平滑）
   * @returns {{ x: number, y: number }}
   */
  getForce() {
    return { x: this._ax, y: this._ay };
  }

  /**
   * 获取晃动强度（0~1）
   * @returns {number}
   */
  getIntensity() {
    return this._intensity;
  }

  /**
   * 是否正在剧烈晃动
   * @returns {boolean}
   */
  isShaking() {
    return this._isShaking;
  }

  /**
   * 距上次剧烈晃动的时间（秒）
   * @returns {number}
   */
  timeSinceLastShake() {
    return performance.now() / 1000 - this._lastShakeEndTime;
  }

  /**
   * 是否可用（有加速度计或鼠标模拟）
   * @returns {boolean}
   */
  isAvailable() {
    return this._available || this._mousePrevTime > 0;
  }

  /**
   * 停止监听并清理
   */
  dispose() {
    if (this._onDeviceMotion) {
      window.removeEventListener('devicemotion', this._onDeviceMotion);
    }
    if (this._onMouseMove) {
      window.removeEventListener('mousemove', this._onMouseMove);
    }
    this._listening = false;
  }
}
