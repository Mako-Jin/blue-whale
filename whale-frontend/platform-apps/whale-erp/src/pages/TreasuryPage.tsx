// ERP 资金管理页：银行账户主数据、资金计划编制与期间现金流预测
import { useCallback, useEffect, useState } from 'react';
import {
  Button,
  Descriptions,
  Form,
  Input,
  InputNumber,
  Modal,
  Select,
  Space,
  Table,
  Tabs,
  Tag,
  message,
} from 'antd';
import type { TableProps } from 'antd';
import dayjs from 'dayjs';
import {
  changeBankAccountStatus,
  createBankAccount,
  getCashFlow,
  pageBankAccounts,
  pageFundPlans,
  saveFundPlan,
  type BankAccount,
  type BankAccountInput,
  type CashFlowItem,
  type CashFlowSummary,
  type FundPlan,
  type FundPlanInput,
} from '../api/finance';
import { hasPermission } from '../utils/permission';
import { useI18n } from '../i18n';

/** 银行账户表单值 */
interface BankAccountFormValues {
  accountNo: string;
  accountName: string;
  bankName: string;
  accountNumber: string;
  currency?: string;
  remark?: string;
}

/** 资金计划表单值 */
interface FundPlanFormValues {
  periodCode: string;
  accountId: number;
  direction: string;
  category: string;
  planAmount: number;
  remark?: string;
}

/** 当前期间 yyyyMM */
function currentPeriod(): string {
  return dayjs().format('YYYYMM');
}

/** 金额展示（两位小数） */
function money(value?: number): string {
  return value == null ? '-' : Number(value).toFixed(2);
}

