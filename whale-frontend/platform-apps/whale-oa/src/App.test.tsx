// OA 语言回归：英文态逐路由断言零中文，并验证切语言后文案即时跟随。
//
// 三条口径（与 crm / mes / pdm 一致）：
// 1. 取数全打桩、夹具值一律英文——后端原样返回的自由文本若写成中文，会被误判成界面写死中文。
// 2. 每个路由都走真实外壳（含 36 项菜单），菜单文案与页面文案在同一棵树里一起扫。
// 3. 断言同时扫 textContent 与 placeholder/title/aria-label/alt——只扫文本会漏掉属性里的文案。

import { fireEvent, render, screen } from '@testing-library/react';
import { App as AntdApp } from 'antd';
import { MemoryRouter } from 'react-router-dom';
import { PLATFORM_USER_KEY, UI_LANG_STORAGE_KEY } from '@bluewhale/whale-auth';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { OaLayout } from './App';
import { AntdLocaleProvider as LocaleProvider, I18nProvider as Provider, useI18n } from './i18n';
import * as administrativeApi from './api/administrative';
import * as approvalApi from './api/approval';
import * as attendanceApi from './api/attendance';
import * as calendarApi from './api/calendar';
import * as collabApi from './api/collab';
import * as cultureApi from './api/culture';
import * as directoryApi from './api/directory';
import * as documentApi from './api/document';
import * as driveApi from './api/drive';
import * as expenseApi from './api/expense';
import * as fileApi from './api/file';
import * as hrApi from './api/hr';
import * as oaApi from './api/oa';
import * as overtimeApi from './api/overtime';
import * as reportApi from './api/report';
import * as tripApi from './api/trip';
import * as workbenchApi from './api/workbench';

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

vi.mock('./api/administrative', async (importOriginal) =>
  autoMock(await importOriginal<typeof administrativeApi>()),
);
vi.mock('./api/approval', async (importOriginal) =>
  autoMock(await importOriginal<typeof approvalApi>()),
);
vi.mock('./api/attendance', async (importOriginal) =>
  autoMock(await importOriginal<typeof attendanceApi>()),
);
vi.mock('./api/calendar', async (importOriginal) =>
  autoMock(await importOriginal<typeof calendarApi>()),
);
vi.mock('./api/collab', async (importOriginal) =>
  autoMock(await importOriginal<typeof collabApi>()),
);
vi.mock('./api/culture', async (importOriginal) =>
  autoMock(await importOriginal<typeof cultureApi>()),
);
vi.mock('./api/directory', async (importOriginal) =>
  autoMock(await importOriginal<typeof directoryApi>()),
);
vi.mock('./api/document', async (importOriginal) =>
  autoMock(await importOriginal<typeof documentApi>()),
);
vi.mock('./api/drive', async (importOriginal) => autoMock(await importOriginal<typeof driveApi>()));
vi.mock('./api/expense', async (importOriginal) =>
  autoMock(await importOriginal<typeof expenseApi>()),
);
vi.mock('./api/file', async (importOriginal) => autoMock(await importOriginal<typeof fileApi>()));
vi.mock('./api/hr', async (importOriginal) => autoMock(await importOriginal<typeof hrApi>()));
vi.mock('./api/oa', async (importOriginal) => autoMock(await importOriginal<typeof oaApi>()));
vi.mock('./api/overtime', async (importOriginal) =>
  autoMock(await importOriginal<typeof overtimeApi>()),
);
vi.mock('./api/report', async (importOriginal) =>
  autoMock(await importOriginal<typeof reportApi>()),
);
vi.mock('./api/trip', async (importOriginal) => autoMock(await importOriginal<typeof tripApi>()));
vi.mock('./api/workbench', async (importOriginal) =>
  autoMock(await importOriginal<typeof workbenchApi>()),
);

