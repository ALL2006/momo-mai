/**
 * @module AssetLoader
 * @description 资源预加载——图片/音频/JSON数据
 * @exports AssetLoader
 * @dependencies 无
 * @status scaffold
 */

export class AssetLoader {
  constructor() {
    /** @type {Map<string, HTMLImageElement>} */
    this.images = new Map();
    /** @type {Map<string, AudioBuffer>} */
    this.audios = new Map();
    /** @type {Map<string, object>} */
    this.data = new Map();

    this._total = 0;
    this._loaded = 0;
  }

  /** 加载进度 0~1 */
  get progress() {
    return this._total === 0 ? 1 : this._loaded / this._total;
  }

  /**
   * 添加图片资源
   * @param {string} name
   * @param {string} src - 相对路径
   */
  addImage(name, src) {
    this._total++;
    const img = new Image();
    img.onload = () => {
      this.images.set(name, img);
      this._loaded++;
    };
    img.onerror = () => {
      console.warn(`[AssetLoader] 图片加载失败: ${src}`);
      this._loaded++;
    };
    img.src = src;
  }

  /**
   * 批量加载资源
   * @param {object} manifest - { images: {name: src}, data: {name: src} }
   */
  addManifest(manifest) {
    if (manifest.images) {
      for (const [name, src] of Object.entries(manifest.images)) {
        this.addImage(name, src);
      }
    }
  }

  /**
   * 等待所有资源加载完成
   * @returns {Promise<void>}
   */
  async waitAll() {
    return new Promise((resolve) => {
      const check = () => {
        if (this._loaded >= this._total) {
          resolve();
        } else {
          requestAnimationFrame(check);
        }
      };
      check();
    });
  }
}
