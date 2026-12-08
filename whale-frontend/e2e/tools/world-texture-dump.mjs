/**
 * 导出殿内 Canvas 贴图的原样 PNG（P5.3 的通用刀）。
 *
 * <p>贴图是 `document.createElement('canvas')` 造的、**从不挂进 DOM**，所以
 * `querySelectorAll('canvas')` 一条都拿不到。没有这支脚本时，"贴图没画"和
 * "贴图被挡住了"在截图里长得一模一样——P5.3 第三片就在这上面绕过一圈。</p>
 *
 * <p>拿到的 PNG 是**贴图本身**（像素尺寸，不是它在场景里的米数），评审
 * "降分辨率会不会糊"应该看它、而不是看截图：截图里贴图占多大、被谁挡着，
 * 每次都要重新推一遍；贴图本身是确定的。</p>
 *
 * <p>用法（先起 preview）：
 * `TEX=bww-interior-backdrop OUT=tmp/tex node tools/world-texture-dump.mjs`
 * 产出 `tmp/tex-0.png`；同一殿可加 `HALL=cangshu-hall` 换殿。</p>
 */
import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

const BASE = (process.env.BASE || 'http://127.0.0.1:8125/world/') + '?debug=1&guest=1&weather=clear';
const TEX = process.env.TEX || 'bww-interior-backdrop';
const OUT = process.env.OUT || 'tmp/tex';
const HALL = process.env.HALL || 'shushu-hall';
mkdirSync(dirname(OUT), { recursive: true });

const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'msedge' });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.addInitScript(() => {
  localStorage.setItem(
    'bww.avatar.v1',
    JSON.stringify({ name: '贴图', robe: '#3f8fce', beard: false }),
  );
});

await page.goto(BASE, { waitUntil: 'load' });
await page.waitForFunction(() => window.__bwwPerf?.().frames > 10, null, { timeout: 120_000 });
const entered = await page.evaluate((key) => window.__bwwEnterHall?.(key), HALL);
if (!entered) throw new Error(`进不去 ${HALL}`);
await page.waitForFunction(() => document.body.classList.contains('bww-indoor'), null, {
  timeout: 60_000,
});
await page.waitForTimeout(1500);

const list = await page.evaluate((part) => window.__bwwTex?.(part) ?? [], TEX);
if (list.length === 0) {
  throw new Error(`没找到贴图：${TEX}（先确认 mesh 有名字，见 interior.ts 的 curtain.name）`);
}
for (const [i, item] of list.entries()) {
  const file = list.length === 1 ? `${OUT}.png` : `${OUT}-${i}.png`;
  writeFileSync(file, Buffer.from(item.url.split(',')[1], 'base64'));
  console.log(`${item.mesh} / ${item.material} ${item.w}×${item.h} → ${file}`);
}
if (errors.length > 0) throw new Error(`pageerror：${errors.join(' | ')}`);
await browser.close();
