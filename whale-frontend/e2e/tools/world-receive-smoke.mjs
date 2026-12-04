// S10.2 殿内收货冒烟：动作表单（收货）从开到交的整条链路。
//
// 为什么单独一支：收货和"开单"看着像同一套表单，实际差在三处，而三处都会静默出错——
//   1) 分录不是人填的，是单据带过来的：行号丢了，后端会把量记到别的行上（不报错）；
//   2) 只该列"还有未收量"的行：把已收满的行也列出来，一提交就报"数量必须大于 0"；
//   3) 交完要回这张单，不是回列表：状态、已收金额、剩下的按钮都变了。
//
// 数据来源：无后端环境用 __bwwScreenMock() 注入确定数据；第二行是"已审核"。
//
// 用法：node tools/world-receive-smoke.mjs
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

await page.goto(BASE, { waitUntil: 'load', timeout: 60000 });
await page.waitForTimeout(8000);

/* ---- 1. 进屏风 + 演示数据 ---- */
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

/* ---- 2. 打开第二行（已审核）的详情：收货 + 取消 ---- */
await page.locator(SCOPE + '.bwsp-table tbody tr').nth(1).click();
await page.waitForTimeout(500);
probe = await page.evaluate(() => window.__bwwScreenPage?.());
ok(probe?.detail.open === true, '打开已审核单的详情', probe?.detail);
const labels = await page.locator(SCOPE + '.bwsp-act').allTextContents();
ok(labels.join('/') === '收货/取消', '已审核单露出收货与取消', labels);

/* ---- 3. 收货表单：分录来自单据，行号/物料/待收只读 ---- */
await page.locator(SCOPE + '.bwsp-act[data-action="receive"]').click();
await page.waitForTimeout(500);
probe = await page.evaluate(() => window.__bwwScreenPage?.());
ok(probe?.form.open === true && probe.form.mode === 'action', '打开的是动作表单', probe?.form);
ok(probe?.form.fields === 1, '主表只有收货日期', probe?.form.fields);
ok(probe?.form.lines === 12, '12 行未收分录全部带出', probe?.form.lines);

const firstLine = await page.evaluate(() => {
  const tr = document.querySelector('[data-screen-id="hubu-erp"] .bwsp-formline');
  if (!tr) return null;
  const val = (key) => tr.querySelector(`[data-field="${key}"]`)?.value;
  const ro = (key) => {
    const el = tr.querySelector(`[data-field="${key}"]`);
    return el ? el.readOnly === true : null;
  };
  return {
    lineNo: val('lineNo'),
    itemCode: val('itemCode'),
    remaining: val('remaining'),
    quantity: val('quantity'),
    ro: { lineNo: ro('lineNo'), itemCode: ro('itemCode'), remaining: ro('remaining') },
  };
});
ok(firstLine?.lineNo === '1', '行号由单据带出', firstLine);
ok(Boolean(firstLine?.itemCode), '物料编码由单据带出', firstLine);
ok(firstLine?.quantity === firstLine?.remaining, '本次收货预填为待收量', firstLine);
ok(
  firstLine?.ro.lineNo === true && firstLine?.ro.itemCode === true && firstLine?.ro.remaining === true,
  '行号/物料/待收只读（避免把量记到别的行）',
  firstLine?.ro,
);

const addHidden = await page.locator(SCOPE + '.bwsp-formbar .bwsp-btn').count();
ok(addHidden === 0, '动作表单不给「加一行」（新行没有行号）', addHidden);
const roCount = await page.locator(SCOPE + '.bws-input.is-ro').count();
ok(roCount === 48, '12 行 × 4 个只读格', roCount);

