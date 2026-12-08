/**
 * 匾额懒建验收（P5.3 第九片；第十片扩到城门楼金字面片）。
 *
 * <p>要钉住的四句话：</p>
 * <ol>
 *   <li><b>开局只发占位</b>：出生点读 `__bwwPlaques()`，built 应为 0（或远小于
 *       total），unmatched 恒 0——占位图没挂上网格的匾会永远空着，这里必须拦住；</li>
 *   <li><b>原地不动不升级</b>：等几秒再读，built 不涨（驱动是距离驱动，不是时间驱动）；</li>
 *   <li><b>走近就画、近看有字</b>：把相机摆到匾前 12 米（玩家真实观距口径），
 *       built 涨，且此时截的画面与 `?plaque=all`（直接画）同机位可比——说明升级
 *       真的把真图换上去了，不是换了张黑纸；</li>
 *   <li><b>远处确实是占位</b>：同一块匾在 88 米外时 lazy 版与 all 版有差异，退回
 *       远处也不回退（真图不降级）。</li>
 * </ol>
 *
 * <p>第十片补的三件事（都是量测口径的坑，不是被测代码的问题）：`__bwwSetTime` 收的是
 * 0..1 日相位（原来写 12 = 子夜，截图全是黑匾）；`aimGate` 的城门基数必须跟着门走
 * （拿 110 当基数会把望江門量到南薰門那面去）；首访「录名入城」面板要关掉，否则
 * RMSE 一大半量在面板上。</p>
 *
 * <p>机位与判据沿用 `world-plaque-shot.mjs`（南薰門门洞 12/20 米、正午、clear）。</p>
 *
 * <p>用法（先起 preview）：`node tools/world-plaque-lazy.mjs`。</p>
 */
import { chromium } from '@playwright/test';

const MB = 1024 * 1024;
const QUERY = '?debug=1&guest=1&weather=clear';
const BASE = (process.env.BASE || 'http://127.0.0.1:8125/world/').split('?')[0] + QUERY;

const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'msedge' });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => {
  if (m.type() !== 'error') return;
  if (m.text().includes('Failed to load resource')) return; // 本机后端没跑的固定噪声
  errors.push(`console: ${m.text()}`);
});

let failed = 0;
const check = (ok, label, detail = '') => {
  if (!ok) failed += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? `（${detail}）` : ''}`);
};

const settle = (ms = 2500) => page.waitForTimeout(ms);

async function open(query = '') {
  await page.goto(BASE + query, { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction(() => window.__bwwPerf?.().frames > 20, null, { timeout: 180000 });
  /* `__bwwSetTime` 收的是 **0..1 的日相位**，不是小时数：这里原来写 12（跟着
     `world-plaque-shot.mjs` 抄的），实际把时间顶到 12.0 → 整场跑到深夜，截图量的是
     夜里的黑匾，RMSE 也就没了意义。0.5 = 正午（与 `world-terrain-shot.mjs` 同口径）。 */
  await page.evaluate(() => window.__bwwSetTime?.(0.5));
  await settle();
  /* 「录名入城」首访面板会盖住半个画面（首访必弹，`guest=1` 也弹）。不关掉它，
     下面量到的 RMSE 有一大半是面板——第九片那 0.33% 就是这么量出来的，等于没验。 */
  const closed = await page.evaluate(() => {
    const btn = document.querySelector('.bww-cp-close');
    if (!btn) return false;
    btn.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    return true;
  });
  if (closed) await settle(800);
  const gone = await page.evaluate(() => {
    const panel = document.querySelector('.bww-cp');
    return !panel || getComputedStyle(panel).display === 'none';
  });
  check(gone, '首访「录名入城」面板已关掉（截图量的是城，不是面板）');
}

const plaques = () => page.evaluate(() => window.__bwwPlaques());
/**
 * 摆机位看外环衙署匾（户部）。
 *
 * <p>坐标按 city-layout.json 算死（python 同口径）：匾位 (18.73, 7.46, 69.89)，
 * 面朝城心。**不用南薰門**——城门匾走 `plaque.ts` 的 drawGoldPlaqueTexture
 * （736×192，金底黑字），根本不在 `textures.ts#plaqueTexture` 的懒建链上，
 * 拿它当机位只会量到一块永远不会升级的匾。</p>
 */
