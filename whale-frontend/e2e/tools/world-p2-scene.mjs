/** P2 场景证据：static-palace 容器内的 mesh 数与几何类型（合并批应只剩 匾额+合并 mesh+坊墙） */
import { chromium } from '@playwright/test';
const BASE = (process.env.BASE || 'http://127.0.0.1:8125/world/') + '?debug=1';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => {
  localStorage.setItem('bww.avatar.v1', JSON.stringify({ name: '基线', robe: '#3f8fce', beard: false }));
});
await page.goto(BASE, { waitUntil: 'load' });
await page.waitForTimeout(5000);
const scene = await page.evaluate(() => window.__bwwScene());
console.log('BYROOT:', JSON.stringify(scene.byRoot));
console.log('TOTAL:', scene.meshes, 'instanced:', scene.instanced);
await browser.close();
