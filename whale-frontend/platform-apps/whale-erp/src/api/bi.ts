// ERP 数据分析与报表中心 API：驾驶舱、多维分析、报表定义/计划、预警规则/事件
import { download, http } from './client';
import type { PageResult } from './masterdata';
import type { MessageKey } from '../i18n/messages';

/** 分析查询参数 */
export interface BiQueryParams {
  current?: number;
  size?: number;
  keyword?: string;
  status?: string;
  channel?: string;
  periodCode?: string;
  dimensionType?: string;
  metricType?: string;
  ruleType?: string;
  fromDate?: string;
  toDate?: string;
}

/** 驾驶舱指标 */
export interface CockpitView {
  snapshotNo: string;
  periodCode: string;
  statDate: string;
  revenueAmount: number;
  costAmount: number;
  profitAmount: number;
  revenueMomRate?: number;
  profitMomRate?: number;
  revenueYoyRate?: number;
  profitYoyRate?: number;
  orderCount: number;
  alertCount: number;
  status: string;
  refreshedAt: string;
}

/** 驾驶舱月度趋势 */
export interface CockpitTrendView {
  period: string;
  revenueAmount: number;
  costAmount: number;
  profitAmount: number;
  orderCount: number;
}

/** 驾驶舱刷新入参 */
export interface CockpitRefreshInput {
  periodCode: string;
  statDate?: string;
}

/** 多维分析明细行 */
export interface CubeRow {
  dimensionKey: string;
  dimensionName: string;
  metricValue: number;
  orderCount: number;
}

/** 多维分析结果 */
export interface CubeResult {
  dimensionType: string;
  metricType: string;
  fromDate: string;
  toDate: string;
  rows: CubeRow[];
  totalMetric: number;
  totalOrderCount: number;
  note?: string;
}

/** 报表定义 */
export interface ReportDefinitionView {
  reportNo: string;
  reportName: string;
  reportType: string;
  dimensionType: string;
  metricType: string;
  filterJson?: string;
  status: string;
  owner?: string;
  remark?: string;
}

/** 报表定义入参 */
export interface ReportDefinitionInput {
  reportNo: string;
  reportName: string;
  reportType?: string;
  dimensionType: string;
  metricType: string;
  filterJson?: string;
  status?: string;
  owner?: string;
  remark?: string;
}

/** 报表计划 */
export interface ReportScheduleView {
  scheduleNo: string;
  reportNo: string;
  scheduleName: string;
  cronExpression: string;
  channel: string;
  recipients?: string;
  lastRunTime?: string;
  nextRunTime?: string;
  status: string;
  remark?: string;
}

/** 报表计划入参 */
export interface ReportScheduleInput {
  scheduleNo: string;
  reportNo: string;
  scheduleName: string;
  cronExpression: string;
  channel?: string;
  recipients?: string;
  status?: string;
  remark?: string;
}

/** 预警规则 */
export interface AlertRuleView {
  ruleNo: string;
  ruleName: string;
  ruleType: string;
  thresholdValue: number;
  periodType: string;
  level: string;
  suggestion?: string;
  status: string;
  remark?: string;
}

/** 预警规则入参 */
export interface AlertRuleInput {
  ruleNo: string;
  ruleName: string;
  ruleType: string;
  thresholdValue?: number;
  periodType?: string;
  level?: string;
  suggestion?: string;
  status?: string;
  remark?: string;
}

/** 预警事件 */
export interface AlertEventView {
  id: number;
  eventNo: string;
  ruleNo: string;
  ruleType: string;
  objectKey: string;
  periodCode: string;
  metricValue: number;
  thresholdValue: number;
  level: string;
  status: string;
  suggestion?: string;
  assignee?: string;
  assignedBy?: string;
  assignedAt?: string;
  triggeredAt: string;
  acknowledgedBy?: string;
  acknowledgedAt?: string;
  closedBy?: string;
  closedAt?: string;
  remark?: string;
}

/** 预警评估结果 */
export interface AlertEvaluationView {
  evaluatedRules: number;
  createdEvents: number;
  duplicateSkipped: number;
  skippedRules: string[];
  note?: string;
}

