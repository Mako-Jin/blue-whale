// ERP 质量与设备 API：检验单/NCR/质量成本、设备/保养/OEE、量具/校准
import { http } from './client';
import type { PageResult } from './masterdata';
import type { MessageKey } from '../i18n/messages';

/** 质量与设备查询参数 */
export interface QcQueryParams {
  current?: number;
  size?: number;
  keyword?: string;
  status?: string;
  inspectionType?: string;
  sourceType?: string;
  itemCode?: string;
  lotNo?: string;
  supplierCode?: string;
  equipmentNo?: string;
  toolNo?: string;
  costType?: string;
  characteristic?: string;
  fromDate?: string;
  toDate?: string;
}

/** 检验项 */
export interface InspectionItemView {
  lineNo: number;
  itemName: string;
  standardValue?: string;
  actualValue?: string;
  result?: string;
  remark?: string;
}

/** 检验单 */
export interface InspectionView {
  id: number;
  orderNo: string;
  inspectionType: string;
  sourceType?: string;
  sourceNo: string;
  itemId?: number;
  itemCode: string;
  itemName?: string;
  lotNo?: string;
  quantity: number;
  inspectedQuantity: number;
  aqlLevel?: number;
  sampleSize?: number;
  acceptNumber?: number;
  rejectNumber?: number;
  supplierCode?: string;
  status: string;
  inspector?: string;
  inspectDate: string;
  toolId?: number;
  toolNo?: string;
  ncrId?: number;
  remark?: string;
  items?: InspectionItemView[];
}

/** 检验单新建入参 */
export interface InspectionCreateInput {
  inspectionType: string;
  sourceType?: string;
  sourceNo: string;
  itemCode: string;
  lotNo?: string;
  quantity: number;
  aqlLevel?: number;
  supplierCode?: string;
  inspector?: string;
  inspectDate: string;
  toolNo?: string;
  remark?: string;
  items: Array<{ itemName: string; standardValue?: string }>;
}

/** 检验项录入行 */
export interface InspectionRecordLine {
  lineNo: number;
  actualValue?: string;
  result: string;
  remark?: string;
}

/** 检验项录入入参 */
export interface InspectionRecordInput {
  lines: InspectionRecordLine[];
}

/** 不合格品单 */
export interface NcrView {
  id: number;
  ncrNo: string;
  sourceType?: string;
  sourceNo: string;
  itemId?: number;
  itemName: string;
  lotNo?: string;
  quantity: number;
  defectDesc: string;
  disposition?: string;
  status: string;
  costAmount: number;
  disposeDate?: string;
  closeDate?: string;
  remark?: string;
  rootCause?: string;
  responsibility?: string;
  correctiveAction?: string;
  preventiveAction?: string;
  closeRequestBy?: string;
  closeRequestTime?: string;
  closeApprovalStatus?: string;
  closeApprovalBy?: string;
  closeApprovalRemark?: string;
  closeApprovalTime?: string;
}

/** 不合格品登记入参 */
export interface NcrCreateInput {
  sourceType?: string;
  sourceNo: string;
  itemName: string;
  lotNo?: string;
  quantity?: number;
  defectDesc: string;
  remark?: string;
}

/** 不合格品处置入参 */
export interface NcrDisposeInput {
  disposition: string;
  disposeDate: string;
  costAmount?: number;
  remark?: string;
  rootCause?: string;
  responsibility?: string;
  correctiveAction?: string;
  preventiveAction?: string;
}

/** 不合格品关闭入参 */
export interface NcrCloseInput {
  closeDate: string;
  remark?: string;
}

/** 不合格品关闭审批入参 */
export interface NcrApprovalInput {
  requestBy?: string;
  approver?: string;
  remark?: string;
}

/** 质量成本 */
export interface QualityCostView {
  id: number;
  costNo: string;
  sourceType?: string;
  sourceNo?: string;
  costType: string;
  amount: number;
  costDate: string;
  remark?: string;
}

/** 供应商质量绩效 */
export interface SupplierQualityView {
  supplierCode: string;
  totalInspections: number;
  passedInspections: number;
  failedInspections: number;
  passRate: number;
  totalQuantity: number;
  failedQuantity: number;
  lastInspectDate?: string;
}

/** 质量追溯与召回 */
export interface TraceabilityView {
  lotNo: string;
  inspectionCount: number;
  failedInspectionCount: number;
  ncrCount: number;
  openNcrCount: number;
  ncrQuantity: number;
  recallRequired: boolean;
  inspections: InspectionView[];
  ncrs: NcrView[];
}

