// ERP 主数据页：科目 / 会计期间 / 客户 / 仓库四个页签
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
  Spin,
  Table,
  Tabs,
  Tag,
  message,
} from 'antd';
import type { TabsProps, TableProps } from 'antd';
import {
  closePeriod,
  pageAccounts,
  pageCustomers,
  pagePeriods,
  pageWarehouses,
  reopenPeriod,
  saveAccount,
  saveCustomer,
  saveWarehouse,
  type ErpAccount,
  type ErpAccountInput,
  type ErpCustomer,
  type ErpCustomerInput,
  type ErpPeriod,
  type ErpWarehouse,
  type ErpWarehouseInput,
} from '../api/masterdata';
import { hasPermission } from '../utils/permission';
import { getCreditUsage, type CreditUsageView } from '../api/scm';
import { useI18n } from '../i18n';
import type { MessageKey } from '../i18n/messages';

/** 金额展示（空值显示占位） */
function amount(value?: number | null): string {
  return value == null ? '-' : Number(value).toFixed(2);
}

/** 科目类型文案键（渲染期 t() 现翻，不冻中文） */
const ACCOUNT_TYPE_LABEL: Record<string, MessageKey> = {
  ASSET: 'md.accountType.ASSET',
  LIABILITY: 'md.accountType.LIABILITY',
  EQUITY: 'md.accountType.EQUITY',
  REVENUE: 'md.accountType.REVENUE',
  EXPENSE: 'md.accountType.EXPENSE',
};

/** 余额方向文案键 */
const DIRECTION_LABEL: Record<string, MessageKey> = {
  DEBIT: 'md.direction.DEBIT',
  CREDIT: 'md.direction.CREDIT',
};

/** 状态标签 */
function StatusTag({ status }: { status: string }) {
  const { t } = useI18n();
  const enabled = status === 'ENABLED' || status === 'OPEN';
  return (
    <Tag color={enabled ? 'green' : 'default'}>
      {status === 'OPEN'
        ? t('md.status.OPEN')
        : status === 'CLOSED'
          ? t('md.status.CLOSED')
          : enabled
            ? t('md.status.ENABLED')
            : t('md.status.DISABLED')}
    </Tag>
  );
}

