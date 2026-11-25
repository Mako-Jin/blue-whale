/** P6 观察：出生点重视野 60s，每 4s 记 fps/tuneLevel/dpr/envSec，看 autoTune 降档曲线 */
import { chromium } from '@playwright/test';

const BASE = (process.env.BASE || 'http://127.0.0.1:8125/world/') + '?debug=1';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => {
  localStorage.setItem('bww.avatar.v1', JSON.stringify({ name: '观察', robe: '#3f8fce', beard: false }));
});
await page.goto(BASE, { waitUntil: 'load' });
await sleep(3000);
for (let i = 0; i < 15; i++) {
  const p = await page.evaluate((idx) => {
    const perf = window.__bwwPerf();
    return {
      t: idx * 4,
      fps: perf.fps, lvl: perf.tuneLevel, dpr: perf.dpr,
      auto: perf.autoTune, envSec: perf.envSec, jsMs: perf.jsMs, dc: perf.drawCalls,
    };
  }, i);
  console.log(JSON.stringify(p));
  await sleep(4000);
}
await browser.close();