/** 资金管理页 */
export default function TreasuryPage() {
  const { t } = useI18n();
  const [activeTab, setActiveTab] = useState('bank');
  const [accounts, setAccounts] = useState<BankAccount[]>([]);
  const [accountLoading, setAccountLoading] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [statusFilter, setStatusFilter] = useState<string | undefined>();
  const [accountRefreshKey, setAccountRefreshKey] = useState(0);
  const [accountFormOpen, setAccountFormOpen] = useState(false);
  const [accountForm] = Form.useForm<BankAccountFormValues>();
  const [plans, setPlans] = useState<FundPlan[]>([]);
  const [planLoading, setPlanLoading] = useState(false);
  const [planPeriod, setPlanPeriod] = useState(currentPeriod());
  const [planRefreshKey, setPlanRefreshKey] = useState(0);
  const [planFormOpen, setPlanFormOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<FundPlan | null>(null);
  const [planForm] = Form.useForm<FundPlanFormValues>();
  const [cashFlow, setCashFlow] = useState<CashFlowSummary | null>(null);
  const [cashFlowLoading, setCashFlowLoading] = useState(false);
  const [cashFlowPeriod, setCashFlowPeriod] = useState(currentPeriod());
  const [cashFlowRefreshKey, setCashFlowRefreshKey] = useState(0);

  const loadAccounts = useCallback(async () => {
    setAccountLoading(true);
    try {
      const page = await pageBankAccounts({
        keyword: keyword || undefined,
        status: statusFilter,
        pageSize: 200,
      });
      setAccounts(page.records);
    } finally {
      setAccountLoading(false);
    }
  }, [keyword, statusFilter]);

  useEffect(() => {
    void loadAccounts();
  }, [loadAccounts, accountRefreshKey]);

  const loadPlans = useCallback(async () => {
    setPlanLoading(true);
    try {
      const page = await pageFundPlans({
        periodCode: planPeriod || undefined,
        pageSize: 100,
      });
      setPlans(page.records);
    } finally {
      setPlanLoading(false);
    }
  }, [planPeriod]);

  useEffect(() => {
    void loadPlans();
  }, [loadPlans, planRefreshKey]);

  const loadCashFlow = useCallback(async () => {
    if (!cashFlowPeriod) {
      setCashFlow(null);
      return;
    }
    setCashFlowLoading(true);
    try {
      setCashFlow(await getCashFlow(cashFlowPeriod));
    } finally {
      setCashFlowLoading(false);
    }
  }, [cashFlowPeriod]);

  useEffect(() => {
    void loadCashFlow();
  }, [loadCashFlow, cashFlowRefreshKey]);

  const directionLabel = (direction: string) =>
    direction === 'IN' ? t('fin.treasury.directionIn') : t('fin.treasury.directionOut');

  const categoryLabel = (category: string) => {
    if (category === 'OPERATING') return t('fin.treasury.operating');
    if (category === 'INVESTING') return t('fin.treasury.investing');
    return t('fin.treasury.financing');
  };

  const openAccountCreate = () => {
    accountForm.resetFields();
    accountForm.setFieldsValue({ currency: 'CNY' });
    setAccountFormOpen(true);
  };

  const handleAccountSave = async () => {
    const values = await accountForm.validateFields().catch(() => null);
    if (!values) return;
    const input: BankAccountInput = {
      accountNo: values.accountNo,
      accountName: values.accountName,
      bankName: values.bankName,
      accountNumber: values.accountNumber,
      currency: values.currency,
      remark: values.remark,
    };
    await createBankAccount(input);
    message.success(t('fin.treasury.accountSaved'));
    setAccountFormOpen(false);
    setAccountRefreshKey((value) => value + 1);
  };

  const handleToggleStatus = async (account: BankAccount) => {
    const target = account.status === 'ENABLED' ? 'DISABLED' : 'ENABLED';
    await changeBankAccountStatus(account.id, target);
    message.success(t('fin.treasury.statusChanged'));
    setAccountRefreshKey((value) => value + 1);
  };

  const openPlanCreate = () => {
    setEditingPlan(null);
    planForm.resetFields();
    planForm.setFieldsValue({
      periodCode: planPeriod || currentPeriod(),
      direction: 'IN',
      category: 'OPERATING',
      planAmount: 0,
    });
    setPlanFormOpen(true);
  };

  const openPlanEdit = (record: FundPlan) => {
    setEditingPlan(record);
    planForm.setFieldsValue({
      periodCode: record.periodCode,
      accountId: record.accountId,
      direction: record.direction,
      category: record.category,
      planAmount: record.planAmount,
      remark: record.remark,
    });
    setPlanFormOpen(true);
  };

  const handlePlanSave = async () => {
    const values = await planForm.validateFields().catch(() => null);
    if (!values) return;
    const input: FundPlanInput = {
      periodCode: values.periodCode,
      accountId: values.accountId,
      direction: values.direction,
      category: values.category,
      planAmount: Number(values.planAmount),
      remark: values.remark,
    };
    await saveFundPlan(input);
    message.success(t('fin.treasury.planSaved'));
    setPlanFormOpen(false);
    setPlanRefreshKey((value) => value + 1);
  };

  const accountColumns: TableProps<BankAccount>['columns'] = [
    { title: t('fin.treasury.accountNo'), dataIndex: 'accountNo', key: 'accountNo', width: 130 },
    { title: t('fin.treasury.accountName'), dataIndex: 'accountName', key: 'accountName' },
    { title: t('fin.treasury.bankName'), dataIndex: 'bankName', key: 'bankName' },
    { title: t('fin.treasury.accountNumber'), dataIndex: 'accountNumber', key: 'accountNumber', width: 200 },
    { title: t('fin.treasury.currency'), dataIndex: 'currency', key: 'currency', width: 90 },
    {
      title: t('fin.treasury.status'),
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (value) =>
        value === 'ENABLED' ? (
          <Tag color="green">{t('fin.treasury.enabled')}</Tag>
        ) : (
          <Tag color="red">{t('fin.treasury.disabled')}</Tag>
        ),
    },
    { title: t('common.remark'), dataIndex: 'remark', key: 'remark' },
    {
      title: t('common.actions'),
      key: 'action',
      width: 110,
      render: (_, record) =>
        hasPermission('sys:erp:treasury:bank:edit') ? (
          <Button type="link" size="small" onClick={() => void handleToggleStatus(record)}>
            {record.status === 'ENABLED' ? t('fin.treasury.disable') : t('fin.treasury.enable')}
          </Button>
        ) : null,
    },
  ];

  const planColumns: TableProps<FundPlan>['columns'] = [
    { title: t('fin.treasury.period'), dataIndex: 'periodCode', key: 'periodCode', width: 100 },
    { title: t('fin.treasury.account'), dataIndex: 'accountName', key: 'accountName' },
    {
      title: t('fin.treasury.direction'),
      dataIndex: 'direction',
      key: 'direction',
      width: 100,
      render: (value) => directionLabel(value as string),
    },
    {
      title: t('fin.treasury.category'),
      dataIndex: 'category',
      key: 'category',
      width: 100,
      render: (value) => categoryLabel(value as string),
    },
    {
      title: t('fin.treasury.planAmount'),
      dataIndex: 'planAmount',
      key: 'planAmount',
      width: 150,
      render: (value) => money(value as number),
    },
    { title: t('common.remark'), dataIndex: 'remark', key: 'remark' },
    {
      title: t('common.actions'),
      key: 'action',
      width: 100,
      render: (_, record) =>
        hasPermission('sys:erp:treasury:plan:edit') ? (
          <Button type="link" size="small" onClick={() => openPlanEdit(record)}>
            {t('common.edit')}
          </Button>
        ) : null,
    },
  ];

  const cashFlowItemColumns: TableProps<CashFlowItem>['columns'] = [
    { title: t('fin.treasury.accountNo'), dataIndex: 'docNo', key: 'docNo', width: 160 },
    { title: t('fin.treasury.accountName'), dataIndex: 'partyName', key: 'partyName' },
    { title: t('fin.treasury.period'), dataIndex: 'dueDate', key: 'dueDate', width: 130 },
    {
      title: t('fin.treasury.planAmount'),
      dataIndex: 'amount',
      key: 'amount',
      width: 140,
      render: (value) => money(value as number),
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Tabs
        activeKey={activeTab}
        onChange={setActiveTab}
        items={[
          {
            key: 'bank',
            label: t('fin.treasury.bankTab'),
            children: (
              <Space direction="vertical" size="middle" style={{ width: '100%' }}>
                <Space wrap>
                  <Input
                    allowClear
                    placeholder={t('fin.treasury.keyword')}
                    style={{ width: 240 }}
                    value={keyword}
                    onChange={(event) => setKeyword(event.target.value)}
                  />
                  <Select
                    allowClear
                    placeholder={t('fin.treasury.status')}
                    style={{ width: 140 }}
                    value={statusFilter}
                    onChange={setStatusFilter}
                    options={[
                      { value: 'ENABLED', label: t('fin.treasury.enabled') },
                      { value: 'DISABLED', label: t('fin.treasury.disabled') },
                    ]}
                  />
                  {hasPermission('sys:erp:treasury:bank:edit') ? (
                    <Button type="primary" onClick={openAccountCreate}>
                      {t('fin.treasury.createAccount')}
                    </Button>
                  ) : null}
                </Space>
                <Table<BankAccount>
                  rowKey="id"
                  loading={accountLoading}
                  columns={accountColumns}
                  dataSource={accounts}
                />
              </Space>
            ),
          },
          {
            key: 'plan',
            label: t('fin.treasury.planTab'),
            children: (
              <Space direction="vertical" size="middle" style={{ width: '100%' }}>
                <Space wrap>
                  <Input
                    placeholder={t('fin.treasury.period')}
                    maxLength={6}
                    style={{ width: 120 }}
                    value={planPeriod}
                    onChange={(event) => setPlanPeriod(event.target.value)}
                  />
                  {hasPermission('sys:erp:treasury:plan:edit') ? (
                    <Button type="primary" onClick={openPlanCreate}>
                      {t('fin.treasury.createPlan')}
                    </Button>
                  ) : null}
                </Space>
                <Table<FundPlan>
                  rowKey="id"
                  loading={planLoading}
                  columns={planColumns}
                  dataSource={plans}
                />
              </Space>
            ),
          },
          {
            key: 'cash-flow',
            label: t('fin.treasury.cashFlowTab'),
            children: (
              <Space direction="vertical" size="middle" style={{ width: '100%' }}>
                <Space wrap>
                  <Input
                    placeholder={t('fin.treasury.period')}
                    maxLength={6}
                    style={{ width: 120 }}
                    value={cashFlowPeriod}
                    onChange={(event) => setCashFlowPeriod(event.target.value)}
                  />
                  <Button onClick={() => setCashFlowRefreshKey((value) => value + 1)}>
                    {t('common.search')}
                  </Button>
                </Space>
                <Descriptions bordered size="small" column={4}>
                  <Descriptions.Item label={t('fin.treasury.planInflow')}>
                    {money(cashFlow?.planInflow)}
                  </Descriptions.Item>
                  <Descriptions.Item label={t('fin.treasury.planOutflow')}>
                    {money(cashFlow?.planOutflow)}
                  </Descriptions.Item>
                  <Descriptions.Item label={t('fin.treasury.planNet')}>
                    {money(cashFlow?.planNet)}
                  </Descriptions.Item>
                  <Descriptions.Item label={t('fin.treasury.netCashFlow')}>
                    {money(cashFlow?.netCashFlow)}
                  </Descriptions.Item>
                  <Descriptions.Item label={t('fin.treasury.receivableDue')}>
                    {money(cashFlow?.receivableDue)}
                  </Descriptions.Item>
                  <Descriptions.Item label={t('fin.treasury.payableDue')}>
                    {money(cashFlow?.payableDue)}
                  </Descriptions.Item>
                  <Descriptions.Item label={t('fin.treasury.totalInflow')}>
                    {money(cashFlow?.totalInflow)}
                  </Descriptions.Item>
                  <Descriptions.Item label={t('fin.treasury.totalOutflow')}>
                    {money(cashFlow?.totalOutflow)}
                  </Descriptions.Item>
                </Descriptions>
                <Table<FundPlan>
                  rowKey="id"
                  loading={cashFlowLoading}
                  columns={planColumns.filter((column) => column.key !== 'action')}
                  dataSource={cashFlow?.plans ?? []}
                  title={() => t('fin.treasury.planDetail')}
                />
                <Table<CashFlowItem>
                  rowKey={(record) => `ar-${record.docNo}`}
                  loading={cashFlowLoading}
                  columns={cashFlowItemColumns}
                  dataSource={cashFlow?.receivables ?? []}
                  title={() => t('fin.treasury.receivableDetail')}
                />
                <Table<CashFlowItem>
                  rowKey={(record) => `ap-${record.docNo}`}
                  loading={cashFlowLoading}
                  columns={cashFlowItemColumns}
                  dataSource={cashFlow?.payables ?? []}
                  title={() => t('fin.treasury.payableDetail')}
                />
              </Space>
            ),
          },
        ]}
      />

      <Modal
        open={accountFormOpen}
        title={t('fin.treasury.createAccount')}
        onOk={handleAccountSave}
        onCancel={() => setAccountFormOpen(false)}
        destroyOnHidden
        width={560}
      >
        <Form form={accountForm} layout="vertical">
          <Space size="large" wrap>
            <Form.Item
              name="accountNo"
              label={t('fin.treasury.accountNo')}
              rules={[{ required: true, message: t('fin.treasury.accountNoRequired') }]}
            >
              <Input style={{ width: 180 }} />
            </Form.Item>
            <Form.Item
              name="accountName"
              label={t('fin.treasury.accountName')}
              rules={[{ required: true, message: t('fin.treasury.accountNameRequired') }]}
            >
              <Input style={{ width: 200 }} />
            </Form.Item>
          </Space>
          <Space size="large" wrap>
            <Form.Item
              name="bankName"
              label={t('fin.treasury.bankName')}
              rules={[{ required: true, message: t('fin.treasury.bankNameRequired') }]}
            >
              <Input style={{ width: 220 }} />
            </Form.Item>
            <Form.Item name="currency" label={t('fin.treasury.currency')}>
              <Input style={{ width: 120 }} />
            </Form.Item>
          </Space>
          <Form.Item
            name="accountNumber"
            label={t('fin.treasury.accountNumber')}
            rules={[{ required: true, message: t('fin.treasury.accountNumberRequired') }]}
          >
            <Input style={{ width: 320 }} />
          </Form.Item>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={2} maxLength={255} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        open={planFormOpen}
        title={editingPlan ? t('fin.treasury.editPlan') : t('fin.treasury.createPlan')}
        onOk={handlePlanSave}
        onCancel={() => setPlanFormOpen(false)}
        destroyOnHidden
        width={600}
      >
        <Form form={planForm} layout="vertical">
          <Space size="large" wrap>
            <Form.Item
              name="periodCode"
              label={t('fin.treasury.period')}
              rules={[{ required: true, message: t('fin.treasury.periodRequired') }]}
            >
              <Input placeholder="yyyyMM" maxLength={6} disabled={Boolean(editingPlan)} style={{ width: 140 }} />
            </Form.Item>
            <Form.Item
              name="accountId"
              label={t('fin.treasury.account')}
              rules={[{ required: true, message: t('fin.treasury.accountRequired') }]}
            >
              <Select
                disabled={Boolean(editingPlan)}
                style={{ width: 260 }}
                options={accounts
                  .filter((account) => account.status === 'ENABLED' || editingPlan?.accountId === account.id)
                  .map((account) => ({
                    value: account.id,
                    label: `${account.accountNo} ${account.accountName}`,
                  }))}
              />
            </Form.Item>
          </Space>
          <Space size="large" wrap>
            <Form.Item
              name="direction"
              label={t('fin.treasury.direction')}
              rules={[{ required: true }]}
            >
              <Select
                disabled={Boolean(editingPlan)}
                style={{ width: 140 }}
                options={[
                  { value: 'IN', label: t('fin.treasury.directionIn') },
                  { value: 'OUT', label: t('fin.treasury.directionOut') },
                ]}
              />
            </Form.Item>
            <Form.Item
              name="category"
              label={t('fin.treasury.category')}
              rules={[{ required: true }]}
            >
              <Select
                disabled={Boolean(editingPlan)}
                style={{ width: 140 }}
                options={[
                  { value: 'OPERATING', label: t('fin.treasury.operating') },
                  { value: 'INVESTING', label: t('fin.treasury.investing') },
                  { value: 'FINANCING', label: t('fin.treasury.financing') },
                ]}
              />
            </Form.Item>
            <Form.Item
              name="planAmount"
              label={t('fin.treasury.planAmount')}
              rules={[{ required: true, message: t('fin.treasury.amountRequired') }]}
            >
              <InputNumber min={0} precision={2} style={{ width: 180 }} />
            </Form.Item>
          </Space>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={2} maxLength={255} />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}
