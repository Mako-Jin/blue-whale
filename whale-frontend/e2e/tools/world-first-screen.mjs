/**
 * T8.5 首屏真机复采：真实 GPU 下连跑 N 次，输出 firstFrameMs / interactiveMs。
 *
 * 用法（先起 preview）：
 *   BASE=http://127.0.0.1:8125/world/?debug=1 RUNS=3 node e2e/tools/world-first-screen.mjs
 *
 * 口径：每次新开上下文（冷克制），轮询 __bwwPerf 直到 firstFrameMs 与 interactiveMs 都有值；
 * 打印每轮 GPU 型号，软渲染数据不作数。首轮可能含驱动着色器缓存冷启动，需结合多轮看中位数。
 */
import { chromium } from '@playwright/test';

const BASE = process.env.BASE || 'http://127.0.0.1:8125/world/?debug=1';
const RUNS = Number(process.env.RUNS || 3);
const browser = await chromium.launch({ channel: 'msedge' });
const out = [];
for (let i = 1; i <= RUNS; i++) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.addInitScript(() => {
    localStorage.setItem('bww.avatar.v1', JSON.stringify({ name: 'T85', robe: '#3f8fce', beard: false }));
  });
  const wall0 = Date.now();
  await page.goto(BASE, { waitUntil: 'load' });
  let perf = null;
  for (let k = 0; k < 300; k++) {
    await page.waitForTimeout(100);
    perf = await page.evaluate(() => (window.__bwwPerf ? window.__bwwPerf() : null));
    if (perf && perf.firstFrameMs !== null && perf.interactiveMs !== null) break;
  }
  const gpu = await page.evaluate(() => {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    const ext = gl && gl.getExtension('WEBGL_debug_renderer_info');
    return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'n/a';
  });
  const row = {
    run: i,
    gpu,
    firstFrameMs: perf?.firstFrameMs ?? null,
    interactiveMs: perf?.interactiveMs ?? null,
    wallMs: Date.now() - wall0,
    quality: perf?.quality ?? null,
    errors: errs.slice(0, 2),
  };
  console.log(JSON.stringify(row));
  out.push(row);
  await ctx.close();
}
await browser.close();
const vals = out.map((r) => r.interactiveMs).filter((v) => typeof v === 'number').sort((a, b) => a - b);
const med = vals.length ? vals[Math.floor(vals.length / 2)] : null;
console.log('SUMMARY', JSON.stringify({ medianInteractiveMs: med, maxInteractiveMs: vals.at(-1) ?? null, pass: med !== null && med <= 3000 }));
