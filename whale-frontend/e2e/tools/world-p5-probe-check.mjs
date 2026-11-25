import { chromium } from '@playwright/test';
const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage();
page.on('pageerror', (e) => console.log('PAGEERROR:', e.message.slice(0, 300)));
await page.goto('http://127.0.0.1:8125/world/?debug=1', { waitUntil: 'load' });
await new Promise((r) => setTimeout(r, 9000));
const r = await page.evaluate(() => {
  try { const s = window.__bwwScene(); return { ok: true, rootDump: s.rootDump }; }
  catch (e) { return { ok: false, err: String(e).slice(0, 300) }; }
});
console.log(JSON.stringify(r));
await browser.close();
