// 党政工会语言回归：英文态逐页断言零中文，并验证切语言后文案即时跟随。
//
// 三条口径：
// 1. 取数全打桩、夹具值一律英文——后端原样返回的状态名/类型名若写成中文，
//    会被误判成界面写死中文（本应用的状态名走 statusLabel，由后端按 Accept-Language 出）。
// 2. 每个页面都给一行数据：空列表只验证得到表头，验证不到状态 Tag、操作按钮这些
//    真正容易漏翻的地方。
// 3. 断言同时扫 textContent 与 placeholder/title/aria-label/alt——只扫文本会漏掉
//    不在 textContent 里的可见文案。

import type { ReactNode } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { App as AntdApp } from 'antd';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { PLATFORM_USER_KEY, UI_LANG_STORAGE_KEY } from '@bluewhale/whale-auth';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import PartyLayout from './layout/PartyLayout';
import ActivityPage from './pages/ActivityPage';
import BranchPage from './pages/BranchPage';
import ContentPage from './pages/ContentPage';
import ContentPortalPage from './pages/ContentPortalPage';
import DashboardPage from './pages/DashboardPage';
import FeePage from './pages/FeePage';
import MemberPage from './pages/MemberPage';
import NoticePage from './pages/NoticePage';
import PartyHomePage from './pages/PartyHomePage';
import UnionActivityPage from './pages/UnionActivityPage';
import UnionDashboardPage from './pages/UnionDashboardPage';
import UnionMemberPage from './pages/UnionMemberPage';
import UnionProposalPage from './pages/UnionProposalPage';
import UnionReliefPage from './pages/UnionReliefPage';
import UnionWelfarePage from './pages/UnionWelfarePage';
import { I18nProvider as Provider, AntdLocaleProvider as LocaleProvider, useI18n } from './i18n';
import * as partyApi from './api/party';

const CJK = /[\u4e00-\u9fff]/;

// 接口层整体打桩：工厂从真实模块取键名，新增接口自动纳入，
// 不会因为漏写一个 vi.fn() 在运行期炸成 TypeError（那不是文案问题，会掩盖文案问题）。
vi.mock('./api/party', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./api/party')>();
  const mocked: Record<string, unknown> = {};
  Object.entries(actual).forEach(([key, value]) => {
    mocked[key] = typeof value === 'function' ? vi.fn() : value;
  });
  return mocked;
});

/** 全部党政工会权限：菜单与按钮都渲染出来，才扫得到它们的文案 */
const PERMISSIONS = [
  'sys:party:content:audit',
  'sys:party:metric:export',
  'sys:party:metric:manage',
  'sys:union:activity:list',
  'sys:union:activity:manage',
  'sys:union:member:manage',
  'sys:union:metric:manage',
  'sys:union:proposal:list',
  'sys:union:proposal:manage',
  'sys:union:relief:manage',
  'sys:union:welfare:manage',
];

/** 分页信封 */
const page = <T,>(records: T[]) => ({ records, total: records.length, current: 1, size: 10 });

const branch = {
  id: 1,
  branchCode: 'BR-2026-0001',
  branchName: 'First branch',
  parentId: 0,
  parentName: null,
  branchLevel: 1,
  orgCode: 'ORG-01',
  secretaryName: 'QA Secretary',
  establishedDate: '2020-07-01',
  status: 'ACTIVE',
  statusLabel: 'Active',
  sortNo: 1,
  remark: null,
};

const member = {
  id: 11,
  memberNo: 'PM-0001',
  employeeNo: 'E-0001',
  userId: 1,
  memberName: 'QA Member',
  branchId: 1,
  branchName: 'First branch',
  politicalStatus: 'FULL',
  politicalLabel: 'Full member',
  birthDate: '1990-05-01',
  education: 'Bachelor',
  joinPartyDate: '2015-07-01',
  fullMemberDate: '2016-07-01',
  partyAgeYears: 11,
  probationaryPending: false,
  duesBase: 100,
  phone: null,
  status: 'ACTIVE',
  statusLabel: 'Active',
  transferOutDate: null,
  remark: null,
};

const activity = {
  id: 21,
  branchId: 1,
  branchName: 'First branch',
  activityType: 'BRANCH_MEETING',
  typeLabel: 'Branch meeting',
  title: 'Monthly meeting',
  plannedDate: '2026-11-20',
  heldDate: '2026-11-20',
  location: 'Room 301',
  hostName: 'QA Secretary',
  expectedCount: 20,
  presentCount: 18,
  status: 'COMPLETED',
  statusLabel: 'Completed',
  summary: null,
  remark: null,
  signins: [],
};

