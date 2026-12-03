/** 城池化重做后的 tri/DC/fps 快检（dev 上跑，先看有没有爆预算） */
import { chromium } from '@playwright/test';
const BASE = (process.env.BASE || 'http://127.0.0.1:8124/world/') + '?debug=1';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => {
  localStorage.setItem(
    'bww.avatar.v1',
    JSON.stringify({ name: '基线', robe: '#3f8fce', beard: false }),
  );
});
await page.goto(BASE, { waitUntil: 'load' });
await page.waitForTimeout(9000);

// 出生点最坏机位（内城密集区）
const scene = await page.evaluate(() => {
  const s = window.__bwwScene?.();
  if (!s) return null;
  return { tris: s.tris, meshes: s.meshes ?? s.dc, calls: s.calls };
});
console.log('scene@spawn:', JSON.stringify(scene));

const perf = await page.evaluate(() => window.__bwwPerf?.());
console.log('perf@spawn:', JSON.stringify(perf));

await sleep(4000);
const perf2 = await page.evaluate(() => window.__bwwPerf?.());
console.log('perf@spawn+4s:', JSON.stringify(perf2));

await browser.close();
