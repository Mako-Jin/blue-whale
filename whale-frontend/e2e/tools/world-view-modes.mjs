/**
 * 视角模式验收（第一人称 / 第三人称）。
 *
 * <p>改造前只有第三人称，而且"只能绕着角色往下看"：俯仰下限 0.05、最近机距 8 米，
 * 玩家永远看不到主角眼前那条水平线；拖拽只认左键，习惯右键拖的人会以为镜头卡死。</p>
 *
 * <p>这里量的是"能不能"而不是"好不好看"（外观仍需人眼）：</p>
 * <ol>
 *   <li>默认第三人称、角色可见；</li>
 *   <li>左键与右键拖拽都能改 yaw（右键"没拖动"仍是点地寻路，拖起来才是转视角）；</li>
 *   <li>连续拖拽可以转满接近一圈，`__bwwView().yaw` 始终夹在 ±π；</li>
 *   <li>第三人称俯仰有上下限（不会钻地、也不会变成纯俯视图）；</li>
 *   <li>X 键切第一人称：机位贴眼高（y ≈ 脚下 + 1.62）、角色隐藏；</li>
 *   <li>第一人称能抬头（负俯仰）——这是"看到主角眼前"的关键；</li>
 *   <li>第一人称滚轮外滚退回第三人称；</li>
 *   <li>第三人称能滚到近肩机距（≤ 3.5 米）；</li>
 *   <li>殿内第一人称同样贴眼高（厅在 y=400，不能套城外口径）；</li>
 *   <li>切回第三人称角色恢复可见。</li>
 * </ol>
 *
 * <p>用法：起 dev 服后 {@code BASE=... node e2e/tools/world-view-modes.mjs}。
 * 后端没起时用 `&guest=1` 进场景。退出码 0 = 通过，1 = 有断言失败。</p>
 */
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const BASE = process.env.BASE ?? 'http://127.0.0.1:8124/world/';
/** BASE 允许自带查询串（本机要 `?guest=1` 才是游客态）；已带 ? 时用 & 续接，
    否则会拼出 world/?guest=1?debug=1，把 debug 吞进 guest 的值里、探针全不存在。 */
