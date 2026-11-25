// MES 语言回归：英文态逐路由断言零中文，并验证切语言后文案即时跟随。
//
// 三条口径（与 pdm / lms / party 一致）：
// 1. 取数全打桩、夹具值一律英文——后端原样返回的自由文本若写成中文，会被误判成界面写死中文。
// 2. 每个路由都走真实外壳（含 34 项菜单），这样菜单文案与页面文案在同一棵树里一起扫。
// 3. 断言同时扫 textContent 与 placeholder/title/aria-label/alt——只扫文本会漏掉属性里的文案。

import { fireEvent, render, screen } from '@testing-library/react';
import { App as AntdApp } from 'antd';
import { MemoryRouter } from 'react-router-dom';
import { PLATFORM_USER_KEY, UI_LANG_STORAGE_KEY } from '@bluewhale/whale-auth';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { MesShell } from './App';
import { AntdLocaleProvider as LocaleProvider, I18nProvider as Provider, useI18n } from './i18n';
import * as mesApi from './api/mes';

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

vi.mock('./api/mes', async (importOriginal) => autoMock(await importOriginal<typeof mesApi>()));

/** 全部 MES 权限：菜单与行内按钮都渲染出来，才扫得到它们的文案 */
const PERMISSIONS = [
  'sys:mes:collect:manage',
  'sys:mes:dashboard:export',
  'sys:mes:dispatch:add',
  'sys:mes:dispatch:split',
  'sys:mes:equipment:maintenance',
  'sys:mes:equipment:manage',
  'sys:mes:equipment:oee',
  'sys:mes:equipment:repair',
  'sys:mes:equipment:spare-part',
  'sys:mes:equipment:status',
  'sys:mes:execution:action',
  'sys:mes:execution:report',
  'sys:mes:master:add',
  'sys:mes:master:delete',
  'sys:mes:master:edit',
  'sys:mes:quality:disposition',
  'sys:mes:quality:inspection',
  'sys:mes:quality:ncr',
  'sys:mes:quality:plan',
  'sys:mes:quality:rework',
  'sys:mes:quality:spc',
  'sys:mes:scheduling:manage',
  'sys:mes:trace:barcode',
  'sys:mes:trace:batch',
  'sys:mes:trace:line-side',
  'sys:mes:trace:replenish',
  'sys:mes:trace:scan',
  'sys:mes:workforce:handover',
  'sys:mes:workforce:lock',
  'sys:mes:workforce:performance',
  'sys:mes:workforce:shift',
  'sys:mes:workforce:skill',
  'sys:mes:workforce:team',
  'sys:mes:workforce:work-hour',
  'sys:mes:workorder:add',
  'sys:mes:workorder:delete',
  'sys:mes:workorder:edit',
];

/** 分页信封 */
const page = <T,>(records: T[]) => ({ records, total: records.length, current: 1, size: 10 });

/** 夹具一律英文：中文会被当成界面写死文案 */
const workOrder = {
  id: '1',
  code: 'WO-0001',
  name: 'Housing batch A',
  status: 'RELEASED',
  itemCode: 'PART-0001',
  itemName: 'Housing',
  plannedQuantity: 100,
  uom: 'PCS',
  priority: 'NORMAL',
  plannedStart: '2026-11-20T08:00:00',
  plannedEnd: '2026-11-20T18:00:00',
  remark: 'rush order',
};

const task = {
  id: '1',
  taskNo: 'TASK-0001',
  workOrderId: '1',
  workOrderCode: 'WO-0001',
  seqNo: 10,
  operationCode: 'OP-10',
  operationName: 'Cutting',
  workCenterCode: 'WC-01',
  plannedQuantity: 100,
  dispatchedQuantity: 100,
  reportedQuantity: 60,
  qualifiedQuantity: 58,
  defectQuantity: 2,
  completedQuantity: 60,
  scrappedQuantity: 0,
  status: 'IN_PROGRESS',
  priority: 'NORMAL',
};

const masterData = {
  id: '1',
  kind: 'LINE',
  code: 'LINE-01',
  name: 'Line A',
  status: 'ENABLED',
  remark: 'main line',
};

const inspectionPlan = {
  id: '1',
  planNo: 'IP-0001',
  planName: 'Housing first article',
  inspectionType: 'FIRST_ARTICLE',
  itemCode: 'PART-0001',
  operationCode: 'OP-10',
  sampleSize: 1,
  frequencyMinutes: 0,
  autoNcr: 1,
  status: 'ENABLED',
  items: [
    { id: '1', itemNo: 1, itemName: 'Appearance', inspectionMethod: 'VISUAL', criticalFlag: 1 },
  ],
};

const inspectionTask = {
  id: '1',
  taskNo: 'IT-0001',
  planId: '1',
  planNo: 'IP-0001',
  taskType: 'FIRST_ARTICLE',
  workOrderCode: 'WO-0001',
  operationCode: 'OP-10',
  batchNo: 'B-0001',
  sampleSize: 1,
  inspectedQuantity: 1,
  status: 'PENDING',
  createTime: '2026-11-20T09:00:00',
};

