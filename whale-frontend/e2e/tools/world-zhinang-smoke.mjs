// 智囊院（S7 / T7.8）冒烟：外城九处的第八处，本坊特殊项是**一院两司 + 对话贴脸模式**。
//
// 智囊院是 agent（问策）与 assistant（谋士）两司共用的院子：城内只有一座殿、
// 一块屏，屏上挂两页——主页「问策会话」（agent，点开一条就是整段对话流水，
// 这是本坊的"对话（贴脸模式）"），次页「谋士名册」（assistant，由主殿概览的
// 第二个入口代挂，权限码用助手侧自己的 sys:assistant:define）。
//
// 十一件事：
//   ① 屏风挂的是业务页且**两个标签都可点**（本屏两页都配了实体页，与清议堂
//      "无页配置渲染成禁用标签"是两回事；未注入权限时 fail-open，真 403 再降级）；
//   ② 概览走 /agent/overview：四张牌（会话/消息灰灯只报数，待人点头黄、
//      索引失败红），主图近七日消息七根柱；
//   ③ 会话列表分页参数是 **current/size**（平台统一口径，AgentConversationController
//      读 current）。假接口按 current 真切页，第 2 页换了行就是参数名正确的证据；
//   ④ 会话标题为空渲染成「未命名会话」（emptyText，不是空串也不是 undefined）；
//   ⑤ **对话流水**：会话详情接口返回的是整份数组（/{id}/messages → List<MessageVO>），
//      渲染器按 detailList 逐行画，探针 detail.flow 数行数——数组当对象读只会
//      读到一堆 undefined 且不报错，这是本批渲染器新增的一档；
//   ⑥ 角色列走列级字典 AGENT_MESSAGE_ROLE：user→问（灰）、assistant→答（绿）；
//      消息正文为空显示（空）；
//   ⑦ 谋士名册：current/size + keyword + status 三参都生效（服务端分页），
//      状态三档页面级字典（草稿灰 / 已发布绿 / 已停用黄）；
//   ⑧ 谋士详情是**对象型**（definitions/{id} 返回 DefinitionVO）：
//      fields 有值、flow 恒 0，与问策会话的数组型详情正好相反；
//   ⑨ 走位从屏风**自身**的 matrix3d 解世界位姿（智囊院在西北外城 x<-65、z>30；
//      误取相机透视层会解出相机坐标，当场拦住），玩家真实抵达 < 10 米；
//   ⑩ 翻页断言在**贴脸态**做（3D 透视里页码按钮可能在视口外，Playwright 会滚到超时）；
//   ⑪ 接口全挂不白屏：概览标 stale + 列表给人话；Esc 退出判**层**不判像素。
//
// 需要 ?debug=1 才暴露 window.__bwwScreenPage / __bwwWalkTo / __bwwLook / __bwwDebug（见 city.ts 末尾）。

import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';

/* 屏风页选择器一律限定到本屏风：城里挂着二十余块业务页，
   '.bwsp-status' 这类选择器会同时命中多张表（Playwright strict mode 直接报错）。 */
const SCOPE = '[data-screen-id="zhinang"] ';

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
/* 与 AgentOverviewProvider 实际下发一致：四张 KPI（待人点头黄、索引失败红）、
   一张七日消息柱图、两条告警（点头 warn + 索引 warn）、两个入口。 */
