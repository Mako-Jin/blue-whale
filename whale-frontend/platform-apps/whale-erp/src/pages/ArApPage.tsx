// ERP 应收应付页：应收台账 / 应付台账 / 账龄分析
import { useCallback, useEffect, useState } from 'react';
import {
  Button,
  DatePicker,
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
import type { TabsProps, TableProps } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import {
  createPayable,
  createReceivable,
  pagePayables,
  pageReceivables,
  payableAging,
  provisionBadDebt,
  receivableAging,
  settlePayable,
  settleReceivable,
  type AgingRow,
  type Payable,
  type Receivable,
  type SettleInput,
} from '../api/finance';
import { pageCustomers, type ErpCustomer } from '../api/masterdata';
import { listErpSuppliers, type ErpSupplier } from '../api/erp';
import { hasPermission } from '../utils/permission';
import { useI18n } from '../i18n';
import type { MessageKey } from '../i18n/messages';

/** 台账状态文案键（渲染期 t() 现翻，不冻中文） */
const STATUS_LABEL: Record<string, MessageKey> = {
  OPEN: 'fin.ledger.status.OPEN',
  PARTIALLY_SETTLED: 'fin.ledger.status.PARTIALLY_SETTLED',
  SETTLED: 'fin.ledger.status.SETTLED',
  WRITTEN_OFF: 'fin.ledger.status.WRITTEN_OFF',
};

/** 状态颜色 */
function ledgerColor(status: string): string {
  if (status === 'SETTLED') return 'green';
  if (status === 'WRITTEN_OFF') return 'red';
  if (status === 'PARTIALLY_SETTLED') return 'orange';
  return 'blue';
}

/** 金额格式化 */
function money(value: number | undefined): string {
  return Number(value ?? 0).toFixed(2);
}

/** 核销目标 */
type SettleTarget =
  | { kind: 'AR'; record: Receivable }
  | { kind: 'AP'; record: Payable }
  | { kind: 'BAD'; record: Receivable };

/** 应收单表单值 */
interface ReceivableFormValues {
  customerId: number;
  docDate: Dayjs;
  dueDate: Dayjs;
  amount: number;
  remark?: string;
}

/** 应付单表单值 */
interface PayableFormValues {
  supplierId: number;
  docDate: Dayjs;
  dueDate: Dayjs;
  amount: number;
  remark?: string;
}

/** 应收页签 */
function ReceivableTab() {
  const { t } = useI18n();
  const [data, setData] = useState<Receivable[]>([]);
  const [loading, setLoading] = useState(false);
  const [version, setVersion] = useState(0);
  const [keyword, setKeyword] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [customers, setCustomers] = useState<ErpCustomer[]>([]);
  const [target, setTarget] = useState<SettleTarget | null>(null);
  const [form] = Form.useForm<ReceivableFormValues>();
  const [settleForm] = Form.useForm<SettleInput>();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageReceivables({ size: 50, keyword });
      setData(page.records);
    } finally {
      setLoading(false);
    }
  }, [keyword]);

  useEffect(() => {
    void load();
  }, [load, version]);

  const openCreate = async () => {
    const page = await pageCustomers({ size: 100 });
    setCustomers(page.records);
    form.resetFields();
    form.setFieldsValue({ docDate: dayjs(), dueDate: dayjs().add(30, 'day') });
    setCreateOpen(true);
  };

  const handleCreate = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    await createReceivable({
      customerId: values.customerId,
      docDate: values.docDate.format('YYYY-MM-DD'),
      dueDate: values.dueDate.format('YYYY-MM-DD'),
      amount: values.amount,
      remark: values.remark,
    });
    message.success(t('fin.ar.created'));
    setCreateOpen(false);
    setVersion((value) => value + 1);
  };

  const handleSettle = async () => {
    if (!target) return;
    const values = await settleForm.validateFields().catch(() => null);
    if (!values) return;
    if (target.kind === 'AR') {
      await settleReceivable(target.record.id, values);
    } else if (target.kind === 'AP') {
      await settlePayable(target.record.id, values);
    } else {
      await provisionBadDebt(target.record.id, values);
    }
    message.success(t('common.success'));
    setTarget(null);
    setVersion((value) => value + 1);
  };

  useEffect(() => {
    if (target) {
      settleForm.resetFields();
      settleForm.setFieldsValue({
        amount: target.record.remainingAmount,
        settleType: target.kind === 'BAD' ? 'OFFSET' : 'BANK',
      });
    }
  }, [target, settleForm]);

  const columns: TableProps<Receivable>['columns'] = [
    { title: t('fin.ar.docNo'), dataIndex: 'docNo', key: 'docNo', width: 160 },
    { title: t('fin.customer'), dataIndex: 'customerName', key: 'customerName' },
    { title: t('fin.docDate'), dataIndex: 'docDate', key: 'docDate', width: 110 },
    { title: t('fin.dueDate'), dataIndex: 'dueDate', key: 'dueDate', width: 110 },
    { title: t('fin.ar.amount'), dataIndex: 'amount', key: 'amount', width: 120, render: money },
    {
      title: t('fin.settledAmount'),
      dataIndex: 'settledAmount',
      key: 'settledAmount',
      width: 120,
      render: money,
    },
    {
      title: t('fin.badDebt'),
      dataIndex: 'badDebtAmount',
      key: 'badDebtAmount',
      width: 110,
      render: money,
    },
    {
      title: t('fin.remainingAmount'),
      dataIndex: 'remainingAmount',
      key: 'remainingAmount',
      width: 120,
      render: money,
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 110,
      render: (value) => {
        const key = STATUS_LABEL[String(value)];
        return <Tag color={ledgerColor(String(value))}>{key ? t(key) : String(value)}</Tag>;
      },
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 170,
      render: (_, record) => (
        <Space size="small">
          {record.status !== 'SETTLED' &&
          record.status !== 'WRITTEN_OFF' &&
          hasPermission('sys:erp:receivable:settle') ? (
            <Button type="link" size="small" onClick={() => setTarget({ kind: 'AR', record })}>
              {t('fin.settle')}
            </Button>
          ) : null}
          {record.status !== 'SETTLED' &&
          record.status !== 'WRITTEN_OFF' &&
          hasPermission('sys:erp:receivable:bad-debt') ? (
            <Button
              type="link"
              size="small"
              danger
              onClick={() => setTarget({ kind: 'BAD', record })}
            >
              {t('fin.badDebt')}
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
          placeholder={t('fin.ar.searchPlaceholder')}
          style={{ width: 240 }}
          onSearch={(value) => setKeyword(value)}
        />
        {hasPermission('sys:erp:receivable:add') ? (
          <Button type="primary" onClick={openCreate}>
            {t('fin.ar.create')}
          </Button>
        ) : null}
      </Space>
      <Table<Receivable> rowKey="id" loading={loading} columns={columns} dataSource={data} />
      <Modal
        open={createOpen}
        title={t('fin.ar.create')}
        onOk={handleCreate}
        onCancel={() => setCreateOpen(false)}
        destroyOnHidden
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="customerId"
            label={t('fin.customer')}
            rules={[{ required: true, message: t('fin.pleaseSelectCustomer') }]}
          >
            <Select
              showSearch
              optionFilterProp="label"
              options={customers.map((item) => ({
                value: item.id,
                label: `${item.code} ${item.name}`,
              }))}
            />
          </Form.Item>
          <Space size="large">
            <Form.Item name="docDate" label={t('fin.docDate')} rules={[{ required: true }]}>
              <DatePicker />
            </Form.Item>
            <Form.Item name="dueDate" label={t('fin.dueDate')} rules={[{ required: true }]}>
              <DatePicker />
            </Form.Item>
          </Space>
          <Form.Item
            name="amount"
            label={t('fin.ar.amount')}
            rules={[{ required: true, message: t('fin.pleaseEnterAmount') }]}
          >
            <InputNumber min={0.01} precision={2} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={2} maxLength={255} />
          </Form.Item>
        </Form>
      </Modal>
      <Modal
        open={target !== null}
        title={target?.kind === 'BAD' ? t('fin.settleTitleBad') : t('fin.settleTitleAr')}
        onOk={handleSettle}
        onCancel={() => setTarget(null)}
        destroyOnHidden
      >
        <Form form={settleForm} layout="vertical">
          <Form.Item
            name="amount"
            label={t('common.amount')}
            rules={[{ required: true, message: t('fin.pleaseEnterAmount') }]}
          >
            <InputNumber min={0.01} precision={2} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="settleType" label={t('fin.method')}>
            <Select
              disabled={target?.kind === 'BAD'}
              options={[
                { value: 'BANK', label: t('fin.settleType.BANK') },
                { value: 'CASH', label: t('fin.settleType.CASH') },
                { value: 'OFFSET', label: t('fin.settleType.OFFSET') },
              ]}
            />
          </Form.Item>
          <Form.Item name="referenceNo" label={t('fin.referenceNo')}>
            <Input maxLength={64} />
          </Form.Item>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={2} maxLength={255} />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}

/** 应付页签 */
function PayableTab() {
  const { t } = useI18n();
  const [data, setData] = useState<Payable[]>([]);
  const [loading, setLoading] = useState(false);
  const [version, setVersion] = useState(0);
  const [keyword, setKeyword] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [suppliers, setSuppliers] = useState<ErpSupplier[]>([]);
  const [target, setTarget] = useState<Payable | null>(null);
  const [form] = Form.useForm<PayableFormValues>();
  const [settleForm] = Form.useForm<SettleInput>();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pagePayables({ size: 50, keyword });
      setData(page.records);
    } finally {
      setLoading(false);
    }
  }, [keyword]);

  useEffect(() => {
    void load();
  }, [load, version]);

  const openCreate = async () => {
    setSuppliers(await listErpSuppliers());
    form.resetFields();
    form.setFieldsValue({ docDate: dayjs(), dueDate: dayjs().add(30, 'day') });
    setCreateOpen(true);
  };

  const handleCreate = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    const supplier = suppliers.find((item) => Number(item.id) === values.supplierId);
    await createPayable({
      supplierId: values.supplierId,
      supplierName: supplier?.name,
      docDate: values.docDate.format('YYYY-MM-DD'),
      dueDate: values.dueDate.format('YYYY-MM-DD'),
      amount: values.amount,
      remark: values.remark,
    });
    message.success(t('fin.ap.created'));
    setCreateOpen(false);
    setVersion((value) => value + 1);
  };

  const handleSettle = async () => {
    if (!target) return;
    const values = await settleForm.validateFields().catch(() => null);
    if (!values) return;
    await settlePayable(target.id, values);
    message.success(t('fin.ap.settled'));
    setTarget(null);
    setVersion((value) => value + 1);
  };

  useEffect(() => {
    if (target) {
      settleForm.resetFields();
      settleForm.setFieldsValue({ amount: target.remainingAmount, settleType: 'BANK' });
    }
  }, [target, settleForm]);

  const columns: TableProps<Payable>['columns'] = [
    { title: t('fin.ap.docNo'), dataIndex: 'docNo', key: 'docNo', width: 160 },
    { title: t('fin.supplier'), dataIndex: 'supplierName', key: 'supplierName' },
    { title: t('fin.docDate'), dataIndex: 'docDate', key: 'docDate', width: 110 },
    { title: t('fin.dueDate'), dataIndex: 'dueDate', key: 'dueDate', width: 110 },
    { title: t('fin.ap.amount'), dataIndex: 'amount', key: 'amount', width: 120, render: money },
    {
      title: t('fin.settledAmount'),
      dataIndex: 'settledAmount',
      key: 'settledAmount',
      width: 120,
      render: money,
    },
    {
      title: t('fin.remainingAmount'),
      dataIndex: 'remainingAmount',
      key: 'remainingAmount',
      width: 120,
      render: money,
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 110,
      render: (value) => {
        const key = STATUS_LABEL[String(value)];
        return <Tag color={ledgerColor(String(value))}>{key ? t(key) : String(value)}</Tag>;
      },
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 110,
      render: (_, record) =>
        record.status !== 'SETTLED' && hasPermission('sys:erp:payable:settle') ? (
          <Button type="link" size="small" onClick={() => setTarget(record)}>
            {t('fin.ap.settle')}
          </Button>
        ) : null,
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space>
        <Input.Search
          allowClear
          placeholder={t('fin.ap.searchPlaceholder')}
          style={{ width: 240 }}
          onSearch={(value) => setKeyword(value)}
        />
        {hasPermission('sys:erp:payable:add') ? (
          <Button type="primary" onClick={openCreate}>
            {t('fin.ap.create')}
          </Button>
        ) : null}
      </Space>
      <Table<Payable> rowKey="id" loading={loading} columns={columns} dataSource={data} />
      <Modal
        open={createOpen}
        title={t('fin.ap.create')}
        onOk={handleCreate}
        onCancel={() => setCreateOpen(false)}
        destroyOnHidden
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="supplierId"
            label={t('fin.supplier')}
            rules={[{ required: true, message: t('fin.pleaseSelectSupplier') }]}
          >
            <Select
              showSearch
              optionFilterProp="label"
              options={suppliers.map((item) => ({
                value: Number(item.id),
                label: `${item.code} ${item.name}`,
              }))}
            />
          </Form.Item>
          <Space size="large">
            <Form.Item name="docDate" label={t('fin.docDate')} rules={[{ required: true }]}>
              <DatePicker />
            </Form.Item>
            <Form.Item name="dueDate" label={t('fin.dueDate')} rules={[{ required: true }]}>
              <DatePicker />
            </Form.Item>
          </Space>
          <Form.Item
            name="amount"
            label={t('fin.ap.amount')}
            rules={[{ required: true, message: t('fin.pleaseEnterAmount') }]}
          >
            <InputNumber min={0.01} precision={2} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={2} maxLength={255} />
          </Form.Item>
        </Form>
      </Modal>
      <Modal
        open={target !== null}
        title={t('fin.ap.settleTitle')}
        onOk={handleSettle}
        onCancel={() => setTarget(null)}
        destroyOnHidden
      >
        <Form form={settleForm} layout="vertical">
          <Form.Item
            name="amount"
            label={t('fin.paymentAmount')}
            rules={[{ required: true, message: t('fin.pleaseEnterAmount') }]}
          >
            <InputNumber min={0.01} precision={2} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="settleType" label={t('fin.method')}>
            <Select
              options={[
                { value: 'BANK', label: t('fin.settleType.BANK') },
                { value: 'CASH', label: t('fin.settleType.CASH') },
                { value: 'OFFSET', label: t('fin.settleType.OFFSET') },
              ]}
            />
          </Form.Item>
          <Form.Item name="referenceNo" label={t('fin.referenceNo')}>
            <Input maxLength={64} />
          </Form.Item>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={2} maxLength={255} />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}

/** 账龄页签 */
function AgingTab() {
  const { t } = useI18n();
  const [dimension, setDimension] = useState<'AR' | 'AP'>('AR');
  const [data, setData] = useState<AgingRow[]>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(dimension === 'AR' ? await receivableAging() : await payableAging());
    } finally {
      setLoading(false);
    }
  }, [dimension]);

  useEffect(() => {
    void load();
  }, [load]);

  const columns: TableProps<AgingRow>['columns'] = [
    { title: t('fin.partyName'), dataIndex: 'partyName', key: 'partyName' },
    {
      title: t('fin.remainingAmount'),
      dataIndex: 'total',
      key: 'total',
      width: 120,
      render: money,
    },
    {
      title: t('fin.aging.notDue'),
      dataIndex: 'notDue',
      key: 'notDue',
      width: 110,
      render: money,
    },
    {
      title: t('fin.aging.days1To30'),
      dataIndex: 'overdue1To30',
      key: 'overdue1To30',
      width: 110,
      render: money,
    },
    {
      title: t('fin.aging.days31To60'),
      dataIndex: 'overdue31To60',
      key: 'overdue31To60',
      width: 110,
      render: money,
    },
    {
      title: t('fin.aging.days61To90'),
      dataIndex: 'overdue61To90',
      key: 'overdue61To90',
      width: 110,
      render: money,
    },
    {
      title: t('fin.aging.over90'),
      dataIndex: 'overdueOver90',
      key: 'overdueOver90',
      width: 120,
      render: money,
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Select
        value={dimension}
        style={{ width: 160 }}
        onChange={(value) => setDimension(value)}
        options={[
          { value: 'AR', label: t('fin.aging.ar') },
          { value: 'AP', label: t('fin.aging.ap') },
        ]}
      />
      <Table<AgingRow> rowKey="partyId" loading={loading} columns={columns} dataSource={data} />
    </Space>
  );
}

/** 应收应付页 */
export default function ArApPage() {
  const { t } = useI18n();
  const items: TabsProps['items'] = [
    { key: 'receivable', label: t('fin.ar.tab'), children: <ReceivableTab /> },
    { key: 'payable', label: t('fin.ap.tab'), children: <PayableTab /> },
    { key: 'aging', label: t('fin.aging.tab'), children: <AgingTab /> },
  ];

  return <Tabs items={items} />;
}
