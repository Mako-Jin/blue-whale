/**
 * 数据厅懒建验收（P5.3 第八片）。
 *
 * <p>要钉住的是三句话，缺一句这条优化就不成立：</p>
 * <ol>
 *   <li><b>没进厅就没建</b>：加载完、站在城里时 `bww-datahall` 这个组根本不在场景里，
 *       整场资产里也读不到它那几兆；</li>
 *   <li><b>进厅照建、照画</b>：按 E 之后组出现、资产涨回、面板有内容（不是空厅）；</li>
 *   <li><b>省下的量对得上</b>：进厅后整场涨的那些字节，基本就是未建时少的那些。</li>
 * </ol>
 *
 * <p>第 3 句是这条优化的"账要平"：只断言"变轻了"，很容易把别的模块顺手删掉也算成业绩。</p>
 *
 * <p>前置：`vite preview --port 8125`。用法：`node tools/world-hall-lazy.mjs`；
 * 低画质档另跑 `TEX=0.5`（厅内面板按 0.75 出图，量会小一档）。</p>
 */
import { chromium } from '@playwright/test';

const TEX = process.env.TEX ? `&tex=${process.env.TEX}` : '';
const BASE =
  (process.env.BASE || 'http://127.0.0.1:8125/world/') +
  `?debug=1&guest=1&weather=clear${TEX}`;
const MB = 1024 * 1024;

const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'msedge' });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => {
  if (m.type() !== 'error') return;
  /* 后端没跑时 8 路只读接口全是 404，这是本机环境的固定噪声，不是厅的问题 */
  const text = m.text();
  if (text.includes('Failed to load resource')) return;
  errors.push(`console: ${text}`);
});

let failed = 0;
function check(ok, label, detail = '') {
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? `（${detail}）` : ''}`);
}

await page.goto(BASE, { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => window.__bwwPerf?.().frames > 20, null, { timeout: 180000 });

const before = await page.evaluate(() => {
  const hall = window.__bwwDataHall();
  const assets = window.__bwwAssets(undefined, 400);
  return {
    hall,
    totalBytes: assets.totalBytes,
    hallOwners: assets.byOwner.filter((o) => o.owner.includes('bww-datahall')),
  };
});

check(before.hall.hallBuilt === false, '未进厅时数据厅没建', `hallBuilt=${before.hall.hallBuilt}`);
check(before.hallOwners.length === 0, '整场资产里读不到 bww-datahall',
  `条目 ${before.hallOwners.length}`);
check(before.hall.hallPending >= 1, '建城时的快照进了重放队列',
  `pending=${before.hall.hallPending}`);

/* 进厅：走真实入口（与玩家按 E 同一条路），不直接调 createDataHall */
await page.evaluate(() => window.__bwwHallOpen(0));
await page.waitForFunction(() => window.__bwwDataHall?.().active === true, null, { timeout: 120000 });
await page.waitForTimeout(1200);

const after = await page.evaluate(() => {
  const hall = window.__bwwDataHall();
  const all = window.__bwwAssets(undefined, 400);
  const scope = window.__bwwAssets('bww-datahall', 20);
  return {
    hall,
    totalBytes: all.totalBytes,
    scopeBytes: scope.totalBytes,
    scopeItems: scope.items.length,
    face: window.__bwwHallFace?.('kpi', 0)?.length ?? 0,
  };
});

check(after.hall.hallBuilt === true, '进厅后厅建出来了');
check(after.hall.hallBuildMs > 0, '记录了建造成本', `${after.hall.hallBuildMs}ms`);
check(after.hall.hallPending === 0, '重放队列已清空', `pending=${after.hall.hallPending}`);
check(after.scopeItems > 0 && after.scopeBytes > 2 * MB,
  '厅内资产真的存在', `${(after.scopeBytes / MB).toFixed(2)}MB / ${after.scopeItems} 项`);
check(after.face > 4000, 'KPI 卡画出来了（不是空厅）', `${after.face} bytes`);

/* 账要平：进厅涨的字节 ≈ 厅自己的体量（差额来自建筑群几何重算等零碎，放宽 15%） */
const grew = after.totalBytes - before.totalBytes;
const ratio = after.scopeBytes > 0 ? grew / after.scopeBytes : 0;
check(ratio > 0.85 && ratio < 1.15, '整场涨幅与厅自身体量对得上',
  `涨 ${(grew / MB).toFixed(2)}MB / 厅 ${(after.scopeBytes / MB).toFixed(2)}MB = ${ratio.toFixed(2)}`);

check(errors.length === 0, '无 pageerror / console error', `${errors.length} 条`);
if (errors.length) console.log(errors.slice(0, 3).join('\n'));

console.log(`\n读数 未建 ${(before.totalBytes / MB).toFixed(2)}MB → 进厅 ${(after.totalBytes / MB).toFixed(2)}MB` +
  `（厅 ${(after.scopeBytes / MB).toFixed(2)}MB，建造 ${after.hall.hallBuildMs}ms）`);
console.log(failed === 0 ? 'RESULT: ALL PASS' : `RESULT: ${failed} FAILED`);
await browser.close();
process.exit(failed === 0 ? 0 : 1);
