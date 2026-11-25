/**
 * P1 门楼机位补拍：从城外用 __bwwLookAt 仰拍南薰門门楼全景
 *   node tools/world-p1-gateshot.mjs
 */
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

// 站南门外 (0, 128)，环绕机位对准 (0,110) 门楼：yaw=0 朝北，dist=20 rise=14 抬高
await page.evaluate(() => window.__bwwWarp(0, 128));
await page.evaluate(() => window.__bwwLookAt(0, -0.18, 20, 14));
await sleep(3500);
await page.screenshot({ path: 'F:/blue-whale/tmp/model-review/p1-gate-v2.png' });

// 换东门朝阳門侧视：站 (128, 0)，yaw 朝西
await page.evaluate(() => window.__bwwWarp(128, 0));
await page.evaluate(() => window.__bwwLookAt(1.55, -0.15, 22, 14));
await sleep(3000);
await page.screenshot({ path: 'F:/blue-whale/tmp/model-review/p1-gate-east.png' });

await browser.close();
console.log('done');
