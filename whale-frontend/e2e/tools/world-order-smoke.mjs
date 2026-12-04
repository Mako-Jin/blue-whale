// 市舶司订单冒烟：订单台账不只是看板，能取消、能退款、能确认完成。
//
// 为什么单开一条：这三颗按钮的状态条件全部照抄后端 `OrderStatus`，错一处就会
// 露一颗注定被拒的按钮——人填完原因、点提交、后端回 409，而表单已经关了。
// 所以这里逐态点开，读探针里真实露出的按钮，而不是看按钮文字像不像。
//
// 另外验两条：
//   · 取消/退款的原因走 query（后端是 `@RequestParam`），不填原因必须拦住——
//     这是审计日志里唯一能回答"为什么退"的字段；
//   · 订单行在 `items` 字段（不是通用 `lines`），详情里要按分录画出来。
//
// 数据来源：无后端环境用 __bwwScreenMock() 注入；状态覆盖六态各三条。
//
// 用法：node tools/world-order-smoke.mjs
//   BASE 环境变量可改基址，默认独立开发服 8124。

import { chromium } from '@playwright/test';

const BASE = process.env.BASE || 'http://127.0.0.1:8124/world/?debug=1';
const SCOPE = '[data-screen-id="shibo"] ';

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
// 取消/退款/完成都带二次确认：不接住会被自动 dismiss，动作永远办不成
page.on('dialog', (dialog) => void dialog.accept());

await page.addInitScript(() => {
  try {
    window.localStorage.setItem('bww.avatar.v1', JSON.stringify({ name: '舰长' }));
  } catch {
    /* 忽略 */
  }
});

const probe = () => page.evaluate(() => window.__bwwScreenPage('shibo'));

/** 详情页底部动作条上有哪些动作（data-action），顺序即渲染顺序 */
const actionKeys = () =>
  page.$$eval(`${SCOPE}.bwsp-dbody .bwsp-act`, (els) => els.map((el) => el.dataset.action ?? ''));

/** 详情页里状态徽标的文字 */
const detailBadge = () =>
  page.evaluate((scope) => {
    const el = document.querySelector(`${scope}.bwsp-dbody .bwsp-badge`);
    return el ? (el.textContent ?? '').trim() : '';
  }, SCOPE);

/** 列表某一行的某一列（0 起） */
const cellText = (rowIndex, colIndex) =>
  page.evaluate(
    ({ scope, at, col }) => {
      const tr = document.querySelectorAll(`${scope}.bwsp-table tbody tr`)[at];
      const td = tr ? tr.querySelectorAll('td')[col] : null;
      return td ? (td.textContent ?? '').trim() : null;
    },
    { scope: SCOPE, at: rowIndex, col: colIndex },
  );

const openRow = async (index) => {
  await page
    .locator(SCOPE + '.bwsp-table tbody tr')
    .nth(index)
    .click();
  await page.waitForTimeout(600);
};

const backToList = async () => {
  await page.locator(`${SCOPE}.bwsp-detail:not(.bwsp-form) .bwsp-dhead .bwsp-btn`).click();
  await page.waitForTimeout(500);
};

/* ---- 1. 进市舶司屏风 + 注入演示数据 ---- */
await page.goto(BASE, { waitUntil: 'load', timeout: 60000 });
await page.waitForTimeout(8000);
await page.evaluate(() => window.__bwwScreenFadeOff?.());
await page.waitForTimeout(200);
await page.locator('[data-screen-id="shibo"]').click();
await page.waitForTimeout(1400);
const engaged = await page.evaluate(() => document.body.dataset.screenEngaged ?? null);
ok(engaged === 'shibo', '点开市舶司屏风（贴脸态）', engaged);

await page.evaluate(() => window.__bwwScreenMock('shibo'));
await page.waitForTimeout(700);
let state = await probe();
ok(state?.tabs?.length === 1 && state.tabs[0].key === 'orders', '一张订单台账页', state?.tabs);
ok(state?.list.total === 18, '演示数据 18 张单', state?.list);

