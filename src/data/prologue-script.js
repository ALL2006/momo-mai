/**
 * @module prologue-script
 * @description 墨脉序章·创世传说——脚本数据 + 路径生成辅助函数
 *              坐标基于 375×812 设计稿
 *
 * 路径设计原则：
 * - 所有闭合路径使用 generateLoop() 生成多边形+中间插值点
 * - 每条边插入 5 个中间点，确保拐点间距 >= MIN_INTERVAL(4)
 * - 边数 4-7，确保每个顶点处角度变化 > ANGLE_THRESHOLD(45°)
 * - extractNodes 能正确提取拐点，ConnectionDetector 首尾连边形成回路
 *
 * @exports PROLOGUE_SCRIPT
 * @dependencies 无
 * @status complete
 */

// ──────────────────────────────────────────
// 路径生成辅助函数
// ──────────────────────────────────────────

/**
 * 生成可靠的闭合回路点（多边形 + 每边插值）
 * 确保 extractNodes 能提取出足够的拐点，形成可检测的回路
 *
 * @param {number} cx - 圆心X
 * @param {number} cy - 圆心Y
 * @param {number} r - 外接圆半径
 * @param {number} sides - 边数（4-7，保证每个内角变化 > 45°）
 * @param {number} [ptsPerSide=5] - 每条边的中间插值点数（默认5，保证拐点间距 >= MIN_INTERVAL=4）
 * @param {number} [startAngle=-Math.PI/2] - 起始角度（默认从顶部开始）
 * @returns {Array<{x:number, y:number}>}
 */
function generateLoop(cx, cy, r, sides, ptsPerSide = 5, startAngle = -Math.PI / 2) {
  const pts = [];
  for (let s = 0; s < sides; s++) {
    const a1 = startAngle + (s / sides) * Math.PI * 2;
    const a2 = startAngle + ((s + 1) / sides) * Math.PI * 2;
    // 多边形顶点
    const vx1 = cx + Math.cos(a1) * r;
    const vy1 = cy + Math.sin(a1) * r;
    const vx2 = cx + Math.cos(a2) * r;
    const vy2 = cy + Math.sin(a2) * r;
    pts.push({ x: Math.round(vx1), y: Math.round(vy1) });
    // 每条边上的插值点（直线段，不改变角度）
    for (let p = 1; p <= ptsPerSide; p++) {
      const t = p / (ptsPerSide + 1);
      pts.push({
        x: Math.round(vx1 + (vx2 - vx1) * t),
        y: Math.round(vy1 + (vy2 - vy1) * t),
      });
    }
  }
  // 闭合：回到起点
  pts.push({ x: pts[0].x, y: pts[0].y });
  return pts;
}

/**
 * 生成椭圆形闭合回路（用多边形近似，长短轴不同）
 *
 * @param {number} cx - 圆心X
 * @param {number} cy - 圆心Y
 * @param {number} rx - X方向半径
 * @param {number} ry - Y方向半径
 * @param {number} sides - 边数
 * @param {number} [ptsPerSide=5] - 每条边的中间插值点数
 * @param {number} [startAngle=-Math.PI/2] - 起始角度
 * @returns {Array<{x:number, y:number}>}
 */
function generateEllipseLoop(cx, cy, rx, ry, sides, ptsPerSide = 5, startAngle = -Math.PI / 2) {
  const pts = [];
  for (let s = 0; s < sides; s++) {
    const a1 = startAngle + (s / sides) * Math.PI * 2;
    const a2 = startAngle + ((s + 1) / sides) * Math.PI * 2;
    const vx1 = cx + Math.cos(a1) * rx;
    const vy1 = cy + Math.sin(a1) * ry;
    const vx2 = cx + Math.cos(a2) * rx;
    const vy2 = cy + Math.sin(a2) * ry;
    pts.push({ x: Math.round(vx1), y: Math.round(vy1) });
    for (let p = 1; p <= ptsPerSide; p++) {
      const t = p / (ptsPerSide + 1);
      pts.push({
        x: Math.round(vx1 + (vx2 - vx1) * t),
        y: Math.round(vy1 + (vy2 - vy1) * t),
      });
    }
  }
  pts.push({ x: pts[0].x, y: pts[0].y });
  return pts;
}