const SEP = BASE.includes('?') ? '&' : '?';
const OUT = process.env.OUT ?? 'tmp/view-modes';
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({
  channel: 'msedge',
  args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({
  viewport: { width: 1280, height: 760 },
  deviceScaleFactor: 1,
});

/* 页面异常从进场景就收：中途抛错往往只表现为"某个功能没反应"，
   等到最后再挂监听就什么都收不到了。 */
const pageErrors = [];
page.on('pageerror', (e) => pageErrors.push(String(e)));

const fails = [];
const check = (cond, label) => {
  console.log(`${cond ? 'PASS' : 'FAIL'} — ${label}`);
  if (!cond) fails.push(label);
};

await page.goto(`${BASE}${SEP}debug=1&guest=1&weather=clear`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => typeof window.__bwwView === 'function', { timeout: 30000 });
await page.waitForTimeout(2200);
/* 「录名入城」面板在首次进场景默认打开，且是全屏 pointer-events:auto：
   不关掉它，下面所有拖拽都会被它吃掉（相机看起来"不能调整"其实就是这个）。 */
await page.evaluate(() => document.querySelector('.bww-char-panel')?.classList.remove('bww-open'));
await page.waitForTimeout(400);

const view = () => page.evaluate(() => window.__bwwView());
const camPos = () => page.evaluate(() => window.__bwwCamera());
const drag = async (button, dx, dy) => {
  await page.mouse.move(640, 380);
  await page.mouse.down({ button });
  for (let i = 1; i <= 12; i++) await page.mouse.move(640 + (dx * i) / 12, 380 + (dy * i) / 12);
  await page.mouse.up({ button });
  await page.waitForTimeout(450);
};

// 1) 默认第三人称、角色可见
let v = await view();
check(v.mode === 'third' && v.avatarVisible === true, `默认第三人称且角色可见（${v.mode}）`);

// 2) 左键拖拽转视角
const y0 = v.yaw;
await drag('left', 300, 0);
v = await view();
check(Math.abs(v.yaw - y0) > 1.2, `左键拖拽转视角（${y0} → ${v.yaw}）`);

// 3) 右键拖拽同样能转，且不会顺手派发寻路
const y1 = v.yaw;
const markerBefore = await page.evaluate(() => window.__bwwMarker().visible);
await drag('right', -320, 0);
v = await view();
const markerAfter = await page.evaluate(() => window.__bwwMarker().visible);
check(Math.abs(v.yaw - y1) > 1.2, `右键拖拽转视角（${y1} → ${v.yaw}）`);
check(!markerAfter || markerAfter === markerBefore, '右键拖拽不顺手设目的地');

// 4) 360° 环视：连续拖拽累计近一圈，yaw 始终在 ±π
let spun = 0;
let prev = v.yaw;
for (let i = 0; i < 4; i++) {
  await drag('left', 300, 0);
  const now = (await view()).yaw;
  let d = now - prev;
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  spun += d;
  prev = now;
  check(Math.abs(now) <= Math.PI + 1e-6, `第 ${i + 1} 次拖拽后 yaw 仍在 ±π（${now}）`);
}
check(Math.abs(spun) >= Math.PI * 1.8, `累计转过接近一整圈（${spun.toFixed(2)} rad）`);

// 5) 第三人称俯仰上下限
await drag('left', 0, -400);
check((await view()).pitch >= 0.049, `第三人称下拉到下限 ${(await view()).pitch}`);
await drag('left', 0, 700);
check((await view()).pitch <= 1.351, `第三人称上拉到上限 ${(await view()).pitch}`);

// 6) X 键切第一人称：贴眼高、角色隐藏
await page.keyboard.press('KeyX');
await page.waitForTimeout(500);
v = await view();
const c = await camPos();
const dbg = await page.evaluate(() => window.__bwwDebug());
check(v.mode === 'first' && v.avatarVisible === false, `X 切第一人称且隐藏角色（${v.mode}）`);
check(Math.abs(c.y - 1.62) < 0.12, `第一人称机位在眼高（camY=${c.y}）`);
check(
  Math.hypot(c.x - dbg.x, c.z - dbg.z) < 0.15,
  `机位就在角色头顶（Δ=${Math.hypot(c.x - dbg.x, c.z - dbg.z).toFixed(3)}）`,
);

// 7) 第一人称抬头
await drag('left', 0, -400);
check((await view()).pitch < -0.9, `第一人称能抬头（pitch=${(await view()).pitch}）`);
await page.screenshot({ path: `${OUT}/first-up.png` });

// 8) 滚轮外滚退回第三人称
await page.mouse.move(640, 380);
await page.mouse.wheel(0, 300);
await page.waitForTimeout(600);
v = await view();
check(v.mode === 'third' && v.avatarVisible === true, `滚轮外滚退回第三人称（${v.mode}）`);

// 9) 近肩机距
await page.mouse.wheel(0, -3000);
await page.waitForTimeout(600);
check((await view()).dist <= 3.5, `滚轮可拉到近肩机距（${(await view()).dist} 米）`);

// 10) 右键"点了不动"仍然是设目的地
await page.evaluate(() => window.__bwwMarkerRelease?.());
await page.mouse.click(640, 470, { button: 'right' });
await page.waitForTimeout(500);
check((await page.evaluate(() => window.__bwwMarker())).visible === true, '右键点地仍能设目的地');

// 11) 殿内第一人称同样贴眼高
await page.evaluate(() => window.__bwwMarkerRelease?.());
await page.evaluate(() => window.__bwwEnterHall('shushu-hall'));
await page.waitForTimeout(1800);
await page.keyboard.press('KeyX');
await page.waitForTimeout(500);
v = await view();
const c2 = await camPos();
check(v.mode === 'first' && Math.abs(c2.y - 401.62) < 0.15, `殿内第一人称贴眼高（camY=${c2.y}）`);
await drag('left', 0, -180);
await page.screenshot({ path: `${OUT}/first-indoor.png` });

// 12) 切回第三人称角色恢复可见
await page.keyboard.press('KeyX');
await page.waitForTimeout(600);
v = await view();
check(v.mode === 'third' && v.avatarVisible === true, '切回第三人称角色恢复可见');

await page.waitForTimeout(300);
check(pageErrors.length === 0, `全程无页面错误（${pageErrors.join(' / ') || 'none'}）`);

console.log(fails.length === 0 ? 'ALL PASS' : `FAILED ${fails.length}: ${fails.join(' | ')}`);
await browser.close();
process.exit(fails.length === 0 ? 0 : 1);
