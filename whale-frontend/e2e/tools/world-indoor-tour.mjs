/**
 * 殿内巡检（P5.6 测试补齐）：布局 / 过渡 / 显存回归。
 *
 * <p>`world-indoor-smoke.mjs` 验的是「进出殿这条主链路通不通」（类名、剔除、出画、
 * 数据厅开合）。三件事它管不到，而这三件事坏了都不会报错：</p>
 *
 * <ol>
 *   <li><b>布局</b>：殿门槛目录（`__bwwHalls()`）是「进哪座殿」的唯一真源。重复的
 *       nodeKey、跑到城外的站位、屏风登记漏一行——症状分别是「有一座殿进不去」
 *       「按 Enter 传送到墙里」「进了户部屏风写着兵部」。这些在单殿走查里永远看不出来；</li>
 *   <li><b>过渡</b>：`busy` 的前半段（遮罩升到黑）与后半段（遮罩落下）共用同一个标记。
 *       写错的话表现为「进殿瞬间还能再进一次」，人能看见、测试看不见——所以按
 *       **四拍**读时序（起手 / 半程 / 收尾 / 重复调用），并在过渡中确认主循环没停；</li>
 *   <li><b>显存回归</b>：进出殿会重画匾额贴图、搬屏风、建厅。少放一张旧贴图或旧几何，
 *       症状是「来回切几次之后越来越卡」——只在真页面上反复进出并读渲染器计数才能抓到
 *       （`rendererGeometries` / `rendererTextures` 是 GPU 侧存活对象的直接读数）。</li>
 * </ol>
 *
 * <p>打法：预热一轮（第一轮要把厅建起来、贴图首次上传，计数本来就会涨），
 * 之后每轮进出**换一座殿**，读数不得再涨。</p>
 *
 * <p>用法（先起 preview）：`node tools/world-indoor-tour.mjs`；
 * 抽样殿数 `HALLS=5`、往返轮次 `CYCLES=3`。</p>
 */
import { chromium } from '@playwright/test';

const BASE =
  (process.env.BASE || 'http://127.0.0.1:8125/world/') + '?debug=1&guest=1&weather=clear';
const SAMPLE = Number(process.env.HALLS || 5);
const CYCLES = Number(process.env.CYCLES || 3);

