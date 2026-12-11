// 鲸眼 BI 接口层（M0：数据源、数据集、门面元信息）
//
// 路径一律相对（`/bi/v1/...`）：网关不剥 `/bi` 一级前缀（REQ-ARCH-003），
// 前端路径必须与后端「类前缀 + 方法映射」逐字一致，写错只在点击时 404。
// 密码只写不读：写入体的 password 为空串/未传表示「不修改」。

import { request } from './client';

/** 分页信封（后端 PageResult 的 total/size/current 是 Long，统一序列化为字符串） */
export interface PageResult<T> {
  records: T[];
  total: number | string;
  size: number | string;
  current: number | string;
}

/** 分页查询参数 */
export interface PageQuery {
  current?: number;
  size?: number;
  /** 编码/名称模糊匹配 */
  keyword?: string;
}

/** 启停状态（后端 M0 返回 1/0，兼容后续字符串枚举） */
export type BiStatus = number | 'ENABLED' | 'DISABLED';

/** 数据集数据范围（M0 只开 TENANT/ALL） */
export type ScopeType = 'TENANT' | 'ALL';

/** 字段角色：维度/度量 */
export type FieldRole = 'DIMENSION' | 'MEASURE' | string;

/** 数据源 */
export interface Datasource {
  id: string;
  code: string;
  name: string;
  /** 连接类型（M0 仅 MySQL） */
  type: string;
  /** SQL 方言（M0 仅 MYSQL） */
  dialect: string;
  host: string;
  port: number;
  /** 库名 */
  databaseName: string;
  username: string;
  /** 密码只写不读，接口只返回是否已设置 */
  hasPassword: boolean;
  description?: string | null;
  status: BiStatus | string;
  updateTime?: string | null;
}

/** 数据源写入体（password 留空表示不修改） */
export interface DatasourcePayload {
  code: string;
  name: string;
  type: string;
  dialect: string;
  host: string;
  port: number;
  databaseName: string;
  username: string;
  password?: string;
  description?: string;
}

/** 连接测试结果 */
export interface ConnectionTestResult {
  success: boolean;
  message?: string | null;
  costMs?: number | null;
}

/** 数据集 */
export interface Dataset {
  id: string;
  code: string;
  name: string;
  datasourceId: string;
  datasourceCode?: string | null;
  datasourceName?: string | null;
  /** 数据集 SQL（单条 SELECT，禁止顶层 ORDER BY/LIMIT） */
  sqlText: string;
  /** 租户列，默认 tenant_id；查询编译时强制注入条件 */
  tenantColumn: string;
  scopeType: ScopeType;
  description?: string | null;
  status: BiStatus | string;
  updateTime?: string | null;
  /** 字段明细（仅详情接口返回） */
  fields?: DatasetField[] | null;
}

/** 数据集写入体 */
export interface DatasetPayload {
  code: string;
  name: string;
  datasourceId: string;
  sqlText: string;
  tenantColumn: string;
  scopeType: ScopeType;
  description?: string;
}

/** 数据集字段（校验/字段发现共用） */
export interface DatasetField {
  key: string;
  label?: string | null;
  type: string;
  role?: FieldRole | null;
}

/** SQL 校验结果 */
export interface DatasetValidateResult {
  valid: boolean;
  message?: string | null;
  fields: DatasetField[];
}

/** 预览结果（rows 与 columns 按下标对齐） */
export interface DatasetPreview {
  columns: DatasetField[];
  rows: Array<Array<string | number | boolean | null>>;
  total?: number | string | null;
  cached?: boolean;
  costMs?: number | null;
}

/** 服务门面元信息（M0 返回服务名、版本与资产规模） */
export interface BiMeta {
  service: string;
  version: string;
  datasourceCount: number | string;
  datasetCount: number | string;
}

/** 拼分页 query（current/size 恒定下发，keyword 为空则不带） */
function pageQuery(query: PageQuery): string {
  const search = new URLSearchParams();
  search.set('current', String(query.current ?? 1));
  search.set('size', String(query.size ?? 10));
  if (query.keyword) {
    search.set('keyword', query.keyword);
  }
  return search.toString();
}

/** 服务门面元信息 */
export function fetchMeta(): Promise<BiMeta> {
  return request<BiMeta>('/bi/v1/meta');
}

// ---------------------------------------------------------------------------
// 数据源
// ---------------------------------------------------------------------------

/** 数据源分页 */
export function pageDatasources(query: PageQuery = {}): Promise<PageResult<Datasource>> {
  return request<PageResult<Datasource>>(`/bi/v1/datasource/page?${pageQuery(query)}`);
}

/** 数据源详情 */
export function getDatasource(id: string): Promise<Datasource> {
  return request<Datasource>(`/bi/v1/datasource/${id}`);
}

/** 新建数据源 */
export function createDatasource(body: DatasourcePayload): Promise<Datasource> {
  return request<Datasource>('/bi/v1/datasource', { method: 'POST', body });
}

/** 编辑数据源（不传 password 表示保留原密码） */
export function updateDatasource(id: string, body: DatasourcePayload): Promise<Datasource> {
  return request<Datasource>(`/bi/v1/datasource/${id}`, { method: 'PUT', body });
}

/** 删除数据源 */
export function deleteDatasource(id: string): Promise<void> {
  return request<void>(`/bi/v1/datasource/${id}`, { method: 'DELETE' });
}

/** 测试已保存数据源的连接 */
export function testDatasource(id: string): Promise<ConnectionTestResult> {
  return request<ConnectionTestResult>(`/bi/v1/datasource/${id}/test-connection`, {
    method: 'POST',
  });
}

