// ERP 财务 API：凭证、应收应付、账龄与报表（经网关代理到 whale-erp）
import { http } from './client';
import type { PageResult } from './masterdata';

/** 凭证分录 */
export interface VoucherLine {
  voucherNo?: string;
  voucherDate?: string;
  lineNo?: number;
  accountCode: string;
  accountName?: string;
  summary?: string;
  debitAmount?: number;
  creditAmount?: number;
  currency?: string;
  exchangeRate?: number;
}

/** 会计凭证 */
export interface Voucher {
  id: number;
  voucherNo: string;
  voucherDate: string;
  periodCode: string;
  voucherType: string;
  status: string;
  currency: string;
  exchangeRate: number;
  totalDebit: number;
  totalCredit: number;
  sourceType?: string;
  sourceId?: string;
  reversalOfId?: number;
  reversedById?: number;
  remark?: string;
  postedAt?: string;
  postedBy?: number;
  lines?: VoucherLine[];
}

/** 凭证分录入参 */
export interface VoucherLineInput {
  accountCode: string;
  summary?: string;
  debitAmount?: number;
  creditAmount?: number;
}

/** 凭证录入入参 */
export interface VoucherInput {
  voucherDate: string;
  currency?: string;
  exchangeRate?: number;
  sourceType?: string;
  sourceId?: string;
  remark?: string;
  lines: VoucherLineInput[];
}

/** 应收单 */
export interface Receivable {
  id: number;
  docNo: string;
  customerId: number;
  customerName: string;
  docDate: string;
  dueDate: string;
  currency: string;
  amount: number;
  settledAmount: number;
  badDebtAmount: number;
  remainingAmount: number;
  status: string;
  remark?: string;
}

/** 应收单入参 */
export interface ReceivableInput {
  customerId: number;
  docNo?: string;
  docDate: string;
  dueDate: string;
  amount: number;
  currency?: string;
  remark?: string;
}

/** 应付单 */
export interface Payable {
  id: number;
  docNo: string;
  supplierId: number;
  supplierName: string;
  docDate: string;
  dueDate: string;
  currency: string;
  amount: number;
  settledAmount: number;
  remainingAmount: number;
  status: string;
  remark?: string;
}

/** 应付单入参 */
export interface PayableInput {
  supplierId: number;
  supplierName?: string;
  docNo?: string;
  docDate: string;
  dueDate: string;
  amount: number;
  currency?: string;
  remark?: string;
}

/** 核销/付款/坏账入参 */
export interface SettleInput {
  amount: number;
  settleDate?: string;
  settleType?: string;
  referenceNo?: string;
  remark?: string;
}

/** 账龄行 */
export interface AgingRow {
  dimension: string;
  partyId: number;
  partyName: string;
  total: number;
  notDue: number;
  overdue1To30: number;
  overdue31To60: number;
  overdue61To90: number;
  overdueOver90: number;
}

/** 科目余额行 */
export interface AccountBalance {
  accountCode: string;
  accountName: string;
  accountType: string;
  direction: string;
  debitTotal: number;
  creditTotal: number;
  balance: number;
}

/** 账簿明细行 */
export interface LedgerLine {
  voucherNo?: string;
  voucherDate?: string;
  lineNo?: number;
  accountCode: string;
  accountName?: string;
  summary?: string;
  debitAmount?: number;
  creditAmount?: number;
}

/** 明细账 */
export interface Ledger {
  accountCode: string;
  accountName: string;
  openingBalance: number;
  debitTotal: number;
  creditTotal: number;
  closingBalance: number;
  lines: LedgerLine[];
}

/** 财务报表行 */
export interface ReportRow {
  accountCode: string;
  accountName: string;
  accountType: string;
  amount: number;
}

/** 财务报表 */
export interface FinancialReport {
  reportType: string;
  periodCode: string;
  rows: ReportRow[];
  totalAssets?: number;
  totalLiabilities?: number;
  totalEquity?: number;
  totalRevenue?: number;
  totalExpenses?: number;
  netProfit: number;
}

