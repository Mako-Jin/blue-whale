// ERP 薪资页：批次新建、计算、审批（计提凭证）、发放（发放凭证）、结账与我的工资条
import { useCallback, useEffect, useState } from 'react';
import {
  Button,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
  Tabs,
  Tag,
  message,
} from 'antd';
import type { TableProps } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import {
  approvePayroll,
  calculatePayroll,
  cancelAnnualBonus,
  cancelAnnualSettlement,
  cancelPayroll,
  cancelSalaryAdjustment,
  changePayrollItemStatus,
  changeSpecialDeductionStatus,
  closePayroll,
  confirmAnnualSettlement,
  createAnnualBonus,
  createPayroll,
  createPayrollItem,
  createSpecialDeduction,
  effectiveSalaryAdjustment,
  exportPayrollBankFile,
  generateAnnualBonusesFromPerformance,
  generateAnnualSettlements,
  generateSalaryAdjustmentsFromPerformance,
  getPayroll,
  hrStatusColor,
  hrStatusLabel,
  myPayslips,
  pageAnnualBonuses,
  pageAnnualSettlements,
  pageEmployees,
  pagePayrollItems,
  pagePayrolls,
  pagePerformanceCycles,
  pageSalaryAdjustments,
  pageSpecialDeductions,
  payAnnualBonus,
  payPayroll,
  type AnnualBonusView,
  type AnnualSettlementView,
  type EmployeeView,
  type PayrollItemView,
  type PayrollRunView,
  type PayslipView,
  type PerformanceCycleView,
  type SalaryAdjustmentView,
  type SpecialDeductionView,
} from '../api/hr';
import type { MessageKey } from '../i18n/messages';
import { useI18n } from '../i18n';
import { hasPermission } from '../utils/permission';
import { money, quantity } from '../utils/scm';

/** 法定专项附加扣除类型 */
const DEDUCTION_TYPES = [
  'CHILDREN_EDUCATION',
  'CONTINUING_EDUCATION',
  'HOUSING_LOAN',
  'HOUSING_RENT',
  'ELDERLY_CARE',
  'INFANT_CARE',
] as const;

/** 扣除类型文案键 */
const DEDUCTION_TYPE_LABEL: Record<string, MessageKey> = {
  CHILDREN_EDUCATION: 'ehr.payroll.deduction.type.CHILDREN_EDUCATION',
  CONTINUING_EDUCATION: 'ehr.payroll.deduction.type.CONTINUING_EDUCATION',
  HOUSING_LOAN: 'ehr.payroll.deduction.type.HOUSING_LOAN',
  HOUSING_RENT: 'ehr.payroll.deduction.type.HOUSING_RENT',
  ELDERLY_CARE: 'ehr.payroll.deduction.type.ELDERLY_CARE',
  INFANT_CARE: 'ehr.payroll.deduction.type.INFANT_CARE',
};

/** 扣除类型取文案：未登记的枚举原样返回 */
function deductionTypeLabel(type: string, translate: (key: MessageKey) => string): string {
  const key = DEDUCTION_TYPE_LABEL[type];
  return key ? translate(key) : type;
}

/** 专项附加扣除表单值 */
interface DeductionFormValues {
  employeeNo: string;
  deductionType: string;
  monthlyAmount: number;
  remark?: string;
}

/** 年终奖表单值 */
interface BonusFormValues {
  employeeNo: string;
  bonusYear: number;
  amount: number;
  remark?: string;
}

/** 按绩效生成年终奖表单值 */
interface GenerateBonusFormValues {
  cycleId: number;
  bonusYear: number;
  baseAmount: number;
  coefficientA: number;
  coefficientB: number;
  coefficientC: number;
  coefficientD: number;
  remark?: string;
}

/** 默认绩效等级系数 */
const DEFAULT_BONUS_COEFFICIENTS = { A: 1.5, B: 1.2, C: 1, D: 0.5 } as const;

/** 年终奖状态文案 */
function bonusStatusLabel(status: string, translate: (key: MessageKey) => string): string {
  if (status === 'PAID') {
    return translate('ehr.bonus.status.PAID');
  }
  if (status === 'CANCELLED') {
    return translate('ehr.bonus.status.CANCELLED');
  }
  return translate('ehr.bonus.status.DRAFT');
}

/** 薪资项类型 */
const PAYROLL_ITEM_TYPES = ['EARNING', 'DEDUCTION'] as const;

/** 薪资项类型文案 */
function payrollItemTypeLabel(type: string, translate: (key: MessageKey) => string): string {
  if (type === 'DEDUCTION') {
    return translate('ehr.payroll.item.type.DEDUCTION');
  }
  return translate('ehr.payroll.item.type.EARNING');
}

/** 薪资项表单值 */
interface PayrollItemFormValues {
  itemCode: string;
  itemName: string;
  itemType: string;
  amount: number;
  remark?: string;
}

/** 新建薪资批次表单 */
interface PayrollFormValues {
  month: Dayjs;
  currency: string;
  exchangeRate: number;
  remark?: string;
}

/** 常用结算币种 */
const PAYROLL_CURRENCIES = ['CNY', 'USD', 'EUR', 'HKD', 'JPY', 'GBP'] as const;

/** 下载文本为文件 */
function downloadText(fileName: string, content: string): void {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
}

/** 新建薪资批次弹窗 */
function PayrollModal({
  open,
  onCancel,
  onSaved,
}: {
  open: boolean;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const [form] = Form.useForm<PayrollFormValues>();

  useEffect(() => {
    if (!open) return;
    form.resetFields();
    form.setFieldsValue({ month: dayjs(), currency: 'CNY', exchangeRate: 1 });
  }, [open, form]);

  const handleOk = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    await createPayroll({
      period: values.month.format('YYYY-MM'),
      currency: values.currency,
      exchangeRate: Number(values.exchangeRate ?? 1),
      remark: values.remark,
    });
    message.success(t('ehr.payroll.created'));
    onSaved();
  };

  return (
    <Modal
      open={open}
      title={t('ehr.payroll.create')}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnHidden
    >
      <Form form={form} layout="vertical">
        <Form.Item
          name="month"
          label={t('ehr.payroll.period')}
          rules={[{ required: true, message: t('ehr.payroll.periodRequired') }]}
        >
          <DatePicker picker="month" format="YYYY-MM" />
        </Form.Item>
        <Space size="middle" wrap>
          <Form.Item name="currency" label={t('ehr.payroll.currency')} rules={[{ required: true }]}>
            <Select
              style={{ width: 140 }}
              options={PAYROLL_CURRENCIES.map((currency) => ({
                value: currency,
                label: currency,
              }))}
            />
          </Form.Item>
          <Form.Item
            name="exchangeRate"
            label={t('ehr.payroll.exchangeRate')}
            rules={[{ required: true }]}
          >
            <InputNumber min={0.000001} precision={6} style={{ width: 160 }} />
          </Form.Item>
        </Space>
        <Form.Item name="remark" label={t('common.remark')}>
          <Input.TextArea rows={2} maxLength={255} />
        </Form.Item>
      </Form>
    </Modal>
  );
}

