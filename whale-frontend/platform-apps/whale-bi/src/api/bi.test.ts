// 接口层单测：只校验「路径 + 方法 + 入参」拼装（后端未上线时也能挡住路径漂移）。
// 网关不剥 `/bi` 一级前缀，路径写错不会编译报错，只在点开页面时 404，故用单测钉死。

import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ChartPayload, DatasetPayload, DatasourcePayload } from './bi';

const { requestMock, downloadMock } = vi.hoisted(() => ({
  requestMock: vi.fn(),
  downloadMock: vi.fn(),
}));

vi.mock('./client', () => ({ request: requestMock, download: downloadMock }));

import {
  copyDashboard,
  createChart,
  createDashboard,
  createDataset,
  createDatasource,
  createPreAggregate,
  createScopeMember,
  createSubscription,
  deleteChart,
  deleteDashboard,
  deleteDatasource,
  deletePreAggregate,
  deleteScopeMember,
  deleteSubscription,
  discoverFields,
  downloadExportFile,
  fetchMeta,
  fetchPublishedDashboardData,
  getChart,
  getDashboard,
  getDataset,
  getExtractTask,
  getPublishedDashboard,
  listDashboardVersions,
  listExtractChecks,
  listExtractRuns,
  listScopeMembers,
  pageExportTasks,
  pageExtractTasks,
  pagePreAggregates,
  pageSubscriptions,
  refreshPreAggregate,
  runExtractTask,
  sendSubscription,
  submitExport,
  updateSubscription,
  pageCharts,
  pageDashboards,
  pageDatasets,
  pageDatasources,
  previewChartData,
  previewDataset,
  publishDashboard,
  rollbackDashboard,
  saveDashboardLayout,
  testDatasource,
  testDatasourceConfig,
  updateChart,
  updateDashboard,
  updateDatasource,
  updatePreAggregate,
  updateScopeMember,
  validateDataset,
} from './bi';

const DATASOURCE_PAYLOAD: DatasourcePayload = {
  code: 'erp_readonly',
  name: 'ERP 只读库',
  type: 'MySQL',
  dialect: 'MYSQL',
  host: '127.0.0.1',
  port: 3306,
  databaseName: 'bluewhale_erp',
  username: 'bi_readonly',
};

const DATASET_PAYLOAD: DatasetPayload = {
  code: 'erp_sales_monthly',
  name: '月度销售额',
  datasourceId: '9001',
  sqlText: 'select tenant_id, month, amount from v_erp_bi_sales',
  tenantColumn: 'tenant_id',
  scopeType: 'TENANT',
};

const CHART_PAYLOAD: ChartPayload = {
  code: 'sales_monthly_trend',
  name: '月度销售趋势',
  datasetId: '9002',
  chartType: 'line',
  slotJson: '{"dimensions":["month"],"measures":[{"field":"amount","agg":"SUM"}]}',
  topN: 10,
};

beforeEach(() => {
  requestMock.mockReset();
  requestMock.mockResolvedValue({});
});

describe('数据源接口', () => {
  it('分页默认下发 current/size', async () => {
    await pageDatasources();
    expect(requestMock).toHaveBeenCalledWith('/bi/v1/datasource/page?current=1&size=10');
  });

  it('分页透传关键词与页码', async () => {
    await pageDatasources({ current: 2, size: 20, keyword: 'erp' });
    expect(requestMock).toHaveBeenCalledWith(
      '/bi/v1/datasource/page?current=2&size=20&keyword=erp',
    );
  });

  it('新建走 POST /bi/v1/datasource', async () => {
    await createDatasource(DATASOURCE_PAYLOAD);
    expect(requestMock).toHaveBeenCalledWith('/bi/v1/datasource', {
      method: 'POST',
      body: DATASOURCE_PAYLOAD,
    });
  });

  it('编辑走 PUT /bi/v1/datasource/{id}', async () => {
    await updateDatasource('9001', DATASOURCE_PAYLOAD);
    expect(requestMock).toHaveBeenCalledWith('/bi/v1/datasource/9001', {
      method: 'PUT',
      body: DATASOURCE_PAYLOAD,
    });
  });

  it('删除走 DELETE /bi/v1/datasource/{id}', async () => {
    await deleteDatasource('9001');
    expect(requestMock).toHaveBeenCalledWith('/bi/v1/datasource/9001', { method: 'DELETE' });
  });

  it('已保存数据源的测试连接', async () => {
    await testDatasource('9001');
    expect(requestMock).toHaveBeenCalledWith('/bi/v1/datasource/9001/test-connection', {
      method: 'POST',
    });
  });

  it('未保存配置的测试连接', async () => {
    await testDatasourceConfig(DATASOURCE_PAYLOAD);
    expect(requestMock).toHaveBeenCalledWith('/bi/v1/datasource/test-connection', {
      method: 'POST',
      body: DATASOURCE_PAYLOAD,
    });
  });
});