/** 凭证查询参数 */
export interface VoucherQueryParams {
  current?: number;
  size?: number;
  keyword?: string;
  status?: string;
  periodCode?: string;
}

/** 应收应付查询参数 */
export interface ArApQueryParams {
  current?: number;
  size?: number;
  keyword?: string;
  status?: string;
  partyId?: number;
}

/** 构造查询串 */
function buildQuery(params: object): string {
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

/** 凭证分页 */
export function pageVouchers(params: VoucherQueryParams = {}): Promise<PageResult<Voucher>> {
  return http.get<PageResult<Voucher>>(`/erp/v1/finance/voucher/page?${buildQuery(params)}`);
}

/** 凭证详情 */
export function getVoucher(id: number): Promise<Voucher> {
  return http.get<Voucher>(`/erp/v1/finance/voucher/${id}`);
}

/** 录入凭证 */
export function createVoucher(input: VoucherInput): Promise<Voucher> {
  return http.post<Voucher>('/erp/v1/finance/voucher', input);
}

/** 记账 */
export function postVoucher(id: number): Promise<Voucher> {
  return http.post<Voucher>(`/erp/v1/finance/voucher/${id}/post`);
}

/** 红冲 */
export function reverseVoucher(id: number): Promise<Voucher> {
  return http.post<Voucher>(`/erp/v1/finance/voucher/${id}/reverse`);
}

/** 应收分页 */
export function pageReceivables(params: ArApQueryParams = {}): Promise<PageResult<Receivable>> {
  return http.get<PageResult<Receivable>>(`/erp/v1/finance/receivable/page?${buildQuery(params)}`);
}

/** 新增应收单 */
export function createReceivable(input: ReceivableInput): Promise<Receivable> {
  return http.post<Receivable>('/erp/v1/finance/receivable', input);
}

/** 应收核销 */
export function settleReceivable(id: number, input: SettleInput): Promise<Receivable> {
  return http.post<Receivable>(`/erp/v1/finance/receivable/${id}/settle`, input);
}

/** 应收坏账计提 */
export function provisionBadDebt(id: number, input: SettleInput): Promise<Receivable> {
  return http.post<Receivable>(`/erp/v1/finance/receivable/${id}/bad-debt`, input);
}

/** 应付分页 */
export function pagePayables(params: ArApQueryParams = {}): Promise<PageResult<Payable>> {
  return http.get<PageResult<Payable>>(`/erp/v1/finance/payable/page?${buildQuery(params)}`);
}

/** 新增应付单 */
export function createPayable(input: PayableInput): Promise<Payable> {
  return http.post<Payable>('/erp/v1/finance/payable', input);
}

/** 应付付款核销 */
export function settlePayable(id: number, input: SettleInput): Promise<Payable> {
  return http.post<Payable>(`/erp/v1/finance/payable/${id}/settle`, input);
}

/** 应收账龄 */
export function receivableAging(): Promise<AgingRow[]> {
  return http.get<AgingRow[]>('/erp/v1/finance/aging/receivable');
}

/** 应付账龄 */
export function payableAging(): Promise<AgingRow[]> {
  return http.get<AgingRow[]>('/erp/v1/finance/aging/payable');
}

/** 科目明细账 */
export function getLedger(
  accountCode: string,
  fromPeriod: string,
  toPeriod: string,
): Promise<Ledger> {
  return http.get<Ledger>(
    `/erp/v1/finance/report/ledger?${buildQuery({ accountCode, fromPeriod, toPeriod })}`,
  );
}

/** 科目余额表 */
export function getAccountBalances(period: string): Promise<AccountBalance[]> {
  return http.get<AccountBalance[]>(`/erp/v1/finance/report/account-balance?period=${period}`);
}

/** 资产负债表 */
export function getBalanceSheet(period: string): Promise<FinancialReport> {
  return http.get<FinancialReport>(`/erp/v1/finance/report/balance-sheet?period=${period}`);
}

/** 利润表 */
export function getIncomeStatement(period: string): Promise<FinancialReport> {
  return http.get<FinancialReport>(`/erp/v1/finance/report/income-statement?period=${period}`);
}

/** 固定资产 */
export interface FixedAsset {
  id: number;
  assetNo: string;
  name: string;
  category?: string;
  department?: string;
  location?: string;
  acquisitionDate: string;
  originalCost: number;
  salvageRate: number;
  usefulLifeMonths: number;
  accumulatedDepreciation: number;
  netBookValue: number;
  monthlyDepreciation: number;
  status: string;
  fundingAccount?: string;
  disposedDate?: string;
  disposalAmount?: number;
  remark?: string;
}

/** 固定资产建卡入参 */
export interface FixedAssetInput {
  assetNo: string;
  name: string;
  category?: string;
  department?: string;
  location?: string;
  acquisitionDate: string;
  originalCost: number;
  salvageRate?: number;
  usefulLifeMonths: number;
  fundingAccount?: string;
  remark?: string;
  postVoucher?: boolean;
}

/** 固定资产基础信息修改入参 */
export interface FixedAssetUpdateInput {
  name?: string;
  category?: string;
  department?: string;
  location?: string;
  remark?: string;
}

/** 固定资产折旧记录 */
export interface AssetDepreciationRecord {
  id: number;
  assetId: number;
  assetNo: string;
  periodCode: string;
  amount: number;
  accumulatedAfter: number;
  voucherId?: number;
  remark?: string;
}

/** 折旧计提结果 */
export interface DepreciationRunResult {
  periodCode: string;
  assetCount: number;
  totalAmount: number;
  voucherId?: number;
}

/** 固定资产查询入参 */
export interface FixedAssetQueryParams {
  keyword?: string;
  status?: string;
  pageNum?: number;
  pageSize?: number;
}

/** 固定资产分页 */
export function pageFixedAssets(
  params: FixedAssetQueryParams = {},
): Promise<PageResult<FixedAsset>> {
  return http.get<PageResult<FixedAsset>>(`/erp/v1/finance/asset/page?${buildQuery(params)}`);
}

/** 新增固定资产 */
export function createFixedAsset(input: FixedAssetInput): Promise<FixedAsset> {
  return http.post<FixedAsset>('/erp/v1/finance/asset', input);
}

/** 修改固定资产基础信息 */
export function updateFixedAsset(id: number, input: FixedAssetUpdateInput): Promise<FixedAsset> {
  return http.put<FixedAsset>(`/erp/v1/finance/asset/${id}`, input);
}

/** 按期间计提折旧 */
export function runAssetDepreciation(input: {
  periodCode: string;
  voucherDate?: string;
}): Promise<DepreciationRunResult> {
  return http.post<DepreciationRunResult>('/erp/v1/finance/asset/depreciate', input);
}

/** 处置固定资产 */
export function disposeFixedAsset(
  id: number,
  input: {
    disposedDate: string;
    disposalAmount?: number;
    offsetAccount?: string;
    voucherDate?: string;
  },
): Promise<FixedAsset> {
  return http.post<FixedAsset>(`/erp/v1/finance/asset/${id}/dispose`, input);
}

/** 资产折旧记录 */
export function listAssetDepreciations(id: number): Promise<AssetDepreciationRecord[]> {
  return http.get<AssetDepreciationRecord[]>(`/erp/v1/finance/asset/${id}/depreciations`);
}

/** 成本归集记录 */
export interface CostCollection {
  id: number;
  periodCode: string;
  costCenter: string;
  costType: string;
  amount: number;
  remark?: string;
}

/** 成本归集入参 */
export interface CostCollectionInput {
  periodCode: string;
  costCenter: string;
  costType: string;
  amount: number;
  remark?: string;
}

/** 成本归集查询入参 */
export interface CostCollectionQueryParams {
  periodCode?: string;
  costCenter?: string;
  costType?: string;
  pageNum?: number;
  pageSize?: number;
}

/** 成本分摊结果 */
export interface CostAllocation {
  id: number;
  periodCode: string;
  productItemId?: number;
  productCode: string;
  productName: string;
  quantity: number;
  weightRatio: number;
  materialCost: number;
  laborCost: number;
  overheadCost: number;
  totalCost: number;
  unitCost: number;
  standardUnitCost: number;
  variance: number;
}

/** 成本分摊产品行入参 */
export interface CostAllocationLineInput {
  productItemId?: number;
  productCode: string;
  productName: string;
  quantity: number;
  standardUnitCost?: number;
}

/** 成本分摊运行入参 */
export interface CostAllocationInput {
  periodCode: string;
  lines: CostAllocationLineInput[];
}

/** 成本归集分页 */
export function pageCostCollections(
  params: CostCollectionQueryParams = {},
): Promise<PageResult<CostCollection>> {
  return http.get<PageResult<CostCollection>>(
    `/erp/v1/finance/cost/collection/page?${buildQuery(params)}`,
  );
}

/** 保存成本归集（同键覆盖金额） */
export function saveCostCollection(input: CostCollectionInput): Promise<CostCollection> {
  return http.post<CostCollection>('/erp/v1/finance/cost/collection', input);
}

/** 查询期间成本分摊结果 */
export function listCostAllocations(periodCode: string): Promise<CostAllocation[]> {
  return http.get<CostAllocation[]>(
    `/erp/v1/finance/cost/allocation?${buildQuery({ periodCode })}`,
  );
}

/** 运行成本分摊 */
export function runCostAllocation(input: CostAllocationInput): Promise<CostAllocation[]> {
  return http.post<CostAllocation[]>('/erp/v1/finance/cost/allocation/run', input);
}

/** 预算记录 */
export interface Budget {
  id: number;
  periodCode: string;
  accountCode: string;
  accountName: string;
  department: string;
  budgetAmount: number;
  remark?: string;
}

/** 预算编制入参 */
export interface BudgetInput {
  periodCode: string;
  accountCode: string;
  accountName: string;
  department?: string;
  budgetAmount: number;
  remark?: string;
}

/** 预算查询入参 */
export interface BudgetQueryParams {
  periodCode?: string;
  accountCode?: string;
  department?: string;
  pageNum?: number;
  pageSize?: number;
}

/** 预算执行对比行 */
export interface BudgetExecution {
  periodCode: string;
  accountCode: string;
  accountName: string;
  department: string;
  budgetAmount: number;
  actualAmount: number;
  executionRate?: number | null;
  variance: number;
  overBudget: boolean;
}

/** 预算分页 */
export function pageBudgets(params: BudgetQueryParams = {}): Promise<PageResult<Budget>> {
  return http.get<PageResult<Budget>>(`/erp/v1/finance/budget/page?${buildQuery(params)}`);
}

/** 保存预算（同期间+科目+部门覆盖金额） */
export function saveBudget(input: BudgetInput): Promise<Budget> {
  return http.post<Budget>('/erp/v1/finance/budget', input);
}

/** 查询期间预算执行对比 */
export function listBudgetExecution(periodCode: string): Promise<BudgetExecution[]> {
  return http.get<BudgetExecution[]>(
    `/erp/v1/finance/budget/execution?${buildQuery({ periodCode })}`,
  );
}

/** 银行账户 */
export interface BankAccount {
  id: number;
  accountNo: string;
  accountName: string;
  bankName: string;
  accountNumber: string;
  currency: string;
  status: string;
  remark?: string;
}

/** 银行账户新增入参 */
export interface BankAccountInput {
  accountNo: string;
  accountName: string;
  bankName: string;
  accountNumber: string;
  currency?: string;
  remark?: string;
}

/** 银行账户查询入参 */
export interface BankAccountQueryParams {
  keyword?: string;
  status?: string;
  pageNum?: number;
  pageSize?: number;
}

/** 资金计划 */
export interface FundPlan {
  id: number;
  periodCode: string;
  accountId: number;
  accountNo: string;
  accountName: string;
  direction: string;
  category: string;
  planAmount: number;
  remark?: string;
}

/** 资金计划入参 */
export interface FundPlanInput {
  periodCode: string;
  accountId: number;
  direction: string;
  category: string;
  planAmount: number;
  remark?: string;
}

/** 资金计划查询入参 */
export interface FundPlanQueryParams {
  periodCode?: string;
  accountId?: number;
  direction?: string;
  category?: string;
  pageNum?: number;
  pageSize?: number;
}

/** 现金流到期明细 */
export interface CashFlowItem {
  docNo: string;
  partyName?: string;
  dueDate?: string;
  amount: number;
}

/** 现金流预测 */
export interface CashFlowSummary {
  periodCode: string;
  planInflow: number;
  planOutflow: number;
  planNet: number;
  receivableDue: number;
  payableDue: number;
  totalInflow: number;
  totalOutflow: number;
  netCashFlow: number;
  plans: FundPlan[];
  receivables: CashFlowItem[];
  payables: CashFlowItem[];
}

/** 银行账户分页 */
export function pageBankAccounts(
  params: BankAccountQueryParams = {},
): Promise<PageResult<BankAccount>> {
  return http.get<PageResult<BankAccount>>(
    `/erp/v1/finance/treasury/bank-account/page?${buildQuery(params)}`,
  );
}

/** 新增银行账户 */
export function createBankAccount(input: BankAccountInput): Promise<BankAccount> {
  return http.post<BankAccount>('/erp/v1/finance/treasury/bank-account', input);
}

/** 变更银行账户状态 */
export function changeBankAccountStatus(id: number, status: string): Promise<BankAccount> {
  return http.post<BankAccount>(`/erp/v1/finance/treasury/bank-account/${id}/status`, { status });
}

/** 资金计划分页 */
export function pageFundPlans(params: FundPlanQueryParams = {}): Promise<PageResult<FundPlan>> {
  return http.get<PageResult<FundPlan>>(
    `/erp/v1/finance/treasury/fund-plan/page?${buildQuery(params)}`,
  );
}

/** 保存资金计划（同期间+账户+方向+类别覆盖金额） */
export function saveFundPlan(input: FundPlanInput): Promise<FundPlan> {
  return http.post<FundPlan>('/erp/v1/finance/treasury/fund-plan', input);
}

/** 查询期间现金流预测 */
export function getCashFlow(periodCode: string): Promise<CashFlowSummary> {
  return http.get<CashFlowSummary>(
    `/erp/v1/finance/treasury/cash-flow?${buildQuery({ periodCode })}`,
  );
}

/** 票据 */
export interface Note {
  id: number;
  noteNo: string;
  noteType: string;
  counterpartyName: string;
  bankName: string;
  faceAmount: number;
  issueDate: string;
  dueDate: string;
  status: string;
  remark?: string;
}

/** 票据录入入参 */
export interface NoteInput {
  noteNo: string;
  noteType: string;
  counterpartyName: string;
  bankName: string;
  faceAmount: number;
  issueDate: string;
  dueDate: string;
  remark?: string;
}

/** 票据查询入参 */
export interface NoteQueryParams {
  keyword?: string;
  noteType?: string;
  status?: string;
  pageNum?: number;
  pageSize?: number;
}

/** 票据分页 */
export function pageNotes(params: NoteQueryParams = {}): Promise<PageResult<Note>> {
  return http.get<PageResult<Note>>(`/erp/v1/finance/treasury/note/page?${buildQuery(params)}`);
}

/** 录入票据 */
export function createNote(input: NoteInput): Promise<Note> {
  return http.post<Note>('/erp/v1/finance/treasury/note', input);
}

/** 票据背书 */
export function endorseNote(id: number): Promise<Note> {
  return http.post<Note>(`/erp/v1/finance/treasury/note/${id}/endorse`);
}

/** 票据贴现 */
export function discountNote(id: number): Promise<Note> {
  return http.post<Note>(`/erp/v1/finance/treasury/note/${id}/discount`);
}

/** 票据兑付 */
export function settleNote(id: number): Promise<Note> {
  return http.post<Note>(`/erp/v1/finance/treasury/note/${id}/settle`);
}
