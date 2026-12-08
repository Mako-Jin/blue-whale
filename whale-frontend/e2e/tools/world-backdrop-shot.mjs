/**
 * 殿内庭院幕布实拍：同一机位给"降分辨率前后"留可比的证据（P5.3 第三片）。
 *
 * <p>幕布是门洞外 25 米处一面 40×20 米的 Canvas（`bww-interior` 下第 2 大贴图，2.67MB）。
 * 拍它比拍匾额麻烦：中间隔着一座对面廊庑（14 米外、高 4.28 米），**平视只能看到廊庑的
 * 背光暗面**，玩家得抬头越过它才看得见幕布——这也正是真实所见。所以机位固定成
 * "站在门内 2 米、第一人称、抬头 10°/18°"，不是自由相机贴脸。</p>
 *
 * <p>为什么不用自由相机：玩家走不出门洞（走出即 `exitHall` 回城），所以门外机位是
 * 玩家永远到不了的地方；拿它当判据只会挡住本来该做的优化（同匾额那支脚本的口径）。</p>
 *
 * <p>用法（先起 preview）：`OUT=tmp/backdrop/before node tools/world-backdrop-shot.mjs`
 * 产出 `-up10.png`（越过廊庑檐口）与 `-up18.png`（幕布上半）。</p>
 */
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const BASE = (process.env.BASE || 'http://127.0.0.1:8125/world/') + '?debug=1&guest=1&weather=clear';
const PREFIX = process.env.OUT || 'tmp/backdrop/shot';
const HALL = process.env.HALL || 'shushu-hall';
mkdirSync(dirname(PREFIX), { recursive: true });

const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'msedge' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.addInitScript(() => {
  localStorage.setItem(
    'bww.avatar.v1',
    JSON.stringify({ name: '幕布', robe: '#3f8fce', beard: false }),
  );
});

await page.goto(BASE, { waitUntil: 'load' });
await page.waitForFunction(() => window.__bwwPerf?.().frames > 10, null, { timeout: 120_000 });
await page.evaluate(() => window.__bwwSetTime?.(12));
const entered = await page.evaluate((key) => window.__bwwEnterHall?.(key), HALL);
if (!entered) throw new Error(`进不去 ${HALL}`);
await page.waitForFunction(() => document.body.classList.contains('bww-indoor'), null, {
  timeout: 60_000,
});
await page.waitForTimeout(1500);

/* 第一人称，站门内 2 米（厅驻地 z=600，门洞在局�� +7）。pitch 为负是抬头。 */
await page.evaluate(() => window.__bwwSetView?.('first'));
await page.evaluate(() => window.__bwwIndoorWarp?.(0, 605));

const shots = [
  /* 越过廊庑檐口：幕布的墙顶瓦线一带，硬边最集中 */
  { name: 'up10', pitch: -0.10 },
  /* 幕布上部：天空渐变与远处金顶，色块为主 */
  { name: 'up18', pitch: -0.18 },
];

for (const shot of shots) {
  await page.evaluate((p) => window.__bwwLook?.(Math.PI, p, 3), shot.pitch);
  await page.waitForTimeout(1800);
  const file = `${PREFIX}-${shot.name}.png`;
  await page.screenshot({ path: file });
  console.log(`shot ${HALL} ${shot.name} → ${file}`);
}

if (errors.length > 0) throw new Error(`pageerror：${errors.join(' | ')}`);
await browser.close();
