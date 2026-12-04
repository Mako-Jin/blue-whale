// S10.3 工部办公冒烟：工单能开、能顺着状态机推到关闭。
//
// 为什么不能只看"按钮点得动"：MES 没有 /dispatch /start 这类动作端点，状态是
// `PUT /work-order/{id}` 里随整单一起换的字段。这里最容易出的错不是报错，而是
//   ①只发 {status} 被 @Valid 拒（提示"工单编码不能为空"，看着像数据坏了）；
//   ②把 2026-12-04T08:00 填进 date 控件，后端反序列化 400；
//   ③状态推进后按钮没重算，下一步点到后端不允许的边（409）。
// 所以按"派工→开工→暂停→复工→完工→关闭"整条链走一遍，每步都读屏风探针。
//
// 数据来源：无后端环境用 __bwwScreenMock() 注入工单形状的确定数据。
//
// 用法：node tools/world-workorder-smoke.mjs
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
// 暂停/完工/取消都带二次确认：不接住就会被自动 dismiss，动作永远办不成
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

/** 详情页底部动作条上有哪些动作（data-action），顺序即渲染顺序 */
const actionKeys = () =>
  page.$$eval(`${SCOPE}.bwsp-dbody .bwsp-act`, (els) =>
    els.map((el) => el.dataset.action ?? ''),
  );

/** 详情页里状态徽标的文字 */
const detailBadge = () =>
  page.evaluate((scope) => {
    const el = document.querySelector(`${scope}.bwsp-dbody .bwsp-badge`);
    return el ? (el.textContent ?? '').trim() : '';
  }, SCOPE);

const clickAction = async (key) => {
  await page.locator(`${SCOPE}.bwsp-act[data-action="${key}"]`).click();
  await page.waitForTimeout(450);
};

/* ---- 1. 进工部屏风 + 注入演示数据 ---- */
await page.evaluate(() => window.__bwwScreenFadeOff?.());
await page.waitForTimeout(200);
await page.locator('[data-screen-id="gongbu"]').click();
await page.waitForTimeout(1400);
const engaged = await page.evaluate(() => document.body.dataset.screenEngaged ?? null);
ok(engaged === 'gongbu', '点开工部屏风（贴脸态）', engaged);

await page.evaluate(() => window.__bwwScreenMock('gongbu'));
await page.waitForTimeout(700);
let probe = await page.evaluate(() => window.__bwwScreenPage('gongbu'));
ok(probe?.list.total === 20, '演示工单 20 条', probe?.list);
const firstCode = await page.evaluate(
  (scope) => document.querySelector(`${scope}.bwsp-table tbody tr td`)?.textContent ?? '',
  SCOPE,
);
ok(/^WO-202612-0001$/.test(firstCode.trim()), '工单列形状正确（不是采购单的行）', firstCode);

/* ---- 2. 已接收：只有派工与取消 ---- */
await page.locator(`${SCOPE}.bwsp-table tbody tr`).first().click();
await page.waitForTimeout(700);
ok((await detailBadge()) === '已接收', '首行状态已接收', await detailBadge());
let keys = await actionKeys();
ok(
  keys.length === 3 && keys[0] === 'split' && keys[1] === 'dispatch' && keys[2] === 'cancel',
  '已接收露拆工序 / 派工 / 取消',
  keys,
);

/* ---- 3. 派工 → 开工 → 暂停 → 复工 → 完工 → 关闭 ---- */
await clickAction('dispatch');
ok((await detailBadge()) === '已派工', '派工后状态已派工', await detailBadge());
keys = await actionKeys();
ok(
  keys.length === 3 && keys[0] === 'split' && keys[1] === 'start' && keys[2] === 'cancel',
  '已派工露拆工序 / 开工 / 取消',
  keys,
);

await clickAction('start');
ok((await detailBadge()) === '生产中', '开工后状态生产中', await detailBadge());
keys = await actionKeys();
ok(
  keys.length === 4 && keys[0] === 'split' && keys[1] === 'pause' && keys[2] === 'complete',
  '生产中露拆工序 / 暂停 / 完工 / 取消',
  keys,
);

await clickAction('pause');
ok((await detailBadge()) === '暂停', '暂停后状态暂停', await detailBadge());
keys = await actionKeys();
ok(
  keys.length === 4 && keys[0] === 'split' && keys[1] === 'resume',
  '暂停露复工（不是开工）',
  keys,
);

