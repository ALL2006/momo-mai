/**
 * @module MatchScene
 * @description 墨灵消消乐——经典三消玩法
 *              7×7棋盘，使用已有透明墨灵图片作为方块
 *              交换相邻方块消除3+连线，消除的墨灵计入个人总数
 *              限时60秒，连击加分，结算复用EndScene
 * @exports MatchScene
 * @dependencies Scene, store, config, constants
 * @status complete
 */

import { Scene } from '../core/Scene.js';
import { store } from '../store.js';
import { config } from '../config.js';
import { SPIRIT_CONFIG, SPIRIT_ORDER, INK_TYPES, INK_UNLOCK_ORDER } from '../constants.js';
import { preloadTransparentSpiritImagesWithCache, getSpiritImage } from '../utils/imageUtils.js';

// ─── 棋盘常量 ───
const COLS = 7;
const ROWS = 7;

// ─── 时间线常量 ───
const GAME_DURATION = 60;
const SWAP_DURATION = 0.15;
const REMOVE_DURATION = 0.25;
const FALL_SPEED = 800;
const INTRO_DURATION = 1.0;

// ─── 消消乐可用的墨灵类型池（按稀有度从低到高，取前N个） ───
// ★★ 及以下的墨灵作为方块，视觉清晰且辨识度高
const MATCH_SPIRIT_POOL = [
  'moyu', 'moshe', 'molu', 'mowa',   // ★
  'modie', 'moxiong', 'moque',       // ★★
];
const MIN_TYPES = 5;
const MAX_TYPES = 7;

/** 根据玩家进度选择可用的墨灵类型 */
function getMatchTypes() {
  // 从池中取5~7种
  const unlocked = store.get('narrative.unlockedInks') || ['xuan'];
  const unlockedCount = unlocked.length;
  const typeCount = Math.min(MAX_TYPES, Math.max(MIN_TYPES, unlockedCount + 2));
  return MATCH_SPIRIT_POOL.slice(0, typeCount);
}

/** 缓动函数 */
function easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); }
function easeOutBounce(t) {
  if (t < 1 / 2.75) return 7.5625 * t * t;
  if (t < 2 / 2.75) return 7.5625 * (t -= 1.5 / 2.75) * t + 0.75;
  if (t < 2.5 / 2.75) return 7.5625 * (t -= 2.25 / 2.75) * t + 0.9375;
  return 7.5625 * (t -= 2.625 / 2.75) * t + 0.984375;
}

export class MatchScene extends Scene {
  enter() {
    super.enter();

    this._time = 0;
    this._gameTime = GAME_DURATION;
    this._started = false;
    this._ended = false;
    this._introProgress = 0;
    this._endProgress = 0;
    this._score = 0;
    this._spiritCount = 0;
    this._combo = 0;
    this._maxCombo = 0;
    this._swapCount = 0;
    /** 各墨灵类型消除计数 */
    this._spiritTypeDistribution = {};
    /** 已发现的墨灵类型 */
    this._discoveredTypes = [];

    // ─── 棋盘状态 ───
    this._grid = [];
    this._selected = null;
    this._animating = false;
    this._animState = 'idle';
    this._swapAnim = null;
    this._removeProgress = 0;
    this._falling = false;

    // ─── 特效 ───
    this._particles = [];
    this._floatTexts = [];

    // ─── 选中的墨灵类型列表 ───
    this._matchTypes = getMatchTypes();

    // ─── 预加载墨灵透明图片 ───
    this._spiritImages = new Map();
    this._imagesLoaded = false;
    preloadTransparentSpiritImagesWithCache(SPIRIT_CONFIG).then(() => {
      this._imagesLoaded = true;
      for (const type of this._matchTypes) {
        const img = getSpiritImage(type);
        if (img) this._spiritImages.set(type, img);
      }
    });

    // ─── 布局 ───
    this._calcLayout();
    this._initBoard();
    this._generatePaperTexture();
  }

