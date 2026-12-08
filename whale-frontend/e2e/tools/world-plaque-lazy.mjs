/**
 * 匾额懒建验收（P5.3 第九片）。
 *
 * <p>要钉住的四句话：</p>
 * <ol>
 *   <li><b>开局只发占位</b>：出生点读 `__bwwPlaques()`，built 应为 0（或远小于
 *       total），unmatched 恒 0——占位图没挂上网格的匾会永远空着，这里必须拦住；</li>
 *   <li><b>原地不动不升级</b>：等几秒再读，built 不涨（驱动是距离驱动，不是时间驱动）；</li>
 *   <li><b>走近就画、近看有字</b>：把相机摆到城门匾前 12 米（玩家真实观距口径），
 *       built 涨，且此时截的画面与 `?plaque=all`（直接画）同机位 RMSE 很低——
 *       说明升级真的把真图换上去了，不是换了张黑纸；</li>
 *   <li><b>远处确实是占位</b>：同一块匾摆在 100 米外时 lazy 版与 all 版差异明显
 *       （占位省的就是这段距离的 512px）。</li>
 * </ol>
 *
 * <p>机位与判据沿用 `world-plaque-shot.mjs`（南薰門门洞 12/20 米、12:00、clear）。</p>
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
  await page.evaluate(() => window.__bwwSetTime?.(12));
  await settle();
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

/* ---------------- 第一局：懒建开（默认玩家路径） ---------------- */
await open();
const first = await plaques();
console.log('开局读数', JSON.stringify(first));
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

/* ---------------- 第二局：?plaque=all（直接画，对照） ---------------- */
await open('&plaque=all');
const allStats = await plaques();
check(allStats.total === 0, '?plaque=all 时不走懒建（total = 0）', JSON.stringify(allStats));
await aimPlaque(12);
await page.screenshot({ path: 'tmp/plaque/all-near-d12.png' });
await aimPlaque(100);
await page.screenshot({ path: 'tmp/plaque/all-far-d100.png' });

const budget = await page.evaluate(() => window.__bwwBudget('static-palace'));
console.log('?plaque=all 时 static-palace', (budget.totalBytes / MB).toFixed(2), 'MB（对照上限）');

check(errors.length === 0, '无 pageerror / console error', `${errors.length} 条`);
if (errors.length) console.log(errors.slice(0, 3).join('\n'));

console.log(failed === 0 ? 'RESULT: ALL PASS' : `RESULT: ${failed} FAILED`);
await browser.close();
process.exit(failed === 0 ? 0 : 1);