/** 全部 OA 权限：菜单与行内按钮都渲染出来，才扫得到它们的文案 */
const PERMISSIONS = [
  'sys:oa:approval:list',
  'sys:oa:approval:delegate',
  'sys:oa:approval:monitor',
  'sys:oa:attendance:config:add',
  'sys:oa:attendance:config:delete',
  'sys:oa:attendance:config:edit',
  'sys:oa:attendance:config:list',
  'sys:oa:attendance:correction:edit',
  'sys:oa:attendance:daily:list',
  'sys:oa:attendance:daily:recalculate',
  'sys:oa:attendance:exception:handle',
  'sys:oa:attendance:record:add',
  'sys:oa:attendance:record:list',
  'sys:oa:calendar:list',
  'sys:oa:calendar:manage',
  'sys:oa:calendar:reminder',
  'sys:oa:culture:add',
  'sys:oa:culture:list',
  'sys:oa:directory:view',
  'sys:oa:document:archive',
  'sys:oa:document:add',
  'sys:oa:document:audit',
  'sys:oa:document:delete',
  'sys:oa:document:download',
  'sys:oa:document:edit',
  'sys:oa:document:incoming',
  'sys:oa:document:list',
  'sys:oa:document:sign',
  'sys:oa:document:submit',
  'sys:oa:document:template',
  'sys:oa:drive:list',
  'sys:oa:expense:add',
  'sys:oa:expense:category:edit',
  'sys:oa:expense:category:list',
  'sys:oa:expense:delete',
  'sys:oa:expense:edit',
  'sys:oa:expense:list',
  'sys:oa:expense:push',
  'sys:oa:expense:submit',
  'sys:oa:hr:balance:edit',
  'sys:oa:hr:balance:list',
  'sys:oa:hr:calendar:edit',
  'sys:oa:hr:calendar:list',
  'sys:oa:hr:change:list',
  'sys:oa:hr:change:manage',
  'sys:oa:hr:leave-type:edit',
  'sys:oa:hr:leave-type:list',
  'sys:oa:hr:profile:edit',
  'sys:oa:hr:profile:list',
  'sys:oa:leave:add',
  'sys:oa:leave:delete',
  'sys:oa:leave:edit',
  'sys:oa:leave:list',
  'sys:oa:meeting:list',
  'sys:oa:meeting:manage',
  'sys:oa:meeting:room:manage',
  'sys:oa:notice:list',
  'sys:oa:notice:manage',
  'sys:oa:notice:stats',
  'sys:oa:overtime:add',
  'sys:oa:overtime:delete',
  'sys:oa:overtime:edit',
  'sys:oa:overtime:list',
  'sys:oa:poll:add',
  'sys:oa:poll:list',
  'sys:oa:poll:vote',
  'sys:oa:purchase:add',
  'sys:oa:purchase:delete',
  'sys:oa:purchase:edit',
  'sys:oa:purchase:list',
  'sys:oa:purchase:push',
  'sys:oa:report:export',
  'sys:oa:report:list',
  'sys:oa:report:manage',
  'sys:oa:seal:add',
  'sys:oa:seal:delete',
  'sys:oa:seal:edit',
  'sys:oa:seal:list',
  'sys:oa:seal:register',
  'sys:oa:suggestion:add',
  'sys:oa:suggestion:list',
  'sys:oa:suggestion:reply',
  'sys:oa:task:comment',
  'sys:oa:task:list',
  'sys:oa:task:manage',
  'sys:oa:trip:add',
  'sys:oa:trip:delete',
  'sys:oa:trip:edit',
  'sys:oa:trip:list',
  'sys:oa:trip:report',
  'sys:oa:vehicle:add',
  'sys:oa:vehicle:booking:add',
  'sys:oa:vehicle:booking:edit',
  'sys:oa:vehicle:delete',
  'sys:oa:vehicle:dispatch',
  'sys:oa:vehicle:edit',
  'sys:oa:vehicle:list',
  'sys:oa:vehicle:return',
  'sys:oa:workbench:view',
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
  administrativeApi,
  approvalApi,
  attendanceApi,
  calendarApi,
  collabApi,
  cultureApi,
  directoryApi,
  documentApi,
  driveApi,
  expenseApi,
  fileApi,
  hrApi,
  oaApi,
  overtimeApi,
  reportApi,
  tripApi,
  workbenchApi,
];

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.setItem(UI_LANG_STORAGE_KEY, 'en-US');
  window.localStorage.setItem(
    PLATFORM_USER_KEY,
    JSON.stringify({ userId: 1, username: 'qa', nickname: 'QA', permissions: PERMISSIONS }),
  );

  // 默认值：所有接口先给空分页 / 空数组，避免未显式声明的页面拿到 undefined 直接崩。
  API_MODULES.forEach((module) => {
    Object.values(module as Record<string, unknown>).forEach((fn) => {
      if (typeof fn === 'function' && 'mockResolvedValue' in fn) {
        (fn as unknown as { mockResolvedValue: (value: unknown) => void }).mockResolvedValue(EMPTY);
      }
    });
  });

  // 工作台汇总是对象型接口：页面直接读 summary.todayMeetings 等数组字段，
  // 桩值必须给全数组字段，否则渲染期 TypeError 会盖掉文案断言。
  vi.mocked(workbenchApi.getWorkbenchSummary).mockResolvedValue({
    pendingApprovalCount: 0,
    unreadNoticeCount: 0,
    todayMeetings: [],
    dueTasks: [],
    birthdays: [],
  } as never);

  // 日历详情是对象型接口（collab/calendar 与 hr/calendar 详情抽屉）
  vi.mocked(calendarApi.getCalendar).mockResolvedValue({ shares: [] } as never);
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
            <OaLayout />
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

