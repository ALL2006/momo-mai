/**
 * @module ExchangeScene
 * @description 墨灵集市——兑换商城全屏场景：
 *              顶部导航栏（返回 + 标题 + 墨脉余额）
 *              墨灵→墨脉兑换区（货币转换）
 *              商品网格列表（2列，点击查看详情）
 *              商品详情弹窗（描述+价格+确认）
 *              收货地址表单（姓名/手机/地区/地址）
 *              兑换成功动画 + 比赛模拟友好提示
 * @exports ExchangeScene
 * @dependencies Scene, store, config, constants, eventBus
 * @status complete
 */

import { Scene } from '../core/Scene.js';
import { store } from '../store.js';
import { config } from '../config.js';
import { EXCHANGE_ITEMS } from '../constants.js';

/** 淡入动画速度（透明度/秒） */
const FADE_SPEED = 2.0;

/** 场景状态枚举 */
const PAGE_STATE = {
  MAIN: 'main',           // 商品列表主页
  DETAIL: 'detail',        // 商品详情弹窗
  ADDRESS: 'address',      // 地址填写表单
  SUCCESS: 'success',      // 兑换成功提示
  SIMULATION: 'simulation', // 比赛模拟友好提示
};

/** 配色常量 */
const COLORS = {
  bg: '#f5f0e8',
  navBg: 'rgba(30,28,25,0.92)',
  navBorder: 'rgba(196,149,58,0.2)',
  navText: 'rgba(245,240,232,0.9)',
  goldText: 'rgba(196,149,58,0.9)',
  goldDim: 'rgba(196,149,58,0.45)',
  cardBg: 'rgba(245,240,232,0.85)',
  cardBorder: 'rgba(26,26,26,0.1)',
  cardActiveBorder: 'rgba(196,149,58,0.5)',
  bodyText: 'rgba(40,30,20,0.8)',
  bodyTextLight: 'rgba(40,30,20,0.5)',
  sectionLine: 'rgba(196,149,58,0.2)',
  buttonGold: 'rgba(196,149,58,0.85)',
  buttonText: 'rgba(245,240,232,0.95)',
  disabledBg: 'rgba(26,26,26,0.08)',
  disabledText: 'rgba(26,26,26,0.3)',
  overlay: 'rgba(30,28,25,0.75)',
  successOverlay: 'rgba(30,28,25,0.88)',
  inputBg: 'rgba(245,240,232,0.7)',
  inputBorder: 'rgba(26,26,26,0.15)',
  inputActiveBorder: 'rgba(196,149,58,0.6)',
};

/** 布局常量 */
const LAYOUT = {
  navHeight: 52,
  navPaddingX: 20,
  sectionGap: 16,
  cardPaddingX: 20,
  cardPaddingY: 12,
  cardIconSize: 56,
  cardGap: 12,
  cardRadius: 12,
  buttonHeight: 44,
  buttonRadius: 22,
  detailPanelHeight: 320,
  formFieldHeight: 44,
  formFieldRadius: 10,
};

export class ExchangeScene extends Scene {
  enter() {
    super.enter();

    this._time = 0;
    this._alpha = 0;
    this._state = PAGE_STATE.MAIN;

    // 滚动偏移
    this._scrollY = 0;
    this._maxScrollY = 0;

    // 墨灵→墨脉 兑换数量选择
    const rate = config.exchange.spiritToMomaiRate;
    this._exchangeSpiritCount = rate; // 默认最小兑换量

    // 当前选中的商品
    this._selectedItem = null;

    // 地址表单数据
    this._addressForm = {
      name: '',
      phone: '',
      region: '',
      detail: '',
    };
    this._activeField = null; // 当前聚焦的输入字段名

    // 隐藏input元素（用于触发系统键盘）
    this._hiddenInput = null;

    // 商品图片缓存
    this._itemImages = {};
    this._loadItemImages();

    // 碰撞区域（render时计算）
    this._backBtnArea = null;
    this._exchangeBtnArea = null;
    this._itemCardAreas = [];
    this._detailConfirmArea = null;
    this._detailCloseArea = null;
    this._submitOrderArea = null;
    this._simCloseArea = null;

    // 动画
    this._successAnimTime = 0;
    this._detailSlideY = LAYOUT.detailPanelHeight; // 从底部滑入

    // 加减按钮区域
    this._minusBtnArea = null;
    this._plusBtnArea = null;

    // ─── 同步触摸监听器（移动端键盘弹出关键） ───
    // 移动端WebView要求在原始用户手势事件（touchstart/mousedown）的
    // 同步调用栈内执行input.focus()，否则系统键盘不会弹出。
    // InputManager的justPressed是延迟消费的（下一帧rAF），所以这里
    // 需要额外的同步监听器，仅在ADDRESS状态下拦截字段点击并立即focus。
    this._onRawTouchStart = (e) => {
      if (this._state !== PAGE_STATE.ADDRESS) return;
      if (!e.touches || e.touches.length === 0) return;
      this._trySyncFocusField(e.touches[0].clientX, e.touches[0].clientY);
    };
    this.game.canvas.addEventListener('touchstart', this._onRawTouchStart, { passive: true });

    this._onRawMouseDown = (e) => {
      if (this._state !== PAGE_STATE.ADDRESS) return;
      this._trySyncFocusField(e.clientX, e.clientY);
    };
    this.game.canvas.addEventListener('mousedown', this._onRawMouseDown);
  }

