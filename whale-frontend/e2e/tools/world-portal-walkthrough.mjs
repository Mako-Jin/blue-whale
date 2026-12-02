/**
 * T8.7 全城视觉走查：22 个传送门逐个瞬移、凝视、截图，产出可拼图复核的机位图。
 *
 * 用法（先起 preview）：
 *   node e2e/tools/world-portal-walkthrough.mjs
 *
 * 输出默认落 `.toolchains/tmp/t87-shots`（可用 OUT 覆盖）+ index.json；
 * 用 ImageMagick 可拼成 contact sheet 逐帧检查穿模、空场景、几何缺失。
 */
import { chromium } from '@playwright/test';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const BASE = process.env.BASE || 'http://127.0.0.1:8125/world/?debug=1';
const OUT = process.env.OUT || 'd:/BlueWhale/BlueWhale/.toolchains/tmp/t87-shots';
mkdirSync(OUT, { recursive: true });

const layout = JSON.parse(readFileSync('d:/BlueWhale/BlueWhale/whale-frontend/platform-apps/whale-world/src/world/city-layout.json', 'utf8'));
const portals = layout.buildings
  .filter((b) => b.portal)
  .map((b) => ({ key: b.nodeKey, name: b.name, x: b.portal.x ?? b.x, z: b.portal.z ?? b.z }));

const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
await page.addInitScript(() => {
  localStorage.setItem('bww.avatar.v1', JSON.stringify({ name: '走查', robe: '#3f8fce', beard: false }));
});
await page.goto(BASE, { waitUntil: 'load' });
await page.waitForTimeout(9000);

const shots = [];
for (let i = 0; i < portals.length; i++) {
  const p = portals[i];
  const len = Math.hypot(p.x, p.z) || 1;
  const eye = { x: p.x + (p.x / len) * 8, z: p.z + (p.z / len) * 8 };
  const yaw = Math.atan2(-(p.x - eye.x), -(p.z - eye.z));
  await page.evaluate((v) => window.__bwwWarp(v.x, v.z), eye);
  await page.evaluate((v) => window.__bwwLookAt(v, 0.05, 10, 2.0), yaw);
  await page.waitForTimeout(700);
  const file = `${OUT}/${String(i + 1).padStart(2, '0')}-${p.key}.png`;
  await page.screenshot({ path: file });
  shots.push({ ...p, eye, file });
  console.log(`SHOT ${i + 1}/${portals.length} ${p.key} ${p.name}`);
}
const errors = await page.evaluate(() => (window.__bwwDebug ? window.__bwwDebug().error ?? null : null));
writeFileSync(`${OUT}/index.json`, JSON.stringify({ shots, pageErrors: errs, debugError: errors }, null, 2));
console.log('DONE', shots.length, 'errors', errs.length);
await browser.close();
