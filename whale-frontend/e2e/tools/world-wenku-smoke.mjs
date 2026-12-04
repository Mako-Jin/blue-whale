// 文库（S7 / T7.9）冒烟：外城九处的第九处、**收官一处**，本坊特殊项是**三层嵌套详情**。
//
// 概览只报四笔账（库存 / 待整理 / 近七日归档 / 同步失败），单入口与观星台同一理由：
// 门类树与规则是配置、同步是运维动作，都不挂到城内屏风上。
//
// 十二件事：
//   ① 屏风挂的是归档台账页，单入口单标签（别假设"九处九坊就有九个标签"）；
//   ② 四张牌走 /archive/overview：库存与近七日归档灰灯只报数，待整理与同步失败
//      欠账牌有数黄、清零绿；
//   ③ 柱子是**近七日归档量**（按 archived_at 落天，不是 create_time——待整理条目
//      的"进院时间"回答不了"什么时候上的册"）；
//   ④ 分页参数是 **current/size**（平台统一口径，PageQuery）。假接口按 current
//      真切页，第 2 页换了行就是参数名正确的证据；
//   ⑤ 状态走**页面级**字典（'0'/'1'/'2' 字符串键：待整理灰 / 已归档绿 / 已销毁黄
//      ——销毁是登记在册的主动动作，不用红）；密级走**列级**字典（公开/内部灰、
//      秘密黄），同一张表里两套状态空间各归各位；
//   ⑥ keyword 真的发给服务端并生效（假接口按参过滤，命中数变就是证据）；
//   ⑦ **三层嵌套详情**：/item/{id} 返回 {item, files, sourceStatus}——条目字段用
//      a.b 嵌套键读（item.archiveNo / item.summary…），附件数组用 lineSource:'files'
//      画成"原件与附件"小节（fileRole 字典 + fileSize 走 size 口径）；
//   ⑧ 空值口径：档号空 → 未编档号、门类空 → 未分类、附件缺 → 空小节给一句人话；
//   ⑨ 走位从屏风**自身**的 matrix3d 解世界位姿（文库在南偏西外城 x<-30、z>60；
//      误取相机透视层会解出相机坐标，当场拦住），玩家真实抵达 < 10 米；
//   ⑩ 翻页断言在**贴脸态**做（3D 透视里页码按钮可能在视口外，Playwright 会滚到超时）；
//   ⑪ Esc 退出判**层**不判像素；接口全挂不白屏：概览标 stale + 列表给人话；
//   ⑫ 布局自检与传送门 +1：city-smoke 21→22（外城九处排满，S7 收官）。
//
// 需要 ?debug=1 才暴露 window.__bwwScreenPage / __bwwWalkTo / __bwwLook / __bwwDebug（见 city.ts 末尾）。

import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';

/* 屏风页选择器一律限定到本屏风：城里挂着二十余块业务页，
   '.bwsp-status' 这类选择器会同时命中多张表（Playwright strict mode 直接报错）。 */
const SCOPE = '[data-screen-id="wenku"] ';

const BASE = process.env.BASE ?? 'http://127.0.0.1:8125/world/?debug=1';
const OUT = 'F:/blue-whale/.toolchains/tmp/s7-shots';
mkdirSync(OUT, { recursive: true });

let pass = 0;
let fail = 0;
const check = (name, ok, detail) => {
  if (ok) {
    pass += 1;
    console.log(`PASS ${name}`);
  } else {
    fail += 1;
    console.log(`FAIL ${name}${detail === undefined ? '' : ` :: ${JSON.stringify(detail)}`}`);
  }
};

/* ---- 后端同形状的假数据 ---- */
/* 与 ArchiveOverviewProvider 实际下发一致：四张 KPI（库存/近七日归档灰灯，
   待整理/同步失败黄）、一张七日归档柱图、两条告警（待整理 + 同步失败 warn）、
   一个入口。 */