  /**
   * 同步检测地址字段碰撞并立即focus隐藏input
   * 在原始touchstart/mousedown事件内调用，坐标计算必须与_renderAddressForm一致
   */
  _trySyncFocusField(clientX, clientY) {
    const rect = this.game.canvas.getBoundingClientRect();
    const tx = clientX - rect.left;
    const ty = clientY - rect.top;
    const navH = LAYOUT.navHeight;
    const fieldStartY = navH + 20 + 52;
    const fieldGap = 56;
    const fieldX = 28;
    const fieldW = this.game.width - 56;
    const fieldNames = ['name', 'phone', 'region', 'detail'];
    for (let i = 0; i < fieldNames.length; i++) {
      const fieldY = fieldStartY + i * fieldGap;
      if (tx >= fieldX && tx <= fieldX + fieldW &&
          ty >= fieldY && ty <= fieldY + LAYOUT.formFieldHeight) {
        this._activeField = fieldNames[i];
        this._focusInput(fieldNames[i]);
        return;
      }
    }
  }

  exit() {
    super.exit();
    // 清理隐藏input
    if (this._hiddenInput && this._hiddenInput.parentNode) {
      this._hiddenInput.parentNode.removeChild(this._hiddenInput);
    }
    this._hiddenInput = null;
    // 清理同步触摸监听器
    if (this._onRawTouchStart) {
      this.game.canvas.removeEventListener('touchstart', this._onRawTouchStart);
      this._onRawTouchStart = null;
    }
    if (this._onRawMouseDown) {
      this.game.canvas.removeEventListener('mousedown', this._onRawMouseDown);
      this._onRawMouseDown = null;
    }
  }

  // ──────────────────────────────────────────
  //  图片加载
  // ──────────────────────────────────────────

  _loadItemImages() {
    for (const item of EXCHANGE_ITEMS) {
      const img = new Image();
      img.onload = () => {
        this._itemImages[item.id] = img;
      };
      img.onerror = () => {
        this._itemImages[item.id] = null; // 加载失败，用emoji fallback
      };
      img.src = `./assets/images/${item.icon}.png`;
    }
  }

  // ──────────────────────────────────────────
  //  更新
  // ──────────────────────────────────────────

  update(dt) {
    // 淡入
    if (this._alpha < 1) {
      this._alpha = Math.min(1, this._alpha + FADE_SPEED * dt);
    }

    this._time += dt;

    // 输入检测——消费 justPressed 事件
    if (this.input.justPressed) {
      this.handleTap(this.input.x, this.input.y);
    }
    // 滑动检测
    if (this.input.justReleased && this.input.speed > 50) {
      // swipe via speed on release — simplified
    }

    // 详情面板滑入动画
    if (this._state === PAGE_STATE.DETAIL) {
      this._detailSlideY = Math.max(0, this._detailSlideY - 600 * dt);
    } else {
      this._detailSlideY = LAYOUT.detailPanelHeight;
    }

    // 成功动画
    if (this._state === PAGE_STATE.SUCCESS) {
      this._successAnimTime += dt;
      if (this._successAnimTime > 2.0) {
        this._state = PAGE_STATE.SIMULATION;
      }
    }
  }

  // ──────────────────────────────────────────
  //  输入处理
  // ──────────────────────────────────────────

  handleTap(x, y) {
    switch (this._state) {
      case PAGE_STATE.MAIN:
        this._handleMainTap(x, y);
        break;
      case PAGE_STATE.DETAIL:
        this._handleDetailTap(x, y);
        break;
      case PAGE_STATE.ADDRESS:
        this._handleAddressTap(x, y);
        break;
      case PAGE_STATE.SIMULATION:
        this._handleSimulationTap(x, y);
        break;
    }
  }