const feeRule = {
  id: 31,
  ruleName: 'Standard rate',
  minBase: 0,
  maxBase: 3000,
  rate: 0.005,
  ratePercent: '0.5%',
  status: 'ACTIVE',
  sortNo: 1,
  remark: null,
};

const feeBill = {
  id: 41,
  memberId: 11,
  memberName: 'QA Member',
  branchId: 1,
  branchName: 'First branch',
  periodMonth: '202611',
  duesBase: 100,
  rate: 0.005,
  dueAmount: 0.5,
  paidAmount: 0,
  outstandingAmount: 0.5,
  paidDate: null,
  status: 'UNPAID',
  statusLabel: 'Unpaid',
  remark: null,
};

const content = {
  id: 51,
  category: 'NEWS',
  title: 'Pilot article',
  summary: 'A short summary',
  coverFileId: null,
  body: 'Body text',
  attachmentFileIds: [],
  visibility: 'ALL',
  visibilityLabel: 'Everyone',
  branchIds: [],
  branchNames: [],
  status: 'DRAFT',
  statusLabel: 'Draft',
  authorId: 1,
  authorName: 'QA Author',
  submitTime: null,
  publishedAt: null,
  offlineAt: null,
  readCount: 12,
  remark: null,
  createTime: '2026-11-01T09:00:00',
  updateTime: '2026-11-02T09:00:00',
};

const notifyLog = {
  id: 61,
  scene: 'FEE',
  sceneLabel: 'Dues reminder',
  idempotencyKey: 'fee-202611-11',
  bizType: 'FEE_BILL',
  bizId: 41,
  userId: 1,
  title: 'Your dues is due',
  sendStatus: 'SENT',
  sendStatusLabel: 'Sent',
  failReason: null,
  sentAt: '2026-11-05T09:00:00',
};

const unionMember = {
  id: 71,
  memberNo: 'UM-0001',
  employeeNo: 'E-0001',
  userId: 1,
  memberName: 'QA Member',
  deptName: 'R&D',
  joinDate: '2020-01-01',
  status: 'ACTIVE',
  withdrawDate: null,
  duesBase: 20,
  duesPaidTo: '2026-10',
  remark: null,
  createTime: '2020-01-01T09:00:00',
};

const relief = {
  id: 81,
  reliefNo: 'UR-0001',
  unionMemberId: 71,
  applicantUserId: 1,
  reliefType: 'DIFFICULTY',
  applyYear: 2026,
  amount: 500,
  reason: 'Medical expense',
  status: 'DRAFT',
  approvalInstanceId: null,
  approvalStatus: null,
  approvalHint: null,
  submitTime: null,
  approvedAt: null,
  paidAt: null,
  remark: null,
};

const welfare = {
  id: 91,
  welfareNo: 'UW-0001',
  title: 'Mid-Autumn gift',
  welfareYear: 2026,
  standardAmount: 300,
  status: 'DRAFT',
  issuedAt: null,
  closedAt: null,
  remark: null,
  issueCount: 0,
};

const unionActivity = {
  id: 101,
  activityNo: 'UA-0001',
  title: 'Autumn hiking',
  activityType: 'OUTING',
  startTime: '2026-11-01T09:00:00',
  endTime: '2026-11-01T17:00:00',
  location: 'West hill',
  quota: 30,
  status: 'DRAFT',
  remark: null,
  signupCount: 3,
};

const proposal = {
  id: 111,
  proposalNo: 'UP-0001',
  title: 'Add a shuttle bus',
  content: 'Employees need a shuttle between buildings',
  submitterUserId: 1,
  submitterName: 'QA Member',
  status: 'SUBMITTED',
  handler: null,
  filedAt: null,
  handledAt: null,
  feedback: null,
  feedbackAt: null,
  rating: null,
  ratedAt: null,
  createTime: '2026-11-10T09:00:00',
};

/** 门禁状态：里程碑名由后端返回，这里用英文，避免误判成界面写死中文 */
const meta = {
  demandGatePassed: true,
  message: 'Demand gate passed',
  milestones: ['M-P0 Foundation', 'M-P1 Ledgers', 'M-P2 Content', 'M-P3 Union', 'M-P5 Future'],
  boundaries: ['Party data stays inside the party service'],
};