const OVERVIEW = {
  service: 'agent',
  nodeKey: 'zhinang-stage',
  title: '智囊院',
  subtitle: '问策与谋士 · 会话 · 点头 · 索引',
  generatedAt: '2026-11-23T09:20:00+08:00',
  state: 'live',
  kpis: [
    { key: 'conversations', label: '问策会话', value: 9, format: 'count', tone: 'flat', hint: '今日 +2' },
    { key: 'messages', label: '问答消息', value: 34, format: 'count', tone: 'flat', hint: '平均 3.8 条/会话 · 近七日 12' },
    { key: 'approvals', label: '待人点头', value: 2, format: 'count', tone: 'warn', hint: '卡住 2' },
    { key: 'index-failed', label: '索引失败', value: 1, format: 'count', tone: 'bad', hint: '共 8 份，这些检索不到' },
  ],
  charts: [
    {
      key: 'message-trend',
      title: '近七日消息',
      type: 'bar',
      format: 'count',
      categories: ['11-17', '11-18', '11-19', '11-20', '11-21', '11-22', '11-23'],
      series: [{ name: '消息数', values: [4, 0, 2, 1, 0, 3, 2] }],
    },
  ],
  alerts: [
    { level: 'warning', text: '有 2 个写操作卡在等人点头，令牌过期就作废、不会自动执行', count: null },
    { level: 'warning', text: '有 1 份文档索引失败，问答里检索不到它们（列表里看着是正常的）', count: null },
  ],
  links: [
    { key: 'agent-conversations', label: '问策会话', path: '/agent/v1/conversation/page', permission: 'sys:agent:chat' },
    { key: 'asst-definitions', label: '谋士名册', path: '/assistant/v1/definitions/page', permission: 'sys:assistant:define' },
  ],
  notes: ['口径：待人点头取 agent_operation.status=PENDING（过期令牌不会自动执行）；'
    + '索引失败取 index_status=FAILED，这类文档检索不到但列表里看着正常'],
};

/**
 * 9 条会话 = 3 页（4 + 4 + 1）。刻意安排：
 *  · c1 有 4 条消息（两问两答）→ 对话流水的主角；
 *  · c5 标题 null → 空值渲染成「未命名会话」；
 *  · c2 消息为空数组 → 详情流水给"这条会话还没有消息"；
 *  · 会话本身没有 status 字段 → 本页不配状态筛选（前端不造口径）。
 */
/* scope 是真实代码值（normalizeScope 白名单子集，逗号连接）：
 *  · c1 'code,doc' → 字典逐段翻译成 代码/文档；
 *  · c3 null → emptyText「全部」（2D 里全不选等价于全部）。
 */
const CONVERSATIONS = [
  { id: 'c1', title: '南市今夜巡防怎么排', scope: 'code,doc', createTime: '2026-11-23T09:02:00+08:00', updateTime: '2026-11-23T09:18:00+08:00' },
  { id: 'c2', title: '运河漕粮余量', scope: 'sql', createTime: '2026-11-23T08:40:00+08:00', updateTime: '2026-11-23T08:40:00+08:00' },
  { id: 'c3', title: '西门税关月报对账', scope: null, createTime: '2026-11-22T17:30:00+08:00', updateTime: '2026-11-22T18:02:00+08:00' },
  { id: 'c4', title: '炭价三日走势', scope: 'config,git', createTime: '2026-11-22T15:10:00+08:00', updateTime: '2026-11-22T15:44:00+08:00' },
  { id: 'c5', title: null, scope: 'runtime', createTime: '2026-11-22T11:05:00+08:00', updateTime: '2026-11-22T11:26:00+08:00' },
  { id: 'c6', title: '工部器物台账导出', scope: 'file,archive', createTime: '2026-11-21T16:20:00+08:00', updateTime: '2026-11-21T16:41:00+08:00' },
  { id: 'c7', title: '南疆驿路天气', scope: 'doc_page', createTime: '2026-11-21T10:00:00+08:00', updateTime: '2026-11-21T10:12:00+08:00' },
  { id: 'c8', title: '夜市摊位纠纷判例', scope: 'archive', createTime: '2026-11-20T19:00:00+08:00', updateTime: '2026-11-20T19:35:00+08:00' },
  { id: 'c9', title: '来年春闱号舍数目', scope: 'sql,config', createTime: '2026-11-20T09:30:00+08:00', updateTime: '2026-11-20T09:52:00+08:00' },
];

/* c1 的对话流水：两问两答，第三条正文为空（渲染成「（空）」）。 */
const MESSAGES = {
  c1: [
    { id: 'm1', role: 'user', content: '南市今夜巡防怎么排？给我一份两更到四更的班表。', createTime: '2026-11-23T09:02:00+08:00' },
    { id: 'm2', role: 'assistant', content: '南市三坊建议两更各一队、四更并一队，共五班； details 已按坊墙门洞排开。', createTime: '2026-11-23T09:04:00+08:00' },
    { id: 'm3', role: 'user', content: '', createTime: '2026-11-23T09:10:00+08:00' },
    { id: 'm4', role: 'assistant', content: '没有收到新的指令，班表维持上一版。', createTime: '2026-11-23T09:18:00+08:00' },
  ],
  c2: [],
};