  _handleMainTap(x, y) {
    // 返回按钮
    if (this._backBtnArea && this._hitTest(x, y, this._backBtnArea)) {
      this.game.sceneManager.pop();
      return;
    }

    // 墨灵→墨脉 兑换按钮
    if (this._exchangeBtnArea && this._hitTest(x, y, this._exchangeBtnArea)) {
      this._doSpiritExchange();
      return;
    }

    // 加减按钮
    if (this._minusBtnArea && this._hitTest(x, y, this._minusBtnArea)) {
      const rate = config.exchange.spiritToMomaiRate;
      this._exchangeSpiritCount = Math.max(rate, this._exchangeSpiritCount - rate);
      return;
    }
    if (this._plusBtnArea && this._hitTest(x, y, this._plusBtnArea)) {
      const rate = config.exchange.spiritToMomaiRate;
      const available = store.getAvailableSpiritCount();
      this._exchangeSpiritCount = Math.min(available, this._exchangeSpiritCount + rate);
      return;
    }

    // 商品卡片
    for (let i = 0; i < this._itemCardAreas.length; i++) {
      const area = this._itemCardAreas[i];
      if (this._hitTest(x, y, area)) {
        this._selectedItem = EXCHANGE_ITEMS[i];
        this._state = PAGE_STATE.DETAIL;
        this._detailSlideY = LAYOUT.detailPanelHeight;
        return;
      }
    }
  }

  _handleDetailTap(x, y) {
    // 关闭按钮
    if (this._detailCloseArea && this._hitTest(x, y, this._detailCloseArea)) {
      this._state = PAGE_STATE.MAIN;
      this._selectedItem = null;
      return;
    }

    // 确认兑换按钮
    if (this._detailConfirmArea && this._hitTest(x, y, this._detailConfirmArea)) {
      const balance = store.getMomaiBalance();
      if (this._selectedItem && balance >= this._selectedItem.price) {
        this._state = PAGE_STATE.ADDRESS;
        this._addressForm = { name: '', phone: '', region: '', detail: '' };
        this._activeField = null;
      }
      return;
    }
  }

  _handleAddressTap(x, y) {
    const { width, height } = this.game;

    // 返回按钮（在地址表单中也可以返回详情）
    if (this._backBtnArea && this._hitTest(x, y, this._backBtnArea)) {
      this._state = PAGE_STATE.DETAIL;
      this._blurInput();
      return;
    }

    // 检查表单字段区域（坐标必须与 _renderAddressForm 一致）
    const fieldNames = ['name', 'phone', 'region', 'detail'];
    const navH = LAYOUT.navHeight;
    const formStartY = navH + 20;
    const fieldStartY = formStartY + 52;
    const fieldGap = 56;
    const fieldX = 28;
    const fieldW = width - 56;

    for (let i = 0; i < fieldNames.length; i++) {
      const fieldY = fieldStartY + i * fieldGap;
      const fieldArea = { x: fieldX, y: fieldY, w: fieldW, h: LAYOUT.formFieldHeight };
      if (this._hitTest(x, y, fieldArea)) {
        this._activeField = fieldNames[i];
        this._focusInput(fieldNames[i]);
        return;
      }
    }

    // 提交订单按钮
    if (this._submitOrderArea && this._hitTest(x, y, this._submitOrderArea)) {
      this._submitOrder();
      return;
    }

    // 点击空白处取消聚焦
    this._activeField = null;
    this._blurInput();
  }

  _handleSimulationTap(x, y) {
    // 关闭模拟提示，回到主页
    if (this._simCloseArea && this._hitTest(x, y, this._simCloseArea)) {
      this._state = PAGE_STATE.MAIN;
      this._selectedItem = null;
      return;
    }
    // 点击任意处也可关闭
    this._state = PAGE_STATE.MAIN;
    this._selectedItem = null;
  }

  // ──────────────────────────────────────────
  //  键盘输入桥接
  // ──────────────────────────────────────────

  _focusInput(fieldName) {
    if (!this._hiddenInput) {
      this._hiddenInput = document.createElement('input');
      this._hiddenInput.type = 'text';
      this._hiddenInput.style.cssText = 'position:fixed;top:-100px;left:-100px;width:1px;height:1px;opacity:0;';
      document.body.appendChild(this._hiddenInput);
    }

    // 根据字段类型设置input属性
    if (fieldName === 'phone') {
      this._hiddenInput.type = 'tel';
      this._hiddenInput.inputMode = 'tel';
    } else {
      this._hiddenInput.type = 'text';
      this._hiddenInput.inputMode = 'text';
    }

    this._hiddenInput.value = this._addressForm[fieldName] || '';
    this._hiddenInput.oninput = () => {
      let val = this._hiddenInput.value;
      if (fieldName === 'phone') {
        val = val.replace(/[^0-9]/g, '').slice(0, 11);
        this._hiddenInput.value = val;
      }
      this._addressForm[fieldName] = val;
    };
    this._hiddenInput.focus();
  }

  _blurInput() {
    if (this._hiddenInput) {
      this._hiddenInput.blur();
    }
  }

  // ──────────────────────────────────────────
  //  业务逻辑
  // ──────────────────────────────────────────

  _doSpiritExchange() {
    const result = store.exchangeSpiritToMomai(this._exchangeSpiritCount);
    if (result.success) {
      // 重置兑换数量
      const rate = config.exchange.spiritToMomaiRate;
      this._exchangeSpiritCount = rate;
    }
  }

