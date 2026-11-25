/** 灯笼夜拍：夜间点亮状态下的灯笼形态 */
import { chromium } from '@playwright/test';
const BASE = (process.env.BASE || 'http://127.0.0.1:8125/world/') + '?debug=1';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => {
  localStorage.setItem('bww.avatar.v1', JSON.stringify({ name: '基线', robe: '#3f8fce', beard: false }));
});
await page.goto(BASE, { waitUntil: 'load' });
await page.waitForTimeout(6000);
await page.evaluate(() => window.__bwwSetTime(0)); // 深夜
await page.evaluate(() => window.__bwwWarp(4.6, 42));
await page.evaluate(() => window.__bwwLookAt(-1.17, -0.18, 4.2, 1));
await sleep(3500);
await page.screenshot({ path: 'F:/blue-whale/tmp/model-review/p3f-lantern-night.png' });
await browser.close();
console.log('done');