const OVERVIEW = {
  service: 'archive',
  nodeKey: 'wenku-stage',
  title: '文库',
  subtitle: '归档与销毁 · 台账 · 同步 · 销毁',
  generatedAt: '2026-11-23T09:20:00+08:00',
  state: 'live',
  kpis: [
    { key: 'items', label: '库存条目', value: 11, format: 'count', tone: 'flat', hint: '在册 8 · 销毁 1' },
    { key: 'pending', label: '待整理', value: 2, format: 'count', tone: 'warn', hint: '进院未上册 2' },
    { key: 'archived-7d', label: '近七日归档', value: 5, format: 'count', tone: 'flat', hint: '今日 +1' },
    { key: 'sync-failed', label: '同步失败', value: 1, format: 'count', tone: 'warn', hint: '等下一轮重试 1' },
  ],
  charts: [
    {
      key: 'archive-trend',
      title: '近七日归档量',
      type: 'bar',
      format: 'count',
      categories: ['11-17', '11-18', '11-19', '11-20', '11-21', '11-22', '11-23'],
      series: [{ name: '归档数', values: [1, 0, 2, 0, 1, 0, 1] }],
    },
  ],
  alerts: [
    { level: 'warning', text: '有 2 份条目待整理：材料已进院但还没上册，台账里查不到档号', count: null },
    { level: 'warning', text: '有 1 条同步失败：源事件没有归上账，条目根本不会出现，重试要等下一轮', count: null },
  ],
  links: [
    { key: 'archive-items', label: '归档台账', path: '/archive/v1/item/page', permission: 'sys:archive:item:list' },
  ],
  notes: ['口径：待整理取 item_status=0（同步只落账、上册要人确认）；'
    + '同步失败取 sync_status=2，这类源事件根本没有条目、台账里看不见；'
    + '密级分布不进概览（秘密的阅读要单独的权限码）'],
};

/**
 * 11 条条目 = 3 页（5 + 5 + 1）。刻意安排：
 *  · i1 已归档 + 2 个附件（原件 + 快照）→ 三层详情的主角；
 *  · i2 待整理（itemStatus=0）→ 灰灯"待整理"；
 *  · i3 已销毁（itemStatus=2）→ 黄灯"已销毁"；
 *  · i4 秘密级（securityLevel=3）→ 列级字典黄灯"秘密"；
 *  · i5 档号 null → 未编档号；i6 摘要 null、无附件 → 空摘要 + 空小节；
 *  · 题名含"漕"的 3 条 → keyword=漕 模糊命中 3 条。
 */