const failures = [];
let asserted = 0;
const ok = (cond, msg) => {
  asserted += 1;
  if (!cond) failures.push(msg);
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${msg}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** 遮罩两拍各 420ms（`FADE_MS`），另留 200ms 余量给一帧的软渲染耗时 */
const HALF_MS = 420;
const SETTLE_MS = HALF_MS * 2 + 400;

const browser = await chromium.launch({
  // 本机默认用系统 Edge；CI 里没有 Edge，传 PW_CHANNEL=chromium 走 Playwright 自带内核
  channel: process.env.PW_CHANNEL || 'msedge',
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));

await page.addInitScript(() => {
  localStorage.setItem(
    'bww.avatar.v1',
    JSON.stringify({ name: '巡检', robe: '#3f8fce', beard: false }),
  );
});

await page.goto(BASE, { waitUntil: 'load' });

const indoor = () => page.evaluate(() => window.__bwwIndoor?.() ?? null);
const frames = () => page.evaluate(() => window.__bwwPerf?.().frames ?? 0);
/** 渲染器侧存活对象：GPU 几何 / 贴图 / 着色器程序，泄漏的直接读数 */
const gpu = () =>
  page.evaluate(() => {
    const b = window.__bwwBudget?.() ?? {};
    return {
      geometries: b.rendererGeometries ?? 0,
      textures: b.rendererTextures ?? 0,
      programs: b.programs ?? 0,
      bytes: b.totalBytes ?? 0,
    };
  });

/** 进殿并在同一帧读时序：`enterHall` 里 busy 是同步置位的，隔一拍读会被定时器抢先 */
const enterProbe = (nodeKey) =>
  page.evaluate((key) => {
    const started = window.__bwwEnterHall?.(key) ?? false;
    const now = window.__bwwIndoor?.() ?? {};
    return { started, active: Boolean(now.active), busy: Boolean(now.busy), nodeKey: now.nodeKey };
  }, nodeKey);

/* ---------------- 0. 场景就绪 ---------------- */
let ready = false;
for (let i = 0; i < 15; i++) {
  await sleep(1000);
  ready = await page.evaluate(() => {
    const halls = window.__bwwHalls?.();
    return Boolean(window.__bwwScene && halls && halls.length > 0);
  });
  if (ready) break;
}
ok(ready, '3D 城加载完成（殿门槛目录非空）');
ok(errs.length === 0, `加载期无 pageerror（实际 ${errs.length} 条）`);
if (!ready) {
  await browser.close();
  console.log('FAIL  页面未就绪，后续断言无法执行');
  process.exit(1);
}

/* ---------------- 1. 布局：殿门槛目录 ---------------- */
const halls = await page.evaluate(() => window.__bwwHalls());
console.log(`殿门槛 ${halls.length} 座，其中有屏风 ${halls.filter((h) => h.screenId).length} 座`);
const keys = halls.map((h) => h.nodeKey);
const dupes = keys.filter((k, i) => keys.indexOf(k) !== i);
ok(keys.length >= 20, `殿门槛数量 ${keys.length} 座（首期必进 24 座的口径，容忍配殿增减）`);
ok(dupes.length === 0, `nodeKey 无重复（重复则有一座殿永远进不去：${dupes.join(',') || '无'}）`);
const outside = halls.filter((h) => Math.abs(h.x) > 140 || Math.abs(h.z) > 140);
ok(
  outside.length === 0,
  `殿门槛全在城内（|x|,|z| ≤ 140；出界 ${outside.map((h) => h.nodeKey).join(',') || '无'}）`,
);
const withScreen = halls.filter((h) => h.screenId);
const withoutScreen = halls.filter((h) => !h.screenId);
ok(withScreen.length >= 15, `登记了业务屏风的殿 ${withScreen.length} 座（≥15）`);
ok(
  withoutScreen.length > 0,
  `存在不挂屏风的殿 ${withoutScreen.length} 座（典籍阁这类，登记表不该"每殿都有"）`,
);

/* ---------------- 2. 过渡时序（第一次进殿，顺带把厅建起来） ---------------- */
const first = halls[0].nodeKey;
const framesBeforeEnter = await frames();
const t0 = await enterProbe(first);
ok(t0.started === true, `__bwwEnterHall('${first}') 返回 true`);
ok(t0.busy === true && t0.active === false, `起手：busy 先置位、active 还没翻（${JSON.stringify(t0)}）`);

await sleep(HALF_MS + 200);
const t1 = await indoor();
ok(t1.active === true, `半程：遮罩落下后 active 已翻（nodeKey=${t1.nodeKey}）`);
ok(t1.busy === true, `半程：busy 仍在（收尾前不该放开 Enter）`);
ok(t1.nodeKey === first, `半程：进的就是点的那一座（${t1.nodeKey}）`);

await sleep(SETTLE_MS);
const t2 = await indoor();
ok(t2.busy === false && t2.active === true, `收尾：busy 放开了，人还在殿内（${JSON.stringify(t2)}）`);
const framesAfterEnter = await frames();
ok(
  framesAfterEnter > framesBeforeEnter,
  `进殿全程主循环没停（帧 ${framesBeforeEnter} → ${framesAfterEnter}；遮罩是 CSS，不挡帧）`,
);

/* 重复调用被吞掉：同一拍里再点另一座殿，落点不该变 */
const second = halls[Math.min(1, halls.length - 1)].nodeKey;
await page.evaluate(() => {
  window.__bwwExitHall?.();
  window.__bwwExitHall?.(); // 连点两次：第二下应被 busy 拦住
});
await sleep(SETTLE_MS);
const t3 = await indoor();
ok(t3.active === false && t3.busy === false, `出殿收尾干净（${JSON.stringify(t3)}）`);

/* 过渡中被打断的重复入殿：进 A 之后立刻点 B，落点必须仍是 A */
await page.evaluate((key) => {
  window.__bwwEnterHall?.(key);
  window.__bwwEnterHall?.(key);
}, first);
await sleep(SETTLE_MS);
const t4 = await indoor();
ok(t4.active === true && t4.nodeKey === first, `连点两次仍只进一次（nodeKey=${t4.nodeKey}）`);
await page.evaluate((key) => {
  window.__bwwEnterHall?.(key);
}, second);
await sleep(SETTLE_MS);
const t5 = await indoor();
ok(
  t5.nodeKey === first,
  `过渡外再点另一座才切换（期望仍是 ${first}，实际 ${t5.nodeKey}）`,
);
await page.evaluate(() => window.__bwwExitHall?.());
await sleep(SETTLE_MS);

/* ---------------- 3. 逐殿巡检：布局落到真页面上 ---------------- */
const picks = [];
for (let i = 0; i < Math.min(SAMPLE, halls.length); i++) {
  picks.push(halls[Math.floor((i * halls.length) / Math.min(SAMPLE, halls.length))]);
}
/* 抽样必然要覆盖到「有屏风」与「没屏风」两侧，否则漏测的那侧就是盲区 */
if (!picks.some((h) => h.screenId) && withScreen.length) picks[picks.length - 1] = withScreen[0];
if (!picks.some((h) => !h.screenId) && withoutScreen.length) {
  picks[picks.length - 1] = withoutScreen[0];
}

for (const hall of picks) {
  await enterProbe(hall.nodeKey);
  await sleep(SETTLE_MS);
  const now = await indoor();
  ok(now.active === true && now.nodeKey === hall.nodeKey, `入殿 ${hall.nodeKey}（得到 ${now.nodeKey}）`);
  ok(
    Math.abs(now.player.y - 400) < 1,
    `殿内落点在厅那一层（y=${now.player.y}，期望 ≈400）`,
  );
  if (hall.screenId) {
    ok(now.screenId === hall.screenId, `屏风跟随入殿：期望 ${hall.screenId}，实际 ${now.screenId}`);
    const d = now.screenDetail;
    /* 两条口径坑（都量过错一次）：
       ① 完全显示时 `el.style.opacity` 是**空串**（`setDistanceFade` 里 `v === 1 ? '' : v`，
          空串等于 CSS 默认 1）。按 `Number(opacity) > 0` 判会把它读成 0，于是"屏风明明
          在画面正中央"却报不可见；
       ② `dataset.face` 只在**真翻过面**时才写（`setFace` 状态没变就提前返回），所以
          从没翻过的屏风是 `null`，等价于正面。该断言的是"不能是背面"，不是"必须是 front"。 */
    const op = d?.opacity === '' ? 1 : Number(d?.opacity || 0);
    const rect = d?.rect ?? { x: 0, y: 0, w: 0, h: 0 };
    const inView = rect.w > 0 && rect.h > 0 && rect.x < 1280 && rect.y < 800 && rect.x + rect.w > 0;
    const centered = Math.abs(rect.x + rect.w / 2 - 640) < 480;
    ok(
      Boolean(d) && d.display !== 'none' && op > 0 && inView && centered && d.face !== 'back',
      `屏风在画面内且正面朝向（rect ${rect.x},${rect.y} ${rect.w}×${rect.h}，opacity=${JSON.stringify(d?.opacity)}，face=${d?.face ?? 'null(从未翻面)'}）`,
    );
  } else {
    ok(now.screenId === null, `无屏风的殿不该搬来屏风（实际 ${now.screenId}）`);
  }
  ok(errs.length === 0, `殿 ${hall.nodeKey} 内无 pageerror（实际 ${errs.length} 条）`);
  await page.evaluate(() => window.__bwwExitHall?.());
  await sleep(SETTLE_MS);
  const back = await indoor();
  ok(back.active === false && back.busy === false, `出殿 ${hall.nodeKey} 收尾干净`);
}

/* ---------------- 4. 显存回归：预热一轮后，换殿往返不再涨 ---------------- */
await page.evaluate(() => window.__bwwExitHall?.());
await sleep(SETTLE_MS);
const warm = await gpu();
console.log('预热后渲染器计数', JSON.stringify(warm));

let last = null;
for (let i = 0; i < CYCLES; i++) {
  const hall = halls[(i + 2) % halls.length];
  await enterProbe(hall.nodeKey);
  await sleep(SETTLE_MS);
  await page.evaluate(() => window.__bwwExitHall?.());
  await sleep(SETTLE_MS);
  const now = await gpu();
  console.log(`第 ${i + 1} 轮（${hall.nodeKey}）`, JSON.stringify(now));
  last = now;
}

/* **必须拿最后一轮跟预热比，不能拿第一轮**：每轮稳定 +1 的泄漏，用"第一轮 vs 预热"
   看是 +1，正好落在容差里，等于白测。这条是负向验证（故意去掉
   `interior.present` 里的 `plaqueTex?.dispose()`）抓出来的——当时 3 轮
   89 → 90 → 91 → 92 一路涨，而断言仍然报绿。 */
const grow = {
  geometries: last.geometries - warm.geometries,
  textures: last.textures - warm.textures,
  programs: last.programs - warm.programs,
};
const signed = (v) => (v >= 0 ? `+${v}` : String(v));
console.log(`预热 → 第 ${CYCLES} 轮：几何 ${signed(grow.geometries)} / 贴图 ${signed(grow.textures)} / 程序 ${signed(grow.programs)}`);
/* 阈值取"一两件"：真泄漏是每轮 +N，一次性的新档（换殿首次出现的材质）可能 +1 */
ok(
  grow.geometries <= 2,
  `${CYCLES} 轮换殿往返后 GPU 几何不增长（${signed(grow.geometries)}，上限 +2）`,
);
ok(grow.textures <= 1, `${CYCLES} 轮换殿往返后 GPU 贴图不增长（${signed(grow.textures)}，上限 +1）`);
ok(grow.programs <= 1, `${CYCLES} 轮换殿往返后着色器程序不增长（${signed(grow.programs)}，上限 +1）`);

/* 回城后城市侧必须还在（内存没涨不代表画面回来了） */
const back = await page.evaluate(() => {
  const perf = window.__bwwPerf?.() ?? {};
  const scope = window.__bwwDebug?.().renderScope ?? { hidden: 0 };
  return { dc: perf.drawCalls ?? 0, hidden: scope.hidden ?? 0 };
});
ok(back.dc > 200 && back.hidden === 0, `巡检结束回城：DC ${back.dc}、剔除残留 ${back.hidden}`);
ok(errs.length === 0, `全程无 pageerror（实际 ${errs.length} 条）`);
if (errs.length) errs.slice(0, 3).forEach((e) => console.log(`  ! ${e}`));

await browser.close();

/* 零断言保护：一条都没跑成也必须是红的，否则「没测」会被当成「过」 */
if (asserted === 0) {
  console.log('FAIL  断言条数为 0（脚本未实际执行）');
  process.exit(1);
}
if (failures.length) {
  console.log(`\n${failures.length} 项失败`);
  failures.forEach((f) => console.log(`  - ${f}`));
  process.exit(1);
}
console.log(`\n全部通过（${asserted} 项断言）`);
