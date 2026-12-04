// 盟府合同冒烟：合同台账不只是看板，能提交、撤回、生效、归档。
//
// 为什么单开一条：五颗按钮的前置状态全部照抄后端 `ContractServiceImpl.requireStatus`，
// 错一处就会露一颗注定被拒的按钮；少一处则会把"驳回后能重提"这条唯一的
// 复活路径关死。这里逐态点开，读探针里真实露出的按钮，而不是看按钮文字像不像。
//
// 另外验两条：
//   · 详情三本分录（相对方 / 版本 / 流程）都在详情响应里，列表行没有——
//     所以 detailPath 必须配，不配就只剩九个主表字段；
//   · 提交要走真审批流程，撤回把进行中的流改成已取消。演示数据里这两步
//     各自有本地效果，否则提交完流程段仍是空表，评审时像"没起流程"。
//
// 数据来源：无后端环境用 __bwwScreenMock() 注入；十一态各一张。
//
// 用法：node tools/world-contract-smoke.mjs
//   BASE 环境变量可改基址，默认独立开发服 8124。

import { chromium } from '@playwright/test';

const BASE = process.env.BASE || 'http://127.0.0.1:8124/world/?debug=1';
const SCOPE = '[data-screen-id="mengfu"] ';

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
// 撤回/归档/终止都带二次确认：不接住会被自动 dismiss，动作永远办不成
page.on('dialog', (dialog) => void dialog.accept());

await page.addInitScript(() => {
  try {
    window.localStorage.setItem('bww.avatar.v1', JSON.stringify({ name: '舰长' }));
  } catch {
    /* 忽略 */
  }
});

const probe = () => page.evaluate(() => window.__bwwScreenPage('mengfu'));

/** 详情页底部动作条上有哪些动作（data-action），顺序即渲染顺序 */
const actionKeys = () =>
  page.$$eval(`${SCOPE}.bwsp-dbody .bwsp-act`, (els) => els.map((el) => el.dataset.action ?? ''));

/** 详情里"状态"那一格的徽标文字。
 *  不能取第一个 .bwsp-badge：类别也是 status 格式，会先命中"采购"。 */