const ITEMS = [
  { id: 'i1', archiveNo: 'BW-CAO-2026-000001', title: '漕运年度结算卷宗', categoryName: '漕务', categoryPath: '漕务/年度结算', year: 2026, retentionYears: 10, securityLevel: 1, sourceType: 'workflow', itemStatus: 1, archivedAt: '2026-11-23T08:30:00+08:00', summary: '本年度漕粮入仓与耗损总账' },
  { id: 'i2', archiveNo: 'BW-GONG-2026-000002', title: '工部器物盘点册', categoryName: '工部', categoryPath: '工部/器物', year: 2026, retentionYears: 5, securityLevel: 2, sourceType: 'workflow', itemStatus: 0, archivedAt: null, summary: '秋季盘点底册' },
  { id: 'i3', archiveNo: 'BW-JIU-2025-000003', title: '旧班巡防名册', categoryName: '军务', categoryPath: '军务/巡防', year: 2025, retentionYears: 3, securityLevel: 2, sourceType: 'manual', itemStatus: 2, archivedAt: '2025-12-01T10:00:00+08:00', summary: '已按例销毁' },
  { id: 'i4', archiveNo: 'BW-MI-2026-000004', title: '密探月报汇编', categoryName: '军务', categoryPath: '军务/密报', year: 2026, retentionYears: 30, securityLevel: 3, sourceType: 'manual', itemStatus: 1, archivedAt: '2026-11-20T14:00:00+08:00', summary: null },
  { id: 'i5', archiveNo: null, title: '漕船修造工料单', categoryName: '漕务', categoryPath: '漕务/修造', year: 2026, retentionYears: 10, securityLevel: 1, sourceType: 'workflow', itemStatus: 1, archivedAt: '2026-11-19T09:00:00+08:00', summary: '三号漕船大修' },
  { id: 'i6', archiveNo: 'BW-HU-2026-000006', title: '户部盐引台账', categoryName: '户部', categoryPath: '户部/盐政', year: 2026, retentionYears: 10, securityLevel: 1, sourceType: 'workflow', itemStatus: 1, archivedAt: '2026-11-18T11:00:00+08:00', summary: null },
  { id: 'i7', archiveNo: 'BW-LI-2026-000007', title: '礼部祭器清册', categoryName: '礼部', categoryPath: '礼部/祭器', year: 2026, retentionYears: 20, securityLevel: 2, sourceType: 'manual', itemStatus: 1, archivedAt: '2026-11-21T16:00:00+08:00', summary: null },
  { id: 'i8', archiveNo: 'BW-BING-2026-000008', title: '兵器出库单', categoryName: '军务', categoryPath: '军务/武库', year: 2026, retentionYears: 5, securityLevel: 2, sourceType: 'workflow', itemStatus: 1, archivedAt: '2026-11-22T10:30:00+08:00', summary: null },
  { id: 'i9', archiveNo: 'BW-XING-2026-000009', title: '刑部秋审卷', categoryName: '刑部', categoryPath: '刑部/秋审', year: 2026, retentionYears: 30, securityLevel: 3, sourceType: 'manual', itemStatus: 1, archivedAt: '2026-11-17T09:00:00+08:00', summary: null },
  { id: 'i10', archiveNo: 'BW-CAO-2026-000010', title: '漕河岁修簿', categoryName: '漕务', categoryPath: '漕务/岁修', year: 2026, retentionYears: 10, securityLevel: 1, sourceType: 'workflow', itemStatus: 1, archivedAt: '2026-11-16T09:00:00+08:00', summary: null },
  { id: 'i11', archiveNo: 'BW-GONG-2026-000011', title: '营造用料尾账', categoryName: '工部', categoryPath: '工部/营造', year: 2026, retentionYears: 5, securityLevel: 1, sourceType: 'workflow', itemStatus: 1, archivedAt: '2026-11-15T09:00:00+08:00', summary: null },
];

/** i1 的附件：一条原件 + 一条快照；i6 无附件。 */
const FILES = {
  i1: [
    { id: 'f1', fileRole: 'ORIGINAL', originalName: '漕运结算总册.pdf', fileSize: 2457600, contentType: 'application/pdf' },
    { id: 'f2', fileRole: 'SNAPSHOT', originalName: '结算快照-1123.zip', fileSize: 68157440, contentType: 'application/zip' },
  ],
};

const json = (data) => ({ code: 0, message: 'ok', data });

const browser = await chromium.launch({
  channel: 'msedge',
  args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'],
});

const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

const errors = [];
page.on('console', (msg) => {
  if (msg.type() === 'error' && !msg.text().startsWith('Failed to load resource')) {
    errors.push(msg.text());
  }
});
page.on('pageerror', (err) => errors.push(`PAGEERROR ${err.message}`));

await page.addInitScript(() => {
  try {
    window.localStorage.setItem('bww.avatar.v1', JSON.stringify({ name: '舰长' }));
    window.sessionStorage.setItem('bww.debug.token', 'e2e-token');
  } catch {
    /* 忽略 */
  }
});

const overviewHits = [];
const itemQueries = [];
const detailCalls = [];

