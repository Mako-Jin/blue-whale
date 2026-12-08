/**
 * 殿门外庭院背景：一张 Canvas 画的「门外世界」。
 *
 * <p>厅堂悬在城池上空，门洞若敞着会直接看到天空盒与脚下的城。改造前门外是
 * 一张固定的深蓝夜景幕，30 座殿共用，进门后无法判断自己在皇城、坊里还是外城。
 * 这里按 {@link InteriorBackdrop} 画对应的庭院：皇城是红墙金瓦与汉白玉栏杆，
 * 内城是灰瓦院墙与巷口灯笼，外城是店招与戏台。图案不追求写实，只求「一眼
 * 能说出这是哪一区」，且零 GLB 体积、零 draw call 增量（仍是同一块面）。</p>
 */

import type { InteriorBackdrop } from './interior-themes';

/**
 * 绘制坐标系（设计尺寸）：下面所有 `draw*()` 里的坐标、线宽、字号都是这套单位下的数。
 *
 * <p>与 {@link BACKDROP_SIZE} 分开，是因为这两个数**不该绑在一起**：坐标是"画在哪里"，
 * 分辨率是"画多少像素"。以前它们是一个常量，于是"想省显存"就等于"要把几百处
 * 坐标全部按比例改一遍"——没人敢动，只能一直挂着 1024×512（2.67MB）。</p>
 */
export const BACKDROP_DESIGN = { w: 1024, h: 512 } as const;

/**
 * 实际画布像素（= 贴图尺寸）。
 *
 * <p>取值依据（P5.3 第三片）：玩家只能站在厅内，门外那面 40×20 米的幕挂在 25 米外，
 * 一屏高约 15.3 米、视口 900px → **59 px/m**；而 512px 宽铺 40 米等于 12.8 px/m，
 * 本来就是 4.6 倍放大。可见区域还是"天空渐变 + 被廊庑挡掉的墙脚"这种大色块，
 * 像素密度已经不是画质的瓶颈。降一半省 2MB（殿内 7.60 → 5.60MB 纹理）。</p>
 */
export const BACKDROP_SIZE = { w: 512, h: 256 } as const;

/** 设计坐标 → 实际像素的缩放：线宽、字号跟着一起缩，不会出现"分辨率变了线却不变" */
const SCALE = BACKDROP_SIZE.w / BACKDROP_DESIGN.w;

type Ctx = CanvasRenderingContext2D;

function sky(ctx: Ctx, top: string, horizon: string): void {
  const g = ctx.createLinearGradient(0, 0, 0, 360);
  g.addColorStop(0, top);
  g.addColorStop(1, horizon);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, BACKDROP_DESIGN.w, BACKDROP_DESIGN.h);
}

function paving(ctx: Ctx, base: string, line: string, y0 = 330): void {
  ctx.fillStyle = base;
  ctx.fillRect(0, y0, BACKDROP_DESIGN.w, BACKDROP_DESIGN.h - y0);
  ctx.strokeStyle = line;
  ctx.lineWidth = 2;
  for (let i = 0; i < 14; i += 1) {
    const y = y0 + 10 + i * 14;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(BACKDROP_DESIGN.w, y);
    ctx.stroke();
  }
  for (let i = 0; i <= 16; i += 1) {
    const x = (i / 16) * BACKDROP_DESIGN.w;
    ctx.beginPath();
    ctx.moveTo(x, y0);
    ctx.lineTo(BACKDROP_DESIGN.w / 2 + (x - BACKDROP_DESIGN.w / 2) * 1.7, BACKDROP_DESIGN.h);
    ctx.stroke();
  }
}

