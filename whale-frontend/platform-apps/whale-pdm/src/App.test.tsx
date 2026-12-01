// PDM 语言回归：英文态逐页断言零中文，并验证切语言后文案即时跟随。
//
// 三条口径（与 lms / party 一致）：
// 1. 取数全打桩、夹具值一律英文——后端原样返回的自由文本若写成中文，会被误判成界面写死中文。
// 2. 每个页面都给一行数据：空表只能验证到表头，验证不到状态 Tag 与行内按钮这些最容易漏翻的地方。
// 3. 断言同时扫 textContent 与 placeholder/title/aria-label/alt——只扫文本会漏掉属性里的文案。

import type { ReactNode } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { App as AntdApp } from 'antd';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { PLATFORM_USER_KEY, UI_LANG_STORAGE_KEY } from '@bluewhale/whale-auth';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { PdmLayout } from './App';
import BomLibrary from './pages/bom';
import ChangeCenter from './pages/change';
import ChangeNoticeCenter from './pages/change/notice';
import ChangeOrderCenter from './pages/change/order';
import ChangeTraceCenter from './pages/change/trace';
import DeliverableCenter from './pages/collab/deliverable';
import PreviewCenter from './pages/collab/preview';
import ReviewCenter from './pages/collab/review';
import DocumentCenter from './pages/document';
import SyncCenter from './pages/integration/sync';
import ReconcileCenter from './pages/integration/reconcile';
import PartLibrary from './pages/part';
import PartDedup from './pages/part/dedup';
import ProductCenter from './pages/ProductCenter';
import ProcessRouteCenter from './pages/process';
import { I18nProvider as Provider, AntdLocaleProvider as LocaleProvider, useI18n } from './i18n';
import * as changeApi from './api/change';
import * as changeNoticeApi from './api/changeNotice';
import * as changeOrderApi from './api/changeOrder';
import * as changeTraceApi from './api/changeTrace';
import * as collabApi from './api/collab';
import * as documentApi from './api/document';
import * as integrationApi from './api/integration';
import * as partApi from './api/part';
import * as pdmApi from './api/pdm';
import * as processApi from './api/processRoute';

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

vi.mock('./api/change', async (importOriginal) =>
  autoMock(await importOriginal<typeof changeApi>()),
);
vi.mock('./api/changeNotice', async (importOriginal) =>
  autoMock(await importOriginal<typeof changeNoticeApi>()),
);
vi.mock('./api/changeOrder', async (importOriginal) =>
  autoMock(await importOriginal<typeof changeOrderApi>()),
);
vi.mock('./api/changeTrace', async (importOriginal) =>
  autoMock(await importOriginal<typeof changeTraceApi>()),
);
vi.mock('./api/collab', async (importOriginal) =>
  autoMock(await importOriginal<typeof collabApi>()),
);
vi.mock('./api/document', async (importOriginal) =>
  autoMock(await importOriginal<typeof documentApi>()),
);
vi.mock('./api/integration', async (importOriginal) =>
  autoMock(await importOriginal<typeof integrationApi>()),
);
vi.mock('./api/part', async (importOriginal) => autoMock(await importOriginal<typeof partApi>()));
vi.mock('./api/pdm', async (importOriginal) => autoMock(await importOriginal<typeof pdmApi>()));
vi.mock('./api/processRoute', async (importOriginal) =>
  autoMock(await importOriginal<typeof processApi>()),
);