/** 薪资批次页签 */
function PayrollBatchTab() {
  const { t } = useI18n();
  const [data, setData] = useState<PayrollRunView[]>([]);
  const [loading, setLoading] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [status, setStatus] = useState<string | undefined>();
  const [version, setVersion] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);
  const [detail, setDetail] = useState<PayrollRunView | null>(null);
  const [myOpen, setMyOpen] = useState(false);
  const [myData, setMyData] = useState<PayrollRunView[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pagePayrolls({ size: 50, keyword, status });
      setData(page.records);
    } finally {
      setLoading(false);
    }
  }, [keyword, status]);

  useEffect(() => {
    void load();
  }, [load, version]);

  const act = async (action: (id: number) => Promise<PayrollRunView>, id: number, text: string) => {
    await action(id);
    message.success(text);
    setVersion((value) => value + 1);
  };

  const handleDetail = async (id: number) => {
    setDetail(await getPayroll(id));
  };

  const exportBankFile = async (record: PayrollRunView) => {
    try {
      const csv = await exportPayrollBankFile(record.id);
      downloadText(`${record.runNo}-bank.csv`, csv);
      message.success(t('ehr.payroll.bankFileDone'));
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const openMy = async () => {
    const page = await myPayslips({ size: 20 });
    setMyData(page.records);
    setMyOpen(true);
  };

  const columns: TableProps<PayrollRunView>['columns'] = [
    { title: t('ehr.payroll.no'), dataIndex: 'runNo', key: 'runNo', width: 170 },
    { title: t('ehr.payroll.period'), dataIndex: 'period', key: 'period', width: 110 },
    { title: t('ehr.payroll.currency'), dataIndex: 'currency', key: 'currency', width: 100 },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (value) => (
        <Tag color={hrStatusColor(String(value))}>{hrStatusLabel(String(value), t)}</Tag>
      ),
    },
    {
      title: t('ehr.payroll.employeeCount'),
      dataIndex: 'employeeCount',
      key: 'employeeCount',
      width: 80,
    },
    {
      title: t('ehr.payroll.totalGross'),
      dataIndex: 'totalGross',
      key: 'totalGross',
      width: 130,
      render: money,
    },
    {
      title: t('ehr.payroll.totalSocial'),
      dataIndex: 'totalSocialInsurance',
      key: 'totalSocialInsurance',
      width: 120,
      render: money,
    },
    {
      title: t('ehr.payroll.totalFund'),
      dataIndex: 'totalHousingFund',
      key: 'totalHousingFund',
      width: 130,
      render: money,
    },
    {
      title: t('ehr.payroll.totalTax'),
      dataIndex: 'totalTax',
      key: 'totalTax',
      width: 120,
      render: money,
    },
    {
      title: t('ehr.payroll.totalNet'),
      dataIndex: 'totalNet',
      key: 'totalNet',
      width: 130,
      render: money,
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 280,
      render: (_, record) => (
        <Space size="small" wrap>
          <Button type="link" size="small" onClick={() => handleDetail(record.id)}>
            {t('common.view')}
          </Button>
          {record.status === 'DRAFT' && hasPermission('sys:erp:hr:payroll:calculate') ? (
            <Popconfirm
              title={t('ehr.payroll.calculateConfirm')}
              onConfirm={() => act(calculatePayroll, record.id, t('ehr.payroll.calculated'))}
            >
              <Button type="link" size="small">
                {t('ehr.payroll.calculate')}
              </Button>
            </Popconfirm>
          ) : null}
          {record.status === 'CALCULATED' && hasPermission('sys:erp:hr:payroll:approve') ? (
            <Popconfirm
              title={t('ehr.payroll.approveConfirm')}
              onConfirm={() => act(approvePayroll, record.id, t('ehr.payroll.approved'))}
            >
              <Button type="link" size="small">
                {t('ehr.payroll.approve')}
              </Button>
            </Popconfirm>
          ) : null}
          {record.status === 'APPROVED' && hasPermission('sys:erp:hr:payroll:pay') ? (
            <Popconfirm
              title={t('ehr.payroll.payConfirm')}
              onConfirm={() => act(payPayroll, record.id, t('ehr.payroll.paid'))}
            >
              <Button type="link" size="small">
                {t('ehr.payroll.pay')}
              </Button>
            </Popconfirm>
          ) : null}
          {record.status === 'PAID' && hasPermission('sys:erp:hr:payroll:approve') ? (
            <Popconfirm
              title={t('ehr.payroll.closeConfirm')}
              onConfirm={() => act(closePayroll, record.id, t('ehr.payroll.closed'))}
            >
              <Button type="link" size="small">
                {t('ehr.payroll.close')}
              </Button>
            </Popconfirm>
          ) : null}
          {['APPROVED', 'PAID', 'CLOSED'].includes(record.status) &&
          hasPermission('sys:erp:hr:payroll:bank:export') ? (
            <Popconfirm
              title={t('ehr.payroll.bankFileConfirm')}
              onConfirm={() => exportBankFile(record)}
            >
              <Button type="link" size="small">
                {t('ehr.payroll.bankFile')}
              </Button>
            </Popconfirm>
          ) : null}
          {['DRAFT', 'CALCULATED'].includes(record.status) &&
          hasPermission('sys:erp:hr:payroll:create') ? (
            <Popconfirm
              title={t('ehr.payroll.cancelConfirm')}
              onConfirm={() => act(cancelPayroll, record.id, t('ehr.payroll.cancelled'))}
            >
              <Button type="link" size="small" danger>
                {t('ehr.payroll.cancel')}
              </Button>
            </Popconfirm>
          ) : null}
        </Space>
      ),
    },
  ];

  const payslipColumns: TableProps<PayslipView>['columns'] = [
    { title: t('common.employeeNo'), dataIndex: 'employeeNo', key: 'employeeNo', width: 120 },
    { title: t('ehr.employee.name'), dataIndex: 'employeeName', key: 'employeeName', width: 100 },
    { title: t('ehr.org.orgColumn'), dataIndex: 'orgCode', key: 'orgCode', width: 110 },
    {
      title: t('ehr.employee.baseSalary'),
      dataIndex: 'baseSalary',
      key: 'baseSalary',
      width: 110,
      render: money,
    },
    {
      title: t('ehr.employee.allowance'),
      dataIndex: 'allowance',
      key: 'allowance',
      width: 100,
      render: money,
    },
    {
      title: t('ehr.payslip.overtimePay'),
      dataIndex: 'overtimePay',
      key: 'overtimePay',
      width: 100,
      render: money,
    },
    {
      title: t('ehr.payslip.leaveDeduction'),
      dataIndex: 'leaveDeduction',
      key: 'leaveDeduction',
      width: 100,
      render: money,
    },
    {
      title: t('ehr.payslip.absenceDeduction'),
      dataIndex: 'absenceDeduction',
      key: 'absenceDeduction',
      width: 100,
      render: money,
    },
    {
      title: t('ehr.payslip.otherEarning'),
      dataIndex: 'otherEarning',
      key: 'otherEarning',
      width: 110,
      render: money,
    },
    {
      title: t('ehr.payslip.otherDeduction'),
      dataIndex: 'otherDeduction',
      key: 'otherDeduction',
      width: 110,
      render: money,
    },
    {
      title: t('ehr.payslip.gross'),
      dataIndex: 'grossPay',
      key: 'grossPay',
      width: 110,
      render: money,
    },
    {
      title: t('ehr.payslip.social'),
      dataIndex: 'socialInsurance',
      key: 'socialInsurance',
      width: 100,
      render: money,
    },
    {
      title: t('ehr.payslip.fund'),
      dataIndex: 'housingFund',
      key: 'housingFund',
      width: 100,
      render: money,
    },
    {
      title: t('ehr.payslip.specialDeduction'),
      dataIndex: 'specialDeduction',
      key: 'specialDeduction',
      width: 130,
      render: money,
    },
    { title: t('ehr.payslip.tax'), dataIndex: 'tax', key: 'tax', width: 100, render: money },
    { title: t('ehr.payslip.net'), dataIndex: 'netPay', key: 'netPay', width: 110, render: money },
    {
      title: t('ehr.payslip.payableAmount'),
      dataIndex: 'payableAmount',
      key: 'payableAmount',
      width: 150,
      render: (value: number, record) => `${record.currency ?? 'CNY'} ${money(value)}`,
    },
    {
      title: t('ehr.payslip.cumulativeTaxable'),
      dataIndex: 'cumulativeTaxable',
      key: 'cumulativeTaxable',
      width: 150,
      render: money,
    },
    {
      title: t('ehr.payslip.cumulativeTax'),
      dataIndex: 'cumulativeTax',
      key: 'cumulativeTax',
      width: 120,
      render: money,
    },
    {
      title: t('ehr.payslip.items'),
      key: 'items',
      width: 220,
      render: (_, record) =>
        (record.items ?? []).map((item) => `${item.itemName} ${money(item.amount)}`).join(' / '),
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Input.Search
          allowClear
          placeholder={t('ehr.payroll.searchPlaceholder')}
          style={{ width: 220 }}
          onSearch={(value) => setKeyword(value)}
        />
        <Button onClick={() => setStatus(undefined)} type={status ? 'default' : 'primary'}>
          {t('common.all')}
        </Button>
        {['DRAFT', 'CALCULATED', 'APPROVED', 'PAID', 'CLOSED', 'CANCELLED'].map((value) => (
          <Button
            key={value}
            onClick={() => setStatus(value)}
            type={status === value ? 'primary' : 'default'}
          >
            {hrStatusLabel(value, t)}
          </Button>
        ))}
        {hasPermission('sys:erp:hr:payroll:create') ? (
          <Button type="primary" onClick={() => setCreateOpen(true)}>
            {t('ehr.payroll.create')}
          </Button>
        ) : null}
        {hasPermission('sys:erp:hr:payslip:list') ? (
          <Button onClick={() => void openMy()}>{t('ehr.payroll.mySlips')}</Button>
        ) : null}
      </Space>
      <Table<PayrollRunView>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={data}
        pagination={false}
        scroll={{ x: 1500 }}
      />
      <PayrollModal
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        onSaved={() => {
          setCreateOpen(false);
          setVersion((value) => value + 1);
        }}
      />
      <Modal
        open={detail !== null}
        title={
          detail ? t('ehr.payroll.detailTitle', { no: detail.runNo }) : t('ehr.payroll.detail')
        }
        footer={null}
        width={1200}
        onCancel={() => setDetail(null)}
        destroyOnHidden
      >
        {detail ? (
          <Space direction="vertical" size="middle" style={{ width: '100%' }}>
            <Space size="large" wrap>
              <span>{t('ehr.label.periodWithValue', { value: detail.period })}</span>
              <span>
                {t('ehr.label.statusWithValue', { value: hrStatusLabel(detail.status, t) })}
              </span>
              <span>
                {t('ehr.label.countWithValue', { value: quantity(detail.employeeCount) })}
              </span>
              <span>{t('ehr.label.grossWithValue', { value: money(detail.totalGross) })}</span>
              <span>{t('ehr.label.netWithValue', { value: money(detail.totalNet) })}</span>
            </Space>
            <Table<PayslipView>
              rowKey="id"
              size="small"
              columns={payslipColumns}
              dataSource={detail.payslips ?? []}
              pagination={false}
              scroll={{ x: 2000 }}
            />
          </Space>
        ) : null}
      </Modal>
      <Modal
        open={myOpen}
        title={t('ehr.payroll.mySlips')}
        footer={null}
        width={1100}
        onCancel={() => setMyOpen(false)}
        destroyOnHidden
      >
        <Space direction="vertical" size="middle" style={{ width: '100%' }}>
          {myData.map((run) => (
            <Space key={run.id} direction="vertical" size="small" style={{ width: '100%' }}>
              <span>
                {t('ehr.payroll.mySummary', {
                  period: run.period,
                  status: hrStatusLabel(run.status, t),
                  net: money(run.totalNet),
                })}
              </span>
              <Table<PayslipView>
                rowKey="id"
                size="small"
                columns={payslipColumns}
                dataSource={run.payslips ?? []}
                pagination={false}
                scroll={{ x: 2000 }}
              />
            </Space>
          ))}
        </Space>
      </Modal>
    </Space>
  );
}

/** 专项附加扣除建档弹窗 */
function DeductionModal({
  open,
  onCancel,
  onSaved,
}: {
  open: boolean;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const [form] = Form.useForm<DeductionFormValues>();
  const [employees, setEmployees] = useState<EmployeeView[]>([]);

  useEffect(() => {
    if (!open) return;
    form.resetFields();
    form.setFieldsValue({ monthlyAmount: 0 });
    if (!employees.length) {
      void pageEmployees({ size: 200, status: 'ACTIVE' }).then((page) =>
        setEmployees(page.records),
      );
    }
  }, [open, form, employees.length]);

  const handleOk = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    await createSpecialDeduction({
      employeeNo: values.employeeNo,
      deductionType: values.deductionType,
      monthlyAmount: Number(values.monthlyAmount ?? 0),
      remark: values.remark,
    });
    message.success(t('ehr.payroll.deduction.saved'));
    onSaved();
  };

  return (
    <Modal
      open={open}
      title={t('ehr.payroll.deduction.create')}
      width={560}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnHidden
    >
      <Form form={form} layout="vertical">
        <Space size="middle" wrap>
          <Form.Item
            name="employeeNo"
            label={t('common.employee')}
            rules={[{ required: true, message: t('ehr.pleaseSelectEmployee') }]}
          >
            <Select
              showSearch
              optionFilterProp="label"
              placeholder={t('ehr.selectEmployee')}
              style={{ width: 220 }}
              options={employees.map((employee) => ({
                value: employee.employeeNo,
                label: `${employee.employeeNo} ${employee.name}`,
              }))}
            />
          </Form.Item>
          <Form.Item
            name="deductionType"
            label={t('ehr.payroll.deduction.type')}
            rules={[{ required: true, message: t('ehr.payroll.deduction.typeRequired') }]}
          >
            <Select
              style={{ width: 200 }}
              options={DEDUCTION_TYPES.map((type) => ({
                value: type,
                label: deductionTypeLabel(type, t),
              }))}
            />
          </Form.Item>
          <Form.Item
            name="monthlyAmount"
            label={t('ehr.payroll.deduction.amount')}
            rules={[{ required: true, message: t('ehr.payroll.deduction.amountRequired') }]}
          >
            <InputNumber min={0} precision={2} style={{ width: 150 }} />
          </Form.Item>
        </Space>
        <Form.Item name="remark" label={t('common.remark')}>
          <Input.TextArea rows={2} maxLength={255} />
        </Form.Item>
      </Form>
    </Modal>
  );
}

/** 专项附加扣除页签 */
function SpecialDeductionTab() {
  const { t } = useI18n();
  const [data, setData] = useState<SpecialDeductionView[]>([]);
  const [loading, setLoading] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [version, setVersion] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageSpecialDeductions({ size: 50, keyword });
      setData(page.records);
    } finally {
      setLoading(false);
    }
  }, [keyword]);

  useEffect(() => {
    void load();
  }, [load, version]);

  const toggle = async (record: SpecialDeductionView) => {
    await changeSpecialDeductionStatus(
      record.id,
      record.status === 'ENABLED' ? 'DISABLED' : 'ENABLED',
    );
    message.success(t('ehr.payroll.deduction.statusChanged'));
    setVersion((value) => value + 1);
  };

  const columns: TableProps<SpecialDeductionView>['columns'] = [
    { title: t('common.employeeNo'), dataIndex: 'employeeNo', key: 'employeeNo', width: 130 },
    {
      title: t('ehr.payroll.deduction.type'),
      dataIndex: 'deductionType',
      key: 'deductionType',
      width: 180,
      render: (value: string) => deductionTypeLabel(value, t),
    },
    {
      title: t('ehr.payroll.deduction.amount'),
      dataIndex: 'monthlyAmount',
      key: 'monthlyAmount',
      width: 140,
      render: money,
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (value: string) => (
        <Tag color={value === 'ENABLED' ? 'green' : 'default'}>
          {value === 'ENABLED'
            ? t('ehr.payroll.deduction.enable')
            : t('ehr.payroll.deduction.disable')}
        </Tag>
      ),
    },
    { title: t('common.remark'), dataIndex: 'remark', key: 'remark' },
    {
      title: t('common.actions'),
      key: 'action',
      width: 110,
      render: (_, record) =>
        hasPermission('sys:erp:hr:payroll:deduction:edit') ? (
          <Button type="link" size="small" onClick={() => void toggle(record)}>
            {record.status === 'ENABLED'
              ? t('ehr.payroll.deduction.disable')
              : t('ehr.payroll.deduction.enable')}
          </Button>
        ) : null,
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Input.Search
          allowClear
          placeholder={t('ehr.payroll.deduction.employee')}
          style={{ width: 220 }}
          onSearch={(value) => setKeyword(value)}
        />
        {hasPermission('sys:erp:hr:payroll:deduction:edit') ? (
          <Button type="primary" onClick={() => setModalOpen(true)}>
            {t('ehr.payroll.deduction.create')}
          </Button>
        ) : null}
      </Space>
      <Table<SpecialDeductionView>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={data}
        pagination={false}
      />
      <DeductionModal
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onSaved={() => {
          setModalOpen(false);
          setVersion((value) => value + 1);
        }}
      />
    </Space>
  );
}

