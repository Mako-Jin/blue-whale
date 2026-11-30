// ERP 生产计划 API：需求预测、主生产计划、生产订单（领料/完工入库）
import { http } from './client';
import type { PageResult } from './masterdata';

/** 需求预测分录 */
export interface ForecastLineView {
  lineNo: number;
  itemId?: number;
  itemCode: string;
  itemName?: string;
  uom?: string;
  quantity: number;
}

/** 需求预测批次 */
export interface ForecastView {
  id: number;
  batchNo: string;
  period: string;
  version: number;
  status: string;
  totalQuantity: number;
  remark?: string;
  lines?: ForecastLineView[];
}

/** 需求预测入参 */
export interface ForecastInput {
  period: string;
  version?: number;
  remark?: string;
  lines: { itemCode: string; quantity: number; uom?: string }[];
}

/** 主生产计划分录 */
export interface MpsLineView {
  lineNo: number;
  itemId?: number;
  itemCode: string;
  itemName?: string;
  uom?: string;
  plannedQuantity: number;
  releasedQuantity?: number;
}

/** 主生产计划 */
export interface MpsPlanView {
  id: number;
  planNo: string;
  period: string;
  status: string;
  totalPlanned: number;
  remark?: string;
  lines?: MpsLineView[];
}

/** 主生产计划入参 */
export interface MpsInput {
  period: string;
  remark?: string;
  lines: { itemCode: string; plannedQuantity: number; uom?: string }[];
}

/** 生产订单用料 */
export interface ProductionMaterialView {
  lineNo: number;
  itemId?: number;
  itemCode: string;
  itemName?: string;
  uom?: string;
  requiredQuantity: number;
  issuedQuantity?: number;
  issuedCost?: number;
  backflush?: boolean;
}

/** 生产订单联产品 / 副产品 */
export interface ProductionCoproductView {
  lineNo: number;
  itemId?: number;
  itemCode: string;
  itemName?: string;
  uom?: string;
  outputType: string;
  plannedQuantity: number;
  costShare: number;
  receivedQuantity?: number;
  receivedCost?: number;
}

/** 生产订单 */
export interface ProductionOrderView {
  id: number;
  orderNo: string;
  itemId?: number;
  itemCode: string;
  itemName?: string;
  plannedQuantity: number;
  completedQuantity?: number;
  completedCost?: number;
  totalMaterialCost?: number;
  issueWarehouseId: number;
  issueWarehouseName?: string;
  targetWarehouseId: number;
  targetWarehouseName?: string;
  planStartDate: string;
  planEndDate?: string;
  completeDate?: string;
  status: string;
  remark?: string;
  routingNo?: string;
  routingVersion?: string;
  routingStatus?: string;
  mesSyncStatus?: string;
  mesWorkOrderCode?: string;
  mesSyncedAt?: string;
  mesLastError?: string;
  sourceType?: string;
  sourceOrderId?: number;
  sourceOrderNo?: string;
  sourceLineNo?: number;
  materials?: ProductionMaterialView[];
  coproducts?: ProductionCoproductView[];
  operations?: ProductionOperationView[];
}

/** 生产订单工序 */
export interface ProductionOperationView {
  stepNo: number;
  name: string;
  workCenterCode?: string;
  standardHours?: number;
  setupHours?: number;
  plannedQuantity: number;
  qualifiedQuantity?: number;
  scrappedQuantity?: number;
  status?: string;
}

/** 工序报工入参 */
export interface ProductionOperationReportInput {
  qualifiedQuantity: number;
  scrappedQuantity?: number;
}

/** 生产用料调整行 */
export interface ProductionMaterialAdjustLineInput {
  lineNo: number;
  quantity: number;
  reason?: string;
}

/** 生产用料调整入参 */
export interface ProductionMaterialAdjustInput {
  lines: ProductionMaterialAdjustLineInput[];
}

/** 生产订单入参 */
export interface ProductionOrderInput {
  itemCode: string;
  plannedQuantity: number;
  issueWarehouseId: number;
  targetWarehouseId: number;
  planStartDate: string;
  planEndDate?: string;
  remark?: string;
  materials: { itemCode: string; requiredQuantity: number; uom?: string; backflush?: boolean }[];
  coProducts?: {
    itemCode: string;
    outputType: string;
    plannedQuantity: number;
    costShare: number;
    uom?: string;
  }[];
}