/** 全部 PDM 权限：菜单与行内按钮都渲染出来，才扫得到它们的文案 */
const PERMISSIONS = [
  'sys:pdm:bom:add',
  'sys:pdm:bom:delete',
  'sys:pdm:bom:edit',
  'sys:pdm:bom:export',
  'sys:pdm:bom:release',
  'sys:pdm:change:add',
  'sys:pdm:change:approve',
  'sys:pdm:change:delete',
  'sys:pdm:change:edit',
  'sys:pdm:change:notice:add',
  'sys:pdm:change:notice:edit',
  'sys:pdm:change:notice:effective',
  'sys:pdm:change:notice:log',
  'sys:pdm:change:notice:notify',
  'sys:pdm:change:order:add',
  'sys:pdm:change:order:approve',
  'sys:pdm:change:order:delete',
  'sys:pdm:change:order:edit',
  'sys:pdm:change:order:execute',
  'sys:pdm:change:order:submit',
  'sys:pdm:change:submit',
  'sys:pdm:change:trace:list',
  'sys:pdm:collab:deliverable:add',
  'sys:pdm:collab:deliverable:delete',
  'sys:pdm:collab:preview:create',
  'sys:pdm:collab:preview:retry',
  'sys:pdm:collab:review:add',
  'sys:pdm:collab:review:close',
  'sys:pdm:collab:review:edit',
  'sys:pdm:doc:acl:list',
  'sys:pdm:doc:acl:manage',
  'sys:pdm:doc:add',
  'sys:pdm:doc:checkout',
  'sys:pdm:doc:delete',
  'sys:pdm:doc:download',
  'sys:pdm:doc:edit',
  'sys:pdm:doc:export',
  'sys:pdm:doc:list',
  'sys:pdm:doc:release',
  'sys:pdm:doc:rollback',
  'sys:pdm:doc:version',
  'sys:pdm:folder:manage',
  'sys:pdm:int:oa:compensate',
  'sys:pdm:int:reconcile:bom',
  'sys:pdm:int:sync:retry',
  'sys:pdm:part:add',
  'sys:pdm:part:category:manage',
  'sys:pdm:part:dedup:list',
  'sys:pdm:part:delete',
  'sys:pdm:part:edit',
  'sys:pdm:part:list',
  'sys:pdm:part:merge',
  'sys:pdm:process:add',
  'sys:pdm:process:delete',
  'sys:pdm:process:edit',
  'sys:pdm:process:publish',
  'sys:pdm:process:release',
  'sys:pdm:process:withdraw',
  'sys:pdm:product:add',
  'sys:pdm:product:edit',
  'sys:pdm:product:list',
  'sys:pdm:bom:list',
  'sys:pdm:change:list',
  'sys:pdm:change:order:list',
  'sys:pdm:change:notice:list',
  'sys:pdm:process:list',
  'sys:pdm:collab:deliverable:list',
  'sys:pdm:collab:review:list',
  'sys:pdm:collab:preview:list',
  'sys:pdm:int:sync:list',
  'sys:pdm:int:reconcile:list',
];

/** 分页信封 */
const page = <T,>(records: T[]) => ({ records, total: records.length, current: 1, size: 10 });

const folder = {
  id: 1,
  parentId: 0,
  name: 'Drawings',
  path: '/1',
  folderType: 'CUSTOM',
  sortNo: 1,
  children: [],
};

const docRecord = {
  id: 1,
  folderId: 1,
  docNo: 'DOC-0001',
  title: 'Housing assembly drawing',
  docType: 'DRAWING',
  partNo: 'PART-0001',
  status: 'DRAFT',
  ownerId: 1,
  ownerName: 'QA Designer',
  tags: 'sheet-metal',
  updateTime: '2026-11-20T09:00:00',
};

const product = { id: '1', code: 'PRD-0001', name: 'Main frame', status: 'ENABLED' };

const part = {
  id: '1',
  code: 'PART-0001',
  name: 'Bracket',
  partType: 'PART',
  material: '45#',
  spec: '80x40',
  uom: 'PCS',
  sourceType: 'STANDARD',
  status: 'ENABLED',
};

const category = {
  id: '1',
  parentId: '0',
  code: 'BOLT',
  name: 'Bolts',
  path: '/1',
  sortNo: 1,
  children: [],
};

const dedupGroup = {
  dedupKey: 'bracket-45-80x40',
  name: 'Bracket',
  material: '45#',
  spec: '80x40',
  count: 2,
  parts: [part, { ...part, id: '2', code: 'PART-0002' }],
};

const bom = {
  id: '1',
  bomNo: 'BOM-0001',
  productId: '1',
  productCode: 'PRD-0001',
  productName: 'Main frame',
  view: 'EBOM',
  versionNo: 'V1.0',
  status: 'DRAFT',
  updateTime: '2026-11-20T09:00:00',
  nodes: [],
};

const changeRequest = {
  id: '1',
  changeNo: 'ECR-0001',
  changeReason: 'Switch to a stronger bracket',
  changeScope: 'Bracket only',
  impactObjects: [{ objectType: 'PART', objectCode: 'PART-0001' }],
  status: 'DRAFT',
  createTime: '2026-11-20T09:00:00',
};

const changeOrder = {
  id: '1',
  ecoNo: 'ECO-0001',
  ecrId: '1',
  title: 'Bracket redesign',
  impactAssessment: 'Bracket and BOM affected',
  impactObjects: [{ objectType: 'PART', objectCode: 'PART-0001' }],
  status: 'DRAFT',
  createTime: '2026-11-20T09:00:00',
  tasks: [],
};

const changeNotice = {
  id: '1',
  noticeNo: 'ECN-0001',
  ecoId: '1',
  ecoNo: 'ECO-0001',
  title: 'Bracket redesign notice',
  impactObjects: [{ objectType: 'PART', objectCode: 'PART-0001' }],
  notifyTargets: [1001],
  notifyChannels: ['INBOX'],
  effectiveFrom: '2026-12-01T00:00:00',
  status: 'DRAFT',
};