// ──────────────────────────────────────────
// 序章脚本数据
// ──────────────────────────────────────────

export const PROLOGUE_SCRIPT = {
  /** 序章演示总时长（秒），约 120 秒 */
  totalDuration: 120,

  steps: [
    // ──────────────────────────────────────────
    // 第一章：起笔
    // ──────────────────────────────────────────
    {
      id: 'silence',
      delay: 1.0,
    },
    {
      id: 'first_stroke_intro',
      delay: 0.5,
      subtitle: { text: '有人于宣纸前落笔', inkType: 'xuan', hold: 3.5 },
    },
    {
      id: 'first_stroke',
      delay: 0.5,
      action: {
        type: 'stroke',
        // 五边形回路，50px半径 → 5个拐点 + 首尾连边 → 形成环 → 诞生墨蛛
        points: generateLoop(187, 300, 50, 5),
        inkType: 'xuan',
        drawDuration: 2.5,
      },
      subtitle: { text: '笔走龙蛇，首尾相连', inkType: 'xuan', hold: 3.0 },
    },
    {
      id: 'first_spirit_pause',
      delay: 1.0,
      subtitle: { text: '经脉方成', inkType: 'xuan', hold: 2.5 },
    },
    {
      id: 'first_loop_pause',
      delay: 2.0,
      subtitle: { text: '经脉交汇之处，灵体自生', inkType: 'xuan', hold: 3.0 },
    },

    // ──────────────────────────────────────────
    // 第二章：回路
    // ──────────────────────────────────────────
    {
      id: 'second_stroke_intro',
      delay: 1.5,
      subtitle: { text: '一脉既成，再起一脉', inkType: 'xuan', hold: 2.5 },
    },
    {
      id: 'second_stroke',
      delay: 0.5,
      action: {
        type: 'stroke',
        // 椭圆六边形回路 → 诞生墨蛇
        points: generateEllipseLoop(187, 400, 30, 80, 6),
        inkType: 'xuan',
        drawDuration: 3.0,
      },
      subtitle: { text: '灵气交融，万物渐显', inkType: 'xuan', hold: 3.0 },
    },
    {
      id: 'third_stroke_intro',
      delay: 1.0,
      subtitle: { text: '三脉汇聚', inkType: 'xuan', hold: 2.0 },
    },
    {
      id: 'third_stroke',
      delay: 0.3,
      action: {
        type: 'stroke',
        // 三角形回路 + 每边5个插值点 → 3个拐点 → 诞生墨蝶
        points: [
          { x: 120, y: 480 },
          { x: 145, y: 480 },
          { x: 170, y: 480 },
          { x: 195, y: 480 },
          { x: 220, y: 480 },
          { x: 245, y: 480 },
          { x: 254, y: 480 },
          { x: 249, y: 462 },
          { x: 243, y: 445 },
          { x: 237, y: 427 },
          { x: 231, y: 410 },
          { x: 225, y: 392 },
          { x: 220, y: 375 },
          { x: 187, y: 410 },
          { x: 175, y: 425 },
          { x: 162, y: 440 },
          { x: 150, y: 455 },
          { x: 137, y: 470 },
          { x: 125, y: 485 },
          { x: 120, y: 480 },
        ],
        inkType: 'xuan',
        drawDuration: 2.0,
      },
    },
    {
      id: 'third_spirit_born',
      delay: 2.0,
      subtitle: { text: '三灵齐聚，墨脉已初具气象', inkType: 'xuan', hold: 3.0 },
    },

    // ──────────────────────────────────────────
    // 第三章：墨色觉醒
    // ──────────────────────────────────────────
    {
      id: 'zhe_unlock_intro',
      delay: 1.5,
      subtitle: { text: '墨色渐丰', inkType: 'xuan', hold: 2.0 },
    },
    {
      id: 'zhe_stroke',
      delay: 0.5,
      action: {
        type: 'stroke',
        // 赭墨：四边形回路 → 诞生墨雀
        points: generateLoop(280, 320, 35, 4),
        inkType: 'zhe',
        drawDuration: 2.0,
      },
      subtitle: { text: '大地之色，赭墨初成', inkType: 'zhe', hold: 3.0 },
    },
    {
      id: 'zhu_stroke',
      delay: 1.0,
      action: {
        type: 'stroke',
        // 朱砂：五边形回路 → 诞生墨蛛
        points: generateLoop(100, 350, 40, 5),
        inkType: 'zhu',
        drawDuration: 2.0,
      },
      subtitle: { text: '朱砂入墨，灵性觉醒', inkType: 'zhu', hold: 3.0 },
    },
    {
      id: 'spirits_gathering',
      delay: 2.0,
      subtitle: { text: '墨灵成群，它们开始互相靠近', inkType: 'zhu', hold: 3.5 },
    },

    // ──────────────────────────────────────────
    // 第四章：融合
    // ──────────────────────────────────────────
    {
      id: 'fusion_intro',
      delay: 1.0,
      subtitle: { text: '异灵相逢', inkType: 'xuan', hold: 2.0 },
    },
    {
      id: 'first_fusion',
      delay: 1.5,
      action: {
        type: 'fusion',
        spiritIndexA: 0,
        spiritIndexB: 1,
      },
      subtitle: { text: '化而为一', inkType: 'xuan', hold: 3.0 },
    },
    {
      id: 'fusion_result',
      delay: 2.0,
      subtitle: { text: '两灵相融，新灵诞生', inkType: 'xuan', hold: 3.0 },
    },

    // ──────────────────────────────────────────
    // 第五章：万象
    // ──────────────────────────────────────────
    {
      id: 'many_spirits_intro',
      delay: 1.0,
      subtitle: { text: '碧色如翠，墨灵更灵动', inkType: 'bi', hold: 2.5 },
    },
    {
      id: 'bi_strokes',
      delay: 0.3,
      action: {
        type: 'burst',
        strokes: [
          { points: generateLoop(60, 250, 30, 5), inkType: 'bi' },
          { points: generateLoop(315, 450, 25, 4), inkType: 'bi' },
          { points: generateEllipseLoop(187, 550, 60, 25, 6), inkType: 'bi' },
        ],
        interval: 0.8,
        drawDuration: 1.2,
      },
    },
    {
      id: 'qing_unlock',
      delay: 1.5,
      subtitle: { text: '青出于蓝，沉静致远', inkType: 'qing', hold: 2.5 },
    },
    {
      id: 'qing_stroke',
      delay: 0.3,
      action: {
        type: 'stroke',
        // 青墨：六边形大回路 → 诞生墨凤
        points: generateLoop(187, 380, 55, 6),
        inkType: 'qing',
        drawDuration: 2.0,
      },
    },

    // ──────────────────────────────────────────
    // 第六章：紫气东来
    // ──────────────────────────────────────────
    {
      id: 'zi_intro',
      delay: 2.0,
      subtitle: { text: '紫气东来', inkType: 'zi', hold: 2.5 },
    },
    {
      id: 'zi_stroke',
      delay: 0.3,
      action: {
        type: 'stroke',
        // 紫墨：五边形回路 → 诞生墨鬼
        points: generateLoop(187, 500, 40, 5),
        inkType: 'zi',
        drawDuration: 2.5,
      },
      subtitle: { text: '万灵可融', inkType: 'zi', hold: 2.5 },
    },
    {
      id: 'zi_fusion',
      delay: 1.0,
      action: {
        type: 'fusion',
        spiritIndexA: 0,
        spiritIndexB: 1,
      },
      subtitle: { text: '跨色融合，前所未见', inkType: 'zi', hold: 3.0 },
    },

    // ──────────────────────────────────────────
    // 第七章：金墨降世
    // ──────────────────────────────────────────
    {
      id: 'jin_intro',
      delay: 2.0,
      subtitle: { text: '金墨觉醒', inkType: 'jin', hold: 2.5 },
    },
    {
      id: 'jin_stroke',
      delay: 0.5,
      action: {
        type: 'stroke',
        // 金墨大回路：七边形 → 诞生墨龙
        points: generateLoop(187, 350, 80, 7),
        inkType: 'jin',
        drawDuration: 3.0,
      },
      subtitle: { text: '传说中的墨灵，将应声而现', inkType: 'jin', hold: 3.0 },
    },
    {
      id: 'jin_nested_intro',
      delay: 2.0,
      subtitle: { text: '回路之内，再画回路', inkType: 'jin', hold: 2.5 },
    },
    {
      id: 'jin_nested_stroke',
      delay: 0.5,
      action: {
        type: 'stroke',
        // 金墨内层小回路：五边形
        points: generateLoop(187, 350, 35, 5),
        inkType: 'jin',
        drawDuration: 2.0,
      },
    },
    {
      id: 'molong_born',
      delay: 3.0,
      subtitle: { text: '墨龙', inkType: 'jin', hold: 5.0 },
    },

    // ──────────────────────────────────────────
    // 第八章：众生
    // ──────────────────────────────────────────
    {
      id: 'world_intro',
      delay: 2.0,
      subtitle: { text: '从一人执笔，到万灵汇聚', inkType: 'xuan', hold: 4.0 },
    },
    {
      id: 'world_burst',
      delay: 1.0,
      action: {
        type: 'burst',
        strokes: [
          { points: generateLoop(80, 280, 25, 4), inkType: 'xuan' },
          { points: generateLoop(295, 280, 25, 5), inkType: 'zhe' },
          { points: generateLoop(187, 200, 30, 5), inkType: 'zhu' },
          { points: generateLoop(60, 420, 20, 4), inkType: 'bi' },
          { points: generateLoop(315, 420, 20, 4), inkType: 'qing' },
          { points: generateLoop(140, 520, 25, 5), inkType: 'zi' },
          { points: generateLoop(240, 520, 30, 5), inkType: 'jin' },
        ],
        interval: 0.5,
        drawDuration: 0.8,
      },
      subtitle: { text: '这便是墨脉', inkType: 'xuan', hold: 4.0 },
    },
    {
      id: 'philosophy_1',
      delay: 2.0,
      subtitle: { text: '一笔画去，是一人的修行', inkType: 'xuan', hold: 3.5 },
    },
    {
      id: 'philosophy_2',
      delay: 1.0,
      subtitle: { text: '回路交汇，是众生的相遇', inkType: 'zhu', hold: 3.5 },
    },
    {
      id: 'philosophy_3',
      delay: 1.0,
      subtitle: { text: '墨灵诞生，是因缘的化现', inkType: 'zi', hold: 3.5 },
    },
    {
      id: 'philosophy_4',
      delay: 1.0,
      subtitle: { text: '三千张宣纸，三千条墨脉', inkType: 'jin', hold: 3.5 },
    },

    // ──────────────────────────────────────────
    // 过渡：轮到你了
    // ──────────────────────────────────────────
    {
      id: 'transition',
      delay: 2.0,
      subtitle: { text: '现在，轮到你了', inkType: 'xuan', hold: 5.0 },
    },
    {
      id: 'hint',
      delay: 2.0,
      subtitle: { text: '画一个圈，首尾相连', inkType: 'xuan', hold: 6.0 },
    },
  ],
};
