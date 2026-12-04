// S11 工部办公冒烟（第二步）：工序任务 → 报工 → 报工台账。
//
// 为什么单开一条：S10.3 那条只验到"工单能顺着状态机推到关闭"——那是**改状态**，
// 不是干活。真正要证明的是三件事：
//   ① 一张工单能拆成工序（拆工序 → 工序任务页真的多出三行）；
//   ② 产量记在**工序**上，不是记在工单上（报工要 taskId，累计数落在那一行）；
//   ③ 报工记录与任务的累计数对得上（同一笔量在两个页面上是同一个数）。
//
// 另外验两条业务规则，它们都是"单字段看着都合法、合起来不合法"的类型：
//   · 合格 + 不良 = 报工数量，且报工数量必须 > 0（全填 0 要被拦）；
//   · 任务没报过工不能完工（后端 `complete()` 会拒），按钮等到有产量才出现。
//
// 数据来源：无后端环境用 __bwwScreenMock() 注入工单/工序/报工三份互相对得上的数据。
//
// 用法：node tools/world-taskreport-smoke.mjs
//   BASE 环境变量可改基址，默认独立开发服 8124。

import { chromium } from '@playwright/test';

const BASE = process.env.BASE || 'http://127.0.0.1:8124/world/?debug=1';
const SCOPE = '[data-screen-id="gongbu"] ';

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
// 完工、暂停、报废都带二次确认：不接住就会被自动 dismiss，动作永远办不成
page.on('dialog', (dialog) => void dialog.accept());

await page.addInitScript(() => {
  try {
    window.localStorage.setItem('bww.avatar.v1', JSON.stringify({ name: '舰长' }));
  } catch {
    /* 忽略 */
  }
});

const probe = () => page.evaluate(() => window.__bwwScreenPage('gongbu'));

/** 详情页底部动作条上有哪些动作（data-action），顺序即渲染顺序 */
const actionKeys = () =>
  page.$$eval(`${SCOPE}.bwsp-dbody .bwsp-act`, (els) => els.map((el) => el.dataset.action ?? ''));

/** 详情页里状态徽标的文字 */
const detailBadge = () =>
  page.evaluate((scope) => {
    const el = document.querySelector(`${scope}.bwsp-dbody .bwsp-badge`);
    return el ? (el.textContent ?? '').trim() : '';
  }, SCOPE);

/** 详情键值对：dt 文字 → dd 文字 */
const detailKv = () =>
  page.evaluate((scope) => {
    const grid = document.querySelector(`${scope}.bwsp-dbody .bwsp-kv`);
    if (!grid) return {};
    const out = {};
    const keys = [...grid.querySelectorAll('dt')];
    const values = [...grid.querySelectorAll('dd')];
    keys.forEach((el, index) => {
      out[(el.textContent ?? '').trim()] = (values[index]?.textContent ?? '').trim();
    });
    return out;
  }, SCOPE);

/** 列表某一行（0 起）的单元格文字 */
const rowCells = (index = 0) =>
  page.evaluate(
    ({ scope, at }) => {
      const tr = document.querySelectorAll(`${scope}.bwsp-table tbody tr`)[at];
      return tr ? [...tr.querySelectorAll('td')].map((td) => (td.textContent ?? '').trim()) : null;
    },
    { scope: SCOPE, at: index },
  );

const clickAction = async (key) => {
  await page.locator(`${SCOPE}.bwsp-act[data-action="${key}"]`).click();
  await page.waitForTimeout(450);
};

/** 从详情退回列表：详情态会把标签栏一起收起（填单/看单时不分心），
    要切页必须先回列表——这也是人真实的操作顺序 */
const backToList = async () => {
  await page.locator(`${SCOPE}.bwsp-detail:not(.bwsp-form) .bwsp-dhead .bwsp-btn`).click();
  await page.waitForTimeout(500);
};