const trace = {
  id: '1',
  bizType: 'ECR',
  bizId: '1',
  bizNo: 'ECR-0001',
  objectType: 'PART',
  objectId: 1,
  objectCode: 'PART-0001',
  action: 'SUBMIT',
  fromVersion: 'V1.0',
  toVersion: 'V1.1',
  content: 'Submitted for approval',
  traceTime: '2026-11-20T09:00:00',
};

const route = {
  id: '1',
  routeNo: 'RT-0001',
  partId: '1',
  partCode: 'PART-0001',
  partName: 'Bracket',
  versionNo: 'V1.0',
  status: 'DRAFT',
  steps: [],
};

const deliverable = {
  id: 1,
  projectId: 1,
  projectName: 'Alpha project',
  workItemName: 'Design freeze',
  objectType: 'DOCUMENT',
  objectId: 1,
  objectNo: 'DOC-0001',
  objectTitle: 'Housing assembly drawing',
  objectVersionNo: 'V1.0',
  deliverableType: 'DRAWING',
  status: 'ARCHIVED',
  archivedAt: '2026-11-20T09:00:00',
};

const review = {
  id: 1,
  reviewNo: 'REV-0001',
  reviewType: 'DESIGN',
  title: 'Bracket design review',
  projectName: 'Alpha project',
  objectNo: 'DOC-0001',
  objectVersionNo: 'V1.0',
  participants: 'QA Designer, QA Lead',
  conclusion: 'PASSED',
  status: 'CLOSED',
};

const previewJob = {
  id: 1,
  documentId: 1,
  versionId: 1,
  versionNo: 'V1.0',
  previewType: '2D',
  sourceFileName: 'housing.pdf',
  status: 'PENDING',
  retryCount: 0,
};

const syncLog = {
  id: 1,
  channel: 'ERP',
  action: 'PART_UPSERT',
  direction: 'OUT',
  bizNo: 'PART-0001',
  versionNo: 'V1.0',
  idempotencyKey: 'k-1',
  status: 'FAILED',
  retryCount: 1,
  lastError: 'ERP timeout',
  finishedAt: '2026-11-20T09:00:00',
};

const reconcileRow = {
  id: 1,
  channel: 'ERP',
  bizType: 'BOM',
  bizNo: 'BOM-0001',
  bizId: 1,
  versionNo: 'V1.0',
  localStatus: 'RELEASED',
  remoteStatus: 'RELEASED',
  matchStatus: 'DIFF',
  diffSummary: 'Checksum differs',
  checkedAt: '2026-11-20T09:00:00',
};

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.setItem(UI_LANG_STORAGE_KEY, 'en-US');
  window.localStorage.setItem(
    PLATFORM_USER_KEY,
    JSON.stringify({ userId: 1, username: 'qa', nickname: 'QA', permissions: PERMISSIONS }),
  );

  // 默认值：所有分页接口先给空页，避免未显式声明的页面拿到 undefined 直接崩
  [
    changeApi,
    changeNoticeApi,
    changeOrderApi,
    changeTraceApi,
    collabApi,
    documentApi,
    integrationApi,
    partApi,
    processApi,
  ].forEach((module) => {
    Object.values(module as Record<string, unknown>).forEach((fn) => {
      if (typeof fn === 'function' && 'mockResolvedValue' in fn) {
        // 统一成结构类型再调用：vi.mocked(fn as never) 会退化成 never，取不到方法
        (fn as unknown as { mockResolvedValue: (value: unknown) => void }).mockResolvedValue(
          page([]),
        );
      }
    });
  });

  vi.mocked(documentApi.listFolders).mockResolvedValue([folder] as never);
  vi.mocked(documentApi.pageDocuments).mockResolvedValue(page([docRecord]) as never);
  vi.mocked(documentApi.listVersions).mockResolvedValue([] as never);
  vi.mocked(pdmApi.listPdmProducts).mockResolvedValue([product] as never);
  vi.mocked(partApi.listParts).mockResolvedValue(page([part]) as never);
  vi.mocked(partApi.getCategoryTree).mockResolvedValue([category] as never);
  vi.mocked(partApi.listDedupCandidates).mockResolvedValue([dedupGroup] as never);
  vi.mocked(partApi.listBoms).mockResolvedValue(page([bom]) as never);
  vi.mocked(changeApi.pageChgRequests).mockResolvedValue(page([changeRequest]) as never);
  vi.mocked(changeOrderApi.pageChgOrders).mockResolvedValue(page([changeOrder]) as never);
  vi.mocked(changeNoticeApi.pageChgNotices).mockResolvedValue(page([changeNotice]) as never);
  vi.mocked(changeTraceApi.pageChgTraces).mockResolvedValue(page([trace]) as never);
  vi.mocked(processApi.listProcessRoutes).mockResolvedValue(page([route]) as never);
  vi.mocked(collabApi.pageDeliverables).mockResolvedValue(page([deliverable]) as never);
  vi.mocked(collabApi.pageReviews).mockResolvedValue(page([review]) as never);
  vi.mocked(collabApi.pagePreviewJobs).mockResolvedValue(page([previewJob]) as never);
  vi.mocked(integrationApi.pageSyncLogs).mockResolvedValue(page([syncLog]) as never);
  vi.mocked(integrationApi.pageReconcile).mockResolvedValue(page([reconcileRow]) as never);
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
  // 注意：本轮夹具里没有全局 document 的遮蔽物，但为保险仍显式取 window.document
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

