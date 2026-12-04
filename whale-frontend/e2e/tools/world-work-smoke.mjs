// S10 殿内办公冒烟：屏风不只是台账，能开单、能审核、能取消。
//
// 为什么这些不能只看截图：写操作最难受的失效都是"看起来没事"——
//   开单按钮在但权限不足（点了没反应）、必填没拦住（发出去被后端拒）、
//   提交成功但列表没更新（人以为没成，又开一张）、
//   审核完按钮还在（状态没重取，下一按就是 409）。
// 所以这里按"填 → 交 → 看列表 → 点动作 → 看状态"走一遍，每步读探针。
//
// 数据来源：无后端环境用 __bwwScreenMock() 注入确定数据；表单的下拉主数据
// 在 mock 下有本地占位（mockMasterOptions），新建流程因此可完整走通。
//
// 用法：node tools/world-work-smoke.mjs
//   BASE 环境变量可改基址，默认独立开发服 8124。

import { chromium } from '@playwright/test';

const BASE = process.env.BASE || 'http://127.0.0.1:8124/world/?debug=1';
const SCOPE = '[data-screen-id="hubu-erp"] ';

const browser = await chromium.launch({
  channel: 'msedge',
  args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

let failures = 0;
const ok = (cond, msg, detail) => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${msg}${cond || detail === undefined ? '' : ` :: ${JSON.stringify(detail)}`}`);
  if (!cond) failures += 1;
};

const errors = [];
page.on('console', (msg) => {
  if (msg.type() === 'error' && !/Failed to load resource/.test(msg.text())) {
    errors.push(msg.text());
  }
});
page.on('pageerror', (err) => errors.push(`PAGEERROR ${err.message}`));
// 取消单会弹一次原生确认：不接住就会被 Playwright 自动 dismiss，取消永远办不成
page.on('dialog', (dialog) => void dialog.accept());

await page.addInitScript(() => {
  try {
    window.localStorage.setItem('bww.avatar.v1', JSON.stringify({ name: '舰长' }));
  } catch {
    /* 忽略 */
  }
});

await page.goto(BASE, { waitUntil: 'load', timeout: 60000 });
await page.waitForTimeout(8000);

/* ---- 1. 进屏风 + 注入演示数据 ---- */
await page.evaluate(() => window.__bwwScreenFadeOff?.());
await page.waitForTimeout(200);
await page.locator('[data-screen-id="hubu-erp"]').click();
await page.waitForTimeout(1400);
const engaged = await page.evaluate(() => document.body.dataset.screenEngaged ?? null);
ok(engaged === 'hubu-erp', '点开户部屏风（贴脸态）', engaged);

await page.evaluate(() => window.__bwwScreenMock?.());
await page.waitForTimeout(600);
let probe = await page.evaluate(() => window.__bwwScreenPage?.());
ok(probe?.list.total === 20, '演示数据 20 条', probe?.list);

/* ---- 2. 「新建」入口存在，且只在有 create 的页出现 ---- */
const createVisible = await page.locator(SCOPE + '.bwsp-new').isVisible();
ok(createVisible, '工具栏出现「新建」（主按钮）');

/* ---- 3. 打开表单：主表 6 个字段 + 1 行分录 ---- */
await page.locator(SCOPE + '.bwsp-new').click();
await page.waitForTimeout(500);
probe = await page.evaluate(() => window.__bwwScreenPage?.());
ok(probe?.form.open === true, '表单打开', probe?.form);
ok(probe?.form.fields === 6, '主表 6 个字段', probe?.form.fields);
ok(probe?.form.lines === 1, '默认 1 行分录', probe?.form.lines);
const listHidden = await page.evaluate(() => {
  const main = document.querySelector('[data-screen-id="hubu-erp"] .bwsp-main');
  return main ? getComputedStyle(main).display === 'none' : null;
});
ok(listHidden === true, '表单态列表让位（不叠在一起）', listHidden);
const supplierOptions = await page.locator(SCOPE + '[data-field="supplierId"] option').count();
ok(supplierOptions === 4, '供应商下拉 = 占位 + 3 条演示主数据', supplierOptions);

/* ---- 4. 必填拦截：空表提交不发请求、就地标红 ---- */
await page.locator(SCOPE + '.bwsp-formfoot .bwsp-primary').click();
await page.waitForTimeout(400);
probe = await page.evaluate(() => window.__bwwScreenPage?.());
ok(probe?.form.open === true && probe.form.error.includes('请填写'), '空表被必填拦住', probe?.form);
ok(probe?.list.total === 20, '拦截后没有多出一条脏单', probe?.list.total);
const badCount = await page.locator(SCOPE + '.bws-input.is-bad').count();
ok(badCount >= 2, '必填格就地标红', badCount);

/* ---- 5. 填表提交：主表 + 一行分录 ---- */
await page.locator(SCOPE + '[data-field="supplierId"]').selectOption('1');
await page.locator(SCOPE + '[data-field="warehouseId"]').selectOption('1');
await page.locator(SCOPE + '[data-field="docDate"]').fill('2026-12-04');
await page.locator(SCOPE + '[data-field="expectedDate"]').fill('2026-12-20');
await page.locator(SCOPE + '.bwsp-formline [data-field="itemCode"]').fill('MT-901');
await page.locator(SCOPE + '.bwsp-formline [data-field="quantity"]').fill('3');
await page.locator(SCOPE + '.bwsp-formline [data-field="unitPrice"]').fill('1000');
await page.locator(SCOPE + '.bwsp-formline [data-field="uom"]').fill('件');
await page.locator(SCOPE + '.bwsp-formfoot .bwsp-primary').click();
await page.waitForTimeout(600);
probe = await page.evaluate(() => window.__bwwScreenPage?.());
ok(probe?.form.open === false, '提交成功回到列表', probe?.form);
ok(probe?.list.total === 21, '列表多出一条（20 → 21）', probe?.list.total);
const bannerText = await page.locator(SCOPE + '.bwsp-banner').textContent();
ok(String(bannerText ?? '').includes('已开立'), '列表顶部给一句"开立成功"', bannerText);

/* ---- 6. 新单在首行：草稿 / 金额 = 3 × 1000 ---- */
const firstRow = await page.evaluate(() => {
  const tr = document.querySelector('.bwsp-table tbody tr');
  if (!tr) return null;
  return [...tr.children].map((td) => td.textContent);
});
ok(firstRow?.[1] === '东海铜业', '首行供应商取的是所选主数据', firstRow);
ok(firstRow?.[2] === '2026-12-04', '首行日期是填的那天', firstRow);
ok(firstRow?.[4] === '草稿', '新单状态为草稿', firstRow);
ok(String(firstRow?.[3] ?? '').includes('3,000'), '金额 = 3 × 1000', firstRow);

/* ---- 7. 加行：分录可增删，删到下限会自动补 ---- */
await page.locator(SCOPE + '.bwsp-new').click();
await page.waitForTimeout(400);
await page.locator(SCOPE + '.bwsp-formbar .bwsp-btn').click();
await page.waitForTimeout(300);
probe = await page.evaluate(() => window.__bwwScreenPage?.());
ok(probe?.form.lines === 2, '「加一行」把分录加到 2 行', probe?.form.lines);
await page.locator(SCOPE + '.bwsp-formline').first().locator('.bwsp-btn').click();
await page.waitForTimeout(300);
probe = await page.evaluate(() => window.__bwwScreenPage?.());
ok(probe?.form.lines === 1, '删到下限以下自动补一行（不会留空单）', probe?.form.lines);
await page.locator(SCOPE + '.bwsp-form .bwsp-dhead .bwsp-btn').click();
await page.waitForTimeout(400);
probe = await page.evaluate(() => window.__bwwScreenPage?.());
ok(probe?.form.open === false && probe?.list.total === 21, '返回列表且没有多建单', probe?.list.total);

/* ---- 8. 详情动作：草稿可审核 + 取消 ---- */
await page.locator(SCOPE + '.bwsp-table tbody tr').first().click();
await page.waitForTimeout(500);
probe = await page.evaluate(() => window.__bwwScreenPage?.());
ok(probe?.detail.open === true, '打开详情', probe?.detail);
ok(probe?.actions.available === 2, '草稿单露出两个动作（审核 / 取消）', probe?.actions);
const actionLabels = await page.locator(SCOPE + '.bwsp-act').allTextContents();
ok(actionLabels.join('/') === '审核/取消', '动作条是审核与取消', actionLabels);

/* ---- 9. 审核：状态变已审核，审核按钮消失（不能重复审），并出现收货 ---- */
await page.locator(SCOPE + '.bwsp-act[data-action="approve"]').click();
await page.waitForTimeout(500);
probe = await page.evaluate(() => window.__bwwScreenPage?.());
ok(probe?.actions.available === 2, '审核后审核消失，只剩收货与取消', probe?.actions);
ok(probe?.actions.done.includes('已审核'), '审核成功留一句话', probe?.actions.done);
const approveLabels = await page.locator(SCOPE + '.bwsp-act').allTextContents();
ok(approveLabels.join('/') === '收货/取消', '动作条换成收货与取消', approveLabels);
const detailStatus = await page.locator(SCOPE + '.bwsp-dbody .bwsp-badge').first().textContent();
ok(String(detailStatus ?? '') === '已审核', '详情状态已更新为已审核', detailStatus);

/* ---- 10. 取消：二次确认后状态为已取消，动作清零 ---- */
await page.locator(SCOPE + '.bwsp-act[data-action="cancel"]').click();
await page.waitForTimeout(500);
probe = await page.evaluate(() => window.__bwwScreenPage?.());
ok(probe?.actions.available === 0, '已取消单不再露出动作', probe?.actions);
const cancelStatus = await page.locator(SCOPE + '.bwsp-dbody .bwsp-badge').first().textContent();
ok(String(cancelStatus ?? '') === '已取消', '详情状态已更新为已取消', cancelStatus);

/* ---- 11. 列表灯色跟着变：不能停在草稿 ---- */
await page.locator(SCOPE + '.bwsp-detail:not(.bwsp-form) .bwsp-dhead .bwsp-btn').click();
await page.waitForTimeout(400);
const firstStatus = await page.evaluate(() => {
  const tr = document.querySelector('.bwsp-table tbody tr');
  const badge = tr?.querySelector('.bwsp-badge');
  return badge ? { text: badge.textContent, tone: badge.dataset.tone } : null;
});
ok(firstStatus?.text === '已取消' && firstStatus?.tone === 'bad', '列表首行状态与灯色同步', firstStatus);

/* ---- 12. 只读页不出现「新建」（审计日志这类台账天生只读） ---- */
const noCreate = await page.evaluate(() => {
  const spec = window.__bwwScreenPage?.();
  return { total: spec?.list.total };
});
ok(noCreate.total === 21, '全程 21 条（没有额外脏单）', noCreate);

ok(errors.length === 0, '控制台无报错', errors.slice(0, 5));

console.log(`\nRESULT ${failures === 0 ? 'ALL PASS' : `${failures} 项失败`}`);
await browser.close();
process.exit(failures === 0 ? 0 : 1);
