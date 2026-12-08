// S12 批次冒烟：收货填的批次三列，以及"收完能在批次台账里查到"这条闭环。
//
// 为什么单独一支：批次是"填了也看不出对不对"的典型——三列都在分录里，
// 而分录是单据带出来的 12 行，哪一行填反了、哪一行没填，只有提交那一刻才知道。
// 这支用例钉三件事：
//   1) 三列确实在分录上，且只有"批次号/生产/效期"可填（行号物料待收仍是只读）；
//   2) 效期早于生产日期在发请求前就被拦下（后端 BATCH_INVALID 的口径）；
//   3) 填了批次收货之后，切到库存批次页能查到这一条——否则"批次"只是个输入框。
//
// 数据来源：无后端环境用 __bwwScreenMock() 注入；台账页读的是同一份演示数组。
//
// 用法：node tools/world-batch-smoke.mjs
//   BASE 环境变量可改基址，默认独立开发服 8124。

import { chromium } from '@playwright/test';

const BASE = process.env.BASE || 'http://127.0.0.1:8125/world/?debug=1&guest=1';
const SCOPE = '[data-screen-id="hubu-erp"] ';

const browser = await chromium.launch({
  channel: 'msedge',
  args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

let failures = 0;
const ok = (cond, msg, detail) => {
  console.log(
    `${cond ? 'PASS' : 'FAIL'}  ${msg}${cond || detail === undefined ? '' : ` :: ${JSON.stringify(detail)}`}`,
  );
  if (!cond) failures += 1;
};

const errors = [];
page.on('console', (msg) => {
  if (msg.type() === 'error' && !/Failed to load resource/.test(msg.text())) {
    errors.push(msg.text());
  }
});
page.on('pageerror', (err) => errors.push(`PAGEERROR ${err.message}`));
page.on('dialog', (dialog) => void dialog.accept());

await page.addInitScript(() => {
  try {
    window.localStorage.setItem('bww.avatar.v1', JSON.stringify({ name: '舰长' }));
  } catch {
    /* 忽略 */
  }
});

/* 本地今天的 YYYY-MM-DD：效期用得上，`toISOString()` 在东八区凌晨会差一天 */
const localToday = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate(),
  ).padStart(2, '0')}`;
};
const offsetDay = (days) => {
  const d = new Date(Date.now() + days * 86400000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate(),
  ).padStart(2, '0')}`;
};

await page.goto(BASE, { waitUntil: 'load', timeout: 60000 });
await page.waitForTimeout(8000);

/* ---- 1. 户部屏风：两页（采购订单 / 库存批次） ---- */
await page.evaluate(() => window.__bwwScreenFadeOff?.());
await page.waitForTimeout(200);
await page.locator('[data-screen-id="hubu-erp"]').click();
await page.waitForTimeout(1400);
await page.evaluate(() => window.__bwwScreenMock?.());
await page.waitForTimeout(700);

let probe = await page.evaluate(() => window.__bwwScreenPage?.());
const tabLabels = (probe?.tabs ?? []).map((tab) => tab.label ?? tab);
ok(tabLabels.join('/') === '采购订单/库存批次', '户部两页：采购订单 → 库存批次', probe?.tabs);

/* ---- 2. 库存批次台账：种子 8 条，过期那条的效期标红 ---- */
await page.locator(`${SCOPE}.bwsp-tab[data-tab-key="stock-batches"]`).click();
await page.waitForTimeout(600);
probe = await page.evaluate(() => window.__bwwScreenPage?.());
ok(probe?.list.total === 8, '批次台账 8 条演示数据', probe?.list);

const batchHead = await page.locator(SCOPE + '.bwsp-table thead th').allTextContents();
ok(
  batchHead.join('/') === '批次号/物料/生产日期/有效期至/可用数量/入库单号',
  '批次表头六列',
  batchHead,
);

const expired = await page.evaluate(() => {
  const cells = [...document.querySelectorAll('[data-screen-id="hubu-erp"] .bwsp-table tbody td')];
  return cells.filter((td) => td.dataset.tone === 'bad').map((td) => td.textContent);
});
ok(expired.length === 1, '只有已过期那一行标红', expired);
ok(String(expired[0] ?? '') < localToday(), '标红的是早于今天的效期', expired);