/** 预警计划建议 */
export interface AlertPlanView {
  id: number;
  planNo: string;
  eventId: number;
  eventNo: string;
  ruleType: string;
  planType: string;
  objectKey: string;
  content: string;
  status: string;
  createdBy: string;
  confirmedBy?: string;
  confirmedAt?: string;
  cancelledBy?: string;
  cancelledAt?: string;
  remark?: string;
}

/** 预警事件处理入参 */
export interface AlertHandleInput {
  operator?: string;
  remark?: string;
}

/** 预警事件指派入参 */
export interface AlertAssignInput {
  assignee: string;
  operator?: string;
}

/** 维度文案键（渲染期 t() 现翻，不冻中文） */
export const DIMENSION_LABEL: Record<string, MessageKey> = {
  CUSTOMER: 'bi.dim.CUSTOMER',
  ITEM: 'bi.dim.ITEM',
  WAREHOUSE: 'bi.dim.WAREHOUSE',
  PERIOD: 'bi.dim.PERIOD',
};

/** 指标文案键 */
export const METRIC_LABEL: Record<string, MessageKey> = {
  REVENUE: 'bi.metric.REVENUE',
  QUANTITY: 'bi.metric.QUANTITY',
  ORDER_COUNT: 'bi.metric.ORDER_COUNT',
  COST: 'bi.metric.COST',
};

/** 规则类型文案键 */
export const RULE_TYPE_LABEL: Record<string, MessageKey> = {
  STOCK_LOW: 'bi.ruleType.STOCK_LOW',
  RECEIVABLE_OVERDUE: 'bi.ruleType.RECEIVABLE_OVERDUE',
  QUALITY_OPEN_NCR: 'bi.ruleType.QUALITY_OPEN_NCR',
  BUDGET_EXCEEDED: 'bi.ruleType.BUDGET_EXCEEDED',
};

/** 预警规则模板：新增规则时一键回填类型/周期/级别/阈值/建议 */
export interface AlertRuleTemplate {
  key: string;
  labelKey: MessageKey;
  ruleType: string;
  periodType: string;
  level: string;
  thresholdValue: number;
  suggestionKey: MessageKey;
}

/** 预置规则模板（纯前端能力，不改表、不新增后端接口） */
export const ALERT_RULE_TEMPLATES: AlertRuleTemplate[] = [
  {
    key: 'STOCK_LOW',
    labelKey: 'bi.template.STOCK_LOW',
    ruleType: 'STOCK_LOW',
    periodType: 'DAY',
    level: 'WARN',
    thresholdValue: 100,
    suggestionKey: 'bi.template.STOCK_LOW.suggestion',
  },
  {
    key: 'RECEIVABLE_OVERDUE',
    labelKey: 'bi.template.RECEIVABLE_OVERDUE',
    ruleType: 'RECEIVABLE_OVERDUE',
    periodType: 'DAY',
    level: 'CRITICAL',
    thresholdValue: 30,
    suggestionKey: 'bi.template.RECEIVABLE_OVERDUE.suggestion',
  },
  {
    key: 'QUALITY_OPEN_NCR',
    labelKey: 'bi.template.QUALITY_OPEN_NCR',
    ruleType: 'QUALITY_OPEN_NCR',
    periodType: 'DAY',
    level: 'CRITICAL',
    thresholdValue: 1,
    suggestionKey: 'bi.template.QUALITY_OPEN_NCR.suggestion',
  },
  {
    key: 'BUDGET_EXCEEDED',
    labelKey: 'bi.template.BUDGET_EXCEEDED',
    ruleType: 'BUDGET_EXCEEDED',
    periodType: 'MONTH',
    level: 'WARN',
    thresholdValue: 0,
    suggestionKey: 'bi.template.BUDGET_EXCEEDED.suggestion',
  },
];

/** 按模板生成规则表单回填值（translate 便于测试与渲染期现翻） */
export function alertRuleTemplateValues(
  templateKey: string,
  translate: (key: MessageKey) => string,
): Partial<AlertRuleInput> | undefined {
  const template = ALERT_RULE_TEMPLATES.find((item) => item.key === templateKey);
  if (!template) {
    return undefined;
  }
  return {
    ruleType: template.ruleType,
    periodType: template.periodType,
    level: template.level,
    thresholdValue: template.thresholdValue,
    suggestion: translate(template.suggestionKey),
  };
}