/** 看板总览：指标名由后端返回，同样用英文 */
const overview = {
  statDate: '2026-11-25',
  scopeType: 'TENANT',
  scopeId: 0,
  scopeName: 'All branches',
  live: false,
  items: [
    {
      metricType: 'PARTY_MEMBER_COUNT',
      label: 'Party members',
      numerator: 12,
      denominator: 20,
      rate: 60,
      ratio: true,
    },
  ],
  trend: [{ statDate: '2026-11-25', numerator: 12, denominator: 20, rate: 60 }],
};

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.setItem(UI_LANG_STORAGE_KEY, 'en-US');
  window.localStorage.setItem(
    PLATFORM_USER_KEY,
    JSON.stringify({ userId: 1, username: 'qa', nickname: 'QA', permissions: PERMISSIONS }),
  );

  // 默认值：所有接口先给空数组，避免某个页面未显式声明时拿到 undefined 直接崩
  Object.values(partyApi).forEach((value) => {
    if (typeof value === 'function' && 'mockResolvedValue' in value) {
      vi.mocked(value).mockResolvedValue([] as never);
    }
  });

  vi.mocked(partyApi.pageBranch).mockResolvedValue(page([branch]) as never);
  vi.mocked(partyApi.branchTree).mockResolvedValue([{ ...branch, children: [] }] as never);
  vi.mocked(partyApi.pageMember).mockResolvedValue(page([member]) as never);
  vi.mocked(partyApi.pageActivity).mockResolvedValue(page([activity]) as never);
  vi.mocked(partyApi.listFeeRules).mockResolvedValue([feeRule] as never);
  vi.mocked(partyApi.pageFeeBill).mockResolvedValue(page([feeBill]) as never);
  vi.mocked(partyApi.pageContent).mockResolvedValue(page([content]) as never);
  vi.mocked(partyApi.pageContentPortal).mockResolvedValue(page([content]) as never);
  vi.mocked(partyApi.pageNotifyLogs).mockResolvedValue(page([notifyLog]) as never);
  vi.mocked(partyApi.pageUnionMembers).mockResolvedValue(page([unionMember]) as never);
  vi.mocked(partyApi.pageUnionReliefs).mockResolvedValue(page([relief]) as never);
  vi.mocked(partyApi.pageUnionWelfares).mockResolvedValue(page([welfare]) as never);
  vi.mocked(partyApi.pageUnionActivities).mockResolvedValue(page([unionActivity]) as never);
  vi.mocked(partyApi.pageUnionActivityPortal).mockResolvedValue(page([unionActivity]) as never);
  vi.mocked(partyApi.pageMyUnionActivities).mockResolvedValue(page([]) as never);
  vi.mocked(partyApi.pageUnionProposals).mockResolvedValue(page([proposal]) as never);
  vi.mocked(partyApi.pageUnionProposalPortal).mockResolvedValue(page([proposal]) as never);
  vi.mocked(partyApi.getMeta).mockResolvedValue(meta as never);
  vi.mocked(partyApi.getPartyOverview).mockResolvedValue(overview as never);
  vi.mocked(partyApi.getUnionOverview).mockResolvedValue(overview as never);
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

/** 逐页渲染：把页面挂到带初始路由的 MemoryRouter */
function renderPage(path: string, element: ReactNode, pattern = path) {
  return render(
    <Provider>
      <LocaleProvider>
        <AntdApp>
          <LangSwitch />
          <MemoryRouter initialEntries={[path]}>
            <Routes>
              <Route path={pattern} element={element} />
            </Routes>
          </MemoryRouter>
        </AntdApp>
      </LocaleProvider>
    </Provider>,
  );
}

/** 断言整页（含属性）零中文 */
function expectNoChinese(): void {
  expect(document.body.textContent ?? '').not.toMatch(CJK);
  const attributes = ['placeholder', 'title', 'aria-label', 'alt'];
  document.body.querySelectorAll('*').forEach((element) => {
    attributes.forEach((name) => {
      const value = element.getAttribute(name);
      if (value) {
        expect(value, `${name} 属性含中文`).not.toMatch(CJK);
      }
    });
  });
}

