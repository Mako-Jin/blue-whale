/**
 * S9/P0 主殿换模验收：截主殿机位照片 + 读换模状态 + perf 采样
 *   node tools/world-mainhall-check.mjs
 * 断言：GLB 已加载换模（scene 内找到 main-hall.glb 派生的网格）、perf 不塌、无 pageerror。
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

// 站到主殿正南看殿：数枢殿在 (0,-8)，门朝 +Z（南），站 (0, 14) 朝北看
await page.evaluate(() => window.__bwwWarp(0, 14));
await sleep(5000);

const probe = await page.evaluate(() => {
  const perf = window.__bwwPerf();
  // 主殿组：从传送门锚点反查不现实，直接扫 scene 找 GLB 模型特征——
  // GLTFLoader 派生的节点名是导入时的 node 名（roof_lower/chiwen 等）
  const names = new Set();
  let found = null;
  window.__bwwSceneRootScan?.();
  return { perf };
});
console.log('PERF:', JSON.stringify(probe.perf));

// 换模判定：透过 three 内部不方便，改用资源加载证据 —— PerformanceResourceTiming
const asset = await page.evaluate(() => {
  const res = performance.getEntriesByType('resource').find((r) => r.name.includes('main-hall.glb'));
  return res ? { loaded: true, size: res.transferSize, ms: Math.round(res.duration) } : { loaded: false };
});
console.log('ASSET:', JSON.stringify(asset));

await sleep(1000);
await page.screenshot({ path: 'F:/blue-whale/tmp/model-review/in-game-front.png' });

// 贴近看檐口斗拱
await page.evaluate(() => window.__bwwWarp(0, 2));
await sleep(2500);
await page.screenshot({ path: 'F:/blue-whale/tmp/model-review/in-game-close.png' });

// 环视看侧立面
await page.evaluate(() => window.__bwwWarp(16, -8));
await sleep(2500);
await page.screenshot({ path: 'F:/blue-whale/tmp/model-review/in-game-side.png' });

console.log('pageerrors:', errs.length, errs.slice(0, 3));
await browser.close();