const clickTab = async (key) => {
  await page.locator(`${SCOPE}.bwsp-tab[data-tab-key="${key}"]`).click();
  await page.waitForTimeout(700);
};

/* ---- 1. 进工部屏风 + 注入演示数据 ---- */
/* 与其它殿同一条入场序列：城建完（约 8s）再关距离淡入、再点戍牌。
   提前点会撞上"屏风还没挂上"或"相机还在入城动画里"，报的是 click 超时，
   看上去像选择器写错了。 */
await page.goto(BASE, { waitUntil: 'load', timeout: 60000 });
await page.waitForTimeout(8000);
await page.evaluate(() => window.__bwwScreenFadeOff?.());
await page.waitForTimeout(200);
await page.locator('[data-screen-id="gongbu"]').click();
await page.waitForTimeout(1400);
const engaged = await page.evaluate(() => document.body.dataset.screenEngaged ?? null);
ok(engaged === 'gongbu', '点开工部屏风（贴脸态）', engaged);

await page.evaluate(() => window.__bwwScreenMock('gongbu'));
await page.waitForTimeout(700);
let state = await probe();
ok(
  state?.tabs?.length === 3 &&
    state.tabs[0].key === 'work-orders' &&
    state.tabs[1].key === 'work-order-tasks' &&
    state.tabs[2].key === 'production-reports',
  '三页一条链：工单 / 工序任务 / 报工记录',
  state?.tabs,
);

/* ---- 2. 工序任务页：工序挂在工单下，不是另一批单 ---- */
await clickTab('work-order-tasks');
state = await probe();
ok(state?.active === 'work-order-tasks', '切到工序任务页', state?.active);
ok(state?.list.total === 18, '六张在制工单 × 三道工序 = 18 行', state?.list);
const firstTask = await rowCells(0);
ok(/^TSK-202612-\d{4}$/.test(firstTask?.[0] ?? ''), '首列是任务号', firstTask);
ok(firstTask?.[1] === '下料', '第二列是工序名（不是工单名）', firstTask);
ok(firstTask?.[5] === '待派工', '首行状态待派工', firstTask);

/* ---- 3. 待派工：只能派工，派工要选产线 ---- */
await page.locator(`${SCOPE}.bwsp-table tbody tr`).first().click();
await page.waitForTimeout(600);
ok((await detailBadge()) === '待派工', '详情状态待派工', await detailBadge());
let keys = await actionKeys();
ok(keys.length === 1 && keys[0] === 'dispatch', '待派工只露派工（没开工、没报工）', keys);

await clickAction('dispatch');
state = await probe();
ok(state?.form.open === true && state?.form.mode === 'action', '派工打开动作表单', state?.form);
ok(state?.form.fields === 3, '派工表单：产线 / 班组 / 备注', state?.form);
const lineOptions = await page.$$eval(`${SCOPE}.bwsp-form [data-field="lineId"] option`, (els) =>
  els.map((el) => (el.textContent ?? '').trim()),
);
ok(lineOptions.includes('总装一线'), '产线下拉来自主数据（不是仓库名）', lineOptions);

await page.locator(`${SCOPE}.bwsp-form [data-field="lineId"]`).selectOption('1');
await page.locator(`${SCOPE}.bwsp-formfoot .bwsp-primary`).click();
await page.waitForTimeout(900);
state = await probe();
ok(state?.form.open === false, '派工成功关闭表单', state?.form);
ok((await detailBadge()) === '已派工', '派工后任务状态已派工', await detailBadge());
let kv = await detailKv();
ok(kv['已派工数量'] === '20', '已派工数量按计划量落（60 / 3 道工序 = 20）', kv);

/* ---- 4. 开工：只有已派工能开 ---- */
keys = await actionKeys();
ok(keys[0] === 'start' && keys.includes('scrap'), '已派工露开工 / 报废', keys);
await clickAction('start');
ok((await detailBadge()) === '生产中', '开工后状态生产中', await detailBadge());
keys = await actionKeys();
ok(
  keys.includes('report') && keys.includes('pause') && !keys.includes('complete'),
  '生产中能报工、能暂停，但没产量时不给完工',
  keys,
);