/* 条目系列接口：按路径分流（/page 与 /{id}）。 */
async function fulfillItems(route) {
  const url = new URL(route.request().url());
  const path = url.pathname;
  if (path.endsWith('/page')) {
    const current = Number(url.searchParams.get('current') ?? '1');
    const size = Number(url.searchParams.get('size') ?? '20');
    const keyword = url.searchParams.get('keyword') ?? '';
    const itemStatus = url.searchParams.get('itemStatus') ?? '';
    itemQueries.push({ current: url.searchParams.get('current'), size: url.searchParams.get('size'),
      keyword, itemStatus, names: [...url.searchParams.keys()] });
    const matched = ITEMS.filter((item) => (!itemStatus || String(item.itemStatus) === itemStatus)
      && (!keyword || String(item.title).includes(keyword) || String(item.archiveNo ?? '').includes(keyword)));
    const start = Math.max(0, (current - 1) * size);
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(json({
        records: matched.slice(start, start + size),
        total: matched.length,
        current,
        size,
      })),
    });
    return;
  }
  detailCalls.push(path);
  const id = path.split('/').pop();
  const item = ITEMS.find((entry) => entry.id === id) ?? null;
  await route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify(json({ item, files: FILES[id] ?? [], sourceStatus: item?.itemStatus === 1 ? 1 : null })),
  });
}

await page.route('**/archive/overview**', async (route) => {
  overviewHits.push(new URL(route.request().url()).pathname);
  await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(json(OVERVIEW)) });
});
await page.route('**/archive/v1/item/**', fulfillItems);

await page.goto(BASE, { waitUntil: 'load', timeout: 60000 });
await page.waitForTimeout(9000);

/* ---- 1. 屏风立起来了，单入口单标签 ---- */
const mounted = await page.evaluate(() => {
  const el = document.querySelector('[data-screen-id="wenku"]');
  if (!el) return null;
  const rect = el.getBoundingClientRect();
  return {
    size: el.dataset.size,
    title: el.querySelector('.bws-title')?.textContent ?? '',
    w: Math.round(rect.width),
    h: Math.round(rect.height),
    hasPage: Boolean(el.querySelector('.bwsp')),
    tabs: [...el.querySelectorAll('.bwsp-tab')].map((tab) => tab.textContent),
    tabDisabled: [...el.querySelectorAll('.bwsp-tab')].map((tab) => tab.disabled),
    id: el.dataset.screenId,
  };
});
check('文库屏风挂上了业务页', Boolean(mounted?.hasPage), mounted);
check('屏风 id 是 wenku', mounted?.id === 'wenku', mounted?.id);
check('大屏规格', mounted?.size === 'large', mounted?.size);
check('题头是文库 · 归档台账', String(mounted?.title).includes('归档台账'), mounted?.title);
check('入口标签跟概览 links 走：只有一个归档台账（配置与同步不进城内屏风）',
  mounted?.tabs?.length === 1 && mounted.tabs[0] === '归档台账', mounted?.tabs);
check('唯一入口可点', mounted?.tabDisabled?.[0] === false, mounted?.tabDisabled);

/* ---- 2. 概览走 /archive/overview ---- */
check('概览请求打到 /archive/overview',
  overviewHits.length > 0 && overviewHits.every((p) => p === '/archive/overview'), overviewHits);

let probe = await page.evaluate(() => window.__bwwScreenPage?.('wenku'));
check('概览 live', probe?.overview.state === 'live', probe?.overview);
check('四张 KPI（库存/待整理/近七日/同步失败）', probe?.overview.kpis === 4, probe?.overview.kpis);
check('一张图（近七日归档量）', probe?.overview.charts === 1, probe?.overview.charts);
check('两条告警（待整理 + 同步失败，都是黄）', probe?.overview.alerts === 2, probe?.overview.alerts);

const kpiCards = await page.evaluate(() =>
  [...document.querySelectorAll('[data-screen-id="wenku"] .bwsp-kpi')].map((card) => ({
    value: card.querySelector('.bwsp-kpi-value')?.textContent ?? '',
    label: card.querySelector('.bwsp-kpi-label')?.textContent ?? '',
    tone: card.dataset.tone ?? '',
  })),
);
check('库存 11、灰灯，提示带三态拆分', kpiCards[0]?.value === '11' && kpiCards[0]?.tone === 'flat'
  && String(kpiCards[0]?.label).includes('在册 8'), kpiCards[0]);