/** 销售订单行转生产订单输入（产出物料与数量取自订单行） */
export type ProductionOrderFromSalesOrderInput = Omit<
  ProductionOrderInput,
  'itemCode' | 'plannedQuantity'
>;

/** MRP 输入需求行 */
export interface MrpRunLineView {
  lineNo: number;
  itemCode: string;
  bomNo: string;
  bomVersion: string;
  quantity: number;
  dueDate: string;
}

/** MRP 需求追溯 */
export interface MrpTraceView {
  demandLineNo: number;
  bomPath: string;
  depth: number;
  unitQty: number;
  lossRate: number;
  grossQuantity: number;
}

/** MRP 计划订单 */
export interface MrpPlannedOrderView {
  id: number;
  runId: number;
  orderNo: string;
  orderType: string;
  itemId?: number;
  itemCode: string;
  itemName?: string;
  uom?: string;
  grossQuantity: number;
  availableQuantity: number;
  netQuantity: number;
  itemLevel?: number;
  bomNo?: string;
  bomVersion?: string;
  needDate: string;
  status: string;
  /** 转单目标类型：PURCHASE_REQUISITION / PRODUCTION_ORDER */
  convertedType?: string;
  /** 转单目标单据主键 */
  convertedOrderId?: number;
  /** 转单目标单号 */
  convertedOrderNo?: string;
  /** 转单时间 */
  convertedAt?: string;
  traces?: MrpTraceView[];
}

/** MRP 计划订单转采购申请入参（物料与数量取自计划订单） */
export interface MrpConvertPurchaseInput {
  supplierId: number;
  warehouseId: number;
  unitPrice: number;
  docDate?: string;
  requiredDate?: string;
  currency?: string;
  remark?: string;
}

/** MRP 计划订单转生产订单入参（产出物料与数量取自计划订单） */
export interface MrpConvertProductionInput {
  issueWarehouseId: number;
  targetWarehouseId: number;
  planStartDate: string;
  planEndDate?: string;
  remark?: string;
  materials: { itemCode: string; requiredQuantity: number; uom?: string; backflush?: boolean }[];
}

/** MRP 运行记录 */
export interface MrpRunView {
  id: number;
  runNo: string;
  status: string;
  demandLineCount: number;
  snapshotLineCount: number;
  plannedOrderCount: number;
  errorMessage?: string;
  remark?: string;
  startTime?: string;
  endTime?: string;
  lines?: MrpRunLineView[];
  orders?: MrpPlannedOrderView[];
}

/** MRP 运算入参 */
export interface MrpRunInput {
  remark?: string;
  lines: {
    itemCode: string;
    bomNo: string;
    versionNo: string;
    quantity: number;
    dueDate: string;
  }[];
}

/** 生产计划查询参数 */
export interface MfgQueryParams {
  current?: number;
  size?: number;
  keyword?: string;
  status?: string;
  period?: string;
  itemId?: number;
  warehouseId?: number;
  fromDate?: string;
  toDate?: string;
  runId?: number;
  orderType?: string;
  workCenterCode?: string;
  mesSyncStatus?: string;
  mesStatus?: string;
}

