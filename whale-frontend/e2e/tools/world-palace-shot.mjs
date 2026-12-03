/** 城池化重做（S9/P9）上屏验收：多机位拍主殿 + 出生点全景 */
import { chromium } from '@playwright/test';
const BASE = (process.env.BASE || 'http://127.0.0.1:8124/world/') + '?debug=1';
const OUT = process.env.OUT || 'F:/blue-whale/tmp/palace';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
await page.addInitScript(() => {
  localStorage.setItem(
    'bww.avatar.v1',
    JSON.stringify({ name: '基线', robe: '#3f8fce', beard: false }),
  );
});
await page.goto(BASE, { waitUntil: 'load' });
await page.waitForTimeout(5000);

const assets = await page.evaluate(() => window.__bwwScene?.().assets ?? null);
console.log('assets:', JSON.stringify(assets));

// 1. 出生点全景（不 warp，用默认出生机位）
await page.screenshot({ path: `${OUT}-spawn.png` });

// 1b. 内城环路上看坊殿
await page.evaluate(() => window.__bwwWarp(0, 58));
await sleep(2500);
await page.screenshot({ path: `${OUT}-street.png` });

// 2. 主殿正南近景（仰拍屋顶）
await page.evaluate(() => window.__bwwWarp(0, 20));
await page.evaluate(() => window.__bwwLookAt(0, -0.3, 12, 6));
await sleep(2500);
await page.screenshot({ path: `${OUT}-front.png` });

// 3. 斜角（看瓦垄与角翘）
await page.evaluate(() => window.__bwwLookAt(0.72, -0.26, 13, 5));
await sleep(2200);
await page.screenshot({ path: `${OUT}-corner.png` });

// 4. 俯视屋顶（看瓦垄排布）
await page.evaluate(() => window.__bwwLookAt(0, -0.62, 16, 2));
await sleep(2200);
await page.screenshot({ path: `${OUT}-roof.png` });

console.log('pageerrors:', errs.length, errs.slice(0, 3));
await browser.close();