/* ---- 2. 待支付：只能取消 ---- */
ok((await cellText(0, 2)) === '待支付', '首行是待支付', await cellText(0, 2));
await openRow(0);
ok((await detailBadge()) === '待支付', '详情状态待支付', await detailBadge());
let keys = await actionKeys();
ok(keys.length === 1 && keys[0] === 'cancel', '待支付只露取消（不能退款、不能完成）', keys);

/* 原因必填：不填就提交，等于把审计里唯一能回答"为什么退"的字段留空 */
await page.locator(`${SCOPE}.bwsp-act[data-action="cancel"]`).click();
await page.waitForTimeout(450);
state = await probe();
ok(state?.form.open === true && state?.form.fields === 1, '取消打开表单（只填原因）', state?.form);
await page.locator(`${SCOPE}.bwsp-formfoot .bwsp-primary`).click();
await page.waitForTimeout(400);
state = await probe();
ok(state?.form.open === true, '不填原因不关表单', state?.form);
ok(
  (state?.form.error ?? '').includes('请填写 取消原因'),
  '提示指向"取消原因"这一格',
  state?.form.error,
);

await page.locator(`${SCOPE}.bwsp-form [data-field="reason"]`).fill('买家改主意');
await page.locator(`${SCOPE}.bwsp-formfoot .bwsp-primary`).click();
await page.waitForTimeout(900);
state = await probe();
ok(state?.form.open === false, '填了原因才提交成功', state?.form);
ok((await detailBadge()) === '已取消', '取消后状态已取消', await detailBadge());
keys = await actionKeys();
ok(keys.length === 0, '已取消是终态，不再露任何动作', keys);

/* ---- 3. 待发货：只能退款 ---- */
await backToList();
ok((await cellText(1, 2)) === '待发货', '第二行是待发货', await cellText(1, 2));
await openRow(1);
keys = await actionKeys();
ok(keys.length === 1 && keys[0] === 'refund', '待发货只露退款（不能取消、不能完成）', keys);

await page.locator(`${SCOPE}.bwsp-act[data-action="refund"]`).click();
await page.waitForTimeout(450);
state = await probe();
ok(state?.form.open === true, '退款打开表单', state?.form);
await page.locator(`${SCOPE}.bwsp-form [data-field="reason"]`).fill('商品有瑕');
await page.locator(`${SCOPE}.bwsp-formfoot .bwsp-primary`).click();
await page.waitForTimeout(900);
ok((await detailBadge()) === '退款中', '退款后状态退款中', await detailBadge());

/* ---- 4. 已发货：能完成，也能退款 ---- */
await backToList();
ok((await cellText(2, 2)) === '已发货', '第三行是已发货', await cellText(2, 2));
await openRow(2);
keys = await actionKeys();
ok(
  keys.includes('complete') && keys.includes('refund'),
  '已发货能确认完成、也能退款',
  keys,
);

/* 订单行（items）：单头金额与行金额要对得上，不然详情里的数字是两套 */
const lineAmounts = await page.evaluate((scope) => {
  const wrap = document.querySelector(`${scope}.bwsp-dbody .bwsp-lines`);
  if (!wrap) return null;
  return [...wrap.querySelectorAll('tbody tr')].map((tr) =>
    [...tr.querySelectorAll('td')].map((td) => (td.textContent ?? '').trim()),
  );
}, SCOPE);
ok(lineAmounts !== null && lineAmounts.length >= 1, '详情里画出了订单行（items）', lineAmounts);
ok(
  lineAmounts?.[0]?.[0]?.length > 0 && /^\d+(\.\d+)?$/.test(String(lineAmounts?.[0]?.[2] ?? '')),
  '订单行有商品名与数量',
  lineAmounts?.[0],
);

await page.locator(`${SCOPE}.bwsp-act[data-action="complete"]`).click();
await page.waitForTimeout(900);
ok((await detailBadge()) === '已完成', '确认完成之后状态已完成', await detailBadge());
keys = await actionKeys();
ok(keys.includes('refund') && !keys.includes('complete'), '完成后不能再点完成，但仍可退款', keys);

/* ---- 5. 无 JS 异常 ---- */
ok(errors.length === 0, '无 JS 异常', errors.slice(0, 3));

await browser.close();
console.log(failures === 0 ? '\nRESULT: PASS' : `\nRESULT: FAIL (${failures})`);
process.exit(failures === 0 ? 0 : 1);
