/**
 * 集显回归门禁（S9/P4）——真机 GPU 跑，三硬指标 + 资产证据。
 *
 * 用法（先起 preview，产物或 dev 均可）：
 *   pnpm -C whale-frontend/platform-apps/whale-world exec vite preview --port 8125
 *   cd whale-frontend/e2e/tools
 *   BASE=http://127.0.0.1:8125/world/ node world-perf-gate.mjs           # 对比基线（门禁）
 *   BASE=... node world-perf-gate.mjs --record                           # 重采基线（换机/大改后）
 *
 * 关键：不带 --use-angle=swiftshader——真实 GPU（本机 Intel HD 630 即目标环境）。
 * 检测到软渲染立即失败，整份数据无效（集显口径下软渲染数字毫无意义）。
 *
 * 门禁口径（2026-12-05 P0.4 定稿后）：
 *   绝对阈值统一取自 whale-world/src/world/performance-budget.json，
 *   本脚本额外保留「基线 × 余量」这一层机器相关回归保护：
 *   1. 资产证据：public/assets/models 下每个 .glb 都在 __bwwScene().assets 里
 *      ——静默兜底曾把两批换模失败冒充成功，必须有可编程证据（tri/DC 只看汇总不够）
 *   2. tri ≤ 预算 city.gate.trianglesMax（700,000；实测依据见
 *      docs/specs/performance-budget.md §3.1：全量 GLB 换模 + 620 株树 + 2600 簇草之后
 *      出生点 640k，留 9% 余量——原先的 600k 是按 314k 基线给 2 倍余量，那个基线早被
 *      40 座真模殿宇吃掉了）
 *   3. DC ≤ 预算 city.gate.drawCallsMax（当前 500），且 ≤ 基线 ×1.08（真实 GLB 后全城 ~461）
 *   4. 静止 fps ≥ 预算 city.gate.fpsMin（14）且不低于基线 10%（HD 630 基准线 ~16.5）
 *
 * 采样：出生点静置 26s（等 autoTune 渐进降档收敛，P6 后 ~20s 落稳），
 * 连采 3 轮取中位数。autoTune 保持开启——门禁测的就是「用户实际拿到的画质」。
 */
import { chromium } from '@playwright/test';
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

/* 天象钉成晴天：默认天象现在跟随现实（季节权重 + 日期哈希），雨雪会额外加
   粒子、抬雾浓度，fps/DC 就会随「今天几号」漂移，基线失去可比性。
   门禁测的是场景本身，所以显式钉住。
   `guest=1`：没有后端令牌时也能进场景——门禁量的是 GPU，不是鉴权。 */
const BASE =
  (process.env.BASE || 'http://127.0.0.1:8125/world/') + '?debug=1&guest=1&weather=clear';
const HERE = dirname(fileURLToPath(import.meta.url));
const MODELS_DIR = join(HERE, '../../platform-apps/whale-world/public/assets/models');
const BASELINE_FILE = join(HERE, 'world-perf-gate-baseline.json');
const BUDGET_FILE = join(HERE, '../../platform-apps/whale-world/src/world/performance-budget.json');

/* 绝对阈值以 P0.4 的 performance-budget.json 为唯一口径；
   本脚本只保留「基线 × 余量」这一层机器相关回归保护。 */
const budget = JSON.parse(readFileSync(BUDGET_FILE, 'utf8'));
const TRI_MAX = budget.city.gate.trianglesMax;
const DC_MAX = budget.city.gate.drawCallsMax;
const DC_HEADROOM = 1.08;
const FPS_MIN = budget.city.gate.fpsMin;
const FPS_HEADROOM = 0.9;
const RECORD = process.argv.includes('--record');

