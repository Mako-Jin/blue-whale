/**
 * 集显自适应调档 A/B 采样（S8/B9）
 *
 * 前置：先起 preview
 *   pnpm -C <whale-world> exec vite preview --port 8125
 *   node tools/world-autotune-ab.mjs
 *
 * 不带 --use-angle=swiftshader——真实 GPU（目标环境：集显）跑；回落软渲染整份作废。
 * 口径：fps 为 __bwwPerf 的 EWMA（0.05），每窗静置 ≥4s 再读（14fps 下 3-4s 收敛）。
 * A 组：mid 档 + autoTune 关（= B8 批的固定 mid 行为）；
 * B 组：mid 档 + autoTune 开（本批：<17fps 每 2.5s 降一档，renderScale/阴影/env/bloom 渐进）。
 */
import { chromium } from '@playwright/test';

const BASE = (process.env.BASE || 'http://127.0.0.1:8125/world/') + '?debug=1';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
};

const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));

await page.addInitScript(() => {
  localStorage.setItem('bww.avatar.v1', JSON.stringify({
    name: '基线', robe: '#3f8fce', beard: false,
  }));
});

await page.goto(BASE, { waitUntil: 'load' });
await page.waitForTimeout(3000);

const gpu = await page.evaluate(() => {
  const c = document.createElement('canvas');
  const gl = c.getContext('webgl2') || c.getContext('webgl');
  if (!gl) return { renderer: 'NO WEBGL' };
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  return { renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER) };
});
console.log('GPU:', JSON.stringify(gpu));
if (/swiftshader|llvmpipe|software|angle \(google/i.test(gpu.renderer || '')) {
  console.log('!! 回落到软件渲染，此份数据不是真机集显基线');
  await browser.close();
  process.exit(1);
}

async function sample(label, seconds) {
  const rounds = [];
  const marks = [];
  const t0 = Date.now();
  while (Date.now() - t0 < seconds * 1000) {
    await sleep(4500);
    const p = await page.evaluate(() => window.__bwwPerf());
    rounds.push(p);
    marks.push(`  t=+${Math.round((Date.now() - t0) / 1000)}s fps=${p.fps} dc=${p.drawCalls} lvl=${p.tuneLevel} scale=${p.renderScale} shadow=${p.shadow} bloom=${p.bloomOn} env=${p.envSec}s`);
  }
  const fps = median(rounds.slice(2).map((r) => r.fps)); // 后半段取中位数：跳过改档收敛段
  const last = rounds[rounds.length - 1];
  console.log(`${label}: fps=${fps} (末态 lvl=${last.tuneLevel} scale=${last.renderScale} shadow=${last.shadow} bloom=${last.bloomOn} env=${last.envSec}s dc=${last.drawCalls})`);
  for (const m of marks) console.log(m);
  return fps;
}

/* ---- A 组：固定 mid（B8 行为）---- */
await page.evaluate(() => window.__bwwSetQuality('mid'));
await page.evaluate(() => window.__bwwAutoTune(false));
await sleep(1000);
const fpsA = await sample('A 固定mid静止', 16);
await page.keyboard.down('KeyW');
const fpsAw = await sample('A 固定mid走位', 16);
await page.keyboard.up('KeyW');

/* ---- B 组：autoTune 开 ---- */
await page.keyboard.up('KeyW');
await page.evaluate(() => window.__bwwAutoTune(true));
await sleep(1000);
const fpsB = await sample('B 自适应静止', 40);
await page.keyboard.down('KeyW');
const fpsBw = await sample('B 自适应走位', 30);
await page.keyboard.up('KeyW');

console.log('SUMMARY');
console.log(`A 固定mid: 静止=${fpsA} 走位=${fpsAw}`);
console.log(`B 自适应: 静止=${fpsB} 走位=${fpsBw}`);
console.log('pageerrors:', errs.length, errs.slice(0, 3));
await browser.close();
