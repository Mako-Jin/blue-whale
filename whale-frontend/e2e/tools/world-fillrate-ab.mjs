/**
 * 填充率瓶颈判定（S8）：不动代码，只改 viewport 看 fps 是否随像素数反比变化。
 *   node tools/world-fillrate-ab.mjs
 * 前置：preview 8125 已起。
 */
import { chromium } from '@playwright/test';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => {
  localStorage.setItem('bww.avatar.v1', JSON.stringify({ name: 'AB', robe: '#3f8fce', beard: false }));
});
await page.goto('http://127.0.0.1:8125/world/?debug=1', { waitUntil: 'load' });
await page.waitForTimeout(3500);
await page.evaluate(() => window.__bwwSetQuality('low'));

for (const [w, h] of [[1440, 900], [1024, 640], [800, 500], [640, 400]]) {
  await page.setViewportSize({ width: w, height: h });
  await sleep(4500); // EWMA 0.05 收敛
  const rounds = [];
  for (let i = 0; i < 4; i++) {
    rounds.push(await page.evaluate(() => window.__bwwPerf()));
    await sleep(400);
  }
  const out = {
    viewport: `${w}x${h}`,
    px: w * h,
    fps: median(rounds.map((r) => r.fps)),
    dc: median(rounds.map((r) => r.drawCalls)),
    tri: median(rounds.map((r) => r.triangles)),
  };
  console.log(JSON.stringify(out));
}
await browser.close();
