// ERP 轻量人力 API：组织、员工档案与异动、考勤汇总、薪资批次与工资条、绩效
import { http } from './client';
import type { PageResult } from './masterdata';
import type { MessageKey } from '../i18n/messages';

/** 人力查询参数 */
export interface HrQueryParams {
  current?: number;
  size?: number;
  keyword?: string;
  status?: string;
  period?: string;
  orgCode?: string;
  employeeNo?: string;
  fromDate?: string;
  toDate?: string;
}

/** 组织单元 */
export interface OrgUnitView {
  id: number;
  code: string;
  name: string;
  parentCode?: string;
  manager?: string;
  status: string;
  remark?: string;
}

/** 组织单元入参 */
export interface OrgUnitInput {
  code: string;
  name: string;
  parentCode?: string;
  manager?: string;
  remark?: string;
}

/** 组织历史版本 */
export interface OrgHistoryView {
  id: number;
  orgCode: string;
  changeType: string;
  name: string;
  parentCode?: string;
  manager?: string;
  status: string;
  remark?: string;
  changedAt: string;
}

/** 员工档案 */
export interface EmployeeView {
  id: number;
  employeeNo: string;
  name: string;
  gender?: string;
  phone?: string;
  email?: string;
  orgCode: string;
  position?: string;
  hireDate: string;
  leaveDate?: string;
  probationEndDate?: string;
  regularDate?: string;
  onboardingDocsUrl?: string;
  status: string;
  baseSalary: number;
  allowance: number;
  socialBase: number;
  userId?: number;
  bankName?: string;
  bankAccount?: string;
  remark?: string;
}

/** 员工建档入参 */
export interface EmployeeCreateInput {
  employeeNo: string;
  name: string;
  gender?: string;
  phone?: string;
  email?: string;
  orgCode: string;
  position?: string;
  hireDate: string;
  probationEndDate?: string;
  onboardingDocsUrl?: string;
  baseSalary?: number;
  allowance?: number;
  socialBase?: number;
  userId?: number;
  bankName?: string;
  bankAccount?: string;
  remark?: string;
}

/** 员工档案编辑入参 */
export interface EmployeeUpdateInput {
  name: string;
  gender?: string;
  phone?: string;
  email?: string;
  position?: string;
  probationEndDate?: string;
  onboardingDocsUrl?: string;
  baseSalary?: number;
  allowance?: number;
  socialBase?: number;
  userId?: number;
  bankName?: string;
  bankAccount?: string;
  remark?: string;
}

/** 员工异动单 */
export interface EmploymentChangeView {
  id: number;
  changeNo: string;
  employeeNo: string;
  changeType: string;
  effectiveDate: string;
  fromOrgCode?: string;
  toOrgCode?: string;
  fromPosition?: string;
  toPosition?: string;
  fromSalary?: number;
  toSalary?: number;
  status: string;
  remark?: string;
}

/** 员工异动入参 */
export interface EmploymentChangeInput {
  employeeNo: string;
  changeType: string;
  effectiveDate: string;
  toOrgCode?: string;
  toPosition?: string;
  toSalary?: number;
  remark?: string;
}

/** 考勤汇总 */
export interface AttendanceView {
  id: number;
  employeeNo: string;
  period: string;
  workDays: number;
  actualDays: number;
  leaveHours: number;
  overtimeHours: number;
  absentDays: number;
  remark?: string;
}

/** 考勤登记入参 */
export interface AttendanceInput {
  employeeNo: string;
  period: string;
  workDays?: number;
  actualDays?: number;
  leaveHours?: number;
  overtimeHours?: number;
  absentDays?: number;
  remark?: string;
}

/** 考勤打卡明细 */
export interface AttendancePunchView {
  id: number;
  employeeNo: string;
  employeeName: string;
  punchDate: string;
  punchTime: string;
  punchType: string;
  source: string;
  remark?: string;
}

/** 打卡登记入参 */
export interface AttendancePunchInput {
  employeeNo: string;
  punchTime: string;
  punchType: string;
  remark?: string;
}

/** 考勤班次 */
export interface ShiftView {
  id: number;
  shiftCode: string;
  name: string;
  startTime: string;
  endTime: string;
  workHours: number;
  status: string;
  remark?: string;
}

/** 班次建档入参 */
export interface ShiftInput {
  shiftCode: string;
  name: string;
  startTime: string;
  endTime: string;
  workHours: number;
  remark?: string;
}

/** 考勤排班 */
export interface ScheduleView {
  id: number;
  employeeNo: string;
  workDate: string;
  shiftCode: string;
  remark?: string;
}

/** 排班保存入参（按员工 + 日期 upsert） */
export interface ScheduleInput {
  employeeNo: string;
  workDate: string;
  shiftCode: string;
  remark?: string;
}

/** 工资条 */
export interface PayslipView {
  id: number;
  payrollId: number;
  employeeNo: string;
  employeeName?: string;
  orgCode?: string;
  currency: string;
  exchangeRate: number;
  baseSalary: number;
  allowance: number;
  overtimePay: number;
  leaveDeduction: number;
  absenceDeduction: number;
  otherEarning: number;
  otherDeduction: number;
  grossPay: number;
  socialInsurance: number;
  housingFund: number;
  specialDeduction: number;
  tax: number;
  netPay: number;
  payableAmount: number;
  cumulativeIncome: number;
  cumulativeTaxable: number;
  cumulativeTax: number;
  items?: PayslipItemView[];
}

