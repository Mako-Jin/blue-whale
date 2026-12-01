// OA 报销台账页：全量报销单查询、详情查看、撤销与 ERP 推送重试
import { useCallback, useEffect, useState } from 'react';
import {
  App,
  Button,
  DatePicker,
  Descriptions,
  Drawer,
  Input,
  InputNumber,
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
} from 'antd';
import type { TableProps } from 'antd';
import type { Dayjs } from 'dayjs';
import {
  getExpense,
  listCategories,
  pageExpenses,
  retryExpensePush,
  updateExpenseStatus,
  type OaExpense,
  type OaExpenseCategory,
  type OaExpensePushStatus,
  type OaExpenseStatus,
} from '../../api/expense';
import { hasPermission } from '../../utils/permission';
import { useI18n } from '../../i18n';
import type { MessageKey } from '../../i18n/messages';
import { tt } from '../../i18n/t';

/** 报销状态文案 */
const STATUS_META: Record<OaExpenseStatus, { labelKey: MessageKey; color: string }> = {
  PENDING: { labelKey: 'dict.status.PENDING', color: 'processing' },
  APPROVED: { labelKey: 'dict.status.APPROVED', color: 'success' },
  REJECTED: { labelKey: 'dict.status.REJECTED', color: 'error' },
  CANCELLED: { labelKey: 'dict.status.CANCELLED', color: 'default' },
};

/** ERP 推送状态文案 */
const PUSH_META: Record<OaExpensePushStatus, { labelKey: MessageKey; color: string }> = {
  NONE: { labelKey: 'dict.push.NONE', color: 'default' },
  PENDING: { labelKey: 'dict.push.PENDING', color: 'processing' },
  SENT: { labelKey: 'dict.push.PUSHED', color: 'success' },
  FAILED: { labelKey: 'dict.push.FAILED', color: 'error' },
};