/* ---- 4. 数量填 0：就地拦住，不发请求、状态不变 ---- */
await page.locator(SCOPE + '.bwsp-formline').first().locator('[data-field="quantity"]').fill('0');
await page.locator(SCOPE + '.bwsp-formfoot .bwsp-primary').click();
await page.waitForTimeout(400);
probe = await page.evaluate(() => window.__bwwScreenPage?.());
ok(probe?.form.open === true, '0 被拦住，表单不关', probe?.form);
ok(String(probe?.form.error ?? '').includes('大于 0'), '提示是业务话而不是「请填写」', probe?.form.error);
const badQty = await page.locator(SCOPE + '.bwsp-formline .bws-input.is-bad').count();
ok(badQty === 1, '只有那一格标红', badQty);

/* ---- 5. 收 1 件：回单据，状态转部分收货，动作留一句话 ---- */
await page.locator(SCOPE + '.bwsp-formline').first().locator('[data-field="quantity"]').fill('1');
await page.locator(SCOPE + '.bwsp-formfoot .bwsp-primary').click();
await page.waitForTimeout(700);
probe = await page.evaluate(() => window.__bwwScreenPage?.());
ok(probe?.form.open === false, '提交后表单关闭', probe?.form);
ok(probe?.detail.open === true, '回到这张单（不是回列表）', probe?.detail);
ok(String(probe?.actions.done ?? '').includes('收货已登记'), '动作条留一句「收货已登记」', probe?.actions);

const detailStatus = await page.locator(SCOPE + '.bwsp-dbody .bwsp-badge').first().textContent();
ok(String(detailStatus ?? '') === '部分收货', '详情状态转为部分收货', detailStatus);

const lineText = await page.evaluate(() => {
  const tr = document.querySelector('[data-screen-id="hubu-erp"] .bwsp-lines tbody tr');
  return tr ? [...tr.children].map((td) => td.textContent) : null;
});
ok(lineText?.[4] === '1', '首行已收 = 本次 1（原本 0）', lineText);

/* ---- 6. 列表灯色跟着变：不能停在已审核 ---- */
await page.locator(SCOPE + '.bwsp-detail:not(.bwsp-form) .bwsp-dhead .bwsp-btn').click();
await page.waitForTimeout(400);
const listBadge = await page.evaluate(() => {
  const tr = document.querySelector('[data-screen-id="hubu-erp"] .bwsp-table tbody tr:nth-child(2)');
  const badge = tr?.querySelector('.bwsp-badge');
  return badge ? { text: badge.textContent, tone: badge.dataset.tone } : null;
});
ok(listBadge?.text === '部分收货' && listBadge?.tone === 'warn', '列表状态与灯色同步', listBadge);

/* ---- 7. 收货表单可取消：退回单据，不留半张单 ---- */
await page.locator(SCOPE + '.bwsp-table tbody tr').nth(1).click();
await page.waitForTimeout(400);
await page.locator(SCOPE + '.bwsp-act[data-action="receive"]').click();
await page.waitForTimeout(400);
probe = await page.evaluate(() => window.__bwwScreenPage?.());
ok(probe?.form.open === true, '再次打开收货表单', probe?.form);
await page.locator(SCOPE + '.bwsp-form .bwsp-dhead .bwsp-btn').click();
await page.waitForTimeout(400);
probe = await page.evaluate(() => window.__bwwScreenPage?.());
ok(probe?.form.open === false && probe?.detail.open === true, '取消后退回单据而不是列表', probe);
/* 部分收货后"取消"就该消失（后端会拒），只剩继续收货——按状态显隐，不是置灰 */
ok(probe?.actions.available === 1, '部分收货只剩收货一个动作', probe?.actions);
const remainLabel = await page.locator(SCOPE + '.bwsp-act').allTextContents();
ok(remainLabel.join('/') === '收货', '剩下的仍可继续收货', remainLabel);

ok(errors.length === 0, '控制台无报错', errors.slice(0, 5));

console.log(`\nRESULT ${failures === 0 ? 'ALL PASS' : `${failures} 项失败`}`);
await browser.close();
process.exit(failures === 0 ? 0 : 1);
