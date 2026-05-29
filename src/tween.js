/**
 * @module tween
 * @description 补间动画工具——支持链式调用、缓动函数
 * @exports Tween, tween
 * @dependencies 无
 * @status scaffold
 */

/** 常用缓动函数 */
export const Easing = {
  /** 线性 */
  linear: t => t,
  /** 缓入（慢→快） */
  easeIn: t => t * t,
  /** 缓出（快→慢） */
  easeOut: t => t * (2 - t),
  /** 缓入缓出 */
  easeInOut: t => (t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t),
  /** 弹性缓出 */
  elasticOut: t => {
    if (t === 0 || t === 1) return t;
    return Math.pow(2, -10 * t) * Math.sin((t - 0.075) * (2 * Math.PI) / 0.3) + 1;
  },
  /** 回弹 */
  bounceOut: t => {
    if (t < 1 / 2.75) return 7.5625 * t * t;
    if (t < 2 / 2.75) return 7.5625 * (t -= 1.5 / 2.75) * t + 0.75;
    if (t < 2.5 / 2.75) return 7.5625 * (t -= 2.25 / 2.75) * t + 0.9375;
    return 7.5625 * (t -= 2.625 / 2.75) * t + 0.984375;
  },
};

class Tween {
  /**
   * @param {object} target - 要补间的对象
   * @param {object} props - 目标属性 { x: 100, y: 200 }
   * @param {number} duration - 持续时间（秒）
   * @param {Function} [easing=Easing.linear] - 缓动函数
   */
  constructor(target, props, duration, easing = Easing.linear) {
    this.target = target;
    this.props = props;
    this.duration = duration;
    this.easing = easing;
    this.elapsed = 0;
    this.alive = true;

    // 记录起始值
    this._startProps = {};
    for (const key in props) {
      this._startProps[key] = target[key];
    }

    // 回调
    this._onComplete = null;
  }

  /** 设置完成回调 */
  onComplete(fn) {
    this._onComplete = fn;
    return this;
  }

  /** 每帧更新 */
  update(dt) {
    if (!this.alive) return;
    this.elapsed += dt;

    const t = Math.min(this.elapsed / this.duration, 1);
    const easedT = this.easing(t);

    for (const key in this.props) {
      const start = this._startProps[key];
      const end = this.props[key];
      this.target[key] = start + (end - start) * easedT;
    }

    if (t >= 1) {
      this.alive = false;
      if (this._onComplete) this._onComplete();
    }
  }

  /** 强制结束 */
  finish() {
    for (const key in this.props) {
      this.target[key] = this.props[key];
    }
    this.alive = false;
    if (this._onComplete) this._onComplete();
  }
}

/** 补间管理器 */
class TweenManager {
  constructor() {
    /** @type {Tween[]} */
    this._tweens = [];
  }

  /**
   * 创建补间动画
   * @param {object} target
   * @param {object} props
   * @param {number} duration
   * @param {Function} [easing]
   * @returns {Tween}
   */
  to(target, props, duration, easing) {
    const tween = new Tween(target, props, duration, easing);
    this._tweens.push(tween);
    return tween;
  }

  /** 每帧更新所有补间 */
  update(dt) {
    for (let i = this._tweens.length - 1; i >= 0; i--) {
      this._tweens[i].update(dt);
      if (!this._tweens[i].alive) {
        this._tweens.splice(i, 1);
      }
    }
  }

  /** 清除所有补间 */
  clear() {
    this._tweens.length = 0;
  }
}

/** 全局单例 */
export const tween = new TweenManager();
