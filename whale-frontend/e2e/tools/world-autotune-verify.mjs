/**
 * 自适应降档链路验证（S8/B9）：传回重视野出生点（dc≈580, ~15fps<17 阈值），
 * 开 autoTune 后应看到 tuneLevel 逐窗上升、renderScale 缩小、fps 回升。
 *   node tools/world-autotune-verify.mjs
 */
import { chromium } from '@playwright/test';

const BASE = (process.env.BASE || 'http://127.0.0.1:8125/world/') + '?debug=1';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
await page.addInitScript(() => {
  localStorage.setItem('bww.avatar.v1', JSON.stringify({ name: '基线', robe: '#3f8fce', beard: false }));
});
await page.goto(BASE, { waitUntil: 'load' });
await page.waitForTimeout(3000);

await page.evaluate(() => window.__bwwWarp(0, 66));
await page.evaluate(() => window.__bwwSetQuality('mid'));
await page.evaluate(() => window.__bwwAutoTune(true));
await sleep(1000);

const t0 = Date.now();
while (Date.now() - t0 < 50000) {
  await sleep(4500);
  const p = await page.evaluate(() => window.__bwwPerf());
  console.log(`t=+${Math.round((Date.now() - t0) / 1000)}s fps=${p.fps} jsMs=${p.jsMs} dc=${p.drawCalls} lvl=${p.tuneLevel} scale=${p.renderScale} shadow=${p.shadow} bloom=${p.bloomOn} env=${p.envSec}s dpr=${p.dpr}`);
}
console.log('pageerrors:', errs.length, errs.slice(0, 3));
await browser.close();
