// ERP 预算管理页：按期间/科目/部门编制预算，并与已记账凭证发生额做执行对比
import { useCallback, useEffect, useState } from 'react';
import { Button, Form, Input, InputNumber, Modal, Space, Table, Tabs, Tag, message } from 'antd';
import type { TableProps } from 'antd';
import dayjs from 'dayjs';
import {
  listBudgetExecution,
  pageBudgets,
  saveBudget,
  type Budget,
  type BudgetExecution,
  type BudgetInput,
} from '../api/finance';
import { hasPermission } from '../utils/permission';
import { useI18n } from '../i18n';

/** 预算表单值 */
interface BudgetFormValues {
  periodCode: string;
  accountCode: string;
  accountName: string;
  department?: string;
  budgetAmount: number;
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

/** 百分比展示 */
function percent(value?: number | null): string {
  return value == null ? '-' : `${(Number(value) * 100).toFixed(2)}%`;
}

/** 预算管理页 */
export default function BudgetPage() {
  const { t } = useI18n();
  const [activeTab, setActiveTab] = useState('planning');
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [budgetLoading, setBudgetLoading] = useState(false);
  const [periodFilter, setPeriodFilter] = useState(currentPeriod());
  const [accountFilter, setAccountFilter] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Budget | null>(null);
  const [executions, setExecutions] = useState<BudgetExecution[]>([]);
  const [executionLoading, setExecutionLoading] = useState(false);
  const [executionPeriod, setExecutionPeriod] = useState(currentPeriod());
  const [executionRefreshKey, setExecutionRefreshKey] = useState(0);
  const [form] = Form.useForm<BudgetFormValues>();

  const loadBudgets = useCallback(async () => {
    setBudgetLoading(true);
    try {
      const page = await pageBudgets({
        periodCode: periodFilter || undefined,
        accountCode: accountFilter || undefined,
        department: departmentFilter || undefined,
        pageSize: 100,
      });
      setBudgets(page.records);
    } finally {
      setBudgetLoading(false);
    }
  }, [periodFilter, accountFilter, departmentFilter]);

  useEffect(() => {
    void loadBudgets();
  }, [loadBudgets, refreshKey]);

  const loadExecutions = useCallback(async () => {
    if (!executionPeriod) {
      setExecutions([]);
      return;
    }
    setExecutionLoading(true);
    try {
      setExecutions(await listBudgetExecution(executionPeriod));
    } finally {
      setExecutionLoading(false);
    }
  }, [executionPeriod]);

  useEffect(() => {
    void loadExecutions();
  }, [loadExecutions, executionRefreshKey]);

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({
      periodCode: periodFilter || currentPeriod(),
      department: '',
      budgetAmount: 0,
    });
    setFormOpen(true);
  };

  const openEdit = (record: Budget) => {
    setEditing(record);
    form.setFieldsValue({
      periodCode: record.periodCode,
      accountCode: record.accountCode,
      accountName: record.accountName,
      department: record.department,
      budgetAmount: record.budgetAmount,
      remark: record.remark,
    });
    setFormOpen(true);
  };