/** 测试表单里尚未保存的连接配置 */
export function testDatasourceConfig(body: DatasourcePayload): Promise<ConnectionTestResult> {
  return request<ConnectionTestResult>('/bi/v1/datasource/test-connection', {
    method: 'POST',
    body,
  });
}

// ---------------------------------------------------------------------------
// 数据集
// ---------------------------------------------------------------------------

/** 数据集分页 */
export function pageDatasets(query: PageQuery = {}): Promise<PageResult<Dataset>> {
  return request<PageResult<Dataset>>(`/bi/v1/dataset/page?${pageQuery(query)}`);
}

/** 数据集详情 */
export function getDataset(id: string): Promise<Dataset> {
  return request<Dataset>(`/bi/v1/dataset/${id}`);
}

/** 新建数据集 */
export function createDataset(body: DatasetPayload): Promise<Dataset> {
  return request<Dataset>('/bi/v1/dataset', { method: 'POST', body });
}

/** 编辑数据集 */
export function updateDataset(id: string, body: DatasetPayload): Promise<Dataset> {
  return request<Dataset>(`/bi/v1/dataset/${id}`, { method: 'PUT', body });
}

/** 删除数据集 */
export function deleteDataset(id: string): Promise<void> {
  return request<void>(`/bi/v1/dataset/${id}`, { method: 'DELETE' });
}

/** 校验 SQL（不落库；返回可识别字段或错误原因） */
export function validateDataset(body: DatasetPayload): Promise<DatasetValidateResult> {
  return request<DatasetValidateResult>('/bi/v1/dataset/validate', { method: 'POST', body });
}

/** 字段发现（基于已保存的 SQL 解析结果列；返回结构与 validate 一致） */
export function discoverFields(id: string): Promise<DatasetValidateResult> {
  return request<DatasetValidateResult>(`/bi/v1/dataset/${id}/fields`, { method: 'POST' });
}

/** 前 N 行预览（后端限 50 行） */
export function previewDataset(id: string): Promise<DatasetPreview> {
  return request<DatasetPreview>(`/bi/v1/dataset/${id}/preview`, { method: 'POST' });
}

// ---------------------------------------------------------------------------
// 图表（M1）
// ---------------------------------------------------------------------------

/** 聚合函数白名单（与后端 AggregateType 一致） */
export type AggregateCode = 'SUM' | 'AVG' | 'COUNT' | 'COUNT_DISTINCT' | 'MAX' | 'MIN';

/** 图表度量槽位 */
export interface ChartMeasure {
  field: string;
  agg: AggregateCode;
}

/** 图表槽位（槽位只存字段键，不存 SQL） */
export interface ChartSlot {
  dimensions: string[];
  measures: ChartMeasure[];
  sortField?: string | null;
  sortOrder?: 'ASC' | 'DESC' | null;
  topN?: number | null;
}

/** 图表样式覆盖（仅白名单 key） */
export interface ChartStyle {
  palette?: string[];
  title?: string;
  showLegend?: boolean;
  smooth?: boolean;
  background?: string;
}

/** 图表定义 */
export interface Chart {
  id: string;
  code: string;
  name: string;
  datasetId: string;
  datasetCode?: string | null;
  datasetName?: string | null;
  chartType: string;
  slotJson?: string | null;
  styleJson?: string | null;
  filterJson?: string | null;
  topN?: number | null;
  status: BiStatus | string;
  description?: string | null;
  updateTime?: string | null;
}

/** 图表写入体 */
export interface ChartPayload {
  code: string;
  name: string;
  datasetId: string;
  chartType: string;
  slotJson?: string;
  styleJson?: string;
  filterJson?: string;
  topN?: number | null;
  description?: string;
}

/** 图表数据列（含字段键、角色与聚合，渲染据此映射轴与系列） */
export interface ChartColumn {
  key: string;
  label: string;
  type?: string | null;
  field?: string | null;
  role?: string | null;
  agg?: AggregateCode | string | null;
  format?: string | null;
}

/** 图表取数结果 */
export interface ChartData {
  columns: ChartColumn[];
  rows: Array<Array<string | number | boolean | null>>;
  total?: number | string | null;
  cached?: boolean;
  truncated?: boolean;
  costMs?: number | null;
}

/** 图表分页 */
export function pageCharts(
  query: PageQuery & { datasetId?: string } = {},
): Promise<PageResult<Chart>> {
  const search = new URLSearchParams(pageQuery(query));
  if (query.datasetId) {
    search.set('datasetId', query.datasetId);
  }
  return request<PageResult<Chart>>(`/bi/v1/chart/page?${search.toString()}`);
}

/** 图表详情 */
export function getChart(id: string): Promise<Chart> {
  return request<Chart>(`/bi/v1/chart/${id}`);
}

/** 新建图表 */
export function createChart(body: ChartPayload): Promise<Chart> {
  return request<Chart>('/bi/v1/chart', { method: 'POST', body });
}

/** 编辑图表 */
export function updateChart(id: string, body: ChartPayload): Promise<Chart> {
  return request<Chart>(`/bi/v1/chart/${id}`, { method: 'PUT', body });
}

/** 删除图表 */
export function deleteChart(id: string): Promise<void> {
  return request<void>(`/bi/v1/chart/${id}`, { method: 'DELETE' });
}

/** 按图表配置取数（后端强制租户隔离） */
export function previewChartData(id: string): Promise<ChartData> {
  return request<ChartData>(`/bi/v1/chart/${id}/preview-data`, { method: 'POST' });
}
