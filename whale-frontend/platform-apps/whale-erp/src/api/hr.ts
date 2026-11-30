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
  status: string;
  baseSalary: number;
  allowance: number;
  socialBase: number;
  userId?: number;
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
  baseSalary?: number;
  allowance?: number;
  socialBase?: number;
  userId?: number;
  remark?: string;
}

/** 员工档案编辑入参 */
export interface EmployeeUpdateInput {
  name: string;
  gender?: string;
  phone?: string;
  email?: string;
  position?: string;
  baseSalary?: number;
  allowance?: number;
  socialBase?: number;
  userId?: number;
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

/** 工资条 */
export interface PayslipView {
  id: number;
  payrollId: number;
  employeeNo: string;
  employeeName?: string;
  orgCode?: string;
  baseSalary: number;
  allowance: number;
  overtimePay: number;
  leaveDeduction: number;
  absenceDeduction: number;
  grossPay: number;
  socialInsurance: number;
  housingFund: number;
  tax: number;
  netPay: number;
}

/** 薪资批次 */
export interface PayrollRunView {
  id: number;
  runNo: string;
  period: string;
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
  score: number;
  grade: string;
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
  status: string;
  remark?: string;
  kpis?: KpiView[];
  appraisals?: AppraisalView[];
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
  score: number;
  remark?: string;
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
}

/** 劳动合同录入入参 */
export interface ContractCreateInput {
  contractNo: string;
  employeeNo: string;
  contractType: string;
  startDate: string;
  endDate?: string;
  signDate: string;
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

/** 员工分页 */
export function pageEmployees(params: HrQueryParams = {}): Promise<PageResult<EmployeeView>> {
  return http.get<PageResult<EmployeeView>>(`/erp/v1/hr/employee/page?${buildQuery(params)}`);
}

/** 员工详情 */
export function getEmployee(employeeNo: string): Promise<EmployeeView> {
  return http.get<EmployeeView>(`/erp/v1/hr/employee/${employeeNo}`);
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

/** 考勤分页 */
export function pageAttendances(params: HrQueryParams = {}): Promise<PageResult<AttendanceView>> {
  return http.get<PageResult<AttendanceView>>(`/erp/v1/hr/attendance/page?${buildQuery(params)}`);
}

/** 登记考勤（按员工 + 期间 upsert） */
export function saveAttendance(input: AttendanceInput): Promise<AttendanceView> {
  return http.post<AttendanceView>('/erp/v1/hr/attendance', input);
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
export function createPayroll(input: { period: string; remark?: string }): Promise<PayrollRunView> {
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

/** 我的工资条（仅本人） */
export function myPayslips(params: HrQueryParams = {}): Promise<PageResult<PayrollRunView>> {
  return http.get<PageResult<PayrollRunView>>(
    `/erp/v1/hr/payroll/payslip/my?${buildQuery(params)}`,
  );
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

/** 关闭绩效周期 */
export function closePerformanceCycle(id: number): Promise<PerformanceCycleView> {
  return http.post<PerformanceCycleView>(`/erp/v1/hr/performance/${id}/close`);
}