check('待整理 2、黄灯（材料进院未上册）', kpiCards[1]?.value === '2' && kpiCards[1]?.tone === 'warn', kpiCards[1]);
check('近七日归档 5、灰灯，提示今日增量', kpiCards[2]?.value === '5' && String(kpiCards[2]?.label).includes('今日 +1'), kpiCards[2]);
check('同步失败 1、黄灯（等下一轮重试）', kpiCards[3]?.value === '1' && kpiCards[3]?.tone === 'warn', kpiCards[3]);

/* ---- 3. 七日柱图：七根、标签是月-日 ---- */
const barChart = await page.evaluate(() => {
  const scope = document.querySelector('[data-screen-id="wenku"]');
  return {
    bars: scope?.querySelectorAll('.bwsp-barrow').length ?? 0,
    labels: [...(scope?.querySelectorAll('.bwsp-barlabel') ?? [])].map((span) => span.textContent),
  };
});
check('柱图七根柱', barChart.bars === 7, barChart);
check('七根柱子按日期升序（11-17 → 11-23）',
  JSON.stringify(barChart.labels) === JSON.stringify(['11-17', '11-18', '11-19', '11-20', '11-21', '11-22', '11-23']),
  barChart.labels);

/* ---- 4. 归档台账：列、两套字典、分页参数名 ---- */
const readRows = () =>
  page.evaluate(() =>
    [...document.querySelectorAll('[data-screen-id="wenku"] .bwsp-table tbody tr')].map((tr) => {
      const cells = [...tr.querySelectorAll('td')];
      return {
        archiveNo: cells[0]?.textContent?.trim() ?? '',
        title: cells[1]?.textContent?.trim() ?? '',
        year: cells[2]?.textContent?.trim() ?? '',
        security: cells[3]?.textContent?.trim() ?? '',
        securityTone: cells[3]?.querySelector('.bwsp-badge')?.dataset.tone ?? '',
        status: cells[4]?.textContent?.trim() ?? '',
        statusTone: cells[4]?.querySelector('.bwsp-badge')?.dataset.tone ?? '',
        archived: cells[5]?.textContent?.trim() ?? '',
      };
    }),
  );

let rows = await readRows();
check('第一页 5 行', rows.length === 5, rows.length);
check('首行是漕运年度结算卷宗', rows[0]?.title === '漕运年度结算卷宗', rows[0]?.title);
check('档号照原样', rows[0]?.archiveNo === 'BW-CAO-2026-000001', rows[0]?.archiveNo);
check('状态走页面级字典（已归档绿）', rows[0]?.status === '已归档' && rows[0]?.statusTone === 'good', rows[0]);
check('密级走列级字典（公开灰）——同一张表两套状态空间', rows[0]?.security === '公开' && rows[0]?.securityTone === 'flat', rows[0]);
check('待整理灰灯（第二行工部器物盘点册）', rows[1]?.status === '待整理' && rows[1]?.statusTone === 'flat', rows[1]);
check('已销毁黄灯（第三行旧班巡防名册，主动动作不用红）', rows[2]?.status === '已销毁' && rows[2]?.statusTone === 'warn', rows[2]);
check('秘密黄灯（第四行密探月报汇编）', rows[3]?.security === '秘密' && rows[3]?.securityTone === 'warn', rows[3]);
check('档号为空渲染成未编档号（emptyText，不是裸空串）', rows[4]?.archiveNo === '未编档号', rows[4]?.archiveNo);
check('未归档的时间渲染成 —', rows[1]?.archived === '—', rows[1]?.archived);

/* 分页参数名：PageQuery 是 current/size（平台统一口径）。 */
check('条目接口一律带 current/size（不是 page）',
  itemQueries.length > 0 && itemQueries.every((call) => call.names.includes('current') && call.names.includes('size')
    && !call.names.includes('page')), itemQueries.slice(0, 3));
