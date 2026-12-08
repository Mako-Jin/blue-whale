/**
 * 殿内预热验收（P5.3 第十二片）。
 *
 * <p>量的是<b>同一台机器、同一分钟内</b>的两条路径，比较的是比值而不是绝对毫秒——
 * 软渲染下同一份代码的进殿耗时能差三四倍（取决于机器此刻有多忙），任何写死的毫秒线
 * 在这里都会变成噪音：</p>
 * <ol>
 *   <li><b>冷路径</b>（第一次进这座殿，没预热）：量耗时与那一刻的上传/编译量；</li>
 *   <li><b>预热路径</b>（重载页面 → 走到门槛 12 米内 → 等 `body.dataset.hallWarm` →
 *       再进同一座殿）：同一座殿、同一套屏风，唯一变量是「有没有先预热」；</li>
 *   <li>判据：预热后<b>少上传少编译</b>且<b>更快</b>；预热那一帧本身确实上传/编译了；
 *       冷路径的计数必须非 0（否则说明读到的恒 0，门禁是空的）。</li>
 * </ol>
 *
 * <p>负向验证：`SKIP_WARM=1` 跳过「走近 + 等待」，第 1、3、4 条应当红、退出码 1。</p>
 *
 * <p>前置：`vite preview --port 8125`（先 `pnpm --filter whale-world build`）。</p>
 */
import { chromium } from '@playwright/test';

const BASE = (process.env.BASE || 'http://127.0.0.1:8125/world/') + '?debug=1&guest=1&weather=clear';
const SKIP_WARM = process.env.SKIP_WARM === '1';
/** 预热目标：外城乐坊戏台（与出生点附近的殿不同分区，主题不复用） */
const WARM_HALL = process.env.WARM_HALL || 'yuefang-stage';
/** 预热半径 12 米是严格小于，站到 9 米处触发（这是 e2e 的距离口径） */
const DOOR_OFFSET = 9;
const POLL_TIMEOUT = 30_000;

const failures = [];
function ok(cond, label) {
  if (!cond) failures.push(label);
  console.log(`${cond ? '  ok ' : 'FAIL '} ${label}`);
}

const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'msedge' });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.addInitScript(() => {
  localStorage.setItem('bww.avatar.v1', JSON.stringify({ name: '预热', robe: '#3f8fce', beard: false }));
});

/** 开一局（首屏遮罩收起为止） */
async function boot() {
  await page.goto(BASE, { waitUntil: 'load', timeout: 120_000 });
  await page.waitForFunction(() => window.__bwwPerf?.().frames > 20, null, { timeout: 180_000 });
  await page.waitForFunction(
    () => document.getElementById('bww-loading')?.classList.contains('bww-done'),
    null,
    { timeout: 60_000 },
  );
  await page.waitForTimeout(600);
}

const gpu = () =>
  page.evaluate(() => {
    const b = window.__bwwBudget();
    return { textures: b.rendererTextures, programs: b.programs, warm: document.body.dataset.hallWarm ?? null };
  });

/** 进殿并量「到 bww-indoor 出现」的墙钟，顺带取进出前后的渲染器计数 */
async function enter(nodeKey) {
  const before = await gpu();
  const ms = await page.evaluate(async (key) => {
    const t0 = performance.now();
    window.__bwwEnterHall?.(key);
    await new Promise((resolve) => {
      let waited = 0;
      const tick = () => {
        if (document.body.classList.contains('bww-indoor')) return resolve();
        waited += 8;
        if (waited > 20_000) return resolve();
        setTimeout(tick, 8);
      };
      tick();
    });
    return performance.now() - t0;
  }, nodeKey);
  const after = await gpu();
  return { ms, textures: after.textures - before.textures, programs: after.programs - before.programs };
}

async function exit() {
  await page.evaluate(async () => {
    window.__bwwExitHall?.();
    await new Promise((resolve) => {
      let waited = 0;
      const tick = () => {
        if (!document.body.classList.contains('bww-indoor')) return resolve();
        waited += 8;
        if (waited > 20_000) return resolve();
        setTimeout(tick, 8);
      };
      tick();
    });
  });
  await page.waitForTimeout(900);
}

/* ---------------- 1. 冷路径：刚开局，没走到任何门口，直接进 ---------------- */
await boot();
const halls = await page.evaluate(() => window.__bwwHalls());
const spot = halls.find((h) => h.nodeKey === WARM_HALL);
ok(Boolean(spot) && typeof spot.x === 'number' && typeof spot.z === 'number', `目录里有 ${WARM_HALL} 且带坐标`);
const cold = await enter(WARM_HALL);
console.log(`冷路径 ${WARM_HALL}：${cold.ms.toFixed(0)}ms，贴图 +${cold.textures}，程序 +${cold.programs}`);
ok(cold.textures + cold.programs > 0, `冷路径确实要上传/编译（+${cold.textures}/+${cold.programs}）`);
await exit();

/* ---------------- 2. 预热路径：重载 → 走到门口 → 等预热 → 进同一座殿 ---------------- */
await boot();
const beforeWarm = await gpu();
let warmFired = false;
if (!SKIP_WARM && spot) {
  await page.evaluate(({ x, z, d }) => window.__bwwWarp?.(x, z + d), { x: spot.x, z: spot.z, d: DOOR_OFFSET });
  warmFired = await page
    .waitForFunction((want) => document.body.dataset.hallWarm === want, WARM_HALL, { timeout: POLL_TIMEOUT })
    .then(() => true)
    .catch(() => false);
}
const afterWarm = await gpu();
ok(warmFired, SKIP_WARM ? '（负向：跳过走近，不应预热）' : `走到门槛 ${DOOR_OFFSET} 米内触发了预热（${WARM_HALL}）`);

const warm = await enter(WARM_HALL);
console.log(
  `预热路径 ${WARM_HALL}：${warm.ms.toFixed(0)}ms，贴图 +${warm.textures}，程序 +${warm.programs}` +
    `（预热帧自身 +${afterWarm.textures - beforeWarm.textures}/+${afterWarm.programs - beforeWarm.programs}）`,
);
ok(
  warm.ms < cold.ms * 0.75,
  `预热后进殿更快（${warm.ms.toFixed(0)}ms < 冷路径 ${cold.ms.toFixed(0)}ms 的 75%）`,
);
ok(
  warm.textures + warm.programs < cold.textures + cold.programs,
  `预热后进殿要做的活更少（+${warm.textures + warm.programs} < 冷路径 +${cold.textures + cold.programs}）`,
);

await page.screenshot({ path: 'tmp/warm/after-warm.png' });
await exit();
ok(errors.length === 0, `无 pageerror（实际 ${errors.length} 条）`);
await browser.close();

console.log(
  failures.length === 0
    ? `预热验收 全部通过（冷 ${cold.ms.toFixed(0)}ms → 预热 ${warm.ms.toFixed(0)}ms）`
    : `FAIL ${failures.length} 项：${failures.join(' | ')}`,
);
if (failures.length > 0) process.exit(1);