/** SPC 过程能力样本 */
export interface SpcSampleView {
  id: number;
  itemCode: string;
  itemName?: string;
  characteristic: string;
  equipmentNo?: string;
  usl?: number | null;
  lsl?: number | null;
  targetValue?: number | null;
  measuredValue: number;
  measureDate: string;
  sampleNo?: number;
  operator?: string;
  remark?: string;
}

/** SPC 批量录入入参（同一物料 + 特性的一次测量批次） */
export interface SpcSampleInput {
  itemCode: string;
  itemName?: string;
  characteristic: string;
  equipmentNo?: string;
  usl?: number;
  lsl?: number;
  targetValue?: number;
  measureDate: string;
  operator?: string;
  remark?: string;
  values: number[];
}

/** SPC 过程能力汇总 */
export interface SpcCapabilityView {
  itemCode: string;
  itemName?: string;
  characteristic: string;
  equipmentNo?: string;
  sampleCount: number;
  mean?: number | null;
  stdDev?: number | null;
  minValue?: number | null;
  maxValue?: number | null;
  usl?: number | null;
  lsl?: number | null;
  cp?: number | null;
  cpu?: number | null;
  cpl?: number | null;
  cpk?: number | null;
  grade: string;
}

/** FMEA 条目 */
export interface FmeaView {
  id: number;
  fmeaNo: string;
  itemCode: string;
  itemName?: string;
  processName: string;
  failureMode: string;
  failureEffect?: string;
  failureCause?: string;
  severity: number;
  occurrence: number;
  detection: number;
  rpn: number;
  riskLevel: string;
  actionPlan?: string;
  responsible?: string;
  targetDate?: string;
  status: string;
  remark?: string;
}

/** FMEA 新增/编辑入参 */
export interface FmeaSaveInput {
  itemCode: string;
  itemName?: string;
  processName: string;
  failureMode: string;
  failureEffect?: string;
  failureCause?: string;
  severity: number;
  occurrence: number;
  detection: number;
  actionPlan?: string;
  responsible?: string;
  targetDate?: string;
  status?: string;
  remark?: string;
}

/** 设备档案 */
export interface EquipmentView {
  id: number;
  equipmentNo: string;
  name: string;
  equipmentType?: string;
  location?: string;
  status: string;
  purchaseDate?: string;
  assetNo?: string;
  originalCost?: number;
  salvageRate?: number;
  usefulLifeMonths?: number;
  accumulatedDepreciation?: number;
  netBookValue?: number;
  lastDepreciationPeriod?: string;
  remark?: string;
}

/** 设备保存入参 */
export interface EquipmentInput {
  equipmentNo: string;
  name: string;
  equipmentType?: string;
  location?: string;
  status?: string;
  purchaseDate?: string;
  assetNo?: string;
  originalCost?: number;
  salvageRate?: number;
  usefulLifeMonths?: number;
  remark?: string;
}

/** 设备点检记录 */
export interface EquipmentCheckView {
  id: number;
  checkNo: string;
  equipmentNo: string;
  checkDate: string;
  checker: string;
  result: string;
  abnormalDesc?: string;
  remark?: string;
}

/** 设备点检保存入参（同设备同日期覆盖同一记录） */
export interface EquipmentCheckInput {
  equipmentNo: string;
  checkDate: string;
  checker: string;
  result?: string;
  abnormalDesc?: string;
  remark?: string;
}

/** 保养计划 */
export interface MaintenancePlanView {
  id: number;
  planNo: string;
  equipmentNo: string;
  cycleDays: number;
  lastDate?: string;
  nextDate?: string;
  status: string;
  remark?: string;
}

/** 保养计划保存入参 */
export interface MaintenancePlanInput {
  equipmentNo: string;
  cycleDays: number;
  lastDate?: string;
  nextDate?: string;
  status?: string;
  remark?: string;
}

/** 保养工单 */
export interface MaintenanceOrderView {
  id: number;
  orderNo: string;
  equipmentNo: string;
  planId?: number;
  maintenanceType: string;
  assignee?: string;
  status: string;
  planDate: string;
  completeDate?: string;
  costAmount: number;
  laborHours?: number;
  result?: string;
  remark?: string;
}

/** 保养工单新建入参 */
export interface MaintenanceOrderCreateInput {
  equipmentNo: string;
  planId?: number;
  maintenanceType: string;
  planDate: string;
  remark?: string;
}

/** 保养工单完成入参 */
export interface MaintenanceCompleteInput {
  completeDate: string;
  costAmount?: number;
  laborHours?: number;
  result?: string;
  remark?: string;
}

/** 保养工单派工入参 */
export interface MaintenanceAssignInput {
  assignee: string;
}

