/**
 * 屏风业务页（S4 / T4.5 只读台账 → S10 可办事）：把一个"真业务页"装进屏风里。
 *
 * <p>与数据厅（`datahall.ts`）的分工：数据厅是<b>只读</b>的 3D 展厅，画在 Canvas 上；
 * 屏风页是<b>可交互</b>的真 DOM —— 搜索框能输入中文、表格能滚、行能点、
 * 详情能返回。两者共用同一份 `/<服务>/overview` 快照，数字不会两处不一致。</p>
 *
 * <p><b>为什么要一个通用渲染器，而不是给户部写死一张页：</b>S5 有 9 殿 + 12 坊，
 * 每殿都手写一张页，三周后就是 21 套各不相同的表格与分页逻辑。这里把
 * "取数 / 筛选 / 分页 / 详情 / 降级"做成一次，接入成本降为
 * {@link ScreenListPageSpec} 一条配置（见 `screenpages.ts`）。</p>
 *
 * <p>S10 起这台渲染器也<b>能办事</b>：{@link ScreenFormSpec} 生成一张纸面表单
 * （主表字段 + 可增删分录），{@link ScreenActionSpec} 在详情页挂上审核/取消这类
 * 状态动作。写操作与读共用 `worldApi` 的失败口径，403 说的是同一句"无此殿凭据"。</p>
 *
 * <p><b>三条硬约束</b>（与 `overview.ts` 同口径，都是踩过的坑）：</p>
 * <ol>
 *   <li>没权限不发请求：已知缺权限码直接显示"无此殿凭据"，不刷网关日志。</li>
 *   <li>永不抛：所有失败折成状态 + 一句人话，渲染层不需要 try/catch。</li>
 *   <li>概览挂了页面还在：概览（KPI/图表/入口）失败只是少一层，列表照常用本地
 *       登记表打开——屏风页不该因为"看一眼"的接口挂了就变成一块死板。</li>
 * </ol>
 */

import { fetchOverview, formatKpiValue, formatValue, type OverviewResult } from './overview';
import { currentLocale } from './uiLang';
import type { OverviewChart, OverviewSnapshot } from './overview.types';
import type {
  ScreenActionSpec,
  ScreenColumn,
  ScreenDetailSectionSpec,
  ScreenFieldSpec,
  ScreenFormSpec,
  ScreenListPageSpec,
} from './screenpages';
import type { ScreenTone } from './screen';
import {
  MOCK_DEFECT_CODES,
  mockBatchTrace,
  mockBatches,
  mockContracts,
  mockOrders,
  mockReports,
  mockTasks,
  mockWorkOrders,
  pushMockBatches,
} from './screenmock';
import { t, tf } from './screen-terms';
import { worldDelete, worldGet, worldPost, worldPut } from './worldApi';

/* ---------------------------------------------------------------- 类型 */

/** 一行业务数据（字段由后端决定，前端只按列配置取值） */
type Row = Record<string, unknown>;

/** 列表状态：ready 与 empty 分开，是为了区分"没查到"与"没数据" */
type ListState = 'idle' | 'loading' | 'ready' | 'empty' | 'denied' | 'error';

/** 屏风页选项 */
export interface ScreenPageOptions {
  /** 城内节点 key，与 city-layout.json 对齐（概览按它取数） */
  nodeKey: string;
  /** 概览路径，例如 `/erp/overview` */
  overviewPath: string;
  /** 概览要求的权限码；缺它则概览层显示"无凭据"，列表仍可用 */
  overviewPermission?: string;
  /** 本殿可用的列表页（key 与概览 `links[].key` 对齐） */
  pages: ScreenListPageSpec[];
  /** 取访问令牌；返回 null 视为未登录 */
  getToken: () => string | null;
  /** 取当前用户权限码；返回 null 表示未知（不预判，交给接口 403） */
  getPermissions?: () => string[] | null;
  /** 单次请求超时，默认 6 秒 */
  timeoutMillis?: number;
  /** 自动刷新间隔，默认 60 秒；设 0 关闭（e2e 断言"不自己变"时用） */
  refreshMillis?: number;
  /** 状态灯变化（绿/黄/红/灰），由屏风题头显示 */
  onTone?: (tone: ScreenTone) => void;
  /** 概览拿到标题/期间后回调，让屏风题头显示服务端口径 */
  onTitle?: (title: string, subtitle?: string) => void;
}

/** 给 e2e 的只读探针（正常路径不依赖它） */
export interface ScreenPageProbe {
  mounted: boolean;
  mocked: boolean;
  overview: { state: string; note: string; kpis: number; charts: number; alerts: number };
  tabs: { key: string; label: string; enabled: boolean }[];
  active: string | null;
  list: {
    state: ListState;
    rows: number;
    total: number;
    page: number;
    pages: number;
    keyword: string;
    status: string;
    error: string;
  };
  detail: {
    open: boolean;
    title: string;
    fields: number;
    lines: number;
    state: string;
    /** 流水型详情的行数（会话消息、日志轨迹） */
    flow: number;
    /** 分段表格（追溯的入库/出库）：一段一行，带各自的条数 */
    sections: { source: string; rows: number }[];
  };
  /** 新建表单：字段/分录行数与忙态，e2e 用来确认"表单真的开了、真的在交" */
  form: {
    open: boolean;
    busy: boolean;
    fields: number;
    lines: number;
    error: string;
    done: string;
  };
  /** 详情动作：露出几个按钮、正在办哪个、上次办成的提示 */
  actions: { available: number; busy: string | null; error: string; done: string };
}

/** 屏风页句柄 */
export interface ScreenPageHandle {
  /** 手动刷新（概览 + 当前列表） */
  refresh: () => Promise<void>;
  /**
   * 只重绘文案，不重新请求。
   *
   * <p>切语言时用它：表头、标签页、空态都是本地数据，不需要等网络；
   * 等 `refresh()` 回来再改文字会有一段"按钮已变、表格还是旧语言"的错位。</p>
   */
  relabel: () => void;
  dispose: () => void;
  probe: () => ScreenPageProbe;
  /** 仅 ?debug=1 暴露：注入一份确定的假数据，让无后端环境也能评审/断言 */
  mock: () => void;
}

/* ------------------------------------------------------- 活跃页登记表 */

/**
 * 已挂载的屏风页。
 *
 * <p><b>为什么放在模块里而不是让调用方维护清单。</b>以前 `city.ts` 手写了一个
 * 30 项的数组，新增一坊要同时改"挂载"和"清单"两处；漏改不会报错，只是切语言、
 * 批量刷新时那一页静默不跟随——正是最难发现的那种失效。登记表跟着
 * {@link mountScreenPage} / `dispose` 自动进出，新增坊天然被覆盖。</p>
 */
const LIVE_PAGES = new Set<ScreenPageHandle>();

/**
 * 当前挂载的屏风页数量（探针与门禁用）。
 *
 * @returns 活跃页数
 */
export function liveScreenPageCount(): number {
  return LIVE_PAGES.size;
}

/**
 * 让所有挂载中的屏风页就地重绘文案（切语言用）。
 */
export function relabelScreenPages(): void {
  for (const page of LIVE_PAGES) {
    page.relabel();
  }
}

/**
 * 刷新所有挂载中的屏风页（概览 + 当前列表）。
 *
 * <p>并发发出、单页失败不影响其他页：每页内部已经把失败折成状态，
 * 这里不需要 `allSettled` 再兜一层。</p>
 *
 * @returns 全部页面刷新完成后 resolve
 */
export async function refreshScreenPages(): Promise<void> {
  await Promise.all(Array.from(LIVE_PAGES, (page) => page.refresh()));
}

/* ---------------------------------------------------------------- 小工具 */

/** 建元素：整个模块只用它，避免 innerHTML 拼字符串（业务数据不可信） */
function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  cls?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}

/** 取数不抛的返回值 */
interface JsonResult {
  ok: boolean;
  status: number;
  data: unknown;
  error: string;
}

/** 缺权限且能确定时返回 true（未注入权限时留一次机会，真 403 再降级） */
function lacksPermission(permission: string | undefined, options: ScreenPageOptions): boolean {
  if (!permission) return false;
  const perms = options.getPermissions?.();
  if (!perms || perms.length === 0) return false;
  return !perms.includes(permission);
}

/**
 * 按列配置取一行里的值，支持 `a.b` 取嵌套字段。
 *
 * <p>只认对象与数组下标，不做表达式求值：列配置是代码里写死的，但业务数据不可信，
 * 走到一半遇到 `null` 就返回 `undefined`，交给单元格兜底成 `—` 或列的 `emptyText`。</p>
 *
 * @param row 一行数据
 * @param key 字段名，可带点
 * @returns 取到的值；路径断了给 undefined
 */
function pick(row: Row, key: string): unknown {
  if (!key.includes('.')) return row[key];
  let current: unknown = row;
  for (const part of key.split('.')) {
    if (current === null || typeof current !== 'object') return undefined;
    current = (current as Row)[part];
  }
  return current;
}

/** 数字兜底：字符串数字也认，非数字一律 0（NaN 会画成空白柱） */
function num(value: unknown): number {
  const n = typeof value === 'string' ? Number(value) : (value as number);
  return Number.isFinite(n) ? n : 0;
}

/* ---------------------------------------------------------------- 渲染 */

/**
 * 挂载一张屏风业务页。
 *
 * @param body 屏风内容区（`.bws-body`）
 * @param options 概览路径、列表配置、令牌与权限来源
 * @returns 句柄（刷新 / 销毁 / 探针 / 假数据）
 */