describe('数据集接口', () => {
  it('分页走 /bi/v1/dataset/page', async () => {
    await pageDatasets({ current: 3, size: 5, keyword: 'sales' });
    expect(requestMock).toHaveBeenCalledWith('/bi/v1/dataset/page?current=3&size=5&keyword=sales');
  });

  it('详情走 GET /bi/v1/dataset/{id}', async () => {
    await getDataset('9002');
    expect(requestMock).toHaveBeenCalledWith('/bi/v1/dataset/9002');
  });

  it('新建走 POST /bi/v1/dataset', async () => {
    await createDataset(DATASET_PAYLOAD);
    expect(requestMock).toHaveBeenCalledWith('/bi/v1/dataset', {
      method: 'POST',
      body: DATASET_PAYLOAD,
    });
  });

  it('校验走 POST /bi/v1/dataset/validate', async () => {
    await validateDataset(DATASET_PAYLOAD);
    expect(requestMock).toHaveBeenCalledWith('/bi/v1/dataset/validate', {
      method: 'POST',
      body: DATASET_PAYLOAD,
    });
  });

  it('字段发现走 POST /bi/v1/dataset/{id}/fields', async () => {
    await discoverFields('9002');
    expect(requestMock).toHaveBeenCalledWith('/bi/v1/dataset/9002/fields', { method: 'POST' });
  });

  it('预览走 POST /bi/v1/dataset/{id}/preview', async () => {
    await previewDataset('9002');
    expect(requestMock).toHaveBeenCalledWith('/bi/v1/dataset/9002/preview', { method: 'POST' });
  });
});

describe('抽取任务接口', () => {
  it('分页透传数据集与状态过滤', async () => {
    await pageExtractTasks({ current: 2, size: 10, datasetId: '9002', status: 1 });
    expect(requestMock).toHaveBeenCalledWith('/bi/v1/extract?current=2&size=10&datasetId=9002&status=1');
  });

  it('详情走 GET /bi/v1/extract/{id}', async () => {
    await getExtractTask('9201');
    expect(requestMock).toHaveBeenCalledWith('/bi/v1/extract/9201');
  });

  it('运行走 POST /bi/v1/extract/{id}/run', async () => {
    await runExtractTask('9201');
    expect(requestMock).toHaveBeenCalledWith('/bi/v1/extract/9201/run', { method: 'POST' });
  });

  it('运行记录与对账记录按 limit 拉取', async () => {
    await listExtractRuns('9201', 5);
    expect(requestMock).toHaveBeenCalledWith('/bi/v1/extract/9201/runs?limit=5');
    await listExtractChecks('9201', 5);
    expect(requestMock).toHaveBeenCalledWith('/bi/v1/extract/9201/checks?limit=5');
  });
});

describe('门面元信息', () => {
  it('走 GET /bi/v1/meta', async () => {
    await fetchMeta();
    expect(requestMock).toHaveBeenCalledWith('/bi/v1/meta');
  });
});

