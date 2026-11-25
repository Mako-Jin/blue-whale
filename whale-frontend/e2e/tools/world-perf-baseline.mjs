/**
 * 蓝鲸城真机性能基线采集（S8/B8）
 *
 * 前置：先起 preview
 *   pnpm -C <whale-world> exec vite preview --port 8125
 *   BASE=http://127.0.0.1:8125/world/ node tools/world-perf-baseline.mjs
 *
 * 关键：不带 --use-angle=swiftshader——真实 GPU 跑，先打印 UNMASKED_RENDERER
 * 确认没回落软渲染，回落则整份数据作废。
 *
 * 口径：
 *   - fps 为 __bwwPerf 的 EWMA（约 1.5s 收敛），每场景静置 2.4s 再读
 *   - 每场景连读 3 轮取中位数，抗单帧抖动
 *   - renderer.info 在 three.js 默认每次 render() 自动 reset；mid/high 走
 *     后处理链多趟渲染，读数≈最后一趟，非全帧累计，仅作相对比较用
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

// 预设形象，跳过首访弹窗；分辨率固定 1440×900
await page.addInitScript(() => {
  localStorage.setItem('bww.avatar.v1', JSON.stringify({
    name: '基线', robe: '#3f8fce', beard: false,
  }));
});

await page.goto(BASE, { waitUntil: 'load' });
await page.waitForTimeout(3000);

/* ---- 0. GPU 身份：回落软渲染就整份作废 ---- */
const gpu = await page.evaluate(() => {
  const c = document.createElement('canvas');
  const gl = c.getContext('webgl2') || c.getContext('webgl');
  if (!gl) return { renderer: 'NO WEBGL', vendor: 'n/a' };
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  return {
    renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
    vendor: ext ? gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR),
  };
});
console.log('GPU:', JSON.stringify(gpu));
const software = /swiftshader|llvmpipe|software|angle \(google/i.test(gpu.renderer || '');
if (software) {
  console.log('!! 回落到软件渲染，此份数据不是真机基线');
}

/* ---- 1. 采样工具 ---- */
async function sample(scene, prepare) {
  if (prepare) await prepare();
  // EWMA 0.05 在 14fps 下约需 3-4 秒收敛，2.4s 会出现「静止 9.9 < 走位 17.1」
  // 这种反常值——宁可多等，别拿没收敛的数当基线。
  await sleep(4200);
  const rounds = [];
  for (let i = 0; i < 3; i++) {
    rounds.push(await page.evaluate(() => window.__bwwPerf()));
    await sleep(500);
  }
  const pick = (k) => median(rounds.map((r) => r[k]));
  const out = {
    scene,
    fps: pick('fps'),
    drawCalls: pick('drawCalls'),
    triangles: pick('triangles'),
    geometries: pick('geometries'),
    textures: pick('textures'),
    programs: pick('programs'),
    quality: rounds[0].quality,
    dpr: rounds[0].dpr,
    hidden: rounds[0].hidden,
  };
  console.log(JSON.stringify(out));
  return out;
}

/* ---- 2. 三档 × 三场景 ---- */
const results = [];
for (const q of ['low', 'mid', 'high']) {
  await page.evaluate((quality) => window.__bwwSetQuality(quality), q);
  await sleep(1200);
  results.push(await sample(`${q}/出生点静止`));
  results.push(await sample(`${q}/走位中`, async () => {
    await page.keyboard.down('KeyW');
    await sleep(1200);
  }));
  await page.keyboard.up('KeyW');
  results.push(await sample(`${q}/贴屏风`, async () => {
    await page.evaluate(() => window.__bwwWarp(0, 54));
  }));
  await page.evaluate(() => window.__bwwWarp(0, 66));
}

const scene = await page.evaluate(() => window.__bwwScene ? window.__bwwScene() : null);
console.log('SCENE:', JSON.stringify(scene));

console.log('pageerrors:', errs.length, errs.slice(0, 3));
console.log('SUMMARY');
for (const r of results) {
  console.log(`${r.scene.padEnd(16)} fps=${String(r.fps).padStart(5)} dc=${String(r.drawCalls).padStart(4)} tri=${String(r.triangles).padStart(7)} geo=${String(r.geometries).padStart(4)} tex=${r.textures} dpr=${r.dpr}`);
}
await browser.close();