/** 年终奖建档弹窗 */
function BonusModal({
  open,
  onCancel,
  onSaved,
}: {
  open: boolean;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const [form] = Form.useForm<BonusFormValues>();
  const [employees, setEmployees] = useState<EmployeeView[]>([]);

  useEffect(() => {
    if (!open) return;
    form.resetFields();
    form.setFieldsValue({ bonusYear: new Date().getFullYear() });
    if (!employees.length) {
      void pageEmployees({ size: 200, status: 'ACTIVE' }).then((page) =>
        setEmployees(page.records),
      );
    }
  }, [open, form, employees.length]);

  const handleOk = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    await createAnnualBonus({
      employeeNo: values.employeeNo,
      bonusYear: Number(values.bonusYear),
      amount: Number(values.amount ?? 0),
      remark: values.remark,
    });
    message.success(t('ehr.bonus.saved'));
    onSaved();
  };

  return (
    <Modal
      open={open}
      title={t('ehr.bonus.create')}
      width={560}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnHidden
    >
      <Form form={form} layout="vertical">
        <Space size="middle" wrap>
          <Form.Item
            name="employeeNo"
            label={t('common.employee')}
            rules={[{ required: true, message: t('ehr.pleaseSelectEmployee') }]}
          >
            <Select
              showSearch
              optionFilterProp="label"
              placeholder={t('ehr.selectEmployee')}
              style={{ width: 220 }}
              options={employees.map((employee) => ({
                value: employee.employeeNo,
                label: `${employee.employeeNo} ${employee.name}`,
              }))}
            />
          </Form.Item>
          <Form.Item name="bonusYear" label={t('ehr.bonus.year')} rules={[{ required: true }]}>
            <InputNumber min={2000} max={2100} precision={0} style={{ width: 140 }} />
          </Form.Item>
          <Form.Item
            name="amount"
            label={t('ehr.bonus.amount')}
            rules={[{ required: true, message: t('ehr.bonus.amountRequired') }]}
          >
            <InputNumber min={0.01} precision={2} style={{ width: 160 }} />
          </Form.Item>
        </Space>
        <Form.Item name="remark" label={t('common.remark')}>
          <Input.TextArea rows={2} maxLength={255} />
        </Form.Item>
      </Form>
    </Modal>
  );
}