describe('图表接口', () => {
  it('分页默认下发 current/size', async () => {
    await pageCharts();
    expect(requestMock).toHaveBeenCalledWith('/bi/v1/chart/page?current=1&size=10');
  });

  it('分页透传数据集过滤', async () => {
    await pageCharts({ current: 2, size: 20, keyword: 'sales', datasetId: '9002' });
    expect(requestMock).toHaveBeenCalledWith(
      '/bi/v1/chart/page?current=2&size=20&keyword=sales&datasetId=9002',
    );
  });

  it('详情走 GET /bi/v1/chart/{id}', async () => {
    await getChart('9101');
    expect(requestMock).toHaveBeenCalledWith('/bi/v1/chart/9101');
  });

  it('新建走 POST /bi/v1/chart', async () => {
    await createChart(CHART_PAYLOAD);
    expect(requestMock).toHaveBeenCalledWith('/bi/v1/chart', {
      method: 'POST',
      body: CHART_PAYLOAD,
    });
  });

  it('编辑走 PUT /bi/v1/chart/{id}', async () => {
    await updateChart('9101', CHART_PAYLOAD);
    expect(requestMock).toHaveBeenCalledWith('/bi/v1/chart/9101', {
      method: 'PUT',
      body: CHART_PAYLOAD,
    });
  });

  it('删除走 DELETE /bi/v1/chart/{id}', async () => {
    await deleteChart('9101');
    expect(requestMock).toHaveBeenCalledWith('/bi/v1/chart/9101', { method: 'DELETE' });
  });

  it('取数走 POST /bi/v1/chart/{id}/preview-data', async () => {
    await previewChartData('9101');
    expect(requestMock).toHaveBeenCalledWith('/bi/v1/chart/9101/preview-data', {
      method: 'POST',
    });
  });
});

describe('大屏接口', () => {
  it('分页透传关键词与状态', async () => {
    await pageDashboards({ current: 2, size: 20, keyword: 'ops', status: 1 });
    expect(requestMock).toHaveBeenCalledWith(
      '/bi/v1/dashboard/page?current=2&size=20&keyword=ops&status=1',
    );
  });

  it('详情走 GET /bi/v1/dashboard/{id}', async () => {
    await getDashboard('9201');
    expect(requestMock).toHaveBeenCalledWith('/bi/v1/dashboard/9201');
  });

  it('新建走 POST /bi/v1/dashboard', async () => {
    const payload = {
      code: 'ops_overview',
      name: '经营大屏',
      layoutMode: 'CANVAS' as const,
      designWidth: 1920,
      designHeight: 1080,
    };
    await createDashboard(payload);
    expect(requestMock).toHaveBeenCalledWith('/bi/v1/dashboard', {
      method: 'POST',
      body: payload,
    });
  });

  it('保存布局走 PUT /bi/v1/dashboard/{id}/save-layout', async () => {
    const payload = {
      layoutMode: 'CANVAS' as const,
      designWidth: 1920,
      designHeight: 1080,
      layoutJson: '{"themeCode":"dark","components":[]}',
      version: '3',
    };
    await saveDashboardLayout('9201', payload);
    expect(requestMock).toHaveBeenCalledWith('/bi/v1/dashboard/9201/save-layout', {
      method: 'PUT',
      body: payload,
    });
  });

  it('发布走 POST /bi/v1/dashboard/{id}/publish', async () => {
    await publishDashboard('9201', '首次发布');
    expect(requestMock).toHaveBeenCalledWith('/bi/v1/dashboard/9201/publish', {
      method: 'POST',
      body: { remark: '首次发布' },
    });
  });

  it('版本列表走 GET /bi/v1/dashboard/{id}/versions', async () => {
    await listDashboardVersions('9201');
    expect(requestMock).toHaveBeenCalledWith('/bi/v1/dashboard/9201/versions');
  });

  it('回滚走 POST /bi/v1/dashboard/{id}/rollback 并带版本号', async () => {
    await rollbackDashboard('9201', 2);
    expect(requestMock).toHaveBeenCalledWith('/bi/v1/dashboard/9201/rollback', {
      method: 'POST',
      body: { versionNo: 2 },
    });
  });

  it('复制走 POST /bi/v1/dashboard/{id}/copy', async () => {
    await copyDashboard('9201', { code: 'ops_copy', name: '经营大屏（副本）' });
    expect(requestMock).toHaveBeenCalledWith('/bi/v1/dashboard/9201/copy', {
      method: 'POST',
      body: { code: 'ops_copy', name: '经营大屏（副本）' },
    });
  });

  it('查看已发布快照支持指定版本', async () => {
    await getPublishedDashboard('ops_overview', 3);
    expect(requestMock).toHaveBeenCalledWith(
      '/bi/v1/dashboard/published/ops_overview?versionNo=3',
    );
  });

  it('渲染数据走 POST /bi/v1/dashboard/published/{code}/data', async () => {
    await fetchPublishedDashboardData('ops_overview');
    expect(requestMock).toHaveBeenCalledWith(
      '/bi/v1/dashboard/published/ops_overview/data',
      { method: 'POST' },
    );
  });

  it('编辑元信息走 PUT /bi/v1/dashboard/{id}', async () => {
    const payload = {
      name: '经营大屏',
      layoutMode: 'CANVAS' as const,
      designWidth: 1920,
      designHeight: 1080,
      version: '2',
    };
    await updateDashboard('9201', payload);
    expect(requestMock).toHaveBeenCalledWith('/bi/v1/dashboard/9201', {
      method: 'PUT',
      body: payload,
    });
  });

  it('删除走 DELETE /bi/v1/dashboard/{id}', async () => {
    await deleteDashboard('9201');
    expect(requestMock).toHaveBeenCalledWith('/bi/v1/dashboard/9201', { method: 'DELETE' });
  });
});

