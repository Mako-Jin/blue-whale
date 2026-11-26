/** P7 长尾下钻：匿名 Group 散件 / datahall / static-city 的子树明细 */
import { chromium } from '@playwright/test';
const BASE = (process.env.BASE || 'http://127.0.0.1:8125/world/') + '?debug=1';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => {
  localStorage.setItem('bww.avatar.v1', JSON.stringify({ name: '诊断', robe: '#3f8fce', beard: false }));
});
await page.goto(BASE, { waitUntil: 'load' });
await sleep(9000);
for (const part of ['anon', 'datahall', 'static-city']) {
  const rows = await page.evaluate((p) => window.__bwwDump(p), part);
  console.log(`==== ${part} (${rows.length})`);
  for (const r of rows) console.log(JSON.stringify(r));
}
await browser.close();