/** 按绩效生成年终奖弹窗 */
function GenerateBonusModal({
  open,
  onCancel,
  onSaved,
}: {
  open: boolean;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const [form] = Form.useForm<GenerateBonusFormValues>();
  const [cycles, setCycles] = useState<PerformanceCycleView[]>([]);

  useEffect(() => {
    if (!open) return;
    form.resetFields();
    form.setFieldsValue({
      bonusYear: new Date().getFullYear(),
      baseAmount: 0,
      coefficientA: DEFAULT_BONUS_COEFFICIENTS.A,
      coefficientB: DEFAULT_BONUS_COEFFICIENTS.B,
      coefficientC: DEFAULT_BONUS_COEFFICIENTS.C,
      coefficientD: DEFAULT_BONUS_COEFFICIENTS.D,
    });
    if (!cycles.length) {
      void pagePerformanceCycles({ size: 50 }).then((page) => setCycles(page.records));
    }
  }, [open, form, cycles.length]);

  const handleOk = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    const result = await generateAnnualBonusesFromPerformance({
      cycleId: values.cycleId,
      bonusYear: Number(values.bonusYear),
      baseAmount: Number(values.baseAmount),
      gradeCoefficients: {
        A: Number(values.coefficientA),
        B: Number(values.coefficientB),
        C: Number(values.coefficientC),
        D: Number(values.coefficientD),
      },
      remark: values.remark,
    });
    message.success(
      t('ehr.bonus.generated', {
        created: result.createdCount,
        skipped: result.skippedCount,
      }),
    );
    onSaved();
  };

  return (
    <Modal
      open={open}
      title={t('ehr.bonus.generateTitle')}
      width={620}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnHidden
    >
      <Form form={form} layout="vertical">
        <Space size="middle" wrap>
          <Form.Item
            name="cycleId"
            label={t('ehr.bonus.cycle')}
            rules={[{ required: true, message: t('ehr.bonus.cycleRequired') }]}
          >
            <Select
              showSearch
              optionFilterProp="label"
              placeholder={t('ehr.bonus.cycleRequired')}
              style={{ width: 240 }}
              options={cycles.map((cycle) => ({
                value: cycle.id,
                label: `${cycle.cycleNo} ${cycle.name}`,
              }))}
            />
          </Form.Item>
          <Form.Item name="bonusYear" label={t('ehr.bonus.year')} rules={[{ required: true }]}>
            <InputNumber min={2000} max={2100} precision={0} style={{ width: 120 }} />
          </Form.Item>
          <Form.Item
            name="baseAmount"
            label={t('ehr.bonus.baseAmount')}
            rules={[{ required: true, message: t('ehr.bonus.baseAmountRequired') }]}
          >
            <InputNumber min={0.01} precision={2} style={{ width: 160 }} />
          </Form.Item>
        </Space>
        <Space size="middle" wrap>
          <Form.Item name="coefficientA" label={t('ehr.bonus.coefficientA')}>
            <InputNumber min={0} precision={2} style={{ width: 100 }} />
          </Form.Item>
          <Form.Item name="coefficientB" label={t('ehr.bonus.coefficientB')}>
            <InputNumber min={0} precision={2} style={{ width: 100 }} />
          </Form.Item>
          <Form.Item name="coefficientC" label={t('ehr.bonus.coefficientC')}>
            <InputNumber min={0} precision={2} style={{ width: 100 }} />
          </Form.Item>
          <Form.Item name="coefficientD" label={t('ehr.bonus.coefficientD')}>
            <InputNumber min={0} precision={2} style={{ width: 100 }} />
          </Form.Item>
        </Space>
        <Form.Item name="remark" label={t('common.remark')}>
          <Input.TextArea rows={2} maxLength={200} />
        </Form.Item>
      </Form>
    </Modal>
  );
}

