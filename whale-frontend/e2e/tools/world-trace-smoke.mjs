// S13 批次追溯冒烟：点开一批料，能看到它从哪来、去了哪、还剩多少。
//
// 为什么单独一支：批次台账只回答"还有多少"，不回答"这批料是谁送来的、领到哪张
// 工单上去了"。追溯页把同一批料的流水按入库/出库两向摆开，三件事必须同时成立：
//   1) 两段表都在，且"没有出库"与"读不到流水"画成两句不同的话；
//   2) 入库合计 − 出库合计 = 可用数量（三个数各自独立就没法对账）；
//   3) 收进来的货，追溯里立刻有一条入库流水，单号与本批次的入库单号一致。
//
// 数据来源：无后端环境用 __bwwScreenMock() 注入；追溯读的是同一份演示流水。
//
// 用法：node tools/world-trace-smoke.mjs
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

/* 读详情：九宫格字段 + 两段流水表。一次取回，省得反复 evaluate。 */
const readDetail = () =>
  page.evaluate(() => {
    const root = document.querySelector('[data-screen-id="hubu-erp"]');
    if (!root) return null;
    const field = (label) => {
      const dts = [...root.querySelectorAll('.bwsp-kv dt')];
      const dt = dts.find((el) => el.textContent === label);
      return dt?.nextElementSibling?.textContent ?? null;
    };
    const sections = [...root.querySelectorAll('.bwsp-lines')].map((wrap) => ({
      flat: wrap.classList.contains('is-flat'),
      innerScroll: wrap.scrollHeight > wrap.clientHeight + 1,
      heads: [...wrap.querySelectorAll('thead th')].map((th) => th.textContent),
      rows: [...wrap.querySelectorAll('tbody tr')].map((tr) =>
        [...tr.children].map((td) => td.textContent),
      ),
      empty: wrap.parentElement?.querySelector('.bwsp-empty')?.textContent ?? null,
    }));
    return {
      title: root.querySelector('.bwsp-dhead .bwsp-dtitle')?.textContent ?? '',
      batchNo: field('批次号'),
      available: field('可用数量'),
      receiptNo: field('入库单号'),
      sections,
      emptyTexts: [...root.querySelectorAll('.bwsp-empty')].map((el) => el.textContent),
      text: root.querySelector('.bwsp-dbody')?.innerText ?? '',
    };
  });

const backToList = async () => {
  await page.locator(SCOPE + '.bwsp-detail:not(.bwsp-form) .bwsp-dhead .bwsp-btn').click();
  await page.waitForTimeout(400);
};

const openBatchRow = async (index) => {
  await page
    .locator(SCOPE + '.bwsp-table tbody tr')
    .nth(index)
    .click();
  await page.waitForTimeout(700);
};

const num = (text) => Number(String(text ?? '').replace(/,/g, ''));

await page.goto(BASE, { waitUntil: 'load', timeout: 60000 });
await page.waitForTimeout(8000);

/* ---- 1. 进户部屏风 + 注入演示数据 ---- */
await page.evaluate(() => window.__bwwScreenFadeOff?.());
await page.waitForTimeout(200);
await page.locator('[data-screen-id="hubu-erp"]').click();
await page.waitForTimeout(1400);
await page.evaluate(() => window.__bwwScreenMock?.());
await page.waitForTimeout(700);

let probe = await page.evaluate(() => window.__bwwScreenPage?.());
ok(probe?.mocked === true, '演示数据已注入', probe?.mocked);

await page.locator(`${SCOPE}.bwsp-tab[data-tab-key="stock-batches"]`).click();
await page.waitForTimeout(600);
probe = await page.evaluate(() => window.__bwwScreenPage?.());
ok(probe?.list.total === 8, '批次台账 8 条演示数据', probe?.list);

/* ---- 2. 原封未动的批次：出库段说"还没出库"，不是"没有记录" ---- */
await openBatchRow(0);
probe = await page.evaluate(() => window.__bwwScreenPage?.());
ok(probe?.detail.open === true, '点开批次详情', probe?.detail);
ok(
  JSON.stringify(probe?.detail.sections) ===
    JSON.stringify([
      { source: 'inbound', rows: 1 },
      { source: 'outbound', rows: 0 },
      { source: 'issues', rows: 0 },
    ]),
  '追溯三段：入库 1 条、出库 0 条、领用 0 条',
  probe?.detail.sections,
);

