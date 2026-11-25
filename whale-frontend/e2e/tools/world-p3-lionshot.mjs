/** 石狮近景俯拍：主殿门前 (±4.5,-1)，玩家站 (2,-4) 俯视 */
import { chromium } from '@playwright/test';
const BASE = (process.env.BASE || 'http://127.0.0.1:8125/world/') + '?debug=1';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => {
  localStorage.setItem('bww.avatar.v1', JSON.stringify({ name: '基线', robe: '#3f8fce', beard: false }));
});
await page.goto(BASE, { waitUntil: 'load' });
await page.waitForTimeout(8000);
await page.evaluate(() => window.__bwwWarp(2, -4));
await page.evaluate(() => window.__bwwLookAt(0.2, 0.75, 8, 2));
await sleep(3000);
await page.screenshot({ path: 'F:/blue-whale/tmp/model-review/p3-lion-top.png' });
await page.evaluate(() => window.__bwwWarp(6, 2));
await page.evaluate(() => window.__bwwLookAt(-0.4, -0.05, 7, 1));
await sleep(2500);
await page.screenshot({ path: 'F:/blue-whale/tmp/model-review/p3-lion-close.png' });
await browser.close();
console.log('done');
