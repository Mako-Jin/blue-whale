// ERP 语言回归：英文态逐路由断言零中文，并验证切语言后文案即时跟随。
//
// 三条口径（与 crm / oa 一致）：
// 1. 取数全打桩、夹具值一律英文——后端原样返回的自由文本若写成中文，会被误判成界面写死中文。
// 2. 每个路由都走真实外壳（含 38 项菜单），菜单文案与页面文案在同一棵树里一起扫。
// 3. 断言同时扫 textContent 与 placeholder/title/aria-label/alt——只扫文本会漏掉属性里的文案。
//
// erp 是 PageKind 状态切换（无路由表）：initialPage() 读 window.location.pathname，
// 用例前先 pushState 到目标路径再渲染。

import { fireEvent, render, screen } from '@testing-library/react';
import { App as AntdApp } from 'antd';
import { PLATFORM_USER_KEY, UI_LANG_STORAGE_KEY } from '@bluewhale/whale-auth';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import App from './App';
import { AntdLocaleProvider as LocaleProvider, I18nProvider as Provider, useI18n } from './i18n';
import * as biApi from './api/bi';
import * as erpApi from './api/erp';
import * as financeApi from './api/finance';
import * as hrApi from './api/hr';
import * as masterdataApi from './api/masterdata';
import * as mfgApi from './api/mfg';
import * as qcApi from './api/qc';
import * as scmApi from './api/scm';

const CJK = /[\u4e00-\u9fff]/;

/**
 * 接口层整体打桩：工厂从真实模块取键名，新增接口自动纳入，
 * 不会因为漏写一个 vi.fn() 在运行期炸成 TypeError（那不是文案问题，会掩盖文案问题）。
 *
 * 同步实现也给上：页面会在首屏直接调用 helper（如 hrStatusLabel），
 * vi.fn() 裸调返回 undefined，作为 children 会触发整树静默空渲染。
 */
/** 空数据桩：同步可读 .records、await/.then 可用（兼容两种消费方式） */
function makeFallback(): unknown[] {
  const fb = Object.assign([] as unknown[], { records: [], total: 0, current: 1, size: 10 });
  Object.defineProperty(fb, 'then', {
    // resolve 一个不含 then 的副本：resolve 自身（thenable）会让 Promise 无限解包直至 OOM
    value: (onFulfilled?: (v: unknown) => unknown) =>
      Promise.resolve(
        Object.assign([] as unknown[], { records: [], total: 0, current: 1, size: 10 }),
      ).then(onFulfilled),
    enumerable: false,
  });
  return fb;
}

function autoMock(actual: object): Record<string, unknown> {
  // 字面量构造（勿引用模块级变量：vi.mock 工厂被提升到顶层，那时它们尚未初始化）
  const fallback = makeFallback();
  const mocked: Record<string, unknown> = {};
  Object.entries(actual).forEach(([key, value]) => {
    if (typeof value === 'function') {
      const fn = vi.fn();
      fn.mockResolvedValue(fallback);
      if (key.endsWith('Label')) {
        // 状态文案 helper（hrStatusLabel/scmStatusLabel）会同步出现在按钮 children 里：
        // 同步调用拿到 Promise/undefined 会让 React 19 挂起整树（静默空渲染），必须给字符串
        fn.mockImplementation((value0: unknown) => String(value0));
      } else {
        fn.mockImplementation(() => fallback);
      }
      mocked[key] = fn;
    } else {
      mocked[key] = value;
    }
  });
  return mocked;
}

vi.mock('./api/bi', async (importOriginal) => autoMock(await importOriginal<typeof biApi>()));
vi.mock('./api/erp', async (importOriginal) => autoMock(await importOriginal<typeof erpApi>()));
vi.mock('./api/finance', async (importOriginal) =>
  autoMock(await importOriginal<typeof financeApi>()),
);
vi.mock('./api/hr', async (importOriginal) => autoMock(await importOriginal<typeof hrApi>()));
vi.mock('./api/masterdata', async (importOriginal) =>
  autoMock(await importOriginal<typeof masterdataApi>()),
);
vi.mock('./api/mfg', async (importOriginal) => autoMock(await importOriginal<typeof mfgApi>()));
vi.mock('./api/qc', async (importOriginal) => autoMock(await importOriginal<typeof qcApi>()));
vi.mock('./api/scm', async (importOriginal) => autoMock(await importOriginal<typeof scmApi>()));

