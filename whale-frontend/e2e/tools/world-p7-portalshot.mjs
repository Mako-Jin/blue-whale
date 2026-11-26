/** P7 视觉复核：传送门立环/旋涡盘特写（仰视机位） */
import { chromium } from '@playwright/test';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.addInitScript(() => {
  localStorage.setItem('bww.avatar.v1', JSON.stringify({ name: '基线', robe: '#3f8fce', beard: false }));
});
await page.goto('http://127.0.0.1:8125/world/?debug=1', { waitUntil: 'load' });
await page.waitForTimeout(9000);
// 门 (16,60)：站门前仰视看环心（环高 3.2m）
await page.evaluate(() => window.__bwwWarp(16, 69));
await page.evaluate(() => window.__bwwLookAt(0, -0.22, 9, 2.2));
await sleep(2500);
await page.screenshot({ path: 'F:/blue-whale/tmp/model-review/p7-portal3.png' });
console.log('ERRORS:', errors.length ? errors.join(' | ') : 'none');
await browser.close();