/** 工资条薪资项明细 */
export interface PayslipItemView {
  itemCode: string;
  itemName: string;
  itemType: string;
  amount: number;
}

/** 自定义薪资项 */
export interface PayrollItemView {
  id: number;
  itemCode: string;
  itemName: string;
  itemType: string;
  amount: number;
  status: string;
  remark?: string;
}

/** 自定义薪资项建档入参 */
export interface PayrollItemInput {
  itemCode: string;
  itemName: string;
  itemType: string;
  amount: number;
  remark?: string;
}

/** 人力编制 */
export interface HeadcountView {
  id: number;
  orgCode: string;
  position: string;
  plannedCount: number;
  actualCount: number;
  vacancy: number;
  status: string;
  remark?: string;
}

/** 编制建档入参 */
export interface HeadcountInput {
  orgCode: string;
  position: string;
  plannedCount: number;
  remark?: string;
}

/** 编制调整入参 */
export interface HeadcountUpdateInput {
  plannedCount: number;
  remark?: string;
}

/** 岗位职级 */
export interface PositionView {
  id: number;
  positionCode: string;
  positionName: string;
  jobLevel: string;
  jobFamily?: string;
  orgCode?: string;
  status: string;
  remark?: string;
}

/** 岗位建档入参 */
export interface PositionInput {
  positionCode: string;
  positionName: string;
  jobLevel: string;
  jobFamily?: string;
  orgCode?: string;
  remark?: string;
}

/** 岗位调整入参（编码不可改） */
export interface PositionUpdateInput {
  positionName: string;
  jobLevel: string;
  jobFamily?: string;
  orgCode?: string;
  remark?: string;
}

/** 专项附加扣除 */
export interface SpecialDeductionView {
  id: number;
  employeeNo: string;
  deductionType: string;
  monthlyAmount: number;
  status: string;
  remark?: string;
}

/** 专项附加扣除建档入参 */
export interface SpecialDeductionInput {
  employeeNo: string;
  deductionType: string;
  monthlyAmount: number;
  remark?: string;
}

/** 年终奖 */
export interface AnnualBonusView {
  id: number;
  bonusNo: string;
  employeeNo: string;
  employeeName: string;
  bonusYear: number;
  amount: number;
  tax: number;
  netAmount: number;
  status: string;
  remark?: string;
}

/** 年终奖建档入参 */
export interface AnnualBonusInput {
  employeeNo: string;
  bonusYear: number;
  amount: number;
  remark?: string;
}

/** 按绩效生成年终奖入参 */
export interface BonusFromPerformanceInput {
  cycleId: number;
  bonusYear: number;
  baseAmount: number;
  gradeCoefficients?: Record<string, number>;
  remark?: string;
}

/** 按绩效生成年终奖的跳过明细 */
export interface BonusGenerationSkipped {
  employeeNo: string;
  employeeName?: string;
  grade?: string;
  reason: string;
}

/** 按绩效生成年终奖结果 */
export interface BonusGenerationView {
  createdCount: number;
  skippedCount: number;
  created: AnnualBonusView[];
  skipped: BonusGenerationSkipped[];
}

/** 绩效联动调薪建议 */
export interface SalaryAdjustmentView {
  id: number;
  employeeNo: string;
  employeeName: string;
  cycleId: number;
  cycleNo: string;
  adjustYear: number;
  grade?: string;
  currentBaseSalary: number;
  adjustRatio: number;
  adjustAmount: number;
  newBaseSalary: number;
  status: string;
  effectiveDate?: string;
  remark?: string;
}

/** 按绩效生成调薪建议入参 */
export interface SalaryAdjustmentFromPerformanceInput {
  cycleId: number;
  adjustYear: number;
  gradeRatios?: Record<string, number>;
  effectiveDate: string;
  remark?: string;
}

/** 按绩效生成调薪建议的跳过明细 */
export interface SalaryAdjustmentGenerationSkipped {
  employeeNo: string;
  employeeName?: string;
  grade?: string;
  reason: string;
}

/** 按绩效生成调薪建议结果 */
export interface SalaryAdjustmentGenerationView {
  createdCount: number;
  skippedCount: number;
  created: SalaryAdjustmentView[];
  skipped: SalaryAdjustmentGenerationSkipped[];
}

/** 薪资年度汇算 */
export interface AnnualSettlementView {
  id: number;
  employeeNo: string;
  employeeName: string;
  taxYear: number;
  totalIncome: number;
  totalSocialInsurance: number;
  totalHousingFund: number;
  totalSpecialDeduction: number;
  totalTaxWithheld: number;
  annualThreshold: number;
  annualTaxable: number;
  annualTax: number;
  settleAmount: number;
  status: string;
  remark?: string;
}

/** 年度汇算生成入参 */
export interface AnnualSettlementGenerateInput {
  taxYear: number;
  remark?: string;
}

/** 年度汇算生成跳过明细 */
export interface AnnualSettlementGenerationSkipped {
  employeeNo: string;
  employeeName?: string;
  reason: string;
}

