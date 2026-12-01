// CRM 语言回归：英文态逐路由断言零中文，并验证切语言后文案即时跟随。
//
// 三条口径（与 mes / pdm / lms 一致）：
// 1. 取数全打桩、夹具值一律英文——后端原样返回的自由文本若写成中文，会被误判成界面写死中文。
// 2. 每个路由都走真实外壳（含 29 项菜单），这样菜单文案与页面文案在同一棵树里一起扫。
// 3. 断言同时扫 textContent 与 placeholder/title/aria-label/alt——只扫文本会漏掉属性里的文案。

import { fireEvent, render, screen } from '@testing-library/react';
import { App as AntdApp } from 'antd';
import { MemoryRouter } from 'react-router-dom';
import { PLATFORM_USER_KEY, UI_LANG_STORAGE_KEY } from '@bluewhale/whale-auth';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { CrmLayout } from './App';
import { AntdLocaleProvider as LocaleProvider, I18nProvider as Provider, useI18n } from './i18n';
import * as analyticsApi from './api/analytics';
import * as clientApi from './api/client';
import * as commerceApi from './api/commerce';
import * as crmApi from './api/crm';
import * as customerToolsApi from './api/customerTools';
import * as marketingApi from './api/marketing';
import * as serviceApi from './api/service';

const CJK = /[\u4e00-\u9fff]/;

/**
 * 接口层整体打桩：工厂从真实模块取键名，新增接口自动纳入，
 * 不会因为漏写一个 vi.fn() 在运行期炸成 TypeError（那不是文案问题，会掩盖文案问题）。
 */
function autoMock(actual: object): Record<string, unknown> {
  const mocked: Record<string, unknown> = {};
  Object.entries(actual).forEach(([key, value]) => {
    mocked[key] = typeof value === 'function' ? vi.fn() : value;
  });
  return mocked;
}

vi.mock('./api/analytics', async (importOriginal) =>
  autoMock(await importOriginal<typeof analyticsApi>()),
);
vi.mock('./api/client', async (importOriginal) =>
  autoMock(await importOriginal<typeof clientApi>()),
);
vi.mock('./api/commerce', async (importOriginal) =>
  autoMock(await importOriginal<typeof commerceApi>()),
);
vi.mock('./api/crm', async (importOriginal) => autoMock(await importOriginal<typeof crmApi>()));
vi.mock('./api/customerTools', async (importOriginal) =>
  autoMock(await importOriginal<typeof customerToolsApi>()),
);
vi.mock('./api/marketing', async (importOriginal) =>
  autoMock(await importOriginal<typeof marketingApi>()),
);
vi.mock('./api/service', async (importOriginal) =>
  autoMock(await importOriginal<typeof serviceApi>()),
);

