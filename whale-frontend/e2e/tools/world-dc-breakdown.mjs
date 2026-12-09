/**
 * draw call 归因（P5.3 第十四片）。
 *
 * <p>目标是把城中 585 个 draw call 降到 400。下刀之前先要能**可信地量**，而上一版
 * 的量法（隐藏一个顶层容器、读 `renderer.info.render.calls` 的差值）实测不能用：
 * 隐藏 `bww-npcs` 只少 7、隐藏 `bww-peer` 反而多 151——`renderer.info` 只反映
 * **最后一次 render**，而这一帧里 render 不止一次，叠加城民走位引起的视锥进出，
 * 噪声比信号大。</p>
 *
 * <p>本工具改用 `__bwwDrawCalls()`（`dc-attribution.ts`）：按 three 的剔除逻辑
 * 自己数（可见链 / layers / 视锥 / 多重材质分组），是确定量。四条断言：</p>
 * <ol>
 *   <li><b>确定性</b>：连读两次 `total` 必须相同（同一帧相位、不推进时间）；</li>
 *   <li><b>对账</b>：`total` 与 `renderer.info.render.calls` 的差要稳定且小——
 *       这个差是本模型没算的那几趟（天空/后处理全屏 pass），差得多了说明模型漏了东西，
 *       读数就不能当真；</li>
 *   <li><b>回归门线</b>：`total` 不得超过 {@link DC_CEILING}（出生点视角实测 405~430，
 *       站在人多的街口会更高——城民走位与联机人数都算在内，所以门线留到 620）；</li>
 *   <li><b>可归因</b>：条目之和必须等于 `total`（内部自洽），否则表不能用来下刀；</li>
 *   <li><b>三角面</b>：`tris` 不得超过预算 `city.gate.trianglesMax`（P5.3 第十九片补，
 *       DC 之外的另一半账——620 株树 × 429 面这种「单件不高、总量吓人」的项只有这里
 *       量得到）。</li>
 * </ol>
 *
 * <p>前置：`vite preview --port 8125`（先 `pnpm --filter whale-world build`）。</p>
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { chromium } from '@playwright/test';

const BUDGET_FILE = fileURLToPath(
  new URL('../../platform-apps/whale-world/src/world/performance-budget.json', import.meta.url),
);
const budget = JSON.parse(readFileSync(BUDGET_FILE, 'utf8'));
/** 三角面门线：与 world-perf-gate 同源（预算 JSON），不在这里另写数字 */
const TRI_CEILING = Number(process.env.TRI_CEILING || budget.city.gate.trianglesMax);

const BASE =
  (process.env.BASE || 'http://127.0.0.1:8125/world/') + '?debug=1&guest=1&weather=clear';
/** 回归门线：实测 570~600（城民走位浮动），留余量到 620。`DC_CEILING=` 可覆盖（负向验证用） */
const DC_CEILING = Number(process.env.DC_CEILING || 620);
/** 与 `renderer.info` 的允许差额：天空球 + 后处理全屏 pass 是模型外的固定几趟 */
const RECONCILE_TOLERANCE = 30;
/** 对账采样帧数：见下方「为什么取最小值」 */
const RECONCILE_SAMPLES = 8;
/** 匿名容器绘制合计上限：**必须为 0**。表里每一行都要能对上号，散着挂的
    （`scene.add(mesh)` 不命名）先起个 `bww-*` 名字再说。`ANON_DRAW_CEILING=` 可覆盖 */
const ANON_DRAW_CEILING = Number(process.env.ANON_DRAW_CEILING || 0);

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
  localStorage.setItem(
    'bww.avatar.v1',
    JSON.stringify({ name: '账', robe: '#3f8fce', beard: false }),
  );
});
await page.goto(BASE, { waitUntil: 'load', timeout: 120_000 });
await page.waitForFunction(() => window.__bwwPerf?.().frames > 25, null, { timeout: 180_000 });
await page.waitForFunction(
  () => document.getElementById('bww-loading')?.classList.contains('bww-done'),
  null,
  { timeout: 60_000 },
);
await page.waitForTimeout(1000);
/* 关掉画质自动档：一边测一边切档会让读数在 585/616/646 之间跳（实测） */
await page.evaluate(() => window.__bwwAutoTune(false));

const read = () =>
  page.evaluate(() => {
    const a = window.__bwwDrawCalls();
    return { ...a, renderer: window.__bwwPerf().drawCalls };
  });

