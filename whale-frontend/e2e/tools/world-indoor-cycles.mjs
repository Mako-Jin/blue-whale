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
 * 用法（先起 preview）：`CYCLES=10 node tools/world-indoor-cycles.mjs`（默认同殿）；
 * `ROTATE=1` 走五殿轮换，验"每座殿都能进能出、资产不爆"，**不验泄漏**（理由见下）。</p>
 */
import { chromium } from '@playwright/test';

const BASE = (process.env.BASE || 'http://127.0.0.1:8125/world/') + '?debug=1&guest=1&weather=clear';
const CYCLES = Number(process.env.CYCLES || 10);
/**
 * 默认只走同一座殿——这是验泄漏的唯一正确姿势。
 *
 * <p>几何数在不同殿之间**本来就有差**（陈设道具数量不同：兵部 35 个可绘、户部/数枢 41 个），
 * 混着走读到的是"殿 A 比殿 B 多几个几何"，不是泄漏。`ROTATE=1` 保留多殿轮换，
 * 但它只验"每座殿都能进能出、资产不爆"，末段持平那条判据在轮换下没有意义，会跳过。</p>
 */
const ROTATE = process.env.ROTATE === '1';
const HALLS = ROTATE
  ? ['shushu-hall', 'cangshu-hall', 'guanxing-stage', 'libu-hall', 'bingbu-hall']
  : ['shushu-hall'];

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
 *   ① 末段持平：最后 `TAIL` 行**逐位相同**——无界增长一定在这里现形；
 *   ② 总量不离谱：末值相对基线不超过 1.1 倍——防"每次多一点点"的慢漏。
 *
 * 判据①原来是"末 6 行极差 ≤2"，会在两种情况下假红，2026-12-08 两种都撞到了：
 *   · **轮换多殿**：各殿陈设道具数本来就不同（兵部 35、数枢 41 个可绘），
 *     混着走读到的是"殿 A 比殿 B 多几个几何"，不是泄漏——这也是本文件里
 *     `SAME=1` 那段注释早就写明的事，只是判据没跟着分模式；
 *   · **一次延迟创建**：本轮实测同一殿跑到第 5 次出殿时几何 752 → 774（+22）之后
 *     再也不动，恰好落在末 6 行内就被判成"没回稳"。
 * 改判"末 3 行逐位相同"：既放过"跳一次就平"，又比极差更严（要求逐位相等，
 * 每次 +1 的慢漏照样红）。真想确认平台期，跑大一点：`CYCLES=10 SAME=1`。
 */
const TAIL = Math.min(3, rows.length);
const tail = rows.slice(-TAIL);
const base = rows[2];
const last = rows[rows.length - 1];
const failures = [];
const steady = (key) => {
  const values = tail.map((r) => r[key]);
  if (new Set(values).size > 1) {
    failures.push(`${key} 末 ${TAIL} 次仍在变（${values.join(' → ')}）`);
  }
};
if (!ROTATE) {
  /* 轮换模式下末几行必然跨殿，逐位相同的判据只会假红，直接跳过（见 HALLS 上方注释） */
  steady('geometries');
  steady('textures');
  steady('programs');
  steady('drawables');
} else {
  /* 轮换模式改验"每座殿的资产都在合理区间"：陈设齐了才进得去，缺料会偏小，泄漏会偏大 */
  for (const r of rows) {
    /* 注意别用 includes('进殿')：起点那行的字是"未进殿"，也含这两个字 */
    if (!/^第 \d+ 次进殿/.test(r.stage)) continue;
    if (r.hall < 5 * 1024 * 1024 || r.hall > 8 * 1024 * 1024) {
      failures.push(`${r.stage} 资产 ${(r.hall / 1024 / 1024).toFixed(2)}MB 不在 5–8MB`);
    }
  }
}
if (last.hall > base.hall * 1.1) {
  failures.push(`殿内资产 ${(base.hall / 1024 / 1024).toFixed(2)} → ${(last.hall / 1024 / 1024).toFixed(2)}MB`);
}

if (failures.length > 0) {
  console.error(
    `FAIL ${ROTATE ? `轮换 ${CYCLES} 次` : `进出 ${CYCLES} 次没有回稳`}：${failures.join(' | ')}`,
  );
  process.exitCode = 1;
} else if (ROTATE) {
  console.log(`PASS 轮换 ${CYCLES} 次：每座殿都能进能出，资产都在 5–8MB`);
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
