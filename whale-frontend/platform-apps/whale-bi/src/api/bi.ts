// 鲸眼 BI 接口层（M0：数据源、数据集、门面元信息）
//
// 路径一律相对（`/bi/v1/...`）：网关不剥 `/bi` 一级前缀（REQ-ARCH-003），
// 前端路径必须与后端「类前缀 + 方法映射」逐字一致，写错只在点击时 404。
// 密码只写不读：写入体的 password 为空串/未传表示「不修改」。

import { download, request } from './client';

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
  /** 状态过滤（1 启用/已发布，0 停用/草稿） */
  status?: number;
  /** 目录过滤（仅大屏分页使用） */
  folderId?: string;
}

/** 启停状态（后端 M0 返回 1/0，兼容后续字符串枚举） */
export type BiStatus = number | 'ENABLED' | 'DISABLED';

/** 数据集数据范围：租户内 / 全量 / 仅本人 / 按部门 / 自定义映射 */
export type ScopeType = 'TENANT' | 'ALL' | 'SELF' | 'DEPT' | 'CUSTOM';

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
  /** 取数模式：DIRECT 直连业务库 / EXTRACT 抽取到自有宽表 */
  sourceMode?: SourceMode;
  /** 抽取宽表名（DIRECT 为空，服务端生成） */
  extractTable?: string | null;
  /** 数据集 SQL（单条 SELECT，禁止顶层 ORDER BY/LIMIT） */
  sqlText: string;
  /** 租户列，默认 tenant_id；查询编译时强制注入条件 */
  tenantColumn: string;
  scopeType: ScopeType;
  /** 范围列（SELF 为用户列，DEPT 为部门列，CUSTOM 为映射值所在列；TENANT/ALL 为空） */
  scopeColumn?: string | null;
  description?: string | null;
  status: BiStatus | string;
  updateTime?: string | null;
  /** 字段明细（仅详情接口返回） */
  fields?: DatasetField[] | null;
}

/** 数据集取数模式 */
export type SourceMode = 'DIRECT' | 'EXTRACT';

/** 抽取模式：FULL 全量覆盖 / INCREMENT 水位增量 */
export type ExtractMode = 'FULL' | 'INCREMENT';

/** 抽取任务 */
export interface ExtractTask {
  id: string;
  datasetId: string;
  datasetCode?: string | null;
  datasetName?: string | null;
  extractMode: ExtractMode;
  watermarkField?: string | null;
  lastWatermark?: string | null;
  extractTable?: string | null;
  batchSize: number;
  cron?: string | null;
  status: number;
  lastStatus: 'NEVER' | 'SUCCESS' | 'FAILED' | string;
  lastRows: number | string;
  lastCostMs: number | string;
  lastError?: string | null;
  lastRunAt?: string | null;
  description?: string | null;
  updateTime?: string | null;
}

/** 抽取任务写入体 */
export interface ExtractTaskPayload {
  datasetId: string;
  extractMode: ExtractMode;
  watermarkField?: string;
  batchSize?: number;
  cron?: string;
  status?: number;
  description?: string;
}

/** 抽取运行明细 */
export interface ExtractRun {
  id: string;
  taskId: string;
  datasetId: string;
  triggerType: 'MANUAL' | 'CRON' | string;
  extractMode: ExtractMode;
  status: 'SUCCESS' | 'FAILED' | string;
  readRows: number | string;
  writtenRows: number | string;
  watermarkBefore?: string | null;
  watermarkAfter?: string | null;
  costMs: number | string;
  errorMessage?: string | null;
  startedAt?: string | null;
  finishedAt?: string | null;
}

/** 抽取对账结果 */
export interface ExtractCheck {
  id: string;
  taskId: string;
  datasetId: string;
  checkType: string;
  watermarkUpper?: string | null;
  sourceRows: number | string;
  targetRows: number | string;
  sourceSum?: number | string | null;
  targetSum?: number | string | null;
  matched: boolean;
  message?: string | null;
  checkedAt?: string | null;
}

