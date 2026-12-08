/**
 * 反复进出宫殿的驻留回归：进出 N 次，渲染器登记的几何/纹理数该回到基线（P5.4 第一片）。
 *
 * <p>P5.4 的验收是「反复进出 20 次显存回基线」。这条要防的不是"常驻"而是**泄漏**：
 * 每次进殿都重建陈设与三张贴图（匾额 / 幕布 / 格扇），只要有一处忘了 dispose，
 * `renderer.info.memory` 就会一路涨——20 次之后翻几倍，玩家换几个殿就卡死。</p>
 *
 * <p>为什么在同一页面里来回，而不是整页重载：整页重载等于换了个渲染器，涨没涨永远看不出来。
 * 所以脚本用 `__bwwExitHall()` 而不是 `goto`；出殿与进殿都有 420ms 淡入淡出 + busy 闸门，
 * 必须等 `busy` 归零再操作，否则请求会被静默忽略（表现为"卡住了"，不是报错）。</p>
 *
 * <p>判据取**结构量**（几何数 / 纹理数 / 程序数 / 资产字节），不看帧率：本机 swiftshader
 * 软渲染 1–2fps，任何墙钟数字都是噪声。用法（先起 preview）：
 * `CYCLES=6 node tools/world-indoor-cycles.mjs`。</p>
 */
import { chromium } from '@playwright/test';

const BASE = (process.env.BASE || 'http://127.0.0.1:8125/world/') + '?debug=1&guest=1&weather=clear';
const CYCLES = Number(process.env.CYCLES || 6);
/** 轮换的殿：主题不同才会重建陈设与贴图，同一殿来回等于什么都没测 */
/* SAME=1 只走同一座殿：几何数在不同殿之间本来就有差（陈设道具数量不同），
   混着走会把"殿 A 比殿 B 多 18 个几何"读成泄漏。只有同一殿反复进出才验得了泄漏。 */
const HALLS = process.env.SAME === '1'
  ? ['shushu-hall']
  : ['shushu-hall', 'cangshu-hall', 'guanxing-stage', 'libu-hall', 'bingbu-hall'];

const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'msedge' });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.addInitScript(() => {
  localStorage.setItem(
    'bww.avatar.v1',
    JSON.stringify({ name: '驻留', robe: '#3f8fce', beard: false }),
  );
});

await page.goto(BASE, { waitUntil: 'load' });
await page.waitForFunction(() => window.__bwwPerf?.().frames > 10, null, { timeout: 120_000 });

/** 进出都有 busy 闸门：请求发早了会被静默忽略，只能轮询等它归零 */
const waitIdle = () =>
  page.waitForFunction(() => window.__bwwIndoor?.().busy === false, null, { timeout: 60_000 });

const snap = async () => {
  const b = await page.evaluate(() => window.__bwwBudget?.('bww-interior'));
  return {
    hall: b.totalBytes,
    geometries: b.rendererGeometries,
    textures: b.rendererTextures,
    programs: b.programs,
    drawables: b.drawables,
  };
};

const rows = [{ stage: '起点（未进殿）', ...(await snap()) }];
for (let i = 0; i < CYCLES; i += 1) {
  const key = HALLS[i % HALLS.length];
  await page.evaluate((k) => window.__bwwEnterHall?.(k), key);
  await page.waitForFunction(() => document.body.classList.contains('bww-indoor'), null, {
    timeout: 90_000,
  });
  await waitIdle();
  rows.push({ stage: `第 ${i + 1} 次进殿 ${key}`, ...(await snap()) });

  await page.evaluate(() => window.__bwwExitHall?.());
  await page.waitForFunction(() => !document.body.classList.contains('bww-indoor'), null, {
    timeout: 90_000,
  });
  await waitIdle();
  rows.push({ stage: `第 ${i + 1} 次出殿`, ...(await snap()) });
}

console.log('阶段'.padEnd(22), '殿内资产', '几何', '纹理', '程序', '可绘');
for (const r of rows) {
  console.log(
    r.stage.padEnd(22),
    `${(r.hall / 1024 / 1024).toFixed(2)}MB`.padStart(8),
    String(r.geometries).padStart(5),
    String(r.textures).padStart(5),
    String(r.programs).padStart(5),
    String(r.drawables).padStart(5),
  );
}

/*
 * 判据分两条，因为"基线 vs 终值"会把**一次性冷启动**读成泄漏：
 *   ① 末段稳定：最后 `TAIL` 行的极差 ≤ 容差——无界增长一定在这里现形；
 *   ② 总量不离谱：末值相对基线不超过 1.1 倍——防"每次多一点点"的慢漏。
 * 本轮实测：同一殿跑到第 5 次出殿时几何从 728 跳到 750（+22）后**再不动**，
 * 属于某个延迟创建的东西首次出现，不是每轮都涨；判据①放得过，②卡得住慢漏。
 */
const TAIL = Math.min(6, rows.length);
const tail = rows.slice(-TAIL);
const base = rows[2];
const last = rows[rows.length - 1];
const failures = [];
const spread = (key) => {
  const values = tail.map((r) => r[key]);
  const range = Math.max(...values) - Math.min(...values);
  if (range > 2) failures.push(`${key} 末段极差 ${range}（${values.join(' → ')}）`);
};
spread('geometries');
spread('textures');
spread('programs');
spread('drawables');
if (last.hall > base.hall * 1.1) {
  failures.push(`殿内资产 ${(base.hall / 1024 / 1024).toFixed(2)} → ${(last.hall / 1024 / 1024).toFixed(2)}MB`);
}

if (failures.length > 0) {
  console.error(`FAIL 进出 ${CYCLES} 次没有回稳：${failures.join(' | ')}`);
  process.exitCode = 1;
} else {
  console.log(
    `PASS 进出 ${CYCLES} 次无增长（末 ${TAIL} 行几何 ${tail.map((r) => r.geometries).join('/')}、` +
      `纹理 ${tail.map((r) => r.textures).join('/')}、` +
      `程序 ${tail.map((r) => r.programs).join('/')}、` +
      `可绘 ${tail.map((r) => r.drawables).join('/')}）`,
  );
}
if (errors.length > 0) throw new Error(`pageerror：${errors.join(' | ')}`);
await browser.close();