const ncr = {
  id: '1',
  ncrNo: 'NCR-0001',
  sourceType: 'INSPECTION',
  inspectionTaskNo: 'IT-0001',
  workOrderCode: 'WO-0001',
  itemName: 'Housing',
  batchNo: 'B-0001',
  defectCode: 'D-01',
  defectName: 'Scratch',
  defectQuantity: 2,
  status: 'OPEN',
  createTime: '2026-11-20T09:00:00',
};

const disposition = {
  id: '1',
  dispositionNo: 'DP-0001',
  ncrNo: 'NCR-0001',
  dispositionType: 'REWORK',
  quantity: 2,
  reason: 'surface scratch',
  approvedBy: 'QA Lead',
  status: 'CONFIRMED',
  executedAt: '2026-11-20T10:00:00',
};

const reworkOrder = {
  id: '1',
  reworkNo: 'RW-0001',
  ncrNo: 'NCR-0001',
  workOrderCode: 'WO-0001',
  itemName: 'Housing',
  batchNo: 'B-0001',
  quantity: 2,
  reason: 'surface scratch',
  status: 'CREATED',
  startedAt: '2026-11-20T10:00:00',
  completedAt: '2026-11-20T12:00:00',
};

const spcRule = {
  id: '1',
  ruleCode: 'SPC-0001',
  ruleName: 'Outer diameter',
  planItemId: '1',
  operationCode: 'OP-10',
  chartType: 'XBAR_R',
  subgroupSize: 5,
  centerLine: 10,
  ucl: 10.5,
  lcl: 9.5,
  rUcl: 1,
  rLcl: 0,
  alertAction: 'WARN',
  status: 'ENABLED',
};

const spcSample = {
  id: '1',
  sampleNo: 'S-0001',
  ruleId: '1',
  subgroupNo: 1,
  sampleSeq: 1,
  measuredValue: 10.1,
  subgroupXbar: 10.05,
  subgroupRange: 0.3,
  alertFlag: 0,
  alertRule: '',
  sampledAt: '2026-11-20T10:00:00',
};

const equipment = {
  id: '1',
  equipmentCode: 'EQ-0001',
  equipmentName: 'CNC-01',
  equipmentType: 'MACHINE',
  lineCode: 'LINE-01',
  stationCode: 'ST-01',
  status: 'RUNNING',
  manufacturer: 'Acme',
  model: 'X100',
  remark: 'main machine',
};

const collectDevice = {
  id: '1',
  deviceCode: 'DEV-0001',
  deviceName: 'Gateway A',
  deviceType: 'GATEWAY',
  protocol: 'MQTT',
  ipAddress: '10.0.0.1',
  lineCode: 'LINE-01',
  status: 'ENABLED',
  online: 1,
  lastHeartbeatAt: '2026-11-20T10:00:00',
};

const teamMember = {
  id: '1',
  teamId: '1',
  teamCode: 'TEAM-01',
  employeeId: 1001,
  employeeName: 'Alex Chen',
  primaryOperator: 1,
  skillLevel: 'SENIOR',
  joinDate: '2026-01-05',
  leaveDate: '2026-12-31',
  status: 'ENABLED',
  remark: 'shift lead',
};

const schedulePlan = {
  id: '1',
  planNo: 'SP-0001',
  planDate: '2026-11-20',
  lineCode: 'LINE-01',
  status: 'DRAFT',
  capacityLimited: 0,
  remark: 'draft plan',
  slots: [],
};

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.setItem(UI_LANG_STORAGE_KEY, 'en-US');
  window.localStorage.setItem(
    PLATFORM_USER_KEY,
    JSON.stringify({ userId: 1, username: 'qa', nickname: 'QA', permissions: PERMISSIONS }),
  );

  // 默认值：所有接口先给空分页，避免未显式声明的页面拿到 undefined 直接崩
  Object.values(mesApi as Record<string, unknown>).forEach((fn) => {
    if (typeof fn === 'function' && 'mockResolvedValue' in fn) {
      // 统一成结构类型再调用：vi.mocked(fn as never) 会退化成 never，取不到方法
      (fn as unknown as { mockResolvedValue: (value: unknown) => void }).mockResolvedValue(
        page([]),
      );
    }
  });

  // 返回数组的接口：分页信封会让页面里的 .map 直接炸
  vi.mocked(mesApi.listMesWorkOrders).mockResolvedValue([workOrder] as never);
  vi.mocked(mesApi.listMesMasterDataOptions).mockResolvedValue([masterData] as never);
  vi.mocked(mesApi.fetchMesWip).mockResolvedValue([] as never);
  vi.mocked(mesApi.fetchMesSpcChart).mockResolvedValue([] as never);
  vi.mocked(mesApi.fetchMesDashboard).mockResolvedValue(null as never);
  vi.mocked(mesApi.fetchMesBoard).mockResolvedValue(null as never);
  vi.mocked(mesApi.fetchMesQualityBoard).mockResolvedValue(null as never);
  vi.mocked(mesApi.fetchMesFirstArticleGate).mockResolvedValue(null as never);

  // 主要列表各给一行：空表只能验证到表头，验证不到状态 Tag 与行内按钮
  vi.mocked(mesApi.pageMesWorkOrders).mockResolvedValue(page([workOrder]) as never);
  vi.mocked(mesApi.pageMesTasks).mockResolvedValue(page([task]) as never);
  vi.mocked(mesApi.pageMesMasterData).mockResolvedValue(page([masterData]) as never);
  vi.mocked(mesApi.pageMesInspectionPlans).mockResolvedValue(page([inspectionPlan]) as never);
  vi.mocked(mesApi.pageMesInspectionTasks).mockResolvedValue(page([inspectionTask]) as never);
  vi.mocked(mesApi.pageMesNcrs).mockResolvedValue(page([ncr]) as never);
  vi.mocked(mesApi.pageMesDispositions).mockResolvedValue(page([disposition]) as never);
  vi.mocked(mesApi.pageMesReworks).mockResolvedValue(page([reworkOrder]) as never);
  vi.mocked(mesApi.pageMesSpcRules).mockResolvedValue(page([spcRule]) as never);
  vi.mocked(mesApi.pageMesSpcSamples).mockResolvedValue(page([spcSample]) as never);
  vi.mocked(mesApi.pageMesSchedulePlans).mockResolvedValue(page([schedulePlan]) as never);
  vi.mocked(mesApi.pageMesEquipments).mockResolvedValue(page([equipment]) as never);
  vi.mocked(mesApi.pageMesCollectDevices).mockResolvedValue(page([collectDevice]) as never);
  vi.mocked(mesApi.pageMesTeamMembers).mockResolvedValue(page([teamMember]) as never);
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
            <MesShell />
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