/** 科目页签 */
function AccountTab() {
  const { t } = useI18n();
  const [data, setData] = useState<ErpAccount[]>([]);
  const [loading, setLoading] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<ErpAccount | null>(null);
  const [version, setVersion] = useState(0);
  const [form] = Form.useForm<Omit<ErpAccountInput, 'id'>>();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageAccounts({ size: 100, keyword });
      setData(page.records);
    } finally {
      setLoading(false);
    }
  }, [keyword]);

  useEffect(() => {
    void load();
  }, [load, version]);

  useEffect(() => {
    if (!open) return;
    if (editing) {
      form.setFieldsValue(editing);
    } else {
      form.resetFields();
    }
  }, [open, editing, form]);

  const handleSave = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    await saveAccount({ ...values, id: editing?.id });
    message.success(t('md.saved'));
    setOpen(false);
    setVersion((value) => value + 1);
  };

  const columns: TableProps<ErpAccount>['columns'] = [
    { title: t('md.account.code'), dataIndex: 'code', key: 'code', width: 110 },
    { title: t('md.account.name'), dataIndex: 'name', key: 'name' },
    {
      title: t('common.type'),
      dataIndex: 'accountType',
      key: 'accountType',
      width: 90,
      render: (value) => {
        const key = ACCOUNT_TYPE_LABEL[String(value)];
        return key ? t(key) : String(value);
      },
    },
    {
      title: t('md.direction'),
      dataIndex: 'direction',
      key: 'direction',
      width: 80,
      render: (value) => {
        const key = DIRECTION_LABEL[String(value)];
        return key ? t(key) : String(value);
      },
    },
    {
      title: t('md.account.leafCol'),
      dataIndex: 'leaf',
      key: 'leaf',
      width: 70,
      render: (value) => (value ? t('common.yes') : t('common.no')),
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 90,
      render: (value) => <StatusTag status={String(value)} />,
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 90,
      render: (_, record) =>
        hasPermission('sys:erp:account:edit') ? (
          <Button
            type="link"
            size="small"
            onClick={() => {
              setEditing(record);
              setOpen(true);
            }}
          >
            {t('common.edit')}
          </Button>
        ) : null,
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space>
        <Input.Search
          allowClear
          placeholder={t('md.searchPlaceholder')}
          style={{ width: 260 }}
          onSearch={(value) => setKeyword(value)}
        />
        {hasPermission('sys:erp:account:add') ? (
          <Button
            type="primary"
            onClick={() => {
              setEditing(null);
              setOpen(true);
            }}
          >
            {t('md.account.create')}
          </Button>
        ) : null}
      </Space>
      <Table<ErpAccount> rowKey="id" loading={loading} columns={columns} dataSource={data} />
      <Modal
        open={open}
        title={editing ? t('md.account.editTitle') : t('md.account.createTitle')}
        onOk={handleSave}
        onCancel={() => setOpen(false)}
        destroyOnHidden
      >
        <Form form={form} layout="vertical" initialValues={{ leaf: true, status: 'ENABLED' }}>
          <Form.Item
            name="code"
            label={t('md.account.code')}
            rules={[{ required: true, message: t('md.account.pleaseInputCode') }]}
          >
            <Input placeholder={t('md.account.exampleCode')} maxLength={32} />
          </Form.Item>
          <Form.Item
            name="name"
            label={t('md.account.name')}
            rules={[{ required: true, message: t('md.account.pleaseInputName') }]}
          >
            <Input placeholder={t('md.account.exampleName')} maxLength={64} />
          </Form.Item>
          <Form.Item
            name="accountType"
            label={t('md.account.typeLabel')}
            rules={[{ required: true, message: t('md.account.pleaseSelectType') }]}
          >
            <Select
              options={Object.entries(ACCOUNT_TYPE_LABEL).map(([value, key]) => ({
                value,
                label: t(key),
              }))}
            />
          </Form.Item>
          <Form.Item
            name="direction"
            label={t('md.direction.balance')}
            rules={[{ required: true, message: t('md.account.pleaseSelectDirection') }]}
          >
            <Select
              options={Object.entries(DIRECTION_LABEL).map(([value, key]) => ({
                value,
                label: t(key),
              }))}
            />
          </Form.Item>
          <Form.Item name="parentCode" label={t('md.account.parentCode')}>
            <Input placeholder={t('md.optional')} maxLength={32} />
          </Form.Item>
          <Form.Item name="leaf" label={t('md.account.leaf')} rules={[{ required: true }]}>
            <Select
              options={[
                { value: true, label: t('md.account.leafYes') },
                { value: false, label: t('md.account.leafNo') },
              ]}
            />
          </Form.Item>
          <Form.Item name="status" label={t('common.status')} rules={[{ required: true }]}>
            <Select
              options={[
                { value: 'ENABLED', label: t('md.status.ENABLED') },
                { value: 'DISABLED', label: t('md.status.DISABLED') },
              ]}
            />
          </Form.Item>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={2} maxLength={255} />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}

/** 会计期间页签 */
function PeriodTab() {
  const { t } = useI18n();
  const [data, setData] = useState<ErpPeriod[]>([]);
  const [loading, setLoading] = useState(false);
  const [version, setVersion] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pagePeriods({ size: 100 });
      setData(page.records);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load, version]);

  const handleClose = async (id: number) => {
    await closePeriod(id);
    message.success(t('md.period.closeSuccess'));
    setVersion((value) => value + 1);
  };

  const handleReopen = async (id: number) => {
    await reopenPeriod(id);
    message.success(t('md.period.reopenSuccess'));
    setVersion((value) => value + 1);
  };

  const columns: TableProps<ErpPeriod>['columns'] = [
    { title: t('md.period.label'), dataIndex: 'periodCode', key: 'periodCode', width: 100 },
    { title: t('common.startDate'), dataIndex: 'startDate', key: 'startDate', width: 120 },
    { title: t('common.endDate'), dataIndex: 'endDate', key: 'endDate', width: 120 },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (value) => <StatusTag status={String(value)} />,
    },
    {
      title: t('md.period.closedAt'),
      dataIndex: 'closedAt',
      key: 'closedAt',
      width: 180,
      render: (value) => (value ? String(value).replace('T', ' ') : '-'),
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 160,
      render: (_, record) => (
        <Space size="small">
          {record.status === 'OPEN' && hasPermission('sys:erp:period:close') ? (
            <Button type="link" size="small" onClick={() => handleClose(record.id)}>
              {t('md.period.close')}
            </Button>
          ) : null}
          {record.status === 'CLOSED' && hasPermission('sys:erp:period:reopen') ? (
            <Button type="link" size="small" danger onClick={() => handleReopen(record.id)}>
              {t('md.period.reopen')}
            </Button>
          ) : null}
        </Space>
      ),
    },
  ];

  return <Table<ErpPeriod> rowKey="id" loading={loading} columns={columns} dataSource={data} />;
}

