/**
 * 右键落点水波纹的「到底画出来了没有」验收。
 *
 * <p>为什么需要这条：`__bwwMarker()` 只回答状态机（visible / fade），水膜埋在路面
 * 下面时状态一样是 `visible:true, fade:0.9`——2026-12-06 那次就是这样漏的：水膜抬
 * 6cm，而环路在 0.06、横御道 0.065、中轴御道 0.07，整片水被路面盖住，右键"点了
 * 没反应"。状态断言全绿，人眼一看什么都没有。</p>
 *
 * <p>所以这里量像素：把水波纹钉在玩家附近的空路面正中，取屏幕上一块 220×160 的
 * 裁剪区，数「青绿色像素」（g 明显高于 r/b 且不太暗）。同一块区域在波纹淡出后
 * 必须回落到接近 0——场景里的红灯笼、红旗、NPC 都不满足这个色判据，鲸鱼水池在
 * 另一侧不在裁剪区里。</p>
 *
 * <p>用法：`BASE=http://127.0.0.1:8124/world/ node e2e/tools/world-marker-ripple.mjs`
 * （后端没起时基址带 `&guest=1`）。退出码 0 = 通过。</p>
 */
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const BASE = process.env.BASE ?? 'http://127.0.0.1:8124/world/';
/** BASE 允许自带查询串（本机要 `?guest=1` 才是游客态）；已带 ? 时用 & 续接，
    否则会拼出 world/?guest=1?debug=1，把 debug 吞进 guest 的值里、探针全不存在。 */
const SEP = BASE.includes('?') ? '&' : '?';
const OUT = process.env.OUT ?? 'tmp/marker-ripple';
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({
  channel: 'msedge',
  args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({
  viewport: { width: 1280, height: 760 },
  deviceScaleFactor: 1,
});

const fails = [];
const check = (cond, label) => {
  console.log(`${cond ? 'PASS' : 'FAIL'} — ${label}`);
  if (!cond) fails.push(label);
};
const pageErrors = [];
page.on('pageerror', (e) => pageErrors.push(String(e)));

await page.goto(`${BASE}${SEP}debug=1&guest=1&weather=clear`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => typeof window.__bwwMarker === 'function', { timeout: 40000 });
await page.waitForTimeout(2200);
/* 「录名入城」面板首次进场景全屏且 pointer-events:auto，不关掉后面点哪都不进渲染器 */
await page.evaluate(() => document.querySelector('.bww-char-panel')?.classList.remove('bww-open'));
await page.waitForTimeout(400);

check(
  await page.evaluate(() => typeof window.__bwwMarkerShow === 'function'),
  '水波纹探针齐备（__bwwMarker / __bwwMarkerShow / __bwwScreenOf）',
);

/* 挪到中轴御道上的一段空路：起点附近有坊台基与鲸鱼水池，水面是青色的，
   落在裁剪区里会让"有没有波纹"分不清。x=0,z=140 是御道直段，两侧只有灯柱。 */
await page.evaluate(() => window.__bwwWarp(0, 140));
/* 等位姿稳定再选点：软渲染只有 1~2fps，warp 之后角色还会被主循环按残留速度推几帧，
   这几帧足以让"最近画面中心的那块空地"换成另一个候选点，判据里的数字就跟着漂。 */
let lastPose = null;
for (let i = 0; i < 30; i += 1) {
  await page.waitForTimeout(200);
  const pose = await page.evaluate(() => {
    const d = window.__bwwDebug();
    return { x: d.x, z: d.z, yaw: d.yaw };
  });
  if (lastPose && Math.abs(pose.x - lastPose.x) < 0.05 && Math.abs(pose.z - lastPose.z) < 0.05) {
    break;
  }
  lastPose = pose;
}
/* 切第一人称：第三人称时机位在角色后上方，角色本体正好盖住脚下那块地，
   裁剪区会全被脑袋占满（这条门禁第一版就是这么假红的）。第一人称没有角色遮挡。 */
await page.keyboard.press('KeyX');
await page.waitForTimeout(800);

const dbg = await page.evaluate(() => window.__bwwDebug());
/* 找一块"镜头正对、且落在画面里"的空地：四个方位各试一次，取离画面中心最近的那个。
   不猜 yaw 的正负号——forward 的符号口径改过一次，靠投影自校准更稳。 */
const candidates = [];
for (const m of [6, 10]) {
  candidates.push([dbg.x, dbg.z - m], [dbg.x, dbg.z + m], [dbg.x - m, dbg.z], [dbg.x + m, dbg.z]);
}
let spot = null;
let best = Infinity;
for (const [x, z] of candidates) {
  const s = await page.evaluate(([x, z]) => window.__bwwScreenOf(x, z), [x, z]);
  if (!s.front || s.x < 200 || s.x > 1080 || s.y < 200 || s.y > 640) continue;
  const d = Math.hypot(s.x - 640, s.y - 420);
  if (d < best) {
    best = d;
    spot = { x, z, sx: s.x, sy: s.y };
  }
}
check(
  !!spot,
  `落点投影在画面内（${spot ? `${spot.sx.toFixed(0)},${spot.sy.toFixed(0)}` : '四个方位都不可见'}）`,
);
if (!spot) {
  await browser.close();
  process.exit(1);
}

/** 在浏览器里数裁剪区的青绿像素：不引 third-party 图像库，PNG 交给 canvas 解 */
const countCyan = async (clip) => {
  const buf = await page.screenshot({ clip });
  const b64 = buf.toString('base64');
  return page.evaluate(async (b64) => {
    const img = new Image();
    img.src = 'data:image/png;base64,' + b64;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    const g2 = c.getContext('2d');
    g2.drawImage(img, 0, 0);
    const d = g2.getImageData(0, 0, c.width, c.height).data;
    let hit = 0;
    /* 除了"像青绿"的像素数，再算一个与底色无关的量：全区域平均 (b - r)。
       水膜是加法叠加，压上去之后蓝通道相对红通道整体抬升——这条对
       "落在亮御道上被叠成近白色"和"落在暗土上明显发青"都成立。 */
    let bias = 0;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i];
      const g = d[i + 1];
      const b = d[i + 2];
      if (g > 90 && g > r + 25 && b > r + 15) hit++;
      bias += b - r;
      n += 1;
    }
    return { hit, bias: bias / n };
  }, b64);
};

