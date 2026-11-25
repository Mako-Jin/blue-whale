/**
 * S9/P1 换模验收（主殿+八配殿+四外城门楼）：
 * 截屏 + 资源加载证据 + perf/DC 采样 + pageerror 检查
 *   node tools/world-p1-check.mjs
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
await page.waitForTimeout(4000);

// 资源加载证据：三个 GLB 都应到达
const assets = await page.evaluate(() => {
  const names = ['main-hall.glb', 'side-hall.glb', 'gate-tower.glb'];
  return names.map((n) => {
    const r = performance.getEntriesByType('resource').find((e) => e.name.includes(n));
    return { n, loaded: !!r, kb: r ? Math.round(r.transferSize / 1024) : 0 };
  });
});
console.log('ASSETS:', JSON.stringify(assets));

// 南门（南薰門）外看门楼：外墙 110，站 (0, 126) 朝北
await page.evaluate(() => window.__bwwWarp(0, 126));
await sleep(3500);
await page.screenshot({ path: 'F:/blue-whale/tmp/model-review/p1-gate-front.png' });

// 城内看皇城配殿群（八配殿在皇城内两列）：站皇城南门内
await page.evaluate(() => window.__bwwWarp(0, 30));
await sleep(3000);
await page.screenshot({ path: 'F:/blue-whale/tmp/model-review/p1-sidehalls.png' });

// 主殿屋顶机位（沿用 roofshot 口径）
await page.evaluate(() => window.__bwwWarp(0, 20));
await page.evaluate(() => window.__bwwLookAt(0, -0.3, 12, 6));
await sleep(2500);
await page.screenshot({ path: 'F:/blue-whale/tmp/model-review/p1-mainhall.png' });

const perf = await page.evaluate(() => window.__bwwPerf());
console.log('PERF:', JSON.stringify(perf));
console.log('pageerrors:', errs.length, errs.slice(0, 3));
await browser.close();