/** 客户页签 */
function CustomerTab() {
  const { t } = useI18n();
  const [data, setData] = useState<ErpCustomer[]>([]);
  const [loading, setLoading] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<ErpCustomer | null>(null);
  const [version, setVersion] = useState(0);
  const [creditCustomer, setCreditCustomer] = useState<ErpCustomer | null>(null);
  const [creditUsage, setCreditUsage] = useState<CreditUsageView | null>(null);
  const [creditLoading, setCreditLoading] = useState(false);
  const [form] = Form.useForm<Omit<ErpCustomerInput, 'id'>>();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageCustomers({ size: 100, keyword });
      setData(page.records);
    } finally {
      setLoading(false);
    }
  }, [keyword]);

  useEffect(() => {
    void load();
  }, [load, version]);

  useEffect(() => {
    if (!open) return;
    if (editing) {
      form.setFieldsValue(editing);
    } else {
      form.resetFields();
    }
  }, [open, editing, form]);

  const handleSave = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    await saveCustomer({ ...values, id: editing?.id });
    message.success(t('md.saved'));
    setOpen(false);
    setVersion((value) => value + 1);
  };

  const openCredit = async (customer: ErpCustomer) => {
    setCreditCustomer(customer);
    setCreditUsage(null);
    setCreditLoading(true);
    try {
      setCreditUsage(await getCreditUsage(customer.id));
    } finally {
      setCreditLoading(false);
    }
  };

  const columns: TableProps<ErpCustomer>['columns'] = [
    { title: t('common.code'), dataIndex: 'code', key: 'code', width: 110 },
    { title: t('common.name'), dataIndex: 'name', key: 'name' },
    { title: t('md.shortName'), dataIndex: 'shortName', key: 'shortName', width: 120 },
    { title: t('md.contact'), dataIndex: 'contactName', key: 'contactName', width: 100 },
    { title: t('md.contactPhone'), dataIndex: 'contactPhone', key: 'contactPhone', width: 130 },
    {
      title: t('md.creditLimit'),
      dataIndex: 'creditLimit',
      key: 'creditLimit',
      width: 120,
      render: (value) => Number(value ?? 0).toFixed(2),
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 90,
      render: (value) => <StatusTag status={String(value)} />,
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 150,
      render: (_, record) => (
        <Space size="small">
          {hasPermission('sys:erp:customer:edit') ? (
            <Button
              type="link"
              size="small"
              onClick={() => {
                setEditing(record);
                setOpen(true);
              }}
            >
              {t('common.edit')}
            </Button>
          ) : null}
          {hasPermission('sys:erp:credit-usage:view') ? (
            <Button type="link" size="small" onClick={() => void openCredit(record)}>
              {t('md.credit.label')}
            </Button>
          ) : null}
        </Space>
      ),
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space>
        <Input.Search
          allowClear
          placeholder={t('md.searchPlaceholder')}
          style={{ width: 260 }}
          onSearch={(value) => setKeyword(value)}
        />
        {hasPermission('sys:erp:customer:add') ? (
          <Button
            type="primary"
            onClick={() => {
              setEditing(null);
              setOpen(true);
            }}
          >
            {t('md.customer.create')}
          </Button>
        ) : null}
      </Space>
      <Table<ErpCustomer> rowKey="id" loading={loading} columns={columns} dataSource={data} />
      <Modal
        open={open}
        title={editing ? t('md.customer.editTitle') : t('md.customer.createTitle')}
        onOk={handleSave}
        onCancel={() => setOpen(false)}
        destroyOnHidden
      >
        <Form form={form} layout="vertical" initialValues={{ status: 'ENABLED', creditLimit: 0 }}>
          <Form.Item
            name="code"
            label={t('md.customer.code')}
            rules={[{ required: true, message: t('md.customer.pleaseInputCode') }]}
          >
            <Input placeholder={t('md.customer.exampleCode')} maxLength={32} />
          </Form.Item>
          <Form.Item
            name="name"
            label={t('md.customer.name')}
            rules={[{ required: true, message: t('md.customer.pleaseInputName') }]}
          >
            <Input maxLength={128} />
          </Form.Item>
          <Form.Item name="shortName" label={t('md.customer.shortName')}>
            <Input maxLength={64} />
          </Form.Item>
          <Form.Item name="taxNo" label={t('md.taxNo')}>
            <Input maxLength={64} />
          </Form.Item>
          <Form.Item name="contactName" label={t('md.contact')}>
            <Input maxLength={64} />
          </Form.Item>
          <Form.Item name="contactPhone" label={t('md.contactPhone')}>
            <Input maxLength={32} />
          </Form.Item>
          <Form.Item name="creditLimit" label={t('md.creditLimit')}>
            <InputNumber min={0} precision={2} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="status" label={t('common.status')} rules={[{ required: true }]}>
            <Select
              options={[
                { value: 'ENABLED', label: t('md.status.ENABLED') },
                { value: 'DISABLED', label: t('md.status.DISABLED') },
              ]}
            />
          </Form.Item>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={2} maxLength={255} />
          </Form.Item>
        </Form>
      </Modal>
      <Modal
        open={Boolean(creditCustomer)}
        title={t('md.credit.usageTitle', { name: creditCustomer?.name ?? '' })}
        footer={null}
        width={560}
        onCancel={() => setCreditCustomer(null)}
        destroyOnHidden
      >
        <Spin spinning={creditLoading}>
          {creditUsage ? (
            <>
              {creditUsage.exceeded ? (
                <Tag color="red" style={{ marginBottom: 12 }}>
                  {t('md.credit.exceeded')}
                </Tag>
              ) : null}
              <Descriptions
                bordered
                size="small"
                column={2}
                items={[
                  { key: 'customer', label: t('md.customer'), children: creditUsage.customerName },
                  {
                    key: 'limit',
                    label: t('md.creditLimit'),
                    children: creditUsage.unlimited
                      ? t('md.credit.unlimited')
                      : amount(creditUsage.creditLimit),
                  },
                  {
                    key: 'outstanding',
                    label: t('md.credit.outstanding'),
                    children: amount(creditUsage.outstanding),
                  },
                  {
                    key: 'reserved',
                    label: t('md.credit.reserved'),
                    children: amount(creditUsage.reserved),
                  },
                  {
                    key: 'occupied',
                    label: t('md.credit.occupied'),
                    children: amount(creditUsage.occupied),
                  },
                  {
                    key: 'available',
                    label: t('md.credit.available'),
                    children: amount(creditUsage.available),
                  },
                ]}
              />
            </>
          ) : null}
        </Spin>
      </Modal>
    </Space>
  );
}

