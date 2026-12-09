/**
 * T8.5 首屏真机复采：真实 GPU 下连跑 N 次，输出 firstFrameMs / interactiveMs。
 *
 * 用法（先起 preview）：
 *   BASE='http://127.0.0.1:8125/world/?debug=1&guest=1' RUNS=3 \
 *     node e2e/tools/world-first-screen.mjs
 *
 * 口径：每次新开上下文（冷克制），轮询 __bwwPerf 直到 firstFrameMs 与 interactiveMs 都有值；
 * 打印每轮 GPU 型号，软渲染数据不作数。
 *
 * 两类样本必须分开看，混在一起取中位数会自欺：
 *   - **冷启**：每批的 run 1，浏览器进程刚起、驱动着色器缓存空（真·首次访问）；
 *   - **热启**：同进程后续 run，着色器缓存已热。
 * 2026-12-09 实测 Iris Xe 中档：冷启 4.29–4.40s、热启 1.67–1.84s，差 2.5 倍。
 * SUMMARY 因此分开报，`pass` 只判热启中位数（3,000ms），冷启单列不参与判定。
 *
 * 坑：URL 少写 `guest=1` 会停在独立入口登录页，`window.__bwwPerf` 根本不存在，
 * 于是三千次轮询后拿到 3 行全 null —— 看起来像"首屏超时"，其实是探针没装。
 * 现在遇到全 null 会直接点名原因，别再靠盯 wheelMs 猜。
 */
import { chromium } from '@playwright/test';

const BASE = process.env.BASE || 'http://127.0.0.1:8125/world/?debug=1&guest=1';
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
const nums = (rows) => rows.map((r) => r.interactiveMs).filter((v) => typeof v === 'number');
const median = (vals) => {
  if (!vals.length) return null;
  const s = [...vals].sort((a, b) => a - b);
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
};
const coldMs = typeof out[0]?.interactiveMs === 'number' ? out[0].interactiveMs : null;
const warm = nums(out.slice(1));
if (coldMs === null && !warm.length) {
  console.log(
    'SUMMARY 全部为 null：`window.__bwwPerf` 没装上。多半是 BASE 少了 `guest=1`（停在登录页），' +
      '或产物未重建 / preview 没起。这不是首屏太慢。',
  );
  process.exit(1);
}
const warmMedian = median(warm);
console.log(
  'SUMMARY',
  JSON.stringify({
    runs: out.length,
    coldInteractiveMs: coldMs,
    warmMedianInteractiveMs: warmMedian,
    warmMaxInteractiveMs: warm.length ? Math.max(...warm) : null,
    pass: warmMedian !== null && warmMedian <= 3000,
    note: 'pass 只判热启；冷启含驱动着色器缓存冷启动，单列不作判定',
  }),
);
