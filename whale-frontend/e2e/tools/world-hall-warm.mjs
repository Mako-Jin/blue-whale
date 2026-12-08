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
 *   <li>判据：预热后<b>少上传少编译</b>且<b>少建陈设</b>；预热那一帧本身确实上传/编译了；
 *       冷路径的计数必须非 0（否则说明读到的恒 0，门禁是空的）。</li>
 * </ol>
 *
 * <p><b>判据用分段而不是墙钟</b>（P5.3 第十三片）：墙钟里天然含一整个 `FADE_MS`(420ms)
 * 遮罩，机器一忙它就整体漂——负向档里曾出现「预热路径 715ms 仍 &lt; 冷路径 75%」的假绿。
 * `__bwwIndoor().timing` 把一段进殿拆成 `fadeMs`（遮罩，设计值）与 `workMs`（真活），
 * 预热想省的只有其中 `presentMs`；比它才不受机器快慢影响。同时钉住一条结论：
 * 进殿剩下的时间主要是遮罩，不是没做完的活。</p>
 *
 * <p>负向验证：`SKIP_WARM=1` 跳过「走近 + 等待」，呈现类与工作量/墙钟类判据应当红、退出码 1。</p>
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

/** 进殿并量「到 bww-indoor 出现」的墙钟，顺带取进出前后的渲染器计数与分段计时 */
async function enter(nodeKey) {
  const before = await gpu();
  const { ms, timing } = await page.evaluate(async (key) => {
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
    return { ms: performance.now() - t0, timing: window.__bwwIndoor?.()?.timing ?? null };
  }, nodeKey);
  const after = await gpu();
  return {
    ms,
    timing,
    textures: after.textures - before.textures,
    programs: after.programs - before.programs,
  };
}

/** 一行分段读数：遮罩 / 建陈设 / 搬屏风 / 工作量 / 全程，外加「遮罩后首帧阻塞」 */
const phases = (label, r) => {
  const t = r.timing;
  if (!t) return `${label}：无分段计时`;
  /* 墙钟 - totalMs = 遮罩落下之后、首帧真正出画之前的阻塞：首次进殿要在这帧里
     同步编译着色器并上传贴图（冷路径实测 ~1.8s），预热过就没有这一段。
     注意它**不在** enter() 的工作里——所以 `workMs` 小并不等于"进殿不卡"。 */
  const blocked = Math.max(0, r.ms - t.totalMs);
  return (
    `${label}：遮罩 ${t.fadeMs}ms + 建陈设 ${t.presentMs}ms + 搬屏风 ${t.screenMs}ms` +
    ` = 工作量 ${t.workMs}ms / 全程 ${t.totalMs}ms` +
    `（墙钟 ${r.ms.toFixed(0)}ms，遮罩后首帧阻塞 ${blocked.toFixed(0)}ms）`
  );
};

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
console.log(`冷路径 ${WARM_HALL}：贴图 +${cold.textures}，程序 +${cold.programs}`);
console.log(`           ${phases('冷路径分段', cold)}`);
ok(cold.textures + cold.programs > 0, `冷路径确实要上传/编译（+${cold.textures}/+${cold.programs}）`);
ok(
  Boolean(cold.timing) && cold.timing.presentMs + cold.timing.screenMs > 0,
  `冷路径确实在建陈设（${cold.timing?.presentMs ?? '—'}ms + 搬屏风 ${cold.timing?.screenMs ?? '—'}ms）`,
);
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
  `预热路径 ${WARM_HALL}：贴图 +${warm.textures}，程序 +${warm.programs}` +
    `（预热帧自身 +${afterWarm.textures - beforeWarm.textures}/+${afterWarm.programs - beforeWarm.programs}）`,
);
console.log(`           ${phases('预热路径分段', warm)}`);

/* 判据用**分段**而不是墙钟：墙钟里含一整个 420ms 遮罩，机器一慢它就整体漂，
   之前正因如此才需要"比值"兜底；`presentMs` 才是预热想省的那块，比它才稳。 */
const c = cold.timing;
const w = warm.timing;
/* 两条并起来才算数：`presentMs` 有时会因 V8/画布预热而偏小（负向档实测 6.4ms 就过了
   "不到冷路径一半"这条），但「预热过就不该再编译着色器」是硬的——程序增量为 0。 */
ok(
  Boolean(w) && w.presentMs < Math.max(c ? c.presentMs : 0, 1) * 0.5 && warm.programs === 0,
  `预热后不再重建陈设、也不再编译着色器（present ${w?.presentMs ?? '—'}ms < 冷路径 ${c?.presentMs ?? '—'}ms 的一半，程序 +${warm.programs}）`,
);
ok(
  Boolean(w) && c && w.workMs < c.workMs * 0.5,
  `预热后遮罩背后的工作量减半（work ${w?.workMs ?? '—'}ms < 冷路径 ${c?.workMs ?? '—'}ms 的一半）`,
);
/* 这条是本章的结论钉子：剩下的时间主要是**遮罩**，不是没做完的活。
   断言"遮罩仍在、且占了大头"，省得哪天后人把 FADE_MS 也当成性能问题去砍。 */
ok(
  Boolean(w) && w.fadeMs >= 300 && w.fadeMs >= w.workMs,
  `剩下的主要是遮罩（fade ${w?.fadeMs ?? '—'}ms ≥ work ${w?.workMs ?? '—'}ms，且 ≥300ms）`,
);
ok(
  Boolean(w) && Math.abs(w.totalMs - (w.fadeMs + w.workMs)) < 0.2,
  `分段口径自洽（total ${w?.totalMs ?? '—'} = fade + work）`,
);
/* 探针与墙钟必须对得上：差太多说明打点不在真实路径上（例如写在了测试专用分支里）。
   只在预热路径比——冷路径的墙钟里还压着「遮罩后首帧同步编译」那一大段，
   `totalMs` 本来就不含它（那条单独断言）。 */
ok(
  Boolean(w) && Math.abs(warm.ms - w.totalMs) < 150,
  `分段读数与墙钟一致（${w?.totalMs ?? '—'}ms vs ${warm.ms.toFixed(0)}ms，容差 150）`,
);
/* 预热的**真正**收益在这条：冷路径在遮罩落下后还要同步编译/上传约 1.8 秒才出画，
   那一段玩家感受上就是"点进去了还卡着"；预热把它挪到了走进门槛之前。 */
const coldGap = Math.max(0, cold.ms - (c?.totalMs ?? 0));
const warmGap = Math.max(0, warm.ms - (w?.totalMs ?? 0));
ok(
  coldGap > warmGap * 2,
  `遮罩后首帧阻塞被挪走（冷 ${coldGap.toFixed(0)}ms → 预热 ${warmGap.toFixed(0)}ms，需 > 2 倍）`,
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