/** 仓库页签 */
function WarehouseTab() {
  const { t } = useI18n();
  const [data, setData] = useState<ErpWarehouse[]>([]);
  const [loading, setLoading] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<ErpWarehouse | null>(null);
  const [version, setVersion] = useState(0);
  const [form] = Form.useForm<Omit<ErpWarehouseInput, 'id'>>();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageWarehouses({ size: 100, keyword });
      setData(page.records);
    } finally {
      setLoading(false);
    }
  }, [keyword]);

  useEffect(() => {
    void load();
  }, [load, version]);

  useEffect(() => {
    if (!open) return;
    if (editing) {
      form.setFieldsValue(editing);
    } else {
      form.resetFields();
    }
  }, [open, editing, form]);

  const handleSave = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    await saveWarehouse({ ...values, id: editing?.id });
    message.success(t('md.saved'));
    setOpen(false);
    setVersion((value) => value + 1);
  };

  const columns: TableProps<ErpWarehouse>['columns'] = [
    { title: t('common.code'), dataIndex: 'code', key: 'code', width: 120 },
    { title: t('common.name'), dataIndex: 'name', key: 'name' },
    { title: t('common.owner'), dataIndex: 'manager', key: 'manager', width: 110 },
    { title: t('md.address'), dataIndex: 'address', key: 'address' },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 90,
      render: (value) => <StatusTag status={String(value)} />,
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 90,
      render: (_, record) =>
        hasPermission('sys:erp:warehouse:edit') ? (
          <Button
            type="link"
            size="small"
            onClick={() => {
              setEditing(record);
              setOpen(true);
            }}
          >
            {t('common.edit')}
          </Button>
        ) : null,
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space>
        <Input.Search
          allowClear
          placeholder={t('md.searchPlaceholder')}
          style={{ width: 260 }}
          onSearch={(value) => setKeyword(value)}
        />
        {hasPermission('sys:erp:warehouse:add') ? (
          <Button
            type="primary"
            onClick={() => {
              setEditing(null);
              setOpen(true);
            }}
          >
            {t('md.warehouse.create')}
          </Button>
        ) : null}
      </Space>
      <Table<ErpWarehouse> rowKey="id" loading={loading} columns={columns} dataSource={data} />
      <Modal
        open={open}
        title={editing ? t('md.warehouse.editTitle') : t('md.warehouse.createTitle')}
        onOk={handleSave}
        onCancel={() => setOpen(false)}
        destroyOnHidden
      >
        <Form form={form} layout="vertical" initialValues={{ status: 'ENABLED' }}>
          <Form.Item
            name="code"
            label={t('md.warehouse.code')}
            rules={[{ required: true, message: t('md.warehouse.pleaseInputCode') }]}
          >
            <Input placeholder={t('md.warehouse.exampleCode')} maxLength={32} />
          </Form.Item>
          <Form.Item
            name="name"
            label={t('md.warehouse.name')}
            rules={[{ required: true, message: t('md.warehouse.pleaseInputName') }]}
          >
            <Input maxLength={64} />
          </Form.Item>
          <Form.Item name="manager" label={t('common.owner')}>
            <Input maxLength={64} />
          </Form.Item>
          <Form.Item name="address" label={t('md.address')}>
            <Input maxLength={255} />
          </Form.Item>
          <Form.Item name="status" label={t('common.status')} rules={[{ required: true }]}>
            <Select
              options={[
                { value: 'ENABLED', label: t('md.status.ENABLED') },
                { value: 'DISABLED', label: t('md.status.DISABLED') },
              ]}
            />
          </Form.Item>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={2} maxLength={255} />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}

/** 主数据页 */
export default function MasterDataPage() {
  const { t } = useI18n();
  const items: TabsProps['items'] = [
    { key: 'account', label: t('md.tab.account'), children: <AccountTab /> },
    { key: 'period', label: t('md.tab.period'), children: <PeriodTab /> },
    { key: 'customer', label: t('md.tab.customer'), children: <CustomerTab /> },
    { key: 'warehouse', label: t('md.tab.warehouse'), children: <WarehouseTab /> },
  ];

  return <Tabs items={items} />;
}