describe('whale-party 语言回归', () => {
  // 每行：路由 / 路由模式 / 页面标题（英文）/ 数据行锚点（证明夹具真渲染出来了）/ 元素
  const pages: Array<[string, string, string, string, ReactNode]> = [
    ['/', '/', 'Implementation progress', 'M-P1 Ledgers', <PartyHomePage />],
    ['/branch', '/branch', 'Branches', 'First branch', <BranchPage />],
    ['/member', '/member', 'Party members', 'PM-0001', <MemberPage />],
    ['/activity', '/activity', 'Party activities', 'Monthly meeting', <ActivityPage />],
    ['/fee', '/fee', 'Dues rates', 'Standard rate', <FeePage />],
    ['/notice', '/notice', 'Delivery log', 'Your dues is due', <NoticePage />],
    ['/content', '/content', 'Party content', 'Pilot article', <ContentPage />],
    ['/content/portal', '/content/portal', 'Party library', 'Pilot article', <ContentPortalPage />],
    ['/union/member', '/union/member', 'Union members', 'UM-0001', <UnionMemberPage />],
    ['/union/relief', '/union/relief', 'Mutual aid', 'UR-0001', <UnionReliefPage />],
    [
      '/union/welfare',
      '/union/welfare',
      'Holiday benefits',
      'Mid-Autumn gift',
      <UnionWelfarePage />,
    ],
    [
      '/union/activity',
      '/union/activity',
      'Activity management',
      'Autumn hiking',
      <UnionActivityPage />,
    ],
    [
      '/union/proposal',
      '/union/proposal',
      'Proposal management',
      'Add a shuttle bus',
      <UnionProposalPage />,
    ],
    [
      '/union/dashboard',
      '/union/dashboard',
      'Core metrics',
      'Party members',
      <UnionDashboardPage />,
    ],
    ['/dashboard', '/dashboard', 'Core metrics', 'Party members', <DashboardPage />],
  ];

  it('中文态显示中文文案（确认 Provider 生效）', async () => {
    window.localStorage.setItem(UI_LANG_STORAGE_KEY, 'zh-CN');
    renderPage('/branch', <BranchPage />);
    expect(await screen.findByText('支部台账')).toBeTruthy();
  });

  it.each(pages)('英文态零中文：%s', async (path, pattern, title, row, element) => {
    renderPage(path, element, pattern);
    expect((await screen.findAllByText(title)).length).toBeGreaterThan(0);
    expect((await screen.findAllByText(row)).length).toBeGreaterThan(0);
    expectNoChinese();
  });

  it('英文态零中文：我的提案页签', async () => {
    renderPage('/union/proposal', <UnionProposalPage />);
    fireEvent.click(await screen.findByText('My proposals'));
    expect(await screen.findByText('UP-0001')).toBeTruthy();
    expectNoChinese();
  });

  it('英文态零中文：活动园地页签', async () => {
    renderPage('/union/activity', <UnionActivityPage />);
    fireEvent.click(await screen.findByText('Activity board'));
    expect(await screen.findByText('Autumn hiking')).toBeTruthy();
    expectNoChinese();
  });

  it('外壳菜单文案随语言切换', async () => {
    render(
      <Provider>
        <LocaleProvider>
          <AntdApp>
            <LangSwitch />
            <MemoryRouter initialEntries={['/branch']}>
              <Routes>
                <Route element={<PartyLayout />}>
                  <Route path="branch" element={<BranchPage />} />
                </Route>
              </Routes>
            </MemoryRouter>
          </AntdApp>
        </LocaleProvider>
      </Provider>,
    );
    expect(await screen.findByText('Party & Union')).toBeTruthy();
    expect(screen.getAllByText('Branches').length).toBeGreaterThan(0);
    expectNoChinese();

    fireEvent.click(screen.getByTestId('lang-switch'));
    expect(await screen.findByText('党政工会')).toBeTruthy();
    expect(screen.getAllByText('支部台账').length).toBeGreaterThan(0);
  });

  it('切换语言后页面文案即时跟随', async () => {
    renderPage('/fee', <FeePage />);
    expect(await screen.findByText('Dues rates')).toBeTruthy();
    fireEvent.click(screen.getByTestId('lang-switch'));
    expect(await screen.findByText('党费标准')).toBeTruthy();
    fireEvent.click(screen.getByTestId('lang-switch'));
    expect(await screen.findByText('Dues rates')).toBeTruthy();
  });
});