/** 预警状态文案键 */
export const ALERT_STATUS_LABEL: Record<string, MessageKey> = {
  OPEN: 'bi.alertStatus.OPEN',
  ACKNOWLEDGED: 'bi.alertStatus.ACKNOWLEDGED',
  CLOSED: 'bi.alertStatus.CLOSED',
};

/** 级别文案键 */
export const ALERT_LEVEL_LABEL: Record<string, MessageKey> = {
  INFO: 'bi.alertLevel.INFO',
  WARN: 'bi.alertLevel.WARN',
  CRITICAL: 'bi.alertLevel.CRITICAL',
};

/** 计划类型文案键 */
export const PLAN_TYPE_LABEL: Record<string, MessageKey> = {
  REPLENISH: 'bi.planType.REPLENISH',
  COLLECTION: 'bi.planType.COLLECTION',
  QUALITY_ACTION: 'bi.planType.QUALITY_ACTION',
  BUDGET_CONTROL: 'bi.planType.BUDGET_CONTROL',
  OTHER: 'bi.planType.OTHER',
};

/** 计划状态文案键 */
export const PLAN_STATUS_LABEL: Record<string, MessageKey> = {
  DRAFT: 'bi.planStatus.DRAFT',
  CONFIRMED: 'bi.planStatus.CONFIRMED',
  CANCELLED: 'bi.planStatus.CANCELLED',
};

/** 构造查询串（空值不下发，默认每页 20 条） */
function buildQuery(params: BiQueryParams): string {
  const search = new URLSearchParams();
  Object.entries(params as Record<string, string | number | undefined>).forEach(([key, value]) => {
    if (value !== undefined && value !== '') {
      search.set(key, String(value));
    }
  });
  if (!search.has('current')) search.set('current', '1');
  if (!search.has('size')) search.set('size', '20');
  return search.toString();
}

/** 查询经营驾驶舱（缓存缺失时后端按当前口径懒加载） */
export function getCockpit(periodCode?: string): Promise<CockpitView> {
  const suffix = periodCode ? `?periodCode=${encodeURIComponent(periodCode)}` : '';
  return http.get<CockpitView>(`/erp/v1/bi/cockpit${suffix}`);
}

/** 驾驶舱月度趋势（近 N 个月收入/成本/利润/订单数） */
export function getCockpitTrend(months = 6): Promise<CockpitTrendView[]> {
  return http.get<CockpitTrendView[]>(`/erp/v1/bi/cockpit/trend?months=${months}`);
}

/** 刷新驾驶舱快照 */
export function refreshCockpit(input: CockpitRefreshInput): Promise<CockpitView> {
  return http.post<CockpitView>('/erp/v1/bi/cockpit/refresh', input);
}

/** 主动失效快照 */
export function invalidateCockpit(periodCode: string): Promise<void> {
  return http.post<void>(
    `/erp/v1/bi/cockpit/invalidate?periodCode=${encodeURIComponent(periodCode)}`,
  );
}

/** 多维分析 */
export function queryCube(params: BiQueryParams): Promise<CubeResult> {
  return http.get<CubeResult>(`/erp/v1/bi/cube?${buildQuery(params)}`);
}

/** 报表定义分页 */
export function pageReportDefinitions(
  params: BiQueryParams = {},
): Promise<PageResult<ReportDefinitionView>> {
  return http.get<PageResult<ReportDefinitionView>>(
    `/erp/v1/bi/report/definition/page?${buildQuery(params)}`,
  );
}

/** 新增报表定义 */
export function createReportDefinition(
  input: ReportDefinitionInput,
): Promise<ReportDefinitionView> {
  return http.post<ReportDefinitionView>('/erp/v1/bi/report/definition', input);
}

/** 编辑报表定义 */
export function updateReportDefinition(
  reportNo: string,
  input: ReportDefinitionInput,
): Promise<ReportDefinitionView> {
  return http.put<ReportDefinitionView>(
    `/erp/v1/bi/report/definition/${encodeURIComponent(reportNo)}`,
    input,
  );
}

/** 执行报表 */
export function executeReport(reportNo: string, from?: string, to?: string): Promise<CubeResult> {
  const search = new URLSearchParams();
  if (from) search.set('from', from);
  if (to) search.set('to', to);
  const query = search.toString();
  return http.post<CubeResult>(
    `/erp/v1/bi/report/${encodeURIComponent(reportNo)}/execute${query ? `?${query}` : ''}`,
  );
}