let view = await readDetail();
ok(view?.title === view?.batchNo && String(view?.batchNo ?? '').length > 0, '详情标题是批次号', {
  title: view?.title,
  batchNo: view?.batchNo,
});
ok(
  (view?.emptyTexts ?? []).some((text) => String(text).includes('原封未动')),
  '出库空态说「这批料原封未动」而不是「没有记录」',
  view?.emptyTexts,
);
await backToList();

/* ---- 3. 动过的批次：入库减出库必须等于可用数量 ---- */
await openBatchRow(1);
view = await readDetail();
ok(view?.sections?.length === 3, '三段流水表都画出来了', view?.sections?.length);
ok(
  view?.sections?.[0]?.rows?.length === 1 &&
    view?.sections?.[1]?.rows?.length === 1 &&
    view?.sections?.[2]?.rows?.length === 1,
  '被领过料的批次：入库 1 条、出库 1 条、领用 1 条',
  view?.sections?.map((s) => s.rows?.length),
);
ok(
  view?.sections?.[1]?.heads?.join('/') === '单号/去向/数量/发生时间',
  '出库段表头（去向而不是来源）',
  view?.sections?.[1]?.heads,
);
ok(
  view?.sections?.[0]?.heads?.join('/') === '单号/来源/数量/发生时间',
  '入库段表头',
  view?.sections?.[0]?.heads,
);
ok(
  view?.sections?.[2]?.heads?.join('/') === '领料单/工单/工序/数量/领用时间',
  '第三段是领用到工单（领料单 / 工单 / 工序）',
  view?.sections?.[2]?.heads,
);

const inboundQty = num(view?.sections?.[0]?.rows?.[0]?.[2]);
const outboundQty = num(view?.sections?.[1]?.rows?.[0]?.[2]);
const available = num(view?.available);
ok(inboundQty > 0 && outboundQty > 0, '两向数量都落了值', { inboundQty, outboundQty });
ok(
  Math.abs(inboundQty - outboundQty - available) < 1e-6,
  '入库 − 出库 = 可用数量（三个数算得回来）',
  { inboundQty, outboundQty, available },
);

/* 两段表都不内滚：内滚叠外滚时，鼠轮落在哪段就滚哪段，翻不到底 */
ok(
  view?.sections?.every((section) => section.flat && !section.innerScroll),
  '各段表都不内滚（交给详情区统一滚）',
  view?.sections?.map((s) => ({ flat: s.flat, inner: s.innerScroll })),
);

/* 第三段的领料单号必须与"出库去向"那条流水同一个号：两段各演一份，
   追溯就只是两张好看的假表 */
const outboundDocNo = String(view?.sections?.[1]?.rows?.[0]?.[0] ?? '');
const issueDocNo = String(view?.sections?.[2]?.rows?.[0]?.[0] ?? '');
ok(
  issueDocNo.length > 0 && issueDocNo === outboundDocNo,
  '领料单号与出库流水单号一致（同一条出库）',
  { outboundDocNo, issueDocNo },
);
ok(
  /^WO-\d{6}-\d{4}$/.test(String(view?.sections?.[2]?.rows?.[0]?.[1] ?? '')),
  '领用段第二列是能对回工单的工单号',
  view?.sections?.[2]?.rows?.[0],
);

/* 来源码必须译成中文：屏风上给仓库看的是"采购收货/生产领料"，不是 GOODS_RECEIPT */
ok(
  String(view?.text ?? '').includes('采购收货') && String(view?.text ?? '').includes('生产领料'),
  '两向来源译成中文（采购收货 / 生产领料）',
  String(view?.text ?? '').slice(0, 160),
);
ok(
  !/GOODS_RECEIPT|PRODUCTION_ISSUE/.test(String(view?.text ?? '')),
  '不露原始来源码',
  String(view?.text ?? '').slice(0, 160),
);
await backToList();