/** 年终奖页签 */
function AnnualBonusTab() {
  const { t } = useI18n();
  const [data, setData] = useState<AnnualBonusView[]>([]);
  const [loading, setLoading] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [version, setVersion] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);
  const [generateOpen, setGenerateOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageAnnualBonuses({ size: 50, keyword });
      setData(page.records);
    } finally {
      setLoading(false);
    }
  }, [keyword]);

  useEffect(() => {
    void load();
  }, [load, version]);

  const pay = async (record: AnnualBonusView) => {
    await payAnnualBonus(record.id);
    message.success(t('ehr.bonus.paid'));
    setVersion((value) => value + 1);
  };

  const cancel = async (record: AnnualBonusView) => {
    await cancelAnnualBonus(record.id);
    message.success(t('ehr.bonus.cancelled'));
    setVersion((value) => value + 1);
  };

  const columns: TableProps<AnnualBonusView>['columns'] = [
    { title: t('ehr.payroll.no'), dataIndex: 'bonusNo', key: 'bonusNo', width: 150 },
    {
      title: t('common.employee'),
      key: 'employee',
      width: 180,
      render: (_, record) => `${record.employeeName} / ${record.employeeNo}`,
    },
    { title: t('ehr.bonus.year'), dataIndex: 'bonusYear', key: 'bonusYear', width: 110 },
    { title: t('ehr.bonus.amount'), dataIndex: 'amount', key: 'amount', width: 130, render: money },
    { title: t('ehr.payslip.tax'), dataIndex: 'tax', key: 'tax', width: 110, render: money },
    {
      title: t('ehr.payslip.net'),
      dataIndex: 'netAmount',
      key: 'netAmount',
      width: 120,
      render: money,
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 110,
      render: (value: string) => (
        <Tag color={hrStatusColor(value)}>{bonusStatusLabel(value, t)}</Tag>
      ),
    },
    { title: t('common.remark'), dataIndex: 'remark', key: 'remark' },
    {
      title: t('common.actions'),
      key: 'action',
      width: 150,
      render: (_, record) =>
        record.status === 'DRAFT' && hasPermission('sys:erp:hr:bonus:edit') ? (
          <Space size={4}>
            <Popconfirm title={t('ehr.bonus.pay')} onConfirm={() => void pay(record)}>
              <Button type="link" size="small">
                {t('ehr.bonus.pay')}
              </Button>
            </Popconfirm>
            <Popconfirm title={t('ehr.bonus.cancel')} onConfirm={() => void cancel(record)}>
              <Button type="link" size="small" danger>
                {t('ehr.bonus.cancel')}
              </Button>
            </Popconfirm>
          </Space>
        ) : null,
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Input.Search
          allowClear
          placeholder={t('ehr.payroll.deduction.employee')}
          style={{ width: 220 }}
          onSearch={(value) => setKeyword(value)}
        />
        {hasPermission('sys:erp:hr:bonus:edit') ? (
          <>
            <Button type="primary" onClick={() => setModalOpen(true)}>
              {t('ehr.bonus.create')}
            </Button>
            <Button onClick={() => setGenerateOpen(true)}>{t('ehr.bonus.generate')}</Button>
          </>
        ) : null}
      </Space>
      <Table<AnnualBonusView>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={data}
        pagination={false}
      />
      <BonusModal
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onSaved={() => {
          setModalOpen(false);
          setVersion((value) => value + 1);
        }}
      />
      <GenerateBonusModal
        open={generateOpen}
        onCancel={() => setGenerateOpen(false)}
        onSaved={() => {
          setGenerateOpen(false);
          setVersion((value) => value + 1);
        }}
      />
    </Space>
  );
}