const detailBadge = () =>
  page.evaluate((scope) => {
    const dts = [...document.querySelectorAll(`${scope}.bwsp-dbody .bwsp-kv dt`)];
    const dt = dts.find((el) => (el.textContent ?? '').trim() === '状态');
    const badge = dt?.nextElementSibling?.querySelector('.bwsp-badge');
    return badge ? (badge.textContent ?? '').trim() : '';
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

/* ---- 1. 进盟府屏风 + 注入演示数据 ----
   盟府在内城西北角，出生点镜头朝北看不见它，必须先走位；走到跟前时屏风
   可能落在小地图面板底下（hit-target 被拦），所以点击用 dispatchEvent
   直接走 screen.el 上的同一套监听（与 world-mengfu-smoke 同法）。 */
await page.goto(BASE, { waitUntil: 'load', timeout: 60000 });
await page.waitForTimeout(8000);
await page.evaluate(() => window.__bwwScreenFadeOff?.());
await page.waitForTimeout(200);

const pose = await page.evaluate(() => {
  const el = document.querySelector('[data-screen-id="mengfu"]');
  const t = el?.parentElement?.style.transform || el?.style.transform || '';
  const m = t.match(/matrix3d\(([^)]+)\)/);
  if (!m) return null;
  const v = m[1].split(',').map(Number);
  const zx = v[8];
  const zz = v[10];
  const len = Math.hypot(zx, zz) || 1;
  return { x: v[12], z: v[14], nx: zx / len, nz: zz / len };
});
ok(Boolean(pose) && Number.isFinite(pose?.x), '能从 CSS3D 变换里解出屏风位姿', pose);
await page.evaluate(({ pose }) => {
  window.__bwwWalkTo(pose.x + 4.5 * pose.nx, pose.z + 4.5 * pose.nz);
  window.__bwwLook(Math.atan2(pose.nx, pose.nz), 0.18, 9);
}, { pose });
await page.waitForTimeout(9000);
await page.evaluate(() => {
  const el = document.querySelector('[data-screen-id="mengfu"]');
  el?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
});
await page.waitForTimeout(1400);
const engaged = await page.evaluate(() => document.body.dataset.screenEngaged ?? null);
ok(engaged === 'mengfu', '点开盟府屏风（贴脸态）', engaged);

await page.evaluate(() => window.__bwwScreenMock('mengfu'));
await page.waitForTimeout(700);
let state = await probe();
ok(state?.tabs?.length === 1 && state.tabs[0].key === 'contracts', '一张合同台账页', state?.tabs);
ok(state?.list.total === 11, '演示数据 11 张单（十一态各一）', state?.list);

/* ---- 2. 草稿：只能提交，且提交后流程段要多一条 ---- */
ok((await cellText(0, 4)) === '草稿', '首行是草稿', await cellText(0, 4));
await openRow(0);
ok((await detailBadge()) === '草稿', '详情状态草稿', await detailBadge());
let keys = await actionKeys();
ok(
  keys.join('/') === 'edit/delete/submit',
  '草稿：编辑、删除、提交审批（改完才交，顺序也是这个顺序）',
  keys,
);

/* 三本分录：草稿有相对方与版本，但没有流程 —— 三种"没有"要分开表达 */
state = await probe();
ok(
  JSON.stringify(state?.detail.sections) ===
    JSON.stringify([
      { source: 'parties', rows: 2 },
      { source: 'versions', rows: 1 },
      { source: 'flows', rows: 0 },
    ]),
  '草稿：相对方 2 条、版本 1 条、流程 0 条',
  state?.detail.sections,
);

const sectionHeads = await page.evaluate((scope) => {
  return [...document.querySelectorAll(`${scope}.bwsp-dbody .bwsp-lines`)].map((wrap) =>
    [...wrap.querySelectorAll('thead th')].map((th) => (th.textContent ?? '').trim()),
  );
}, SCOPE);
ok(
  sectionHeads[0]?.join('/') === '角色/名称/统一社会信用代码/联系人/电话',
  '相对方表头（角色在前，甲方乙方一眼分得开）',
  sectionHeads[0],
);
ok(
  sectionHeads[1]?.join('/') === '版次/状态/变更说明/建立时间',
  '版本表头',
  sectionHeads[1],
);

await page.locator(`${SCOPE}.bwsp-act[data-action="submit"]`).click();
await page.waitForTimeout(900);
ok((await detailBadge()) === '审批中', '提交后状态审批中', await detailBadge());
keys = await actionKeys();
ok(keys.length === 1 && keys[0] === 'withdraw', '审批中只露撤回（终止不给审批中的单）', keys);
state = await probe();
ok(
  state?.detail.sections?.find((s) => s.source === 'flows')?.rows === 1,
  '提交后流程段多了一条',
  state?.detail.sections,
);

/* ---- 3. 撤回之后能重提：REJECTED/WITHDRAWN 都在 submit 的放行名单里 ---- */
await backToList();
ok((await cellText(1, 4)) === '审批中', '第二行是审批中', await cellText(1, 4));
await openRow(1);
keys = await actionKeys();
ok(keys.length === 1 && keys[0] === 'withdraw', '审批中只露撤回', keys);

await page.locator(`${SCOPE}.bwsp-act[data-action="withdraw"]`).click();
await page.waitForTimeout(900);
ok((await detailBadge()) === '已撤回', '撤回后状态已撤回', await detailBadge());
keys = await actionKeys();
ok(keys.length === 1 && keys[0] === 'submit', '撤回后能重新提交（别把复活路径关死）', keys);
state = await probe();
ok(
  state?.detail.sections?.find((s) => s.source === 'flows')?.rows === 1,
  '撤回没有多起一条流，是把原流改成已取消',
  state?.detail.sections,
);

/* ---- 4. 已签待生效：能生效、也能终止 ---- */
await backToList();
await page.locator(SCOPE + '.bwsp-pager .bwsp-btn').last().click();
await page.waitForTimeout(700);
ok((await cellText(0, 4)) === '已签待生效', '第二页首行是已签待生效', await cellText(0, 4));
await openRow(0);
keys = await actionKeys();
ok(
  keys.includes('effective') && keys.includes('terminate'),
  '已签待生效：能确认生效、也能终止',
  keys,
);

await page.locator(`${SCOPE}.bwsp-act[data-action="effective"]`).click();
await page.waitForTimeout(900);
ok((await detailBadge()) === '生效中', '确认生效后状态生效中', await detailBadge());
keys = await actionKeys();
ok(
  keys.includes('archive') && keys.includes('terminate') && !keys.includes('effective'),
  '生效中：能归档、能终止，不能再点生效',
  keys,
);

/* ---- 5. 归档是不可逆终态，归档后一颗按钮都没有 ---- */
await page.locator(`${SCOPE}.bwsp-act[data-action="archive"]`).click();
await page.waitForTimeout(900);
ok((await detailBadge()) === '已归档', '归档后状态已归档', await detailBadge());
keys = await actionKeys();
ok(keys.length === 0, '已归档是终态，不再露任何动作', keys);

/* ---- 6. 已作废：同样零按钮 ---- */
await backToList();
ok((await cellText(4, 4)) === '已作废', '第二页末行是已作废', await cellText(4, 4));
await openRow(4);
keys = await actionKeys();
ok(keys.length === 0, '已作废零按钮', keys);

/* ---- 7. 起草一份新合同：编码由后端生成，前端不填 ---- */
await backToList();
/* 回第一页：新建的行 unshift 在数组头，停在第二页会看不见它 */
await page.locator(SCOPE + '.bwsp-pager .bwsp-btn').first().click();
await page.waitForTimeout(600);
await page.locator(SCOPE + '.bwsp-new').click();
await page.waitForTimeout(700);
state = await probe();
ok(
  state?.form.open === true && state?.form.mode === 'create',
  '点新建打开起草表单',
  state?.form,
);
ok(state?.form.fields === 7, '主表 7 格（标题/类别/币种/金额/生效/到期/备注）', state?.form);
ok(state?.form.lines === 1, '相对方至少一行', state?.form);

/* 两格日期各自都对，先后颠倒只有跨字段规则拦得住 */
await page.locator(`${SCOPE}.bwsp-form [data-field="title"]`).fill('测试新建合同');
await page.locator(`${SCOPE}.bwsp-form [data-field="category"]`).selectOption('PURCHASE');
await page.locator(`${SCOPE}.bwsp-form [data-field="effectiveDate"]`).fill('2026-12-31');
await page.locator(`${SCOPE}.bwsp-form [data-field="expireDate"]`).fill('2026-06-30');
await page
  .locator(`${SCOPE}.bwsp-formtable tbody tr.bwsp-formline [data-field="name"]`)
  .first()
  .fill('蓝鲸商号');
await page.locator(`${SCOPE}.bwsp-formfoot .bwsp-primary`).click();
await page.waitForTimeout(500);
state = await probe();
ok(state?.form.open === true, '到期早于生效不关表单', state?.form);
ok(
  (state?.form.error ?? '').includes('到期日不能早于生效日'),
  '提示指向日期先后，不是"请填写"',
  state?.form.error,
);

await page.locator(`${SCOPE}.bwsp-form [data-field="expireDate"]`).fill('2027-12-31');
await page
  .locator(`${SCOPE}.bwsp-formtable tbody tr.bwsp-formline [data-field="creditCode"]`)
  .first()
  .fill('91330100MA2AB999X9');
await page
  .locator(`${SCOPE}.bwsp-formtable tbody tr.bwsp-formline [data-field="contact"]`)
  .first()
  .fill('沈砚');
await page.locator(`${SCOPE}.bwsp-formfoot .bwsp-primary`).click();
await page.waitForTimeout(900);
state = await probe();
ok(state?.form.open === false, '填对了才提交成功', state?.form);
ok(state?.list.total === 12, '列表多出一张（11 → 12）', state?.list);
ok((await cellText(0, 1)) === '测试新建合同', '新单排在第一行', await cellText(0, 1));
ok((await cellText(0, 4)) === '草稿', '新单是草稿', await cellText(0, 4));
ok(/^CT-2026-\d{4}$/.test((await cellText(0, 0)) ?? ''), '编码由后端规则生成', await cellText(0, 0));

/* ---- 8. 草稿可编辑：预填现有值，改完就地保存 ---- */
await openRow(0);
keys = await actionKeys();
ok(
  keys.includes('edit') && keys.includes('delete') && keys.includes('submit'),
  '草稿：能编辑、能删除、能提交',
  keys,
);
await page.locator(`${SCOPE}.bwsp-act[data-action="edit"]`).click();
await page.waitForTimeout(600);
state = await probe();
ok(state?.form.open === true, '编辑打开表单', state?.form);
const seededTitle = await page
  .locator(`${SCOPE}.bwsp-form [data-field="title"]`)
  .inputValue();
ok(seededTitle === '测试新建合同', '主表按现有值预填（不是空表）', seededTitle);
const seededParty = await page
  .locator(`${SCOPE}.bwsp-formtable tbody tr.bwsp-formline [data-field="name"]`)
  .first()
  .inputValue();
ok(seededParty === '蓝鲸商号', '相对方也预填（不是让人重录）', seededParty);
const seededRole = await page
  .locator(`${SCOPE}.bwsp-formtable tbody tr.bwsp-formline [data-field="partyType"]`)
  .first()
  .inputValue();
ok(seededRole === 'A', '角色下拉回填到「甲方」（选项在设值之前就位）', seededRole);

await page.locator(`${SCOPE}.bwsp-form [data-field="title"]`).fill('测试新建合同（改）');
await page.locator(`${SCOPE}.bwsp-formfoot .bwsp-primary`).click();
await page.waitForTimeout(900);
state = await probe();
ok(state?.form.open === false, '保存后关闭表单', state?.form);
ok(state?.detail.title === '测试新建合同（改）', '详情标题跟着改', state?.detail.title);
ok((await detailBadge()) === '草稿', '编辑不改状态', await detailBadge());

/* ---- 9. 删除草稿：真的从列表里拿掉 ---- */
await page.locator(`${SCOPE}.bwsp-act[data-action="delete"]`).click();
await page.waitForTimeout(900);
state = await probe();
ok(state?.detail.open === false, '删除后回列表（不停在已删的单上）', state?.detail);
ok(state?.list.total === 11, '列表少回一张（12 → 11）', state?.list);
ok((await cellText(0, 1)) !== '测试新建合同（改）', '删掉的那张不在列表上', await cellText(0, 1));

/* ---- 10. 无 JS 异常 ---- */
ok(errors.length === 0, '无 JS 异常', errors.slice(0, 3));

await browser.close();
console.log(failures === 0 ? '\nRESULT: PASS' : `\nRESULT: FAIL (${failures})`);
process.exit(failures === 0 ? 0 : 1);