  const handleSave = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    const input: BudgetInput = {
      periodCode: values.periodCode,
      accountCode: values.accountCode,
      accountName: values.accountName,
      department: values.department,
      budgetAmount: Number(values.budgetAmount),
      remark: values.remark,
    };
    await saveBudget(input);
    message.success(t('fin.budget.saved'));
    setFormOpen(false);
    setRefreshKey((value) => value + 1);
  };

  const budgetColumns: TableProps<Budget>['columns'] = [
    { title: t('fin.budget.period'), dataIndex: 'periodCode', key: 'periodCode', width: 110 },
    {
      title: t('fin.budget.accountCode'),
      dataIndex: 'accountCode',
      key: 'accountCode',
      width: 130,
    },
    { title: t('fin.budget.accountName'), dataIndex: 'accountName', key: 'accountName' },
    { title: t('fin.budget.department'), dataIndex: 'department', key: 'department', width: 140 },
    {
      title: t('fin.budget.amount'),
      dataIndex: 'budgetAmount',
      key: 'budgetAmount',
      width: 150,
      render: (value) => money(value as number),
    },
    { title: t('common.remark'), dataIndex: 'remark', key: 'remark' },
    {
      title: t('common.actions'),
      key: 'action',
      width: 100,
      render: (_, record) =>
        hasPermission('sys:erp:budget:edit') ? (
          <Button type="link" size="small" onClick={() => openEdit(record)}>
            {t('common.edit')}
          </Button>
        ) : null,
    },
  ];

  const executionColumns: TableProps<BudgetExecution>['columns'] = [
    {
      title: t('fin.budget.accountCode'),
      dataIndex: 'accountCode',
      key: 'accountCode',
      width: 130,
    },
    { title: t('fin.budget.accountName'), dataIndex: 'accountName', key: 'accountName' },
    { title: t('fin.budget.department'), dataIndex: 'department', key: 'department', width: 140 },
    {
      title: t('fin.budget.amount'),
      dataIndex: 'budgetAmount',
      key: 'budgetAmount',
      width: 140,
      render: (value) => money(value as number),
    },
    {
      title: t('fin.budget.actual'),
      dataIndex: 'actualAmount',
      key: 'actualAmount',
      width: 140,
      render: (value) => money(value as number),
    },
    {
      title: t('fin.budget.rate'),
      dataIndex: 'executionRate',
      key: 'executionRate',
      width: 110,
      render: (value) => percent(value as number | null),
    },
    {
      title: t('fin.budget.variance'),
      dataIndex: 'variance',
      key: 'variance',
      width: 140,
      render: (value) => {
        const amount = Number(value);
        const color = amount < 0 ? '#cf1322' : undefined;
        return <span style={{ color }}>{money(amount)}</span>;
      },
    },
    {
      title: t('fin.budget.status'),
      dataIndex: 'overBudget',
      key: 'overBudget',
      width: 110,
      render: (value) =>
        value ? (
          <Tag color="red">{t('fin.budget.over')}</Tag>
        ) : (
          <Tag color="green">{t('fin.budget.normal')}</Tag>
        ),
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Tabs
        activeKey={activeTab}
        onChange={setActiveTab}
        items={[
          {
            key: 'planning',
            label: t('fin.budget.planningTab'),
            children: (
              <Space direction="vertical" size="middle" style={{ width: '100%' }}>
                <Space wrap>
                  <Input
                    placeholder={t('fin.budget.period')}
                    maxLength={6}
                    style={{ width: 120 }}
                    value={periodFilter}
                    onChange={(event) => setPeriodFilter(event.target.value)}
                  />
                  <Input
                    allowClear
                    placeholder={t('fin.budget.accountCode')}
                    style={{ width: 160 }}
                    value={accountFilter}
                    onChange={(event) => setAccountFilter(event.target.value)}
                  />
                  <Input
                    allowClear
                    placeholder={t('fin.budget.department')}
                    style={{ width: 160 }}
                    value={departmentFilter}
                    onChange={(event) => setDepartmentFilter(event.target.value)}
                  />
                  {hasPermission('sys:erp:budget:edit') ? (
                    <Button type="primary" onClick={openCreate}>
                      {t('fin.budget.create')}
                    </Button>
                  ) : null}
                </Space>
                <Table<Budget>
                  rowKey="id"
                  loading={budgetLoading}
                  columns={budgetColumns}
                  dataSource={budgets}
                />
              </Space>
            ),
          },
          {
            key: 'execution',
            label: t('fin.budget.executionTab'),
            children: (
              <Space direction="vertical" size="middle" style={{ width: '100%' }}>
                <Space wrap>
                  <Input
                    placeholder={t('fin.budget.period')}
                    maxLength={6}
                    style={{ width: 120 }}
                    value={executionPeriod}
                    onChange={(event) => setExecutionPeriod(event.target.value)}
                  />
                  <Button onClick={() => setExecutionRefreshKey((value) => value + 1)}>
                    {t('common.search')}
                  </Button>
                </Space>
                <Table<BudgetExecution>
                  rowKey={(record) => `${record.accountCode}-${record.department}`}
                  loading={executionLoading}
                  columns={executionColumns}
                  dataSource={executions}
                  scroll={{ x: 1100 }}
                />
              </Space>
            ),
          },
        ]}
      />

      <Modal
        open={formOpen}
        title={editing ? t('fin.budget.edit') : t('fin.budget.create')}
        onOk={handleSave}
        onCancel={() => setFormOpen(false)}
        destroyOnHidden
        width={600}
      >
        <Form form={form} layout="vertical">
          <Space size="large" wrap>
            <Form.Item
              name="periodCode"
              label={t('fin.budget.period')}
              rules={[{ required: true, message: t('fin.budget.periodRequired') }]}
            >
              <Input
                placeholder="yyyyMM"
                maxLength={6}
                disabled={Boolean(editing)}
                style={{ width: 140 }}
              />
            </Form.Item>
            <Form.Item
              name="accountCode"
              label={t('fin.budget.accountCode')}
              rules={[{ required: true, message: t('fin.budget.accountCodeRequired') }]}
            >
              <Input disabled={Boolean(editing)} style={{ width: 180 }} />
            </Form.Item>
          </Space>
          <Space size="large" wrap>
            <Form.Item
              name="accountName"
              label={t('fin.budget.accountName')}
              rules={[{ required: true, message: t('fin.budget.accountNameRequired') }]}
            >
              <Input style={{ width: 220 }} />
            </Form.Item>
            <Form.Item name="department" label={t('fin.budget.department')}>
              <Input disabled={Boolean(editing)} style={{ width: 180 }} />
            </Form.Item>
          </Space>
          <Form.Item
            name="budgetAmount"
            label={t('fin.budget.amount')}
            rules={[{ required: true, message: t('fin.budget.amountRequired') }]}
          >
            <InputNumber min={0} precision={2} style={{ width: 180 }} />
          </Form.Item>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={2} maxLength={255} />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}