/** 按纳税年度生成汇算表单值 */
interface GenerateSettlementFormValues {
  taxYear: number;
  remark?: string;
}

/** 按纳税年度生成汇算清缴弹窗 */
function GenerateSettlementModal({
  open,
  onCancel,
  onSaved,
}: {
  open: boolean;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const [form] = Form.useForm<GenerateSettlementFormValues>();

  useEffect(() => {
    if (!open) return;
    form.resetFields();
    form.setFieldsValue({ taxYear: new Date().getFullYear() - 1 });
  }, [open, form]);

  const handleOk = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    const result = await generateAnnualSettlements({
      taxYear: Number(values.taxYear),
      remark: values.remark,
    });
    message.success(
      t('ehr.settle.generated', {
        created: result.createdCount,
        skipped: result.skippedCount,
      }),
    );
    onSaved();
  };

  return (
    <Modal
      open={open}
      title={t('ehr.settle.generateTitle')}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnHidden
    >
      <Form form={form} layout="vertical">
        <Form.Item name="taxYear" label={t('ehr.settle.year')} rules={[{ required: true }]}>
          <InputNumber min={2000} max={2100} precision={0} style={{ width: 160 }} />
        </Form.Item>
        <Form.Item name="remark" label={t('common.remark')}>
          <Input.TextArea rows={2} maxLength={255} />
        </Form.Item>
      </Form>
    </Modal>
  );
}

/** 年度汇算页签 */
function AnnualSettlementTab() {
  const { t } = useI18n();
  const [data, setData] = useState<AnnualSettlementView[]>([]);
  const [loading, setLoading] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [version, setVersion] = useState(0);
  const [generateOpen, setGenerateOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageAnnualSettlements({ size: 50, keyword });
      setData(page.records);
    } finally {
      setLoading(false);
    }
  }, [keyword]);

  useEffect(() => {
    void load();
  }, [load, version]);

  const confirm = async (record: AnnualSettlementView) => {
    await confirmAnnualSettlement(record.id);
    message.success(t('ehr.settle.confirmDone'));
    setVersion((value) => value + 1);
  };

  const cancel = async (record: AnnualSettlementView) => {
    await cancelAnnualSettlement(record.id);
    message.success(t('ehr.settle.cancelled'));
    setVersion((value) => value + 1);
  };

  const columns: TableProps<AnnualSettlementView>['columns'] = [
    {
      title: t('common.employee'),
      key: 'employee',
      width: 180,
      render: (_, record) => `${record.employeeName} / ${record.employeeNo}`,
    },
    { title: t('ehr.settle.year'), dataIndex: 'taxYear', key: 'taxYear', width: 100 },
    {
      title: t('ehr.settle.income'),
      dataIndex: 'totalIncome',
      key: 'totalIncome',
      width: 130,
      render: money,
    },
    {
      title: t('ehr.settle.social'),
      dataIndex: 'totalSocialInsurance',
      key: 'totalSocialInsurance',
      width: 120,
      render: money,
    },
    {
      title: t('ehr.settle.fund'),
      dataIndex: 'totalHousingFund',
      key: 'totalHousingFund',
      width: 120,
      render: money,
    },
    {
      title: t('ehr.settle.special'),
      dataIndex: 'totalSpecialDeduction',
      key: 'totalSpecialDeduction',
      width: 120,
      render: money,
    },
    {
      title: t('ehr.settle.taxable'),
      dataIndex: 'annualTaxable',
      key: 'annualTaxable',
      width: 130,
      render: money,
    },
    {
      title: t('ehr.settle.tax'),
      dataIndex: 'annualTax',
      key: 'annualTax',
      width: 120,
      render: money,
    },
    {
      title: t('ehr.settle.withheld'),
      dataIndex: 'totalTaxWithheld',
      key: 'totalTaxWithheld',
      width: 120,
      render: money,
    },
    {
      title: t('ehr.settle.settleAmount'),
      dataIndex: 'settleAmount',
      key: 'settleAmount',
      width: 120,
      render: money,
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (value: string) => (
        <Tag
          color={value === 'CONFIRMED' ? 'green' : value === 'CANCELLED' ? 'default' : 'orange'}
        >
          {value === 'CONFIRMED'
            ? t('ehr.settle.status.CONFIRMED')
            : value === 'CANCELLED'
              ? t('ehr.settle.status.CANCELLED')
              : t('ehr.settle.status.DRAFT')}
        </Tag>
      ),
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 150,
      render: (_, record) => {
        if (record.status !== 'DRAFT') return null;
        return (
          <Space size={4}>
            {hasPermission('sys:erp:hr:payroll:approve') ? (
              <Popconfirm title={t('ehr.settle.confirm')} onConfirm={() => void confirm(record)}>
                <Button type="link" size="small">
                  {t('ehr.settle.confirm')}
                </Button>
              </Popconfirm>
            ) : null}
            {hasPermission('sys:erp:hr:payroll:create') ? (
              <Popconfirm title={t('ehr.settle.cancel')} onConfirm={() => void cancel(record)}>
                <Button type="link" size="small" danger>
                  {t('ehr.settle.cancel')}
                </Button>
              </Popconfirm>
            ) : null}
          </Space>
        );
      },
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Input.Search
          allowClear
          placeholder={t('ehr.payroll.deduction.employee')}
          style={{ width: 220 }}
          onSearch={(value) => setKeyword(value)}
        />
        {hasPermission('sys:erp:hr:payroll:calculate') ? (
          <Button type="primary" onClick={() => setGenerateOpen(true)}>
            {t('ehr.settle.generate')}
          </Button>
        ) : null}
      </Space>
      <Table<AnnualSettlementView>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={data}
        pagination={false}
        scroll={{ x: 1500 }}
      />
      <GenerateSettlementModal
        open={generateOpen}
        onCancel={() => setGenerateOpen(false)}
        onSaved={() => {
          setGenerateOpen(false);
          setVersion((value) => value + 1);
        }}
      />
    </Space>
  );
}

/** 按绩效生成调薪建议表单值 */
interface GenerateAdjustFormValues {
  cycleId: number;
  adjustYear: number;
  effectiveDate: Dayjs;
  ratioA: number;
  ratioB: number;
  ratioC: number;
  ratioD: number;
  remark?: string;
}

/** 默认绩效等级调薪比例 */
const DEFAULT_ADJUST_RATIOS = { A: 0.1, B: 0.05, C: 0, D: -0.05 } as const;

