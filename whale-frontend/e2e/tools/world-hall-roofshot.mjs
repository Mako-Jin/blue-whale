/** 主殿屋顶机位实拍 v3：相机在玩家南侧近距仰拍 */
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
await page.waitForTimeout(4000);

await page.evaluate(() => window.__bwwWarp(0, 20));
await page.evaluate(() => window.__bwwLookAt(0, -0.3, 12, 6));
await sleep(3000);
await page.screenshot({ path: 'F:/blue-whale/tmp/model-review/hall-roof-v3.png' });

await page.evaluate(() => window.__bwwLookAt(0.7, -0.25, 14, 5));
await sleep(2500);
await page.screenshot({ path: 'F:/blue-whale/tmp/model-review/hall-corner-v3.png' });
console.log('pageerrors:', errs.length);
await browser.close();
