/** 性能 A/B 采样：固定机位，等 8s 稳态后连采 3 次 */
import { chromium } from '@playwright/test';

const BASE = (process.env.BASE || 'http://127.0.0.1:8125/world/') + '?debug=1';
const LABEL = process.argv[2] || 'run';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => {
  localStorage.setItem('bww.avatar.v1', JSON.stringify({ name: '基线', robe: '#3f8fce', beard: false }));
});
await page.goto(BASE, { waitUntil: 'load' });
await page.waitForTimeout(9000);
for (let i = 0; i < 3; i++) {
  const p = await page.evaluate(() => window.__bwwPerf());
  console.log(`[${LABEL}]`, JSON.stringify({ fps: p.fps, jsMs: p.jsMs, dc: p.drawCalls, tri: p.triangles, lvl: p.tuneLevel }));
  await sleep(1500);
}
await browser.close();
