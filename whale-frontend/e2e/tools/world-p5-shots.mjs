/** P5 视觉复核：牌坊合并后特写 / 白天街景（PCF 阴影观感）/ 内城俯瞰 */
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

// 牌坊特写：户部殿前牌坊在环路切向上，凑近拍正面
await page.evaluate(() => window.__bwwWarp(16, 30));
await page.evaluate(() => window.__bwwLookAt(-0.5, -0.1, 7, 2));
await sleep(2500);
await page.screenshot({ path: 'F:/blue-whale/tmp/model-review/p5-glyph.png' });

// 白天街景（出生点视角，看角色+阴影+柱影）
await page.evaluate(() => window.__bwwWarp(0, 66));
await page.evaluate(() => window.__bwwLookAt(0, -0.1, 12, 2));
await sleep(2500);
await page.screenshot({ path: 'F:/blue-whale/tmp/model-review/p5-street.png' });

// 内城环路俯瞰（牌坊全列）
await page.evaluate(() => window.__bwwWarp(0, -45));
await page.evaluate(() => window.__bwwLookAt(0, 0.72, 46, 26));
await sleep(2500);
await page.screenshot({ path: 'F:/blue-whale/tmp/model-review/p5-halls.png' });

console.log('ERRORS:', errors.length ? errors.join(' | ') : 'none');
await browser.close();