/** OEE 记录 */
export interface OeeRecordView {
  id: number;
  equipmentNo: string;
  recordDate: string;
  plannedMinutes: number;
  runMinutes: number;
  downMinutes: number;
  stopCategory?: string;
  stopReason?: string;
  shift?: string;
  productionLine?: string;
  idealQty: number;
  outputQty: number;
  goodQty: number;
  availabilityRate: number;
  performanceRate: number;
  qualityRate: number;
  oeeRate: number;
}

/** OEE 产线汇总 */
export interface OeeLineSummaryView {
  productionLine: string;
  recordCount: number;
  plannedMinutes: number;
  runMinutes: number;
  downMinutes: number;
  idealQty: number;
  outputQty: number;
  goodQty: number;
  availabilityRate: number;
  performanceRate: number;
  qualityRate: number;
  oeeRate: number;
}

/** OEE 班次汇总 */
export interface OeeShiftSummaryView {
  shift: string;
  recordCount: number;
  plannedMinutes: number;
  runMinutes: number;
  downMinutes: number;
  idealQty: number;
  outputQty: number;
  goodQty: number;
  availabilityRate: number;
  performanceRate: number;
  qualityRate: number;
  oeeRate: number;
}

/** OEE 月度趋势 */
export interface OeeTrendView {
  period: string;
  recordCount: number;
  availabilityRate: number;
  performanceRate: number;
  qualityRate: number;
  oeeRate: number;
  outputQty: number;
  goodQty: number;
}

/** OEE 采集批次（MES / SCADA 推送） */
export interface OeeCollectBatchView {
  id: number;
  batchNo: string;
  source: string;
  recordCount: number;
  successCount: number;
  status: string;
  collectTime: string;
  remark?: string;
}

/** OEE 回传入参（同设备同日期幂等覆盖） */
export interface OeeRecordInput {
  equipmentNo: string;
  recordDate: string;
  plannedMinutes: number;
  runMinutes?: number;
  downMinutes?: number;
  stopCategory?: string;
  stopReason?: string;
  shift?: string;
  productionLine?: string;
  idealQty: number;
  outputQty?: number;
  goodQty?: number;
}

/** 设备备件 */
export interface SparePartView {
  id: number;
  spareNo: string;
  name: string;
  spec?: string;
  unit?: string;
  equipmentNo?: string;
  stockQty: number;
  minQty: number;
  location?: string;
  remark?: string;
  lowStock: boolean;
}

/** 设备备件保存入参 */
export interface SparePartInput {
  spareNo: string;
  name: string;
  spec?: string;
  unit?: string;
  equipmentNo?: string;
  stockQty?: number;
  minQty?: number;
  location?: string;
  remark?: string;
}

/** 量具台账 */
export interface MeasuringToolView {
  id: number;
  toolNo: string;
  name: string;
  toolType?: string;
  precisionValue?: string;
  calibrationCycleMonths: number;
  lastCalibrationDate?: string;
  nextCalibrationDate?: string;
  calibrationOrg?: string;
  certificateUrl?: string;
  status: string;
  remark?: string;
}

/** 量具保存入参 */
export interface MeasuringToolInput {
  toolNo: string;
  name: string;
  toolType?: string;
  precisionValue?: string;
  calibrationCycleMonths: number;
  lastCalibrationDate?: string;
  nextCalibrationDate?: string;
  calibrationOrg?: string;
  certificateUrl?: string;
  status?: string;
  remark?: string;
}

/** 量具校准到期视图（overdue 为 true 表示已超期） */
export interface CalibrationDueView {
  id: number;
  toolNo: string;
  name: string;
  lastCalibrationDate?: string;
  nextCalibrationDate?: string;
  daysRemaining: number;
  overdue: boolean;
}

/** 量具借还记录 */
export interface ToolLoanView {
  id: number;
  loanNo: string;
  toolNo: string;
  borrower: string;
  loanDate: string;
  expectedReturnDate?: string;
  actualReturnDate?: string;
  status: string;
  remark?: string;
}

/** 量具借出登记入参 */
export interface ToolLoanInput {
  toolNo: string;
  borrower: string;
  loanDate: string;
  expectedReturnDate?: string;
  remark?: string;
}

/** 校准计划 */
export interface CalibrationPlanView {
  id: number;
  planNo: string;
  toolNo: string;
  cycleMonths: number;
  nextDate: string;
  status: string;
  remark?: string;
}

/** 校准计划保存入参 */
export interface CalibrationPlanInput {
  toolNo: string;
  cycleMonths: number;
  nextDate: string;
  status?: string;
  remark?: string;
}

