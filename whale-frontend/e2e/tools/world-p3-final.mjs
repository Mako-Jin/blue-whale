/** P3 终验：灯笼特写 / 门楼（修正机位）/ 内城坊殿俯瞰 / 外城俯瞰 */
import { chromium } from '@playwright/test';
const BASE = (process.env.BASE || 'http://127.0.0.1:8125/world/') + '?debug=1';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.addInitScript(() => {
  localStorage.setItem('bww.avatar.v1', JSON.stringify({ name: '基线', robe: '#3f8fce', beard: false }));
});
await page.goto(BASE, { waitUntil: 'load' });
await page.waitForTimeout(8000);

// 灯笼特写：目标 (7.4,40) 灯，玩家 (4.6,42) → yaw≈-1.17, 距 3.6
await page.evaluate(() => window.__bwwWarp(4.6, 42));
await page.evaluate(() => window.__bwwLookAt(-1.17, -0.2, 3.6, 1));
await sleep(2500);
await page.screenshot({ path: 'F:/blue-whale/tmp/model-review/p3f-lantern.png' });

// 门楼：站南门外更远处 (0,138)，dist 26 rise 6
await page.evaluate(() => window.__bwwWarp(0, 138));
await page.evaluate(() => window.__bwwLookAt(0, -0.12, 26, 6));
await sleep(2500);
await page.screenshot({ path: 'F:/blue-whale/tmp/model-review/p3f-gate.png' });

// 内城环路坊殿俯瞰
await page.evaluate(() => window.__bwwWarp(0, -45));
await page.evaluate(() => window.__bwwLookAt(0, 0.72, 46, 26));
await sleep(2500);
await page.screenshot({ path: 'F:/blue-whale/tmp/model-review/p3f-halls.png' });

// 外城乐坊俯瞰（乐坊 47,81.41）
await page.evaluate(() => window.__bwwWarp(40, 70));
await page.evaluate(() => window.__bwwLookAt(0.6, 0.6, 40, 22));
await sleep(2500);
await page.screenshot({ path: 'F:/blue-whale/tmp/model-review/p3f-outer.png' });

console.log('ERRORS:', errors.length ? errors.join(' | ') : 'none');
await browser.close();
console.log('done');
