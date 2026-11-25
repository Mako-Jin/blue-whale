import { chromium } from '@playwright/test';
const BASE = (process.env.BASE || 'http://127.0.0.1:8125/world/') + '?debug=1';
const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
await page.goto(BASE, { waitUntil: 'load' });
await new Promise((r) => setTimeout(r, 10000));
const s = await page.evaluate(() => window.__bwwScene());
console.log('ASSETS:', JSON.stringify(s.assets));
await browser.close();