/** 全部 ERP 权限：菜单与行内按钮都渲染出来，才扫得到它们的文案 */
const PERMISSIONS = [
  'sys:erp:account:add',
  'sys:erp:account:edit',
  'sys:erp:bi:alert:evaluate',
  'sys:erp:bi:alert:handle',
  'sys:erp:bi:alert:save',
  'sys:erp:bi:cockpit:refresh',
  'sys:erp:bi:report:export',
  'sys:erp:bi:report:run',
  'sys:erp:bi:report:save',
  'sys:erp:credit-usage:view',
  'sys:erp:customer:add',
  'sys:erp:customer:edit',
  'sys:erp:forecast:add',
  'sys:erp:forecast:cancel',
  'sys:erp:forecast:publish',
  'sys:erp:hr:attendance:save',
  'sys:erp:hr:employee:add',
  'sys:erp:hr:employee:change',
  'sys:erp:hr:employee:update',
  'sys:erp:hr:org:add',
  'sys:erp:hr:org:update',
  'sys:erp:hr:payroll:approve',
  'sys:erp:hr:payroll:calculate',
  'sys:erp:hr:payroll:create',
  'sys:erp:hr:payroll:pay',
  'sys:erp:hr:payslip:list',
  'sys:erp:hr:performance:appraise',
  'sys:erp:hr:performance:compute',
  'sys:erp:hr:performance:close',
  'sys:erp:hr:performance:create',
  'sys:erp:item:add',
  'sys:erp:item:edit',
  'sys:erp:mes:complete',
  'sys:erp:mes:pull',
  'sys:erp:mes:push',
  'sys:erp:mfg:workcenter:add',
  'sys:erp:mfg:workcenter:delete',
  'sys:erp:mfg:workcenter:edit',
  'sys:erp:mps:add',
  'sys:erp:mps:cancel',
  'sys:erp:mps:release',
  'sys:erp:mrp:order:approve',
  'sys:erp:mrp:run',
  'sys:erp:payroll:export',
  'sys:erp:performance:report',
  'sys:erp:price:adjust',
  'sys:erp:price:publish',
  'sys:erp:purchase:approve',
  'sys:erp:purchase:close',
  'sys:erp:purchase:create',
  'sys:erp:purchase:delete',
  'sys:erp:purchase:receive',
  'sys:erp:purchase:return',
  'sys:erp:purchase:submit',
  'sys:erp:qc:equipment:add',
  'sys:erp:qc:equipment:delete',
  'sys:erp:qc:equipment:edit',
  'sys:erp:qc:inspection:add',
  'sys:erp:qc:inspection:close',
  'sys:erp:qc:inspection:dispose',
  'sys:erp:qc:inspection:edit',
  'sys:erp:qc:inspection:finish',
  'sys:erp:qc:inspection:items',
  'sys:erp:qc:metrology:add',
  'sys:erp:qc:metrology:calibrate',
  'sys:erp:qc:metrology:delete',
  'sys:erp:qc:metrology:edit',
  'sys:erp:qc:ncr:close',
  'sys:erp:qc:ncr:create',
  'sys:erp:qc:ncr:dispose',
  'sys:erp:quotation:approve',
  'sys:erp:quotation:convert',
  'sys:erp:quotation:create',
  'sys:erp:quotation:delete',
  'sys:erp:requisition:approve',
  'sys:erp:requisition:create',
  'sys:erp:requisition:delete',
  'sys:erp:return:close',
  'sys:erp:return:receive',
  'sys:erp:return:submit',
  'sys:erp:sales:approve',
  'sys:erp:sales:close',
  'sys:erp:sales:create',
  'sys:erp:sales:delete',
  'sys:erp:sales:ship',
  'sys:erp:sales:submit',
  'sys:erp:stock:adjust',
  'sys:erp:stock:transfer:create',
  'sys:erp:stock:transfer:execute',
  'sys:erp:stock:transfer:submit',
  'sys:erp:stocktake:create',
  'sys:erp:stocktake:post',
  'sys:erp:supplier:add',
  'sys:erp:supplier:delete',
  'sys:erp:supplier:edit',
  'sys:erp:voucher:post',
  'sys:erp:voucher:revoke',
];