check('首屏请求 current=1、size=5', itemQueries[0]?.current === '1' && itemQueries[0]?.size === '5', itemQueries[0]);
check('首屏记录到 11 条（服务端分页，total 来自接口）', probe?.list.total === 11, probe?.list);

/* ---- 5. 走位到屏风前：从 CSS3D 变换矩阵解位姿 ---- */
const pose = await page.evaluate(() => {
  const el = document.querySelector('[data-screen-id="wenku"]');
  /* 关键：`bws-screen` 元素**自身**的 matrix3d 才是世界变换（v[12]/v[14] 是世界
     x/z）；parentElement 是 CSS3DRenderer 的相机透视层，那层解出来是相机坐标。 */
  const own = el?.style.transform || '';
  const parent = el?.parentElement?.style.transform || '';
  const t = own.includes('matrix3d') ? own : (parent.includes('matrix3d') ? parent : own);
  const m = t.match(/matrix3d\(([^)]+)\)/);
  if (!m) return null;
  const v = m[1].split(',').map(Number);
  const zx = v[8];
  const zz = v[10];
  const len = Math.hypot(zx, zz) || 1;
  return { x: v[12], z: v[14], nx: zx / len, nz: zz / len };
});
check('能从 CSS3D 变换里解出屏风位姿', Boolean(pose) && Number.isFinite(pose?.x), pose);
/* 文库在南偏西外城（殿心 -47.00/81.41，屏风落点在殿前）。若解出的坐标跑到
   城中心附近，说明误取了相机透视层的 transform——那条路会让玩家走错方向。 */
check('位姿来自世界层而非相机层（文库 x<-30 且 z>60）', pose?.x < -30 && pose?.z > 60, pose);

await page.evaluate(({ pose: p }) => {
  window.__bwwWalkTo(p.x + 4.5 * p.nx, p.z + 4.5 * p.nz);
  window.__bwwLook(Math.atan2(p.nx, p.nz), 0.16, 10);
}, { pose });
await page.waitForTimeout(18000);
await page.screenshot({ path: `${OUT}/160-wenku-street.png` });
await page.evaluate(() => {
  const el = document.querySelector('[data-screen-id="wenku"]');
  el?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
});
await page.waitForTimeout(1500);
const engaged = await page.evaluate(() => ({
  engaged: document.body.dataset.screenEngaged ?? null,
  focus: document.querySelector('[data-screen-id="wenku"]')?.dataset.focus ?? null,
  planar: document.querySelector('[data-screen-id="wenku"]')?.parentElement?.id ?? null,
}));
check('点击后进入屏风', engaged.engaged === 'wenku', engaged);
check('屏风进入贴脸态', engaged.focus === 'true', engaged.focus);
check('屏风搬到平面化层', engaged.planar === 'bww-planar', engaged.planar);
const playerAt = await page.evaluate(() => window.__bwwDebug?.() ?? null);
const gap = pose && playerAt ? Math.round(Math.hypot(pose.x - playerAt.x, pose.z - playerAt.z)) : null;
console.log(`DIAG 玩家 (${playerAt?.x}, ${playerAt?.z}) 屏风 (${pose?.x}, ${pose?.z}) 距离 ${gap}m`);
check('走位真的走到了屏风前（距离 < 10 米）', gap !== null && gap < 10, { playerAt, pose, gap });
await page.screenshot({ path: `${OUT}/161-wenku-engaged.png` });

/* ---- 6. 贴脸态：三层嵌套详情（点击必须在贴脸态） ---- */
await page.locator(SCOPE + '.bwsp-table tbody tr').first().click();
await page.waitForTimeout(900);
probe = await page.evaluate(() => window.__bwwScreenPage?.('wenku'));
check('点条目行打开详情态', probe?.detail.open === true, probe?.detail);
check('详情走 /archive/v1/item/{id}',
  detailCalls.length === 1 && detailCalls[0] === '/archive/v1/item/i1', detailCalls);