/* 对账为什么要采一串帧取最小值（P5.3 第二十片）：`renderer.info.autoReset = false`
   （city.ts：后处理连渲多趟，自动清零会让读数只剩最后一个全屏 quad），所以一帧里
   **所有** pass 都累加进 info。阴影贴图那趟（`shadowMap.autoUpdate = false`，按位移
   节流）会把全部投影体再画一遍，屏风页重画纹理那帧也会补齐——实测同一份产物上
   归因 392 撞到过 info 609（差 -217），而相邻帧只差 16。拿「某一帧」硬对账，红的是
   采样时机，不是模型漏了什么。最小值那一帧必然只有主 render，才是可比的对象。 */
const samples = [];
for (let i = 0; i < RECONCILE_SAMPLES; i += 1) {
  samples.push(await read());
  if (i < RECONCILE_SAMPLES - 1) await page.waitForTimeout(70);
}
const a1 = samples.reduce((min, s) => (s.renderer < min.renderer ? s : min));
const spread = Math.max(...samples.map((s) => s.renderer)) - Math.min(...samples.map((s) => s.renderer));
/* 确定性：**同一个 evaluate 里**连读两次必须逐位相同。这不是形式主义——旧量法
   （隐藏一个容器读 `renderer.info` 的差值）之所以被废掉，就是因为同一帧里 render
   不止一次、城民走位还会让视锥进出，差值噪声比信号大。在本机（软渲染 ~1.6fps）
   两次 `page.evaluate` 之间隔了一整帧，城民会走进画面，拿它判确定性只会假红。 */
const det = await page.evaluate(() => {
  const a = window.__bwwDrawCalls();
  const b = window.__bwwDrawCalls();
  return { a: a.total, b: b.total, trisA: a.tris, trisB: b.tris };
});

console.log(
  `归因合计 ${a1.total} 次绘制 / ${a1.tris} 三角形` +
    `（renderer.info ${a1.renderer}，${RECONCILE_SAMPLES} 帧最小值；极差 ${spread}）`,
);
const TOP = 12;
console.log(`  谁出的（前 ${TOP} 个顶层容器）：`);
for (const e of a1.entries.slice(0, TOP)) {
  const extra = e.instanced ? ` / 实例 ${e.instances}` : '';
  console.log(`    ${String(e.draws).padStart(4)}  ${e.name}（mesh ${e.meshes}${extra}）`);
}
const rest = a1.entries.slice(TOP);
if (rest.length) {
  const restDraws = rest.reduce((s, e) => s + e.draws, 0);
  console.log(`    其余 ${rest.length} 个容器合计 ${restDraws} 次`);
}

/* 三角面同表看：DC 只有 400 上下，面数却有六位数，"谁在吃面"必须跟 DC 一起摊开——
   620 株树（一份几何 × 实例数）就是靠这张表从 266k 揪出来的。 */
const byTri = [...a1.entries].sort((x, y) => y.tris - x.tris).slice(0, TOP);
console.log(`  谁在吃面（前 ${TOP} 个顶层容器，合计 ${a1.tris} 三角形）：`);
for (const e of byTri) {
  const pct = a1.tris ? ((e.tris / a1.tris) * 100).toFixed(1) : '0.0';
  const extra = e.instanced ? ` × ${e.instances} 实例` : '';
  console.log(`    ${String(Math.round(e.tris)).padStart(7)}  ${pct.padStart(5)}%  ${e.name}${extra}`);
}

const sum = a1.entries.reduce((s, e) => s + e.draws, 0);

/* 匿名容器：表里每一行都该能对上号——"下一刀砍谁"要求知道它是什么。散着挂
   （`scene.add(mesh)` 不命名）在表里就是一行 `(anon)`，26k 面的石台也能伪装成
   无关紧要的零头。这条是**硬门线**：一个都不能有。 */