  /** 计算棋盘布局 */
  _calcLayout() {
    const { width, height } = this;
    const hudH = 70;
    const bottomH = 60;
    const availableH = height - hudH - bottomH;
    const availableW = width - 24;

    this._tileSize = Math.floor(Math.min(availableW / COLS, availableH / ROWS));
    this._tileSize = Math.max(30, Math.min(this._tileSize, 52));
    this._boardW = this._tileSize * COLS;
    this._boardH = this._tileSize * ROWS;
    this._boardX = (width - this._boardW) / 2;
    this._boardY = hudH + (availableH - this._boardH) / 2;
  }

  /** 初始化棋盘（确保无初始3连） */
  _initBoard() {
    const types = this._matchTypes;
    this._grid = [];

    for (let r = 0; r < ROWS; r++) {
      this._grid[r] = [];
      for (let c = 0; c < COLS; c++) {
        let type;
        do {
          type = types[Math.floor(Math.random() * types.length)];
        } while (this._wouldMatch(r, c, type));

        const cx = this._boardX + c * this._tileSize + this._tileSize / 2;
        const cy = this._boardY + r * this._tileSize + this._tileSize / 2;

        this._grid[r][c] = {
          type,
          x: cx, y: cy, targetY: cy,
          alpha: 1, scale: 1,
          removing: false,
          fallDelay: c * 0.03 + r * 0.05,
          fallProgress: 0,
          spawned: false,
        };
      }
    }

    if (!this._hasValidMoves()) {
      this._initBoard();
    }
  }

  _wouldMatch(row, col, type) {
    if (col >= 2) {
      const t1 = this._grid[row]?.[col - 1]?.type;
      const t2 = this._grid[row]?.[col - 2]?.type;
      if (t1 === type && t2 === type) return true;
    }
    if (row >= 2) {
      const t1 = this._grid[row - 1]?.[col]?.type;
      const t2 = this._grid[row - 2]?.[col]?.type;
      if (t1 === type && t2 === type) return true;
    }
    return false;
  }