/** 全部 CRM 权限：菜单与行内按钮都渲染出来，才扫得到它们的文案 */
const PERMISSIONS = [
  'sys:crm:action:plan',
  'sys:crm:address:manage',
  'sys:crm:analytics:collection',
  'sys:crm:analytics:customer',
  'sys:crm:analytics:dashboard',
  'sys:crm:analytics:funnel',
  'sys:crm:analytics:ranking',
  'sys:crm:ar:reconcile',
  'sys:crm:campaign:audience',
  'sys:crm:campaign:list',
  'sys:crm:campaign:manage',
  'sys:crm:campaign:status',
  'sys:crm:collection:action',
  'sys:crm:collection:list',
  'sys:crm:collection:manage',
  'sys:crm:contact:manage',
  'sys:crm:contract:list',
  'sys:crm:contract:renewal',
  'sys:crm:contract:sync',
  'sys:crm:customer:create',
  'sys:crm:customer:delete',
  'sys:crm:customer:duplicate',
  'sys:crm:customer:export',
  'sys:crm:customer:import',
  'sys:crm:customer:level',
  'sys:crm:customer:list',
  'sys:crm:customer:merge',
  'sys:crm:customer:status',
  'sys:crm:customer:update',
  'sys:crm:export',
  'sys:crm:follow',
  'sys:crm:forecast:list',
  'sys:crm:forecast:manage',
  'sys:crm:invoice:create',
  'sys:crm:invoice:issue',
  'sys:crm:invoice:list',
  'sys:crm:invoice:red',
  'sys:crm:invoice:send',
  'sys:crm:invoice:submit',
  'sys:crm:kb:list',
  'sys:crm:kb:manage',
  'sys:crm:lead:assign',
  'sys:crm:lead:convert',
  'sys:crm:lead:create',
  'sys:crm:lead:invalid',
  'sys:crm:lead:list',
  'sys:crm:lead:update',
  'sys:crm:marketing:send',
  'sys:crm:nurture:manage',
  'sys:crm:opportunity:create',
  'sys:crm:opportunity:list',
  'sys:crm:opportunity:stage',
  'sys:crm:opportunity:update',
  'sys:crm:order:cancel',
  'sys:crm:order:create',
  'sys:crm:order:list',
  'sys:crm:order:reconcile',
  'sys:crm:order:retry',
  'sys:crm:order:submit',
  'sys:crm:order:update',
  'sys:crm:partner:manage',
  'sys:crm:partner:report',
  'sys:crm:pool:assign',
  'sys:crm:pool:claim',
  'sys:crm:pool:recycle',
  'sys:crm:pool:release',
  'sys:crm:pool:rule',
  'sys:crm:pool:view',
  'sys:crm:profile:view',
  'sys:crm:quote:create',
  'sys:crm:quote:list',
  'sys:crm:quote:revise',
  'sys:crm:quote:submit',
  'sys:crm:quote:update',
  'sys:crm:return:list',
  'sys:crm:return:manage',
  'sys:crm:sensitive:view',
  'sys:crm:service:sla:manage',
  'sys:crm:survey:manage',
  'sys:crm:target:delete',
  'sys:crm:target:list',
  'sys:crm:target:manage',
  'sys:crm:ticket:assign',
  'sys:crm:ticket:create',
  'sys:crm:ticket:handle',
  'sys:crm:ticket:list',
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

const API_MODULES = [
  analyticsApi,
  clientApi,
  commerceApi,
  crmApi,
  customerToolsApi,
  marketingApi,
  serviceApi,
];

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.setItem(UI_LANG_STORAGE_KEY, 'en-US');
  window.localStorage.setItem(
    PLATFORM_USER_KEY,
    JSON.stringify({ userId: 1, username: 'qa', nickname: 'QA', permissions: PERMISSIONS }),
  );

  // 默认值：所有接口先给空分页 / 空对象，避免未显式声明的页面拿到 undefined 直接崩。
  // 分页信封与空对象都覆盖，页面读 records 或读标量字段都不会炸。
  API_MODULES.forEach((module) => {
    Object.values(module as Record<string, unknown>).forEach((fn) => {
      if (typeof fn === 'function' && 'mockResolvedValue' in fn) {
        (fn as unknown as { mockResolvedValue: (value: unknown) => void }).mockResolvedValue(EMPTY);
      }
    });
  });

  // 客户详情 / 客户 360 是对象型接口：页面会直接读 detail.contacts.length，
  // 桩值必须给全数组字段，否则渲染期 TypeError 会盖掉文案断言。
  const customer = {
    id: 1,
    customerCode: 'C-0001',
    name: 'Acme Corp',
    level: 'A',
    status: 'ACTIVE',
  };
  vi.mocked(crmApi.getCustomerDetail).mockResolvedValue({
    customer,
    contacts: [],
    addresses: [],
    profile: {},
    followUps: [],
  } as never);
  vi.mocked(crmApi.getCustomer360).mockResolvedValue({
    customer,
    contacts: [],
    profile: {},
    recentFollowUps: [],
    opportunitySummary: { totalCount: 0, totalAmount: 0 },
    ownerLogs: [],
    unavailableIntegrations: [],
  } as never);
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
  return render(
    <Provider>
      <LocaleProvider>
        <AntdApp>
          <LangSwitch />
          <MemoryRouter initialEntries={[path]}>
            <CrmLayout />
          </MemoryRouter>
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

describe('whale-crm 语言回归', () => {
  // 每行：路由。锚点用「页面渲染出了内容」的结构断言，避免文案微调就误报。
  const routes: string[] = [
    '/customer',
    '/customer/tools',
    '/customer/1',
    '/pool',
    '/lead',
    '/opportunity',
    '/opportunity/funnel',
    '/quote',
    '/forecast',
    '/contract',
    '/collection',
    '/order',
    '/invoice',
    '/ar',
    '/ticket',
    '/service-sla',
    '/kb',
    '/satisfaction',
    '/return',
    '/campaign',
    '/nurture',
    '/marketing-send',
    '/partner',
    '/dashboard',
    '/analytics/funnel',
    '/analytics/customer',
    '/analytics/ranking',
    '/analytics/collection',
    '/analytics/snapshot',
    '/analytics/export',
    '/action-plan',
  ];

  it('中文态显示中文文案（确认 Provider 生效）', async () => {
    window.localStorage.setItem(UI_LANG_STORAGE_KEY, 'zh-CN');
    renderShell('/ar');
    expect((await screen.findAllByText('客户应收对账')).length).toBeGreaterThan(0);
  });

  it.each(routes)('英文态零中文：%s', async (path) => {
    renderShell(path);
    // 等页面首屏渲染完成：外壳标题一定在
    expect(
      (await screen.findAllByText('Whale CRM - Customer relationship management')).length,
    ).toBeGreaterThan(0);
    // 空渲染会通过零中文断言，先证明页面真出了内容
    expect((window.document.body.textContent ?? '').length).toBeGreaterThan(120);
    expect(
      window.document.body.querySelectorAll('.ant-card, .ant-table, .ant-statistic').length,
    ).toBeGreaterThan(0);
    expectNoChinese();
  });

  it('外壳菜单文案随语言切换', async () => {
    renderShell('/kb');
    expect(await screen.findByText('Whale CRM - Customer relationship management')).toBeTruthy();
    expect(screen.getAllByText('Knowledge base').length).toBeGreaterThan(0);
    expectNoChinese();

    fireEvent.click(screen.getByTestId('lang-switch'));
    expect(await screen.findByText('Whale CRM - 客户关系管理')).toBeTruthy();
    expect(screen.getAllByText('知识库').length).toBeGreaterThan(0);
  });

  it('切换语言后页面文案即时跟随', async () => {
    renderShell('/ar');
    expect(
      (await screen.findAllByText('Customer receivable reconciliation')).length,
    ).toBeGreaterThan(0);
    fireEvent.click(screen.getByTestId('lang-switch'));
    expect((await screen.findAllByText('客户应收对账')).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByTestId('lang-switch'));
    expect(
      (await screen.findAllByText('Customer receivable reconciliation')).length,
    ).toBeGreaterThan(0);
  });
});