/** 分页信封 */
const page = <T,>(records: T[]) => ({ records, total: records.length, current: 1, size: 10 });

/**
 * 默认桩值：既是空数组、又带分页信封字段。
 *
 * 页面消费方式有两种——分页接口读 `.records`，列表接口直接 `.map`——
 * 统一给「数组 + 分页字段」的混合体，才不会因为桩值类型不对在渲染期炸掉，
 * 把真正的文案问题掩盖掉。
 */
const EMPTY = Object.assign([] as unknown[], page([]));

const API_MODULES = [biApi, erpApi, financeApi, hrApi, masterdataApi, mfgApi, qcApi, scmApi];

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.setItem(UI_LANG_STORAGE_KEY, 'en-US');
  window.localStorage.setItem(
    PLATFORM_USER_KEY,
    JSON.stringify({ userId: 1, username: 'qa', nickname: 'QA', permissions: PERMISSIONS }),
  );

  // 默认值：所有接口先给空分页 / 空数组，避免未显式声明的页面拿到 undefined 直接崩。
  API_MODULES.forEach((module) => {
    Object.entries(module as Record<string, unknown>).forEach(([name, fn]) => {
      if (typeof fn === 'function' && 'mockResolvedValue' in fn) {
        const mock = fn as unknown as {
          mockResolvedValue: (value: unknown) => void;
          mockImplementation: (impl: (...args: unknown[]) => unknown) => void;
        };
        mock.mockResolvedValue(EMPTY);
        // mockResolvedValue 会把同步调用变成返回 Promise；同步实现必须在其后重新覆盖，
        // 否则首屏同步拿到 Promise children 会让 React 19 挂起整树（静默空渲染）。
        // 同步实现给 thenable 数组：await/.then 与 .records 两种消费方式都成立。
        if (name.endsWith('Label')) {
          mock.mockImplementation((value0: unknown) => String(value0));
        } else {
          mock.mockImplementation(() => makeFallback());
        }
      }
    });
  });

  // 对象型接口按需补桩（页面直接读标量/数组字段，桩给空对象会炸掉渲染、盖掉文案断言）
  vi.mocked(biApi.getCockpit).mockResolvedValue({
    snapshotNo: 'CP-1',
    periodCode: '2026-01',
    statDate: '2026-01-01',
    revenueAmount: 0,
    costAmount: 0,
    profitAmount: 0,
    orderCount: 0,
    alertCount: 0,
    status: 'READY',
    refreshedAt: '2026-01-01',
  } as never);
});

afterEach(() => {
  // 每个用例都会 pushState 改 pathname，恢复到默认物料页避免用例间串扰
  window.history.pushState({}, '', '/erp/item');
});

/** 语言切换按钮：文案保持英文，避免测试控件自身把零中文断言染红 */
function LangSwitch() {
  const { language, setLanguage } = useI18n();
  return (
    <button
      type="button"
      data-testid="lang-switch"
      onClick={() => setLanguage(language === 'en-US' ? 'zh-CN' : 'en-US')}
    >
      Switch language
    </button>
  );
}

/** 渲染真实外壳：菜单与页面在同一棵树里，一次扫全 */
function renderShell(path: string) {
  window.history.pushState({}, '', path);
  return render(
    <Provider>
      <LocaleProvider>
        <AntdApp>
          <LangSwitch />
          <App />
        </AntdApp>
      </LocaleProvider>
    </Provider>,
  );
}

