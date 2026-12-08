/**
 * 资产构成报表（P5.3 第五片）：把「这 80 多兆是谁在占」打成一张表。
 *
 * <p>`world-load-budget.mjs` 给的是四条读数 + 前 8 名，判"有没有超标"够用，
 * 判"下一刀砍谁"不够：砍掉最大的一项之后，第 9 名会顶上来，而大家往往不知道
 * 剩下的部分是同一批小图撑起来的还是又有一块巨石。这支脚本读 `__bwwAssets()`
 * 的全量清单，按**归属**聚合打表——"谁的几何 + 贴图合起来多少"，才是能落刀的粒度。</p>
 *
 * <p>用法（先起 preview）：`node tools/world-asset-report.mjs`；
 * 殿内加 `SCOPE=bww-interior`；表格行数 `LIMIT=60`；纹理档 `TEX=0.5`（低画质档省多少）。</p>
 */
import { chromium } from '@playwright/test';

/* `TEX` 拿来切纹理档（1 / 0.75 / 0.5）：本机是 mid 档，默认纹理不缩放，
   要比"低画质档省多少"必须显式覆盖 */
const TEX = process.env.TEX ? `&tex=${process.env.TEX}` : '';
const BASE =
  (process.env.BASE || 'http://127.0.0.1:8125/world/') + `?debug=1&guest=1&weather=clear${TEX}`;
const SCOPE = process.env.SCOPE || '';
const LIMIT = Number(process.env.LIMIT || 40);

const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'msedge' });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));

await page.addInitScript(() => {
  localStorage.setItem(
    'bww.avatar.v1',
    JSON.stringify({ name: '资产', robe: '#3f8fce', beard: false }),
  );
});

await page.goto(BASE, { waitUntil: 'load' });
await page.waitForFunction(() => window.__bwwPerf?.().frames > 40, null, { timeout: 120_000 });

const report = await page.evaluate(
  ([scope, limit]) => window.__bwwAssets(scope || undefined, limit),
  [SCOPE, LIMIT],
);

const mb = (bytes) => `${(bytes / 1024 / 1024).toFixed(2)}MB`;
const kb = (bytes) => `${(bytes / 1024).toFixed(1)}KB`;
const size = (bytes) => (bytes >= 1024 * 1024 ? mb(bytes) : kb(bytes));
const pct = (bytes) => `${((100 * bytes) / report.totalBytes).toFixed(1)}%`;

console.log(`范围：${SCOPE || '整场'}   合计 ${mb(report.totalBytes)}`);
console.log(
  `分项：几何 ${mb(report.byKind.geometry)} / 纹理 ${mb(report.byKind.texture)}` +
    ` / 实例矩阵 ${mb(report.byKind.instances)}`,
);
console.log(`\n按归属（前 ${Math.min(report.byOwner.length, LIMIT)} 行，共 ${report.byOwner.length} 个归属）：`);
for (const row of report.byOwner.slice(0, LIMIT)) {
  console.log(`  ${mb(row.bytes).padStart(9)} ${pct(row.bytes).padStart(6)}  ${String(row.items).padStart(3)} 项  ${row.owner}`);
}
console.log(`\n按单项（前 ${Math.min(report.items.length, LIMIT)} 项）：`);
for (const row of report.items.slice(0, LIMIT)) {
  console.log(`  ${size(row.bytes).padStart(9)}  ${row.kind.padEnd(9)} ${row.label}`);
}

if (errors.length > 0) throw new Error(`pageerror：${errors.join(' | ')}`);
await browser.close();