/* ---- 5. 报工：跨字段规则（合格 + 不良 > 0，有不良必须写明细） ---- */
await clickAction('report');
state = await probe();
ok(
  state?.form.open === true && state?.form.fields === 3 && state?.form.lines === 1,
  '报工表单：合格 / 不良 / 备注 + 一行不良明细',
  state?.form,
);

await page.locator(`${SCOPE}.bwsp-form [data-field="qualifiedQuantity"]`).fill('0');
await page.locator(`${SCOPE}.bwsp-form [data-field="defectQuantity"]`).fill('0');
await page.locator(`${SCOPE}.bwsp-formfoot .bwsp-primary`).click();
await page.waitForTimeout(400);
state = await probe();
ok(state?.form.open === true, '合格 0 + 不良 0 不关表单', state?.form);
ok(
  (state?.form.error ?? '').includes('报工数量需大于 0'),
  '提示说清是"报工数量"的问题，不是"请填写"',
  state?.form.error,
);

/* 有不良却不写明细：后端 `validateDefects` 只校验"明细合计 = 不良数量"，
   明细为空时直接放行——不良原因就这么永久丢了。表单先一步拦住。 */
await page.locator(`${SCOPE}.bwsp-form [data-field="qualifiedQuantity"]`).fill('18');
await page.locator(`${SCOPE}.bwsp-form [data-field="defectQuantity"]`).fill('2');
await page.locator(`${SCOPE}.bwsp-formfoot .bwsp-primary`).click();
await page.waitForTimeout(400);
state = await probe();
ok(state?.form.open === true, '有不良没写明细时不关表单', state?.form);
ok(
  (state?.form.error ?? '').includes('有不良数量时须填不良明细'),
  '提示说清缺的是不良明细',
  state?.form.error,
);

/* 明细数量与不良数量对不上：单行各自合法，合起来不合法 */
const defectOptions = await page.$$eval(
  `${SCOPE}.bwsp-form [data-field="defectCode"] option`,
  (els) => els.map((el) => ({ value: el.value, text: (el.textContent ?? '').trim() })),
);
ok(
  defectOptions.some((item) => item.value === 'DF-SAND' && item.text === '砂眼'),
  '缺陷编码下拉来自缺陷码主数据（演示数据同结构）',
  defectOptions,
);
await page.locator(`${SCOPE}.bwsp-form [data-field="defectCode"]`).selectOption('DF-SAND');
await page.locator(`${SCOPE}.bwsp-form [data-field="quantity"]`).fill('1');
await page.locator(`${SCOPE}.bwsp-formfoot .bwsp-primary`).click();
await page.waitForTimeout(400);
state = await probe();
ok(state?.form.open === true, '明细合计 1 ≠ 不良 2 时不关表单', state?.form);
ok(
  (state?.form.error ?? '').includes('不良明细合计须等于不良数量'),
  '提示说清明细合计对不上',
  state?.form.error,
);

await page.locator(`${SCOPE}.bwsp-form [data-field="quantity"]`).fill('2');
await page.locator(`${SCOPE}.bwsp-formfoot .bwsp-primary`).click();
await page.waitForTimeout(900);
state = await probe();
ok(state?.form.open === false, '报工成功后关闭表单', state?.form);
ok(state?.form.done === '报工已记账', '留一句「报工已记账」', state?.form.done);

kv = await detailKv();
ok(kv['累计报工'] === '20', '累计报工 = 18 + 2（由表单相加，不用手填）', kv);
ok(kv['累计合格'] === '18', '累计合格 18', kv);
ok(kv['累计不良'] === '2', '累计不良 2', kv);
ok((await detailBadge()) === '生产中', '报工不改任务状态', await detailBadge());
keys = await actionKeys();
ok(keys.includes('complete'), '有产量后才露完工', keys);