/* 按钮是 `hidden` 收起来的，不是从 DOM 里删掉：按可见性判，不能按 textContent 判 */
const newVisible = await page.locator(SCOPE + '.bwsp-new').isVisible();
ok(!newVisible, '批次台账没有「新建」（批次只能由入库动作产生）', newVisible);

/* 批次详情：来源码译成中文，不是 GOODS_RECEIPT */
await page
  .locator(SCOPE + '.bwsp-table tbody tr')
  .first()
  .click();
await page.waitForTimeout(500);
const detailText = await page.locator(SCOPE + '.bwsp-dbody').innerText();
ok(detailText.includes('采购收货'), '详情把来源码译成「采购收货」', detailText.slice(0, 120));
ok(!/GOODS_RECEIPT/.test(detailText), '详情不露原始状态码', detailText.slice(0, 120));
await page.locator(SCOPE + '.bwsp-detail:not(.bwsp-form) .bwsp-dhead .bwsp-btn').click();
await page.waitForTimeout(400);

/* 列表上标红的过期批次，点开以后不该变回普通黑字：同一批货两处一个红一个黑，
   人会以为其中一处是缓存没刷新 */
await page.locator(SCOPE + '.bwsp-table tbody tr:has(td[data-tone="bad"])').click();
await page.waitForTimeout(500);
const expiredDetail = await page.evaluate(() => {
  const dd = [...document.querySelectorAll('[data-screen-id="hubu-erp"] .bwsp-kv dd')].find(
    (el) => el.dataset.tone === 'bad',
  );
  return dd ? dd.textContent : null;
});
ok(
  String(expiredDetail ?? '') === expired[0],
  '详情里的过期效期同样标红（与列表同一行）',
  { expiredDetail, list: expired },
);
await page.locator(SCOPE + '.bwsp-detail:not(.bwsp-form) .bwsp-dhead .bwsp-btn').click();
await page.waitForTimeout(400);

/* ---- 3. 收货表单：批次三列可填，参照列仍只读 ---- */
await page.locator(`${SCOPE}.bwsp-tab[data-tab-key="purchase-orders"]`).click();
await page.waitForTimeout(500);
await page
  .locator(SCOPE + '.bwsp-table tbody tr')
  .nth(1)
  .click();
await page.waitForTimeout(500);
await page.locator(SCOPE + '.bwsp-act[data-action="receive"]').click();
await page.waitForTimeout(600);

probe = await page.evaluate(() => window.__bwwScreenPage?.());
ok(probe?.form.open === true, '打开收货表单', probe?.form);

const heads = await page.locator(SCOPE + '.bwsp-formtable thead th').allTextContents();
ok(
  heads.join('/') === '行号/物料编码/物料/待收/本次收货/批次号/生产日期/有效期至',
  '分录表头带批次三列',
  heads,
);

const first = page.locator(SCOPE + '.bwsp-formline').first();
const editable = await first.evaluate((tr) =>
  [
    'lineNo',
    'itemCode',
    'itemName',
    'remaining',
    'quantity',
    'batchNo',
    'productionDate',
    'expiryDate',
  ].map((key) => {
    const el = tr.querySelector(`[data-field="${key}"]`);
    return { key, readOnly: el ? el.readOnly === true : null };
  }),
);
ok(
  editable
    .filter((item) => ['lineNo', 'itemCode', 'itemName', 'remaining'].includes(item.key))
    .every((item) => item.readOnly === true),
  '行号/物料/待收只读',
  editable,
);
ok(
  editable
    .filter((item) => ['quantity', 'batchNo', 'productionDate', 'expiryDate'].includes(item.key))
    .every((item) => item.readOnly === false),
  '本次收货与批次三列可填',
  editable,
);