/** 构造查询串（空值不下发，默认每页 20 条） */
function buildQuery(params: MfgQueryParams): string {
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

/** 需求预测分页 */
export function pageForecasts(params: MfgQueryParams = {}): Promise<PageResult<ForecastView>> {
  return http.get<PageResult<ForecastView>>(`/erp/v1/mfg/forecast/page?${buildQuery(params)}`);
}

/** 需求预测详情 */
export function getForecast(id: number): Promise<ForecastView> {
  return http.get<ForecastView>(`/erp/v1/mfg/forecast/${id}`);
}

/** 新增需求预测 */
export function createForecast(input: ForecastInput): Promise<ForecastView> {
  return http.post<ForecastView>('/erp/v1/mfg/forecast', input);
}

/** 发布需求预测 */
export function publishForecast(id: number): Promise<ForecastView> {
  return http.post<ForecastView>(`/erp/v1/mfg/forecast/${id}/publish`);
}

/** 取消需求预测 */
export function cancelForecast(id: number): Promise<ForecastView> {
  return http.post<ForecastView>(`/erp/v1/mfg/forecast/${id}/cancel`);
}

/** 预测准确率回算行 */
export interface ForecastAccuracyView {
  period: string;
  itemId?: number;
  itemCode: string;
  itemName?: string;
  uom?: string;
  forecastQuantity: number;
  actualQuantity: number;
  variance: number;
  accuracyRate: number;
}

/** 预测准确率回算（按期间，取最新已发布版本预测对比实际发货） */
export function getForecastAccuracy(
  period: string,
  keyword?: string,
): Promise<ForecastAccuracyView[]> {
  const search = new URLSearchParams({ period });
  if (keyword) search.set('keyword', keyword);
  return http.get<ForecastAccuracyView[]>(`/erp/v1/mfg/forecast/accuracy?${search.toString()}`);
}

/** 主生产计划分页 */
export function pageMpsPlans(params: MfgQueryParams = {}): Promise<PageResult<MpsPlanView>> {
  return http.get<PageResult<MpsPlanView>>(`/erp/v1/mfg/mps/page?${buildQuery(params)}`);
}

/** 主生产计划详情 */
export function getMpsPlan(id: number): Promise<MpsPlanView> {
  return http.get<MpsPlanView>(`/erp/v1/mfg/mps/${id}`);
}

/** 新增主生产计划 */
export function createMpsPlan(input: MpsInput): Promise<MpsPlanView> {
  return http.post<MpsPlanView>('/erp/v1/mfg/mps', input);
}

/** 下达主生产计划 */
export function releaseMpsPlan(id: number): Promise<MpsPlanView> {
  return http.post<MpsPlanView>(`/erp/v1/mfg/mps/${id}/release`);
}

/** 取消主生产计划 */
export function cancelMpsPlan(id: number): Promise<MpsPlanView> {
  return http.post<MpsPlanView>(`/erp/v1/mfg/mps/${id}/cancel`);
}

/** 生产订单分页 */
export function pageProductionOrders(
  params: MfgQueryParams = {},
): Promise<PageResult<ProductionOrderView>> {
  return http.get<PageResult<ProductionOrderView>>(
    `/erp/v1/mfg/production/page?${buildQuery(params)}`,
  );
}

/** 生产订单详情（含用料） */
export function getProductionOrder(id: number): Promise<ProductionOrderView> {
  return http.get<ProductionOrderView>(`/erp/v1/mfg/production/${id}`);
}

/** 新增生产订单 */
export function createProductionOrder(input: ProductionOrderInput): Promise<ProductionOrderView> {
  return http.post<ProductionOrderView>('/erp/v1/mfg/production', input);
}

/** 销售订单行转生产订单 */
export function createProductionFromSalesOrder(
  salesOrderId: number,
  lineNo: number,
  input: ProductionOrderFromSalesOrderInput,
): Promise<ProductionOrderView> {
  return http.post<ProductionOrderView>(
    `/erp/v1/mfg/production/from-sales-order/${salesOrderId}/lines/${lineNo}`,
    input,
  );
}

/** 下达生产订单 */
export function releaseProductionOrder(id: number): Promise<ProductionOrderView> {
  return http.post<ProductionOrderView>(`/erp/v1/mfg/production/${id}/release`);
}

/** 生产领料 */
export function issueProduction(
  id: number,
  input: { lines: { lineNo: number; quantity: number }[] },
): Promise<ProductionOrderView> {
  return http.post<ProductionOrderView>(`/erp/v1/mfg/production/${id}/issue`, input);
}

/** 完工入库 */
export function completeProduction(
  id: number,
  input: {
    completeDate: string;
    quantity: number;
    /** 批次号（可选，登记批次并写入完工入库流水） */
    batchNo?: string;
    /** 批次生产日期（可选） */
    productionDate?: string;
    /** 批次有效期至（可选） */
    expiryDate?: string;
  },
): Promise<ProductionOrderView> {
  return http.post<ProductionOrderView>(`/erp/v1/mfg/production/${id}/complete`, input);
}

/** 生产订单结案 */
export function closeProductionOrder(id: number): Promise<ProductionOrderView> {
  return http.post<ProductionOrderView>(`/erp/v1/mfg/production/${id}/close`);
}

/** 取消生产订单 */
export function cancelProductionOrder(id: number): Promise<ProductionOrderView> {
  return http.post<ProductionOrderView>(`/erp/v1/mfg/production/${id}/cancel`);
}

/** 执行 MRP 运算 */
export function runMrp(input: MrpRunInput): Promise<MrpRunView> {
  return http.post<MrpRunView>('/erp/v1/mfg/mrp/runs', input);
}

/** MRP 运行记录分页 */
export function pageMrpRuns(params: MfgQueryParams = {}): Promise<PageResult<MrpRunView>> {
  return http.get<PageResult<MrpRunView>>(`/erp/v1/mfg/mrp/runs/page?${buildQuery(params)}`);
}

/** MRP 运行记录详情（含输入需求行与计划订单概览） */
export function getMrpRun(id: number): Promise<MrpRunView> {
  return http.get<MrpRunView>(`/erp/v1/mfg/mrp/runs/${id}`);
}

/** 按原输入重跑 MRP */
export function rerunMrp(id: number): Promise<MrpRunView> {
  return http.post<MrpRunView>(`/erp/v1/mfg/mrp/runs/${id}/rerun`);
}

/** MRP 计划订单分页 */
export function pageMrpPlannedOrders(
  params: MfgQueryParams = {},
): Promise<PageResult<MrpPlannedOrderView>> {
  return http.get<PageResult<MrpPlannedOrderView>>(
    `/erp/v1/mfg/mrp/orders/page?${buildQuery(params)}`,
  );
}

/** MRP 计划订单详情（含需求追溯） */
export function getMrpPlannedOrder(id: number): Promise<MrpPlannedOrderView> {
  return http.get<MrpPlannedOrderView>(`/erp/v1/mfg/mrp/orders/${id}`);
}

/** 计划订单转采购申请 */
export function convertMrpOrderToPurchase(
  id: number,
  input: MrpConvertPurchaseInput,
): Promise<MrpPlannedOrderView> {
  return http.post<MrpPlannedOrderView>(
    `/erp/v1/mfg/mrp/orders/${id}/convert/purchase`,
    input,
  );
}

/** 计划订单转生产订单 */
export function convertMrpOrderToProduction(
  id: number,
  input: MrpConvertProductionInput,
): Promise<MrpPlannedOrderView> {
  return http.post<MrpPlannedOrderView>(
    `/erp/v1/mfg/mrp/orders/${id}/convert/production`,
    input,
  );
}

/** 工作中心 */
export interface WorkCenterView {
  id: number;
  code: string;
  name: string;
  department?: string;
  dailyCapacityHours: number;
  efficiencyRate: number;
  workDays: string;
  status: string;
  remark?: string;
}

/** 工作中心入参 */
export interface WorkCenterInput {
  code: string;
  name: string;
  department?: string;
  dailyCapacityHours: number;
  efficiencyRate?: number;
  workDays?: string;
  status?: string;
  remark?: string;
}

/** CRP 工作中心日负荷 */
export interface CrpLoadView {
  workCenterCode: string;
  date: string;
  capacityHours: number;
  loadHours: number;
  utilizationPercent: number;
  overload: boolean;
}

/** CRP 工序排程 */
export interface CrpScheduleView {
  orderNo: string;
  itemCode: string;
  stepNo: number;
  name: string;
  workCenterCode: string;
  quantity: number;
  hours: number;
  startDate: string;
  endDate: string;
  status: string;
  delayed: boolean;
}

/** CRP 计算结果 */
export interface CrpView {
  loads: CrpLoadView[];
  schedule: CrpScheduleView[];
  excludedOrderCount: number;
  beyondHorizonHours: number;
}

/** 工作中心分页 */
export function pageWorkCenters(params: MfgQueryParams = {}): Promise<PageResult<WorkCenterView>> {
  return http.get<PageResult<WorkCenterView>>(
    `/erp/v1/mfg/work-centers/page?${buildQuery(params)}`,
  );
}

/** 全部工作中心（下拉用） */
export function listAllWorkCenters(): Promise<WorkCenterView[]> {
  return http.get<WorkCenterView[]>('/erp/v1/mfg/work-centers/all');
}

/** 新增工作中心 */
export function createWorkCenter(input: WorkCenterInput): Promise<WorkCenterView> {
  return http.post<WorkCenterView>('/erp/v1/mfg/work-centers', input);
}

/** 编辑工作中心 */
export function updateWorkCenter(id: number, input: WorkCenterInput): Promise<WorkCenterView> {
  return http.put<WorkCenterView>(`/erp/v1/mfg/work-centers/${id}`, input);
}

/** 删除工作中心 */
export function deleteWorkCenter(id: number): Promise<void> {
  return http.del<void>(`/erp/v1/mfg/work-centers/${id}`);
}

/** 查询产能负荷与工序排程 */
export function getCrpLoad(params: MfgQueryParams = {}): Promise<CrpView> {
  return http.get<CrpView>(`/erp/v1/mfg/crp/load?${buildQuery(params)}`);
}

/** 同步生产订单工艺路线 */
export function syncProductionRouting(id: number): Promise<ProductionOrderView> {
  return http.post<ProductionOrderView>(`/erp/v1/mfg/production/${id}/routing/sync`);
}

/** 工序报工 */
export function reportProductionOperation(
  id: number,
  stepNo: number,
  input: ProductionOperationReportInput,
): Promise<ProductionOrderView> {
  return http.post<ProductionOrderView>(
    `/erp/v1/mfg/production/${id}/operations/${stepNo}/report`,
    input,
  );
}

/** 生产退料 */
export function returnProductionMaterial(
  id: number,
  input: ProductionMaterialAdjustInput,
): Promise<ProductionOrderView> {
  return http.post<ProductionOrderView>(`/erp/v1/mfg/production/${id}/material/return`, input);
}

/** 生产报废 */
export function scrapProductionMaterial(
  id: number,
  input: ProductionMaterialAdjustInput,
): Promise<ProductionOrderView> {
  return http.post<ProductionOrderView>(`/erp/v1/mfg/production/${id}/material/scrap`, input);
}

/** MES 任务进度 */
export interface MesTaskView {
  taskNo?: string;
  seqNo?: number;
  operationCode?: string;
  plannedQuantity?: number;
  reportedQuantity?: number;
  qualifiedQuantity?: number;
  completedQuantity?: number;
  status?: string;
}

/** MES 进度快照 */
export interface MesProgressView {
  erpOrderNo: string;
  workOrderId?: number;
  workOrderCode?: string;
  mesStatus?: string;
  plannedQuantity?: number;
  reportedQuantity?: number;
  qualifiedQuantity?: number;
  completedQuantity?: number;
  tasks?: MesTaskView[];
  eventId?: string;
  receivedAt?: string;
}

/** MES 回调流水 */
export interface MesCallbackView {
  orderId?: number;
  erpOrderNo: string;
  callbackType: string;
  sourceEventId: string;
  status: string;
  payload?: string;
  error?: string;
  receivedAt?: string;
}

/** MES 对账行 */
export interface MesReconcileView {
  orderId: number;
  orderNo: string;
  itemCode: string;
  itemName?: string;
  plannedQuantity: number;
  completedQuantity?: number;
  status: string;
  planStartDate?: string;
  mesSyncStatus?: string;
  mesWorkOrderCode?: string;
  mesSyncedAt?: string;
  mesLastError?: string;
  mesStatus?: string;
  mesReportedQuantity?: number;
  mesQualifiedQuantity?: number;
  mesCompletedQuantity?: number;
  mesReceivedAt?: string;
  completedMismatch?: boolean;
  callbackRejected?: boolean;
  lastCallbackStatus?: string;
  lastCallbackError?: string;
}

/** MES 对账详情 */
export interface MesReconcileDetailView {
  order: ProductionOrderView;
  progress?: MesProgressView | null;
  callbacks: MesCallbackView[];
}

/** MES 对账分页 */
export function pageMesReconcile(
  params: MfgQueryParams = {},
): Promise<PageResult<MesReconcileView>> {
  return http.get<PageResult<MesReconcileView>>(
    `/erp/v1/mfg/mes/reconcile/page?${buildQuery(params)}`,
  );
}

/** MES 对账详情 */
export function getMesReconcileDetail(orderId: number): Promise<MesReconcileDetailView> {
  return http.get<MesReconcileDetailView>(`/erp/v1/mfg/mes/reconcile/${orderId}`);
}

/** 重推生产订单到 MES */
export function pushMesOrder(orderId: number): Promise<ProductionOrderView> {
  return http.post<ProductionOrderView>(`/erp/v1/mfg/mes/reconcile/${orderId}/push`);
}

/** 从 MES 拉取工单进度 */
export function pullMesOrder(orderId: number): Promise<MesProgressView | null> {
  return http.post<MesProgressView | null>(`/erp/v1/mfg/mes/reconcile/${orderId}/pull`);
}

/** 人工确认 MES 完工入库 */
export function applyMesCompletion(
  orderId: number,
  quantity: number,
): Promise<ProductionOrderView> {
  return http.post<ProductionOrderView>(`/erp/v1/mfg/mes/reconcile/${orderId}/completion-apply`, {
    quantity,
  });
}