const clip = {
  x: Math.round(Math.max(0, spot.sx - 110)),
  y: Math.round(Math.max(0, spot.sy - 80)),
  width: 220,
  height: 160,
};

// 1) 钉住水波纹。先在同一裁剪区量一次"没有水膜"的基线：
//    水膜是加法叠加，落在亮御道上会被叠成近白色（青绿像素反而很少），
//    所以判据用**相对基线的增量**，而不是一个写死的绝对像素数。
const base = await countCyan(clip);
await page.evaluate(([x, z]) => window.__bwwMarkerShow(x, z), [spot.x, spot.z]);
await page.waitForTimeout(800);
let st = await page.evaluate(() => window.__bwwMarker());
check(st.visible === true && st.opacity >= 0.9, `水波纹已出示（opacity=${st.opacity}）`);
const on = await countCyan(clip);
await page.screenshot({ path: `${OUT}/on.png` });
check(
  on.hit - base.hit >= 60 && on.bias - base.bias >= 2,
  `落点处确实画出了水膜（青绿 ${base.hit}→${on.hit}，蓝红偏移 ${base.bias.toFixed(
    1,
  )}→${on.bias.toFixed(1)}）`,
);

// 2) 淡出后同一区域回落（回到基线）
await page.evaluate(() => window.__bwwMarkerRelease());
await page.waitForTimeout(1600);
st = await page.evaluate(() => window.__bwwMarker());
const off = await countCyan(clip);
await page.screenshot({ path: `${OUT}/off.png` });
check(
  Math.abs(off.bias - base.bias) <= Math.abs(on.bias - base.bias) / 2,
  `淡出后同一区域回到底色（蓝红偏移 ${off.bias.toFixed(1)} vs 基线 ${base.bias.toFixed(1)}）`,
);
check(on.hit - off.hit >= 60, `青色来自水波纹本身而不是场景（${on.hit} vs ${off.hit}）`);

// 3) 真正的右键路径：点画面中下方空地，必须出示水波纹且那块地真的被染青
await page.mouse.click(640, 480, { button: 'right' });
/* 只等 300ms：玩家以 7.5 m/s 往那儿走，停久了落点会跑到屏幕下方之外，
   裁剪区就只能贴着底边，计数变成"看得见多少"而不是"画没画出来"。 */
await page.waitForTimeout(300);
st = await page.evaluate(() => window.__bwwMarker());
const toast = await page.evaluate(
  () => document.querySelector('#bww-toast')?.textContent?.trim() ?? '',
);
check(st.visible === true, `右键点地出示水波纹（${toast || '无提示'}）`);
/* 落点可能被门洞/灯柱挡住，也可能落在画面外——所以投影之后再决定裁剪区，
   投影不可见就单独报一条，不要把它错记成"水膜没画" */
const at = await page.evaluate(([x, z]) => window.__bwwScreenOf(x, z), [st.x, st.z]);
const onScreen = at.front && at.x > 110 && at.x < 1170 && at.y > 80 && at.y < 680;
check(onScreen, `右键落点投影在画面内（${at.x.toFixed(0)},${at.y.toFixed(0)}）`);
const clickClip = onScreen
  ? { x: Math.round(at.x - 110), y: Math.round(at.y - 80), width: 220, height: 160 }
  : { x: 530, y: 240, width: 220, height: 160 };
const clicked = await countCyan(clickClip);
await page.screenshot({ path: `${OUT}/clicked.png` });
check(
  clicked.hit >= 120 || clicked.bias - base.bias >= 3,
  `右键落点处确实染成了水面（青绿 ${clicked.hit}，蓝红偏移 ${clicked.bias.toFixed(1)}）`,
);

check(pageErrors.length === 0, `全程无页面错误（${pageErrors.join(' / ') || 'none'}）`);

console.log(fails.length === 0 ? 'ALL PASS' : `FAILED ${fails.length}: ${fails.join(' | ')}`);
await browser.close();
process.exit(fails.length === 0 ? 0 : 1);