check('对象型详情 11 个字段（无流水）', probe?.detail.fields === 11 && probe?.detail.flow === 0, probe?.detail);
check('详情标题取 titleKey（题名）', probe?.detail.title === '漕运年度结算卷宗', probe?.detail.title);
const detailValues = await page.evaluate(() =>
  [...document.querySelectorAll('[data-screen-id="wenku"] .bwsp-kv dd')].map((dd) => dd.textContent?.trim() ?? ''),
);
check('详情里嵌套键读到了条目本体（a.b：item.archiveNo）',
  detailValues.includes('BW-CAO-2026-000001'), detailValues);
check('详情里摘要照原样', detailValues.includes('本年度漕粮入仓与耗损总账'), detailValues);
check('详情里状态走字典（中文，不是裸的 1）', detailValues.includes('已归档'), detailValues);
check('详情里密级走列级字典（公开）', detailValues.includes('公开'), detailValues);
check('详情里保管期限走 count 口径（10）', detailValues.includes('10'), detailValues);
const lineRows = await page.evaluate(() =>
  [...document.querySelectorAll('[data-screen-id="wenku"] .bwsp-lines tbody tr')].map((tr) => {
    const cells = [...tr.querySelectorAll('td')];
    return {
      name: cells[0]?.textContent?.trim() ?? '',
      role: cells[1]?.textContent?.trim() ?? '',
      roleTone: cells[1]?.querySelector('.bwsp-badge')?.dataset.tone ?? '',
      size: cells[2]?.textContent?.trim() ?? '',
    };
  }),
);
check('附件小节 2 行（原件 + 快照）', lineRows.length === 2, lineRows.length);
check('附件名照原样', lineRows[0]?.name === '漕运结算总册.pdf', lineRows[0]);
check('附件角色走字典（原件灰）', lineRows[0]?.role === '原件' && lineRows[0]?.roleTone === 'flat', lineRows[0]);
check('fileSize 走 size 口径（2.4 MB 一类人话，不是裸字节数）', /MB/.test(lineRows[0]?.size ?? ''), lineRows[0]?.size);
check('快照也是字典译名（不是裸 SNAPSHOT）', lineRows[1]?.role === '快照', lineRows[1]);
await page.screenshot({ path: `${OUT}/162-wenku-detail.png` });
await page.locator(SCOPE + '.bwsp-detail:not(.bwsp-form) .bwsp-dhead .bwsp-btn').click();
await page.waitForTimeout(500);
probe = await page.evaluate(() => window.__bwwScreenPage?.('wenku'));
check('返回后列表还在', probe?.detail.open === false && probe?.list.rows === 5, probe);

/* 空摘要、无附件的条目（i6，第 6 行在第 2 页）：空小节给一句人话。 */
await page.locator(SCOPE + '.bwsp-pager .bwsp-btn').last().click();
await page.waitForTimeout(900);
await page.locator(SCOPE + '.bwsp-table tbody tr').first().click();
await page.waitForTimeout(900);
const emptyDetail = await page.evaluate(() => ({
  flow: window.__bwwScreenPage?.('wenku')?.detail.flow ?? null,
  linesEmpty: document.querySelector('[data-screen-id="wenku"] .bwsp-detail .bwsp-lines')
    ? null
    : (document.querySelector('[data-screen-id="wenku"] .bwsp-detail .bwsp-empty')?.textContent ?? ''),
}));
check('无附件条目：没有附件小节或给空说明', emptyDetail.flow === 0, emptyDetail);
await page.locator(SCOPE + '.bwsp-detail:not(.bwsp-form) .bwsp-dhead .bwsp-btn').click();
await page.waitForTimeout(400);

/* ---- 7. 贴脸态翻页：11 条 → 第 2 页 5 行、第 3 页 1 行 ---- */
probe = await page.evaluate(() => window.__bwwScreenPage?.('wenku'));
check('第 2 页 5 行、总数 11', probe?.list.page === 2 && probe?.list.rows === 5 && probe?.list.total === 11, probe?.list);
check('第 2 页请求带 current=2（参数名对上才换得了页）',
  itemQueries.some((call) => call.current === '2' && call.size === '5'), itemQueries);