/** 导出报表 CSV */
export function exportReportCsv(reportNo: string, from?: string, to?: string): Promise<string> {
  const search = new URLSearchParams();
  if (from) search.set('from', from);
  if (to) search.set('to', to);
  const query = search.toString();
  return http.get<string>(
    `/erp/v1/bi/report/${encodeURIComponent(reportNo)}/export${query ? `?${query}` : ''}`,
  );
}

/** 导出报表 Excel（xlsx 附件流） */
export function exportReportXlsx(
  reportNo: string,
  from?: string,
  to?: string,
): Promise<{ blob: Blob; filename: string }> {
  const query: Record<string, unknown> = {};
  if (from) query.from = from;
  if (to) query.to = to;
  return download(`/erp/v1/bi/report/${encodeURIComponent(reportNo)}/export/xlsx`, query);
}

/** 导出报表 PDF（附件流） */
export function exportReportPdf(
  reportNo: string,
  from?: string,
  to?: string,
): Promise<{ blob: Blob; filename: string }> {
  const query: Record<string, unknown> = {};
  if (from) query.from = from;
  if (to) query.to = to;
  return download(`/erp/v1/bi/report/${encodeURIComponent(reportNo)}/export/pdf`, query);
}

/** 报表异步导出任务 */
export interface ReportExportTaskView {
  taskNo: string;
  reportNo: string;
  format: string;
  fromDate?: string;
  toDate?: string;
  status: string;
  rowCount?: number;
  fileName?: string;
  fileSize?: number;
  errorMessage?: string;
  requestedBy?: number;
  startedAt?: string;
  finishedAt?: string;
  createTime?: string;
}

/** 创建报表异步导出任务（大数据量导出） */
export function createReportExportTask(
  reportNo: string,
  format = 'XLSX',
  from?: string,
  to?: string,
): Promise<ReportExportTaskView> {
  const search = new URLSearchParams({ format });
  if (from) search.set('from', from);
  if (to) search.set('to', to);
  return http.post<ReportExportTaskView>(
    `/erp/v1/bi/report/${encodeURIComponent(reportNo)}/export/async?${search.toString()}`,
  );
}

/** 查询报表异步导出任务状态 */
export function getReportExportTask(taskNo: string): Promise<ReportExportTaskView> {
  return http.get<ReportExportTaskView>(
    `/erp/v1/bi/report/export/task/${encodeURIComponent(taskNo)}`,
  );
}

/** 分页查询报表异步导出任务 */
export function pageReportExportTasks(
  params: BiQueryParams = {},
): Promise<PageResult<ReportExportTaskView>> {
  return http.get<PageResult<ReportExportTaskView>>(
    `/erp/v1/bi/report/export/task/page?${buildQuery(params)}`,
  );
}

/** 重试失败的报表异步导出任务（按原参数创建新任务） */
export function retryReportExportTask(taskNo: string): Promise<ReportExportTaskView> {
  return http.post<ReportExportTaskView>(
    `/erp/v1/bi/report/export/task/${encodeURIComponent(taskNo)}/retry`,
  );
}

/** 下载报表异步导出文件（任务成功后调用） */
export function downloadReportExportTask(
  taskNo: string,
): Promise<{ blob: Blob; filename: string }> {
  return download(`/erp/v1/bi/report/export/task/${encodeURIComponent(taskNo)}/download`);
}

/** 报表计划通知任务（重试队列运维视图） */
export interface ReportNotifyTaskView {
  id: number;
  scheduleNo: string;
  scheduleName?: string;
  reportNo: string;
  reportName?: string;
  channel: string;
  recipients?: string;
  runTime: string;
  status: string;
  attemptCount: number;
  nextRetryTime?: string;
  lastError?: string;
  createTime?: string;
}

/** 分页查询报表计划通知任务 */
export function pageReportNotifyTasks(
  params: BiQueryParams = {},
): Promise<PageResult<ReportNotifyTaskView>> {
  return http.get<PageResult<ReportNotifyTaskView>>(
    `/erp/v1/bi/report/notify/task/page?${buildQuery(params)}`,
  );
}

/** 人工重投失败的通知任务 */
export function retryReportNotifyTask(id: number): Promise<ReportNotifyTaskView> {
  return http.post<ReportNotifyTaskView>(
    `/erp/v1/bi/report/notify/task/${encodeURIComponent(String(id))}/retry`,
  );
}