export function mountScreenPage(body: HTMLElement, options: ScreenPageOptions): ScreenPageHandle {
  const timeoutMillis = options.timeoutMillis ?? 6_000;
  const refreshMillis = options.refreshMillis ?? 60_000;
  const pagesByKey = new Map(options.pages.map((page) => [page.key, page]));

  /* 屏风立着但没进入（远处隔着 3D 看它）时，行、按钮都不该响应：
     玩家那一刻是在"走近"，不是在对着一张表操作。真正的点击要留给外层
     screen.ts 的"进屏风"，否则点一下行会先弹出详情、再被过场盖住。 */
  const engaged = (): boolean =>
    (body.closest('.bws-screen') as HTMLElement | null)?.dataset.focus === 'true';

  /* ---- 状态 ---- */
  let overview: OverviewResult | null = null;
  let activeKey: string | null = null;
  let rows: Row[] = [];
  /** 一次取回的整份数组（仅 `clientPaged` 页使用；其余页为空） */
  let allRows: Row[] = [];
  let total = 0;
  let page = 1;
  let keyword = '';
  let status = '';
  let listState: ListState = 'idle';
  let listError = '';
  let detail: {
    open: boolean;
    row: Row | null;
    data: Row | null;
    /** 详情接口返回整份数组时的流水行；对象型详情恒为 null */
    list: Row[] | null;
    state: 'idle' | 'loading' | 'ready' | 'error';
    error: string;
  } = { open: false, row: null, data: null, list: null, state: 'idle', error: '' };
  /**
   * 段级取数缓存（详见 {@link ScreenDetailSectionSpec.path}）。
   *
   * <p>key 是「单据 id + 段 source」：同一张单重新打开时直接复用，切到别的单
   * 不会串段。只在详情重新打开时整体清空——段数据属于一次"看这张单"。</p>
   */
  const sectionCache = new Map<string, { state: 'loading' | 'ready' | 'error'; items: Row[] }>();
  /** 已经发出去的段级请求：详情重绘很频繁，不挡住会一发一串同样的请求 */
  const sectionInflight = new Set<string>();
  let mocked = false;
  let mockData: Row[] | null = null;
  /** 这批演示数据属于哪张页：切标签后不重取就会拿采购单的行去填工单的列 */
  let mockPageKey: string | null = null;
  let disposed = false;
  let refreshTimer: number | null = null;
  let keywordTimer: number | null = null;
  /** 已铺过状态选项的页 key：切页时重建，避免"长度相同但选项不同"的脏下拉 */
  let statusPageKey: string | null = null;

  /** 新建表单：open 期间列表与详情都让位，屏风上只留这一张纸 */
  let form: { open: boolean; busy: boolean; error: string; done: string } = {
    open: false,
    busy: false,
    error: '',
    done: '',
  };
  /** 当前打开的表单规格：提交途中切页不会把规格一起换掉 */
  let formSpec: ScreenFormSpec | null = null;
  /**
   * 动作表单针对的那张单据；`null` 表示这是"新建"表单。
   *
   * <p>两者的差别只在两处：提交路径按这张单现算、成功后回到这张单的详情。
   * 版面、校验、分录渲染完全共用——收货单和采购单本来就是同一种纸。</p>
   */
  let formRow: Row | null = null;
  /**
   * 动作表单是从哪颗动作点开的。
   *
   * <p>提交成功后的本地效果（演示数据下的报工累加）挂在这颗动作上，不在表单规格上：
   * 同一张纸可能被两颗动作复用，而"记完账要动哪张表"是动作的事。</p>
   */
  let formAction: ScreenActionSpec | null = null;
  /** 详情动作的瞬时状态：busy 存动作 key，"点了哪个按钮"才亮得准 */
  let act: { busy: string | null; done: string; error: string } = {
    busy: null,
    done: '',
    error: '',
  };
  /** 页面级提示（开单成功这类"回到列表后还得知道"的一句话） */
  let notice = '';
  let noticeTimer: number | null = null;

  /* ---- DOM 骨架 ---- */
  const root = h('div', 'bwsp');
  const kpiBox = h('div', 'bwsp-kpis');
  const chartBox = h('div', 'bwsp-chart');
  const tabsBox = h('nav', 'bwsp-tabs');
  const tool = h('div', 'bwsp-tool');
  const search = h('input', 'bws-input bwsp-search');
  search.type = 'text';
  search.placeholder = t('搜索…');
  const statusSel = h('select', 'bws-input bwsp-status');
  /* 「新建」只在配置了 create 的页出现：审计日志、登录历史这类天生只读的台账
     多一个灰按钮只是噪音。权限不足时整颗按钮收起来，而不是点了才说没权限。 */
  const createBtn = h('button', 'bwsp-btn bwsp-primary bwsp-new', t('新建'));
  createBtn.type = 'button';
  createBtn.hidden = true;
  const refreshBtn = h('button', 'bwsp-btn', t('刷新'));
  refreshBtn.type = 'button';
  const countEl = h('span', 'bwsp-count', '');
  tool.append(search, statusSel, createBtn, refreshBtn, countEl);

  const mainBox = h('div', 'bwsp-main');
  const tableWrap = h('div', 'bwsp-tablewrap');
  const table = h('table', 'bws-list bwsp-table');
  const thead = h('thead');
  const tbody = h('tbody');
  table.append(thead, tbody);
  tableWrap.appendChild(table);
  const pager = h('div', 'bwsp-pager');
  const prevBtn = h('button', 'bwsp-btn', t('上一页'));
  const nextBtn = h('button', 'bwsp-btn', t('下一页'));
  prevBtn.type = 'button';
  nextBtn.type = 'button';
  const pageEl = h('span', 'bwsp-page', '');
  pager.append(prevBtn, pageEl, nextBtn);
  const emptyBox = h('div', 'bwsp-empty');
  mainBox.append(tableWrap, pager, emptyBox);

  const detailBox = h('section', 'bwsp-detail');
  const detailHead = h('div', 'bwsp-dhead');
  const backBtn = h('button', 'bwsp-btn', t('← 返回列表'));
  backBtn.type = 'button';
  const detailTitle = h('b', 'bwsp-dtitle', '');
  detailHead.append(backBtn, detailTitle);
  const detailBody = h('div', 'bwsp-dbody');
  detailBox.append(detailHead, detailBody);

  /* 新建表单：与详情同一块版面（一张纸、一个返回），只是中间换成可填的格子。
     不复用详情容器——详情是只读渲染，混进去以后"什么时候该清空"会变得难判。 */
  const formBox = h('section', 'bwsp-detail bwsp-form');
  const formHead = h('div', 'bwsp-dhead');
  const formBack = h('button', 'bwsp-btn', t('← 返回列表'));
  formBack.type = 'button';
  const formTitle = h('b', 'bwsp-dtitle', '');
  formHead.append(formBack, formTitle);
  const formFields = h('div', 'bwsp-formgrid');
  const formLinesWrap = h('div', 'bwsp-formlines');
  const formFoot = h('div', 'bwsp-formfoot');
  const formSubmit = h('button', 'bwsp-btn bwsp-primary', t('提交'));
  formSubmit.type = 'button';
  const formMsg = h('div', 'bwsp-formmsg', '');
  formFoot.append(formSubmit, formMsg);
  formBox.append(formHead, formFields, formLinesWrap, formFoot);

  const banner = h('div', 'bwsp-banner', '');
  banner.style.display = 'none';

  root.append(kpiBox, chartBox, tabsBox, tool, banner, mainBox, detailBox, formBox);
  body.appendChild(root);

  /* ---- 请求 ---- */

  /** 发起一次 GET 并拆掉 `{code,message,data}` 信封；任何失败都折成结果对象 */
  async function getJson(path: string, params?: Record<string, string>): Promise<JsonResult> {
    const result = await worldGet(path, {
      token: options.getToken(),
      timeoutMillis,
      query: params,
    });
    return { ok: result.ok, status: result.status, data: result.data, error: result.message };
  }

  /** 发一次 POST：与 GET 共用 thrownless 口径，调用方照旧只看 ok/message */
  async function postJson(path: string, payload?: unknown): Promise<JsonResult> {
    const result = await worldPost(path, {
      token: options.getToken(),
      timeoutMillis,
      body: payload,
    });
    return { ok: result.ok, status: result.status, data: result.data, error: result.message };
  }

  /** 发一次 PUT：整单保存类接口（MES 工单的状态流转）走这里 */
  async function putJson(path: string, payload?: unknown): Promise<JsonResult> {
    const result = await worldPut(path, {
      token: options.getToken(),
      timeoutMillis,
      body: payload,
    });
    return { ok: result.ok, status: result.status, data: result.data, error: result.message };
  }

  /** 发一次 DELETE：只给"删草稿"这种按单条删除的动作；不带体 */
  async function deleteJson(path: string): Promise<JsonResult> {
    const result = await worldDelete(path, {
      token: options.getToken(),
      timeoutMillis,
    });
    return { ok: result.ok, status: result.status, data: result.data, error: result.message };
  }

  /* ---- 概览层 ---- */

  function toneOf(result: OverviewResult | null): ScreenTone {
    if (!result) return 'idle';
    if (result.state === 'denied') return 'idle';
    if (result.state === 'live') {
      const alerts = result.snapshot?.alerts ?? [];
      return alerts.some((alert) => alert.level !== 'info') ? 'warn' : 'good';
    }
    if (result.state === 'stale') return 'warn';
    return 'bad';
  }

  async function loadOverview(): Promise<void> {
    // 演示数据模式下不再问后端：否则 60s 后的自动刷新会把注入的 KPI 冲成"未登录"
    if (mocked) return;
    const next = await fetchOverview(
      {
        nodeKey: options.nodeKey,
        path: options.overviewPath,
        permission: options.overviewPermission,
      },
      { getToken: options.getToken, getPermissions: options.getPermissions, timeoutMillis },
      overview,
    );
    if (disposed) return;
    overview = next;
    options.onTone?.(toneOf(next));
    if (next.snapshot) {
      options.onTitle?.(next.snapshot.title, next.snapshot.subtitle);
    }
    paintTabs();
    paintOverview();
  }

  /** 概览里的入口优先；概览不可用时退回本地登记表，屏风页不因概览挂了而消失 */
  function tabItems(): { key: string; label: string; enabled: boolean }[] {
    const links = overview?.snapshot?.links ?? [];
    if (links.length > 0) {
      return links.map((link) => {
        const spec = pagesByKey.get(link.key);
        return {
          key: link.key,
          /* 概览下发的 label 正常已由服务端按请求语言本地化，但调试注入的演示快照、
             以及尚未接 i18n 的新服务会原样送中文上来。t() 对英文是恒等映射
             （查不到即原文），所以统一过一遍既能兜住这两种情况，
             又不会把服务端已经译好的标签二次翻译。 */
          label: link.label ? t(link.label) : spec ? t(spec.title) : link.key,
          enabled: Boolean(spec) && !lacksPermission(spec?.permission, options),
        };
      });
    }
    return options.pages.map((spec) => ({
      key: spec.key,
      label: t(spec.title),
      enabled: !lacksPermission(spec.permission, options),
    }));
  }

  function activeSpec(): ScreenListPageSpec | null {
    return activeKey ? (pagesByKey.get(activeKey) ?? null) : null;
  }

  function paintTabs(): void {
    const items = tabItems();
    tabsBox.replaceChildren();
    if (items.length === 0) {
      tabsBox.hidden = true;
      return;
    }
    tabsBox.hidden = false;
    if (!activeKey || !items.some((item) => item.key === activeKey && item.enabled)) {
      const first = items.find((item) => item.enabled);
      activeKey = first ? first.key : activeKey;
    }
    for (const item of items) {
      const tab = h('button', 'bwsp-tab', item.label);
      tab.type = 'button';
      tab.dataset.tabKey = item.key;
      tab.dataset.active = String(item.key === activeKey);
      tab.disabled = !item.enabled;
      if (!item.enabled) tab.title = t('尚未接入或缺少权限');
      tab.addEventListener('click', () => {
        if (!engaged() || !item.enabled || item.key === activeKey) return;
        activeKey = item.key;
        page = 1;
        keyword = '';
        search.value = '';
        detail = { open: false, row: null, data: null, list: null, state: 'idle', error: '' };
        // 换页等于换台账：上一页的成功提示与表单不该跟过来
        act = { busy: null, done: '', error: '' };
        form = { open: false, busy: false, error: '', done: '' };
        formSpec = null;
        notice = '';
        paintTabs();
        paintTool();
        void loadList();
      });
      tabsBox.appendChild(tab);
    }
  }

  function paintOverview(): void {
    kpiBox.replaceChildren();
    const snapshot = overview?.snapshot ?? null;
    const kpis = snapshot?.kpis ?? [];
    if (kpis.length === 0) {
      kpiBox.hidden = true;
    } else {
      kpiBox.hidden = false;
      // 屏风高度有限：只放前 4 个，剩下的看列表与详情
      for (const kpi of kpis.slice(0, 4)) {
        const card = h('div', 'bwsp-kpi');
        card.dataset.tone = kpi.tone ?? 'flat';
        const value = h('b', 'bwsp-kpi-value', formatKpiValue(kpi, currentLocale()));
        /* 标签与提示词一律过 t()：正常链路里后端已按请求 Locale 出串，
           但调试注入的演示数据、以及尚未接 i18n 的新服务会把中文原样送上来——
           屏风是 1000px 的横屏，卡片上留一行「营收 · 未关闭」特别扎眼。
           英文进英文出（查不到即原文），重复翻译无害。 */
        const label = h(
          'span',
          'bwsp-kpi-label',
          kpi.hint ? `${t(kpi.label)} · ${t(kpi.hint)}` : t(kpi.label),
        );
        card.append(value, label);
        kpiBox.appendChild(card);
      }
    }
    paintChart(snapshot);
    paintTool();
    paintMain();
  }

  function paintChart(snapshot: OverviewSnapshot | null): void {
    chartBox.replaceChildren();
    const chart = snapshot?.charts?.[0];
    if (!chart) {
      chartBox.hidden = true;
      return;
    }
    chartBox.hidden = false;
    const head = h('div', 'bwsp-chart-head');
    head.append(h('span', 'bwsp-chart-title', t(chart.title)));
    if (overview?.state === 'stale') head.append(h('span', 'bwsp-badge', t('陈旧')));
    chartBox.appendChild(head);
    if (chart.type === 'line') {
      chartBox.appendChild(lineChart(chart));
    } else if (chart.type === 'donut') {
      chartBox.appendChild(donutChart(chart));
    } else {
      chartBox.appendChild(barChart(chart));
    }
  }

  function barChart(chart: OverviewChart): HTMLElement {
    const values = chart.series[0]?.values ?? [];
    const max = Math.max(1, ...values.map((value) => Math.abs(num(value))));
    /* 横向条形：屏风是 1000px 宽 620px 高的横屏，竖柱会把 3 个值摊在
       1100px 宽里、只剩几根发丝细的柱子；横条让"标签—长度—数值"一行读完。 */
    const wrap = h('div', 'bwsp-bars');
    chart.categories.forEach((category, index) => {
      const value = num(values[index]);
      const row = h('div', 'bwsp-barrow');
      const track = h('div', 'bwsp-bartrack');
      const bar = h('div', 'bwsp-bar');
      bar.style.width = `${Math.max(2, (Math.abs(value) / max) * 100)}%`;
      track.appendChild(bar);
      row.append(
        h('span', 'bwsp-barlabel', t(category)),
        track,
        h('span', 'bwsp-barval', formatValue(chart.format, value, currentLocale())),
      );
      wrap.appendChild(row);
    });
    return wrap;
  }

  /* 折线支持多条序列：发起 vs 办结这种"进 / 出"对比，只有画在同一张图上才有意义。
     早前这里只取 series[0]，第二条序列会被**静默丢弃**——图上看着完全正常，
     只是少了一半数。多条时按调色板分别描线，并补一个最小图例（两根线不加图例，
     看的人分不清哪根是发起）。 */
  function lineChart(chart: OverviewChart): Element {
    const palette = ['#a8702c', '#3f9e6e', '#4f7fa8', '#c9962f', '#8c6b9e'];
    const series =
      chart.series.length > 0 ? chart.series : [{ name: '数值', values: [] as number[] }];
    const slots = Math.max(chart.categories.length, ...series.map((item) => item.values.length));
    const all = series.flatMap((item) => item.values.map(num));
    const max = Math.max(1, ...all.map((value) => Math.abs(value)));
    const step = slots > 1 ? 100 / (slots - 1) : 100;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 100 34');
    /* **必须拉伸而不是等比缩放**：容器是 830×48（宽高比 17:1），viewBox 是 100:34（3:1）。
       默认 preserveAspectRatio="xMidYMid meet" 会按高度等比缩放，线只占中间约 17% 宽、
       两侧一大片空白——七座用折线的殿（时辰/政事/考功/通政/起居/度支/兵部）全是这个样子，
       而横轴标签是 space-between 铺满整宽的，线和标签对不上。 */
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('class', 'bwsp-line');
    series.forEach((item, index) => {
      const polyline = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
      polyline.setAttribute(
        'points',
        item.values
          .map(
            (value, position) =>
              `${(position * step).toFixed(2)},${(30 - (num(value) / max) * 26).toFixed(2)}`,
          )
          .join(' '),
      );
      polyline.setAttribute('fill', 'none');
      polyline.setAttribute('stroke', palette[index % palette.length]);
      /* 非等比缩放会把描边一起拉扁（竖线粗 8 倍、横线几乎消失）：
         non-scaling-stroke 让线宽按屏幕像素算，与缩放无关。 */
      polyline.setAttribute('vector-effect', 'non-scaling-stroke');
      polyline.setAttribute('stroke-width', '1.2');
      svg.appendChild(polyline);
    });
    const wrap = h('div', 'bwsp-linewrap');
    wrap.appendChild(svg);
    const labels = h('div', 'bwsp-barlabels');
    for (const category of chart.categories) labels.appendChild(h('span', '', t(category)));
    wrap.appendChild(labels);
    if (series.length > 1) {
      const legend = h('div', 'bwsp-legend');
      series.forEach((item, index) => {
        const entry = h('span', 'bwsp-legend-item');
        const dot = h('i', 'bwsp-dot');
        dot.style.background = palette[index % palette.length];
        entry.append(dot, h('span', '', t(item.name)));
        legend.appendChild(entry);
      });
      wrap.appendChild(legend);
    }
    return wrap;
  }

  function donutChart(chart: OverviewChart): Element {
    const values = (chart.series[0]?.values ?? []).map((value) => Math.max(0, num(value)));
    const sum = values.reduce((acc, value) => acc + value, 0) || 1;
    const wrap = h('div', 'bwsp-donutwrap');
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 42 42');
    svg.setAttribute('class', 'bwsp-donut');
    const palette = ['#a8702c', '#3f9e6e', '#4f7fa8', '#c9962f', '#8c6b9e', '#b5452f'];
    let offset = 0;
    values.forEach((value, index) => {
      const share = (value / sum) * 100;
      const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      circle.setAttribute('cx', '21');
      circle.setAttribute('cy', '21');
      circle.setAttribute('r', '15.915');
      circle.setAttribute('fill', 'none');
      circle.setAttribute('stroke', palette[index % palette.length]);
      circle.setAttribute('stroke-width', '6');
      circle.setAttribute('stroke-dasharray', `${share} ${100 - share}`);
      circle.setAttribute('stroke-dashoffset', String(25 - offset));
      svg.appendChild(circle);
      offset += share;
    });
    wrap.appendChild(svg);
    const legend = h('div', 'bwsp-legend');
    chart.categories.forEach((category, index) => {
      const item = h('span', 'bwsp-legend-item');
      item.append(
        h('i', 'bwsp-dot'),
        h(
          'span',
          '',
          `${t(category)} ${formatValue(chart.format, values[index] ?? 0, currentLocale())}`,
        ),
      );
      legend.appendChild(item);
    });
    wrap.appendChild(legend);
    return wrap;
  }

  /* ---- 工具栏 / 列表 ---- */

  function paintTool(): void {
    const spec = activeSpec();
    search.hidden = !spec?.keywordParam;
    if (spec?.searchPlaceholder) search.placeholder = t(spec.searchPlaceholder);
    statusSel.hidden = !spec?.statusParam;
    createBtn.hidden = !spec?.create || lacksPermission(spec.create.permission, options);
    if (spec?.statuses && statusPageKey !== spec.key) {
      statusPageKey = spec.key;
      statusSel.replaceChildren();
      for (const item of spec.statuses) {
        const option = h('option', '', t(item.label));
        option.value = item.value;
        statusSel.appendChild(option);
      }
      statusSel.value = status;
    }
    countEl.textContent =
      listState === 'ready' || listState === 'empty'
        ? tf('共 {total} 条 · 第 {page}/{pages} 页', {
            total,
            page,
            pages: pageCount(),
          })
        : '';
  }

  function pageCount(): number {
    return Math.max(1, Math.ceil(total / pageSize()));
  }

  function pageSize(): number {
    return activeSpec()?.pageSize ?? 8;
  }

  /**
   * 本地切页：只给 `clientPaged` 页用。
   *
   * <p>页码越界时先收回末页再切——刷新后列表变短是常事（会话被解散、消息被删），
   * 停在"第 3/2 页"会看到一片空白，而数据其实是有的。</p>
   */
  function slicePage(): void {
    total = allRows.length;
    const size = pageSize();
    const pages = Math.max(1, Math.ceil(total / size));
    if (page > pages) page = pages;
    if (page < 1) page = 1;
    rows = allRows.slice((page - 1) * size, page * size);
    listState = total === 0 ? 'empty' : 'ready';
  }

  /** 翻页：本地分页的页只切数组，其余页回后端取（保持原行为） */
  function stepPage(delta: number): void {
    const next = page + delta;
    if (next < 1 || next > pageCount()) return;
    page = next;
    if (activeSpec()?.clientPaged) {
      slicePage();
      paintTool();
      paintMain();
      return;
    }
    void loadList();
  }

  /**
   * 字节数排成可读文本（1024 进制）
   *
   * <p>不足 1KB 保留整数（"512 B"），其余一位小数——磁盘数字的用处是"量级对不对"，
   * 精确到字节只会把一列撑宽。</p>
   *
   * @param bytes 字节数
   * @returns 形如 "1.2 MB" 的文本
   */
  function formatBytes(bytes: number): string {
    if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB', 'TB'];
    let value = bytes;
    let unit = 0;
    while (value >= 1024 && unit < units.length - 1) {
      value /= 1024;
      unit += 1;
    }
    return unit === 0 ? `${Math.round(value)} B` : `${value.toFixed(1)} ${units[unit]}`;
  }

  function cellText(spec: ScreenListPageSpec, column: ScreenColumn, row: Row): string {
    const value = pick(row, column.key);
    switch (column.format) {
      case 'money':
      case 'count':
      case 'percent':
        return formatValue(column.format, num(value), currentLocale());
      case 'date':
        return typeof value === 'string' && value.length >= 10 ? value.slice(0, 10) : '—';
      /* 日期+时分：登录历史这类"同一天很多条"的表只显示日期等于没有时间信息，
         而屏风宽度又放不下秒。ISO 串按位置切，不做 new Date()——时区换算会把
         后端给的事件时间再挪一次，同一行在城里和后台显示成两个时刻。 */
      case 'datetime':
        return typeof value === 'string' && value.length >= 16
          ? `${value.slice(5, 10)} ${value.slice(11, 16)}`
          : typeof value === 'string' && value.length >= 10
            ? value.slice(0, 10)
            : '—';
      case 'status': {
        const key = String(value ?? '');
        /* 空值也认 emptyText（agent 会话的 scope 为空 = "全部"，不是缺失）；
           现存 status 列都没配 emptyText，行为不变。 */
        if (!key) return t(column.emptyText ?? '—');
        /* 列级字典优先：同一张表里可能混着两种状态空间（流程实例 + 它的审批链），
           两者状态码相同、含义不同，用页面级字典会把"待办"译成"运行中"且不报错。 */
        const map = column.statusMap ?? spec.statusMap;
        if (!map) return key;
        const direct = map[key]?.label;
        if (direct !== undefined) return t(direct);
        /* 逗号连接的多值字段（agent 会话的 scope 是 'code,doc' 这类白名单子集）：
           整键查不到时逐段翻译，认得的译成中文、不认得的保留原码——单值字段
           永远走 direct，多值字段才进这里，其余页不受影响。 */
        if (key.includes(',')) {
          return (
            key
              .split(',')
              .map((part) => t(map[part.trim()]?.label ?? part.trim()))
              .join('/') || key
          );
        }
        return key;
      }
      /* 字节数：1024 进制、一位小数。用 1024 而不是 1000 是因为后端
         配额/上限也是按 1024 算的，两边不一致时"刚满 50MB 却被拒"最难解释。 */
      case 'size':
        return formatBytes(num(value));
      default:
        return value === null || value === undefined || value === ''
          ? t(column.emptyText ?? '—')
          : String(value);
    }
  }

  function paintTable(): void {
    const spec = activeSpec();
    thead.replaceChildren();
    tbody.replaceChildren();
    if (!spec) return;
    const headRow = h('tr');
    for (const column of spec.columns) {
      const th = h('th', '', t(column.label));
      if (column.width) th.style.width = column.width;
      if (column.align === 'right') th.style.textAlign = 'right';
      headRow.appendChild(th);
    }
    thead.appendChild(headRow);

    for (const row of rows) {
      const tr = h('tr', 'bwsp-row');
      tr.dataset.rowId = String(row[spec.idKey ?? 'id'] ?? '');
      for (const column of spec.columns) {
        const td = h('td', '', '');
        if (column.align === 'right') td.style.textAlign = 'right';
        if (column.format === 'status') {
          const key = String(row[column.key] ?? '');
          const badge = h('span', 'bwsp-badge', cellText(spec, column, row));
          const map = column.statusMap ?? spec.statusMap;
          badge.dataset.tone = map?.[key]?.tone ?? 'flat';
          td.appendChild(badge);
        } else {
          td.textContent = cellText(spec, column, row);
          /* 列级语气：过期批次的效期这类"值合法但该被看见"的格子，只改颜色，
             不改内容——数字还是那个数字，改字就等于替后端编了个新字段。 */
          const tone = column.tone?.(row) ?? null;
          if (tone) td.dataset.tone = tone;
        }
        tr.appendChild(td);
      }
      tr.addEventListener('click', () => {
        if (!engaged()) return;
        void openDetail(row);
      });
      tbody.appendChild(tr);
    }
  }

  function paintMain(): void {
    const spec = activeSpec();
    const denied = Boolean(spec) && lacksPermission(spec?.permission, options);
    const showEmpty = listState !== 'ready' || rows.length === 0;

    /* 三种版面互斥：列表 / 详情 / 表单。表单独占整块屏——填单时旁边还挂着
       KPI 与图表，会让人以为那是个浮层，填一半就被数字分心。 */
    const formOpen = form.open && formSpec !== null;
    formBox.style.display = formOpen ? '' : 'none';
    /* 详情态要连列表容器一起收起：只把 tableWrap/pager 设 none，外层
       `.bwsp-main` 仍是 flex:1，会留出一条 120px 的空白把详情往下顶——
       屏风上看起来像"详情页从半页开始"，分录多几张就滚不出底。 */
    mainBox.style.display = formOpen || detail.open ? 'none' : '';
    detailBox.style.display = formOpen || !detail.open ? 'none' : '';
    banner.style.display = formOpen || detail.open || !notice ? 'none' : '';
    banner.textContent = notice;
    const chrome = formOpen || detail.open ? 'none' : '';
    kpiBox.style.display = chrome;
    chartBox.style.display = chrome;
    tabsBox.style.display = chrome;
    tool.style.display = chrome;
    if (formOpen) {
      paintForm();
      return;
    }

    tableWrap.style.display = detail.open ? 'none' : '';
    pager.style.display = detail.open ? 'none' : '';
    emptyBox.style.display = detail.open ? 'none' : '';
    if (!detail.open) {
      if (!spec) {
        emptyBox.textContent = t('本殿暂无可用页面');
        emptyBox.style.display = '';
        tableWrap.style.display = 'none';
        pager.style.display = 'none';
        return;
      }
      paintTable();
      if (showEmpty) {
        tableWrap.style.display = 'none';
        pager.style.display = 'none';
        emptyBox.style.display = '';
        emptyBox.replaceChildren(emptyCard(denied));
      } else {
        emptyBox.style.display = 'none';
        emptyBox.replaceChildren();
      }
      prevBtn.disabled = page <= 1;
      nextBtn.disabled = page >= pageCount();
      pageEl.textContent = `${page} / ${pageCount()}`;
      prevBtn.hidden = false;
      nextBtn.hidden = false;
      pageEl.hidden = false;
    } else {
      paintDetail();
    }
  }

  /**
   * 空态卡片。
   *
   * <p>以前这里只有一个居中的字符串加一个按钮，占着整块纸面却只有一行字——
   * 在 3D 里被放大到两三米宽，"未登录"三个小字飘在大白板中间，看着就像
   * 页面没加载完。告示纸的规矩是：先说为什么，再说怎么办。所以做成一张
   * 有封记、有标题、有一句说明的短牍。</p>
   *
   * <p>封记用纯 CSS 画（一个空心方印加一道横线），不放汉字——屏风支持中英
   * 双语，印面若要写字就得进词表，而"凭/空"这种单字翻成英文反而更怪。</p>
   */
  function emptyCard(denied: boolean): HTMLElement {
    const card = h('div', 'bwsp-empty-card');
    card.appendChild(h('div', 'bwsp-empty-mark'));
    card.appendChild(h('div', 'bwsp-empty-title', emptyText(denied)));
    if (listState === 'error' || listState === 'denied') {
      card.appendChild(
        h(
          'div',
          'bwsp-empty-hint',
          denied ? t('登名入城后即可查阅此殿台账') : t('稍后再试，或刷新此屏'),
        ),
      );
      const retry = h('button', 'bwsp-btn', t('重试'));
      retry.type = 'button';
      retry.addEventListener('click', () => void loadList());
      card.appendChild(retry);
    }
    return card;
  }

  function emptyText(denied: boolean): string {
    if (denied) return t('无此殿凭据 · 请联系主事申请权限');
    switch (listState) {
      case 'loading':
        return t('问询中…');
      case 'error':
        return tf('未能取到列表：{reason}', { reason: t(listError) });
      case 'denied':
        return listError ? t(listError) : t('无此殿凭据');
      case 'empty':
        return t('没有符合条件的记录');
      default:
        return t('暂无数据');
    }
  }

  /* ---- 新建表单 ---- */

  /** 页面级提示：开单成功后回到列表，得有一句话告诉人"成了" */
  function showNotice(text: string): void {
    notice = text;
    if (noticeTimer !== null) window.clearTimeout(noticeTimer);
    noticeTimer = window.setTimeout(() => {
      notice = '';
      noticeTimer = null;
      paintMain();
    }, 6_000);
    paintMain();
  }

  function openForm(): void {
    const spec = activeSpec();
    if (!spec?.create || lacksPermission(spec.create.permission, options)) return;
    formSpec = spec.create;
    formRow = null;
    formAction = null;
    form = { open: true, busy: false, error: '', done: '' };
    detail = { open: false, row: null, data: null, list: null, state: 'idle', error: '' };
    act = { busy: null, done: '', error: '' };
    paintMain();
  }

  /**
   * 打开一个动作的表单（收货、报工）。
   *
   * <p>详情<b>不关</b>：表单取消时应该退回这张单据，而不是退回列表——人是从
   * 单据上点进来的，退回列表等于让他重新找一遍。</p>
   */
  function openActionForm(item: ScreenActionSpec, row: Row): void {
    if (!item.form || lacksPermission(item.form.permission ?? item.permission, options)) return;
    formSpec = item.form;
    formRow = row;
    formAction = item;
    form = { open: true, busy: false, error: '', done: '' };
    act = { busy: null, done: '', error: '' };
    paintMain();
  }

  function closeForm(): void {
    form = { open: false, busy: false, error: '', done: '' };
    formSpec = null;
    formRow = null;
    formAction = null;
    paintMain();
  }

  /**
   * 一个主表字段的控件：下拉/文本域/数字/日期都从这里出，校验靠 data-field 找回来。
   *
   * @param seed 单据预填值（动作表单）；缺省用字段规格里的静态值
   */
  function fieldControl(field: ScreenFieldSpec, seed?: unknown): HTMLElement {
    const initial = seed !== undefined && seed !== null ? String(seed) : field.value;
    if (field.kind === 'select') {
      const select = h('select', 'bws-input');
      select.dataset.field = field.key;
      select.appendChild(new Option(t('请选择'), ''));
      for (const item of field.options ?? []) {
        select.appendChild(new Option(t(item.label), item.value));
      }
      if (initial !== undefined) select.value = initial;
      /* 远程选项是异步到的：初值必须交给它，等选项就位后再选一次。
         否则编辑档案时支部下拉停在「请选择」，保存被必填拦住——而人明明看见
         这一格填着支部（只是它被后来的 options 覆盖掉了）。 */
      if (field.optionsPath) void fillRemoteOptions(select, field, initial);
      return select;
    }
    if (field.kind === 'textarea') {
      const area = h('textarea', 'bws-input bwsp-textarea');
      area.rows = field.rows ?? 2;
      area.dataset.field = field.key;
      if (field.placeholder) area.placeholder = t(field.placeholder);
      if (initial !== undefined) area.value = initial;
      return area;
    }
    const input = h('input', 'bws-input');
    input.type =
      field.kind === 'number'
        ? 'number'
        : field.kind === 'date'
          ? 'date'
          : field.kind === 'datetime'
            ? 'datetime-local'
            : 'text';
    input.dataset.field = field.key;
    if (field.min !== undefined) input.min = String(field.min);
    if (field.step) input.step = field.step;
    if (field.placeholder) input.placeholder = t(field.placeholder);
    if (initial !== undefined) {
      /* 后端回的 LocalDateTime 常带秒（`2026-11-20T09:00:00`），
         datetime-local 只认到分。带秒的字符串在部分浏览器里会被直接清空，
         人看到的是"计划开工没填"——所以截到分钟再塞进去。 */
      input.value =
        field.kind === 'datetime' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(initial)
          ? initial.slice(0, 16)
          : initial;
    }
    return input;
  }

  /**
   * 异步填下拉选项（供应商、仓库这类主数据）。
   *
   * <p>取不到就留一句"主数据取不到"，而不是让整张表单打不开：至少人还知道
   * 这个功能存在、也看得见问题出在主数据上。</p>
   */
  async function fillRemoteOptions(
    select: HTMLSelectElement,
    field: {
      key: string;
      optionsPath?: string;
      optionsValueKey?: string;
      optionsLabelKey?: string;
    },
    /** 预填值：选项到位后再设一次，否则异步取回的主数据会把初值顶掉 */
    initial?: string,
  ): Promise<void> {
    const path = field.optionsPath;
    if (!path) return;
    if (mocked) {
      const demo = mockMasterOptions(field.key);
      for (const item of demo) select.appendChild(new Option(item.label, item.value));
      if (initial !== undefined && initial !== '') select.value = initial;
      return;
    }
    const result = await getJson(path, { current: '1', size: '50' });
    if (disposed) return;
    const payload = result.data as { records?: Row[] } | Row[] | null;
    const list = Array.isArray(payload) ? payload : (payload?.records ?? []);
    if (!result.ok || list.length === 0) {
      select.options[0].text = t('主数据取不到');
      return;
    }
    const valueKey = field.optionsValueKey ?? 'id';
    const labelKey = field.optionsLabelKey ?? 'name';
    for (const row of list) {
      const value = String(row[valueKey] ?? '');
      if (!value) continue;
      select.appendChild(new Option(String(row[labelKey] ?? value), value));
    }
    if (initial !== undefined && initial !== '') select.value = initial;
  }

  /**
   * 分录的一行：输入框 + 删除；删到下限以下自动补一行，免得留下一张空单。
   *
   * @param values 单据带过来的初值（动作表单：行号、物料、待收）
   * @param locked 行由单据决定时不给删除按钮——删一行等于丢一条收货行
   */
  function lineRow(
    lines: NonNullable<ScreenFormSpec['lines']>,
    values?: Record<string, unknown>,
    locked = false,
  ): HTMLElement {
    const tr = h('tr', 'bwsp-formline');
    for (const field of lines.fields) {
      const td = h('td');
      if (field.width) td.style.width = field.width;
      if (field.align === 'right') td.style.textAlign = 'right';
      const seeded = values?.[field.key];
      const initial = seeded !== undefined && seeded !== null ? String(seeded) : field.value;
      /* 下拉行（报工的不良明细选缺陷编码）：选项要么来自主数据，要么退化成一个
         "主数据取不到"的提示项——空下拉会让人以为这道工序没有缺陷可选。 */
      if (field.kind === 'select') {
        const select = h('select', 'bws-input');
        select.dataset.field = field.key;
        select.appendChild(new Option(t('请选择'), ''));
        /* 选项先就位、再设值：反过来那句 `select.value = initial` 会因为
           目标 option 还不存在而静默失败，预填的「甲方」变成"请选择" */
        for (const item of field.options ?? []) {
          select.appendChild(new Option(t(item.label), item.value));
        }
        if (initial !== undefined && initial !== '') select.value = initial;
        if (field.optionsPath) void fillRemoteOptions(select, field, initial);
        td.appendChild(select);
        tr.appendChild(td);
        continue;
      }
      const input = h('input', 'bws-input');
      input.type = field.kind === 'number' ? 'number' : field.kind === 'date' ? 'date' : 'text';
      input.dataset.field = field.key;
      if (field.kind === 'number') input.min = String(field.min ?? 0);
      if (initial !== undefined) input.value = initial;
      if (field.readOnly) {
        input.readOnly = true;
        /* readonly 而不是 disabled：disabled 的输入框不进表单提交，
           行号会跟着丢掉，收货就成了"第 undefined 行"。 */
        input.classList.add('is-ro');
      }
      td.appendChild(input);
      tr.appendChild(td);
    }
    if (locked) return tr;
    const ops = h('td', 'bwsp-lineops');
    const del = h('button', 'bwsp-btn', t('删'));
    del.type = 'button';
    del.addEventListener('click', () => {
      const tbodyEl = tr.parentElement;
      tr.remove();
      const min = lines.min ?? 1;
      if (tbodyEl && tbodyEl.querySelectorAll('tr.bwsp-formline').length < min) {
        tbodyEl.appendChild(lineRow(lines));
      }
    });
    ops.appendChild(del);
    tr.appendChild(ops);
    return tr;
  }

  function paintForm(): void {
    const spec = formSpec;
    if (!spec) return;
    formTitle.textContent = t(spec.title);
    formSubmit.textContent = t(spec.submitLabel ?? '提交');
    // 从单据打开的（收货）退回单据，从工具栏打开的退回列表
    formBack.textContent = formRow ? t('← 返回单据') : t('← 返回列表');
    /* 有分录时字段区不参与压缩（见 `.bwsp-form.has-lines`）：
       两类表单要滚的地方不一样，靠布局自己猜只会两边都被切一半。 */
    formBox.classList.toggle('has-lines', Boolean(spec.lines));

    const seed = formRow && spec.seed ? spec.seed(formRow) : {};
    formFields.replaceChildren();
    for (const field of spec.fields) {
      const cell = h('div', `bwsp-field${field.half ? ' is-half' : ''}`);
      const label = h('span', 'bwsp-flabel', t(field.label));
      if (field.required) label.classList.add('is-req');
      cell.append(label, fieldControl(field, seed[field.key]));
      if (field.hint) cell.appendChild(h('span', 'bwsp-fhint', t(field.hint)));
      formFields.appendChild(cell);
    }

    formLinesWrap.replaceChildren();
    formLinesWrap.hidden = !spec.lines;
    if (spec.lines) {
      const lineSpec = spec.lines;
      const locked = Boolean(lineSpec.fixed);
      const bar = h('div', 'bwsp-formbar');
      bar.appendChild(h('span', 'bwsp-h5', t(lineSpec.label)));
      const add = h('button', 'bwsp-btn', t('加一行'));
      add.type = 'button';
      add.addEventListener('click', () => {
        const tbodyEl = formLinesWrap.querySelector('tbody');
        if (!tbodyEl) return;
        if (tbodyEl.querySelectorAll('tr.bwsp-formline').length >= (lineSpec.max ?? 20)) return;
        tbodyEl.appendChild(lineRow(lineSpec));
      });
      // 行由单据带过来（收货）时不给"加一行"：新行没有行号，交上去只会被拒
      if (!locked) bar.appendChild(add);
      formLinesWrap.appendChild(bar);

      const tableEl = h('table', 'bws-list bwsp-formtable');
      const head = h('thead');
      const headRow = h('tr');
      for (const field of lineSpec.fields) {
        const th = h('th', '', t(field.label));
        if (field.width) th.style.width = field.width;
        if (field.align === 'right') th.style.textAlign = 'right';
        headRow.appendChild(th);
      }
      // 多出的这一列是删除按钮的位置：不给表头文字，否则屏风上会出现一个无意义的空格
      if (!locked) headRow.appendChild(h('th', '', ''));
      head.appendChild(headRow);
      const tbodyEl = h('tbody');
      const seeded = formRow && lineSpec.seed ? lineSpec.seed(formRow) : [];
      if (seeded.length > 0) {
        for (const values of seeded) tbodyEl.appendChild(lineRow(lineSpec, values, locked));
      } else {
        const count = Math.max(lineSpec.min ?? 1, 1);
        for (let i = 0; i < count; i += 1)
          tbodyEl.appendChild(lineRow(lineSpec, undefined, locked));
      }
      tableEl.append(head, tbodyEl);
      formLinesWrap.appendChild(tableEl);
    }
    paintFormMsg();
  }

  /** 只更新提交态与提示：重绘整张表单会把人已经填好的值清空 */
  function paintFormMsg(): void {
    formSubmit.disabled = form.busy;
    formMsg.className = `bwsp-formmsg${form.error ? ' is-bad' : ''}`;
    formMsg.textContent = form.busy ? t('提交中…') : form.error ? t(form.error) : '';
  }

  /**
   * 收集表单值并做就地校验。
   *
   * <p>返回 `bad` 而不是直接弹提示：调用方决定提示放哪（表单底部），
   * 校验本身不碰 DOM 状态，e2e 才能在无后端环境下断言"必填拦住了"。</p>
   */
  function formValues(): { body: Row | null; bad: string; badText?: string } {
    const spec = formSpec;
    if (!spec) return { body: null, bad: '' };
    const body: Row = {};
    let bad = '';
    let badText: string | undefined;

    for (const field of spec.fields) {
      const control = formFields.querySelector<HTMLInputElement>(`[data-field="${field.key}"]`);
      if (!control) continue;
      const raw = control.value.trim();
      if (raw === '') {
        control.classList.toggle('is-bad', Boolean(field.required));
        if (field.required && !bad) bad = field.label;
        continue;
      }
      control.classList.remove('is-bad');
      if (field.kind === 'number') {
        const value = Number(raw);
        const tooLow = Number.isFinite(value) && field.min !== undefined && value < field.min;
        if (!Number.isFinite(value) || tooLow) {
          control.classList.add('is-bad');
          if (!bad) {
            bad = field.label;
            badText = tooLow ? field.minText : undefined;
          }
          continue;
        }
        body[field.key] = value;
      } else if (field.kind === 'select') {
        // 主键类下拉：能转数字就转——后端是 @NotNull Long，字符串能过但不该赌
        body[field.key] = /^\d+$/.test(raw) ? Number(raw) : raw;
      } else {
        body[field.key] = raw;
      }
    }

    if (spec.lines) {
      const trs = [...formLinesWrap.querySelectorAll<HTMLElement>('tr.bwsp-formline')];
      const lines: Row[] = [];
      for (const tr of trs) {
        const line: Row = {};
        /* 先判这一行到底动过没有：没动过的空行是"没填明细"，不是"缺了必填"。
           按字段逐个判必填，会让"不良 0 但明细默认留了一行"直接提交不了——
           而这恰恰是最常见的报工（全合格）。 */
        let filled = false;
        for (const field of spec.lines.fields) {
          const control = tr.querySelector<HTMLInputElement>(`[data-field="${field.key}"]`);
          if ((control?.value ?? '').trim() !== '') {
            filled = true;
            break;
          }
        }
        if (!filled) {
          for (const el of tr.querySelectorAll('.bws-input.is-bad')) el.classList.remove('is-bad');
          continue;
        }
        for (const field of spec.lines.fields) {
          const control = tr.querySelector<HTMLInputElement>(`[data-field="${field.key}"]`);
          const raw = control?.value.trim() ?? '';
          if (raw === '') {
            control?.classList.toggle('is-bad', Boolean(field.required));
            if (field.required && !bad) bad = field.label;
            continue;
          }
          control?.classList.remove('is-bad');
          if (field.kind === 'number') {
            const value = Number(raw);
            const tooLow = Number.isFinite(value) && field.min !== undefined && value < field.min;
            if (!Number.isFinite(value) || tooLow) {
              control?.classList.add('is-bad');
              if (!bad) {
                bad = field.label;
                badText = tooLow ? field.minText : undefined;
              }
              continue;
            }
            // submit: false 的是参照列（物料、待收），命令体里没有它
            if (field.submit !== false) line[field.key] = value;
          } else if (field.submit !== false) {
            line[field.key] = raw;
          }
        }
        // 整行没动的空行不提交：加了行却没填是手误，不是"要一条空分录"
        if (filled) lines.push(line);
      }
      if (lines.length < (spec.lines.min ?? 1) && !bad) bad = spec.lines.label;
      /* 行数组的键名由契约定：采购/收货叫 lines，合同叫 parties */
      body[spec.lines.key ?? 'lines'] = lines;
    }
    return { body, bad, badText };
  }

  async function submitForm(): Promise<void> {
    const spec = formSpec;
    if (!spec || form.busy) return;
    const { body, bad, badText } = formValues();
    if (!body || bad) {
      form = {
        ...form,
        error: badText ? t(badText) : tf('请填写 {field}', { field: t(bad) }),
      };
      paintFormMsg();
      return;
    }

    /* 跨字段规则（合格 + 不良 = 报工数量这类）：单字段校验各自都过，
       合起来不合法时只有这里拦得住，而且要在发请求之前拦。 */
    const rejected = spec.validate?.(body);
    if (rejected) {
      form = { ...form, error: t(rejected) };
      paintFormMsg();
      return;
    }

    /* 字段键值对不等于命令体：报工要带单据 id、合计要现算，都由表单自己拼。
       没有 `body` 的表单（采购单、工单）照旧原样提交。 */
    const target = formRow;
    const payload = spec.body ? spec.body(target ?? {}, body) : body;

    form = { ...form, busy: true, error: '', done: '' };
    paintFormMsg();
    const doneText = spec.doneText ?? '已提交';
    const path = typeof spec.path === 'function' ? spec.path(target ?? {}, body) : spec.path;

    if (mocked) {
      if (target) {
        /* 动作表单也要把状态推过去：派工是"填一张单再提交"的动作，
           只记了已派工数量却把状态留在待派工，屏风上就成了"派了但没派"。 */
        if (formAction?.nextStatus) target.status = formAction.nextStatus;
        /* 动作表单优先走动作自带的本地效果（报工累加、完工落数）；
           有 nextStatus 的（取消/退款这类纯状态流转）只推状态，不再兜底——
           兜底那套是采购收货的"加已收量、推收货状态"，落到订单上会把
           CANCELLED 覆盖成 APPROVED。 */
        if (formAction?.mock) {
          formAction.mock(target, payload);
        } else if (!formAction?.nextStatus) {
          mockAction(target, body);
        }
        /* 演示数据是同一份数组，改动就地生效：重取一次当前页即可 */
        const idKey = activeSpec()?.idKey ?? 'id';
        const fresh = (mockData ?? []).find(
          (item) => String(item[idKey] ?? '') === String(target[idKey] ?? ''),
        );
        form = { open: false, busy: false, error: '', done: doneText };
        formSpec = null;
        formRow = null;
        formAction = null;
        applyMockPage();
        if (fresh && detail.open) {
          detail = { ...detail, row: fresh, data: fresh };
          act = { busy: null, done: doneText, error: '' };
          paintMain();
          return;
        }
        showNotice(doneText);
        return;
      }
      mockCreate(body);
      form = { open: false, busy: false, error: '', done: doneText };
      formSpec = null;
      formRow = null;
      formAction = null;
      applyMockPage();
      showNotice(doneText);
      return;
    }

    const result =
      spec.method === 'PUT' ? await putJson(path, payload) : await postJson(path, payload);
    if (disposed) return;
    if (!result.ok) {
      // 表单不关：后端说"为什么不成"（供应商停用、收货数量超量…）时，
      // 人还得在原表单上改，关掉就等于让他从头再填一遍
      form = { ...form, busy: false, error: result.error };
      paintFormMsg();
      return;
    }
    form = { open: false, busy: false, error: '', done: doneText };
    formSpec = null;
    formRow = null;
    formAction = null;
    await refresh();
    if (disposed) return;
    /* 动作表单办完要回单据：状态、已收金额、剩下的收货按钮都变了，
       直接回列表会让人以为"点了没反应"。 */
    if (target && detail.open) {
      await openDetail(target);
      if (disposed) return;
      act = { busy: null, done: doneText, error: '' };
      paintMain();
      return;
    }
    showNotice(doneText);
  }

  /* ---- 详情 ---- */

  /**
   * 画一张流水表（详情分录、会话消息、追溯流水共用）。
   *
   * <p>抽出来是因为三种详情都要"表头 + 状态灯 + 语气 + 右对齐"这一份逻辑；
   * 各写一遍时，后来补的列级语气只加在了列表上，流水表里的过期日期就还是黑的。</p>
   */
  function flowTable(
    spec: ScreenListPageSpec,
    columns: ScreenColumn[],
    items: Row[],
    /** true = 不内滚：一屏里有多段表时，交给详情区统一滚（否则会出现两层滚动条） */
    flat = false,
  ): HTMLElement {
    const wrap = h('div', flat ? 'bwsp-lines is-flat' : 'bwsp-lines');
    const table = h('table', 'bws-list');
    const head = h('thead');
    const headRow = h('tr');
    for (const column of columns) {
      const th = h('th', '', t(column.label));
      if (column.align === 'right') th.style.textAlign = 'right';
      headRow.appendChild(th);
    }
    head.appendChild(headRow);
    const body = h('tbody');
    for (const item of items) {
      const tr = h('tr');
      for (const column of columns) {
        const td = h('td');
        if (column.align === 'right') td.style.textAlign = 'right';
        if (column.format === 'status') {
          /* 流水里的状态列与主表同一套灯标：问/答、成功/失败这些列没有灯色
             就只能靠字面区分，扫一眼读不出来。 */
          const badge = h('span', 'bwsp-badge', cellText(spec, column, item));
          const statusMap = column.statusMap ?? spec.statusMap;
          badge.dataset.tone = statusMap?.[String(item[column.key] ?? '')]?.tone ?? 'flat';
          td.appendChild(badge);
        } else {
          td.textContent = cellText(spec, column, item);
          const tone = column.tone?.(item) ?? null;
          if (tone) td.dataset.tone = tone;
        }
        tr.appendChild(td);
      }
      body.appendChild(tr);
    }
    table.append(head, body);
    wrap.appendChild(table);
    return wrap;
  }

  function paintDetail(): void {
    const spec = activeSpec();
    detailBody.replaceChildren();
    if (!spec || !detail.data) {
      detailTitle.textContent = t('详情');
      detailBody.appendChild(
        h('div', 'bwsp-empty', detail.state === 'loading' ? t('问询中…') : t('暂无详情')),
      );
      return;
    }
    const row = detail.data;
    detailTitle.textContent = String(
      pick(row, spec.titleKey ?? spec.columns[0]?.key ?? 'id') ?? t('详情'),
    );

    if (spec.detailFields && spec.detailFields.length > 0) {
      const grid = h('dl', 'bwsp-kv');
      for (const field of spec.detailFields) {
        grid.appendChild(h('dt', '', t(field.label)));
        const dd = h('dd', '');
        if (field.format === 'status') {
          const key = String(pick(row, field.key) ?? '');
          const badge = h('span', 'bwsp-badge', cellText(spec, field, row));
          const map = field.statusMap ?? spec.statusMap;
          badge.dataset.tone = map?.[key]?.tone ?? 'flat';
          dd.appendChild(badge);
        } else {
          dd.textContent = cellText(spec, field, row);
          /* 详情里同样按列语气上色：列表上标红的过期批次，点开以后不该变回普通黑字 */
          const tone = field.tone?.(row) ?? null;
          if (tone) dd.dataset.tone = tone;
        }
        grid.appendChild(dd);
      }
      detailBody.appendChild(grid);
    }

    if (spec.detailList) {
      const items = detail.list ?? [];
      const listSpec = spec.detailList;
      detailBody.appendChild(
        h(
          'h5',
          'bwsp-h5',
          tf('{label} · {count} 条', { label: t(listSpec.label ?? '明细'), count: items.length }),
        ),
      );
      if (items.length === 0) {
        detailBody.appendChild(
          h(
            'div',
            'bwsp-empty',
            detail.state === 'loading'
              ? t('取其中…')
              : detail.state === 'error'
                ? t('读取失败，明细不可用')
                : t(listSpec.emptyText ?? '没有明细'),
          ),
        );
      } else {
        detailBody.appendChild(flowTable(spec, listSpec.columns, items));
      }
    }

    /* 分段表格（追溯的入库/出库）：数据在详情响应里，一段一个数组。
       配了 path 的段自己发一次请求（跨模块数据，一个响应装不下）。
       缺权限的那段整段不画——"看不见"和"确实没有"画成同一张空表就是骗人。 */
    for (const section of spec.detailSections ?? []) {
      if (lacksPermission(section.permission, options)) continue;
      if (lacksPermission(section.pathPermission, options)) continue;
      const owner = detail.row ?? row;
      const key = sectionKey(section, owner);
      let raw: unknown;
      let sectionState: 'idle' | 'loading' | 'ready' | 'error' = 'ready';
      if (section.path) {
        if (mocked) {
          raw = section.mock?.(owner) ?? [];
        } else {
          const cached = sectionCache.get(key);
          if (cached) {
            raw = cached.items;
            sectionState = cached.state;
          } else {
            raw = [];
            sectionState = 'loading';
            void ensureSection(section, owner, key);
          }
        }
      } else {
        raw = detail.data[section.source];
        sectionState = detail.state;
      }
      const items = Array.isArray(raw) ? (raw as Row[]) : [];
      detailBody.appendChild(
        h(
          'h5',
          'bwsp-h5',
          items.length > 0
            ? tf('{label} · {count} 条', { label: t(section.label), count: items.length })
            : t(section.label),
        ),
      );
      if (items.length === 0) {
        detailBody.appendChild(
          h(
            'div',
            /* 一屏里有好几段：空态不能把剩下的地方全占了，否则"这批没出库"
               看起来像整页没内容 */
            'bwsp-empty is-inline',
            sectionState === 'loading' || sectionState === 'idle'
              ? t('取其中…')
              : sectionState === 'error'
                ? t(section.errorText ?? '读取失败，明细不可用')
                : t(section.emptyText ?? '没有记录'),
          ),
        );
      } else {
        detailBody.appendChild(flowTable(spec, section.columns, items, true));
      }
    }

    const lineSource = spec.lineSource ?? 'lines';
    const lines = Array.isArray(row[lineSource]) ? (row[lineSource] as Row[]) : [];
    if (spec.lineColumns && spec.lineColumns.length > 0 && lines.length > 0) {
      detailBody.appendChild(h('h5', 'bwsp-h5', tf('分录 · {count} 行', { count: lines.length })));
      const wrap = h('div', 'bwsp-lines');
      const tableEl = h('table', 'bws-list');
      const head = h('thead');
      const headRow = h('tr');
      for (const column of spec.lineColumns) {
        const th = h('th', '', t(column.label));
        if (column.align === 'right') th.style.textAlign = 'right';
        headRow.appendChild(th);
      }
      head.appendChild(headRow);
      const bodyEl = h('tbody');
      for (const line of lines) {
        const tr = h('tr');
        for (const column of spec.lineColumns) {
          const td = h('td');
          if (column.align === 'right') td.style.textAlign = 'right';
          if (column.format === 'status') {
            /* 分录里的状态列与主表同一套灯标（原件/快照这类角色列没有灯色
               就只能靠字面区分，扫一眼读不出来）。 */
            const badge = h('span', 'bwsp-badge', cellText(spec, column, line));
            const lineMap = column.statusMap ?? spec.statusMap;
            badge.dataset.tone = lineMap?.[String(line[column.key] ?? '')]?.tone ?? 'flat';
            td.appendChild(badge);
          } else {
            td.textContent = cellText(spec, column, line);
          }
          tr.appendChild(td);
        }
        bodyEl.appendChild(tr);
      }
      tableEl.append(head, bodyEl);
      wrap.appendChild(tableEl);
      detailBody.appendChild(wrap);
    }

    const remark = row.remark;
    if (typeof remark === 'string' && remark.trim() !== '') {
      detailBody.appendChild(h('p', 'bwsp-note', tf('备注：{remark}', { remark })));
    }
    if (detail.state === 'error') {
      detailBody.appendChild(
        h('p', 'bwsp-note', tf('详情未能取到：{reason}', { reason: t(detail.error) })),
      );
    }
    const bar = actionBar(row);
    if (bar) detailBody.appendChild(bar);
  }

  /**
   * 详情底部的动作条（审核 / 取消 …）。
   *
   * <p>按状态过滤而不是全部列出置灰：坐在对面的人看到"已收货"的单上还有
   * 一颗灰"审核"，只会想"这屏坏了"。不适用就不出现。</p>
   */
  function actionBar(row: Row): HTMLElement | null {
    const spec = activeSpec();
    const actions = (spec?.actions ?? []).filter(
      (item) => (!item.when || item.when(row)) && !lacksPermission(item.permission, options),
    );
    if (actions.length === 0 && !act.done && !act.error) return null;
    const box = h('div', 'bwsp-actions');
    for (const item of actions) {
      const btn = h(
        'button',
        `bwsp-btn bwsp-act is-${item.tone ?? 'flat'}`,
        act.busy === item.key ? t('办理中…') : t(item.label),
      );
      btn.type = 'button';
      btn.dataset.action = item.key;
      btn.disabled = act.busy !== null;
      btn.addEventListener('click', () => {
        /* 要填单的动作（收货）先开表单；审核、取消这类一点就办完的直接发请求 */
        if (item.form) {
          openActionForm(item, row);
          return;
        }
        void runAction(item, row);
      });
      box.appendChild(btn);
    }
    if (act.done) box.appendChild(h('span', 'bwsp-note is-good', t(act.done)));
    if (act.error) box.appendChild(h('span', 'bwsp-note is-bad', t(act.error)));
    return box;
  }

  /** 办一个动作：确认 → POST → 重取列表与详情。失败留在原地，成功留一句话 */
  async function runAction(item: ScreenActionSpec, row: Row): Promise<void> {
    if (act.busy !== null) return;
    // 不可撤销的动作才配 confirm；只读的审核也弹一次，免得误触
    if (item.confirm && !window.confirm(t(item.confirm))) return;

    act = { busy: item.key, done: '', error: '' };
    paintDetail();

    if (mocked) {
      /* 演示数据里的删除要把行真的拿掉：只改状态的话，列表上那张"已删除"的单
         还在原地，评审时会被当成"删除没生效"。 */
      if (item.method === 'DELETE') {
        const idKey = activeSpec()?.idKey ?? 'id';
        const at = (mockData ?? []).findIndex(
          (row0) => String(row0[idKey] ?? '') === String(row[idKey] ?? ''),
        );
        if (at >= 0) mockData?.splice(at, 1);
        detail = { open: false, row: null, data: null, list: null, state: 'idle', error: '' };
        act = { busy: null, done: item.doneText ?? '已删除', error: '' };
        applyMockPage();
        showNotice(item.doneText ?? '已删除');
        return;
      }
      // 演示数据：本地改状态，证明"动作 → 重绘"这条链路是通的
      if (item.nextStatus) row.status = item.nextStatus;
      /* 只改状态不够：拆工序要真的拆出工序行，开工要真的把任务推到生产中，
         否则"拆完切到任务页还是空的"这件事会被当成功能没做 */
      item.mock?.(row);
      act = { busy: null, done: item.doneText ?? '已办理', error: '' };
      paintDetail();
      return;
    }

    const path = item.path?.(row);
    if (!path) {
      // 配置错误：既没有表单也没有路径，点了什么也不会发生——说清楚，别装成"成功了"
      act = { busy: null, done: '', error: '动作未配置提交路径' };
      paintDetail();
      return;
    }
    /* 动作可以带体（整单 PUT 的状态流转）也可以不带（`/{id}/approve` 式端点）：
       不带体时传 undefined，才能与"空对象体"区分开——Spring 里前者不会触发
       `@RequestBody`，后者会，混起来至少有一边 400。 */
    const payload = item.body?.(row);
    const result =
      item.method === 'DELETE'
        ? /* 删除没有体：后端是 `@DeleteMapping`，带体反而有可能被中间层吃掉 */
          await deleteJson(path)
        : item.method === 'PUT'
          ? await putJson(path, payload)
          : await postJson(path, payload);
    if (disposed) return;
    if (!result.ok) {
      act = { busy: null, done: '', error: result.error };
      paintDetail();
      return;
    }
    act = { busy: null, done: item.doneText ?? '已办理', error: '' };
    /* 删掉之后不能还停在详情上：这张单已经没了，再按 id 去取详情只会拿到 404，
       而屏风上会显示一张"字段全是旧值、按钮还亮着"的幽灵单据。 */
    if (item.method === 'DELETE') {
      detail = { open: false, row: null, data: null, list: null, state: 'idle', error: '' };
      await refresh();
      if (disposed) return;
      showNotice(item.doneText ?? '已删除');
      return;
    }
    /* 后端多半把改完的实体回给我们（采购审核、工单 PUT 都是）：拿它盖在旧行上，
       详情里的状态与新按钮就能当帧对齐。只靠 refresh() 不够——列表重取回来是
       另一批对象，`detail.row` 还指着原来那一份，状态与按钮会停在动作前。 */
    const patched =
      result.data && typeof result.data === 'object' ? { ...row, ...(result.data as Row) } : null;
    // 办完状态变了：列表里的灯色与详情的按钮都得跟着变，不能靠本地猜
    await refresh();
    if (disposed) return;
    if (detail.open) {
      const idKey = activeSpec()?.idKey ?? 'id';
      const fresh =
        patched ??
        rows.find((item) => String(item[idKey] ?? '') === String(row[idKey] ?? '')) ??
        detail.row ??
        row;
      await openDetail(fresh);
      if (disposed) return;
      // openDetail 会重置动作提示，成功那一句要放回去
      act = { busy: null, done: item.doneText ?? '已办理', error: '' };
    }
    paintMain();
  }

  /**
   * 详情接口把主体包在一层里时摊平（追溯的 `{batch, inbound, outbound}`）。
   *
   * <p>外层键覆盖内层：这样 `inbound/outbound` 留在顶层，`batchNo` 这些字段
   * 也能按原名读——`detailFields` 与列语气一个字都不用改。</p>
   */
  function unwrapDetail(data: Row, key: string | undefined): Row {
    if (!key) return data;
    const inner = data[key];
    if (!inner || typeof inner !== 'object' || Array.isArray(inner)) return data;
    return { ...(inner as Row), ...data };
  }

  /** 段级缓存的键：单据 id + 段名。切到别的单不会串段，重开同一张单直接复用 */
  function sectionKey(
    section: ScreenDetailSectionSpec,
    owner: Record<string, unknown> | null,
  ): string {
    const idKey = activeSpec()?.idKey ?? 'id';
    return `${owner ? String(owner[idKey] ?? '') : ''}|${section.source}`;
  }

  /**
   * 段级取数：只有配了 `path` 的段会走到这里。
   *
   * <p>失败只把这一段标成"读不到"，不把整张详情打成错误页——批次信息与
   * 入库/出库流水都还在，少一段不该让人以为整个追溯坏了。</p>
   */
  async function ensureSection(
    section: ScreenDetailSectionSpec,
    owner: Row,
    key: string,
  ): Promise<void> {
    if (!section.path || sectionInflight.has(key) || sectionCache.has(key)) return;
    sectionInflight.add(key);
    sectionCache.set(key, { state: 'loading', items: [] });
    const result = await getJson(section.path(owner));
    sectionInflight.delete(key);
    if (disposed) return;
    const payload = result.data as { records?: Row[] } | Row[] | null;
    const items = Array.isArray(payload) ? payload : (payload?.records ?? []);
    sectionCache.set(key, {
      state: result.ok ? 'ready' : 'error',
      items: result.ok ? items : [],
    });
    const current = detail.row ?? detail.data;
    /* 只在还看着这张单时重绘：人可能已经切走，重绘会把当前界面冲掉 */
    if (detail.open && current && sectionKey(section, current) === key) paintMain();
  }

  async function openDetail(row: Row): Promise<void> {
    const spec = activeSpec();
    if (!spec) return;
    act = { busy: null, done: '', error: '' };
    /* 换了单就换一套段数据：上一张单的"领用到工单"留在这里会被当成本单的 */
    sectionCache.clear();
    detail = { open: true, row, data: row, list: null, state: 'ready', error: '' };
    paintMain();
    /* 演示数据：需要拆包的详情（批次追溯）没有真接口可打，用本地流水现算一份。
       少了这一步，?debug=1 下点开批次只有九个字段、两段空表——评审时看不出追溯长什么样。 */
    if (mocked) {
      if (!spec.detailUnwrap) return;
      detail = {
        open: true,
        row,
        /* 演示数据走同一条拆包路径：不拆的话标题取不到批次号、
           九个字段全是「—」，只有两段流水能看。 */
        data: unwrapDetail(mockBatchTrace(row), spec.detailUnwrap),
        list: null,
        state: 'ready',
        error: '',
      };
      paintMain();
      return;
    }
    if (!spec.detailPath) return;
    const id = String(row[spec.idKey ?? 'id'] ?? '');
    if (!id) return;
    detail.state = 'loading';
    paintMain();
    const result = await getJson(spec.detailPath(id));
    if (disposed) return;
    if (result.ok && Array.isArray(result.data)) {
      // 流水型详情（会话消息、日志轨迹）：数组本身就是内容，没有"字段"可读。
      // 标题仍用列表行的那一列，屏风上不至于只剩一个空标题。
      detail = {
        open: true,
        row,
        data: row,
        list: result.data as Row[],
        state: 'ready',
        error: '',
      };
    } else if (result.ok && result.data && typeof result.data === 'object') {
      detail = {
        open: true,
        row,
        data: unwrapDetail(result.data as Row, spec.detailUnwrap),
        list: null,
        state: 'ready',
        error: '',
      };
    } else {
      // 详情失败不清空：列表行里已有的字段仍然可读，只是少了分录
      detail = { open: true, row, data: row, list: null, state: 'error', error: result.error };
    }
    paintMain();
  }

  /* ---- 列表取数 ---- */

  function applyMockPage(): void {
    const spec = activeSpec();
    if (!spec) return;
    // 演示数据是"每张页一份"：切到工单页还拿采购单的行去填，第一列全是空的
    if (mockPageKey !== spec.key) {
      mockData = mockRows();
      mockPageKey = spec.key;
    }
    if (!mockData) return;
    const filtered = mockData.filter((row) => {
      if (status && spec.statusParam && String(row.status ?? '') !== status) return false;
      if (!keyword) return true;
      /* 关键字扫所有字符串字段，而不是写死 docNo/supplierName：
         采购单搜"单号/供应商/物料"，工单搜"编码/物料"，写死三个键的话，
         换一张页搜索框就变成"按了没反应"。 */
      const hay = Object.values(row)
        .filter((value) => typeof value === 'string' || typeof value === 'number')
        .join(' ')
        .toLowerCase();
      return hay.includes(keyword.toLowerCase());
    });
    total = filtered.length;
    const size = pageSize();
    const start = (page - 1) * size;
    rows = filtered.slice(start, start + size);
    listState = total === 0 ? 'empty' : 'ready';
    listError = '';
    paintTool();
    paintMain();
  }

  async function loadList(): Promise<void> {
    const spec = activeSpec();
    if (!spec || disposed) return;
    if (mocked) {
      applyMockPage();
      return;
    }
    if (!options.getToken()) {
      listState = 'denied';
      listError = '未登录';
      total = 0;
      rows = [];
      allRows = [];
      paintTool();
      paintMain();
      return;
    }
    if (lacksPermission(spec.permission, options)) {
      listState = 'denied';
      listError = '无此殿凭据';
      total = 0;
      rows = [];
      allRows = [];
      paintTool();
      paintMain();
      return;
    }
    listState = 'loading';
    paintTool();
    paintMain();
    /* 本地分页的接口（IM 会话列表）不认 current/size，带上只会让网关日志里
       多两个没人读的参数；取回整份后由 slicePage 切。
       分页参数名可覆盖（舆图司的围栏接口读 page/size）：字段名对不上时服务端
       会忽略参数、永远返回第 1 页，页码照样从 1 变到 3 且不报错——这类"看着
       在翻页、其实没翻"的坑只能靠配置对齐，不能靠猜。 */
    const params: Record<string, string> = spec.clientPaged
      ? {}
      : {
          [spec.pageParam ?? 'current']: String(page),
          [spec.sizeParam ?? 'size']: String(pageSize()),
        };
    if (spec.keywordParam && keyword) params[spec.keywordParam] = keyword;
    if (spec.statusParam && status) params[spec.statusParam] = status;
    const result = await getJson(spec.listPath, params);
    if (disposed) return;
    if (!result.ok) {
      listState = result.status === 401 || result.status === 403 ? 'denied' : 'error';
      listError = result.error;
      total = 0;
      rows = [];
      allRows = [];
    } else {
      const data = (result.data ?? {}) as Row;
      const records = Array.isArray(data)
        ? (data as unknown as Row[])
        : Array.isArray(data.records)
          ? (data.records as Row[])
          : [];
      if (spec.clientPaged) {
        allRows = records;
        slicePage();
      } else {
        rows = records;
        total = num(data.total ?? records.length);
        listState = rows.length === 0 ? 'empty' : 'ready';
      }
      listError = '';
    }
    paintTool();
    paintMain();
  }

  /* ---- 交互 ---- */

  search.addEventListener('input', () => {
    keyword = search.value.trim();
    if (keywordTimer !== null) window.clearTimeout(keywordTimer);
    // 260ms：短到"打完就出结果"，长到不会每敲一个字打一次网关
    keywordTimer = window.setTimeout(() => {
      page = 1;
      void loadList();
    }, 260);
  });

  statusSel.addEventListener('change', () => {
    if (!engaged()) return;
    status = statusSel.value;
    page = 1;
    void loadList();
  });

  prevBtn.addEventListener('click', () => {
    if (!engaged() || page <= 1) return;
    stepPage(-1);
  });

  nextBtn.addEventListener('click', () => {
    if (!engaged() || page >= pageCount()) return;
    stepPage(1);
  });

  refreshBtn.addEventListener('click', () => {
    if (!engaged()) return;
    void refresh();
  });

  createBtn.addEventListener('click', () => {
    if (!engaged()) return;
    openForm();
  });

  formBack.addEventListener('click', () => {
    if (!engaged()) return;
    closeForm();
  });

  formSubmit.addEventListener('click', () => {
    if (!engaged()) return;
    void submitForm();
  });

  backBtn.addEventListener('click', () => {
    if (!engaged()) return;
    sectionCache.clear();
    detail = { open: false, row: null, data: null, list: null, state: 'idle', error: '' };
    act = { busy: null, done: '', error: '' };
    paintMain();
  });

  /** 概览 + 当前列表一起刷：两处数字来自同一时刻，不会出现"KPI 是新的、列表是旧的" */
  async function refresh(): Promise<void> {
    if (mocked) {
      applyMockPage();
      return;
    }
    await loadOverview();
    await loadList();
  }

  /**
   * 只重绘文案，不发请求（切语言用）。
   *
   * <p>状态筛选项按页缓存，切语言时必须让缓存失效——否则下拉里仍是旧语言，
   * 而表头和标签已经变了，同一块屏上两种语言并存。</p>
   */
  function relabel(): void {
    statusPageKey = null;
    // 控件文案是挂载时创建的一次性节点，不重绘就得单独改
    search.placeholder = t('搜索…');
    refreshBtn.textContent = t('刷新');
    createBtn.textContent = t('新建');
    prevBtn.textContent = t('上一页');
    nextBtn.textContent = t('下一页');
    backBtn.textContent = t('← 返回列表');
    formBack.textContent = t('← 返回列表');
    formSubmit.textContent = t(formSpec?.submitLabel ?? '提交');
    paintTabs();
    paintOverview();
    paintTool();
    paintMain();
  }

  /* ---- 启动 ---- */

  paintTabs();
  paintOverview();
  void refresh();

  if (refreshMillis > 0) {
    refreshTimer = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      void refresh();
    }, refreshMillis);
  }

  /* ---- 句柄 ---- */

  function mockSnapshot(): OverviewSnapshot {
    return {
      service: options.nodeKey,
      nodeKey: options.nodeKey,
      title: '户部',
      subtitle: '经营驾驶舱 · 演示数据',
      generatedAt: new Date().toISOString(),
      state: 'live',
      kpis: [
        { key: 'revenue', label: '营收', value: 1234567.89, format: 'money', tone: 'good' },
        { key: 'orders', label: '订单', value: 4321, format: 'count', tone: 'flat' },
        { key: 'alerts', label: '预警', value: 2, format: 'count', tone: 'warn', hint: '未关闭' },
      ],
      charts: [
        {
          key: 'pnl',
          title: '本期 营收 / 成本 / 利润',
          type: 'bar',
          format: 'money',
          categories: ['营收', '成本', '利润'],
          series: [{ name: '金额', values: [1234567.89, 700000, 534567.89] }],
        },
      ],
      alerts: [{ level: 'warning', text: '有 2 条未关闭预警', count: 2 }],
      /* 演示概览的入口清单要与真接口同形：真链路是服务端按权限下发 links，
         这里就按挂载的页表逐条发。只发当前页那一颗，多页的殿在演示数据下
         看起来像"只有一页"——而多页正是 S11 要验的东西。 */
      links: options.pages.map((page) => ({
        key: page.key,
        label: page.title,
        path: page.listPath,
        permission: page.permission,
      })),
      notes: ['演示数据 · 仅 ?debug=1 下注入'],
    };
  }

  /**
   * 演示用的主数据（仅 ?debug=1 注入）。
   *
   * <p>为什么连主数据都要假一份：真实链路的表单靠"远程下拉"才能提交，
   * 没有这份假主数据，无后端环境里表单永远停在"主数据取不到"，
   * 新建流程一步都走不到，也就没法当回归用例。</p>
   */
  function mockMasterOptions(key: string): { value: string; label: string }[] {
    if (key === 'supplierId') {
      return ['东海铜业', '云梦木行', '中原铁器'].map((name, index) => ({
        value: String(index + 1),
        label: t(name),
      }));
    }
    /* 产线/班组不共用仓库那份假数据：派工表单里出现"中枢仓"当产线，
       截图评审时是个连演示数据都算不上的错。 */
    if (key === 'lineId') {
      return ['总装一线', '机加二线'].map((name, index) => ({
        value: String(index + 1),
        label: t(name),
      }));
    }
    if (key === 'teamId') {
      return ['甲班', '乙班'].map((name, index) => ({
        value: String(index + 1),
        label: t(name),
      }));
    }
    /* 缺陷码用编码做值（与后端 `MesMasterDataVO.code` 对齐）：
       演示里选的编码会原样进报工命令体，和后端补名称的快照是同一条路。 */
    if (key === 'defectCode') {
      return MOCK_DEFECT_CODES.map((item) => ({ value: item.code, label: t(item.name) }));
    }
    return ['中枢仓', '东市仓'].map((name, index) => ({
      value: String(index + 1),
      label: t(name),
    }));
  }

  /** 演示建单：按提交的主表 + 分录拼一行塞到列表头部，顺着 id 取一个像样的单号 */
  function mockCreate(body: Row): void {
    if (!mockData) return;
    const id = Math.max(0, ...mockData.map((row) => Number(row.id) || 0)) + 1;
    /* 工单没有分录，形状与采购单完全不同：按同一段代码拼，会拼出一条
       有 docNo 没 code 的"工单"，列表上第一列永远是空的。 */
    if (activeSpec()?.key === 'work-orders') {
      mockData.unshift({
        id,
        code: String(body.code ?? ''),
        name: String(body.name ?? ''),
        status: 'RECEIVED',
        erpOrderNo: '',
        itemCode: body.itemCode ?? '',
        itemName: body.itemName ?? '',
        plannedQuantity: Number(body.plannedQuantity ?? 0),
        uom: body.uom ?? '件',
        routingVersion: body.routingVersion ?? '',
        priority: body.priority === 'URGENT' ? 'URGENT' : 'NORMAL',
        plannedStart: body.plannedStart ?? '',
        plannedEnd: body.plannedEnd ?? '',
        remark: body.remark ?? '',
      });
      return;
    }
    /* 合同：主表里没有 docNo，单号由后端按类别生成；分录叫 parties，
       每方都有角色。按采购单那套拼会拼出一张「有 supplierName 没 title」的单。 */
    if (activeSpec()?.key === 'contracts') {
      const parties = Array.isArray(body.parties) ? (body.parties as Row[]) : [];
      /* 序号取现有编号的最大值 +1，不数行数：删过一张再建，按行数会撞号，
         列表上出现两张 CT-2026-0007 比缺号更像个 bug。 */
      const seq =
        Math.max(
          0,
          ...mockData.map((row0) => Number(String(row0.code ?? '').match(/-(\d+)$/)?.[1] ?? 0)),
        ) + 1;
      mockData.unshift({
        id,
        code: `CT-2026-${String(seq).padStart(4, '0')}`,
        title: String(body.title ?? ''),
        category: String(body.category ?? 'OTHER'),
        amount: Number(body.amount ?? 0),
        currency: String(body.currency ?? 'CNY'),
        status: 'DRAFT',
        currentVersion: 1,
        effectiveDate: body.effectiveDate ?? '',
        expireDate: body.expireDate ?? '',
        daysToExpire: body.expireDate
          ? Math.round((new Date(`${body.expireDate}T00:00:00`).getTime() - Date.now()) / 86400000)
          : null,
        remark: body.remark ?? '',
        createTime: new Date().toISOString().slice(0, 19),
        updateTime: new Date().toISOString().slice(0, 19),
        parties: parties.map((party, index) => ({ ...party, id: id * 10 + index + 1 })),
        versions: [
          {
            id: id * 10 + 90,
            versionNo: 1,
            changeNote: '初始版本',
            status: 'DRAFT',
            createTime: new Date().toISOString().slice(0, 19),
          },
        ],
        flows: [],
      });
      return;
    }
    const lines = Array.isArray(body.lines) ? (body.lines as Row[]) : [];
    const amount = lines.reduce(
      (sum, line) => sum + Number(line.quantity ?? 0) * Number(line.unitPrice ?? 0),
      0,
    );
    const supplierId = String(body.supplierId ?? '');
    const supplier =
      mockMasterOptions('supplierId').find((item) => item.value === supplierId)?.label ?? '—';
    const today = new Date().toISOString().slice(0, 10);
    mockData.unshift({
      id,
      docNo: `PO-${today.slice(0, 7).replace('-', '')}-${String(id).slice(-4)}`,
      supplierName: supplier,
      docDate: String(body.docDate ?? today),
      expectedDate: body.expectedDate ?? '',
      status: 'DRAFT',
      currency: body.currency ?? 'CNY',
      totalAmount: amount,
      receivedAmount: 0,
      remark: body.remark ?? '',
      lines: lines.map((line, index) => ({
        ...line,
        lineNo: index + 1,
        // 行金额自己算：分录里 quantity/unitPrice 有值而 amount 是 0，看起来像算错了
        amount: Number(line.quantity ?? 0) * Number(line.unitPrice ?? 0),
      })),
    });
  }

  /**
   * 演示办理（收货）：把数量记到单据行上并按行重算状态。
   *
   * <p>不这么做就没有"收货后变成部分收货/已收货"这回事——按钮点完屏风上
   * 什么都不变，e2e 也就验不出"动作 → 重绘"这条链路。</p>
   */
  function mockAction(row: Row, body: Row): void {
    const incoming = Array.isArray(body.lines) ? (body.lines as Row[]) : [];
    const rowLines = Array.isArray(row.lines) ? (row.lines as Row[]) : [];
    for (const line of incoming) {
      const target = rowLines.find((item) => Number(item.lineNo) === Number(line.lineNo));
      if (!target) continue;
      target.receivedQuantity = Number(target.receivedQuantity ?? 0) + Number(line.quantity ?? 0);
    }
    /* 填了批次号就登记批次：不登记，切到批次页还是那几条种子，"收了带批次的货"
       这件事在城里的另一半就看不见了。 */
    pushMockBatches(row, incoming);
    const fully =
      rowLines.length > 0 &&
      rowLines.every((item) => Number(item.receivedQuantity ?? 0) >= Number(item.quantity ?? 0));
    const any = rowLines.some((item) => Number(item.receivedQuantity ?? 0) > 0);
    row.status = fully ? 'RECEIVED' : any ? 'PARTIALLY_RECEIVED' : 'APPROVED';
    row.receivedAmount = rowLines.reduce(
      (sum, item) => sum + Number(item.receivedQuantity ?? 0) * Number(item.unitPrice ?? 0),
      0,
    );
  }

  /**
   * 工单形状的演示数据。
   *
   * <p>搬到 `screenmock.ts` 去了：工序任务与报工记录要按工单号挂上去，
   * 拆工序动作还要往任务表里加行——三份数据得住在一起，否则"拆完工序回任务页
   * 看不见新行"这类问题只能靠对两份写死的工单号。</p>
   */
  function mockWorkOrderRows(): Row[] {
    return mockWorkOrders();
  }

  function mockRows(): Row[] {
    const key = activeSpec()?.key;
    if (key === 'work-orders') return mockWorkOrderRows();
    if (key === 'work-order-tasks') return mockTasks();
    if (key === 'production-reports') return mockReports();
    if (key === 'stock-batches') return mockBatches();
    if (key === 'orders') return mockOrders();
    if (key === 'contracts') return mockContracts();
    const statuses = ['DRAFT', 'APPROVED', 'PARTIALLY_RECEIVED', 'RECEIVED', 'CLOSED', 'CANCELLED'];
    const suppliers = ['东海铜业', '云梦木行', '中原铁器', '江南丝坊', '西凉马场'];
    // 20 条 = 4 页（每页 6 条）：足够验证"翻页后不是同一批行"
    return Array.from({ length: 20 }, (_, index) => {
      const status = statuses[index % statuses.length];
      /* 已收量跟着状态走，不再随便填一半：草稿/已审核的单"已收 20.2 万"
         比订单总额还大，截图评审时一眼就是假数据。 */
      const lines = Array.from({ length: 12 }, (_, lineIndex) => {
        const quantity = 4 + lineIndex;
        const received =
          status === 'RECEIVED'
            ? quantity
            : status === 'PARTIALLY_RECEIVED'
              ? Math.floor(quantity / 2)
              : 0;
        const unitPrice = 1550 + lineIndex * 35;
        return {
          lineNo: lineIndex + 1,
          itemCode: `MT-${String(index + 1).padStart(3, '0')}-${lineIndex + 1}`,
          itemName: lineIndex % 2 === 0 ? '青铜锭' : '辅料',
          uom: '件',
          quantity,
          receivedQuantity: received,
          unitPrice,
          amount: quantity * unitPrice,
        };
      });
      /* 合计由分录算出来，不另编一个数：单头与分录对不上，是"演示数据"
         最容易被当成真 bug 的地方。 */
      const totalAmount = lines.reduce((sum, line) => sum + line.amount, 0);
      const receivedAmount = lines.reduce(
        (sum, line) => sum + line.receivedQuantity * line.unitPrice,
        0,
      );
      return {
        id: 9000 + index,
        docNo: `PO-202611-${String(index + 1).padStart(4, '0')}`,
        supplierName: suppliers[index % suppliers.length],
        docDate: `2026-11-${String((index % 20) + 1).padStart(2, '0')}`,
        expectedDate: `2026-12-${String((index % 20) + 1).padStart(2, '0')}`,
        status,
        currency: 'CNY',
        totalAmount,
        receivedAmount,
        // 备注会走 `备注：{remark}` 模板显示，读起来像界面词而不是业务数据，跟着语言走
        remark: index === 0 ? t('演示数据：首行带备注') : '',
        lines,
      };
    });
  }

  const handle: ScreenPageHandle = {
    refresh,
    relabel,
    dispose: () => {
      disposed = true;
      LIVE_PAGES.delete(handle);
      if (refreshTimer !== null) window.clearInterval(refreshTimer);
      if (keywordTimer !== null) window.clearTimeout(keywordTimer);
      if (noticeTimer !== null) window.clearTimeout(noticeTimer);
      root.remove();
    },
    probe: () => ({
      mounted: root.isConnected,
      mocked,
      overview: {
        state: overview?.state ?? 'idle',
        note: overview?.note ?? '',
        kpis: overview?.snapshot?.kpis?.length ?? 0,
        charts: overview?.snapshot?.charts?.length ?? 0,
        alerts: overview?.snapshot?.alerts?.length ?? 0,
      },
      tabs: tabItems(),
      active: activeKey,
      list: {
        state: listState,
        rows: rows.length,
        total,
        page,
        pages: pageCount(),
        keyword,
        status,
        error: listError,
      },
      detail: {
        open: detail.open,
        title: detailTitle.textContent ?? '',
        fields: spec0Fields(),
        lines: detailLines(),
        flow: detailFlow(),
        sections: detailSections(),
        state: detail.state,
      },
      form: {
        open: form.open,
        /** create = 工具栏新建；action = 从某张单据上点开的动作表单（收货） */
        mode: formRow ? 'action' : 'create',
        busy: form.busy,
        fields: formSpec?.fields.length ?? 0,
        lines: formLinesWrap.querySelectorAll('tr.bwsp-formline').length,
        error: form.error,
        done: form.done,
      },
      actions: {
        available: detailBody.querySelectorAll('.bwsp-act').length,
        busy: act.busy,
        error: act.error,
        done: act.done,
      },
    }),
    mock: () => {
      mocked = true;
      mockData = mockRows();
      mockPageKey = activeSpec()?.key ?? null;
      sectionCache.clear();
      detail = { open: false, row: null, data: null, list: null, state: 'idle', error: '' };
      form = { open: false, busy: false, error: '', done: '' };
      formSpec = null;
      formRow = null;
      act = { busy: null, done: '', error: '' };
      overview = {
        nodeKey: options.nodeKey,
        state: 'live',
        note: '演示数据',
        updatedAt: Date.now(),
        snapshot: mockSnapshot(),
      };
      if (!activeKey) {
        activeKey = tabItems().find((item) => item.enabled)?.key ?? options.pages[0]?.key ?? null;
      }
      listState = 'ready';
      options.onTone?.(toneOf(overview));
      paintTabs();
      paintOverview();
      applyMockPage();
    },
  };

  /** 探针里数详情字段/分录，不把整行数据抛给 e2e（体积大且含业务字段） */
  function spec0Fields(): number {
    const spec = activeSpec();
    return detail.open && detail.data && spec?.detailFields ? spec.detailFields.length : 0;
  }

  function detailLines(): number {
    const spec = activeSpec();
    if (!detail.open || !detail.data || !spec) return 0;
    const lines = detail.data[spec.lineSource ?? 'lines'];
    return Array.isArray(lines) ? lines.length : 0;
  }

  /** 探针里数"流水"行数：消息类详情有没有真的取到，e2e 只能从这里看 */
  function detailFlow(): number {
    return detail.open && detail.list ? detail.list.length : 0;
  }

  /** 分段表格各自的条数：e2e 用它确认"点开批次真的有入库/出库两段" */
  function detailSections(): { source: string; rows: number }[] {
    const spec = activeSpec();
    if (!detail.open || !detail.data || !spec?.detailSections) return [];
    return (
      spec.detailSections
        /* 缺权限的那段没画，探针里也不该报数——否则"看不见"与"有数据"在探针上一样 */
        .filter((section) => !lacksPermission(section.permission, options))
        .map((section) => {
          const raw = detail.data?.[section.source];
          return { source: section.source, rows: Array.isArray(raw) ? raw.length : 0 };
        })
    );
  }

  // 自注册：挂载即进入活跃表，切语言/批量刷新不需要调用方维护清单
  LIVE_PAGES.add(handle);

  return handle;
}