const anon = a1.entries.filter((e) => e.name === '(anon)' && e.draws > 0);
const anonDraws = anon.reduce((s, e) => s + e.draws, 0);
if (anon.length) {
  console.log(`  匿名容器（${anon.length} 个，合计 ${anonDraws} 次绘制）：`);
  for (const e of anon) {
    console.log(`    ${String(e.draws).padStart(4)} 次  mesh ${e.meshes} / tri ${Math.round(e.tris)}`);
  }
}
ok(a1.culled, '按相机视锥剔除（不是把整座城都算成要画）');
ok(
  det.a === det.b && det.trisA === det.trisB,
  `同一帧连读两次读数一致（${det.a} / ${det.b}，确定性）`,
);
ok(
  Math.abs(a1.total - a1.renderer) <= RECONCILE_TOLERANCE,
  `归因与 renderer.info 对账（差 ${a1.total - a1.renderer}，容差 ${RECONCILE_TOLERANCE}）`,
);
ok(sum === a1.total, `条目之和等于总数（${sum} = ${a1.total}，表可用来下刀）`);
ok(
  anonDraws <= ANON_DRAW_CEILING,
  `匿名容器绘制合计 ${anonDraws} ≤ ${ANON_DRAW_CEILING}（散着挂的容器必须命名）`,
);
ok(a1.total <= DC_CEILING, `城中绘制数 ${a1.total} ≤ ${DC_CEILING}`);
ok(a1.tris <= TRI_CEILING, `城中三角面 ${a1.tris} ≤ ${TRI_CEILING}（预算 JSON）`);
/* 皇城是**静态**容器：读数不受城民走位与联机人数影响，比总数更适合设死线。
   P5.3 第十五片把 20 个 GLB × 6 材质跨文件合并（134 → 84），这两条钉住那次收益：
   draws 涨回 100 以上或 mesh 涨回 150 以上，都说明跨文件合批退化了（例如合批池
   被提前 flush，后到的几何逐个独立挂——实测每类材质会变成 32 个网格）。 */
const palace = a1.entries.find((e) => e.name === 'static-palace');
const PALACE_DC_CEILING = Number(process.env.PALACE_DC_CEILING || 100);
const PALACE_MESH_CEILING = Number(process.env.PALACE_MESH_CEILING || 150);
ok(
  Boolean(palace) && palace.draws <= PALACE_DC_CEILING,
  `皇城绘制数 ${palace?.draws ?? '—'} ≤ ${PALACE_DC_CEILING}（跨文件合批未退化）`,
);
ok(
  Boolean(palace) && palace.meshes <= PALACE_MESH_CEILING,
  `皇城网格数 ${palace?.meshes ?? '—'} ≤ ${PALACE_MESH_CEILING}（20 文件已跨文件合并）`,
);
/* 殿匾图集（P5.3 第廿一片）：图集生效时统计块数必须大于 0，且材质名是共享图集。
   这块匾原先各占一次绘制（约 34 次），图集 + 合批后应只留 1 次。 */
const atlas = await page.evaluate(() => window.__bwwPlaqueAtlas?.() ?? null);
ok(
  Boolean(atlas) && atlas.tiles > 0,
  `殿匾已图集化（${atlas?.tiles ?? 0} 块 / ${atlas?.width ?? 0}×${atlas?.height ?? 0}，` +
    `材质 ${atlas?.materialName ?? '—'}）`,
);
/* 人物合批（P5.3 第十六片）：**玩家身体**是最干净的样本——恒定可见、没有视锥进出、
  不随城民走位浮动。同料同组并完之后 29 → 22（眼 / 眉 / 发 / 下摆压边 / 交领各并一份），
   涨回 24 以上说明合并键退化了（例如某件换了独立材质，合不到一起）。 */
const player = a1.entries.find((e) => e.name === 'bww-avatar');
const PLAYER_DC_CEILING = Number(process.env.PLAYER_DC_CEILING || 23);
ok(
  Boolean(player) && player.draws <= PLAYER_DC_CEILING,
  `玩家身体绘制 ${player?.draws ?? '—'} ≤ ${PLAYER_DC_CEILING}（人物合批未退化）`,
);
ok(errors.length === 0, `无 pageerror（实际 ${errors.length} 条）`);

console.log(
  failures.length === 0
    ? `归因验收 全部通过（城中 ${a1.total} 次绘制，人物三类 ${a1.entries
        .filter(
          (e) =>
            e.name.startsWith('bww-npc') ||
            e.name.startsWith('bww-avatar') ||
            e.name.startsWith('bww-peer'),
        )
        .reduce((s, e) => s + e.draws, 0)} 次）`
    : `FAIL ${failures.length} 项：${failures.join(' | ')}`,
);
await browser.close();
if (failures.length > 0) process.exit(1);