describe('whale-pdm 语言回归', () => {
  // 每行：路由 / 路由模式 / 页面锚点文案（英文）/ 数据行锚点（证明夹具真渲染出来了）/ 元素
  const pages: Array<[string, string, string, string, ReactNode]> = [
    ['/document', '/document', 'All documents', 'DOC-0001', <DocumentCenter />],
    // 产品页无页标题（列表面板直出表格），锚点取表头
    ['/product', '/product', 'Code', 'PRD-0001', <ProductCenter />],
    ['/part', '/part', 'Material categories', 'PART-0001', <PartLibrary />],
    ['/part/dedup', '/part/dedup', 'Part deduplication', 'Bracket', <PartDedup />],
    ['/bom', '/bom', 'Design BOM', 'BOM-0001', <BomLibrary />],
    ['/change', '/change', 'Engineering change requests', 'ECR-0001', <ChangeCenter />],
    [
      '/change/order',
      '/change/order',
      'Engineering change orders',
      'ECO-0001',
      <ChangeOrderCenter />,
    ],
    ['/change/notice', '/change/notice', 'Notice no.', 'ECN-0001', <ChangeNoticeCenter />],
    ['/change/trace', '/change/trace', 'Trace query', 'ECR-0001', <ChangeTraceCenter />],
    ['/process/route', '/process/route', 'Process routes', 'RT-0001', <ProcessRouteCenter />],
    [
      '/collab/deliverable',
      '/collab/deliverable',
      'Project deliverables',
      'Alpha project',
      <DeliverableCenter />,
    ],
    ['/collab/review', '/collab/review', 'Design reviews', 'REV-0001', <ReviewCenter />],
    [
      '/collab/preview',
      '/collab/preview',
      'Start a preview',
      'Recent preview jobs',
      <PreviewCenter />,
    ],
    [
      '/integration/sync',
      '/integration/sync',
      'Integration sync log',
      'PART_UPSERT',
      <SyncCenter />,
    ],
    [
      '/integration/reconcile',
      '/integration/reconcile',
      'Integration reconciliation',
      'BOM-0001',
      <ReconcileCenter />,
    ],
  ];

  it('中文态显示中文文案（确认 Provider 生效）', async () => {
    window.localStorage.setItem(UI_LANG_STORAGE_KEY, 'zh-CN');
    renderPage('/document', <DocumentCenter />);
    expect((await screen.findAllByText('全部文档')).length).toBeGreaterThan(0);
  });

  it.each(pages)('英文态零中文：%s', async (path, pattern, anchor, row, element) => {
    renderPage(path, element, pattern);
    expect((await screen.findAllByText(anchor)).length).toBeGreaterThan(0);
    expect((await screen.findAllByText(row)).length).toBeGreaterThan(0);
    expectNoChinese();
  });

  it('外壳菜单文案随语言切换', async () => {
    render(
      <Provider>
        <LocaleProvider>
          <AntdApp>
            <LangSwitch />
            <MemoryRouter initialEntries={['/document']}>
              <Routes>
                <Route path="*" element={<PdmLayout />}>
                  <Route path="document" element={<DocumentCenter />} />
                </Route>
              </Routes>
            </MemoryRouter>
          </AntdApp>
        </LocaleProvider>
      </Provider>,
    );
    expect(await screen.findByText('Whale PDM - Product data management')).toBeTruthy();
    expect(screen.getAllByText('Documents').length).toBeGreaterThan(0);
    expectNoChinese();

    fireEvent.click(screen.getByTestId('lang-switch'));
    expect(await screen.findByText('Whale PDM - 产品数据管理')).toBeTruthy();
    expect(screen.getAllByText('图文档中心').length).toBeGreaterThan(0);
  });

  it('切换语言后页面文案即时跟随', async () => {
    renderPage('/part', <PartLibrary />);
    expect(await screen.findByText('Part code')).toBeTruthy();
    fireEvent.click(screen.getByTestId('lang-switch'));
    expect(await screen.findByText('零件编码')).toBeTruthy();
    fireEvent.click(screen.getByTestId('lang-switch'));
    expect(await screen.findByText('Part code')).toBeTruthy();
  });
});
