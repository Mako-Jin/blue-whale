/** P2 俯瞰：高机位看内城环路坊殿群 + 外城 */
import { chromium } from '@playwright/test';
const BASE = (process.env.BASE || 'http://127.0.0.1:8125/world/') + '?debug=1';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => {
  localStorage.setItem('bww.avatar.v1', JSON.stringify({ name: '基线', robe: '#3f8fce', beard: false }));
});
await page.goto(BASE, { waitUntil: 'load' });
await page.waitForTimeout(4000);

// 站皇城南门内 (0,34)，相机高高升起俯瞰南半环坊殿
await page.evaluate(() => window.__bwwWarp(0, 34));
await page.evaluate(() => window.__bwwLookAt(0, -0.72, 46, 26));
await sleep(3500);
await page.screenshot({ path: 'F:/blue-whale/tmp/model-review/p2-aerial.png' });

// 站内城 NORTH (0,-45) 俯瞰北半环 + 外城北侧
await page.evaluate(() => window.__bwwWarp(0, -45));
await page.evaluate(() => window.__bwwLookAt(0, 0.72, 46, 26));
await sleep(3500);
await page.screenshot({ path: 'F:/blue-whale/tmp/model-review/p2-aerial-north.png' });

await browser.close();
console.log('done');