export default function ExpenseLedgerPage() {
  const { message } = App.useApp();
  const { t } = useI18n();
  const [data, setData] = useState<OaExpense[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [size, setSize] = useState(10);
  const [loading, setLoading] = useState(false);
  const [code, setCode] = useState('');
  const [applicantId, setApplicantId] = useState<number | undefined>();
  const [status, setStatus] = useState<OaExpenseStatus | ''>('');
  const [pushStatus, setPushStatus] = useState<OaExpensePushStatus | ''>('');
  const [dateRange, setDateRange] = useState<[Dayjs, Dayjs] | null>(null);
  const [categories, setCategories] = useState<OaExpenseCategory[]>([]);
  const [detail, setDetail] = useState<OaExpense | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  const canPush = hasPermission('sys:oa:expense:push');
  const canEdit = hasPermission('sys:oa:expense:edit');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageExpenses({
        current,
        size,
        code: code.trim() || undefined,
        applicantId,
        status,
        erpPushStatus: pushStatus,
        dateFrom: dateRange?.[0].format('YYYY-MM-DD'),
        dateTo: dateRange?.[1].format('YYYY-MM-DD'),
      });
      setData(page.records);
      setTotal(page.total);
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('expense.ledger.queryFailed'));
      setData([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [current, size, code, applicantId, status, pushStatus, dateRange, message]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    listCategories()
      .then(setCategories)
      .catch(() => setCategories([]));
  }, []);

  const openDetail = async (record: OaExpense) => {
    try {
      const entity = await getExpense(record.id);
      setDetail(entity);
      setDetailOpen(true);
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('expense.apply.detailLoadFailed'));
    }
  };

  const handleCancel = async (record: OaExpense) => {
    try {
      await updateExpenseStatus(record.id, 'CANCELLED');
      message.success(t('expense.ledger.cancelled'));
      await load();
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('expense.ledger.cancelFailed'));
    }
  };

  const handleRetryPush = async (record: OaExpense) => {
    try {
      await retryExpensePush(record.id);
      message.success(t('expense.ledger.pushSuccess'));
      await load();
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('expense.ledger.pushFailed'));
    }
  };

  const categoryName = (value: string) =>
    categories.find((item) => item.code === value)?.name ?? value;

  const columns: TableProps<OaExpense>['columns'] = [
    { title: t('expense.code'), dataIndex: 'code', key: 'code', width: 170 },
    { title: t('common.applicant'), dataIndex: 'applicant', key: 'applicant', width: 110 },
    { title: t('expense.title'), dataIndex: 'title', key: 'title', ellipsis: true },
    {
      title: t('expense.category'),
      dataIndex: 'categoryCode',
      key: 'categoryCode',
      width: 130,
      render: (value: string) => categoryName(value),
    },
    {
      title: t('expense.total'),
      dataIndex: 'totalAmount',
      key: 'totalAmount',
      width: 120,
      align: 'right',
      render: (value: number) => Number(value ?? 0).toFixed(2),
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (value: OaExpenseStatus) => {
        const meta = STATUS_META[value] ?? { labelKey: value as MessageKey, color: 'default' };
        return <Tag color={meta.color}>{t(meta.labelKey)}</Tag>;
      },
    },
    {
      title: t('expense.ledger.erpPush'),
      dataIndex: 'erpPushStatus',
      key: 'erpPushStatus',
      width: 110,
      render: (value: OaExpensePushStatus) => {
        const meta = PUSH_META[value] ?? { labelKey: value as MessageKey, color: 'default' };
        return <Tag color={meta.color}>{t(meta.labelKey)}</Tag>;
      },
    },
    {
      title: t('expense.ledger.erpPayableNo'),
      dataIndex: 'erpPayableNo',
      key: 'erpPayableNo',
      width: 170,
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 200,
      render: (_value, record) => (
        <Space size={4}>
          <Button type="link" size="small" onClick={() => void openDetail(record)}>
            {t('common.detail')}
          </Button>
          {record.status === 'PENDING' && canEdit ? (
            <Popconfirm
              title={t('expense.ledger.confirmCancel')}
              onConfirm={() => void handleCancel(record)}
            >
              <Button type="link" size="small" danger>
                {t('expense.ledger.cancel')}
              </Button>
            </Popconfirm>
          ) : null}
          {record.status === 'APPROVED' && record.erpPushStatus !== 'SENT' && canPush ? (
            <Button type="link" size="small" onClick={() => void handleRetryPush(record)}>
              {t('expense.ledger.retryPush')}
            </Button>
          ) : null}
        </Space>
      ),
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Input
          allowClear
          placeholder={t('expense.code')}
          style={{ width: 180 }}
          value={code}
          onChange={(event) => {
            setCode(event.target.value);
            setCurrent(1);
          }}
        />
        <InputNumber
          min={1}
          precision={0}
          placeholder={t('expense.applicantId')}
          style={{ width: 130 }}
          value={applicantId}
          onChange={(value) => {
            setApplicantId(value ?? undefined);
            setCurrent(1);
          }}
        />
        <Select
          allowClear
          placeholder={t('common.status')}
          style={{ width: 120 }}
          value={status || undefined}
          options={Object.entries(STATUS_META).map(([value, meta]) => ({
            label: t(meta.labelKey),
            value,
          }))}
          onChange={(value) => {
            setStatus((value as OaExpenseStatus) ?? '');
            setCurrent(1);
          }}
        />
        <Select
          allowClear
          placeholder={t('expense.ledger.erpPush')}
          style={{ width: 130 }}
          value={pushStatus || undefined}
          options={Object.entries(PUSH_META).map(([value, meta]) => ({
            label: t(meta.labelKey),
            value,
          }))}
          onChange={(value) => {
            setPushStatus((value as OaExpensePushStatus) ?? '');
            setCurrent(1);
          }}
        />
        <DatePicker.RangePicker
          value={dateRange}
          onChange={(value) => {
            setDateRange(value as [Dayjs, Dayjs] | null);
            setCurrent(1);
          }}
        />
        <Button onClick={() => void load()}>{t('common.refresh')}</Button>
      </Space>
      <Table<OaExpense>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={data}
        scroll={{ x: 1400 }}
        pagination={{
          current,
          pageSize: size,
          total,
          showSizeChanger: true,
          onChange: (page, pageSize) => {
            setCurrent(page);
            setSize(pageSize);
          },
        }}
      />
      <Drawer
        open={detailOpen}
        width={720}
        title={t('expense.ledger.detailTitle')}
        onClose={() => setDetailOpen(false)}
        destroyOnClose
      >
        {detail ? (
          <Space direction="vertical" size="middle" style={{ width: '100%' }}>
            <Descriptions column={2} bordered size="small">
              <Descriptions.Item label={t('expense.code')}>{detail.code}</Descriptions.Item>
              <Descriptions.Item label={t('common.applicant')}>
                {detail.applicant}
              </Descriptions.Item>
              <Descriptions.Item label={t('expense.title')} span={2}>
                {detail.title}
              </Descriptions.Item>
              <Descriptions.Item label={t('expense.category')}>
                {categoryName(detail.categoryCode)}
              </Descriptions.Item>
              <Descriptions.Item label={t('expense.total')}>
                {Number(detail.totalAmount ?? 0).toFixed(2)}
              </Descriptions.Item>
              <Descriptions.Item label={t('common.status')}>
                {STATUS_META[detail.status]
                  ? t(STATUS_META[detail.status].labelKey)
                  : detail.status}
              </Descriptions.Item>
              <Descriptions.Item label={t('expense.ledger.erpPush')}>
                {PUSH_META[detail.erpPushStatus]
                  ? t(PUSH_META[detail.erpPushStatus].labelKey)
                  : detail.erpPushStatus}
              </Descriptions.Item>
              <Descriptions.Item label={t('expense.ledger.erpPayableNo')} span={2}>
                {detail.erpPayableNo ?? '-'}
              </Descriptions.Item>
            </Descriptions>
            <Table
              size="small"
              rowKey={(record) => record.id ?? record.lineNo ?? record.categoryCode}
              pagination={false}
              dataSource={detail.items ?? []}
              columns={[
                { title: t('expense.ledger.lineNo'), dataIndex: 'lineNo', width: 70 },
                {
                  title: t('expense.category'),
                  dataIndex: 'categoryCode',
                  render: (value: string) => categoryName(value),
                },
                { title: t('common.date'), dataIndex: 'expenseDate', width: 110 },
                { title: t('common.amount'), dataIndex: 'amount', width: 100, align: 'right' },
                { title: t('common.description'), dataIndex: 'description', ellipsis: true },
              ]}
            />
            <Table
              size="small"
              rowKey={(record) => record.id ?? record.invoiceNo}
              pagination={false}
              dataSource={detail.invoices ?? []}
              columns={[
                { title: t('expense.apply.invoiceCode'), dataIndex: 'invoiceCode', width: 130 },
                { title: t('expense.apply.invoiceNo'), dataIndex: 'invoiceNo', width: 160 },
                { title: t('expense.apply.invoiceDate'), dataIndex: 'invoiceDate', width: 110 },
                { title: t('common.amount'), dataIndex: 'amount', width: 100, align: 'right' },
              ]}
            />
          </Space>
        ) : null}
      </Drawer>
    </Space>
  );
}