/* ---- 4. 效期早于生产日期：提交前拦住，且说清是哪条规矩 ---- */
await first.locator('[data-field="batchNo"]').fill('B-E2E-01');
await first.locator('[data-field="productionDate"]').fill(offsetDay(-10));
await first.locator('[data-field="expiryDate"]').fill(offsetDay(-60));
await page.locator(SCOPE + '.bwsp-formfoot .bwsp-primary').click();
await page.waitForTimeout(400);
probe = await page.evaluate(() => window.__bwwScreenPage?.());
ok(probe?.form.open === true, '效期填反：表单不关', probe?.form);
ok(
  String(probe?.form.error ?? '') === '有效期不能早于生产日期',
  '提示是「有效期不能早于生产日期」',
  probe?.form.error,
);

/* ---- 5. 改对以后再交：回单据，批次登记进台账 ---- */
await first.locator('[data-field="expiryDate"]').fill(offsetDay(200));
await page.locator(SCOPE + '.bwsp-formfoot .bwsp-primary').click();
await page.waitForTimeout(700);
probe = await page.evaluate(() => window.__bwwScreenPage?.());
ok(probe?.form.open === false, '改对后提交，表单关闭', probe?.form);
ok(probe?.detail.open === true, '回到这张单', probe?.detail);

await page.locator(SCOPE + '.bwsp-detail:not(.bwsp-form) .bwsp-dhead .bwsp-btn').click();
await page.waitForTimeout(400);
await page.locator(`${SCOPE}.bwsp-tab[data-tab-key="stock-batches"]`).click();
await page.waitForTimeout(600);
probe = await page.evaluate(() => window.__bwwScreenPage?.());
ok(probe?.list.total === 9, '批次台账多了一条', probe?.list);

const firstBatch = await page.evaluate(() => {
  const tr = document.querySelector('[data-screen-id="hubu-erp"] .bwsp-table tbody tr');
  return tr ? [...tr.children].map((td) => td.textContent) : null;
});
ok(firstBatch?.[0] === 'B-E2E-01', '新批次排在最前（批次号 B-E2E-01）', firstBatch);
ok(firstBatch?.[2] === offsetDay(-10), '生产日期按填的落', firstBatch);
ok(firstBatch?.[3] === offsetDay(200), '效期按填的落', firstBatch);
ok(firstBatch?.[4] === '4', '可用数量 = 本次收货量', firstBatch);
ok(/^GR-/.test(String(firstBatch?.[5] ?? '')), '来源是入库单号（GR-…）而不是采购单号', firstBatch);

/* ---- 6. 不填批次也能收：批次台账不因"没填"多出一条 ---- */
await page.locator(`${SCOPE}.bwsp-tab[data-tab-key="purchase-orders"]`).click();
await page.waitForTimeout(500);
await page
  .locator(SCOPE + '.bwsp-table tbody tr')
  .nth(2)
  .click();
await page.waitForTimeout(500);
await page.locator(SCOPE + '.bwsp-act[data-action="receive"]').click();
await page.waitForTimeout(600);
await page
  .locator(SCOPE + '.bwsp-formline')
  .first()
  .locator('[data-field="quantity"]')
  .fill('1');
await page.locator(SCOPE + '.bwsp-formfoot .bwsp-primary').click();
await page.waitForTimeout(700);
probe = await page.evaluate(() => window.__bwwScreenPage?.());
ok(probe?.form.open === false, '不填批次照样能收货', probe?.form);
await page.locator(SCOPE + '.bwsp-detail:not(.bwsp-form) .bwsp-dhead .bwsp-btn').click();
await page.waitForTimeout(400);
await page.locator(`${SCOPE}.bwsp-tab[data-tab-key="stock-batches"]`).click();
await page.waitForTimeout(600);
probe = await page.evaluate(() => window.__bwwScreenPage?.());
ok(probe?.list.total === 9, '不填批次就不登记批次（台账仍是 9 条）', probe?.list);

ok(errors.length === 0, '控制台无报错', errors.slice(0, 5));

console.log(`\nRESULT ${failures === 0 ? 'ALL PASS' : `${failures} 项失败`}`);
await browser.close();
process.exit(failures === 0 ? 0 : 1);