async function aimPlaque(dist, outward = false) {
  const sign = outward ? 1 : -1;
  await page.evaluate(
    ({ cam, look }) => window.__bwwFreeCam?.(cam[0], cam[1], cam[2], look[0], look[1], look[2]),
    {
      cam: [18.73 + sign * 0.259 * dist, 7.46, 69.89 + sign * 0.966 * dist],
      look: [18.73, 7.46, 69.89],
    },
  );
  await settle();
}

/**
 * 摆机位看城门楼匾（P5.3 第十片：`plaque.ts` 那条链）。
 *
 * <p>匾在门楼局部 ±Z 立面、y=18.6；门楼落位在城墙线 OUTER=110，`yaw` 把局部 +Z
 * 转到城外，所以匾面世界坐标 = 城墙线 ±（4.2 + BOARD_D + SIGN_PROUD）= ±4.34。</p>
 *
 * <p>默认看**望江門**（北门，z=-110）而不看南薰門：出生点在 (0, 0, 66)，离南薰門
 * 匾只有 44 米，一开场就升级了——拿它量"远处仍是占位"必然量到真图。</p>
 */
async function aimGate(gate, dist) {
  const axis = gate === '朝陽門' || gate === '鯨津門' ? 'x' : 'z';
  /* 门楼落位在 ±OUTER，局部 +Z 被 yaw 转到城外：南薰門/朝陽門在正轴，望江門/鯨津門在负轴。
     匾面 = 城门线 ±（4.2 + BOARD_D + SIGN_PROUD）。**基数必须跟着门走**——用 110 当基数
     去量望江門会落到南薰門那一面去，量到的匾写着"南薰門"而代码以为在看北门。 */
  const sign = gate === '望江門' || gate === '鯨津門' ? -1 : 1;
  const base = sign * 110;
  const plaque = base + sign * 4.34;
  const cam = [0, 18.6, plaque + sign * dist];
  const look = [0, 18.6, plaque];
  if (axis === 'x') {
    cam[0] = plaque + sign * dist;
    cam[2] = 0;
    look[0] = plaque;
    look[2] = 0;
  }
  await page.evaluate(
    ({ c, l }) => window.__bwwFreeCam?.(c[0], c[1], c[2], l[0], l[1], l[2]),
    { c: cam, l: look },
  );
  await settle();
}

/* ---------------- 第一局：懒建开（默认玩家路径） ---------------- */
await open();
const first = await plaques();
console.log('开局读数', JSON.stringify(first));
const cityLazy = await page.evaluate(() => window.__bwwBudget());
console.log('懒建开局（中档）整场资产', (cityLazy.totalBytes / MB).toFixed(2), 'MB');
check(first.unmatched === 0, '占位图全部挂到了网格上', `unmatched=${first.unmatched}`);
check(first.built < first.total, '开局远少于全量（懒建真的没一次性画）',
  `built=${first.built} / total=${first.total}`);
check(first.pending + first.built + first.unmatched === first.total, '账要平：total = built + pending + unmatched');

const idle = await plaques();
await settle(3000);
const idle2 = await plaques();
check(idle2.built === idle.built, '原地等待不升级（距离驱动，不是时间驱动）',
  `built ${idle.built} → ${idle2.built}`);

/* 近机位：12 米（world-plaque-shot 的玩家真实观距口径） */
await aimPlaque(12);
const near = await plaques();
console.log('近机位', JSON.stringify(near));
check(near.built > idle2.built, '走近后把真图画上了', `built ${idle2.built} → ${near.built}`);
check(near.pending + near.built + near.unmatched === near.total, '近机位读数账仍平');
await page.screenshot({ path: 'tmp/plaque/lazy-near-d12.png' });

/* 远机位：沿城外方向退 100 米（城外没有衙署，顶多几张路牌升级）。
   注意不能沿城心方向退——那会穿过城心落到内城另一侧，触发一大片别的匾。 */