/** 校准记录 */
export interface CalibrationRecordView {
  id: number;
  recordNo: string;
  toolNo: string;
  planId?: number;
  calibrationDate: string;
  result: string;
  certificateNo?: string;
  remark?: string;
}

/** 校准登记入参 */
export interface CalibrationRecordInput {
  toolNo: string;
  planId?: number;
  calibrationDate: string;
  result: string;
  certificateNo?: string;
  remark?: string;
}

/** 检验状态文案键（渲染期 t() 现翻） */
export const INSPECTION_STATUS_LABEL: Record<string, MessageKey> = {
  DRAFT: 'dict.status.DRAFT',
  INSPECTING: 'qc.status.inspecting',
  PASSED: 'qc.status.passed',
  FAILED: 'qc.status.failed',
  CANCELLED: 'dict.status.CANCELLED',
};

/** 检验类型文案键 */
export const INSPECTION_TYPE_LABEL: Record<string, MessageKey> = {
  IQC: 'qc.enum.iqc',
  IPQC: 'qc.enum.ipqc',
  FQC: 'qc.enum.fqc',
};

/** 来源类型文案键 */
export const QC_SOURCE_LABEL: Record<string, MessageKey> = {
  PURCHASE_RECEIPT: 'qc.enum.purchaseReceipt',
  PRODUCTION_ORDER: 'qc.enum.productionOrder',
  MANUAL: 'qc.enum.manual',
  INSPECTION: 'qc.enum.inspection',
  NCR: 'qc.enum.ncr',
};

/** 检验结论/校准结论文案键 */
export const QC_RESULT_LABEL: Record<string, MessageKey> = {
  PASS: 'qc.status.passed',
  FAIL: 'qc.status.failed',
};

/** 不合格品状态文案键 */
export const NCR_STATUS_LABEL: Record<string, MessageKey> = {
  OPEN: 'qc.ncr.statusOpen',
  DISPOSED: 'qc.ncr.statusDisposed',
  CLOSE_PENDING: 'qc.ncr.statusClosePending',
  CLOSED: 'dict.status.CLOSED',
};

/** 不合格品关闭审批状态文案键 */
export const NCR_APPROVAL_LABEL: Record<string, MessageKey> = {
  NONE: 'qc.ncr.approvalNone',
  PENDING: 'qc.ncr.approvalPending',
  APPROVED: 'qc.ncr.approvalApproved',
  REJECTED: 'qc.ncr.approvalRejected',
};

/** 处置方式文案键 */
export const DISPOSITION_LABEL: Record<string, MessageKey> = {
  REWORK: 'qc.enum.rework',
  CONCESSION: 'qc.enum.concession',
  SCRAP: 'qc.enum.scrap',
  RETURN: 'qc.enum.return',
};

/** 质量成本类型文案键 */
export const COST_TYPE_LABEL: Record<string, MessageKey> = {
  REWORK: 'qc.cost.typeRework',
  SCRAP: 'qc.cost.typeScrap',
  INSPECTION: 'qc.cost.typeInspection',
};

/** 设备状态文案键 */
export const EQUIPMENT_STATUS_LABEL: Record<string, MessageKey> = {
  RUNNING: 'dict.status.RUNNING',
  IDLE: 'qc.equipment.statusIdle',
  DOWN: 'qc.equipment.statusDown',
  RETIRED: 'qc.equipment.statusRetired',
};

/** 启用状态文案键 */
export const ENABLED_STATUS_LABEL: Record<string, MessageKey> = {
  ACTIVE: 'dict.status.ENABLED',
  DISABLED: 'dict.status.DISABLED',
};

/** 量具借还状态文案键 */
export const LOAN_STATUS_LABEL: Record<string, MessageKey> = {
  LOANED: 'qc.loan.statusLoaned',
  RETURNED: 'qc.loan.statusReturned',
};

/** OEE 停机分类文案键 */
export const OEE_STOP_CATEGORY_LABEL: Record<string, MessageKey> = {
  EQUIPMENT: 'qc.oee.stopCategoryEquipment',
  MATERIAL: 'qc.oee.stopCategoryMaterial',
  CHANGEOVER: 'qc.oee.stopCategoryChangeover',
  QUALITY: 'qc.oee.stopCategoryQuality',
  OTHER: 'qc.oee.stopCategoryOther',
};

/** OEE 班次文案键 */
export const OEE_SHIFT_LABEL: Record<string, MessageKey> = {
  DAY: 'qc.oee.shiftDay',
  NIGHT: 'qc.oee.shiftNight',
  UNSPECIFIED: 'qc.oee.shiftUnspecified',
};

