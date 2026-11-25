/**
 * 阴影 pass 占比 A/B（S8）：真机上对比每帧更新阴影 vs 定格阴影。
 *   node tools/world-shadow-ab.mjs
 * 前置：preview 8125 已起。
 */
import { chromium } from '@playwright/test';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => {
  localStorage.setItem('bww.avatar.v1', JSON.stringify({ name: 'AB', robe: '#3f8fce', beard: false }));
});
await page.goto('http://127.0.0.1:8125/world/?debug=1', { waitUntil: 'load' });
await page.waitForTimeout(3500);

async function bench(label, prepare) {
  if (prepare) await page.evaluate(prepare);
  await sleep(2500);
  const rounds = [];
  for (let i = 0; i < 4; i++) {
    rounds.push(await page.evaluate(() => window.__bwwPerf()));
    await sleep(400);
  }
  const out = {
    label,
    fps: median(rounds.map((r) => r.fps)),
    dc: median(rounds.map((r) => r.drawCalls)),
    tri: median(rounds.map((r) => r.triangles)),
  };
  console.log(JSON.stringify(out));
  return out;
}

// low 档（阴影同样生效，直渲路径更干净）
await page.evaluate(() => window.__bwwSetQuality('low'));
await sleep(1500);
await bench('low / 阴影每帧更新');
await bench('low / 阴影定格', () => window.__bwwShadow(false));
await bench('low / 阴影恢复每帧', () => window.__bwwShadow(true));

// 走位中
await page.keyboard.down('KeyW');
await sleep(1000);
await bench('low / 走位 + 阴影每帧');
await bench('low / 走位 + 阴影定格', () => window.__bwwShadow(false));
await page.keyboard.up('KeyW');

// mid 档
await page.evaluate(() => { window.__bwwSetQuality('mid'); window.__bwwShadow(true); });
await sleep(1800);
await bench('mid / 阴影每帧更新');
await bench('mid / 阴影定格', () => window.__bwwShadow(false));

await browser.close();