function lantern(ctx: Ctx, x: number, y: number, r: number, color = '#ff7a3c'): void {
  const glow = ctx.createRadialGradient(x, y, 2, x, y, r * 3.2);
  glow.addColorStop(0, 'rgba(255,170,90,0.55)');
  glow.addColorStop(1, 'rgba(255,170,90,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, r * 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 1.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f5c46a';
  ctx.fillRect(x - r * 0.12, y - r * 1.5, r * 0.24, r * 0.5);
  ctx.fillRect(x - r * 0.12, y + r * 1.1, r * 0.24, r * 0.5);
}

function tree(ctx: Ctx, x: number, y: number, s: number): void {
  ctx.fillStyle = '#3a2a1c';
  ctx.fillRect(x - s * 0.06, y - s * 0.6, s * 0.12, s * 0.7);
  ctx.fillStyle = '#2e4a2a';
  for (const [dx, dy, r] of [
    [-0.28, -0.85, 0.34],
    [0.1, -1.05, 0.4],
    [0.34, -0.78, 0.3],
  ] as Array<[number, number, number]>) {
    ctx.beginPath();
    ctx.arc(x + dx * s, y + dy * s, r * s, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** 红墙 + 黄琉璃瓦压顶；centralGate=true 时中央开一座门洞 */
function redWall(ctx: Ctx, top: number, bottom: number, centralGate: boolean): void {
  ctx.fillStyle = '#7c2b22';
  ctx.fillRect(0, top, BACKDROP_DESIGN.w, bottom - top);
  // 瓦顶：黄琉璃 + 檐口
  ctx.fillStyle = '#b98a2e';
  ctx.fillRect(0, top - 26, BACKDROP_DESIGN.w, 30);
  ctx.fillStyle = '#8d6520';
  for (let x = 0; x < BACKDROP_DESIGN.w; x += 26) {
    ctx.fillRect(x, top - 26, 12, 30);
  }
  ctx.fillStyle = '#4d1d17';
  ctx.fillRect(0, top + 4, BACKDROP_DESIGN.w, 8);
  if (centralGate) {
    const cx = BACKDROP_DESIGN.w / 2;
    ctx.fillStyle = '#160f0c';
    ctx.beginPath();
    ctx.moveTo(cx - 90, bottom);
    ctx.lineTo(cx - 90, top + 110);
    ctx.quadraticCurveTo(cx, top + 20, cx + 90, top + 110);
    ctx.lineTo(cx + 90, bottom);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#c9a24a';
    ctx.lineWidth = 6;
    ctx.stroke();
  }
}

function greyWall(ctx: Ctx, top: number, bottom: number): void {
  ctx.fillStyle = '#8f8a7e';
  ctx.fillRect(0, top, BACKDROP_DESIGN.w, bottom - top);
  ctx.fillStyle = '#33343a';
  ctx.fillRect(0, top - 22, BACKDROP_DESIGN.w, 26);
  for (let x = 0; x < BACKDROP_DESIGN.w; x += 30) {
    ctx.fillStyle = x % 60 === 0 ? '#3c3e45' : '#2b2c32';
    ctx.fillRect(x, top - 22, 14, 26);
  }
  // 墙裙
  ctx.fillStyle = '#6e6a60';
  ctx.fillRect(0, bottom - 24, BACKDROP_DESIGN.w, 24);
}

function drawRoyalCourt(ctx: Ctx): void {
  sky(ctx, '#232c3d', '#6a4a36');
  // 远处金色屋顶
  ctx.fillStyle = '#7a5a1e';
  for (const [x, w, h] of [
    [140, 190, 60],
    [694, 190, 60],
    [420, 160, 42],
  ] as Array<[number, number, number]>) {
    ctx.beginPath();
    ctx.moveTo(x, 300);
    ctx.lineTo(x + w / 2, 300 - h);
    ctx.lineTo(x + w, 300);
    ctx.closePath();
    ctx.fill();
  }
  redWall(ctx, 250, 400, true);
  // 汉白玉栏杆
  ctx.fillStyle = '#d8d2c2';
  ctx.fillRect(0, 396, BACKDROP_DESIGN.w, 16);
  for (let x = 20; x < BACKDROP_DESIGN.w; x += 80) {
    ctx.fillRect(x, 372, 12, 34);
  }
  ctx.fillRect(0, 364, BACKDROP_DESIGN.w, 8);
  paving(ctx, '#9a9384', 'rgba(70,64,54,0.35)', 420);
  lantern(ctx, 300, 300, 16);
  lantern(ctx, 724, 300, 16);
}

/**
 * S 级主殿门外：皇城中轴。
 *
 * <p>数枢殿是唯一一座站在殿内回头就能读出「自己在宫城哪里」的建筑：门洞正对
 * 广场，御道从脚下一直收到太和门，中间跨金水三桥，两侧是廊庑与华表。这张幕
 * 与 `royal-axis.ts` 的礼制序列同构，但只画在门内 3 米处，不增加任何 draw call。</p>
 */
function drawRoyalAxis(ctx: Ctx): void {
  const cx = BACKDROP_DESIGN.w / 2;
  sky(ctx, '#243349', '#7a5940');

  // 远处宫墙：留出中央门洞，墙顶压黄琉璃
  redWall(ctx, 236, 314, true);

  // 太和门：三开间门殿，重檐压在宫墙之上
  ctx.fillStyle = '#7c2b22';
  ctx.fillRect(cx - 132, 178, 264, 70);
  ctx.fillStyle = '#b98a2e';
  ctx.beginPath();
  ctx.moveTo(cx - 164, 184);
  ctx.lineTo(cx, 112);
  ctx.lineTo(cx + 164, 184);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8d6520';
  ctx.fillRect(cx - 26, 100, 52, 14);
  // 门殿三门洞
  ctx.fillStyle = '#160f0c';
  for (const dx of [-88, 0, 88]) {
    ctx.beginPath();
    ctx.moveTo(cx + dx - 30, 248);
    ctx.lineTo(cx + dx - 30, 214);
    ctx.quadraticCurveTo(cx + dx, 188, cx + dx + 30, 214);
    ctx.lineTo(cx + dx + 30, 248);
    ctx.closePath();
    ctx.fill();
  }

  // 两侧廊庑：靠院墙、向广场深处收
  for (const x of [0, BACKDROP_DESIGN.w - 276]) {
    ctx.fillStyle = '#6f261f';
    ctx.fillRect(x, 286, 276, 62);
    ctx.fillStyle = '#b98a2e';
    ctx.fillRect(x, 270, 276, 18);
    ctx.fillStyle = '#4d1d17';
    for (let i = 0; i < 5; i += 1) ctx.fillRect(x + 16 + i * 58, 286, 9, 62);
  }

  // 广场铺地
  paving(ctx, '#9a9384', 'rgba(70,64,54,0.30)', 312);

  // 御道：从殿门（画面底部）向太和门收束
  ctx.fillStyle = '#c6bda8';
  ctx.beginPath();
  ctx.moveTo(cx - 64, BACKDROP_DESIGN.h);
  ctx.lineTo(cx + 64, BACKDROP_DESIGN.h);
  ctx.lineTo(cx + 150, 322);
  ctx.lineTo(cx - 150, 322);
  ctx.closePath();
  ctx.fill();
  // 御道两侧牙石
  ctx.strokeStyle = '#8d8574';
  ctx.lineWidth = 6;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + s * 150, 322);
    ctx.lineTo(cx + s * 64, BACKDROP_DESIGN.h);
    ctx.stroke();
  }

  // 金水河 + 三桥（中桥宽、侧桥窄）
  ctx.fillStyle = '#2f4d58';
  ctx.fillRect(0, 386, BACKDROP_DESIGN.w, 20);
  for (const [dx, bw] of [
    [0, 178],
    [-196, 82],
    [196, 82],
  ] as Array<[number, number]>) {
    const bx = cx + dx;
    ctx.fillStyle = '#d8d2c2';
    ctx.fillRect(bx - bw / 2, 386, bw, 20);
    ctx.fillStyle = '#cfc7b4';
    ctx.fillRect(bx - bw / 2, 366, bw, 6);
    for (let x = bx - bw / 2; x <= bx + bw / 2; x += 24) {
      ctx.fillRect(x, 370, 7, 20);
    }
  }

  // 华表：一对，立在御道两侧
  for (const sx of [-1, 1]) {
    const hx = cx + sx * 292;
    ctx.fillStyle = '#d8d2c2';
    ctx.fillRect(hx - 7, 250, 14, 138);
    ctx.fillRect(hx - 26, 244, 52, 9);
    ctx.beginPath();
    ctx.arc(hx, 240, 12, 0, Math.PI * 2);
    ctx.fill();
  }

  // 御道灯柱与广场灯笼
  for (const sx of [-1, 1]) {
    for (const y of [352, 462]) {
      const x = cx + sx * (110 + (y - 352) * 0.28);
      ctx.fillStyle = '#3d2a1c';
      ctx.fillRect(x - 3, y - 58, 6, 58);
      lantern(ctx, x, y - 64, 9, '#ff8a4a');
    }
  }
}

function drawRoyalGarden(ctx: Ctx): void {
  sky(ctx, '#1f2a3c', '#5e4634');
  redWall(ctx, 270, 392, false);
  paving(ctx, '#8a8472', 'rgba(60,56,46,0.35)', 410);
  for (const [x, s] of [
    [120, 170],
    [250, 120],
    [780, 190],
    [900, 130],
  ] as Array<[number, number]>) {
    tree(ctx, x, 410, s);
  }
  // 月洞门
  const cx = BACKDROP_DESIGN.w / 2;
  ctx.fillStyle = '#cfc7b4';
  ctx.beginPath();
  ctx.arc(cx, 360, 112, Math.PI, 0);
  ctx.lineTo(cx + 112, 410);
  ctx.lineTo(cx - 112, 410);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#141a1d';
  ctx.beginPath();
  ctx.arc(cx, 360, 88, Math.PI, 0);
  ctx.lineTo(cx + 88, 410);
  ctx.lineTo(cx - 88, 410);
  ctx.closePath();
  ctx.fill();
  lantern(ctx, cx - 170, 330, 14);
  lantern(ctx, cx + 170, 330, 14);
}

function drawDistrictYard(ctx: Ctx): void {
  sky(ctx, '#243244', '#6d5842');
  greyWall(ctx, 258, 402);
  // 院门
  const cx = BACKDROP_DESIGN.w / 2;
  ctx.fillStyle = '#3a2418';
  ctx.fillRect(cx - 96, 300, 192, 112);
  ctx.fillStyle = '#241610';
  ctx.fillRect(cx - 78, 318, 156, 94);
  ctx.fillStyle = '#c9a24a';
  for (let i = 0; i < 4; i += 1) {
    ctx.fillRect(cx - 66 + i * 44, 330, 4, 70);
  }
  ctx.fillStyle = '#6b2a20';
  ctx.fillRect(cx - 108, 286, 216, 18);
  paving(ctx, '#8f887a', 'rgba(62,58,50,0.35)', 410);
  tree(ctx, 150, 412, 150);
  tree(ctx, 880, 412, 130);
  lantern(ctx, cx - 150, 320, 15);
  lantern(ctx, cx + 150, 320, 15);
}

function drawDistrictLane(ctx: Ctx): void {
  sky(ctx, '#202d3e', '#574534');
  greyWall(ctx, 250, 400);
  // 两侧铺面
  for (const side of [0, 1]) {
    const x = side === 0 ? 0 : BACKDROP_DESIGN.w - 220;
    ctx.fillStyle = '#4a3524';
    ctx.fillRect(x, 300, 220, 112);
    ctx.fillStyle = '#2f2117';
    ctx.fillRect(x + (side === 0 ? 190 : 4), 312, 26, 100);
    ctx.fillStyle = '#b98a2e';
    ctx.fillRect(x, 288, 220, 16);
  }
  // 幌子
  ctx.fillStyle = '#b8352a';
  ctx.fillRect(250, 300, 46, 82);
  ctx.fillStyle = '#e8c877';
  ctx.font = '600 30px "Songti SC", serif';
  ctx.fillText('市', 260, 352);
  paving(ctx, '#7f786a', 'rgba(54,50,42,0.4)', 404);
  lantern(ctx, 300, 292, 13, '#ff8a4a');
  lantern(ctx, 724, 292, 13, '#ff8a4a');
  tree(ctx, 560, 404, 100);
}

function drawOuterStreet(ctx: Ctx): void {
  sky(ctx, '#172235', '#3e3348');
  // 店铺剪影
  let x = 0;
  const widths = [150, 190, 120, 210, 160, 194];
  for (let i = 0; i < widths.length; i += 1) {
    const w = widths[i];
    const h = 180 + ((i * 37) % 90);
    ctx.fillStyle = i % 2 === 0 ? '#3d2c22' : '#2f2a33';
    ctx.fillRect(x, 400 - h, w, h);
    ctx.fillStyle = i % 2 === 0 ? '#8f6a2a' : '#4b5a66';
    ctx.fillRect(x, 400 - h - 14, w, 16);
    // 窗
    ctx.fillStyle = 'rgba(255,190,110,0.55)';
    for (let j = 0; j < 3; j += 1) {
      ctx.fillRect(x + 20 + j * 40, 400 - h + 50, 22, 28);
    }
    x += w;
  }
  paving(ctx, '#6f6a60', 'rgba(40,38,34,0.4)', 400);
  for (let i = 0; i < 6; i += 1) {
    lantern(ctx, 90 + i * 175, 220 + (i % 2) * 34, 12, i % 2 === 0 ? '#ff7a3c' : '#ffb05e');
  }
}

function drawOuterStage(ctx: Ctx): void {
  sky(ctx, '#161f31', '#3a2b34');
  // 戏台顶
  ctx.fillStyle = '#5a2a25';
  ctx.fillRect(120, 250, 784, 150);
  ctx.fillStyle = '#b98a2e';
  ctx.beginPath();
  ctx.moveTo(90, 254);
  ctx.lineTo(512, 174);
  ctx.lineTo(934, 254);
  ctx.closePath();
  ctx.fill();
  // 台口红柱与帷幕
  for (const px of [170, 854]) {
    ctx.fillStyle = '#8f2f24';
    ctx.fillRect(px - 14, 254, 28, 150);
  }
  ctx.fillStyle = '#7c2018';
  ctx.fillRect(200, 254, 120, 150);
  ctx.fillRect(704, 254, 120, 150);
  ctx.fillStyle = '#e8c877';
  ctx.font = '600 64px "Songti SC", serif';
  ctx.textAlign = 'center';
  ctx.fillText('乐', 512, 330);
  ctx.textAlign = 'left';
  paving(ctx, '#756e61', 'rgba(44,40,34,0.4)', 404);
  for (let i = 0; i < 4; i += 1) {
    lantern(ctx, 260 + i * 168, 232, 13);
  }
}

function drawOuterObservatory(ctx: Ctx): void {
  sky(ctx, '#0c1526', '#1d2b40');
  // 星
  for (let i = 0; i < 90; i += 1) {
    const x = (i * 97) % BACKDROP_DESIGN.w;
    const y = (i * 53) % 260;
    const a = 0.25 + ((i * 17) % 50) / 100;
    ctx.fillStyle = `rgba(220,235,255,${a})`;
    ctx.fillRect(x, y, 2, 2);
  }
  // 台上浑仪剪影
  ctx.fillStyle = '#2a3140';
  ctx.fillRect(260, 300, 504, 100);
  ctx.fillStyle = '#3c4658';
  ctx.fillRect(230, 388, 564, 20);
  ctx.strokeStyle = '#c9a24a';
  ctx.lineWidth = 6;
  for (const [r, ry] of [
    [110, 0.2],
    [86, 0.9],
    [62, 1.5],
  ] as Array<[number, number]>) {
    ctx.beginPath();
    ctx.ellipse(512, 286, r, r * 0.62, ry, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#8fb0c8';
  ctx.beginPath();
  ctx.arc(512, 286, 18, 0, Math.PI * 2);
  ctx.fill();
  paving(ctx, '#3a3f47', 'rgba(20,22,26,0.45)', 408);
}

/**
 * 按背景类型重画整张幕布。
 *
 * <p>**坐标单位是设计尺寸**（`BACKDROP_DESIGN`），实际落在 `BACKDROP_SIZE` 像素的画布上：
 * 进函数先按实际像素清干净，再切到设计坐标系，出口复位。这样线宽、字号、半径全都
 * 跟着 `SCALE` 一起缩——不会出现"分辨率砍半、线却没变细"的不一致。</p>
 */
export function paintInteriorBackdrop(ctx: Ctx, backdrop: InteriorBackdrop): void {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, BACKDROP_SIZE.w, BACKDROP_SIZE.h);
  ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
  switch (backdrop) {
    case 'royal-court':
      drawRoyalCourt(ctx);
      break;
    case 'royal-axis':
      drawRoyalAxis(ctx);
      break;
    case 'royal-garden':
      drawRoyalGarden(ctx);
      break;
    case 'district-yard':
      drawDistrictYard(ctx);
      break;
    case 'district-lane':
      drawDistrictLane(ctx);
      break;
    case 'outer-street':
      drawOuterStreet(ctx);
      break;
    case 'outer-stage':
      drawOuterStage(ctx);
      break;
    case 'outer-observatory':
      drawOuterObservatory(ctx);
      break;
  }
  /* 复位：调用方（以及测试里的替身 ctx）不该被我们的缩放污染 */
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}
