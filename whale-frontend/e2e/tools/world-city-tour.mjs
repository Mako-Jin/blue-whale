/**
 * 城池走查：绕城一圈多机位实拍，用于人工看「像不像一座城」。
 *
 * 与 world-palace-shot 的区别：那个只拍主殿四个角度；这个按玩家动线走
 * 南门 → 外城墙角 → 内城环路 → 皇城 → 偏殿，每站一张，并记录当站 fps。
 */
import { chromium } from '@playwright/test';

const BASE = (process.env.BASE || 'http://127.0.0.1:8124/world/') + '?debug=1';
const OUT = process.env.OUT || 'F:/blue-whale/tmp/tour';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
await page.addInitScript(() => {
  localStorage.setItem(
    'bww.avatar.v1',
    JSON.stringify({ name: '巡城', robe: '#3f8fce', beard: false }),
  );
});

await page.goto(BASE, { waitUntil: 'load' });
await page.waitForFunction(() => Boolean(window.__bwwWarp), null, { timeout: 90000 });
await sleep(6000);

const shots = [
  // [文件名, warp[x,z] | null, lookAt[yaw,pitch,dist,rise] | null, 说明]
  ['01-spawn', null, null, '出生点默认机位'],
  ['02-gate', [0, 92], [Math.PI, 0.02, 9, 0], '南薰門城楼（从城内看）'],
  ['03-wallcorner', [72, 72], [Math.PI * 1.25, 0.10, 14, 0], '外城墙东南角'],
  ['04-street', [0, 84], [Math.PI * 0.5, 0.12, 10, 0], '内城环路东望坊殿'],
  ['05-hall-front', [0, 20], [0, -0.28, 12, 5], '数枢殿正面'],
  ['06-hall-corner', [0, 20], [0.72, -0.26, 13, 5], '数枢殿斜角'],
  ['07-roof', [0, 20], [0, -0.62, 16, 2], '数枢殿俯视屋面'],
  ['08-royal-gate', [0, 40], [0, 0.02, 8, 0], '皇城南门'],
  ['09-pavilion', [-20.5, 16], [0, -0.14, 8, 0], '藏书殿'],
  ['10-panorama', [0, 46], [0, 0.42, 34, 16], '全城鸟瞰'],
];

const rows = [];
for (const [name, warp, look, desc] of shots) {
  if (warp) {
    await page.evaluate(([x, z]) => window.__bwwWarp(x, z), warp);
  }
  if (look) {
    await page.evaluate(
      ([yaw, pitch, dist, rise]) => window.__bwwLookAt(yaw, pitch, dist, rise),
      look,
    );
  }
  await sleep(2600);
  const perf = await page.evaluate(() => window.__bwwPerf?.() ?? null);
  await page.screenshot({ path: `${OUT}-${name}.png` });
  rows.push({ name, desc, fps: perf?.fps, tri: perf?.triangles, dc: perf?.calls });
}

for (const r of rows) {
  console.log(
    `${r.name.padEnd(16)} fps=${String(r.fps ?? '-').padStart(5)} tri=${String(r.tri ?? '-').padStart(7)} dc=${String(r.dc ?? '-').padStart(4)}  ${r.desc}`,
  );
}
console.log('pageerrors:', errs.length, errs.slice(0, 3));
await browser.close();
