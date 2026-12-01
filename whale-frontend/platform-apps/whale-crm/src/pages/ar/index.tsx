// 客户应收对账：按客户查看 ERP 应收快照与账龄分桶，支持手动同步当日快照
import { useCallback, useEffect, useState } from 'react';
import {
  Button,
  Card,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Space,
  Table,
  Typography,
  message,
} from 'antd';
import type { TableProps } from 'antd';
import type { Dayjs } from 'dayjs';
import {
  pageArSnapshots,
  syncArSnapshots,
  type ArSnapshotPageQuery,
  type ArSnapshotView,
} from '../../api/commerce';
import { hasPermission } from '../../utils/permission';
import { formatDateTime } from '../../utils/dict';
import { useI18n } from '../../i18n';
import { tt } from '../../i18n/t';

/** 筛选条件 */
interface ArFilterValues {
  keyword?: string;
  customerId?: number | null;
  snapshotDate?: string;
}

/**
 * 读取错误文案。
 *
 * @param error 异常对象
 * @returns 可展示的错误信息
 */
function errorText(error: unknown): string {
  return error instanceof Error ? error.message : tt('common.failed');
}

/**
 * 格式化金额。
 *
 * @param value 后端金额
 * @returns 千分位金额文本
 */
function formatAmount(value?: number | string | null): string {
  if (value === null || value === undefined || value === '') {
    return '-';
  }
  const num = Number(value);
  return Number.isNaN(num)
    ? String(value)
    : num.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** 客户应收对账页 */
export default function ArPage() {
  const { t } = useI18n();
  const [filterForm] = Form.useForm<ArFilterValues>();
  const [rows, setRows] = useState<ArSnapshotView[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [filters, setFilters] = useState<ArSnapshotPageQuery>({});
  const [page, setPage] = useState({ current: 1, size: 10 });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const result = await pageArSnapshots({ ...filters, current: page.current, size: page.size });
      setRows(result.records);
      setTotal(Number(result.total));
    } catch (error) {
      message.error(errorText(error));
    } finally {
      setLoading(false);
    }
  }, [filters, page]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSearch = (values: ArFilterValues) => {
    setFilters({
      keyword: values.keyword || undefined,
      customerId: values.customerId ?? null,
      snapshotDate: values.snapshotDate || undefined,
    });
    setPage((prev) => ({ ...prev, current: 1 }));
  };

  const handleReset = () => {
    filterForm.resetFields();
    setFilters({});
    setPage((prev) => ({ ...prev, current: 1 }));
  };

  const handleSync = async () => {
    setSyncing(true);
    try {
      const result = await syncArSnapshots();
      if (result.message) {
        message.info(result.message);
      } else {
        message.success(
          t('ar.syncDone', {
            synced: result.synced,
            skipped: result.skipped,
            failed: result.failed,
          }),
        );
      }
      void loadData();
    } catch (error) {
      message.error(errorText(error));
    } finally {
      setSyncing(false);
    }
  };

  const columns: TableProps<ArSnapshotView>['columns'] = [
    {
      title: t('ar.customerCode'),
      dataIndex: 'customerCode',
      width: 140,
      fixed: 'left',
      render: (value?: string | null) => value || '-',
    },
    {
      title: t('ar.customerName'),
      dataIndex: 'customerName',
      width: 180,
      render: (value?: string | null) => value || '-',
    },
    {
      title: t('ar.snapshotDate'),
      dataIndex: 'snapshotDate',
      width: 120,
      render: (value?: string | null) => value || '-',
    },
    {
      title: t('ar.currency'),
      dataIndex: 'currency',
      width: 80,
      render: (value?: string | null) => value || '-',
    },
    {
      title: t('ar.openCount'),
      dataIndex: 'receivableCount',
      width: 90,
      align: 'right',
      render: (value?: number | null) => value ?? '-',
    },
    {
      title: t('ar.remaining'),
      dataIndex: 'totalRemaining',
      width: 140,
      align: 'right',
      render: (value?: number | string | null) => formatAmount(value),
    },
    {
      title: t('ar.notDue'),
      dataIndex: 'notDue',
      width: 130,
      align: 'right',
      render: (value?: number | string | null) => formatAmount(value),
    },
    {
      title: t('ar.overdue1To30'),
      dataIndex: 'overdue1To30',
      width: 130,
      align: 'right',
      render: (value?: number | string | null) => formatAmount(value),
    },
    {
      title: t('ar.overdue31To60'),
      dataIndex: 'overdue31To60',
      width: 130,
      align: 'right',
      render: (value?: number | string | null) => formatAmount(value),
    },
    {
      title: t('ar.overdue61To90'),
      dataIndex: 'overdue61To90',
      width: 130,
      align: 'right',
      render: (value?: number | string | null) => formatAmount(value),
    },
    {
      title: t('ar.overdueOver90'),
      dataIndex: 'overdueOver90',
      width: 130,
      align: 'right',
      render: (value?: number | string | null) => formatAmount(value),
    },
    {
      title: t('ar.source'),
      dataIndex: 'source',
      width: 90,
      render: (value?: string | null) => value || '-',
    },
    {
      title: t('ar.lastSync'),
      dataIndex: 'lastSyncAt',
      width: 170,
      render: (value?: string | null) => formatDateTime(value),
    },
  ];

  return (
    <Card
      title={t('ar.title')}
      extra={
        hasPermission('sys:crm:ar:reconcile') && (
          <Button loading={syncing} onClick={() => void handleSync()}>
            {t('ar.syncNow')}
          </Button>
        )
      }
    >
      <Form
        form={filterForm}
        layout="inline"
        onFinish={handleSearch}
        style={{ marginBottom: 16, rowGap: 12 }}
      >
        <Form.Item name="keyword">
          <Input placeholder={t('ar.keywordPlaceholder')} allowClear style={{ width: 200 }} />
        </Form.Item>
        <Form.Item name="customerId">
          <InputNumber
            min={1}
            precision={0}
            placeholder={t('ar.customerIdPlaceholder')}
            style={{ width: 130 }}
          />
        </Form.Item>
        <Form.Item
          name="snapshotDate"
          normalize={(value: Dayjs | null) => value?.format('YYYY-MM-DD') ?? undefined}
        >
          <DatePicker
            placeholder={t('ar.snapshotDatePlaceholder')}
            allowClear
            style={{ width: 180 }}
          />
        </Form.Item>
        <Form.Item>
          <Space>
            <Button type="primary" htmlType="submit">
              {t('common.search')}
            </Button>
            <Button onClick={handleReset}>{t('common.reset')}</Button>
          </Space>
        </Form.Item>
      </Form>
      <Table<ArSnapshotView>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={rows}
        scroll={{ x: 1600 }}
        pagination={{
          current: page.current,
          pageSize: page.size,
          total,
          showSizeChanger: true,
          showTotal: (count) => t('common.total', { count }),
          onChange: (current, size) => setPage({ current, size }),
        }}
      />
      <Typography.Text type="secondary" style={{ display: 'block', marginTop: 12 }}>
        {t('ar.footnote')}
      </Typography.Text>
    </Card>
  );
}