/** SPC 过程能力等级文案键 */
export const SPC_GRADE_LABEL: Record<string, MessageKey> = {
  EXCELLENT: 'qc.spc.gradeExcellent',
  ADEQUATE: 'qc.spc.gradeAdequate',
  MARGINAL: 'qc.spc.gradeMarginal',
  INADEQUATE: 'qc.spc.gradeInadequate',
  UNKNOWN: 'qc.spc.gradeUnknown',
};

/** 设备点检结果文案键 */
export const EQUIPMENT_CHECK_RESULT_LABEL: Record<string, MessageKey> = {
  NORMAL: 'qc.check.ResultNormal',
  ABNORMAL: 'qc.check.ResultAbnormal',
};

/** FMEA 状态文案键 */
export const FMEA_STATUS_LABEL: Record<string, MessageKey> = {
  OPEN: 'qc.fmea.statusOpen',
  IN_PROGRESS: 'qc.fmea.statusInProgress',
  CLOSED: 'qc.fmea.statusClosed',
};

/** FMEA 风险等级文案键 */
export const FMEA_RISK_LABEL: Record<string, MessageKey> = {
  HIGH: 'qc.fmea.riskHigh',
  MEDIUM: 'qc.fmea.riskMedium',
  LOW: 'qc.fmea.riskLow',
};

/** 保养类型文案键 */
export const MAINTENANCE_TYPE_LABEL: Record<string, MessageKey> = {
  PREVENTIVE: 'qc.maintenance.typePreventive',
  CORRECTIVE: 'qc.maintenance.typeCorrective',
};

/** 保养工单状态文案键 */
export const MAINTENANCE_STATUS_LABEL: Record<string, MessageKey> = {
  OPEN: 'qc.maintenance.statusOpen',
  IN_PROGRESS: 'qc.maintenance.statusInProgress',
  COMPLETED: 'qc.maintenance.statusCompleted',
  CANCELLED: 'dict.status.CANCELLED',
};

/** 质量状态颜色 */
export function qcStatusColor(status: string): string {
  if (['PASSED', 'COMPLETED', 'CLOSED', 'RUNNING', 'ACTIVE'].includes(status)) return 'green';
  if (['INSPECTING', 'IN_PROGRESS', 'DISPOSED'].includes(status)) return 'blue';
  if (['FAILED', 'DOWN'].includes(status)) return 'red';
  if (['DRAFT', 'OPEN'].includes(status)) return 'orange';
  return 'default';
}