describe('预聚合接口', () => {
  const PAYLOAD = {
    datasetId: '9002',
    code: 'sales_month',
    name: '月度销售汇总',
    dimensions: ['month'],
    measures: [{ field: 'amount', agg: 'SUM' as const }],
    refreshMode: 'CRON' as const,
    cron: '0 0 3 * * ?',
  };

  it('分页默认下发 current/size', async () => {
    await pagePreAggregates();
    expect(requestMock).toHaveBeenCalledWith('/bi/v1/pre-aggregate?current=1&size=10');
  });

  it('分页透传数据集与状态', async () => {
    await pagePreAggregates({ current: 2, size: 20, datasetId: '9002', status: 1 });
    expect(requestMock).toHaveBeenCalledWith(
      '/bi/v1/pre-aggregate?current=2&size=20&datasetId=9002&status=1',
    );
  });

  it('新建走 POST /bi/v1/pre-aggregate', async () => {
    await createPreAggregate(PAYLOAD);
    expect(requestMock).toHaveBeenCalledWith('/bi/v1/pre-aggregate', {
      method: 'POST',
      body: PAYLOAD,
    });
  });

  it('编辑走 PUT /bi/v1/pre-aggregate/{id}', async () => {
    await updatePreAggregate('9301', PAYLOAD);
    expect(requestMock).toHaveBeenCalledWith('/bi/v1/pre-aggregate/9301', {
      method: 'PUT',
      body: PAYLOAD,
    });
  });

  it('删除走 DELETE /bi/v1/pre-aggregate/{id}', async () => {
    await deletePreAggregate('9301');
    expect(requestMock).toHaveBeenCalledWith('/bi/v1/pre-aggregate/9301', { method: 'DELETE' });
  });

  it('刷新走 POST /bi/v1/pre-aggregate/{id}/refresh', async () => {
    await refreshPreAggregate('9301');
    expect(requestMock).toHaveBeenCalledWith('/bi/v1/pre-aggregate/9301/refresh', {
      method: 'POST',
    });
  });
});