/** 断言整页（含属性）零中文 */
function expectNoChinese(): void {
  const body = window.document.body;
  expect(body.textContent ?? '').not.toMatch(CJK);
  const attributes = ['placeholder', 'title', 'aria-label', 'alt'];
  body.querySelectorAll('*').forEach((element) => {
    attributes.forEach((name) => {
      const value = element.getAttribute(name);
      if (value) {
        expect(value, `${name} 属性含中文`).not.toMatch(CJK);
      }
    });
  });
}

describe('whale-erp 语言回归', () => {
  // 每行：pathname。锚点用「页面渲染出了内容」的结构断言，避免文案微调就误报。
  const routes: string[] = [
    '/erp/item',
    '/erp/supplier',
    '/erp/master-data',
    '/erp/finance/voucher',
    '/erp/finance/arap',
    '/erp/finance/report',
    '/erp/scm/purchase',
    '/erp/scm/sales',
    '/erp/scm/stock',
    '/erp/scm/transfer',
    '/erp/scm/stocktake',
    '/erp/scm/purchase-return',
    '/erp/scm/sales-return',
    '/erp/scm/purchase-requisition',
    '/erp/scm/sales-quotation',
    '/erp/scm/price-list',
    '/erp/scm/safety-stock',
    '/erp/mfg/forecast',
    '/erp/mfg/mps',
    '/erp/mfg/production',
    '/erp/mfg/work-center',
    '/erp/mfg/crp',
    '/erp/mfg/mes-reconcile',
    '/erp/mfg/mrp',
    '/erp/mfg/mrp/planned-order',
    '/erp/hr/employee',
    '/erp/hr/attendance',
    '/erp/hr/payroll',
    '/erp/hr/performance',
    '/erp/qc/inspection',
    '/erp/qc/equipment',
    '/erp/qc/metrology',
    '/erp/bi/cockpit',
    '/erp/bi/cube',
    '/erp/bi/report',
    '/erp/bi/alert',
  ];

  it('中文态显示中文文案（确认 Provider 生效）', async () => {
    window.localStorage.setItem(UI_LANG_STORAGE_KEY, 'zh-CN');
    renderShell('/erp/item');
    expect((await screen.findAllByText('物料管理')).length).toBeGreaterThan(0);
  });

  it.each(routes)('英文态零中文：%s', async (path) => {
    renderShell(path);
    // 等页面首屏渲染完成：外壳标题（Whale ERP - 当前页名，随路由变化）一定在
    expect((await screen.findAllByText(/^Whale ERP/)).length).toBeGreaterThan(0);
    // 空渲染会通过零中文断言，先证明页面真出了内容
    expect((window.document.body.textContent ?? '').length).toBeGreaterThan(120);
    expect(
      window.document.body.querySelectorAll('.ant-card, .ant-table, .ant-statistic').length,
    ).toBeGreaterThan(0);
    expectNoChinese();
  });

  it('外壳菜单文案随语言切换', async () => {
    renderShell('/erp/finance/voucher');
    expect(await screen.findByText('Whale ERP - Vouchers')).toBeTruthy();
    expect(screen.getAllByText('Vouchers').length).toBeGreaterThan(0);
    expectNoChinese();

    fireEvent.click(screen.getByTestId('lang-switch'));
    expect(await screen.findByText('Whale ERP - 会计凭证')).toBeTruthy();
    expect(screen.getAllByText('会计凭证').length).toBeGreaterThan(0);
  });

  it('切换语言后页面文案即时跟随', async () => {
    renderShell('/erp/finance/voucher');
    expect((await screen.findAllByText('Vouchers')).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByTestId('lang-switch'));
    expect((await screen.findAllByText('会计凭证')).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByTestId('lang-switch'));
    expect((await screen.findAllByText('Vouchers')).length).toBeGreaterThan(0);
  });
});