/** 年度汇算生成结果 */
export interface AnnualSettlementGenerationView {
  createdCount: number;
  skippedCount: number;
  created: AnnualSettlementView[];
  skipped: AnnualSettlementGenerationSkipped[];
}

/** 薪资批次 */
export interface PayrollRunView {
  id: number;
  runNo: string;
  period: string;
  currency: string;
  exchangeRate: number;
  status: string;
  employeeCount: number;
  totalGross: number;
  totalSocialInsurance: number;
  totalHousingFund: number;
  totalTax: number;
  totalNet: number;
  remark?: string;
  payslips?: PayslipView[];
}

/** 绩效指标 */
export interface KpiView {
  id: number;
  name: string;
  weight: number;
  targetValue: number;
  unit?: string;
  remark?: string;
}

/** 考核结果 */
export interface AppraisalView {
  id: number;
  kpiId: number;
  kpiName?: string;
  employeeNo: string;
  employeeName?: string;
  evaluatorType?: string;
  evaluatorNo?: string;
  evaluatorName?: string;
  score: number;
  grade: string;
  remark?: string;
}

/** 员工绩效结果（360 汇总） */
export interface PerfResultView {
  id: number;
  employeeNo: string;
  employeeName?: string;
  selfScore?: number;
  managerScore?: number;
  peerScore?: number;
  totalScore: number;
  grade: string;
  computedBy?: number;
  computedAt?: string;
  remark?: string;
}

/** 绩效周期 */
export interface PerformanceCycleView {
  id: number;
  cycleNo: string;
  name: string;
  period: string;
  startDate: string;
  endDate: string;
  selfWeight?: number;
  managerWeight?: number;
  peerWeight?: number;
  status: string;
  remark?: string;
  kpis?: KpiView[];
  appraisals?: AppraisalView[];
  results?: PerfResultView[];
}

/** 绩效周期入参 */
export interface PerformanceCycleInput {
  name: string;
  period: string;
  startDate: string;
  endDate: string;
  remark?: string;
}

/** 指标入参 */
export interface KpiInput {
  name: string;
  weight: number;
  targetValue: number;
  unit?: string;
  remark?: string;
}

/** 考核入参 */
export interface AppraisalInput {
  employeeNo: string;
  kpiId: number;
  evaluatorType?: string;
  evaluatorNo: string;
  evaluatorName?: string;
  score: number;
  remark?: string;
}

/** 评估人权重入参 */
export interface RaterWeightInput {
  selfWeight: number;
  managerWeight: number;
  peerWeight: number;
}

/** 劳动合同 */
export interface ContractView {
  id: number;
  contractNo: string;
  employeeNo: string;
  employeeName: string;
  contractType: string;
  startDate: string;
  endDate?: string;
  signDate: string;
  status: string;
  terminatedDate?: string;
  terminationReason?: string;
  remark?: string;
  attachmentUrl?: string;
}

/** 劳动合同录入入参 */
export interface ContractCreateInput {
  contractNo: string;
  employeeNo: string;
  contractType: string;
  startDate: string;
  endDate?: string;
  signDate: string;
  attachmentUrl?: string;
  remark?: string;
}

/** 合同类型文案键 */
export const CONTRACT_TYPE_LABEL: Record<string, MessageKey> = {
  FIXED: 'ehr.contractType.FIXED',
  OPEN_ENDED: 'ehr.contractType.OPEN_ENDED',
  INTERN: 'ehr.contractType.INTERN',
};

/** 合同类型取文案 */
export function contractTypeLabel(type: string, translate: (key: MessageKey) => string): string {
  const key = CONTRACT_TYPE_LABEL[type];
  return key ? translate(key) : type;
}

/** 合同状态文案键 */
export const CONTRACT_STATUS_LABEL: Record<string, MessageKey> = {
  ACTIVE: 'ehr.contractStatus.ACTIVE',
  TERMINATED: 'ehr.contractStatus.TERMINATED',
};

/** 合同状态取文案 */
export function contractStatusLabel(
  status: string,
  translate: (key: MessageKey) => string,
): string {
  const key = CONTRACT_STATUS_LABEL[status];
  return key ? translate(key) : status;
}

/** 合同状态标签颜色 */
export function contractStatusColor(status: string): string {
  if (status === 'ACTIVE') return 'green';
  if (status === 'TERMINATED') return 'default';
  return 'default';
}

/** 人力状态文案键（渲染期 t() 现翻，与 dict / ehr 词条共用一套键） */
export const HR_STATUS_LABEL: Record<string, MessageKey> = {
  ENABLED: 'dict.status.ENABLED',
  DISABLED: 'dict.status.DISABLED',
  ACTIVE: 'dict.status.ACTIVE',
  LEFT: 'dict.status.LEFT',
  DRAFT: 'dict.status.DRAFT',
  EFFECTIVE: 'ehr.status.EFFECTIVE',
  CANCELLED: 'dict.status.CANCELLED',
  CALCULATED: 'ehr.status.CALCULATED',
  APPROVED: 'ehr.status.APPROVED',
  PAID: 'ehr.status.PAID',
  CLOSED: 'ehr.status.CLOSED',
  IN_PROGRESS: 'ehr.status.IN_PROGRESS',
};