/**
 * 5 位谋士（published 2 / draft 2 / disabled 1）：三种灯色都要出现。
 *  · 名号含「漕」的 2 位 → keyword=漕 模糊命中 2 条；
 *  · 系统提示词不进详情（几百字的段落会顶成长文），详情字段里没有它。
 */
const DEFINITIONS = [
  { id: 'd1', code: 'caowu', name: '漕务谋士', description: '盯漕粮与运河水位', systemPrompt: '……', knowledgeScope: 'cao-*', status: 'published', createdBy: '1', createTime: '2026-09-01T09:00:00+08:00', updateTime: '2026-11-18T10:00:00+08:00' },
  { id: 'd2', code: 'shuili', name: '水利谋士', description: null, systemPrompt: '……', knowledgeScope: null, status: 'published', createdBy: '1', createTime: '2026-09-12T09:00:00+08:00', updateTime: '2026-11-20T14:00:00+08:00' },
  { id: 'd3', code: 'caiqian', name: '材价谋士', description: '木石炭价行情', systemPrompt: '……', knowledgeScope: 'market', status: 'draft', createdBy: '1', createTime: '2026-11-19T09:00:00+08:00', updateTime: '2026-11-21T10:00:00+08:00' },
  { id: 'd4', code: 'caoyun', name: '漕运谋士', description: '漕运用料与船期估算', systemPrompt: '……', knowledgeScope: 'cao-*', status: 'draft', createdBy: '1', createTime: '2026-11-20T09:00:00+08:00', updateTime: '2026-11-20T09:00:00+08:00' },
  { id: 'd5', code: 'jiuban', name: '旧班谋士', description: '上一版巡防口径，已停用', systemPrompt: '……', knowledgeScope: 'patrol', status: 'disabled', createdBy: '1', createTime: '2026-06-01T09:00:00+08:00', updateTime: '2026-10-15T09:00:00+08:00' },
];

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
const convQueries = [];
const convDetailCalls = [];
const defQueries = [];
const defDetailCalls = [];

/* 会话系列接口：按路径分流（/page 与 /{id}/messages）。
   通配符里的星号不跨路径分隔符，但 page 也是单段——按 pathname 后缀分流最省心。 */
async function fulfillConversations(route) {
  const url = new URL(route.request().url());
  const path = url.pathname;
  if (path.endsWith('/page')) {
    const current = Number(url.searchParams.get('current') ?? '1');
    const size = Number(url.searchParams.get('size') ?? '20');
    convQueries.push({ current: url.searchParams.get('current'), size: url.searchParams.get('size'),
      names: [...url.searchParams.keys()] });
    /* 真按 current/size 切页：参数名发错（例如发成 page）就落回默认 current=1，
       屏风上页码变而内容不变、且不报错——只有真切页才证得清。 */
    const start = Math.max(0, (current - 1) * size);
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(json({
        records: CONVERSATIONS.slice(start, start + size),
        total: CONVERSATIONS.length,
        current,
        size,
      })),
    });
    return;
  }
  convDetailCalls.push(path);
  const id = path.split('/')[path.split('/').length - 2];
  const messages = MESSAGES[id] ?? MESSAGES.c1;
  await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(json(messages)) });
}

async function fulfillDefinitions(route) {
  const url = new URL(route.request().url());
  const path = url.pathname;
  if (path.endsWith('/page')) {
    const current = Number(url.searchParams.get('current') ?? '1');
    const size = Number(url.searchParams.get('size') ?? '20');
    const keyword = url.searchParams.get('keyword') ?? '';
    const status = url.searchParams.get('status') ?? '';
    defQueries.push({ current: url.searchParams.get('current'), size: url.searchParams.get('size'),
      keyword, status, names: [...url.searchParams.keys()] });
    const matched = DEFINITIONS.filter((d) => (!status || d.status === status)
      && (!keyword || String(d.name).includes(keyword) || String(d.code).includes(keyword)));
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
  defDetailCalls.push(path);
  const id = path.split('/').pop();
  const definition = DEFINITIONS.find((item) => item.id === id) ?? null;
  await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(json(definition)) });
}