await clickAction('resume');
ok((await detailBadge()) === '生产中', '复工后回到生产中', await detailBadge());

await clickAction('complete');
ok((await detailBadge()) === '已完工', '完工后状态已完工', await detailBadge());
keys = await actionKeys();
ok(keys.length === 1 && keys[0] === 'close', '已完工只剩关闭（不能再派工）', keys);

await clickAction('close');
ok((await detailBadge()) === '已关闭', '关闭后状态已关闭', await detailBadge());
keys = await actionKeys();
ok(keys.length === 0, '已关闭没有任何动作（终态不给退路）', keys);

/* ---- 4. 返回列表：状态灯同步，不是只有详情变了 ---- */
await page.locator(`${SCOPE}.bwsp-detail:not(.bwsp-form) .bwsp-dhead .bwsp-btn`).click();
await page.waitForTimeout(500);
const firstStatus = await page.evaluate(
  (scope) => document.querySelector(`${scope}.bwsp-table tbody tr .bwsp-badge`)?.textContent ?? '',
  SCOPE,
);
ok(firstStatus.trim() === '已关闭', '列表首行灯色同步为已关闭', firstStatus);

/* ---- 5. 新建工单：11 个字段、无分录 ---- */
await page.locator(`${SCOPE}.bwsp-new`).click();
await page.waitForTimeout(600);
probe = await page.evaluate(() => window.__bwwScreenPage('gongbu'));
ok(probe?.form.open === true, '建单表单打开', probe?.form);
ok(probe?.form.fields === 11, '主表 11 个字段', probe?.form.fields);
ok(probe?.form.lines === 0, '工单没有分录块', probe?.form.lines);

const startType = await page.getAttribute(`${SCOPE}.bwsp-form [data-field="plannedStart"]`, 'type');
ok(startType === 'datetime-local', '计划开工是 datetime-local（不是 date）', startType);

/* 必填拦截：只填编码不填名称，不该发出去也不该关表单 */
await page.locator(`${SCOPE}.bwsp-form [data-field="code"]`).fill('WO-202612-9001');
await page.locator(`${SCOPE}.bwsp-form [data-field="plannedQuantity"]`).fill('240');
await page.locator(`${SCOPE}.bwsp-formfoot .bwsp-primary`).click();
await page.waitForTimeout(400);
probe = await page.evaluate(() => window.__bwwScreenPage('gongbu'));
ok(probe?.form.open === true, '缺必填不关表单', probe?.form);
ok((probe?.form.error ?? '').includes('工单名称'), '提示指出缺的是工单名称', probe?.form.error);

await page.locator(`${SCOPE}.bwsp-form [data-field="name"]`).fill('主机装配·第 21 批');
await page
  .locator(`${SCOPE}.bwsp-form [data-field="plannedStart"]`)
  .fill('2026-12-08T08:30');
await page.locator(`${SCOPE}.bwsp-form [data-field="plannedEnd"]`).fill('2026-12-08T18:00');
await page.locator(`${SCOPE}.bwsp-formfoot .bwsp-primary`).click();
await page.waitForTimeout(900);

probe = await page.evaluate(() => window.__bwwScreenPage('gongbu'));
ok(probe?.form.open === false, '提交成功后关闭表单', probe?.form);
ok(probe?.form.done === '生产工单已下达', '留一句「生产工单已下达」', probe?.form.done);
ok(probe?.list.total === 21, '列表 20 → 21', probe?.list);

const newRow = await page.evaluate((scope) => {
  const tr = document.querySelector(`${scope}.bwsp-table tbody tr`);
  if (!tr) return null;
  return [...tr.querySelectorAll('td')].map((td) => (td.textContent ?? '').trim());
}, SCOPE);
ok(newRow?.[0] === 'WO-202612-9001', '新单排在第一行', newRow);
ok(newRow?.[2] === '240', '计划量按填的 240 落库', newRow?.[2]);
ok(newRow?.[3] === '已接收', '新单状态为已接收', newRow?.[3]);

/* ---- 6. 无 JS 异常 ---- */
ok(errors.length === 0, '无 JS 异常', errors.slice(0, 3));

await browser.close();
console.log(failures === 0 ? '\nRESULT: PASS' : `\nRESULT: FAIL (${failures})`);
process.exit(failures === 0 ? 0 : 1);
