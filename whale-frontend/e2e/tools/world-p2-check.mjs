/**
 * S9/P2 城市肌理换模验收：21 殿宇 + 小阁 GLB 加载证据 + perf/DC + 截屏
 *   node tools/world-p2-check.mjs
 */
import { chromium } from '@playwright/test';

const BASE = (process.env.BASE || 'http://127.0.0.1:8125/world/') + '?debug=1';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
await page.addInitScript(() => {
  localStorage.setItem('bww.avatar.v1', JSON.stringify({ name: '基线', robe: '#3f8fce', beard: false }));
});
await page.goto(BASE, { waitUntil: 'load' });
await page.waitForTimeout(5000);

// GLB 加载证据：预期 22 个（19 变体 + main-hall + gate-tower，side-hall 含在 19 内）
const assets = await page.evaluate(() => {
  const rs = performance.getEntriesByType('resource').filter((r) => r.name.includes('/assets/models/'));
  return { count: rs.length, files: rs.map((r) => r.name.split('/').pop()) };
});
console.log('ASSETS:', JSON.stringify(assets));

// 两角小阁（验证 P1 尺寸 bug 修正：pavilion.glb w6/d5/s0.5）
await page.evaluate(() => window.__bwwWarp(0, 27));
await page.evaluate(() => window.__bwwLookAt(0, -0.25, 14, 5));
await sleep(3000);
await page.screenshot({ path: 'F:/blue-whale/tmp/model-review/p2-pavilions.png' });

// 环路看坊殿（户部在 (19.67, 73.41)，站环内 (0,60) 朝东南）
await page.evaluate(() => window.__bwwWarp(0, 60));
await page.evaluate(() => window.__bwwLookAt(0.5, -0.2, 18, 6));
await sleep(3000);
await page.screenshot({ path: 'F:/blue-whale/tmp/model-review/p2-ringhall.png' });

const perf = await page.evaluate(() => window.__bwwPerf());
console.log('PERF:', JSON.stringify(perf));
console.log('pageerrors:', errs.length, errs.slice(0, 3));
await browser.close();