await page.route('**/agent/overview**', async (route) => {
  overviewHits.push(new URL(route.request().url()).pathname);
  await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(json(OVERVIEW)) });
});
await page.route('**/agent/v1/conversation/**', fulfillConversations);
await page.route('**/assistant/v1/definitions/**', fulfillDefinitions);

await page.goto(BASE, { waitUntil: 'load', timeout: 60000 });
await page.waitForTimeout(9000);

/* ---- 1. 屏风立起来了，两个标签都可点 ---- */
const mounted = await page.evaluate(() => {
  const el = document.querySelector('[data-screen-id="zhinang"]');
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
check('智囊院屏风挂上了业务页', Boolean(mounted?.hasPage), mounted);
check('屏风 id 是 zhinang', mounted?.id === 'zhinang', mounted?.id);
check('大屏规格（一屏两页）', mounted?.size === 'large', mounted?.size);
check('题头是智囊院 · 问策会话', String(mounted?.title).includes('问策会话'), mounted?.title);
check('入口标签跟概览 links 走：问策会话 / 谋士名册两个',
  mounted?.tabs?.length === 2 && mounted.tabs[0] === '问策会话' && mounted.tabs[1] === '谋士名册', mounted?.tabs);
check('两个标签都可点（两页都配了实体页；未注入权限时 fail-open，真 403 再降级）',
  mounted?.tabDisabled?.length === 2 && mounted.tabDisabled.every((flag) => flag === false), mounted?.tabDisabled);

/* ---- 2. 概览走 /agent/overview ---- */
check('概览请求打到 /agent/overview',
  overviewHits.length > 0 && overviewHits.every((p) => p === '/agent/overview'), overviewHits);

let probe = await page.evaluate(() => window.__bwwScreenPage?.('zhinang'));
check('概览 live', probe?.overview.state === 'live', probe?.overview);
check('四张 KPI（会话/消息/点头/索引）', probe?.overview.kpis === 4, probe?.overview.kpis);
check('一张图（近七日消息）', probe?.overview.charts === 1, probe?.overview.charts);
check('两条告警（点头黄 + 索引红）', probe?.overview.alerts === 2, probe?.overview.alerts);

const kpiCards = await page.evaluate(() =>
  [...document.querySelectorAll('[data-screen-id="zhinang"] .bwsp-kpi')].map((card) => ({
    value: card.querySelector('.bwsp-kpi-value')?.textContent ?? '',
    label: card.querySelector('.bwsp-kpi-label')?.textContent ?? '',
    tone: card.dataset.tone ?? '',
  })),
);
check('会话 9、灰灯（存量只报数）', kpiCards[0]?.value === '9' && kpiCards[0]?.tone === 'flat', kpiCards[0]);
check('消息 34、灰灯，提示带平均轮次', kpiCards[1]?.value === '34'
  && String(kpiCards[1]?.label).includes('平均 3.8 条/会话'), kpiCards[1]);
check('待人点头 2、黄灯（有人点了操作却走开了）', kpiCards[2]?.value === '2' && kpiCards[2]?.tone === 'warn', kpiCards[2]);
check('索引失败 1、红灯（这类文档检索不到但列表里看着正常）',
  kpiCards[3]?.value === '1' && kpiCards[3]?.tone === 'bad', kpiCards[3]);

/* ---- 3. 七日柱图：七根、标签是月-日 ---- */
const barChart = await page.evaluate(() => {
  const scope = document.querySelector('[data-screen-id="zhinang"]');
  return {
    bars: scope?.querySelectorAll('.bwsp-barrow').length ?? 0,
    labels: [...(scope?.querySelectorAll('.bwsp-barlabel') ?? [])].map((span) => span.textContent),
  };
});
check('柱图七根柱', barChart.bars === 7, barChart);
check('七根柱子按日期升序（11-17 → 11-23）',
  JSON.stringify(barChart.labels) === JSON.stringify(['11-17', '11-18', '11-19', '11-20', '11-21', '11-22', '11-23']),
  barChart.labels);

/* ---- 4. 问策会话列表：列、分页参数名、空标题 ---- */
const readRows = () =>
  page.evaluate(() =>
    [...document.querySelectorAll('[data-screen-id="zhinang"] .bwsp-table tbody tr')].map((tr) => {
      const cells = [...tr.querySelectorAll('td')];
      return {
        title: cells[0]?.textContent?.trim() ?? '',
        scope: cells[1]?.textContent?.trim() ?? '',
        created: cells[2]?.textContent?.trim() ?? '',
        updated: cells[3]?.textContent?.trim() ?? '',
      };
    }),
  );

let rows = await readRows();
check('第一页 4 行（四张牌 + 七柱图之后只排得下 4 行）', rows.length === 4, rows.length);
check('首行是南市巡防', rows[0]?.title === '南市今夜巡防怎么排', rows[0]?.title);
check('检索范围按字典逐段翻译（code,doc → 代码/文档）', rows[0]?.scope === '代码/文档', rows[0]?.scope);
check('范围为空渲染成「全部」（emptyText，2D 里全不选等价于全部）', rows[2]?.scope === '全部', rows[2]?.scope);
check('时间走 datetime 口径（MM-DD HH:mm）',
  /^\d{2}-\d{2} \d{2}:\d{2}$/.test(rows[0]?.updated ?? ''), rows[0]?.updated);
const convToolHidden = await page.evaluate(() => ({
  search: Boolean(document.querySelector('[data-screen-id="zhinang"] .bwsp-search')?.hidden),
  status: Boolean(document.querySelector('[data-screen-id="zhinang"] .bwsp-status')?.hidden),
}));
check('会话页不带搜索框与状态筛选（agent_conversation 没有 status，前端不造口径）',
  convToolHidden.search === true && convToolHidden.status === true, convToolHidden);

/* 分页参数名：AgentConversationController 读 current/size（平台统一口径）。
   发成 page 不报错、永远第 1 页——只有"第 2 页换了行"才说明参数名对上了。 */
check('会话接口一律带 current/size（不是 page）',
  convQueries.length > 0 && convQueries.every((call) => call.names.includes('current') && call.names.includes('size')
    && !call.names.includes('page')), convQueries.slice(0, 3));
check('首屏请求 current=1、size=4', convQueries[0]?.current === '1' && convQueries[0]?.size === '4', convQueries[0]);
check('首屏记录到 9 条（服务端分页，total 来自接口）', probe?.list.total === 9, probe?.list);

/* ---- 5. 对话流水：详情接口返回数组，逐行画成对话（点击必须在贴脸态，见 §7） ---- */

/* ---- 6. 走位到屏风前：从 CSS3D 变换矩阵解位姿 ---- */
const pose = await page.evaluate(() => {
  const el = document.querySelector('[data-screen-id="zhinang"]');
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
/* 智囊院在西北偏西外城（殿心 -81.41/47.00，屏风落点在殿前）。若解出的坐标跑到
   城中心附近，说明误取了相机透视层的 transform——那条路会让玩家走错方向。 */
check('位姿来自世界层而非相机层（智囊院 x<-65 且 z>30）', pose?.x < -65 && pose?.z > 30, pose);

await page.evaluate(({ pose: p }) => {
  window.__bwwWalkTo(p.x + 4.5 * p.nx, p.z + 4.5 * p.nz);
  window.__bwwLook(Math.atan2(p.nx, p.nz), 0.16, 10);
}, { pose });
await page.waitForTimeout(18000);
await page.screenshot({ path: `${OUT}/151-zhinang-street.png` });
/* 不用 locator.click：走到跟前时屏风可能落在小地图面板底下（hit-target 被拦），
   而且屏风带 3D 变换，包围盒中心未必落在元素上。直接派发 click 走同一套监听。 */
await page.evaluate(() => {
  const el = document.querySelector('[data-screen-id="zhinang"]');
  el?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
});
await page.waitForTimeout(1500);
const engaged = await page.evaluate(() => ({
  engaged: document.body.dataset.screenEngaged ?? null,
  focus: document.querySelector('[data-screen-id="zhinang"]')?.dataset.focus ?? null,
  planar: document.querySelector('[data-screen-id="zhinang"]')?.parentElement?.id ?? null,
}));
check('点击后进入屏风', engaged.engaged === 'zhinang', engaged);
check('屏风进入贴脸态', engaged.focus === 'true', engaged.focus);
check('屏风搬到平面化层', engaged.planar === 'bww-planar', engaged.planar);
/* 走位必须真的到了屏风前：dispatchEvent 会把走位失败盖过去（影戏院就是这么被盖的）。 */
const playerAt = await page.evaluate(() => window.__bwwDebug?.() ?? null);
const gap = pose && playerAt ? Math.round(Math.hypot(pose.x - playerAt.x, pose.z - playerAt.z)) : null;
console.log(`DIAG 玩家 (${playerAt?.x}, ${playerAt?.z}) 屏风 (${pose?.x}, ${pose?.z}) 距离 ${gap}m`);
check('走位真的走到了屏风前（距离 < 10 米）', gap !== null && gap < 10, { playerAt, pose, gap });
await page.screenshot({ path: `${OUT}/152-zhinang-engaged.png` });

/* ---- 6. 贴脸态对话流水：详情接口返回数组，逐行画成对话 ----
   行点击与翻页断言都必须在贴脸态：3D 透视里表格在视口外，Playwright click 会
   滚到超时（guanxing 把详情放在进屏之后，同一原因）。 */
await page.locator(SCOPE + '.bwsp-table tbody tr').first().click();
await page.waitForTimeout(900);
probe = await page.evaluate(() => window.__bwwScreenPage?.('zhinang'));
check('点会话行打开详情态', probe?.detail.open === true, probe?.detail);
check('详情走 /agent/v1/conversation/{id}/messages',
  convDetailCalls.length === 1 && convDetailCalls[0] === '/agent/v1/conversation/c1/messages', convDetailCalls);
check('对话流水 4 条进探针（数组当流水读，不是按对象读字段）',
  probe?.detail.flow === 4, probe?.detail);
check('详情标题取 titleKey（会话标题）', probe?.detail.title === '南市今夜巡防怎么排', probe?.detail.title);
const detailKv = await page.evaluate(() =>
  [...document.querySelectorAll('[data-screen-id="zhinang"] .bwsp-kv dd')].map((dd) => dd.textContent?.trim() ?? ''),
);
check('详情里检索范围按字典逐段翻译（code,doc → 代码/文档）',
  detailKv.includes('代码/文档'), detailKv);
const flowRows = await page.evaluate(() =>
  [...document.querySelectorAll('[data-screen-id="zhinang"] .bwsp-lines tbody tr')].map((tr) => {
    const cells = [...tr.querySelectorAll('td')];
    return {
      role: cells[0]?.textContent?.trim() ?? '',
      roleTone: cells[0]?.querySelector('.bwsp-badge')?.dataset.tone ?? '',
      content: cells[1]?.textContent?.trim() ?? '',
    };
  }),
);
check('流水 4 行', flowRows.length === 4, flowRows.length);
check('问是灰灯（user → 问）', flowRows[0]?.role === '问' && flowRows[0]?.roleTone === 'flat', flowRows[0]);
check('答是绿灯（assistant → 答）', flowRows[1]?.role === '答' && flowRows[1]?.roleTone === 'good', flowRows[1]);
check('正文照原样', String(flowRows[0]?.content).includes('南市今夜巡防'), flowRows[0]?.content);
check('正文为空渲染成（空）', flowRows[2]?.content === '（空）', flowRows[2]);
await page.screenshot({ path: `${OUT}/150-zhinang-flow.png` });
await page.locator(SCOPE + '.bwsp-detail:not(.bwsp-form) .bwsp-dhead .bwsp-btn').click();
await page.waitForTimeout(500);
probe = await page.evaluate(() => window.__bwwScreenPage?.('zhinang'));
check('返回后列表还在', probe?.detail.open === false && probe?.list.rows === 4, probe);

/* 空会话：点开 c2 → 流水小节给一句人话，而不是空框。 */
await page.locator(SCOPE + '.bwsp-table tbody tr').nth(1).click();
await page.waitForTimeout(900);
const emptyFlow = await page.evaluate(() => ({
  flow: window.__bwwScreenPage?.('zhinang')?.detail.flow ?? null,
  raw: (document.querySelector('[data-screen-id="zhinang"] .bwsp-detail .bwsp-lines')
  ?? document.querySelector('[data-screen-id="zhinang"] .bwsp-detail .bwsp-empty'))?.textContent ?? '',
}));
check('没有消息的会话：流水 0 条', emptyFlow.flow === 0, emptyFlow.flow);
check('空流水给"这条会话还没有消息"（不是空白框）', /还没有消息/.test(emptyFlow.raw), emptyFlow.raw);
await page.locator(SCOPE + '.bwsp-detail:not(.bwsp-form) .bwsp-dhead .bwsp-btn').click();
await page.waitForTimeout(400);

/* ---- 7. 贴脸态翻页：会话页 9 条 → 第 2 页 4 行、第 3 页 1 行 ----
   翻页断言必须在贴脸态：3D 透视里页码按钮可能在视口外，Playwright click 会滚到超时。 */
await page.locator(SCOPE + '.bwsp-pager .bwsp-btn').last().click();
await page.waitForTimeout(900);
probe = await page.evaluate(() => window.__bwwScreenPage?.('zhinang'));
check('会话第 2 页 4 行、总数 9', probe?.list.page === 2 && probe?.list.rows === 4 && probe?.list.total === 9, probe?.list);
check('第 2 页请求带 current=2（参数名对上才换得了页）',
  convQueries.some((call) => call.current === '2' && call.size === '4'), convQueries);
rows = await readRows();
check('第 2 页换了一批行（行首是 c5 空标题）', rows[0]?.title === '未命名会话', rows[0]?.title);
await page.locator(SCOPE + '.bwsp-pager .bwsp-btn').last().click();
await page.waitForTimeout(900);
probe = await page.evaluate(() => window.__bwwScreenPage?.('zhinang'));
check('会话第 3 页 1 行（末页）', probe?.list.page === 3 && probe?.list.rows === 1, probe?.list);
const nextBtnDisabled = await page.locator(SCOPE + '.bwsp-pager .bwsp-btn').last().isDisabled();
check('末页禁用下一页', nextBtnDisabled === true, nextBtnDisabled);

/* ---- 8. 切到谋士名册：keyword + status + current/size 三参、状态三档 ---- */
await page.locator(SCOPE + '.bwsp-tab').nth(1).click();
await page.waitForTimeout(1200);
probe = await page.evaluate(() => window.__bwwScreenPage?.('zhinang'));
check('切到谋士名册页', probe?.tabs.length === 2 && probe?.active === 'asst-definitions', probe);
check('名册首屏 5 行、总数 5', probe?.list.rows === 5 && probe?.list.total === 5, probe?.list);
check('名册接口带 current/size（definitions/page 读 current）',
  defQueries.length > 0 && defQueries.every((call) => call.names.includes('current') && call.names.includes('size')
    && !call.names.includes('page')), defQueries.slice(0, 3));

const defRows = await page.evaluate(() =>
  [...document.querySelectorAll('[data-screen-id="zhinang"] .bwsp-table tbody tr')].map((tr) => {
    const cells = [...tr.querySelectorAll('td')];
    return {
      name: cells[0]?.textContent?.trim() ?? '',
      code: cells[1]?.textContent?.trim() ?? '',
      status: cells[2]?.textContent?.trim() ?? '',
      statusTone: cells[2]?.querySelector('.bwsp-badge')?.dataset.tone ?? '',
      scope: cells[3]?.textContent?.trim() ?? '',
    };
  }),
);
check('首行是漕务谋士', defRows[0]?.name === '漕务谋士', defRows[0]);
check('已发布绿标', defRows[0]?.status === '已发布' && defRows[0]?.statusTone === 'good', defRows[0]);
check('草稿灰标（第三行材价谋士）', defRows[2]?.status === '草稿' && defRows[2]?.statusTone === 'flat', defRows[2]);
check('已停用黄标（第五行旧班谋士）', defRows[4]?.status === '已停用' && defRows[4]?.statusTone === 'warn', defRows[4]);
check('知识范围空渲染成「全部」（不是裸空串）', defRows[1]?.scope === '全部', defRows[1]);

/* keyword + status 真的发给服务端并生效（假接口按参过滤，命中数变就是证据）。 */
await page.locator(SCOPE + '.bwsp-status').selectOption('published');
await page.waitForTimeout(900);
check('状态筛选带 status=published',
  defQueries.some((call) => call.status === 'published'), defQueries);
probe = await page.evaluate(() => window.__bwwScreenPage?.('zhinang'));
check('已发布只剩 2 位', probe?.list.rows === 2 && probe?.list.total === 2, probe?.list);
await page.locator(SCOPE + '.bwsp-status').selectOption('');
await page.locator(SCOPE + '.bwsp-search').fill('漕');
await page.waitForTimeout(900);
probe = await page.evaluate(() => window.__bwwScreenPage?.('zhinang'));
check('keyword=漕 模糊命中 2 位', probe?.list.rows === 2 && probe?.list.total === 2, probe?.list);

/* ---- 9. 谋士详情是对象型：fields 有值、flow 恒 0 ---- */
await page.locator(SCOPE + '.bwsp-search').fill('');
await page.waitForTimeout(900);
await page.locator(SCOPE + '.bwsp-table tbody tr').first().click();
await page.waitForTimeout(900);
probe = await page.evaluate(() => window.__bwwScreenPage?.('zhinang'));
check('详情走 /assistant/v1/definitions/{id}',
  defDetailCalls.length === 1 && defDetailCalls[0] === '/assistant/v1/definitions/d1', defDetailCalls);
check('对象型详情 8 个字段、无流水（与问策会话的数组型正好相反）',
  probe?.detail.fields === 8 && probe?.detail.flow === 0, probe?.detail);
check('详情标题取名号', probe?.detail.title === '漕务谋士', probe?.detail.title);
const detailValues = await page.evaluate(() =>
  [...document.querySelectorAll('[data-screen-id="zhinang"] .bwsp-kv dd')].map((dd) => dd.textContent?.trim() ?? ''),
);
check('详情里状态走字典（中文，不是裸的 published）', detailValues.includes('已发布'), detailValues);
check('详情里描述照原样', detailValues.includes('盯漕粮与运河水位'), detailValues);
await page.screenshot({ path: `${OUT}/153-zhinang-definition.png` });
await page.locator(SCOPE + '.bwsp-detail:not(.bwsp-form) .bwsp-dhead .bwsp-btn').click();
await page.waitForTimeout(400);
probe = await page.evaluate(() => window.__bwwScreenPage?.('zhinang'));
check('返回后名册列表还在', probe?.detail.open === false && probe?.list.rows === 5, probe);

/* ---- 10. Esc 退出（判层不判像素：贴墙退出后屏风在镜头里仍可能很大） ---- */
await page.keyboard.press('Escape');
await page.waitForTimeout(1300);
const exited = await page.evaluate(() => {
  const el = document.querySelector('[data-screen-id="zhinang"]');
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

/* ---- 11. 接口全挂时不白屏：有旧值标"陈旧"，列表给人话 ---- */
await page.route('**/agent/overview**', (route) =>
  route.fulfill({ status: 500, contentType: 'application/json', body: '{}' }),
);
await page.route('**/agent/v1/conversation/**', (route) =>
  route.fulfill({ status: 500, contentType: 'application/json', body: '{}' }),
);
await page.route('**/assistant/v1/definitions/**', (route) =>
  route.fulfill({ status: 500, contentType: 'application/json', body: '{}' }),
);
await page.evaluate(() => {
  const el = document.querySelector('[data-screen-id="zhinang"]');
  el?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
});
await page.waitForTimeout(1200);
await page.locator('[data-screen-id="zhinang"] .bwsp-tool .bwsp-btn', { hasText: '刷新' }).click();
await page.waitForTimeout(1500);
const degraded = await page.evaluate(() => {
  const probeNow = window.__bwwScreenPage?.('zhinang');
  const empty = document.querySelector('[data-screen-id="zhinang"] .bwsp-empty')?.textContent ?? '';
  const listWrap = document.querySelector('[data-screen-id="zhinang"] .bwsp-tablewrap');
  return {
    overview: probeNow?.overview,
    empty,
    listHidden: listWrap ? getComputedStyle(listWrap).display === 'none' : null,
  };
});
check('接口挂了但有旧值：概览标 stale 而不是 live', degraded.overview?.state === 'stale', degraded.overview);
check('列表失败时收起表格并给一句人话', degraded.listHidden === true && /未能取到/.test(degraded.empty), degraded);
await page.screenshot({ path: `${OUT}/154-zhinang-degraded.png` });

check('控制台无报错', errors.length === 0, errors.slice(0, 5));

console.log(`\nRESULT ${pass} 项通过 / ${fail} 项失败`);
await browser.close();
process.exit(fail === 0 ? 0 : 1);