/** 人力状态取文案：未登记的枚举原样返回，便于新状态灰显而不是报错 */
export function hrStatusLabel(status: string, translate: (key: MessageKey) => string): string {
  const key = HR_STATUS_LABEL[status];
  return key ? translate(key) : status;
}

/** 异动类型文案键 */
export const CHANGE_TYPE_LABEL: Record<string, MessageKey> = {
  HIRE: 'ehr.changeType.HIRE',
  TRANSFER: 'ehr.changeType.TRANSFER',
  PROMOTION: 'ehr.changeType.PROMOTION',
  RESIGN: 'ehr.changeType.RESIGN',
  RETURN: 'ehr.changeType.RETURN',
};

/** 异动类型取文案 */
export function changeTypeLabel(type: string, translate: (key: MessageKey) => string): string {
  const key = CHANGE_TYPE_LABEL[type];
  return key ? translate(key) : type;
}

/** 状态标签颜色 */
export function hrStatusColor(status: string): string {
  if (['PAID', 'CLOSED', 'ACTIVE', 'ENABLED', 'EFFECTIVE'].includes(status)) return 'green';
  if (['APPROVED', 'CALCULATED', 'IN_PROGRESS'].includes(status)) return 'blue';
  if (['CANCELLED', 'LEFT', 'DISABLED'].includes(status)) return 'default';
  if (status === 'DRAFT') return 'orange';
  return 'default';
}