describe('whale-mes 语言回归', () => {
  // 每行：路由 / 页面锚点（英文，证明页面真渲染出来了；无页标题的取页签或区块标题）
  const routes: Array<[string, string]> = [
    ['/dashboard', 'Overview dashboard'],
    ['/work-order', 'Work order'],
    ['/master-data', 'Workshop'],
    ['/dispatch', 'Work orders to split'],
    ['/dispatch/schedule', 'Plan no.'],
    ['/execution', 'Production execution'],
    ['/board', 'Production board'],
    ['/trace/barcode', 'Barcodes'],
    ['/trace/batch', 'Batches'],
    ['/trace/query', 'Trace query'],
    ['/line-side/stock', 'Line-side stock'],
    ['/quality/plan', 'Inspection plans'],
    ['/quality/first-article', 'First article'],
    ['/quality/ipqc', 'IPQC patrol'],
    ['/quality/ncr', 'Nonconformance'],
    ['/quality/disposition', 'Dispositions'],
    ['/quality/rework', 'Rework'],
    ['/quality/spc', 'SPC'],
    ['/quality/board', 'Quality board'],
    ['/equipment/ledger', 'Equipment ledger'],
    ['/equipment/status', 'Status and downtime'],
    ['/equipment/maintenance', 'Maintenance'],
    ['/equipment/repair', 'Repairs'],
    ['/collect/device', 'Collection devices'],
    ['/collect/point', 'Collection points'],
    ['/collect/sample', 'Sample details'],
    ['/collect/board', 'Collection boards'],
    ['/collect/archive', 'Archive policies'],
    ['/workforce/team', 'Team members'],
    ['/workforce/shift', 'Shift assignments'],
    ['/workforce/handover', 'Shift handover'],
    ['/workforce/work-hour', 'Work hours'],
    ['/workforce/performance', 'Performance'],
    ['/workforce/skill', 'Skill matrix'],
  ];

  it('中文态显示中文文案（确认 Provider 生效）', async () => {
    window.localStorage.setItem(UI_LANG_STORAGE_KEY, 'zh-CN');
    renderShell('/quality/plan');
    expect((await screen.findAllByText('检验计划')).length).toBeGreaterThan(0);
  });

  it.each(routes)('英文态零中文：%s', async (path, anchor) => {
    renderShell(path);
    expect((await screen.findAllByText(anchor)).length).toBeGreaterThan(0);
    // 空渲染会通过零中文断言，先证明页面真出了内容
    expect((window.document.body.textContent ?? '').length).toBeGreaterThan(80);
    expectNoChinese();
  });

  it('外壳菜单文案随语言切换', async () => {
    renderShell('/quality/ncr');
    expect(await screen.findByText('Whale MES - Manufacturing execution')).toBeTruthy();
    expect(screen.getAllByText('Production board').length).toBeGreaterThan(0);
    expectNoChinese();

    fireEvent.click(screen.getByTestId('lang-switch'));
    expect(await screen.findByText('Whale MES - 制造执行')).toBeTruthy();
    expect(screen.getAllByText('生产看板').length).toBeGreaterThan(0);
  });

  it('切换语言后页面文案即时跟随', async () => {
    renderShell('/workforce/team');
    expect((await screen.findAllByText('Team code')).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByTestId('lang-switch'));
    expect((await screen.findAllByText('班组编码')).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByTestId('lang-switch'));
    expect((await screen.findAllByText('Team code')).length).toBeGreaterThan(0);
  });
});