/* ---- 6. 完工：完工数量按累计合格落 ---- */
await clickAction('complete');
ok((await detailBadge()) === '已完工', '完工后状态已完工', await detailBadge());
kv = await detailKv();
ok(kv['累计完工'] === '18', '完工数量 = 累计合格（不是计划量）', kv);
keys = await actionKeys();
ok(keys.length === 0, '已完工没有任何动作（终态不给退路）', keys);

/* ---- 7. 报工台账：同一笔量在第二页上是同一行 ---- */
await backToList();
await clickTab('production-reports');
state = await probe();
ok(state?.active === 'production-reports', '切到报工记录页', state?.active);
ok(state?.list.total >= 1, '报工记录至少有这一笔', state?.list);
const firstReport = await rowCells(0);
ok(/^RPT-\d{6}-\d{4}$/.test(firstReport?.[0] ?? ''), '首列是报工单号', firstReport);
ok(firstReport?.[1] === 'WO-202612-0001', '第二列是工单号（能对回工单）', firstReport);
ok(
  firstReport?.[3] === '18' && firstReport?.[4] === '2',
  '合格 18 / 不良 2 与刚报的一致',
  firstReport,
);

/* 点开这一笔：刚填的缺陷明细要能在台账里读回来（"坏在哪"才是报工的意义） */
await page.locator(`${SCOPE}.bwsp-table tbody tr`).first().click();
await page.waitForTimeout(600);
const sectionHeads = await page.evaluate(
  (scope) =>
    [...document.querySelectorAll(`${scope}.bwsp-dbody .bwsp-h5`)].map((el) =>
      (el.textContent ?? '').trim(),
    ),
  SCOPE,
);
ok(
  sectionHeads.some((text) => text.includes('不良明细')),
  '报工详情里有不良明细段',
  sectionHeads,
);
const defectRows = await page.evaluate((scope) => {
  const wrap = document.querySelector(`${scope}.bwsp-dbody .bwsp-lines.is-flat`);
  if (!wrap) return null;
  return [...wrap.querySelectorAll('tbody tr')].map((tr) =>
    [...tr.querySelectorAll('td')].map((td) => (td.textContent ?? '').trim()),
  );
}, SCOPE);
ok(
  defectRows?.[0]?.[0] === 'DF-SAND' && defectRows?.[0]?.[1] === '砂眼' && defectRows?.[0]?.[2] === '2',
  '缺陷编码 / 名称 / 数量三列对得上',
  defectRows,
);
await backToList();

/* ---- 8. 拆工序：给还没拆的工单补工序 ---- */
await clickTab('work-orders');
await page.locator(`${SCOPE}.bwsp-search`).fill('WO-202612-0008');
await page.waitForTimeout(600);
const orderCells = await rowCells(0);
ok(orderCells?.[0] === 'WO-202612-0008', '按工单编码搜到第 8 张单', orderCells);
await page.locator(`${SCOPE}.bwsp-table tbody tr`).first().click();
await page.waitForTimeout(600);
keys = await actionKeys();
ok(keys[0] === 'split', '已接收的工单第一颗按钮是拆工序', keys);
await clickAction('split');
state = await probe();
ok(state?.actions.done === '已按工艺路线拆成工序', '拆完留一句话', state?.actions);

await backToList();
await clickTab('work-order-tasks');
state = await probe();
ok(state?.list.total === 21, '拆完多出三道工序（18 → 21）', state?.list);

/* ---- 9. 无 JS 异常 ---- */
ok(errors.length === 0, '无 JS 异常', errors.slice(0, 3));

await browser.close();
console.log(failures === 0 ? '\nRESULT: PASS' : `\nRESULT: FAIL (${failures})`);
process.exit(failures === 0 ? 0 : 1);
