/**
 * @module FixedPlayScene
 * @description 定纸修行模式——有限画布·墨灵栖息地
 *              继承PlayScene，覆盖Camera为固定模式（禁用缩放/平移）
 *              墨量起始减半，画布下方增加墨灵栖息地
 *              栖息地生态：同类吸引、异类排斥、低概率繁衍，上限20
 *              结束条件：墨量耗尽 或 手动结束
 * @exports FixedPlayScene
 * @dependencies PlayScene, config, constants, eventBus
 * @status complete
 */

import { PlayScene } from './PlayScene.js';
import { config } from '../config.js';
import { SPIRIT_CONFIG, SPIRIT_TYPES, INK_CONFIG, INK_TYPES } from '../constants.js';
import { eventBus } from '../eventBus.js';

/** 栖息地墨灵上限 */
const HABITAT_MAX = 20;

export class FixedPlayScene extends PlayScene {
  enter() {
    super.enter();

    // ─── 覆盖Camera为固定模式 ───
    // 禁用缩放和平移：Camera保持在默认位置（scale=1, offset=0）
    this._fixedCamera = true;

    // ─── 墨量减半 ───
    const fixedCfg = config.modeConfig.fixed;
    const halfInk = Math.round(config.inkMeter.maxInk * fixedCfg.inkRatio);
    if (this._inkMeter) {
      this._inkMeter._ink = halfInk;
      this._inkMeter._maxInk = halfInk;
    }

    // ─── 墨灵栖息地生态 ───
    this._habitatSpirits = []; // 栖息地中的墨灵实体 [{x,y,type,rarity,inkType,age,vx,vy,targetX,targetY}]
    this._habitatTime = 0;
    this._habitatReproTimer = 0; // 繁衍检测计时器

    // ─── 缓存Canvas尺寸 ───
    this._canvasHeight = fixedCfg.canvasHeight;
    this._habitatHeight = fixedCfg.habitatHeight;
    this._habitatY = this.height - this._habitatHeight;

    // ─── 墨灵图片预加载（栖息地缩略图用） ───
    this._habitatImages = new Map();
    for (const [type, conf] of Object.entries(SPIRIT_CONFIG)) {
      if (conf.imagePath) {
        const img = new Image();
        img.src = conf.imagePath;
        this._habitatImages.set(type, img);
      }
    }

    // ─── 监听回路闭合→墨灵诞生，添加到栖息地 ───
    this._unsubHabitatLoop = eventBus.on('loop:detected', (data) => {
      this._addHabitatSpirit(data);
    });
  }

  /**
   * 将新诞生的墨灵添加到栖息地
   */
  _addHabitatSpirit(data) {
    if (this._habitatSpirits.length >= HABITAT_MAX) return;

    // 从回路中心位置映射到栖息地区域内的随机位置
    const nodes = data.loop ? data.loop.nodes : [];
    let cx = 0, cy = 0;
    if (nodes.length > 0) {
      for (const n of nodes) { cx += n.x; cy += n.y; }
      cx /= nodes.length;
      cy /= nodes.length;
    }

    // 映射到栖息地区域
    const padding = 20;
    const area = {
      x: padding,
      y: this._habitatY + 22,
      w: this.width - padding * 2,
      h: this._habitatHeight - 30,
    };

    const spiritConf = SPIRIT_CONFIG[this._inkType] || SPIRIT_CONFIG[SPIRIT_TYPES.MOYU];
    // 使用当前墨色对应的基础墨灵类型
    const bornTypes = this._getBornTypeForInk(this._inkType);
    const chosenType = bornTypes[Math.floor(Math.random() * bornTypes.length)];
    const chosenConf = SPIRIT_CONFIG[chosenType] || spiritConf;

    this._habitatSpirits.push({
      x: area.x + Math.random() * area.w,
      y: area.y + Math.random() * area.h,
      type: chosenType,
      rarity: chosenConf.rarity || 1,
      inkType: this._inkType,
      age: 0,
      vx: 0,
      vy: 0,
      targetX: area.x + Math.random() * area.w,
      targetY: area.y + Math.random() * area.h,
    });
  }