describe('订阅推送接口', () => {
  it('分页走 GET /bi/v1/subscription', async () => {
    await pageSubscriptions({ current: 2, size: 10, status: 1 });
    expect(requestMock).toHaveBeenCalledWith('/bi/v1/subscription?current=2&size=10&status=1');
  });

  it('新建走 POST /bi/v1/subscription', async () => {
    await createSubscription({
      name: '每日销售',
      targetType: 'CHART',
      chartId: '9101',
      cron: '0 0 9 * * ?',
      channels: ['INAPP'],
      userIds: ['1', '2'],
      status: 1,
    });
    expect(requestMock).toHaveBeenCalledWith('/bi/v1/subscription', {
      method: 'POST',
      body: {
        name: '每日销售',
        targetType: 'CHART',
        chartId: '9101',
        cron: '0 0 9 * * ?',
        channels: ['INAPP'],
        userIds: ['1', '2'],
        status: 1,
      },
    });
  });

  it('编辑走 PUT /bi/v1/subscription/{id}', async () => {
    await updateSubscription('9401', {
      name: '每日销售',
      targetType: 'DASHBOARD',
      dashboardId: '9201',
      cron: '0 0 9 * * ?',
      channels: ['INAPP', 'EMAIL'],
      userIds: ['1'],
    });
    expect(requestMock).toHaveBeenCalledWith('/bi/v1/subscription/9401', {
      method: 'PUT',
      body: {
        name: '每日销售',
        targetType: 'DASHBOARD',
        dashboardId: '9201',
        cron: '0 0 9 * * ?',
        channels: ['INAPP', 'EMAIL'],
        userIds: ['1'],
      },
    });
  });

  it('删除走 DELETE /bi/v1/subscription/{id}', async () => {
    await deleteSubscription('9401');
    expect(requestMock).toHaveBeenCalledWith('/bi/v1/subscription/9401', { method: 'DELETE' });
  });

  it('立即推送走 POST /bi/v1/subscription/{id}/send', async () => {
    await sendSubscription('9401');
    expect(requestMock).toHaveBeenCalledWith('/bi/v1/subscription/9401/send', { method: 'POST' });
  });
});

describe('数据导出接口', () => {
  it('分页走 GET /bi/v1/export', async () => {
    await pageExportTasks({ current: 1, size: 10, status: 'SUCCESS' });
    expect(requestMock).toHaveBeenCalledWith('/bi/v1/export?current=1&size=10&status=SUCCESS');
  });

  it('提交走 POST /bi/v1/export', async () => {
    await submitExport({ targetType: 'DATASET', datasetId: '9002', format: 'CSV' });
    expect(requestMock).toHaveBeenCalledWith('/bi/v1/export', {
      method: 'POST',
      body: { targetType: 'DATASET', datasetId: '9002', format: 'CSV' },
    });
  });

  it('下载走 downloadBlob /bi/v1/export/{id}/download', async () => {
    downloadMock.mockResolvedValue({ blob: new Blob(['a']), filename: 'a.csv' });
    const result = await downloadExportFile('9501');
    expect(downloadMock).toHaveBeenCalledWith('/bi/v1/export/9501/download');
    expect(result.filename).toBe('a.csv');
  });
});

describe('CUSTOM 范围映射接口', () => {
  it('查询按数据集 ID 拼 query', async () => {
    await listScopeMembers('9002');
    expect(requestMock).toHaveBeenCalledWith('/bi/v1/scope-member?datasetId=9002');
  });

  it('新增走 POST /bi/v1/scope-member', async () => {
    await createScopeMember({
      datasetId: '9002',
      subjectType: 'DEPT',
      subjectId: '11',
      scopeValue: '2001',
    });
    expect(requestMock).toHaveBeenCalledWith('/bi/v1/scope-member', {
      method: 'POST',
      body: { datasetId: '9002', subjectType: 'DEPT', subjectId: '11', scopeValue: '2001' },
    });
  });

  it('编辑走 PUT 且不传 datasetId', async () => {
    await updateScopeMember('9601', {
      subjectType: 'USER',
      subjectId: '9001',
      scopeValue: '2002',
      remark: '销售一部',
    });
    expect(requestMock).toHaveBeenCalledWith('/bi/v1/scope-member/9601', {
      method: 'PUT',
      body: { subjectType: 'USER', subjectId: '9001', scopeValue: '2002', remark: '销售一部' },
    });
  });

  it('删除走 DELETE /bi/v1/scope-member/{id}', async () => {
    await deleteScopeMember('9601');
    expect(requestMock).toHaveBeenCalledWith('/bi/v1/scope-member/9601', { method: 'DELETE' });
  });
});