/** 构造查询串（空值不下发，默认每页 20 条） */
function buildQuery(params: HrQueryParams): string {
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

/** 组织列表 */
export function listHrOrgs(params: HrQueryParams = {}): Promise<OrgUnitView[]> {
  return http.get<OrgUnitView[]>(`/erp/v1/hr/org?${buildQuery(params)}`);
}

/** 新增组织 */
export function createHrOrg(input: OrgUnitInput): Promise<OrgUnitView> {
  return http.post<OrgUnitView>('/erp/v1/hr/org', input);
}

/** 编辑组织 */
export function updateHrOrg(code: string, input: OrgUnitInput): Promise<OrgUnitView> {
  return http.put<OrgUnitView>(`/erp/v1/hr/org/${code}`, input);
}

/** 组织启停：停用级联全部下级组织 */
export function changeHrOrgStatus(code: string, status: string): Promise<OrgUnitView[]> {
  return http.post<OrgUnitView[]>(`/erp/v1/hr/org/${code}/status`, { status });
}

/** 查询组织历史版本 */
export function listOrgHistory(code: string): Promise<OrgHistoryView[]> {
  return http.get<OrgHistoryView[]>(`/erp/v1/hr/org/${code}/history`);
}

/** 员工分页 */
export function pageEmployees(params: HrQueryParams = {}): Promise<PageResult<EmployeeView>> {
  return http.get<PageResult<EmployeeView>>(`/erp/v1/hr/employee/page?${buildQuery(params)}`);
}

/** 员工详情 */
export function getEmployee(employeeNo: string): Promise<EmployeeView> {
  return http.get<EmployeeView>(`/erp/v1/hr/employee/${employeeNo}`);
}

/** 试用期跟踪：指定天数内到期且未转正的在职员工 */
export function listProbationEmployees(days = 30): Promise<EmployeeView[]> {
  return http.get<EmployeeView[]>(`/erp/v1/hr/employee/probation?days=${days}`);
}

/** 员工转正 */
export function regularizeEmployee(employeeNo: string, date: string): Promise<EmployeeView> {
  return http.post<EmployeeView>(`/erp/v1/hr/employee/${employeeNo}/regularize`, { date });
}

/** 新增员工 */
export function createEmployee(input: EmployeeCreateInput): Promise<EmployeeView> {
  return http.post<EmployeeView>('/erp/v1/hr/employee', input);
}

/** 编辑员工 */
export function updateEmployee(
  employeeNo: string,
  input: EmployeeUpdateInput,
): Promise<EmployeeView> {
  return http.put<EmployeeView>(`/erp/v1/hr/employee/${employeeNo}`, input);
}

/** 异动单分页 */
export function pageEmploymentChanges(
  params: HrQueryParams = {},
): Promise<PageResult<EmploymentChangeView>> {
  return http.get<PageResult<EmploymentChangeView>>(
    `/erp/v1/hr/employee/change/page?${buildQuery(params)}`,
  );
}

/** 新增异动单 */
export function createEmploymentChange(
  input: EmploymentChangeInput,
): Promise<EmploymentChangeView> {
  return http.post<EmploymentChangeView>('/erp/v1/hr/employee/change', input);
}

/** 异动单生效 */
export function effectiveEmploymentChange(id: number): Promise<EmploymentChangeView> {
  return http.post<EmploymentChangeView>(`/erp/v1/hr/employee/change/${id}/effective`);
}

/** 劳动合同分页 */
export function pageContracts(params: HrQueryParams = {}): Promise<PageResult<ContractView>> {
  return http.get<PageResult<ContractView>>(`/erp/v1/hr/contract/page?${buildQuery(params)}`);
}

/** 到期提醒（默认 30 天内到期且仍生效的合同） */
export function listExpiringContracts(days = 30): Promise<ContractView[]> {
  return http.get<ContractView[]>(`/erp/v1/hr/contract/expiring?days=${days}`);
}

/** 新增劳动合同 */
export function createContract(input: ContractCreateInput): Promise<ContractView> {
  return http.post<ContractView>('/erp/v1/hr/contract', input);
}

/** 续签劳动合同 */
export function renewContract(id: number, endDate: string): Promise<ContractView> {
  return http.post<ContractView>(`/erp/v1/hr/contract/${id}/renew`, { endDate });
}

/** 终止劳动合同 */
export function terminateContract(
  id: number,
  terminatedDate: string,
  terminationReason: string,
): Promise<ContractView> {
  return http.post<ContractView>(`/erp/v1/hr/contract/${id}/terminate`, {
    terminatedDate,
    terminationReason,
  });
}

/** 招聘候选人 */
export interface CandidateView {
  id: number;
  candidateNo: string;
  name: string;
  gender?: string;
  phone?: string;
  email?: string;
  applyPosition?: string;
  orgCode?: string;
  source?: string;
  expectedSalary?: number;
  status: string;
  remark?: string;
}

/** 候选人建档入参 */
export interface CandidateCreateInput {
  name: string;
  gender?: string;
  phone?: string;
  email?: string;
  applyPosition?: string;
  orgCode?: string;
  source?: string;
  expectedSalary?: number;
  remark?: string;
}

/** 面试记录 */
export interface InterviewView {
  id: number;
  candidateId: number;
  roundNo: number;
  interviewer: string;
  interviewTime: string;
  result: string;
  score?: number;
  comment?: string;
}

/** 面试登记入参 */
export interface InterviewCreateInput {
  interviewer: string;
  interviewTime: string;
  result?: string;
  score?: number;
  comment?: string;
}

/** 录用 Offer */
export interface OfferView {
  id: number;
  candidateId: number;
  orgCode: string;
  position: string;
  monthlySalary: number;
  expectedHireDate: string;
  probationMonths: number;
  status: string;
  remark?: string;
}

/** Offer 创建入参 */
export interface OfferCreateInput {
  orgCode: string;
  position: string;
  monthlySalary: number;
  expectedHireDate: string;
  probationMonths?: number;
  remark?: string;
}

/** 入职办理入参 */
export interface HireInput {
  employeeNo: string;
  hireDate: string;
  baseSalary?: number;
  remark?: string;
}

/** 候选人详情 */
export interface CandidateDetailView {
  candidate: CandidateView;
  interviews: InterviewView[];
  offer?: OfferView | null;
}

/** 候选人状态文案键 */
export const CANDIDATE_STATUS_LABEL: Record<string, MessageKey> = {
  NEW: 'ehr.recruit.status.NEW',
  SCREENING: 'ehr.recruit.status.SCREENING',
  INTERVIEW: 'ehr.recruit.status.INTERVIEW',
  OFFER: 'ehr.recruit.status.OFFER',
  HIRED: 'ehr.recruit.status.HIRED',
  REJECTED: 'ehr.recruit.status.REJECTED',
};

/** 候选人状态取文案 */
export function candidateStatusLabel(
  status: string,
  translate: (key: MessageKey) => string,
): string {
  const key = CANDIDATE_STATUS_LABEL[status];
  return key ? translate(key) : status;
}

/** 候选人状态标签颜色 */
export function candidateStatusColor(status: string): string {
  if (status === 'HIRED') return 'green';
  if (status === 'OFFER') return 'orange';
  if (status === 'INTERVIEW') return 'blue';
  if (status === 'SCREENING') return 'cyan';
  return 'default';
}

/** 面试结果文案键 */
export const INTERVIEW_RESULT_LABEL: Record<string, MessageKey> = {
  PENDING: 'ehr.recruit.result.PENDING',
  PASS: 'ehr.recruit.result.PASS',
  FAIL: 'ehr.recruit.result.FAIL',
};

/** 面试结果取文案 */
export function interviewResultLabel(
  result: string,
  translate: (key: MessageKey) => string,
): string {
  const key = INTERVIEW_RESULT_LABEL[result];
  return key ? translate(key) : result;
}

/** Offer 状态文案键 */
export const OFFER_STATUS_LABEL: Record<string, MessageKey> = {
  DRAFT: 'ehr.recruit.offerStatus.DRAFT',
  SENT: 'ehr.recruit.offerStatus.SENT',
  ACCEPTED: 'ehr.recruit.offerStatus.ACCEPTED',
  REJECTED: 'ehr.recruit.offerStatus.REJECTED',
};

/** Offer 状态取文案 */
export function offerStatusLabel(status: string, translate: (key: MessageKey) => string): string {
  const key = OFFER_STATUS_LABEL[status];
  return key ? translate(key) : status;
}

/** Offer 状态标签颜色 */
export function offerStatusColor(status: string): string {
  if (status === 'ACCEPTED') return 'green';
  if (status === 'SENT') return 'blue';
  if (status === 'REJECTED') return 'default';
  return 'orange';
}

/** 候选人分页 */
export function pageCandidates(params: HrQueryParams = {}): Promise<PageResult<CandidateView>> {
  return http.get<PageResult<CandidateView>>(
    `/erp/v1/hr/recruit/candidate/page?${buildQuery(params)}`,
  );
}

/** 候选人详情（含面试与 Offer） */
export function getCandidate(id: number): Promise<CandidateDetailView> {
  return http.get<CandidateDetailView>(`/erp/v1/hr/recruit/candidate/${id}`);
}

/** 候选人建档 */
export function createCandidate(input: CandidateCreateInput): Promise<CandidateView> {
  return http.post<CandidateView>('/erp/v1/hr/recruit/candidate', input);
}

/** 推进候选人状态 */
export function updateCandidateStatus(id: number, status: string): Promise<CandidateView> {
  return http.post<CandidateView>(`/erp/v1/hr/recruit/candidate/${id}/status`, { status });
}

/** 登记面试 */
export function addInterview(id: number, input: InterviewCreateInput): Promise<InterviewView> {
  return http.post<InterviewView>(`/erp/v1/hr/recruit/candidate/${id}/interview`, input);
}

/** 创建 Offer */
export function createOffer(id: number, input: OfferCreateInput): Promise<OfferView> {
  return http.post<OfferView>(`/erp/v1/hr/recruit/candidate/${id}/offer`, input);
}

/** 发送 Offer */
export function sendOffer(id: number): Promise<OfferView> {
  return http.post<OfferView>(`/erp/v1/hr/recruit/offer/${id}/send`);
}

/** 接受 Offer */
export function acceptOffer(id: number): Promise<OfferView> {
  return http.post<OfferView>(`/erp/v1/hr/recruit/offer/${id}/accept`);
}

/** 拒绝 Offer */
export function rejectOffer(id: number): Promise<OfferView> {
  return http.post<OfferView>(`/erp/v1/hr/recruit/offer/${id}/reject`);
}

/** 入职办理 */
export function hireOffer(id: number, input: HireInput): Promise<EmployeeView> {
  return http.post<EmployeeView>(`/erp/v1/hr/recruit/offer/${id}/hire`, input);
}

/** 考勤分页 */
export function pageAttendances(params: HrQueryParams = {}): Promise<PageResult<AttendanceView>> {
  return http.get<PageResult<AttendanceView>>(`/erp/v1/hr/attendance/page?${buildQuery(params)}`);
}

/** 登记考勤（按员工 + 期间 upsert） */
export function saveAttendance(input: AttendanceInput): Promise<AttendanceView> {
  return http.post<AttendanceView>('/erp/v1/hr/attendance', input);
}

/** 打卡明细分页 */
export function pageAttendancePunches(
  params: HrQueryParams = {},
): Promise<PageResult<AttendancePunchView>> {
  return http.get<PageResult<AttendancePunchView>>(
    `/erp/v1/hr/attendance/punch/page?${buildQuery(params)}`,
  );
}

/** 登记打卡明细 */
export function saveAttendancePunch(input: AttendancePunchInput): Promise<AttendancePunchView> {
  return http.post<AttendancePunchView>('/erp/v1/hr/attendance/punch', input);
}

/** 班次分页 */
export function pageShifts(params: HrQueryParams = {}): Promise<PageResult<ShiftView>> {
  return http.get<PageResult<ShiftView>>(`/erp/v1/hr/attendance/shift/page?${buildQuery(params)}`);
}

/** 班次建档 */
export function createShift(input: ShiftInput): Promise<ShiftView> {
  return http.post<ShiftView>('/erp/v1/hr/attendance/shift', input);
}

/** 切换班次启停状态 */
export function changeShiftStatus(id: number, status: string): Promise<ShiftView> {
  return http.post<ShiftView>(`/erp/v1/hr/attendance/shift/${id}/status`, { status });
}

/** 排班分页 */
export function pageSchedules(params: HrQueryParams = {}): Promise<PageResult<ScheduleView>> {
  return http.get<PageResult<ScheduleView>>(
    `/erp/v1/hr/attendance/schedule/page?${buildQuery(params)}`,
  );
}

/** 保存排班（按员工 + 日期 upsert） */
export function saveSchedule(input: ScheduleInput): Promise<ScheduleView> {
  return http.post<ScheduleView>('/erp/v1/hr/attendance/schedule', input);
}

/** 薪资批次分页 */
export function pagePayrolls(params: HrQueryParams = {}): Promise<PageResult<PayrollRunView>> {
  return http.get<PageResult<PayrollRunView>>(`/erp/v1/hr/payroll/page?${buildQuery(params)}`);
}

/** 薪资批次详情（含工资条） */
export function getPayroll(id: number): Promise<PayrollRunView> {
  return http.get<PayrollRunView>(`/erp/v1/hr/payroll/${id}`);
}

/** 新建薪资批次 */
export function createPayroll(input: {
  period: string;
  currency?: string;
  exchangeRate?: number;
  remark?: string;
}): Promise<PayrollRunView> {
  return http.post<PayrollRunView>('/erp/v1/hr/payroll', input);
}

/** 计算薪资 */
export function calculatePayroll(id: number): Promise<PayrollRunView> {
  return http.post<PayrollRunView>(`/erp/v1/hr/payroll/${id}/calculate`);
}

/** 审批薪资（生成计提凭证） */
export function approvePayroll(id: number): Promise<PayrollRunView> {
  return http.post<PayrollRunView>(`/erp/v1/hr/payroll/${id}/approve`);
}

/** 发放薪资（生成发放凭证） */
export function payPayroll(id: number): Promise<PayrollRunView> {
  return http.post<PayrollRunView>(`/erp/v1/hr/payroll/${id}/pay`);
}

/** 薪资批次结账 */
export function closePayroll(id: number): Promise<PayrollRunView> {
  return http.post<PayrollRunView>(`/erp/v1/hr/payroll/${id}/close`);
}

/** 取消薪资批次 */
export function cancelPayroll(id: number): Promise<PayrollRunView> {
  return http.post<PayrollRunView>(`/erp/v1/hr/payroll/${id}/cancel`);
}

/** 导出银行代发文件（仅已审批批次） */
export function exportPayrollBankFile(id: number): Promise<string> {
  return http.get<string>(`/erp/v1/hr/payroll/${id}/bank-file`);
}

/** 我的工资条（仅本人） */
export function myPayslips(params: HrQueryParams = {}): Promise<PageResult<PayrollRunView>> {
  return http.get<PageResult<PayrollRunView>>(
    `/erp/v1/hr/payroll/payslip/my?${buildQuery(params)}`,
  );
}

/** 专项附加扣除分页 */
export function pageSpecialDeductions(
  params: HrQueryParams = {},
): Promise<PageResult<SpecialDeductionView>> {
  return http.get<PageResult<SpecialDeductionView>>(
    `/erp/v1/hr/payroll/deduction/page?${buildQuery(params)}`,
  );
}

/** 专项附加扣除建档 */
export function createSpecialDeduction(
  input: SpecialDeductionInput,
): Promise<SpecialDeductionView> {
  return http.post<SpecialDeductionView>('/erp/v1/hr/payroll/deduction', input);
}

/** 切换专项附加扣除启停状态 */
export function changeSpecialDeductionStatus(
  id: number,
  status: string,
): Promise<SpecialDeductionView> {
  return http.post<SpecialDeductionView>(`/erp/v1/hr/payroll/deduction/${id}/status`, { status });
}

/** 年终奖分页 */
export function pageAnnualBonuses(
  params: HrQueryParams = {},
): Promise<PageResult<AnnualBonusView>> {
  return http.get<PageResult<AnnualBonusView>>(
    `/erp/v1/hr/payroll/bonus/page?${buildQuery(params)}`,
  );
}

/** 年终奖建档（含单独计税） */
export function createAnnualBonus(input: AnnualBonusInput): Promise<AnnualBonusView> {
  return http.post<AnnualBonusView>('/erp/v1/hr/payroll/bonus', input);
}

/** 发放年终奖 */
export function payAnnualBonus(id: number): Promise<AnnualBonusView> {
  return http.post<AnnualBonusView>(`/erp/v1/hr/payroll/bonus/${id}/pay`, {});
}

/** 取消年终奖 */
export function cancelAnnualBonus(id: number): Promise<AnnualBonusView> {
  return http.post<AnnualBonusView>(`/erp/v1/hr/payroll/bonus/${id}/cancel`, {});
}

/** 按绩效周期结果生成年终奖 */
export function generateAnnualBonusesFromPerformance(
  input: BonusFromPerformanceInput,
): Promise<BonusGenerationView> {
  return http.post<BonusGenerationView>(
    '/erp/v1/hr/payroll/bonus/generate-from-performance',
    input,
  );
}

/** 调薪建议分页 */
export function pageSalaryAdjustments(
  params: HrQueryParams = {},
): Promise<PageResult<SalaryAdjustmentView>> {
  return http.get<PageResult<SalaryAdjustmentView>>(
    `/erp/v1/hr/payroll/salary-adjust/page?${buildQuery(params)}`,
  );
}

/** 按绩效周期结果生成调薪建议 */
export function generateSalaryAdjustmentsFromPerformance(
  input: SalaryAdjustmentFromPerformanceInput,
): Promise<SalaryAdjustmentGenerationView> {
  return http.post<SalaryAdjustmentGenerationView>(
    '/erp/v1/hr/payroll/salary-adjust/generate-from-performance',
    input,
  );
}

/** 调薪建议生效（回写员工基本工资） */
export function effectiveSalaryAdjustment(id: number): Promise<SalaryAdjustmentView> {
  return http.post<SalaryAdjustmentView>(`/erp/v1/hr/payroll/salary-adjust/${id}/effective`, {});
}

/** 取消草稿调薪建议 */
export function cancelSalaryAdjustment(id: number): Promise<SalaryAdjustmentView> {
  return http.post<SalaryAdjustmentView>(`/erp/v1/hr/payroll/salary-adjust/${id}/cancel`, {});
}

/** 年度汇算分页 */
export function pageAnnualSettlements(
  params: HrQueryParams = {},
): Promise<PageResult<AnnualSettlementView>> {
  return http.get<PageResult<AnnualSettlementView>>(
    `/erp/v1/hr/payroll/annual-settlement/page?${buildQuery(params)}`,
  );
}

/** 按纳税年度生成年度汇算 */
export function generateAnnualSettlements(
  input: AnnualSettlementGenerateInput,
): Promise<AnnualSettlementGenerationView> {
  return http.post<AnnualSettlementGenerationView>(
    '/erp/v1/hr/payroll/annual-settlement/generate',
    input,
  );
}

/** 确认年度汇算 */
export function confirmAnnualSettlement(id: number): Promise<AnnualSettlementView> {
  return http.post<AnnualSettlementView>(
    `/erp/v1/hr/payroll/annual-settlement/${id}/confirm`,
    {},
  );
}

/** 取消草稿年度汇算 */
export function cancelAnnualSettlement(id: number): Promise<AnnualSettlementView> {
  return http.post<AnnualSettlementView>(
    `/erp/v1/hr/payroll/annual-settlement/${id}/cancel`,
    {},
  );
}

/** 自定义薪资项分页 */
export function pagePayrollItems(params: HrQueryParams = {}): Promise<PageResult<PayrollItemView>> {
  return http.get<PageResult<PayrollItemView>>(
    `/erp/v1/hr/payroll/item/page?${buildQuery(params)}`,
  );
}

/** 自定义薪资项建档 */
export function createPayrollItem(input: PayrollItemInput): Promise<PayrollItemView> {
  return http.post<PayrollItemView>('/erp/v1/hr/payroll/item', input);
}

/** 切换自定义薪资项启停状态 */
export function changePayrollItemStatus(id: number, status: string): Promise<PayrollItemView> {
  return http.post<PayrollItemView>(`/erp/v1/hr/payroll/item/${id}/status`, { status });
}

/** 人力编制分页 */
export function pageHeadcounts(params: HrQueryParams = {}): Promise<PageResult<HeadcountView>> {
  return http.get<PageResult<HeadcountView>>(`/erp/v1/hr/headcount/page?${buildQuery(params)}`);
}

/** 编制建档 */
export function createHeadcount(input: HeadcountInput): Promise<HeadcountView> {
  return http.post<HeadcountView>('/erp/v1/hr/headcount', input);
}

/** 调整计划编制数与备注 */
export function updateHeadcount(id: number, input: HeadcountUpdateInput): Promise<HeadcountView> {
  return http.put<HeadcountView>(`/erp/v1/hr/headcount/${id}`, input);
}

/** 切换编制启停状态 */
export function changeHeadcountStatus(id: number, status: string): Promise<HeadcountView> {
  return http.post<HeadcountView>(`/erp/v1/hr/headcount/${id}/status`, { status });
}

/** 岗位职级分页 */
export function pagePositions(params: HrQueryParams = {}): Promise<PageResult<PositionView>> {
  return http.get<PageResult<PositionView>>(`/erp/v1/hr/position/page?${buildQuery(params)}`);
}

/** 岗位建档 */
export function createPosition(input: PositionInput): Promise<PositionView> {
  return http.post<PositionView>('/erp/v1/hr/position', input);
}

/** 调整岗位名称、职级、序列、组织与备注 */
export function updatePosition(id: number, input: PositionUpdateInput): Promise<PositionView> {
  return http.put<PositionView>(`/erp/v1/hr/position/${id}`, input);
}

/** 切换岗位启停状态 */
export function changePositionStatus(id: number, status: string): Promise<PositionView> {
  return http.post<PositionView>(`/erp/v1/hr/position/${id}/status`, { status });
}

/** 绩效周期分页 */
export function pagePerformanceCycles(
  params: HrQueryParams = {},
): Promise<PageResult<PerformanceCycleView>> {
  return http.get<PageResult<PerformanceCycleView>>(
    `/erp/v1/hr/performance/page?${buildQuery(params)}`,
  );
}

/** 绩效周期详情（含指标与考核） */
export function getPerformanceCycle(id: number): Promise<PerformanceCycleView> {
  return http.get<PerformanceCycleView>(`/erp/v1/hr/performance/${id}`);
}

/** 新建绩效周期 */
export function createPerformanceCycle(
  input: PerformanceCycleInput,
): Promise<PerformanceCycleView> {
  return http.post<PerformanceCycleView>('/erp/v1/hr/performance', input);
}

/** 新增绩效指标 */
export function addKpi(id: number, input: KpiInput): Promise<PerformanceCycleView> {
  return http.post<PerformanceCycleView>(`/erp/v1/hr/performance/${id}/kpi`, input);
}

/** 录入考核结果 */
export function appraise(id: number, input: AppraisalInput): Promise<PerformanceCycleView> {
  return http.post<PerformanceCycleView>(`/erp/v1/hr/performance/${id}/appraise`, input);
}

/** 配置 360 评估人权重 */
export function configureRaterWeights(
  id: number,
  input: RaterWeightInput,
): Promise<PerformanceCycleView> {
  return http.post<PerformanceCycleView>(`/erp/v1/hr/performance/${id}/rater-weights`, input);
}

/** 汇总员工绩效结果（360 评估） */
export function computePerformanceResults(id: number): Promise<PerformanceCycleView> {
  return http.post<PerformanceCycleView>(`/erp/v1/hr/performance/${id}/compute`);
}

/** 关闭绩效周期 */
export function closePerformanceCycle(id: number): Promise<PerformanceCycleView> {
  return http.post<PerformanceCycleView>(`/erp/v1/hr/performance/${id}/close`);
}