  _hasValidMoves() {
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (c < COLS - 1) {
          this._swapInGrid(r, c, r, c + 1);
          const m = this._findMatches();
          this._swapInGrid(r, c, r, c + 1);
          if (m.length > 0) return true;
        }
        if (r < ROWS - 1) {
          this._swapInGrid(r, c, r + 1, c);
          const m = this._findMatches();
          this._swapInGrid(r, c, r + 1, c);
          if (m.length > 0) return true;
        }
      }
    }
    return false;
  }

  _swapInGrid(r1, c1, r2, c2) {
    const tmp = this._grid[r1][c1];
    this._grid[r1][c1] = this._grid[r2][c2];
    this._grid[r2][c2] = tmp;
  }

  _findMatches() {
    const matched = new Set();
    // 水平
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c <= COLS - 3; c++) {
        const t = this._grid[r][c]?.type;
        if (!t) continue;
        let len = 1;
        while (c + len < COLS && this._grid[r][c + len]?.type === t) len++;
        if (len >= 3) {
          for (let i = 0; i < len; i++) matched.add(`${r},${c + i}`);
        }
      }
    }
    // 垂直
    for (let c = 0; c < COLS; c++) {
      for (let r = 0; r <= ROWS - 3; r++) {
        const t = this._grid[r][c]?.type;
        if (!t) continue;
        let len = 1;
        while (r + len < ROWS && this._grid[r + len][c]?.type === t) len++;
        if (len >= 3) {
          for (let i = 0; i < len; i++) matched.add(`${r + i},${c}`);
        }
      }
    }
    return Array.from(matched).map(s => {
      const [r, c] = s.split(',').map(Number);
      return { row: r, col: c };
    });
  }

  // ─── 更新 ───

  update(dt) {
    this._time += dt;

    if (!this._started) {
      this._introProgress += dt / INTRO_DURATION;
      let allSpawned = true;
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const tile = this._grid[r][c];
          const elapsed = this._time - (tile.fallDelay || 0);
          if (elapsed > 0) {
            tile.fallProgress = Math.min(1, elapsed / 0.4);
            tile.spawned = true;
          }
          if (!tile.spawned) allSpawned = false;
        }
      }
      if (allSpawned && this._introProgress >= 1) this._started = true;
      this._updateParticles(dt);
      this._updateFloatTexts(dt);
      return;
    }

    if (this._ended) {
      this._endProgress += dt * 2;
      this._updateParticles(dt);
      this._updateFloatTexts(dt);
      if (this._endProgress >= 1) this._goToEndScene();
      return;
    }

    this._gameTime -= dt;
    if (this._gameTime <= 0) {
      this._gameTime = 0;
      this._endGame();
      return;
    }

    switch (this._animState) {
      case 'swap': this._updateSwapAnim(dt); break;
      case 'remove': this._updateRemoveAnim(dt); break;
      case 'fall': this._updateFallAnim(dt); break;
      default: this._handleInput(); break;
    }

    this._updateParticles(dt);
    this._updateFloatTexts(dt);
  }

  _handleInput() {
    if (!this.input.justPressed || this._animating) return;
    const { x: mx, y: my } = this.input;
    const col = Math.floor((mx - this._boardX) / this._tileSize);
    const row = Math.floor((my - this._boardY) / this._tileSize);

    if (row < 0 || row >= ROWS || col < 0 || col >= COLS) {
      this._selected = null;
      return;
    }

    if (!this._selected) {
      this._selected = { row, col };
    } else {
      const { row: sr, col: sc } = this._selected;
      const dr = Math.abs(row - sr);
      const dc = Math.abs(col - sc);
      if ((dr === 1 && dc === 0) || (dr === 0 && dc === 1)) {
        this._startSwap(sr, sc, row, col);
        this._selected = null;
      } else if (row === sr && col === sc) {
        this._selected = null;
      } else {
        this._selected = { row, col };
      }
    }
  }

  _startSwap(r1, c1, r2, c2) {
    this._animState = 'swap';
    this._animating = true;
    this._swapAnim = {
      r1, c1, r2, c2,
      progress: 0,
      x1: this._boardX + c1 * this._tileSize + this._tileSize / 2,
      y1: this._boardY + r1 * this._tileSize + this._tileSize / 2,
      x2: this._boardX + c2 * this._tileSize + this._tileSize / 2,
      y2: this._boardY + r2 * this._tileSize + this._tileSize / 2,
      swapped: false,
    };
    this._swapCount++;
  }

  _updateSwapAnim(dt) {
    const a = this._swapAnim;
    if (!a) { this._animState = 'idle'; this._animating = false; return; }
    a.progress += dt / SWAP_DURATION;
    if (a.progress >= 0.5 && !a.swapped) {
      this._swapInGrid(a.r1, a.c1, a.r2, a.c2);
      a.swapped = true;
    }
    if (a.progress >= 1) {
      this._updateTilePositions();
      const matches = this._findMatches();
      if (matches.length > 0) {
        this._combo = 0;
        this._startRemoveAnim(matches);
      } else {
        this._swapInGrid(a.r1, a.c1, a.r2, a.c2);
        this._updateTilePositions();
        this._animState = 'idle';
        this._animating = false;
      }
      this._swapAnim = null;
    }
  }

  _updateTilePositions() {
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const tile = this._grid[r][c];
        if (tile) {
          tile.x = this._boardX + c * this._tileSize + this._tileSize / 2;
          tile.targetY = this._boardY + r * this._tileSize + this._tileSize / 2;
        }
      }
    }
  }

  _startRemoveAnim(matches) {
    this._animState = 'remove';
    this._removeProgress = 0;
    this._matchedCells = matches;

    for (const m of matches) {
      const tile = this._grid[m.row]?.[m.col];
      if (tile) tile.removing = true;
    }

    this._combo++;
    if (this._combo > this._maxCombo) this._maxCombo = this._combo;
    const baseScore = matches.length * 5;
    const comboMul = 1 + (this._combo - 1) * 0.5;
    const earned = Math.floor(baseScore * comboMul);
    this._score += earned;
    this._spiritCount += matches.length;

    for (const m of matches) {
      const tile = this._grid[m.row]?.[m.col];
      if (tile) {
        this._spiritTypeDistribution[tile.type] = (this._spiritTypeDistribution[tile.type] || 0) + 1;
        if (!this._discoveredTypes.includes(tile.type)) {
          this._discoveredTypes.push(tile.type);
        }
      }
    }

    // 飘字
    const cm = matches[Math.floor(matches.length / 2)];
    const fx = this._boardX + cm.col * this._tileSize + this._tileSize / 2;
    const fy = this._boardY + cm.row * this._tileSize + this._tileSize / 2;
    let txt = `+${earned}`;
    if (this._combo > 1) txt += ` ×${this._combo}`;
    this._floatTexts.push({ x: fx, y: fy, text: txt, alpha: 1, vy: -60, life: 1.0 });

    // 粒子（用墨灵对应墨色）
    for (const m of matches) {
      const tile = this._grid[m.row]?.[m.col];
      if (tile) {
        const conf = SPIRIT_CONFIG[tile.type];
        const px = this._boardX + m.col * this._tileSize + this._tileSize / 2;
        const py = this._boardY + m.row * this._tileSize + this._tileSize / 2;
        this._spawnParticles(px, py, conf ? conf.behavior.radius > 13 ? 'rgba(255,215,0,0.8)' : 'rgba(26,26,26,0.7)' : 'rgba(26,26,26,0.7)', 4);
      }
    }
  }

  _updateRemoveAnim(dt) {
    this._removeProgress += dt / REMOVE_DURATION;
    for (const m of this._matchedCells) {
      const tile = this._grid[m.row]?.[m.col];
      if (tile) {
        tile.scale = Math.max(0, 1 - this._removeProgress);
        tile.alpha = Math.max(0, 1 - this._removeProgress);
      }
    }
    if (this._removeProgress >= 1) {
      this._removeAndRefill();
    }
  }

  _removeAndRefill() {
    const types = this._matchTypes;
    for (let c = 0; c < COLS; c++) {
      const remaining = [];
      for (let r = ROWS - 1; r >= 0; r--) {
        const tile = this._grid[r][c];
        if (tile && !tile.removing) remaining.push(tile);
      }
      remaining.reverse();
      const emptyCount = ROWS - remaining.length;

      for (let r = 0; r < ROWS; r++) {
        if (r < emptyCount) {
          const type = types[Math.floor(Math.random() * types.length)];
          const targetX = this._boardX + c * this._tileSize + this._tileSize / 2;
          const targetY = this._boardY + r * this._tileSize + this._tileSize / 2;
          this._grid[r][c] = {
            type,
            x: targetX,
            y: this._boardY - (emptyCount - r) * this._tileSize,
            targetY,
            alpha: 1, scale: 1,
            removing: false,
            fallDelay: 0, fallProgress: 0, spawned: true,
          };
        } else {
          const tile = remaining[r - emptyCount];
          tile.targetY = this._boardY + r * this._tileSize + this._tileSize / 2;
          tile.x = this._boardX + c * this._tileSize + this._tileSize / 2;
          tile.scale = 1; tile.alpha = 1; tile.removing = false;
          this._grid[r][c] = tile;
        }
      }
    }
    this._animState = 'fall';
    this._falling = true;
  }

  _updateFallAnim(dt) {
    let allSettled = true;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const tile = this._grid[r][c];
        if (!tile) continue;
        const dy = tile.targetY - tile.y;
        if (Math.abs(dy) > 1) {
          tile.y += Math.sign(dy) * Math.min(FALL_SPEED * dt, Math.abs(dy));
          allSettled = false;
        } else {
          tile.y = tile.targetY;
        }
      }
    }
    if (allSettled) {
      this._falling = false;
      const matches = this._findMatches();
      if (matches.length > 0) {
        this._startRemoveAnim(matches);
      } else {
        if (!this._hasValidMoves()) this._shuffleBoard();
        this._animState = 'idle';
        this._animating = false;
      }
    }
  }

  _shuffleBoard() {
    const allTypes = [];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (this._grid[r][c]) allTypes.push(this._grid[r][c].type);
      }
    }
    for (let i = allTypes.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [allTypes[i], allTypes[j]] = [allTypes[j], allTypes[i]];
    }
    let idx = 0;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (this._grid[r][c]) {
          this._grid[r][c].type = allTypes[idx++];
          this._grid[r][c].x = this._boardX + c * this._tileSize + this._tileSize / 2;
          this._grid[r][c].y = this._boardY + r * this._tileSize + this._tileSize / 2;
          this._grid[r][c].targetY = this._grid[r][c].y;
        }
      }
    }
    if (this._findMatches().length === 0 && !this._hasValidMoves()) {
      this._initBoard();
      this._updateTilePositions();
    }
    this._floatTexts.push({ x: this.width / 2, y: this.height / 2, text: '洗牌!', alpha: 1, vy: -40, life: 1.0 });
  }

  _endGame() {
    this._ended = true;
    this._endProgress = 0;
    store.set('score', this._score);
    store.setStats({
      spiritCount: this._spiritCount,
      strokeCount: this._swapCount,
      loopCount: 0,
      fusionCount: 0,
      duration: GAME_DURATION,
      inkDistribution: {},
      spiritTypeDistribution: { ...this._spiritTypeDistribution },
      discoveredTypes: [...this._discoveredTypes],
    });
  }

  _goToEndScene() {
    store.addTotalSpiritCount(this._spiritCount);
    import('./EndScene.js').then(({ EndScene }) => {
      this.game.sceneManager.change(EndScene);
    });
  }

  _spawnParticles(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 / count) * i + Math.random() * 0.5;
      const speed = 40 + Math.random() * 60;
      this._particles.push({
        x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        life: 0.5 + Math.random() * 0.3, maxLife: 0.8,
        radius: 2 + Math.random() * 3, color,
      });
    }
  }

  _updateParticles(dt) {
    for (let i = this._particles.length - 1; i >= 0; i--) {
      const p = this._particles[i];
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 80 * dt;
      p.life -= dt;
      if (p.life <= 0) this._particles.splice(i, 1);
    }
  }

  _updateFloatTexts(dt) {
    for (let i = this._floatTexts.length - 1; i >= 0; i--) {
      const ft = this._floatTexts[i];
      ft.y += ft.vy * dt; ft.life -= dt; ft.alpha = Math.max(0, ft.life);
      if (ft.life <= 0) this._floatTexts.splice(i, 1);
    }
  }

  // ─── 渲染 ───

  render(ctx) {
    const { width, height } = this;
    if (this._paperCanvas) {
      ctx.drawImage(this._paperCanvas, 0, 0);
    } else {
      ctx.fillStyle = config.canvas.bgColor;
      ctx.fillRect(0, 0, width, height);
    }

    this._renderHUD(ctx, width);
    this._renderBoard(ctx);
    this._renderTiles(ctx);

    if (this._selected && this._animState === 'idle') {
      this._renderSelection(ctx);
    }

    this._renderParticles(ctx);
    this._renderFloatTexts(ctx);

    if (this._ended) this._renderEndOverlay(ctx, width, height);
  }

  _renderHUD(ctx, width) {
    ctx.save();
    ctx.fillStyle = 'rgba(26,26,26,0.08)';
    ctx.fillRect(0, 0, width, 60);

    ctx.fillStyle = 'rgba(26,26,26,0.45)';
    ctx.font = '11px serif';
    ctx.textAlign = 'left';
    ctx.fillText('墨灵消消乐', 14, 20);

    ctx.fillStyle = 'rgba(26,26,26,0.85)';
    ctx.font = 'bold 22px serif';
    ctx.textAlign = 'center';
    ctx.fillText(this._score.toString(), width / 2, 32);

    ctx.fillStyle = 'rgba(26,26,26,0.4)';
    ctx.font = '10px serif';
    ctx.fillText('分数', width / 2, 48);

    const timeLeft = Math.max(0, Math.ceil(this._gameTime));
    ctx.fillStyle = timeLeft <= 10 ? 'rgba(194,58,43,0.9)' : 'rgba(26,26,26,0.85)';
    ctx.font = 'bold 20px serif';
    ctx.textAlign = 'right';
    ctx.fillText(`${timeLeft}s`, width - 14, 30);

    ctx.fillStyle = 'rgba(196,149,58,0.75)';
    ctx.font = '12px serif';
    ctx.fillText(`✦${this._spiritCount}`, width - 14, 48);

    if (this._combo > 1) {
      ctx.globalAlpha = 0.5 + Math.sin(this._time * 6) * 0.3;
      ctx.fillStyle = 'rgba(196,149,58,0.9)';
      ctx.font = 'bold 16px serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${this._combo}连击!`, width / 2, 56);
    }
    ctx.restore();
  }

  _renderBoard(ctx) {
    ctx.save();
    ctx.fillStyle = 'rgba(26,26,26,0.03)';
    const pad = 4;
    this._roundRect(ctx, this._boardX - pad, this._boardY - pad, this._boardW + pad * 2, this._boardH + pad * 2, 8);
    ctx.fill();

    ctx.strokeStyle = 'rgba(26,26,26,0.06)';
    ctx.lineWidth = 0.5;
    for (let r = 0; r <= ROWS; r++) {
      const y = this._boardY + r * this._tileSize;
      ctx.beginPath(); ctx.moveTo(this._boardX, y); ctx.lineTo(this._boardX + this._boardW, y); ctx.stroke();
    }
    for (let c = 0; c <= COLS; c++) {
      const x = this._boardX + c * this._tileSize;
      ctx.beginPath(); ctx.moveTo(x, this._boardY); ctx.lineTo(x, this._boardY + this._boardH); ctx.stroke();
    }
    ctx.restore();
  }

  _renderTiles(ctx) {
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const tile = this._grid[r]?.[c];
        if (!tile) continue;
        if (!this._started && !tile.spawned) continue;

        let renderX = tile.x;
        let renderY = tile.y;

        // 开场掉落
        if (!this._started && tile.fallProgress < 1) {
          const startY = this._boardY - this._tileSize * 2;
          renderY = startY + (tile.targetY - startY) * easeOutBounce(tile.fallProgress);
        }

        // 下落动画
        if (this._falling || this._animState === 'fall') {
          renderY = tile.y;
        }

        // 交换动画
        if (this._animState === 'swap' && this._swapAnim) {
          const a = this._swapAnim;
          const p = easeOutCubic(Math.min(a.progress, 1));
          if (r === a.r1 && c === a.c1) {
            renderX = a.x1 + (a.x2 - a.x1) * p;
            renderY = a.y1 + (a.y2 - a.y1) * p;
          } else if (r === a.r2 && c === a.c2) {
            renderX = a.x2 + (a.x1 - a.x2) * p;
            renderY = a.y2 + (a.y1 - a.y2) * p;
          }
        }

        this._renderSingleTile(ctx, renderX, renderY, tile);
      }
    }
  }

  /** 渲染单个方块——透明墨灵图片 + 墨色光晕 */
  _renderSingleTile(ctx, cx, cy, tile) {
    const ts = this._tileSize;
    const scale = tile.scale || 1;
    const alpha = tile.alpha !== undefined ? tile.alpha : 1;
    if (alpha <= 0 || scale <= 0) return;

    const conf = SPIRIT_CONFIG[tile.type];
    const half = ts * 0.44;

    ctx.save();
    ctx.globalAlpha = alpha;

    if (scale !== 1) {
      ctx.translate(cx, cy);
      ctx.scale(scale, scale);
      ctx.translate(-cx, -cy);
    }

    // ── 底层：墨色光晕圆 ──
    if (conf) {
      const inkColor = this._getInkColor(conf.inkType);
      const glowR = half * 0.85;
      const glow = ctx.createRadialGradient(cx, cy, glowR * 0.3, cx, cy, glowR);
      glow.addColorStop(0, inkColor.replace('0.85', '0.20'));
      glow.addColorStop(0.7, inkColor.replace('0.85', '0.08'));
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, glowR, 0, Math.PI * 2);
      ctx.fill();
    }

    // ── 中层：透明墨灵图片 ──
    const img = this._spiritImages.get(tile.type) || getSpiritImage(tile.type);
    const imgSize = ts * 0.75;
    if (img && img.complete && img.naturalWidth > 0) {
      ctx.drawImage(img, cx - imgSize / 2, cy - imgSize / 2, imgSize, imgSize);
    } else {
      // fallback：墨色圆点 + 墨灵名首字
      if (conf) {
        const inkColor = this._getInkColor(conf.inkType);
        ctx.fillStyle = inkColor;
        ctx.beginPath();
        ctx.arc(cx, cy, half * 0.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(245,240,232,0.8)';
      ctx.font = `bold ${Math.floor(ts * 0.3)}px serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(conf ? conf.name.charAt(0) : '?', cx, cy + 1);
    }

    // ── 顶层：呼吸微动（idle时轻微缩放闪烁） ──
    if (this._animState === 'idle' && !this._ended) {
      const breathe = 1 + Math.sin(this._time * 2 + cx * 0.1 + cy * 0.1) * 0.02;
      // 不需要实际缩放，视觉上已经够了
    }

    ctx.restore();
  }

  _getInkColor(inkType) {
    const colors = {
      xuan: 'rgba(26,26,26,0.85)',
      zhe: 'rgba(139,90,43,0.85)',
      zhu: 'rgba(194,58,43,0.85)',
      bi: 'rgba(46,139,87,0.85)',
      qing: 'rgba(42,110,110,0.85)',
      zi: 'rgba(106,50,142,0.85)',
      jin: 'rgba(196,149,58,0.85)',
    };
    return colors[inkType] || colors.xuan;
  }

  _renderSelection(ctx) {
    if (!this._selected) return;
    const { row, col } = this._selected;
    const cx = this._boardX + col * this._tileSize + this._tileSize / 2;
    const cy = this._boardY + row * this._tileSize + this._tileSize / 2;
    const half = this._tileSize * 0.44;

    ctx.save();
    const pulse = 0.6 + Math.sin(this._time * 5) * 0.2;
    ctx.strokeStyle = `rgba(196,149,58,${pulse})`;
    ctx.lineWidth = 2.5;
    ctx.shadowColor = 'rgba(196,149,58,0.5)';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(cx, cy, half + 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  _renderParticles(ctx) {
    ctx.save();
    for (const p of this._particles) {
      const a = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius * a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _renderFloatTexts(ctx) {
    ctx.save();
    for (const ft of this._floatTexts) {
      ctx.globalAlpha = ft.alpha;
      ctx.fillStyle = 'rgba(255,215,0,0.9)';
      ctx.shadowColor = 'rgba(255,215,0,0.5)';
      ctx.shadowBlur = 6;
      ctx.font = 'bold 18px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.restore();
  }

  _renderEndOverlay(ctx, width, height) {
    const alpha = Math.min(this._endProgress, 1) * 0.85;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(26,26,26,0.7)';
    ctx.fillRect(0, 0, width, height);

    ctx.globalAlpha = Math.min(this._endProgress * 2, 1);
    ctx.fillStyle = 'rgba(245,240,232,0.9)';
    ctx.font = 'bold 28px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('时间到', width / 2, height * 0.4);

    ctx.fillStyle = 'rgba(196,149,58,0.85)';
    ctx.font = '16px serif';
    ctx.fillText(`消除 ${this._spiritCount} 只墨灵`, width / 2, height * 0.48);

    ctx.fillStyle = 'rgba(245,240,232,0.5)';
    ctx.font = '13px serif';
    ctx.fillText('结算中...', width / 2, height * 0.56);
    ctx.restore();
  }

  _roundRect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.arcTo(x + w, y, x + w, y + r, r);
    ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
    ctx.lineTo(x + r, y + h);
    ctx.arcTo(x, y + h, x, y + h - r, r);
    ctx.arcTo(x, y, x + r, y, r);
    ctx.closePath();
  }

  _generatePaperTexture() {
    const w = Math.ceil(this.width);
    const h = Math.ceil(this.height);
    this._paperCanvas = document.createElement('canvas');
    this._paperCanvas.width = w;
    this._paperCanvas.height = h;
    const pctx = this._paperCanvas.getContext('2d');
    pctx.fillStyle = config.paper.baseColor;
    pctx.fillRect(0, 0, w, h);
    const imageData = pctx.getImageData(0, 0, w, h);
    const data = imageData.data;
    const strength = config.paper.noiseStrength;
    for (let i = 0; i < data.length; i += 4) {
      const noise = (Math.random() - 0.5) * strength;
      data[i] = Math.min(255, Math.max(0, data[i] + noise));
      data[i + 1] = Math.min(255, Math.max(0, data[i + 1] + noise));
      data[i + 2] = Math.min(255, Math.max(0, data[i + 2] + noise));
    }
    pctx.putImageData(imageData, 0, 0);
  }

  onResize(width, height) {
    this._calcLayout();
    this._updateTilePositions();
    this._generatePaperTexture();
  }

  exit() {
    super.exit();
    this._paperCanvas = null;
    this._particles = [];
    this._floatTexts = [];
  }
}