  /**
   * 根据墨色获取可能诞生的墨灵类型列表
   */
  _getBornTypeForInk(inkType) {
    const map = {
      [INK_TYPES.XUAN]: [SPIRIT_TYPES.MOYU, SPIRIT_TYPES.MOSHE, SPIRIT_TYPES.MODIE],
      [INK_TYPES.ZHE]: [SPIRIT_TYPES.MOLU, SPIRIT_TYPES.MOXIONG],
      [INK_TYPES.ZHU]: [SPIRIT_TYPES.MOQUE, SPIRIT_TYPES.MOHU],
      [INK_TYPES.BI]: [SPIRIT_TYPES.MOHE, SPIRIT_TYPES.MOWA],
      [INK_TYPES.QING]: [SPIRIT_TYPES.MOGUI, SPIRIT_TYPES.MOJING],
      [INK_TYPES.ZI]: [SPIRIT_TYPES.MOZHU, SPIRIT_TYPES.MOFU],
      [INK_TYPES.JIN]: [SPIRIT_TYPES.MOFENG, SPIRIT_TYPES.MOLONG],
    };
    return map[inkType] || [SPIRIT_TYPES.MOYU];
  }

  /**
   * 覆盖update——禁用Camera缩放/平移，重置Camera到默认
   */
  update(dt, input) {
    // 强制Camera保持在固定位置
    if (this._camera) {
      this._camera.scale = 1;
      this._camera.offsetX = 0;
      this._camera.offsetY = 0;
      this._camera._targetScale = 1;
    }

    // 跳过双指缩放处理
    input.resetPinchState();

    this._habitatTime += dt;

    // 更新栖息地生态
    this._updateHabitatSpirits(dt);

    // 调用父类update（但Camera固定，所以世界坐标=屏幕坐标）
    super.update(dt, input);
  }

  /**
   * 更新栖息地墨灵生态——移动+吸引排斥+繁衍
   */
  _updateHabitatSpirits(dt) {
    const spirits = this._habitatSpirits;
    if (spirits.length === 0) return;

    const padding = 20;
    const area = {
      x: padding,
      y: this._habitatY + 22,
      w: this.width - padding * 2,
      h: this._habitatHeight - 30,
    };

    // 更新年龄
    for (const s of spirits) {
      s.age += dt;
    }

    // ─── 移动：向目标点缓慢移动（lerp ~30px/s） ───
    const moveSpeed = 30;
    for (const s of spirits) {
      const dx = s.targetX - s.x;
      const dy = s.targetY - s.y;
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (dist > 2) {
        const step = Math.min(moveSpeed * dt, dist);
        s.x += (dx / dist) * step;
        s.y += (dy / dist) * step;
      } else {
        // 到达目标点，选择新的随机目标
        s.targetX = area.x + Math.random() * area.w;
        s.targetY = area.y + Math.random() * area.h;
      }

      // 硬边界约束
      s.x = Math.max(area.x, Math.min(area.x + area.w, s.x));
      s.y = Math.max(area.y, Math.min(area.y + area.h, s.y));
    }

    // ─── 同类吸引：同 inkType 60px 内互相靠近 ───
    const ATTRACT_DIST = 60;
    const ATTRACT_FORCE = 8;
    for (let i = 0; i < spirits.length; i++) {
      for (let j = i + 1; j < spirits.length; j++) {
        const a = spirits[i];
        const b = spirits[j];
        if (a.inkType !== b.inkType) continue;

        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < ATTRACT_DIST && dist > 10) {
          const force = ATTRACT_FORCE * dt * (1 - dist / ATTRACT_DIST);
          const nx = dx / dist;
          const ny = dy / dist;
          a.x += nx * force;
          a.y += ny * force;
          b.x -= nx * force;
          b.y -= ny * force;
        }
      }
    }