  _submitOrder() {
    const { name, phone, region, detail } = this._addressForm;

    // 验证
    if (!name.trim()) return;
    if (!phone.trim() || phone.length < 11) return;
    if (!region.trim()) return;
    if (!detail.trim()) return;

    if (!this._selectedItem) return;

    const result = store.exchangeItem(
      this._selectedItem.id,
      this._selectedItem.name,
      this._selectedItem.price,
      { name: name.trim(), phone: phone.trim(), region: region.trim(), detail: detail.trim() }
    );

    if (result.success) {
      this._state = PAGE_STATE.SUCCESS;
      this._successAnimTime = 0;
      this._blurInput();
    }
  }

  // ──────────────────────────────────────────
  //  渲染
  // ──────────────────────────────────────────

  render(ctx) {
    const { width, height } = this.game;

    ctx.save();
    ctx.globalAlpha = this._alpha;

    // 宣纸背景
    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, width, height);

    // 顶部导航栏
    this._renderNav(ctx, width);

    switch (this._state) {
      case PAGE_STATE.MAIN:
        this._renderExchangeZone(ctx, width, height);
        this._renderShopGrid(ctx, width, height);
        break;

      case PAGE_STATE.DETAIL:
        this._renderExchangeZone(ctx, width, height);
        this._renderShopGrid(ctx, width, height);
        this._renderDetailOverlay(ctx, width, height);
        break;

      case PAGE_STATE.ADDRESS:
        this._renderAddressForm(ctx, width, height);
        break;

      case PAGE_STATE.SUCCESS:
        this._renderSuccessAnim(ctx, width, height);
        break;

      case PAGE_STATE.SIMULATION:
        this._renderSimulationHint(ctx, width, height);
        break;
    }

