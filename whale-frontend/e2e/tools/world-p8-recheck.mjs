/** P8 复测：排除「走动后位置/档位变化」混淆，验证出生点静止=最坏工况且无状态漂移。
 * 等 autoTune 收敛到 lvl3 → 关自动锁档 → warp 回出生点 (0,66) → 采样。
 * 若 fps 回到 ~16 档（与首轮 still 一致），证明 26fps 纯由位置+升档造成。 */
import { chromium } from '@playwright/test';

const BASE = (process.env.BASE || 'http://127.0.0.1:8125/world/') + '?debug=1';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const median = (a) => {
  const s = [...a].sort((x, y) => x - y);
  return s[Math.floor(s.length / 2)];
};

const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => {
  localStorage.setItem('bww.avatar.v1', JSON.stringify({ name: '复测', robe: '#3f8fce', beard: false }));
});
await page.goto(BASE, { waitUntil: 'load' });
await sleep(27000); // 收敛到 lvl3

const before = await page.evaluate(() => {
  const p = window.__bwwPerf();
  window.__bwwAutoTune(false); // 锁定当前档位，防止走动后回升
  window.__bwwWarp(0, 66); // 回出生点
  return { lvl: p.tuneLevel, dpr: p.dpr, fps: p.fps };
});
await sleep(4000); // warp 后 EWMA 收敛

const fps = [];
let last = null;
for (let i = 0; i < 12; i++) {
  last = await page.evaluate(() => window.__bwwPerf());
  fps.push(last.fps);
  await sleep(500);
}
console.log(JSON.stringify({
  before,
  birthStill: {
    fpsMed: median(fps),
    fpsMin: Math.min(...fps).toFixed(1),
    fpsMax: Math.max(...fps).toFixed(1),
    dc: last.drawCalls, tri: last.triangles,
    lvl: last.tuneLevel, dpr: last.dpr, autoTune: last.autoTune,
  },
}));
await browser.close();