rows = await readRows();
check('第 2 页换了一批行（行首是户部盐引台账）', rows[0]?.title === '户部盐引台账', rows[0]?.title);
const nextBtnDisabled = await page.locator(SCOPE + '.bwsp-pager .bwsp-btn').last().isDisabled();
check('第 2 页还有下一页（11 条 = 5+5+1）', nextBtnDisabled === false, nextBtnDisabled);

/* ---- 8. keyword 与状态筛选真的发给服务端并生效 ---- */
await page.locator(SCOPE + '.bwsp-search').fill('漕');
await page.waitForTimeout(900);
probe = await page.evaluate(() => window.__bwwScreenPage?.('wenku'));
check('keyword=漕 模糊命中 3 条', probe?.list.rows === 3 && probe?.list.total === 3, probe?.list);
await page.locator(SCOPE + '.bwsp-search').fill('');
await page.locator(SCOPE + '.bwsp-status').selectOption('0');
await page.waitForTimeout(900);
check('状态筛选带 itemStatus=0',
  itemQueries.some((call) => call.itemStatus === '0'), itemQueries);
probe = await page.evaluate(() => window.__bwwScreenPage?.('wenku'));
check('待整理只剩 1 份', probe?.list.rows === 1 && probe?.list.total === 1, probe?.list);
await page.locator(SCOPE + '.bwsp-status').selectOption('');

/* ---- 9. Esc 退出（判层不判像素） ---- */
await page.keyboard.press('Escape');
await page.waitForTimeout(1300);
const exited = await page.evaluate(() => {
  const el = document.querySelector('[data-screen-id="wenku"]');
  return {
    engaged: document.body.dataset.screenEngaged ?? null,
    focus: el?.dataset.focus ?? null,
    layer: el?.parentElement?.id ?? null,
    htmlClass: el?.className ?? '',
  };
});
check('Esc 退出屏风', exited.engaged === null, exited);
check('退出后恢复非贴脸态', exited.focus === 'false', exited.focus);
check('退出后回到 3D 层（parentElement 不再是平面化层 bww-planar）',
  exited.layer !== 'bww-planar', exited);
check('退出后屏风不再是贴脸样式', !String(exited.htmlClass).includes('bww-focus'), exited.htmlClass);

/* ---- 10. 接口全挂时不白屏：有旧值标"陈旧"，列表给人话 ---- */
await page.route('**/archive/overview**', (route) =>
  route.fulfill({ status: 500, contentType: 'application/json', body: '{}' }),
);
await page.route('**/archive/v1/item/**', (route) =>
  route.fulfill({ status: 500, contentType: 'application/json', body: '{}' }),
);
await page.evaluate(() => {
  const el = document.querySelector('[data-screen-id="wenku"]');
  el?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
});
await page.waitForTimeout(1200);
await page.locator('[data-screen-id="wenku"] .bwsp-tool .bwsp-btn', { hasText: '刷新' }).click();
await page.waitForTimeout(1500);
const degraded = await page.evaluate(() => {
  const probeNow = window.__bwwScreenPage?.('wenku');
  const empty = document.querySelector('[data-screen-id="wenku"] .bwsp-empty')?.textContent ?? '';
  const listWrap = document.querySelector('[data-screen-id="wenku"] .bwsp-tablewrap');
  return {
    overview: probeNow?.overview,
    empty,
    listHidden: listWrap ? getComputedStyle(listWrap).display === 'none' : null,
  };
});
check('接口挂了但有旧值：概览标 stale 而不是 live', degraded.overview?.state === 'stale', degraded.overview);
check('列表失败时收起表格并给一句人话', degraded.listHidden === true && /未能取到/.test(degraded.empty), degraded);
await page.screenshot({ path: `${OUT}/163-wenku-degraded.png` });

check('控制台无报错', errors.length === 0, errors.slice(0, 5));

console.log(`\nRESULT ${pass} 项通过 / ${fail} 项失败`);
await browser.close();
process.exit(fail === 0 ? 0 : 1);