    ctx.restore();
  }

  // ─── 顶部导航栏 ───

  _renderNav(ctx, width) {
    const navH = LAYOUT.navHeight;

    // 导航栏背景
    ctx.fillStyle = COLORS.navBg;
    ctx.fillRect(0, 0, width, navH);

    // 底部金线
    ctx.strokeStyle = COLORS.navBorder;
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(0, navH);
    ctx.lineTo(width, navH);
    ctx.stroke();

    // 返回按钮 "←"
    const backX = LAYOUT.navPaddingX;
    const backY = navH / 2;
    this._backBtnArea = { x: backX - 4, y: backY - 18, w: 36, h: 36 };

    ctx.fillStyle = COLORS.navText;
    ctx.font = '20px serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('←', backX, backY);

    // 标题
    ctx.fillStyle = COLORS.navText;
    ctx.font = 'bold 17px serif';
    ctx.textAlign = 'center';
    ctx.fillText('墨灵集市', width / 2, navH / 2);

    // 墨脉余额
    const balance = store.getMomaiBalance();
    const balText = `墨脉 ${balance}`;
    ctx.font = '13px serif';
    const balW = ctx.measureText(balText).width + 16;
    const balX = width - balW - 12;
    const balY = navH / 2 - 12;
    const balH = 24;
    const balR = 12;

    // 余额胶囊
    ctx.fillStyle = 'rgba(196,149,58,0.15)';
    ctx.beginPath();
    this._drawCapsule(ctx, balX, balY, balW, balH, balR);
    ctx.fill();

    ctx.fillStyle = COLORS.goldText;
    ctx.font = '13px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(balText, balX + balW / 2, navH / 2);
  }

  // ─── 墨灵→墨脉 兑换区 ───

  _renderExchangeZone(ctx, width, height) {
    const navH = LAYOUT.navHeight;
    const paddingX = LAYOUT.cardPaddingX;
    const zoneY = navH + 14;
    const zoneW = width - paddingX * 2;
    const zoneH = 90;
    const rate = config.exchange.spiritToMomaiRate;
    const available = store.getAvailableSpiritCount();
    const balance = store.getMomaiBalance();

    // 兑换区背景
    ctx.fillStyle = 'rgba(196,149,58,0.06)';
    this._roundedRect(ctx, paddingX, zoneY, zoneW, zoneH, LAYOUT.cardRadius);
    ctx.fill();

    ctx.strokeStyle = 'rgba(196,149,58,0.12)';
    ctx.lineWidth = 0.5;
    this._roundedRect(ctx, paddingX, zoneY, zoneW, zoneH, LAYOUT.cardRadius);
    ctx.stroke();

    // 标题行
    ctx.fillStyle = COLORS.bodyText;
    ctx.font = 'bold 14px serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('墨灵 → 墨脉', paddingX + 14, zoneY + 12);

    // 兑换比提示
    ctx.fillStyle = COLORS.bodyTextLight;
    ctx.font = '11px serif';
    ctx.fillText(`${rate}墨灵 = 1墨脉`, paddingX + 100, zoneY + 14);

    // 可用墨灵
    ctx.fillStyle = COLORS.bodyTextLight;
    ctx.font = '12px serif';
    ctx.textAlign = 'left';
    ctx.fillText(`可用墨灵: ${available}`, paddingX + 14, zoneY + 36);

    // 加减选择器
    const selectorX = paddingX + 14;
    const selectorY = zoneY + 56;
    const btnSize = 28;

    // 减号按钮
    this._minusBtnArea = { x: selectorX, y: selectorY, w: btnSize, h: btnSize };
    ctx.fillStyle = available >= rate * 2 ? 'rgba(196,149,58,0.15)' : COLORS.disabledBg;
    this._roundedRect(ctx, selectorX, selectorY, btnSize, btnSize, 6);
    ctx.fill();
    ctx.fillStyle = available >= rate * 2 ? COLORS.goldText : COLORS.disabledText;
    ctx.font = 'bold 16px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('−', selectorX + btnSize / 2, selectorY + btnSize / 2);

    // 数量显示
    const countText = `${this._exchangeSpiritCount}`;
    ctx.fillStyle = COLORS.bodyText;
    ctx.font = 'bold 15px serif';
    ctx.textAlign = 'center';
    ctx.fillText(countText, selectorX + btnSize + 26, selectorY + btnSize / 2);

    // 加号按钮
    const plusX = selectorX + btnSize + 52;
    this._plusBtnArea = { x: plusX, y: selectorY, w: btnSize, h: btnSize };
    const canAdd = this._exchangeSpiritCount + rate <= available;
    ctx.fillStyle = canAdd ? 'rgba(196,149,58,0.15)' : COLORS.disabledBg;
    this._roundedRect(ctx, plusX, selectorY, btnSize, btnSize, 6);
    ctx.fill();
    ctx.fillStyle = canAdd ? COLORS.goldText : COLORS.disabledText;
    ctx.font = 'bold 16px serif';
    ctx.fillText('+', plusX + btnSize / 2, selectorY + btnSize / 2);

    // = 获得 X 墨脉
    const momaiGained = this._exchangeSpiritCount / rate;
    ctx.fillStyle = COLORS.goldDim;
    ctx.font = '12px serif';
    ctx.textAlign = 'left';
    ctx.fillText(`= ${momaiGained} 墨脉`, plusX + btnSize + 10, selectorY + btnSize / 2);

    // 兑换按钮
    const btnW = 80;
    const btnH = 32;
    const btnX = width - paddingX - 14 - btnW;
    const btnY = zoneY + zoneH - 14 - btnH;
    this._exchangeBtnArea = { x: btnX, y: btnY, w: btnW, h: btnH };

    const canExchange = available >= rate;
    ctx.fillStyle = canExchange ? COLORS.buttonGold : COLORS.disabledBg;
    this._roundedRect(ctx, btnX, btnY, btnW, btnH, btnH / 2);
    ctx.fill();

    ctx.fillStyle = canExchange ? COLORS.buttonText : COLORS.disabledText;
    ctx.font = 'bold 13px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('兑 换', btnX + btnW / 2, btnY + btnH / 2);
  }

  // ─── 商品网格 ───

  _renderShopGrid(ctx, width, height) {
    const navH = LAYOUT.navHeight;
    const paddingX = LAYOUT.cardPaddingX;
    const exchangeZoneBottom = navH + 14 + 90 + LAYOUT.sectionGap;

    // 分隔线 + 标题
    const sectionY = exchangeZoneBottom;
    const lineW = width * 0.2;
    ctx.strokeStyle = COLORS.sectionLine;
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(paddingX + 20, sectionY + 8);
    ctx.lineTo(width / 2 - 50, sectionY + 8);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(width / 2 + 50, sectionY + 8);
    ctx.lineTo(width - paddingX - 20, sectionY + 8);
    ctx.stroke();

    ctx.fillStyle = COLORS.bodyTextLight;
    ctx.font = '13px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('墨脉好物', width / 2, sectionY + 8);

    // 商品卡片
    const gridStartY = sectionY + 26;
    const gridGap = LAYOUT.cardGap;
    const columns = config.exchange.gridColumns;
    const cardW = (width - paddingX * 2 - gridGap * (columns - 1)) / columns;
    const cardH = 130;
    const balance = store.getMomaiBalance();

    this._itemCardAreas = [];

    for (let i = 0; i < EXCHANGE_ITEMS.length; i++) {
      const item = EXCHANGE_ITEMS[i];
      const col = i % columns;
      const row = Math.floor(i / columns);
      const cardX = paddingX + col * (cardW + gridGap);
      const cardY = gridStartY + row * (cardH + gridGap) - this._scrollY;

      // 跳过屏幕外的卡片
      if (cardY + cardH < navH || cardY > height) continue;

      this._itemCardAreas.push({ x: cardX, y: cardY, w: cardW, h: cardH });

      const affordable = balance >= item.price;

      // 卡片背景
      ctx.fillStyle = COLORS.cardBg;
      this._roundedRect(ctx, cardX, cardY, cardW, cardH, LAYOUT.cardRadius);
      ctx.fill();

      ctx.strokeStyle = affordable ? COLORS.cardBorder : 'rgba(26,26,26,0.06)';
      ctx.lineWidth = 0.5;
      this._roundedRect(ctx, cardX, cardY, cardW, cardH, LAYOUT.cardRadius);
      ctx.stroke();

      // 商品图标（图片或emoji fallback）
      const img = this._itemImages[item.id];
      const iconCX = cardX + cardW / 2;
      const iconCY = cardY + 42;

      if (img) {
        const imgSize = LAYOUT.cardIconSize;
        ctx.drawImage(img, iconCX - imgSize / 2, iconCY - imgSize / 2, imgSize, imgSize);
      } else {
        // Emoji fallback
        ctx.fillStyle = affordable ? 'rgba(26,26,26,0.6)' : 'rgba(26,26,26,0.25)';
        ctx.font = '36px serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(item.emoji, iconCX, iconCY);
      }

      // 不可购买遮罩
      if (!affordable) {
        ctx.fillStyle = 'rgba(245,240,232,0.5)';
        ctx.fillRect(cardX, cardY, cardW, cardH);
      }

      // 商品名
      ctx.fillStyle = affordable ? COLORS.bodyText : COLORS.disabledText;
      ctx.font = 'bold 12px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(item.name, iconCX, cardY + 76);

      // 价格标签
      const priceText = `${item.price} 墨脉`;
      const priceW = ctx.measureText(priceText).width + 12;
      const priceX = iconCX - priceW / 2;
      const priceY = cardY + 96;
      const priceH = 22;
      const priceR = 11;

      ctx.fillStyle = affordable ? 'rgba(196,149,58,0.12)' : 'rgba(26,26,26,0.04)';
      this._drawCapsule(ctx, priceX, priceY, priceW, priceH, priceR);
      ctx.fill();

      ctx.fillStyle = affordable ? COLORS.goldText : COLORS.disabledText;
      ctx.font = '11px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(priceText, iconCX, priceY + priceH / 2);
    }

    // 更新最大滚动距离
    const totalRows = Math.ceil(EXCHANGE_ITEMS.length / columns);
    const totalGridH = totalRows * (cardH + gridGap);
    this._maxScrollY = Math.max(0, totalGridH - (height - gridStartY - 60));
  }

  // ─── 商品详情弹窗 ───

  _renderDetailOverlay(ctx, width, height) {
    const item = this._selectedItem;
    if (!item) return;

    // 半透明遮罩
    ctx.fillStyle = COLORS.overlay;
    ctx.fillRect(0, 0, width, height);

    // 详情面板（从底部滑入）
    const panelH = LAYOUT.detailPanelHeight;
    const panelY = height - panelH + this._detailSlideY;
    const panelR = 20;

    // 面板背景
    ctx.fillStyle = 'rgba(245,240,232,0.97)';
    this._roundedRect(ctx, 0, panelY, width, panelH, panelR);
    ctx.fill();

    // 顶部金线
    ctx.strokeStyle = COLORS.navBorder;
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(30, panelY + 6);
    ctx.lineTo(width - 30, panelY + 6);
    ctx.stroke();

    // 关闭按钮 (×)
    const closeX = width - 36;
    const closeY = panelY + 16;
    this._detailCloseArea = { x: closeX - 12, y: closeY - 12, w: 24, h: 24 };

    ctx.fillStyle = COLORS.bodyTextLight;
    ctx.font = '18px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('×', closeX, closeY);

    // 商品图标
    const img = this._itemImages[item.id];
    const iconCX = width / 2;
    const iconCY = panelY + 70;

    if (img) {
      ctx.drawImage(img, iconCX - 32, iconCY - 32, 64, 64);
    } else {
      ctx.fillStyle = 'rgba(26,26,26,0.5)';
      ctx.font = '44px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(item.emoji, iconCX, iconCY);
    }

    // 商品名
    ctx.fillStyle = COLORS.bodyText;
    ctx.font = 'bold 18px serif';
    ctx.fillText(item.name, iconCX, panelY + 120);

    // 描述
    ctx.fillStyle = COLORS.bodyTextLight;
    ctx.font = '13px serif';
    ctx.fillText(item.desc, iconCX, panelY + 148);

    // 价格
    const balance = store.getMomaiBalance();
    const affordable = balance >= item.price;

    ctx.fillStyle = affordable ? COLORS.goldText : 'rgba(200,60,60,0.7)';
    ctx.font = 'bold 16px serif';
    ctx.fillText(`${item.price} 墨脉`, iconCX, panelY + 180);

    // 余额提示
    ctx.fillStyle = COLORS.bodyTextLight;
    ctx.font = '12px serif';
    ctx.fillText(`当前余额: ${balance} 墨脉`, iconCX, panelY + 205);

    // 确认按钮
    const btnW = width * 0.6;
    const btnH = LAYOUT.buttonHeight;
    const btnX = (width - btnW) / 2;
    const btnY = panelY + panelH - btnH - 30;
    this._detailConfirmArea = { x: btnX, y: btnY, w: btnW, h: btnH };

    ctx.fillStyle = affordable ? COLORS.buttonGold : COLORS.disabledBg;
    this._roundedRect(ctx, btnX, btnY, btnW, btnH, LAYOUT.buttonRadius);
    ctx.fill();

    ctx.fillStyle = affordable ? COLORS.buttonText : COLORS.disabledText;
    ctx.font = 'bold 15px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(affordable ? '立即兑换' : '墨脉不足', btnX + btnW / 2, btnY + btnH / 2);
  }

  // ─── 收货地址表单 ───

  _renderAddressForm(ctx, width, height) {
    // 表单背景
    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, width, height);

    // 顶部导航
    this._renderNav(ctx, width);

    const navH = LAYOUT.navHeight;
    const paddingX = 28;
    const formStartY = navH + 20;

    // 标题
    ctx.fillStyle = COLORS.bodyText;
    ctx.font = 'bold 17px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('填写收货地址', width / 2, formStartY);

    // 商品名提示
    if (this._selectedItem) {
      ctx.fillStyle = COLORS.goldDim;
      ctx.font = '12px serif';
      ctx.fillText(`兑换: ${this._selectedItem.name} · ${this._selectedItem.price}墨脉`, width / 2, formStartY + 26);
    }

    // 表单字段
    const fields = [
      { key: 'name', label: '收货人', placeholder: '请输入姓名' },
      { key: 'phone', label: '手机号', placeholder: '请输入手机号' },
      { key: 'region', label: '所在地区', placeholder: '如: 山西省太原市太谷区' },
      { key: 'detail', label: '详细地址', placeholder: '街道/门牌号等' },
    ];

    const fieldGap = 56;
    const fieldStartY = formStartY + 52;
    const fieldW = width - paddingX * 2;

    for (let i = 0; i < fields.length; i++) {
      const f = fields[i];
      const fy = fieldStartY + i * fieldGap;
      const isActive = this._activeField === f.key;

      // 标签
      ctx.fillStyle = COLORS.bodyTextLight;
      ctx.font = '12px serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      ctx.fillText(f.label, paddingX, fy - 2);

      // 输入框背景
      ctx.fillStyle = COLORS.inputBg;
      this._roundedRect(ctx, paddingX, fy, fieldW, LAYOUT.formFieldHeight, LAYOUT.formFieldRadius);
      ctx.fill();

      // 输入框边框
      ctx.strokeStyle = isActive ? COLORS.inputActiveBorder : COLORS.inputBorder;
      ctx.lineWidth = isActive ? 1.2 : 0.5;
      this._roundedRect(ctx, paddingX, fy, fieldW, LAYOUT.formFieldHeight, LAYOUT.formFieldRadius);
      ctx.stroke();

      // 值或占位符
      const value = this._addressForm[f.key];
      if (value) {
        ctx.fillStyle = COLORS.bodyText;
        ctx.font = '14px serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(value, paddingX + 12, fy + LAYOUT.formFieldHeight / 2);
      } else {
        ctx.fillStyle = COLORS.disabledText;
        ctx.font = '13px serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(f.placeholder, paddingX + 12, fy + LAYOUT.formFieldHeight / 2);
      }

      // 光标闪烁
      if (isActive && value) {
        const cursorAlpha = Math.sin(this._time * 5) > 0 ? 0.8 : 0;
        if (cursorAlpha > 0) {
          const textW = ctx.measureText(value).width;
          ctx.fillStyle = `rgba(196,149,58,${cursorAlpha})`;
          ctx.fillRect(paddingX + 12 + textW + 2, fy + 10, 1.5, LAYOUT.formFieldHeight - 20);
        }
      }
    }

    // 提交按钮
    const btnW = width * 0.7;
    const btnH = LAYOUT.buttonHeight;
    const btnX = (width - btnW) / 2;
    const btnY = fieldStartY + fields.length * fieldGap + 20;
    this._submitOrderArea = { x: btnX, y: btnY, w: btnW, h: btnH };

    const { name, phone, region, detail } = this._addressForm;
    const canSubmit = name.trim() && phone.trim().length >= 11 && region.trim() && detail.trim();

    ctx.fillStyle = canSubmit ? COLORS.buttonGold : COLORS.disabledBg;
    this._roundedRect(ctx, btnX, btnY, btnW, btnH, LAYOUT.buttonRadius);
    ctx.fill();

    ctx.fillStyle = canSubmit ? COLORS.buttonText : COLORS.disabledText;
    ctx.font = 'bold 15px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('确认兑换', btnX + btnW / 2, btnY + btnH / 2);
  }

  // ─── 兑换成功动画 ───

  _renderSuccessAnim(ctx, width, height) {
    // 深色遮罩
    const overlayAlpha = Math.min(1, this._successAnimTime * 2);
    ctx.fillStyle = `rgba(30,28,25,${0.85 * overlayAlpha})`;
    ctx.fillRect(0, 0, width, height);

    const cx = width / 2;
    const cy = height * 0.4;

    // 扩散光环
    const ringR = Math.min(80, this._successAnimTime * 60);
    const ringAlpha = Math.max(0, 1 - this._successAnimTime * 0.5);
    ctx.strokeStyle = `rgba(196,149,58,${ringAlpha * 0.4})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
    ctx.stroke();

    // ✦ 符号
    const starAlpha = Math.min(1, this._successAnimTime * 3);
    ctx.fillStyle = `rgba(255,215,0,${starAlpha})`;
    ctx.font = '48px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('✦', cx, cy);

    // 文字
    const textAlpha = Math.max(0, Math.min(1, (this._successAnimTime - 0.5) * 3));
    ctx.fillStyle = `rgba(245,240,232,${textAlpha})`;
    ctx.font = 'bold 22px serif';
    ctx.fillText('兑换成功', cx, cy + 60);

    // 墨灵飘散粒子（简易）
    for (let i = 0; i < 6; i++) {
      const angle = (Math.PI * 2 / 6) * i + this._successAnimTime * 0.5;
      const dist = 30 + this._successAnimTime * 40;
      const px = cx + Math.cos(angle) * dist;
      const py = cy + Math.sin(angle) * dist;
      const pAlpha = Math.max(0, 1 - this._successAnimTime * 0.4);
      ctx.fillStyle = `rgba(196,149,58,${pAlpha * 0.5})`;
      ctx.beginPath();
      ctx.arc(px, py, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // ─── 比赛模拟友好提示 ───

  _renderSimulationHint(ctx, width, height) {
    // 深色遮罩
    ctx.fillStyle = COLORS.successOverlay;
    ctx.fillRect(0, 0, width, height);

    const cx = width / 2;
    const panelW = width - 60;
    const panelH = 260;
    const panelX = (width - panelW) / 2;
    const panelY = (height - panelH) / 2;

    // 面板背景
    ctx.fillStyle = 'rgba(245,240,232,0.97)';
    this._roundedRect(ctx, panelX, panelY, panelW, panelH, 16);
    ctx.fill();

    // 金色边框
    ctx.strokeStyle = 'rgba(196,149,58,0.3)';
    ctx.lineWidth = 1;
    this._roundedRect(ctx, panelX, panelY, panelW, panelH, 16);
    ctx.stroke();

    // ✦
    ctx.fillStyle = 'rgba(255,215,0,0.8)';
    ctx.font = '32px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('✨', cx, panelY + 36);

    // 主标题
    ctx.fillStyle = COLORS.bodyText;
    ctx.font = 'bold 17px serif';
    ctx.fillText('兑换成功', cx, panelY + 68);

    // 提示文字（分行渲染）
    const lines = [
      '这是"墨脉"参加',
      '抖音AI黑客松2026的',
      '模拟兑换体验。',
      '',
      '感谢你的参与！',
      '',
      '你的墨灵之路，才是真正的宝藏。',
    ];

    let lineY = panelY + 100;
    for (const line of lines) {
      if (line === '') {
        lineY += 6;
        continue;
      }
      ctx.fillStyle = COLORS.bodyTextLight;
      ctx.font = '13px serif';
      ctx.fillText(line, cx, lineY);
      lineY += 20;
    }

    // 关闭按钮
    const btnW = 120;
    const btnH = 36;
    const btnX = (width - btnW) / 2;
    const btnY = panelY + panelH - 50;
    this._simCloseArea = { x: btnX, y: btnY, w: btnW, h: btnH };

    ctx.fillStyle = COLORS.buttonGold;
    this._roundedRect(ctx, btnX, btnY, btnW, btnH, btnH / 2);
    ctx.fill();

    ctx.fillStyle = COLORS.buttonText;
    ctx.font = 'bold 14px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('我知道了', btnX + btnW / 2, btnY + btnH / 2);
  }

  // ──────────────────────────────────────────
  //  滚动处理
  // ──────────────────────────────────────────

  handleSwipe(dx, dy) {
    if (this._state !== PAGE_STATE.MAIN) return;
    this._scrollY = Math.max(0, Math.min(this._maxScrollY, this._scrollY - dy));
  }

  // ──────────────────────────────────────────
  //  工具方法
  // ──────────────────────────────────────────

  _hitTest(x, y, area) {
    return x >= area.x && x <= area.x + area.w && y >= area.y && y <= area.y + area.h;
  }

  _roundedRect(ctx, x, y, w, h, r) {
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

  _drawCapsule(ctx, x, y, w, h, r) {
    r = Math.min(r, h / 2, w / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
    ctx.lineTo(x + r, y + h);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
}