describe('whale-oa 语言回归', () => {
  // 每行：路由。锚点用「页面渲染出了内容」的结构断言，避免文案微调就误报。
  const routes: string[] = [
    '/approval',
    '/approval/delegate',
    '/approval/monitor',
    '/hr/leave',
    '/hr/overtime',
    '/hr/trip',
    '/hr/leave-type',
    '/hr/leave-balance',
    '/hr/profile',
    '/hr/change',
    '/hr/calendar',
    '/attendance/punch',
    '/attendance/daily',
    '/attendance/rules',
    '/attendance/correction',
    '/expense/apply',
    '/expense/ledger',
    '/expense/category',
    '/admin/vehicle',
    '/admin/seal',
    '/admin/purchase',
    '/document/outgoing',
    '/document/incoming',
    '/document/template',
    '/document/archive',
    '/collab/meeting',
    '/collab/calendar',
    '/collab/drive',
    '/collab/directory',
    '/collab/workbench',
    '/collab/notice',
    '/collab/task',
    '/culture',
    '/poll',
    '/suggestion',
    '/report',
  ];

  it('中文态显示中文文案（确认 Provider 生效）', async () => {
    window.localStorage.setItem(UI_LANG_STORAGE_KEY, 'zh-CN');
    renderShell('/report');
    expect((await screen.findAllByText('数据报表')).length).toBeGreaterThan(0);
  });

  it.each(routes)('英文态零中文：%s', async (path) => {
    renderShell(path);
    // 等页面首屏渲染完成：外壳标题一定在
    expect((await screen.findAllByText('Whale OA - Collaboration suite')).length).toBeGreaterThan(
      0,
    );
    // 空渲染会通过零中文断言，先证明页面真出了内容
    expect((window.document.body.textContent ?? '').length).toBeGreaterThan(120);
    // 日历页用 antd Calendar（.ant-picker-calendar），没有 card/table/statistic
    expect(
      window.document.body.querySelectorAll(
        '.ant-card, .ant-table, .ant-statistic, .ant-picker-calendar',
      ).length,
    ).toBeGreaterThan(0);
    expectNoChinese();
  });

  it('外壳菜单文案随语言切换', async () => {
    renderShell('/report');
    expect(await screen.findByText('Whale OA - Collaboration suite')).toBeTruthy();
    expect(screen.getAllByText('Reports').length).toBeGreaterThan(0);
    expectNoChinese();

    fireEvent.click(screen.getByTestId('lang-switch'));
    expect(await screen.findByText('Whale OA - 办公协同')).toBeTruthy();
    expect(screen.getAllByText('数据报表').length).toBeGreaterThan(0);
  });

  it('切换语言后页面文案即时跟随', async () => {
    renderShell('/report');
    expect((await screen.findAllByText('Reports')).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByTestId('lang-switch'));
    expect((await screen.findAllByText('数据报表')).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByTestId('lang-switch'));
    expect((await screen.findAllByText('Reports')).length).toBeGreaterThan(0);
  });
});
