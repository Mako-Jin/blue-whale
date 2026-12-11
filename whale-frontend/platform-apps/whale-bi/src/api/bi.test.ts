// 接口层单测：只校验「路径 + 方法 + 入参」拼装（后端未上线时也能挡住路径漂移）。
// 网关不剥 `/bi` 一级前缀，路径写错不会编译报错，只在点开页面时 404，故用单测钉死。

import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ChartPayload, DatasetPayload, DatasourcePayload } from './bi';

const { requestMock } = vi.hoisted(() => ({ requestMock: vi.fn() }));

vi.mock('./client', () => ({ request: requestMock }));

import {
  createChart,
  createDataset,
  createDatasource,
  deleteChart,
  deleteDatasource,
  discoverFields,
  fetchMeta,
  getChart,
  getDataset,
  pageCharts,
  pageDatasets,
  pageDatasources,
  previewChartData,
  previewDataset,
  testDatasource,
  testDatasourceConfig,
  updateChart,
  updateDatasource,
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