const failures = [];
const ok = (cond, msg) => {
  if (!cond) failures.push(msg);
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${msg}`);
};
const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* 期望资产清单：直接读磁盘模型目录，加资产忘更新脚本也不会漏判。
   例外：tree.glb / lantern.glb / lamp.glb 走「几何换装进既有 InstancedMesh」路径，
   场景里不会出现以文件名命名的网格——它们的证据是换装成功后打的
   prop-tree-* / prop-lamp-* 标记（见 night-lamps.ts），单独断言。
   注：lantern.glb 的灯笼件已经被整根灯柱的 lamp.glb 吸收，前者只留作历史资产。

   流水线样板（**不是运行时资产**）：`dianji-pavilion{,-lod1,-lod2}.glb` 是 P0.6 那次
   Blender 模板的产物（`docs/specs/asset-pipeline.md`：L0 520 面 / L1 172 / L2 68），
   用来验收流水线的占地、面数与材质命名，场景里并没有它的位置——皇城那座「典籍阁」
   换的是 `pavilion.glb` 变体。LOD 机制本身还没接线（计划表 P5.3 余项），所以这三份
   文件永远进不了 `assets`：把它们留在期望清单里，门禁会一直红着说「缺资产」。 */
const PROP_EVIDENCE = ['tree.glb', 'lantern.glb', 'lamp.glb'];
const PIPELINE_SAMPLES = [
  'dianji-pavilion.glb',
  'dianji-pavilion-lod1.glb',
  'dianji-pavilion-lod2.glb',
];
const expectedGlbs = existsSync(MODELS_DIR)
  ? readdirSync(MODELS_DIR).filter(
      (f) => f.endsWith('.glb') && !PROP_EVIDENCE.includes(f) && !PIPELINE_SAMPLES.includes(f),
    )
  : [];
if (!expectedGlbs.length) {
  console.log(`FAIL  模型目录不存在或为空：${MODELS_DIR}`);
  process.exit(1);
}

const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
await page.addInitScript(() => {
  localStorage.setItem(
    'bww.avatar.v1',
    JSON.stringify({ name: '门禁', robe: '#3f8fce', beard: false }),
  );
});
await page.goto(BASE, { waitUntil: 'load' });

/* 0. GPU 身份：软渲染整份作废 */
await page.waitForTimeout(3000);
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
ok(!software, `真实 GPU 渲染（${gpu.renderer}）`);

/* 1. 资产证据：等 GLB 异步换模全部上屏（首帧编译着色器要几秒，宽等） */
let scene = null;
for (let i = 0; i < 10; i++) {
  await sleep(2000);
  scene = await page.evaluate(() => (window.__bwwScene ? window.__bwwScene() : null));
  if (scene && expectedGlbs.every((f) => scene.assets[`${f}`])) break;
}
const missing = expectedGlbs.filter((f) => !scene?.assets?.[f]);
ok(
  missing.length === 0,
  `模型资产 ${expectedGlbs.length} 个全部上屏${missing.length ? `（缺 ${missing.join(',')}）` : ''}`,
);
const propKeys = Object.keys(scene?.assets ?? {}).filter((k) => k.startsWith('prop-'));
ok(
  propKeys.includes('prop-tree-trunk') && propKeys.includes('prop-tree-leaf'),
  `树形 GLB 换装成功（${propKeys.filter((k) => k.startsWith('prop-tree')).join(', ') || '无'}）`,
);
/* 路灯整根（八角石座 + 收分木柱 + 托板 + 灯笼）由 lamp.glb 换进来：三份材质各一个
   InstancedMesh。少一份就说明换装回调没跑或几何按材质分桶失败——那时柱子只剩
   兜底圆柱、灯笼摊在柱底（实机就这样漏过一版）。 */

const lampParts = ['prop-lamp-stone', 'prop-lamp-wood', 'prop-lamp-paper'].filter((k) =>
  propKeys.includes(k),
);
ok(lampParts.length === 3, `路灯 GLB 换装成功（${lampParts.join(',') || '无'}）`);

/* 2. 静止采样：出生点静置后连采多轮取中位数
   静置 26s 而不是 9s：autoTune 渐进降档到稳态（P6 后 ~20s 落满四档），
   采样落在降档中途会拿到「某档位的中间值」，基线/对比都不可比。
   轮数 3→7：出生点偶有 NPC 群聚/加载尾，单轮 DC 会飙到 580+（稳态 441），
   3 轮中位数只要撞上 2 个高值就误判；7 轮取中位能吃掉这种瞬时抖动。 */
await sleep(26000);
const rounds = [];
for (let i = 0; i < 7; i++) {
  rounds.push(await page.evaluate(() => window.__bwwPerf()));
  await sleep(400);
}
const pick = (k) => median(rounds.map((r) => r[k]));
const fps = pick('fps');
const dc = pick('drawCalls');
const tri = pick('triangles');
const lvl = rounds[0].tuneLevel;
console.log(
  'SAMPLE:',
  JSON.stringify({ fps, dc, tri, lvl, quality: rounds[0].quality, dpr: rounds[0].dpr }),
);

/* 3. 硬指标 */
ok(tri <= TRI_MAX, `tri ≤ ${TRI_MAX.toLocaleString()}（实际 ${Math.round(tri).toLocaleString()}）`);
ok(dc <= DC_MAX, `DC ≤ 预算 ${DC_MAX}（实际 ${Math.round(dc)}）`);

const baseline = existsSync(BASELINE_FILE) ? JSON.parse(readFileSync(BASELINE_FILE, 'utf8')) : null;
if (RECORD || !baseline) {
  if (!baseline) console.log('无基线文件，本轮采样写入基线（--record 可强制重采）');
  writeFileSync(
    BASELINE_FILE,
    JSON.stringify(
      {
        gpu: gpu.renderer,
        viewport: '1440x900',
        fps,
        dc: Math.round(dc),
        tri: Math.round(tri),
        tuneLevel: lvl,
        recordedAt: new Date().toISOString(),
      },
      null,
      2,
    ) + '\n',
  );
  console.log(`基线已写入 ${BASELINE_FILE}`);
  console.log(
    `  fps=${fps.toFixed(1)} dc=${Math.round(dc)} tri=${Math.round(tri)}（此后门禁按此对比）`,
  );
} else {
  const dcMax = baseline.dc * DC_HEADROOM;
  const fpsFloor = Math.max(FPS_MIN, baseline.fps * FPS_HEADROOM);
  ok(dc <= dcMax, `DC ≤ 基线 ${baseline.dc}×1.08=${Math.round(dcMax)}（实际 ${Math.round(dc)}）`);
  ok(
    fps >= fpsFloor,
    `fps ≥ ${fpsFloor.toFixed(1)}（基线 ${baseline.fps.toFixed(1)}，实际 ${fps.toFixed(1)}，档位 lvl${lvl}）`,
  );
}

/* 4. 加载期无未捕获异常 */
ok(errs.length === 0, `无 pageerror（实际 ${errs.length} 条）${errs[0] || ''}`);

await browser.close();
console.log(failures.length ? `\n${failures.length} 项失败` : '\n门禁全部通过');
process.exit(failures.length ? 1 : 0);