/** 按绩效生成调薪建议弹窗 */
function GenerateAdjustModal({
  open,
  onCancel,
  onSaved,
}: {
  open: boolean;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const [form] = Form.useForm<GenerateAdjustFormValues>();
  const [cycles, setCycles] = useState<PerformanceCycleView[]>([]);

  useEffect(() => {
    if (!open) return;
    form.resetFields();
    form.setFieldsValue({
      adjustYear: new Date().getFullYear(),
      effectiveDate: dayjs(),
      ratioA: DEFAULT_ADJUST_RATIOS.A,
      ratioB: DEFAULT_ADJUST_RATIOS.B,
      ratioC: DEFAULT_ADJUST_RATIOS.C,
      ratioD: DEFAULT_ADJUST_RATIOS.D,
    });
    if (!cycles.length) {
      void pagePerformanceCycles({ size: 50 }).then((page) => setCycles(page.records));
    }
  }, [open, form, cycles.length]);

  const handleOk = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    const result = await generateSalaryAdjustmentsFromPerformance({
      cycleId: values.cycleId,
      adjustYear: Number(values.adjustYear),
      effectiveDate: values.effectiveDate.format('YYYY-MM-DD'),
      gradeRatios: {
        A: Number(values.ratioA),
        B: Number(values.ratioB),
        C: Number(values.ratioC),
        D: Number(values.ratioD),
      },
      remark: values.remark,
    });
    message.success(
      t('ehr.adjust.generated', {
        created: result.createdCount,
        skipped: result.skippedCount,
      }),
    );
    onSaved();
  };

  return (
    <Modal
      open={open}
      title={t('ehr.adjust.generateTitle')}
      width={640}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnHidden
    >
      <Form form={form} layout="vertical">
        <Space size="middle" wrap>
          <Form.Item
            name="cycleId"
            label={t('ehr.adjust.cycle')}
            rules={[{ required: true, message: t('ehr.adjust.cycleRequired') }]}
          >
            <Select
              showSearch
              optionFilterProp="label"
              placeholder={t('ehr.adjust.cycleRequired')}
              style={{ width: 240 }}
              options={cycles.map((cycle) => ({
                value: cycle.id,
                label: `${cycle.cycleNo} ${cycle.name}`,
              }))}
            />
          </Form.Item>
          <Form.Item name="adjustYear" label={t('ehr.adjust.year')} rules={[{ required: true }]}>
            <InputNumber min={2000} max={2100} precision={0} style={{ width: 120 }} />
          </Form.Item>
          <Form.Item
            name="effectiveDate"
            label={t('ehr.adjust.effectiveDate')}
            rules={[{ required: true, message: t('ehr.adjust.effectiveDateRequired') }]}
          >
            <DatePicker format="YYYY-MM-DD" />
          </Form.Item>
        </Space>
        <Space size="middle" wrap>
          <Form.Item name="ratioA" label={t('ehr.adjust.ratioA')}>
            <InputNumber min={-1} max={1} step={0.01} precision={4} style={{ width: 110 }} />
          </Form.Item>
          <Form.Item name="ratioB" label={t('ehr.adjust.ratioB')}>
            <InputNumber min={-1} max={1} step={0.01} precision={4} style={{ width: 110 }} />
          </Form.Item>
          <Form.Item name="ratioC" label={t('ehr.adjust.ratioC')}>
            <InputNumber min={-1} max={1} step={0.01} precision={4} style={{ width: 110 }} />
          </Form.Item>
          <Form.Item name="ratioD" label={t('ehr.adjust.ratioD')}>
            <InputNumber min={-1} max={1} step={0.01} precision={4} style={{ width: 110 }} />
          </Form.Item>
        </Space>
        <Form.Item name="remark" label={t('common.remark')}>
          <Input.TextArea rows={2} maxLength={255} />
        </Form.Item>
      </Form>
    </Modal>
  );
}

/** 调薪页签 */
function SalaryAdjustTab() {
  const { t } = useI18n();
  const [data, setData] = useState<SalaryAdjustmentView[]>([]);
  const [loading, setLoading] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [version, setVersion] = useState(0);
  const [generateOpen, setGenerateOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageSalaryAdjustments({ size: 50, keyword });
      setData(page.records);
    } finally {
      setLoading(false);
    }
  }, [keyword]);

  useEffect(() => {
    void load();
  }, [load, version]);

  const effective = async (record: SalaryAdjustmentView) => {
    await effectiveSalaryAdjustment(record.id);
    message.success(t('ehr.adjust.effectiveDone'));
    setVersion((value) => value + 1);
  };

  const cancel = async (record: SalaryAdjustmentView) => {
    await cancelSalaryAdjustment(record.id);
    message.success(t('ehr.adjust.cancelled'));
    setVersion((value) => value + 1);
  };

  const columns: TableProps<SalaryAdjustmentView>['columns'] = [
    {
      title: t('common.employee'),
      key: 'employee',
      width: 180,
      render: (_, record) => `${record.employeeName} / ${record.employeeNo}`,
    },
    { title: t('ehr.adjust.year'), dataIndex: 'adjustYear', key: 'adjustYear', width: 100 },
    { title: t('ehr.adjust.grade'), dataIndex: 'grade', key: 'grade', width: 90 },
    {
      title: t('ehr.adjust.currentSalary'),
      dataIndex: 'currentBaseSalary',
      key: 'currentBaseSalary',
      width: 140,
      render: money,
    },
    {
      title: t('ehr.adjust.ratio'),
      dataIndex: 'adjustRatio',
      key: 'adjustRatio',
      width: 110,
      render: (value: number) => `${(Number(value) * 100).toFixed(2)}%`,
    },
    {
      title: t('ehr.adjust.amount'),
      dataIndex: 'adjustAmount',
      key: 'adjustAmount',
      width: 120,
      render: money,
    },
    {
      title: t('ehr.adjust.newSalary'),
      dataIndex: 'newBaseSalary',
      key: 'newBaseSalary',
      width: 140,
      render: money,
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (value: string) => (
        <Tag color={hrStatusColor(value)}>{hrStatusLabel(value, t)}</Tag>
      ),
    },
    {
      title: t('ehr.adjust.effectiveDate'),
      dataIndex: 'effectiveDate',
      key: 'effectiveDate',
      width: 120,
    },
    { title: t('common.remark'), dataIndex: 'remark', key: 'remark' },
    {
      title: t('common.actions'),
      key: 'action',
      width: 150,
      render: (_, record) =>
        record.status === 'DRAFT' && hasPermission('sys:erp:hr:employee:update') ? (
          <Space size={4}>
            <Popconfirm title={t('ehr.adjust.effective')} onConfirm={() => void effective(record)}>
              <Button type="link" size="small">
                {t('ehr.adjust.effective')}
              </Button>
            </Popconfirm>
            <Popconfirm title={t('ehr.adjust.cancel')} onConfirm={() => void cancel(record)}>
              <Button type="link" size="small" danger>
                {t('ehr.adjust.cancel')}
              </Button>
            </Popconfirm>
          </Space>
        ) : null,
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Input.Search
          allowClear
          placeholder={t('ehr.payroll.deduction.employee')}
          style={{ width: 220 }}
          onSearch={(value) => setKeyword(value)}
        />
        {hasPermission('sys:erp:hr:employee:update') ? (
          <Button type="primary" onClick={() => setGenerateOpen(true)}>
            {t('ehr.adjust.generate')}
          </Button>
        ) : null}
      </Space>
      <Table<SalaryAdjustmentView>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={data}
        pagination={false}
        scroll={{ x: 1500 }}
      />
      <GenerateAdjustModal
        open={generateOpen}
        onCancel={() => setGenerateOpen(false)}
        onSaved={() => {
          setGenerateOpen(false);
          setVersion((value) => value + 1);
        }}
      />
    </Space>
  );
}