/** 报表计划分页 */
export function pageReportSchedules(
  params: BiQueryParams = {},
): Promise<PageResult<ReportScheduleView>> {
  return http.get<PageResult<ReportScheduleView>>(
    `/erp/v1/bi/report/schedule/page?${buildQuery(params)}`,
  );
}

/** 新增报表计划 */
export function createReportSchedule(input: ReportScheduleInput): Promise<ReportScheduleView> {
  return http.post<ReportScheduleView>('/erp/v1/bi/report/schedule', input);
}

/** 编辑报表计划 */
export function updateReportSchedule(
  scheduleNo: string,
  input: ReportScheduleInput,
): Promise<ReportScheduleView> {
  return http.put<ReportScheduleView>(
    `/erp/v1/bi/report/schedule/${encodeURIComponent(scheduleNo)}`,
    input,
  );
}

/** 手动执行报表计划 */
export function runReportSchedule(scheduleNo: string): Promise<ReportScheduleView> {
  return http.post<ReportScheduleView>(
    `/erp/v1/bi/report/schedule/${encodeURIComponent(scheduleNo)}/run`,
  );
}

/** 预警规则分页 */
export function pageAlertRules(params: BiQueryParams = {}): Promise<PageResult<AlertRuleView>> {
  return http.get<PageResult<AlertRuleView>>(`/erp/v1/bi/alert/rule/page?${buildQuery(params)}`);
}

/** 新增预警规则 */
export function createAlertRule(input: AlertRuleInput): Promise<AlertRuleView> {
  return http.post<AlertRuleView>('/erp/v1/bi/alert/rule', input);
}

/** 编辑预警规则 */
export function updateAlertRule(ruleNo: string, input: AlertRuleInput): Promise<AlertRuleView> {
  return http.put<AlertRuleView>(`/erp/v1/bi/alert/rule/${encodeURIComponent(ruleNo)}`, input);
}

/** 预警事件分页 */
export function pageAlertEvents(params: BiQueryParams = {}): Promise<PageResult<AlertEventView>> {
  return http.get<PageResult<AlertEventView>>(`/erp/v1/bi/alert/event/page?${buildQuery(params)}`);
}

/** 评估预警规则 */
export function evaluateAlerts(ruleNo?: string): Promise<AlertEvaluationView> {
  const suffix = ruleNo ? `?ruleNo=${encodeURIComponent(ruleNo)}` : '';
  return http.post<AlertEvaluationView>(`/erp/v1/bi/alert/evaluate${suffix}`);
}

/** 指派预警事件负责人 */
export function assignAlert(id: number, input: AlertAssignInput): Promise<AlertEventView> {
  return http.post<AlertEventView>(`/erp/v1/bi/alert/event/${id}/assign`, input);
}

/** 确认预警事件 */
export function acknowledgeAlert(
  id: number,
  input: AlertHandleInput = {},
): Promise<AlertEventView> {
  return http.post<AlertEventView>(`/erp/v1/bi/alert/event/${id}/acknowledge`, input);
}

/** 关闭预警事件 */
export function closeAlert(id: number, input: AlertHandleInput = {}): Promise<AlertEventView> {
  return http.post<AlertEventView>(`/erp/v1/bi/alert/event/${id}/close`, input);
}

/** 预警转计划建议 */
export function createAlertPlan(
  eventId: number,
  input: AlertHandleInput = {},
): Promise<AlertPlanView> {
  return http.post<AlertPlanView>(`/erp/v1/bi/alert/event/${eventId}/plan`, input);
}

/** 预警计划建议分页 */
export function pageAlertPlans(params: BiQueryParams = {}): Promise<PageResult<AlertPlanView>> {
  return http.get<PageResult<AlertPlanView>>(`/erp/v1/bi/alert/plan/page?${buildQuery(params)}`);
}

/** 确认计划建议 */
export function confirmAlertPlan(id: number, input: AlertHandleInput = {}): Promise<AlertPlanView> {
  return http.post<AlertPlanView>(`/erp/v1/bi/alert/plan/${id}/confirm`, input);
}

/** 取消计划建议 */
export function cancelAlertPlan(id: number, input: AlertHandleInput = {}): Promise<AlertPlanView> {
  return http.post<AlertPlanView>(`/erp/v1/bi/alert/plan/${id}/cancel`, input);
}