/** 构造查询串（空值不下发，默认每页 20 条） */
function buildQuery(params: QcQueryParams): string {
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

/** 检验单分页 */
export function pageInspections(params: QcQueryParams = {}): Promise<PageResult<InspectionView>> {
  return http.get<PageResult<InspectionView>>(`/erp/v1/qc/inspection/page?${buildQuery(params)}`);
}

/** 检验单详情 */
export function getInspection(id: number): Promise<InspectionView> {
  return http.get<InspectionView>(`/erp/v1/qc/inspection/${id}`);
}

/** 新增检验单 */
export function createInspection(input: InspectionCreateInput): Promise<InspectionView> {
  return http.post<InspectionView>('/erp/v1/qc/inspection', input);
}

/** 录入检验项 */
export function recordInspection(
  id: number,
  input: InspectionRecordInput,
): Promise<InspectionView> {
  return http.post<InspectionView>(`/erp/v1/qc/inspection/${id}/record`, input);
}

/** 判定检验单（不合格自动生成 NCR） */
export function judgeInspection(id: number): Promise<InspectionView> {
  return http.post<InspectionView>(`/erp/v1/qc/inspection/${id}/judge`);
}

/** 不合格品单分页 */
export function pageNcr(params: QcQueryParams = {}): Promise<PageResult<NcrView>> {
  return http.get<PageResult<NcrView>>(`/erp/v1/qc/ncr/page?${buildQuery(params)}`);
}

/** 手工登记不合格品单 */
export function createNcr(input: NcrCreateInput): Promise<NcrView> {
  return http.post<NcrView>('/erp/v1/qc/ncr', input);
}

/** 处置不合格品单（登记成本自动生成质量成本） */
export function disposeNcr(id: number, input: NcrDisposeInput): Promise<NcrView> {
  return http.post<NcrView>(`/erp/v1/qc/ncr/${id}/dispose`, input);
}

/** 关闭不合格品单 */
export function closeNcr(id: number, input: NcrCloseInput): Promise<NcrView> {
  return http.post<NcrView>(`/erp/v1/qc/ncr/${id}/close`, input);
}

/** 提交不合格品关闭审批 */
export function requestNcrClose(id: number, input: NcrApprovalInput): Promise<NcrView> {
  return http.post<NcrView>(`/erp/v1/qc/ncr/${id}/close-request`, input);
}

/** 审批通过不合格品关闭 */
export function approveNcrClose(id: number, input: NcrApprovalInput): Promise<NcrView> {
  return http.post<NcrView>(`/erp/v1/qc/ncr/${id}/close-approve`, input);
}

/** 驳回不合格品关闭 */
export function rejectNcrClose(id: number, input: NcrApprovalInput): Promise<NcrView> {
  return http.post<NcrView>(`/erp/v1/qc/ncr/${id}/close-reject`, input);
}

/** 质量成本分页 */
export function pageQualityCost(params: QcQueryParams = {}): Promise<PageResult<QualityCostView>> {
  return http.get<PageResult<QualityCostView>>(
    `/erp/v1/qc/quality-cost/page?${buildQuery(params)}`,
  );
}

/** 供应商质量绩效汇总（按检验日期区间，可空） */
export function listSupplierQuality(
  fromDate?: string,
  toDate?: string,
): Promise<SupplierQualityView[]> {
  const search = new URLSearchParams();
  if (fromDate) search.set('fromDate', fromDate);
  if (toDate) search.set('toDate', toDate);
  return http.get<SupplierQualityView[]>(
    `/erp/v1/qc/supplier-quality/performance?${search.toString()}`,
  );
}

/** 按批次号追溯检验与不合格品记录 */
export function traceLot(lotNo: string): Promise<TraceabilityView> {
  return http.get<TraceabilityView>(
    `/erp/v1/qc/traceability?lotNo=${encodeURIComponent(lotNo)}`,
  );
}

/** SPC 样本分页 */
export function pageSpcSamples(params: QcQueryParams = {}): Promise<PageResult<SpcSampleView>> {
  return http.get<PageResult<SpcSampleView>>(`/erp/v1/qc/spc/sample/page?${buildQuery(params)}`);
}

/** 批量录入 SPC 样本（每个实测值一条记录） */
export function recordSpcSamples(input: SpcSampleInput): Promise<SpcSampleView[]> {
  return http.post<SpcSampleView[]>('/erp/v1/qc/spc/sample', input);
}

/** SPC 过程能力汇总（日期区间可空，默认近 90 天；Cpk 升序） */
export function spcCapability(params: QcQueryParams = {}): Promise<SpcCapabilityView[]> {
  const search = new URLSearchParams();
  if (params.itemCode) search.set('itemCode', params.itemCode);
  if (params.characteristic) search.set('characteristic', params.characteristic);
  if (params.equipmentNo) search.set('equipmentNo', params.equipmentNo);
  if (params.fromDate) search.set('fromDate', params.fromDate);
  if (params.toDate) search.set('toDate', params.toDate);
  return http.get<SpcCapabilityView[]>(`/erp/v1/qc/spc/capability?${search.toString()}`);
}

/** FMEA 条目分页（按 RPN 降序） */
export function pageFmeas(params: QcQueryParams = {}): Promise<PageResult<FmeaView>> {
  return http.get<PageResult<FmeaView>>(`/erp/v1/qc/fmea/page?${buildQuery(params)}`);
}

/** 新增 FMEA 条目 */
export function createFmea(input: FmeaSaveInput): Promise<FmeaView> {
  return http.post<FmeaView>('/erp/v1/qc/fmea', input);
}

/** 编辑 FMEA 条目 */
export function updateFmea(id: number, input: FmeaSaveInput): Promise<FmeaView> {
  return http.put<FmeaView>(`/erp/v1/qc/fmea/${id}`, input);
}

/** 设备分页 */
export function pageEquipment(params: QcQueryParams = {}): Promise<PageResult<EquipmentView>> {
  return http.get<PageResult<EquipmentView>>(`/erp/v1/qc/equipment/page?${buildQuery(params)}`);
}

/** 设备点检分页 */
export function pageEquipmentChecks(
  params: QcQueryParams = {},
): Promise<PageResult<EquipmentCheckView>> {
  return http.get<PageResult<EquipmentCheckView>>(
    `/erp/v1/qc/equipment/check/page?${buildQuery(params)}`,
  );
}

/** 保存设备点检记录（同设备同日期覆盖） */
export function saveEquipmentCheck(input: EquipmentCheckInput): Promise<EquipmentCheckView> {
  return http.post<EquipmentCheckView>('/erp/v1/qc/equipment/check', input);
}

/** 新增设备档案 */
export function createEquipment(input: EquipmentInput): Promise<EquipmentView> {
  return http.post<EquipmentView>('/erp/v1/qc/equipment', input);
}

/** 编辑设备档案 */
export function updateEquipment(
  equipmentNo: string,
  input: EquipmentInput,
): Promise<EquipmentView> {
  return http.put<EquipmentView>(`/erp/v1/qc/equipment/${equipmentNo}`, input);
}

/** 设备资产计提折旧（直线法，同一期间只允许一次） */
export function depreciateEquipment(
  equipmentNo: string,
  periodCode?: string,
): Promise<EquipmentView> {
  return http.post<EquipmentView>(`/erp/v1/qc/equipment/${equipmentNo}/depreciate`, {
    periodCode,
  });
}

/** 设备备件分页 */
export function pageSpareParts(params: QcQueryParams = {}): Promise<PageResult<SparePartView>> {
  return http.get<PageResult<SparePartView>>(`/erp/v1/qc/spare-part/page?${buildQuery(params)}`);
}

/** 新增设备备件 */
export function createSparePart(input: SparePartInput): Promise<SparePartView> {
  return http.post<SparePartView>('/erp/v1/qc/spare-part', input);
}

/** 编辑设备备件 */
export function updateSparePart(spareNo: string, input: SparePartInput): Promise<SparePartView> {
  return http.put<SparePartView>(`/erp/v1/qc/spare-part/${spareNo}`, input);
}

/** 保养计划分页 */
export function pageMaintenancePlans(
  params: QcQueryParams = {},
): Promise<PageResult<MaintenancePlanView>> {
  return http.get<PageResult<MaintenancePlanView>>(
    `/erp/v1/qc/maintenance/plan/page?${buildQuery(params)}`,
  );
}

/** 新增保养计划 */
export function createMaintenancePlan(input: MaintenancePlanInput): Promise<MaintenancePlanView> {
  return http.post<MaintenancePlanView>('/erp/v1/qc/maintenance/plan', input);
}

/** 编辑保养计划 */
export function updateMaintenancePlan(
  id: number,
  input: MaintenancePlanInput,
): Promise<MaintenancePlanView> {
  return http.put<MaintenancePlanView>(`/erp/v1/qc/maintenance/plan/${id}`, input);
}

/** 保养工单分页 */
export function pageMaintenanceOrders(
  params: QcQueryParams = {},
): Promise<PageResult<MaintenanceOrderView>> {
  return http.get<PageResult<MaintenanceOrderView>>(
    `/erp/v1/qc/maintenance/order/page?${buildQuery(params)}`,
  );
}

/** 新增保养工单 */
export function createMaintenanceOrder(
  input: MaintenanceOrderCreateInput,
): Promise<MaintenanceOrderView> {
  return http.post<MaintenanceOrderView>('/erp/v1/qc/maintenance/order', input);
}

/** 保养工单派工（登记维修人） */
export function assignMaintenanceOrder(
  id: number,
  input: MaintenanceAssignInput,
): Promise<MaintenanceOrderView> {
  return http.post<MaintenanceOrderView>(`/erp/v1/qc/maintenance/order/${id}/assign`, input);
}

/** 完成保养工单（回写计划下次保养日） */
export function completeMaintenanceOrder(
  id: number,
  input: MaintenanceCompleteInput,
): Promise<MaintenanceOrderView> {
  return http.post<MaintenanceOrderView>(`/erp/v1/qc/maintenance/order/${id}/complete`, input);
}

/** OEE 分页 */
export function pageOee(params: QcQueryParams = {}): Promise<PageResult<OeeRecordView>> {
  return http.get<PageResult<OeeRecordView>>(`/erp/v1/qc/oee/page?${buildQuery(params)}`);
}

/** 记录/回传 OEE 数据 */
export function recordOee(input: OeeRecordInput): Promise<OeeRecordView> {
  return http.post<OeeRecordView>('/erp/v1/qc/oee/record', input);
}

/** 分页查询 OEE 采集批次 */
export function pageOeeCollectBatches(
  params: QcQueryParams = {},
): Promise<PageResult<OeeCollectBatchView>> {
  return http.get<PageResult<OeeCollectBatchView>>(
    `/erp/v1/qc/oee/collect/page?${buildQuery(params)}`,
  );
}

/** OEE 月度趋势（months 默认 6，上限 24） */
export function oeeTrend(equipmentNo?: string, months = 6): Promise<OeeTrendView[]> {
  const params = new URLSearchParams();
  if (equipmentNo) params.set('equipmentNo', equipmentNo);
  params.set('months', String(months));
  return http.get<OeeTrendView[]>(`/erp/v1/qc/oee/trend?${params.toString()}`);
}

/** OEE 班次汇总（日期区间可空，默认近 30 天） */
export function oeeShiftSummary(
  equipmentNo?: string,
  fromDate?: string,
  toDate?: string,
): Promise<OeeShiftSummaryView[]> {
  const params = new URLSearchParams();
  if (equipmentNo) params.set('equipmentNo', equipmentNo);
  if (fromDate) params.set('fromDate', fromDate);
  if (toDate) params.set('toDate', toDate);
  return http.get<OeeShiftSummaryView[]>(`/erp/v1/qc/oee/shift-summary?${params.toString()}`);
}

/** OEE 产线汇总（日期区间可空，默认近 30 天） */
export function oeeLineSummary(
  equipmentNo?: string,
  fromDate?: string,
  toDate?: string,
): Promise<OeeLineSummaryView[]> {
  const params = new URLSearchParams();
  if (equipmentNo) params.set('equipmentNo', equipmentNo);
  if (fromDate) params.set('fromDate', fromDate);
  if (toDate) params.set('toDate', toDate);
  return http.get<OeeLineSummaryView[]>(`/erp/v1/qc/oee/line-summary?${params.toString()}`);
}

/** 量具分页 */
export function pageTools(params: QcQueryParams = {}): Promise<PageResult<MeasuringToolView>> {
  return http.get<PageResult<MeasuringToolView>>(
    `/erp/v1/qc/metrology/tool/page?${buildQuery(params)}`,
  );
}

/** 校准超期/临期量具（days 为提前提醒天数，默认 30） */
export function listExpiringTools(days = 30): Promise<CalibrationDueView[]> {
  return http.get<CalibrationDueView[]>(`/erp/v1/qc/metrology/tool/expiring?days=${days}`);
}

/** 冻结校准已超期的启用量具，返回冻结数量 */
export function freezeOverdueTools(): Promise<number> {
  return http.post<number>('/erp/v1/qc/metrology/tool/freeze-overdue');
}

/** 新增量具 */
export function createTool(input: MeasuringToolInput): Promise<MeasuringToolView> {
  return http.post<MeasuringToolView>('/erp/v1/qc/metrology/tool', input);
}

/** 编辑量具 */
export function updateTool(toolNo: string, input: MeasuringToolInput): Promise<MeasuringToolView> {
  return http.put<MeasuringToolView>(`/erp/v1/qc/metrology/tool/${toolNo}`, input);
}

/** 校准计划分页 */
export function pageCalibrationPlans(
  params: QcQueryParams = {},
): Promise<PageResult<CalibrationPlanView>> {
  return http.get<PageResult<CalibrationPlanView>>(
    `/erp/v1/qc/metrology/plan/page?${buildQuery(params)}`,
  );
}

/** 新增校准计划 */
export function createCalibrationPlan(input: CalibrationPlanInput): Promise<CalibrationPlanView> {
  return http.post<CalibrationPlanView>('/erp/v1/qc/metrology/plan', input);
}

/** 编辑校准计划 */
export function updateCalibrationPlan(
  id: number,
  input: CalibrationPlanInput,
): Promise<CalibrationPlanView> {
  return http.put<CalibrationPlanView>(`/erp/v1/qc/metrology/plan/${id}`, input);
}

/** 校准记录分页 */
export function pageCalibrationRecords(
  params: QcQueryParams = {},
): Promise<PageResult<CalibrationRecordView>> {
  return http.get<PageResult<CalibrationRecordView>>(
    `/erp/v1/qc/metrology/record/page?${buildQuery(params)}`,
  );
}

/** 登记校准记录（合格时顺延计划） */
export function calibrate(input: CalibrationRecordInput): Promise<CalibrationRecordView> {
  return http.post<CalibrationRecordView>('/erp/v1/qc/metrology/record', input);
}

/** 量具借还分页 */
export function pageToolLoans(params: QcQueryParams = {}): Promise<PageResult<ToolLoanView>> {
  return http.get<PageResult<ToolLoanView>>(
    `/erp/v1/qc/metrology/loan/page?${buildQuery(params)}`,
  );
}

/** 量具借出登记 */
export function createToolLoan(input: ToolLoanInput): Promise<ToolLoanView> {
  return http.post<ToolLoanView>('/erp/v1/qc/metrology/loan', input);
}

/** 量具归还登记 */
export function returnToolLoan(id: number, returnDate: string): Promise<ToolLoanView> {
  return http.post<ToolLoanView>(`/erp/v1/qc/metrology/loan/${id}/return`, { returnDate });
}