/* ---- 4. 收一批新货：追溯里立刻有一条入库流水，单号与本批次一致 ---- */
await page.locator(`${SCOPE}.bwsp-tab[data-tab-key="purchase-orders"]`).click();
await page.waitForTimeout(500);
await page
  .locator(SCOPE + '.bwsp-table tbody tr')
  .nth(1)
  .click();
await page.waitForTimeout(500);
await page.locator(SCOPE + '.bwsp-act[data-action="receive"]').click();
await page.waitForTimeout(600);

const line = page.locator(SCOPE + '.bwsp-formline').first();
await line.locator('[data-field="quantity"]').fill('7');
await line.locator('[data-field="batchNo"]').fill('B-TRACE-01');
await page.locator(SCOPE + '.bwsp-formfoot .bwsp-primary').click();
await page.waitForTimeout(800);
probe = await page.evaluate(() => window.__bwwScreenPage?.());
ok(probe?.form.open === false, '收货提交成功', probe?.form);
await backToList();

await page.locator(`${SCOPE}.bwsp-tab[data-tab-key="stock-batches"]`).click();
await page.waitForTimeout(600);
await openBatchRow(0);
probe = await page.evaluate(() => window.__bwwScreenPage?.());
view = await readDetail();
ok(view?.batchNo === 'B-TRACE-01', '新收的批次排在最前', view?.batchNo);
ok(
  JSON.stringify(probe?.detail.sections) ===
    JSON.stringify([
      { source: 'inbound', rows: 1 },
      { source: 'outbound', rows: 0 },
      { source: 'issues', rows: 0 },
    ]),
  '刚收的货：入库 1 条、出库 0 条、领用 0 条',
  probe?.detail.sections,
);
const traceDocNo = String(view?.sections?.[0]?.rows?.[0]?.[0] ?? '');
ok(/^GR-/.test(traceDocNo), '入库流水挂在收货单号上（GR-…）', traceDocNo);
ok(traceDocNo === String(view?.receiptNo ?? ''), '流水单号与本批次的入库单号一致', {
  traceDocNo,
  receiptNo: view?.receiptNo,
});
ok(
  num(view?.sections?.[0]?.rows?.[0]?.[2]) === 7 && num(view?.available) === 7,
  '入库 7、可用 7（刚收没动过）',
  { inbound: view?.sections?.[0]?.rows?.[0]?.[2], available: view?.available },
);

/* ---- 5. 同一批次再收一次：数量累加，流水多一条（两次收货两次入库） ---- */
await backToList();
await page.locator(`${SCOPE}.bwsp-tab[data-tab-key="purchase-orders"]`).click();
await page.waitForTimeout(500);
await page
  .locator(SCOPE + '.bwsp-table tbody tr')
  .nth(1)
  .click();
await page.waitForTimeout(500);
await page.locator(SCOPE + '.bwsp-act[data-action="receive"]').click();
await page.waitForTimeout(600);
const line2 = page.locator(SCOPE + '.bwsp-formline').first();
await line2.locator('[data-field="quantity"]').fill('3');
await line2.locator('[data-field="batchNo"]').fill('B-TRACE-01');
await page.locator(SCOPE + '.bwsp-formfoot .bwsp-primary').click();
await page.waitForTimeout(800);
await backToList();
await page.locator(`${SCOPE}.bwsp-tab[data-tab-key="stock-batches"]`).click();
await page.waitForTimeout(600);
await openBatchRow(0);
view = await readDetail();
ok(num(view?.available) === 10, '同一批次再收 3：可用累加到 10', view?.available);
const inboundSum = (view?.sections?.[0]?.rows ?? []).reduce((sum, row) => sum + num(row[2]), 0);
ok(
  (view?.sections?.[0]?.rows?.length ?? 0) === 2 && inboundSum === 10,
  '两次收货在流水里是两条，合计 10',
  view?.sections?.[0]?.rows,
);

ok(errors.length === 0, '控制台无报错', errors.slice(0, 5));

console.log(`\nRESULT ${failures === 0 ? 'ALL PASS' : `${failures} 项失败`}`);
await browser.close();
process.exit(failures === 0 ? 0 : 1);