    // ─── 异类排斥：不同 inkType 40px 内互相远离 ───
    const REPEL_DIST = 40;
    const REPEL_FORCE = 15;
    for (let i = 0; i < spirits.length; i++) {
      for (let j = i + 1; j < spirits.length; j++) {
        const a = spirits[i];
        const b = spirits[j];
        if (a.inkType === b.inkType) continue;

        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < REPEL_DIST && dist > 1) {
          const force = REPEL_FORCE * dt * (1 - dist / REPEL_DIST);
          const nx = dx / dist;
          const ny = dy / dist;
          a.x -= nx * force;
          a.y -= ny * force;
          b.x += nx * force;
          b.y += ny * force;
        }
      }
    }

    // 边界约束（吸引排斥后可能越界）
    for (const s of spirits) {
      s.x = Math.max(area.x, Math.min(area.x + area.w, s.x));
      s.y = Math.max(area.y, Math.min(area.y + area.h, s.y));
    }

    // ─── 繁衍：同 spiritType 两只 <30px → 2%/秒概率 → 后代 ───
    this._habitatReproTimer += dt;
    if (this._habitatReproTimer >= 1.0) {
      this._habitatReproTimer = 0;
      if (spirits.length < HABITAT_MAX) {
        this._tryReproduction(spirits, area);
      }
    }
  }

  /**
   * 尝试繁衍——每秒检测一次
   */
  _tryReproduction(spirits, area) {
    const REPRO_DIST = 30;
    const REPRO_CHANCE = 0.02; // 2%每秒

    for (let i = 0; i < spirits.length; i++) {
      for (let j = i + 1; j < spirits.length; j++) {
        const a = spirits[i];
        const b = spirits[j];
        if (a.type !== b.type) continue;

        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < REPRO_DIST && Math.random() < REPRO_CHANCE) {
          // 繁衍成功：后代 rarity = min(parent+1, 4)
          const childRarity = Math.min(Math.max(a.rarity, b.rarity) + 1, 4);
          // 选择该墨色系中符合子代稀有度的类型
          const childType = this._findTypeByInkAndRarity(a.inkType, childRarity);
          if (childType) {
            spirits.push({
              x: (a.x + b.x) / 2,
              y: (a.y + b.y) / 2,
              type: childType,
              rarity: childRarity,
              inkType: a.inkType,
              age: 0,
              vx: 0,
              vy: 0,
              targetX: area.x + Math.random() * area.w,
              targetY: area.y + Math.random() * area.h,
            });
          }
          return; // 每秒最多一次繁衍
        }
      }
    }
  }

  /**
   * 根据墨色和稀有度查找墨灵类型
   */
  _findTypeByInkAndRarity(inkType, rarity) {
    for (const [type, conf] of Object.entries(SPIRIT_CONFIG)) {
      if (conf.inkType === inkType && conf.rarity === rarity) {
        return type;
      }
    }
    // 如果找不到精确匹配，返回该墨色系的任一类型
    for (const [type, conf] of Object.entries(SPIRIT_CONFIG)) {
      if (conf.inkType === inkType) return type;
    }
    return SPIRIT_TYPES.MOYU;
  }

  /**
   * 覆盖render——在画布下方渲染墨灵栖息地
   */
  render(ctx) {
    // 先调用父类render
    super.render(ctx);

    // 渲染墨灵栖息地
    this._renderHabitat(ctx);
  }

  /**
   * 渲染墨灵栖息地——画布下方的动态区域
   */
  _renderHabitat(ctx) {
    const cfg = config.modeConfig.fixed;
    const w = this.width;
    const hY = this._habitatY;

    ctx.save();

    // ─── 栖息地背景 ───
    ctx.fillStyle = cfg.habitatBg;
    ctx.fillRect(0, hY, w, this._habitatHeight);

    // 分隔线
    ctx.strokeStyle = 'rgba(26,26,26,0.1)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, hY);
    ctx.lineTo(w, hY);
    ctx.stroke();

    // ─── 栖息地标题 ───
    ctx.fillStyle = 'rgba(26,26,26,0.3)';
    ctx.font = '10px serif';
    ctx.textAlign = 'center';
    ctx.fillText('墨灵栖息地', w / 2, hY + 14);

    // ─── 渲染栖息地墨灵 ───
    if (this._habitatSpirits.length === 0) {
      ctx.fillStyle = 'rgba(26,26,26,0.15)';
      ctx.font = '11px serif';
      ctx.fillText('尚未有墨灵栖息', w / 2, hY + this._habitatHeight / 2 + 8);
      ctx.restore();
      return;
    }

    const padding = 16;
    const area = {
      x: padding,
      y: hY + 22,
      w: w - padding * 2,
      h: this._habitatHeight - 30,
    };

    this._renderHabitatSpirits(ctx, area);

    // 栖息地整体色调
    this._renderHabitatAmbience(ctx, area);

    ctx.restore();
  }

  /**
   * 渲染栖息地中的墨灵——从 _habitatSpirits 读位置
   */
  _renderHabitatSpirits(ctx, area) {
    const t = this._habitatTime;
    const spirits = this._habitatSpirits;

    for (let i = 0; i < spirits.length; i++) {
      const s = spirits[i];
      const spiritConf = SPIRIT_CONFIG[s.type];
      if (!spiritConf) continue;

      const x = s.x;
      const y = s.y;
      const r = Math.min(8, Math.min(area.w, area.h) / (Math.sqrt(spirits.length) * 2.5));

      // 墨灵颜色
      const inkConf = INK_CONFIG[spiritConf.inkType] || INK_CONFIG[INK_TYPES.XUAN];

      ctx.save();
      ctx.shadowColor = inkConf.glowColor;
      ctx.shadowBlur = 4 + spiritConf.rarity * 3;

      // 墨灵图片或彩色圆点
      const img = this._habitatImages.get(s.type);
      if (img && img.complete && img.naturalWidth > 0) {
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(img, x - r, y - r, r * 2, r * 2);
      } else {
        ctx.fillStyle = inkConf.color;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 稀有度光环
      if (spiritConf.rarity >= 3) {
        const pulseAlpha = 0.3 + Math.sin(t * 2 + i) * 0.15;
        ctx.strokeStyle = `rgba(255,215,0,${pulseAlpha})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(x, y, r + 3, 0, Math.PI * 2);
        ctx.stroke();
      }

      // 新生墨灵（age<2s）闪烁效果
      if (s.age < 2) {
        const birthAlpha = 0.5 * (1 - s.age / 2);
        ctx.globalAlpha = birthAlpha;
        ctx.fillStyle = 'rgba(255,255,255,0.6)';
        ctx.beginPath();
        ctx.arc(x, y, r + 5, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  /**
   * 渲染栖息地氛围光效
   */
  _renderHabitatAmbience(ctx, area) {
    const spirits = this._habitatSpirits;
    if (spirits.length < 2) return;

    // 统计稀有度
    let hasRarity3 = false;
    let inkTypes = new Set();
    for (const s of spirits) {
      const conf = SPIRIT_CONFIG[s.type];
      if (conf) {
        inkTypes.add(conf.inkType);
        if (conf.rarity >= 3) hasRarity3 = true;
      }
    }

    // 多种墨色→色彩斑斓
    if (inkTypes.size >= 3) {
      ctx.save();
      const gradient = ctx.createLinearGradient(area.x, 0, area.x + area.w, 0);
      gradient.addColorStop(0, 'rgba(139,90,43,0.04)');
      gradient.addColorStop(0.3, 'rgba(46,139,87,0.04)');
      gradient.addColorStop(0.6, 'rgba(42,110,110,0.04)');
      gradient.addColorStop(1, 'rgba(196,149,58,0.04)');
      ctx.fillStyle = gradient;
      ctx.fillRect(area.x, area.y, area.w, area.h);
      ctx.restore();
    }

    // 稀有墨灵→光芒
    if (hasRarity3) {
      ctx.save();
      const cx = area.x + area.w / 2;
      const cy = area.y + area.h / 2;
      const pulseR = 20 + Math.sin(this._habitatTime * 1.5) * 8;
      const gradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, pulseR);
      gradient.addColorStop(0, 'rgba(255,215,0,0.08)');
      gradient.addColorStop(1, 'rgba(255,215,0,0)');
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(cx, cy, pulseR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  onResize(width, height) {
    super.onResize(width, height);
    this._habitatY = height - this._habitatHeight;
  }

  exit() {
    super.exit();
    if (this._unsubHabitatLoop) this._unsubHabitatLoop();
  }
}