/** 数据集写入体 */
export interface DatasetPayload {
  code: string;
  name: string;
  datasourceId: string;
  sqlText: string;
  tenantColumn: string;
  scopeType: ScopeType;
  /** 范围列（SELF/DEPT/CUSTOM 必填，且必须是结果列） */
  scopeColumn?: string;
  /** 取数模式，留空按 DIRECT */
  sourceMode?: SourceMode;
  /** 抽取模式下的增量水位字段，留空表示全量覆盖 */
  watermarkField?: string;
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
  if (query.status !== undefined && query.status !== null) {
    search.set('status', String(query.status));
  }
  if (query.folderId) {
    search.set('folderId', String(query.folderId));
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
// 数据集 CUSTOM 范围映射（M7a）
// ---------------------------------------------------------------------------

/** 映射主体类型：用户 / 部门 */
export type ScopeSubjectType = 'USER' | 'DEPT';

/** CUSTOM 范围映射 */
export interface ScopeMember {
  id: string;
  datasetId: string;
  subjectType: ScopeSubjectType;
  /** 用户ID或部门ID */
  subjectId: string;
  /** 允许访问的范围列取值 */
  scopeValue: string;
  remark?: string | null;
  updateTime?: string | null;
}

/** 范围映射写入体（datasetId 仅在新增时必填） */
export interface ScopeMemberPayload {
  datasetId?: string;
  subjectType: ScopeSubjectType;
  subjectId: string;
  scopeValue: string;
  remark?: string;
}

/** 查询数据集的范围映射 */
export function listScopeMembers(datasetId: string): Promise<ScopeMember[]> {
  const search = new URLSearchParams();
  search.set('datasetId', datasetId);
  return request<ScopeMember[]>(`/bi/v1/scope-member?${search.toString()}`);
}

/** 新增范围映射 */
export function createScopeMember(body: ScopeMemberPayload): Promise<ScopeMember> {
  return request<ScopeMember>('/bi/v1/scope-member', { method: 'POST', body });
}

/** 编辑范围映射（datasetId 不参与更新，避免把映射搬到别的数据集） */
export function updateScopeMember(id: string, body: ScopeMemberPayload): Promise<ScopeMember> {
  return request<ScopeMember>(`/bi/v1/scope-member/${id}`, { method: 'PUT', body });
}

/** 删除范围映射 */
export function deleteScopeMember(id: string): Promise<void> {
  return request<void>(`/bi/v1/scope-member/${id}`, { method: 'DELETE' });
}

// ---------------------------------------------------------------------------
// 抽取任务（M5）
// ---------------------------------------------------------------------------

/** 抽取任务分页 */
export function pageExtractTasks(
  query: PageQuery & { datasetId?: string; status?: number } = {},
): Promise<PageResult<ExtractTask>> {
  const search = new URLSearchParams();
  search.set('current', String(query.current ?? 1));
  search.set('size', String(query.size ?? 10));
  if (query.datasetId) {
    search.set('datasetId', query.datasetId);
  }
  if (query.status !== undefined && query.status !== null) {
    search.set('status', String(query.status));
  }
  return request<PageResult<ExtractTask>>(`/bi/v1/extract?${search.toString()}`);
}

/** 抽取任务详情 */
export function getExtractTask(id: string): Promise<ExtractTask> {
  return request<ExtractTask>(`/bi/v1/extract/${id}`);
}

/** 新建抽取任务 */
export function createExtractTask(body: ExtractTaskPayload): Promise<ExtractTask> {
  return request<ExtractTask>('/bi/v1/extract', { method: 'POST', body });
}

/** 编辑抽取任务 */
export function updateExtractTask(id: string, body: ExtractTaskPayload): Promise<ExtractTask> {
  return request<ExtractTask>(`/bi/v1/extract/${id}`, { method: 'PUT', body });
}

/** 删除抽取任务（同时删除宽表） */
export function deleteExtractTask(id: string): Promise<void> {
  return request<void>(`/bi/v1/extract/${id}`, { method: 'DELETE' });
}

/** 手动运行一次抽取 */
export function runExtractTask(id: string): Promise<ExtractRun> {
  return request<ExtractRun>(`/bi/v1/extract/${id}/run`, { method: 'POST' });
}

/** 最近运行明细 */
export function listExtractRuns(id: string, limit = 20): Promise<ExtractRun[]> {
  return request<ExtractRun[]>(`/bi/v1/extract/${id}/runs?limit=${limit}`);
}

/** 执行一次对账 */
export function checkExtractTask(id: string): Promise<ExtractCheck> {
  return request<ExtractCheck>(`/bi/v1/extract/${id}/check`, { method: 'POST' });
}

/** 最近对账记录 */
export function listExtractChecks(id: string, limit = 20): Promise<ExtractCheck[]> {
  return request<ExtractCheck[]>(`/bi/v1/extract/${id}/checks?limit=${limit}`);
}

// ---------------------------------------------------------------------------
// 预聚合（M5b）
// ---------------------------------------------------------------------------

/** 刷新方式：手动 / 定时 */
export type RefreshMode = 'MANUAL' | 'CRON';

/** 预聚合度量（只允许可二次汇总的聚合） */
export type PreAggregateAgg = 'SUM' | 'COUNT' | 'MAX' | 'MIN';

/** 预聚合度量配置 */
export interface PreAggregateMeasure {
  field: string;
  agg: PreAggregateAgg;
}

/** 预聚合定义 */
export interface PreAggregate {
  id: string;
  datasetId: string;
  datasetCode?: string | null;
  datasetName?: string | null;
  code: string;
  name: string;
  aggTable?: string | null;
  dimensions: string[];
  measures: PreAggregateMeasure[];
  refreshMode: RefreshMode;
  cron?: string | null;
  status: number;
  lastStatus: 'NEVER' | 'SUCCESS' | 'FAILED' | string;
  lastRows: number | string;
  lastCostMs: number | string;
  lastError?: string | null;
  lastRefreshAt?: string | null;
  description?: string | null;
  updateTime?: string | null;
}

/** 预聚合写入体 */
export interface PreAggregatePayload {
  datasetId: string;
  code: string;
  name: string;
  dimensions: string[];
  measures: PreAggregateMeasure[];
  refreshMode: RefreshMode;
  cron?: string;
  status?: number;
  description?: string;
}

/** 预聚合分页 */
export function pagePreAggregates(
  query: PageQuery & { datasetId?: string; status?: number } = {},
): Promise<PageResult<PreAggregate>> {
  const search = new URLSearchParams();
  search.set('current', String(query.current ?? 1));
  search.set('size', String(query.size ?? 10));
  if (query.datasetId) {
    search.set('datasetId', query.datasetId);
  }
  if (query.status !== undefined && query.status !== null) {
    search.set('status', String(query.status));
  }
  return request<PageResult<PreAggregate>>(`/bi/v1/pre-aggregate?${search.toString()}`);
}

/** 预聚合详情 */
export function getPreAggregate(id: string): Promise<PreAggregate> {
  return request<PreAggregate>(`/bi/v1/pre-aggregate/${id}`);
}

/** 新建预聚合 */
export function createPreAggregate(body: PreAggregatePayload): Promise<PreAggregate> {
  return request<PreAggregate>('/bi/v1/pre-aggregate', { method: 'POST', body });
}

/** 编辑预聚合 */
export function updatePreAggregate(id: string, body: PreAggregatePayload): Promise<PreAggregate> {
  return request<PreAggregate>(`/bi/v1/pre-aggregate/${id}`, { method: 'PUT', body });
}

/** 删除预聚合（同时删除汇总表） */
export function deletePreAggregate(id: string): Promise<void> {
  return request<void>(`/bi/v1/pre-aggregate/${id}`, { method: 'DELETE' });
}

/** 手动刷新汇总表 */
export function refreshPreAggregate(id: string): Promise<PreAggregate> {
  return request<PreAggregate>(`/bi/v1/pre-aggregate/${id}/refresh`, { method: 'POST' });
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

// ---------------------------------------------------------------------------
// 大屏（M2）
// ---------------------------------------------------------------------------

/** 布局模式：CANVAS 设计稿绝对坐标 / GRID 12 栅格 */
export type DashboardLayoutMode = 'CANVAS' | 'GRID';

/** 组件级样式（服务端白名单 key） */
export interface DashboardComponentStyle {
  background?: string;
  titleColor?: string;
  borderColor?: string;
  borderRadius?: number;
  padding?: number;
  fontSize?: number;
  opacity?: number;
  showTitle?: boolean;
}

/** 文本组件属性（只支持纯文本与基础排版） */
export interface DashboardTextProps {
  text?: string;
  align?: 'left' | 'center' | 'right';
  fontSize?: number;
  color?: string;
}

/** 大屏组件 */
export interface DashboardComponent {
  id: string;
  type: 'chart' | 'text';
  /** 图表主键（字符串避免雪花 ID 精度丢失） */
  chartId?: string | null;
  x: number;
  y: number;
  w: number;
  h: number;
  zIndex: number;
  locked: boolean;
  title?: string | null;
  style?: DashboardComponentStyle;
  props?: DashboardTextProps;
}

/** 大屏布局 */
export interface DashboardLayout {
  /** 内置主题编码：default / dark / tech / light */
  themeCode?: string;
  background?: string | null;
  components: DashboardComponent[];
}

/** 大屏定义 */
export interface Dashboard {
  id: string;
  code: string;
  name: string;
  layoutMode: DashboardLayoutMode;
  designWidth: number;
  designHeight: number;
  layoutJson?: string | null;
  themeId?: string | null;
  folderId?: string | null;
  /** 主题 token JSON（编辑态预览用） */
  themeTokensJson?: string | null;
  status: BiStatus | string;
  description?: string | null;
  /** 行版本号（保存时回传做乐观锁） */
  version: number | string;
  /** 最新发布版本号（从未发布为空） */
  publishedVersionNo?: number | string | null;
  updateTime?: string | null;
}

/** 大屏新建体 */
export interface DashboardPayload {
  code: string;
  name: string;
  layoutMode: DashboardLayoutMode;
  designWidth: number;
  designHeight: number;
  description?: string;
}

/** 大屏元信息更新体（version 为读取时的行版本号） */
export interface DashboardMetaPayload {
  name: string;
  layoutMode: DashboardLayoutMode;
  designWidth: number;
  designHeight: number;
  description?: string;
  /** 绑定主题（为空表示不绑定） */
  themeId?: string | null;
  /** 归入目录（为空表示根目录） */
  folderId?: string | null;
  version: string | number;
}

/** 大屏布局保存体 */
export interface DashboardLayoutPayload {
  layoutMode: DashboardLayoutMode;
  designWidth: number;
  designHeight: number;
  layoutJson: string;
  version: string | number;
}

/** 大屏发布版本 */
export interface DashboardVersion {
  versionNo: number;
  publishedBy?: string | null;
  publishedAt?: string | null;
  remark?: string | null;
}

/** 已发布大屏（只读快照） */
export interface PublishedDashboard {
  code: string;
  name: string;
  layoutMode: DashboardLayoutMode;
  designWidth: number;
  designHeight: number;
  layoutJson: string;
  themeId?: string | null;
  themeTokensJson?: string | null;
  versionNo: number;
  publishedAt?: string | null;
}

/** 大屏单组件取数结果（失败只影响当前组件） */
export interface DashboardComponentData {
  componentId: string;
  chartId?: string | null;
  chartName?: string | null;
  chartType?: string | null;
  styleJson?: string | null;
  data?: ChartData | null;
  error?: string | null;
}

/** 已发布大屏渲染数据 */
export interface PublishedDashboardData {
  code: string;
  name: string;
  layoutMode: DashboardLayoutMode;
  designWidth: number;
  designHeight: number;
  layoutJson: string;
  themeId?: string | null;
  themeTokensJson?: string | null;
  versionNo: number;
  components: DashboardComponentData[];
}

/** 大屏分页 */
export function pageDashboards(
  query: PageQuery = {},
): Promise<PageResult<Dashboard>> {
  return request<PageResult<Dashboard>>(`/bi/v1/dashboard/page?${pageQuery(query)}`);
}

/** 大屏详情 */
export function getDashboard(id: string): Promise<Dashboard> {
  return request<Dashboard>(`/bi/v1/dashboard/${id}`);
}

/** 新建大屏 */
export function createDashboard(body: DashboardPayload): Promise<Dashboard> {
  return request<Dashboard>('/bi/v1/dashboard', { method: 'POST', body });
}

/** 更新大屏元信息（乐观锁） */
export function updateDashboard(id: string, body: DashboardMetaPayload): Promise<Dashboard> {
  return request<Dashboard>(`/bi/v1/dashboard/${id}`, { method: 'PUT', body });
}

/** 保存布局（乐观锁） */
export function saveDashboardLayout(
  id: string,
  body: DashboardLayoutPayload,
): Promise<Dashboard> {
  return request<Dashboard>(`/bi/v1/dashboard/${id}/save-layout`, { method: 'PUT', body });
}

/** 删除大屏 */
export function deleteDashboard(id: string): Promise<void> {
  return request<void>(`/bi/v1/dashboard/${id}`, { method: 'DELETE' });
}

/** 发布大屏（生成不可变快照版本） */
export function publishDashboard(id: string, remark?: string): Promise<DashboardVersion> {
  return request<DashboardVersion>(`/bi/v1/dashboard/${id}/publish`, {
    method: 'POST',
    body: { remark: remark ?? null },
  });
}

/** 发布版本列表 */
export function listDashboardVersions(id: string): Promise<DashboardVersion[]> {
  return request<DashboardVersion[]>(`/bi/v1/dashboard/${id}/versions`);
}

/** 回滚到指定版本（复制旧快照新建版本） */
export function rollbackDashboard(id: string, versionNo: number): Promise<DashboardVersion> {
  return request<DashboardVersion>(`/bi/v1/dashboard/${id}/rollback`, {
    method: 'POST',
    body: { versionNo },
  });
}

/** 复制大屏（只复制草稿布局） */
export function copyDashboard(
  id: string,
  body: { code: string; name: string },
): Promise<Dashboard> {
  return request<Dashboard>(`/bi/v1/dashboard/${id}/copy`, { method: 'POST', body });
}

/** 查看已发布快照（默认最新版本） */
export function getPublishedDashboard(
  code: string,
  versionNo?: number,
): Promise<PublishedDashboard> {
  const search = versionNo ? `?versionNo=${versionNo}` : '';
  return request<PublishedDashboard>(`/bi/v1/dashboard/published/${code}${search}`);
}

/** 渲染已发布快照的组件数据（默认最新版本） */
export function fetchPublishedDashboardData(
  code: string,
  versionNo?: number,
): Promise<PublishedDashboardData> {
  const search = versionNo ? `?versionNo=${versionNo}` : '';
  return request<PublishedDashboardData>(`/bi/v1/dashboard/published/${code}/data${search}`, {
    method: 'POST',
  });
}

// ---------------------------------------------------------------------------
// M3：分享 / 嵌入 / 开放 API
// ---------------------------------------------------------------------------

/** 分享配置 */
export interface Share {
  id: string;
  dashboardId: string;
  dashboardCode?: string | null;
  dashboardName?: string | null;
  shareCode: string;
  scopeJson?: string | null;
  anonymous: boolean;
  domainWhitelist?: string | null;
  expireAt?: string | null;
  anonymousReady: boolean;
  status: number;
  description?: string | null;
  version: number | string;
  createTime?: string | null;
  updateTime?: string | null;
}

/** 新建分享配置 */
export interface SharePayload {
  dashboardId: string;
  shareCode?: string;
  scopeJson?: string;
  anonymous: boolean;
  domainWhitelist?: string;
  expireAt?: string | null;
  description?: string;
}

/** 编辑分享配置（行版本乐观锁） */
export interface ShareUpdatePayload {
  scopeJson?: string;
  anonymous: boolean;
  domainWhitelist?: string;
  expireAt?: string | null;
  description?: string;
  version: number | string;
}

/** 嵌入票据 */
export interface ShareTicket {
  ticket: string;
  embedUrl: string;
  expiresIn: number;
  audience: string;
}

/** 匿名嵌入链接 */
export interface ShareLink {
  embedUrl: string;
  expireAt?: string | null;
  validSeconds: number;
}

/** 分享分页 */
export function pageShares(query: PageQuery = {}): Promise<PageResult<Share>> {
  return request<PageResult<Share>>(`/bi/v1/share/page?${pageQuery(query)}`);
}

/** 新建分享 */
export function createShare(body: SharePayload): Promise<Share> {
  return request<Share>('/bi/v1/share', { method: 'POST', body });
}

/** 编辑分享 */
export function updateShare(id: string, body: ShareUpdatePayload): Promise<Share> {
  return request<Share>(`/bi/v1/share/${id}`, { method: 'PUT', body });
}

/** 撤销分享 */
export function revokeShare(id: string): Promise<void> {
  return request<void>(`/bi/v1/share/${id}`, { method: 'DELETE' });
}

/** 签发一次性嵌入票据（TTL 300s） */
export function issueShareTicket(shareCode: string): Promise<ShareTicket> {
  return request<ShareTicket>(`/bi/v1/share/${shareCode}/ticket`, { method: 'POST' });
}

/** 生成匿名嵌入链接（ts + nonce + sign，短时有效） */
export function createShareAnonymousLink(shareCode: string): Promise<ShareLink> {
  return request<ShareLink>(`/bi/v1/share/${shareCode}/anonymous-link`);
}

/** 开放应用 */
export interface OpenApp {
  id: string;
  appKey: string;
  appName: string;
  maxScope: ScopeType;
  datasetWhitelist?: string | null;
  rateLimit: number;
  status: number;
  description?: string | null;
  version: number | string;
  updateTime?: string | null;
}

/** 新建开放应用 */
export interface OpenAppPayload {
  appName: string;
  maxScope: ScopeType;
  datasetWhitelist?: string;
  rateLimit?: number;
  description?: string;
}

/** 编辑开放应用（行版本乐观锁） */
export interface OpenAppUpdatePayload extends OpenAppPayload {
  status?: number;
  version: number | string;
}

/** 开放应用密钥（仅创建/轮换返回一次） */
export interface OpenAppSecret {
  id: string;
  appName: string;
  appKey: string;
  appSecret: string;
}

/** 开放应用分页 */
export function pageOpenApps(query: PageQuery = {}): Promise<PageResult<OpenApp>> {
  return request<PageResult<OpenApp>>(`/bi/v1/open-app/page?${pageQuery(query)}`);
}

/** 新建开放应用 */
export function createOpenApp(body: OpenAppPayload): Promise<OpenAppSecret> {
  return request<OpenAppSecret>('/bi/v1/open-app', { method: 'POST', body });
}

/** 编辑开放应用 */
export function updateOpenApp(id: string, body: OpenAppUpdatePayload): Promise<OpenApp> {
  return request<OpenApp>(`/bi/v1/open-app/${id}`, { method: 'PUT', body });
}

/** 删除开放应用 */
export function deleteOpenApp(id: string): Promise<void> {
  return request<void>(`/bi/v1/open-app/${id}`, { method: 'DELETE' });
}

/** 轮换 AppSecret（旧密钥立即失效） */
export function rotateOpenAppSecret(id: string): Promise<OpenAppSecret> {
  return request<OpenAppSecret>(`/bi/v1/open-app/${id}/rotate-secret`, { method: 'POST' });
}

/** 嵌入访问凭证（票据或匿名签名） */
export interface EmbedAccessPayload {
  ticket?: string;
  ts?: string;
  nonce?: string;
  sign?: string;
  origin?: string;
}

/** 嵌入页取数（无登录态，凭证即鉴权） */
export function fetchEmbedData(
  code: string,
  body: EmbedAccessPayload,
): Promise<PublishedDashboardData> {
  return request<PublishedDashboardData>(`/bi/open/v1/embed/${code}/data`, {
    method: 'POST',
    body,
  });
}

// ---------------------------------------------------------------------------
// M4：主题 / 目录 / 查询审计
// ---------------------------------------------------------------------------

/** 主题 */
export interface Theme {
  id: string;
  code: string;
  name: string;
  tokensJson?: string | null;
  defaultTheme: boolean;
  status: number;
  description?: string | null;
  version: number | string;
  createTime?: string | null;
  updateTime?: string | null;
}

/** 主题写入体（version 仅编辑时传） */
export interface ThemePayload {
  code: string;
  name: string;
  tokensJson?: string;
  isDefault?: boolean;
  status?: number;
  description?: string;
  version?: string | number;
}

/** 主题分页 */
export function pageThemes(query: PageQuery = {}): Promise<PageResult<Theme>> {
  return request<PageResult<Theme>>(`/bi/v1/theme/page?${pageQuery(query)}`);
}

/** 启用主题选项 */
export function themeOptions(): Promise<Theme[]> {
  return request<Theme[]>('/bi/v1/theme/options');
}

/** 新建主题 */
export function createTheme(body: ThemePayload): Promise<Theme> {
  return request<Theme>('/bi/v1/theme', { method: 'POST', body });
}

/** 编辑主题 */
export function updateTheme(id: string, body: ThemePayload): Promise<Theme> {
  return request<Theme>(`/bi/v1/theme/${id}`, { method: 'PUT', body });
}

/** 删除主题 */
export function deleteTheme(id: string): Promise<void> {
  return request<void>(`/bi/v1/theme/${id}`, { method: 'DELETE' });
}

/** 目录（平铺，按 parentId 在前端组装树） */
export interface Folder {
  id: string;
  parentId: string;
  code: string;
  name: string;
  sortNo: number;
  version: number | string;
  updateTime?: string | null;
}

/** 目录写入体（version 仅编辑时传） */
export interface FolderPayload {
  parentId?: string | null;
  code: string;
  name: string;
  sortNo?: number;
  version?: string | number;
}

/** 目录列表 */
export function listFolders(): Promise<Folder[]> {
  return request<Folder[]>('/bi/v1/folder');
}

/** 新建目录 */
export function createFolder(body: FolderPayload): Promise<Folder> {
  return request<Folder>('/bi/v1/folder', { method: 'POST', body });
}

/** 编辑目录 */
export function updateFolder(id: string, body: FolderPayload): Promise<Folder> {
  return request<Folder>(`/bi/v1/folder/${id}`, { method: 'PUT', body });
}

/** 删除目录 */
export function deleteFolder(id: string): Promise<void> {
  return request<void>(`/bi/v1/folder/${id}`, { method: 'DELETE' });
}

/** 查询审计记录（不含 SQL 与参数原文） */
export interface QueryLog {
  id: string;
  userId?: string | null;
  dashboardId?: string | null;
  chartId?: string | null;
  datasetId?: string | null;
  shareCode?: string | null;
  channel: string;
  costMs?: number | null;
  rowCount?: number | null;
  paramsDigest?: string | null;
  scopeDigest?: string | null;
  clientIp?: string | null;
  userAgent?: string | null;
  anonymous: boolean;
  blockedReason?: string | null;
  sqlDigest?: string | null;
  createTime?: string | null;
}

/** 查询审计分页条件 */
export interface QueryLogQuery extends PageQuery {
  /** 渠道：ADMIN / EMBED / OPENAPI */
  channel?: string;
  /** 只看被拦截 */
  blocked?: boolean;
  /** 数据集过滤 */
  datasetId?: string;
}

/** 渠道统计 */
export interface QueryLogChannelStat {
  channel: string;
  total: number | string;
  blocked: number | string;
  avgCostMs: number | string;
}

/** 查询审计汇总 */
export interface QueryLogSummary {
  hours: number;
  total: number | string;
  blocked: number | string;
  avgCostMs: number | string;
  channels: QueryLogChannelStat[];
}

/** 查询审计分页 */
export function pageQueryLogs(query: QueryLogQuery = {}): Promise<PageResult<QueryLog>> {
  const params = new URLSearchParams();
  params.set('current', String(query.current ?? 1));
  params.set('size', String(query.size ?? 20));
  if (query.channel) {
    params.set('channel', query.channel);
  }
  if (query.blocked !== undefined) {
    params.set('blocked', String(query.blocked));
  }
  if (query.datasetId) {
    params.set('datasetId', query.datasetId);
  }
  if (query.keyword) {
    params.set('keyword', query.keyword);
  }
  return request<PageResult<QueryLog>>(`/bi/v1/query-log/page?${params.toString()}`);
}

/** 慢查询榜 */
export function slowQueryLogs(limit = 20): Promise<QueryLog[]> {
  return request<QueryLog[]>(`/bi/v1/query-log/slow?limit=${limit}`);
}

/** 查询审计汇总（默认最近 24 小时） */
export function queryLogSummary(hours = 24): Promise<QueryLogSummary> {
  return request<QueryLogSummary>(`/bi/v1/query-log/summary?hours=${hours}`);
}

// ---------------------------------------------------------------------------
// 订阅推送（M5b-2）
// ---------------------------------------------------------------------------

/** 订阅目标类型 */
export type SubscriptionTargetType = 'CHART' | 'DASHBOARD';

/** 推送渠道（与后端枚举一致） */
export type SubscriptionChannel = 'INAPP' | 'EMAIL' | 'SMS' | 'IM';

/** 订阅（后端已回填目标名称，目标被删时名称为空） */
export interface Subscription {
  id: string;
  name: string;
  targetType: SubscriptionTargetType;
  chartId?: string | null;
  chartName?: string | null;
  dashboardId?: string | null;
  dashboardName?: string | null;
  cron: string;
  channels: SubscriptionChannel[];
  userIds: string[];
  status: number;
  lastStatus: 'NEVER' | 'SUCCESS' | 'FAILED';
  lastError?: string | null;
  lastSendAt?: string | null;
  description?: string | null;
  updateTime?: string | null;
}

/** 订阅保存体 */
export interface SubscriptionPayload {
  name: string;
  targetType: SubscriptionTargetType;
  chartId?: string;
  dashboardId?: string;
  cron: string;
  channels: SubscriptionChannel[];
  userIds: string[];
  status?: number;
  description?: string;
}

/** 订阅分页 */
export function pageSubscriptions(
  query: PageQuery = {},
): Promise<PageResult<Subscription>> {
  const search = new URLSearchParams();
  search.set('current', String(query.current ?? 1));
  search.set('size', String(query.size ?? 10));
  if (query.status !== undefined && query.status !== null) {
    search.set('status', String(query.status));
  }
  return request<PageResult<Subscription>>(`/bi/v1/subscription?${search.toString()}`);
}

/** 订阅详情 */
export function getSubscription(id: string): Promise<Subscription> {
  return request<Subscription>(`/bi/v1/subscription/${id}`);
}

/** 新建订阅 */
export function createSubscription(body: SubscriptionPayload): Promise<Subscription> {
  return request<Subscription>('/bi/v1/subscription', { method: 'POST', body });
}

/** 编辑订阅 */
export function updateSubscription(id: string, body: SubscriptionPayload): Promise<Subscription> {
  return request<Subscription>(`/bi/v1/subscription/${id}`, { method: 'PUT', body });
}

/** 删除订阅 */
export function deleteSubscription(id: string): Promise<void> {
  return request<void>(`/bi/v1/subscription/${id}`, { method: 'DELETE' });
}

/** 立即推送一次（配置验证） */
export function sendSubscription(id: string): Promise<Subscription> {
  return request<Subscription>(`/bi/v1/subscription/${id}/send`, { method: 'POST' });
}

// ---------------------------------------------------------------------------
// 数据导出（M5b-2）
// ---------------------------------------------------------------------------

/** 导出目标类型 */
export type ExportTargetType = 'CHART' | 'DATASET';

/** 导出格式 */
export type ExportFormat = 'CSV' | 'XLSX';

/** 导出任务状态 */
export type ExportStatus = 'PENDING' | 'RUNNING' | 'SUCCESS' | 'FAILED';

/** 导出任务 */
export interface ExportTask {
  id: string;
  targetType: ExportTargetType;
  chartId?: string | null;
  datasetId?: string | null;
  format: string;
  fileId?: string | null;
  fileName?: string | null;
  rowCount: number;
  status: ExportStatus;
  errorMessage?: string | null;
  costMs: number;
  startedAt?: string | null;
  finishedAt?: string | null;
  createTime?: string | null;
}

/** 导出提交体 */
export interface ExportPayload {
  targetType: ExportTargetType;
  chartId?: string;
  datasetId?: string;
  format?: ExportFormat;
}

/** 导出任务分页 */
export function pageExportTasks(
  query: { current?: number; size?: number; status?: ExportStatus } = {},
): Promise<PageResult<ExportTask>> {
  const search = new URLSearchParams();
  search.set('current', String(query.current ?? 1));
  search.set('size', String(query.size ?? 10));
  if (query.status) {
    search.set('status', query.status);
  }
  return request<PageResult<ExportTask>>(`/bi/v1/export?${search.toString()}`);
}

/** 提交导出任务（后台生成 CSV 并上传文件服务） */
export function submitExport(body: ExportPayload): Promise<ExportTask> {
  return request<ExportTask>('/bi/v1/export', { method: 'POST', body });
}

/** 导出任务详情（前端轮询状态） */
export function getExportTask(id: string): Promise<ExportTask> {
  return request<ExportTask>(`/bi/v1/export/${id}`);
}

/** 下载导出文件（后端代理文件服务内容端点） */
export function downloadExportFile(id: string): Promise<{ blob: Blob; filename: string | null }> {
  return download(`/bi/v1/export/${id}/download`);
}