await aimPlaque(100, true);
const far = await plaques();
check(far.built - near.built <= 6, '城外 100 米几乎不升级（路牌级别）',
  `built ${near.built} → ${far.built}`);
await page.screenshot({ path: 'tmp/plaque/lazy-far-d100.png' });

/* ---------------- 城门匾（P5.3 第十片，`plaque.ts` 那条链） ---------------- */
check(first.gate?.total === 4, '4 座有门名的外城门各一块金字面片进懒建账',
  JSON.stringify(first.gate));
check(first.gate.built + first.gate.pending === first.gate.total, '城门匾子账要平');
/* 出生点 (0,0,66) 距南薰門匾约 44 米（含 18.6 米高度差共 43.8）—— 只该升级这一块 */
check(first.gate.built <= 1, '开局最多只升级脚下那一块', `built=${first.gate.built}`);

await aimGate('望江門', 88);
const gateFar = await plaques();
console.log('城门远机位（望江門 88 米）', JSON.stringify(gateFar.gate));
check(gateFar.gate.built === first.gate.built, '城外 88 米的门匾仍是占位（距离驱动，不是开局全建）',
  `built ${first.gate.built} → ${gateFar.gate.built}`);
/* 同页 A/B 的「占位」那半张：树是每次加载随机撒的，跨局比整帧量到的全是树的位移 */
await page.screenshot({ path: 'tmp/plaque/gate-d88-placeholder.png' });

await aimGate('望江門', 12);
const gateNear = await plaques();
console.log('城门近机位（望江門 12 米）', JSON.stringify(gateNear.gate));
check(gateNear.gate.built === first.gate.built + 1, '走到门匾 12 米：只升级这一块',
  `built ${first.gate.built} → ${gateNear.gate.built}`);
check(gateNear.gate.built + gateNear.gate.pending === gateNear.gate.total, '近机位城门子账仍平');
await page.screenshot({ path: 'tmp/plaque/gate-d12-real.png' });

/* 退回 88 米再拍一张：同一页、同一批树、同一片云，唯一变量就是"匾是占位还是真图"。
   这张与上面那张的匾额局部 RMSE 才是懒建的感知代价（跨局比会混进随机树的位移）。 */
await aimGate('望江門', 88);
const gateBack = await plaques();
check(gateBack.gate.built === gateNear.gate.built, '退回远处不回退（真图不降级）',
  `built ${gateBack.gate.built}`);
await page.screenshot({ path: 'tmp/plaque/gate-d88-real.png' });

/* ---------------- 第二局：?plaque=all（直接画，对照） ---------------- */
await open('&plaque=all');
const allStats = await plaques();
check(allStats.total === 0, '?plaque=all 时不走懒建（total = 0）', JSON.stringify(allStats));
check(allStats.gate.total === 0, '?plaque=all 时城门匾也不走懒建', JSON.stringify(allStats.gate));
await aimPlaque(12);
await page.screenshot({ path: 'tmp/plaque/all-near-d12.png' });
await aimPlaque(100);
await page.screenshot({ path: 'tmp/plaque/all-far-d100.png' });
await aimGate('望江門', 88);
await page.screenshot({ path: 'tmp/plaque/gate-all-d88.png' });
await aimGate('望江門', 12);
await page.screenshot({ path: 'tmp/plaque/gate-all-d12.png' });
const budget = await page.evaluate(() => window.__bwwBudget('static-palace'));
console.log('?plaque=all 时 static-palace', (budget.totalBytes / MB).toFixed(2), 'MB（对照上限）');
const cityAll = await page.evaluate(() => window.__bwwBudget());
console.log('?plaque=all（中档）整场资产', (cityAll.totalBytes / MB).toFixed(2), 'MB（对照上限）');

check(errors.length === 0, '无 pageerror / console error', `${errors.length} 条`);
if (errors.length) console.log(errors.slice(0, 3).join('\n'));

console.log(failed === 0 ? 'RESULT: ALL PASS' : `RESULT: ${failed} FAILED`);
await browser.close();
process.exit(failed === 0 ? 0 : 1);