/** 自定义薪资项建档弹窗 */
function PayrollItemModal({
  open,
  onCancel,
  onSaved,
}: {
  open: boolean;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const [form] = Form.useForm<PayrollItemFormValues>();

  useEffect(() => {
    if (!open) return;
    form.resetFields();
    form.setFieldsValue({ itemType: 'EARNING' });
  }, [open, form]);

  const handleOk = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    await createPayrollItem({
      itemCode: values.itemCode,
      itemName: values.itemName,
      itemType: values.itemType,
      amount: Number(values.amount ?? 0),
      remark: values.remark,
    });
    message.success(t('ehr.payroll.item.saved'));
    onSaved();
  };

  return (
    <Modal
      open={open}
      title={t('ehr.payroll.item.create')}
      width={560}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnHidden
    >
      <Form form={form} layout="vertical">
        <Space size="middle" wrap>
          <Form.Item
            name="itemCode"
            label={t('ehr.payroll.item.code')}
            rules={[{ required: true }]}
          >
            <Input style={{ width: 180 }} maxLength={32} placeholder="MEAL_ALLOWANCE" />
          </Form.Item>
          <Form.Item
            name="itemName"
            label={t('ehr.payroll.item.name')}
            rules={[{ required: true }]}
          >
            <Input style={{ width: 160 }} maxLength={64} />
          </Form.Item>
          <Form.Item
            name="itemType"
            label={t('ehr.payroll.item.type')}
            rules={[{ required: true }]}
          >
            <Select
              style={{ width: 140 }}
              options={PAYROLL_ITEM_TYPES.map((type) => ({
                value: type,
                label: payrollItemTypeLabel(type, t),
              }))}
            />
          </Form.Item>
          <Form.Item
            name="amount"
            label={t('ehr.payroll.item.amount')}
            rules={[{ required: true, message: t('ehr.payroll.item.amountRequired') }]}
          >
            <InputNumber min={0} precision={2} style={{ width: 150 }} />
          </Form.Item>
        </Space>
        <Form.Item name="remark" label={t('common.remark')}>
          <Input.TextArea rows={2} maxLength={255} />
        </Form.Item>
      </Form>
    </Modal>
  );
}

/** 薪资项页签 */
function PayrollItemTab() {
  const { t } = useI18n();
  const [data, setData] = useState<PayrollItemView[]>([]);
  const [loading, setLoading] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [version, setVersion] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pagePayrollItems({ size: 50, keyword });
      setData(page.records);
    } finally {
      setLoading(false);
    }
  }, [keyword]);

  useEffect(() => {
    void load();
  }, [load, version]);

  const toggle = async (record: PayrollItemView) => {
    await changePayrollItemStatus(record.id, record.status === 'ENABLED' ? 'DISABLED' : 'ENABLED');
    message.success(t('ehr.payroll.item.statusChanged'));
    setVersion((value) => value + 1);
  };

  const columns: TableProps<PayrollItemView>['columns'] = [
    { title: t('ehr.payroll.item.code'), dataIndex: 'itemCode', key: 'itemCode', width: 160 },
    { title: t('ehr.payroll.item.name'), dataIndex: 'itemName', key: 'itemName', width: 160 },
    {
      title: t('ehr.payroll.item.type'),
      dataIndex: 'itemType',
      key: 'itemType',
      width: 110,
      render: (value: string) => payrollItemTypeLabel(value, t),
    },
    {
      title: t('ehr.payroll.item.amount'),
      dataIndex: 'amount',
      key: 'amount',
      width: 130,
      render: money,
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (value: string) => (
        <Tag color={value === 'ENABLED' ? 'green' : 'default'}>
          {value === 'ENABLED'
            ? t('ehr.payroll.deduction.enable')
            : t('ehr.payroll.deduction.disable')}
        </Tag>
      ),
    },
    { title: t('common.remark'), dataIndex: 'remark', key: 'remark' },
    {
      title: t('common.actions'),
      key: 'action',
      width: 110,
      render: (_, record) =>
        hasPermission('sys:erp:hr:payroll:item:edit') ? (
          <Button type="link" size="small" onClick={() => void toggle(record)}>
            {record.status === 'ENABLED'
              ? t('ehr.payroll.deduction.disable')
              : t('ehr.payroll.deduction.enable')}
          </Button>
        ) : null,
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Input.Search
          allowClear
          placeholder={t('ehr.payroll.item.code')}
          style={{ width: 220 }}
          onSearch={(value) => setKeyword(value)}
        />
        {hasPermission('sys:erp:hr:payroll:item:edit') ? (
          <Button type="primary" onClick={() => setModalOpen(true)}>
            {t('ehr.payroll.item.create')}
          </Button>
        ) : null}
      </Space>
      <Table<PayrollItemView>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={data}
        pagination={false}
      />
      <PayrollItemModal
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onSaved={() => {
          setModalOpen(false);
          setVersion((value) => value + 1);
        }}
      />
    </Space>
  );
}

/** 薪资页：薪资批次 + 专项附加扣除 + 年终奖 + 薪资项 */
export default function PayrollPage() {
  const { t } = useI18n();
  return (
    <Tabs
      items={[
        {
          key: 'batch',
          label: t('ehr.payroll.tab.batch'),
          children: <PayrollBatchTab />,
        },
        {
          key: 'deduction',
          label: t('ehr.payroll.tab.deduction'),
          children: <SpecialDeductionTab />,
        },
        {
          key: 'bonus',
          label: t('ehr.payroll.tab.bonus'),
          children: <AnnualBonusTab />,
        },
        {
          key: 'adjust',
          label: t('ehr.payroll.tab.adjust'),
          children: <SalaryAdjustTab />,
        },
        {
          key: 'settle',
          label: t('ehr.payroll.tab.settle'),
          children: <AnnualSettlementTab />,
        },
        {
          key: 'item',
          label: t('ehr.payroll.tab.item'),
          children: <PayrollItemTab />,
        },
      ]}
    />
  );
}
