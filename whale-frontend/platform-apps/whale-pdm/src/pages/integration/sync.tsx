// 集成同步运维：查看各通道同步日志，失败记录可重试
import { useCallback, useEffect, useState } from 'react';
import { Button, Card, Input, Select, Space, Table, Tag, Typography, message } from 'antd';
import type { TableProps } from 'antd';
import {
  pageSyncLogs,
  retrySync,
  type SyncChannel,
  type SyncLog,
  type SyncStatus,
} from '../../api/integration';
import { hasPermission } from '../../utils/permission';
import { useI18n } from '../../i18n';
import type { MessageKey } from '../../i18n/messages';
import { tt } from '../../i18n/t';

/** 通道选项 */
const CHANNEL_OPTIONS: { label: string; value: SyncChannel }[] = [
  { label: 'CAD', value: 'CAD' },
  { label: 'ERP', value: 'ERP' },
  { label: 'MES', value: 'MES' },
  { label: 'OA', value: 'OA' },
];

/** 状态 → 颜色 + 词条键（模块级只存键，渲染期现翻） */
const STATUS_META: Record<SyncStatus, { labelKey: MessageKey; color: string }> = {
  SUCCESS: { labelKey: 'int.success', color: 'green' },
  FAILED: { labelKey: 'int.failed', color: 'red' },
};

/** 支持手动重试的动作 */
const RETRYABLE_ACTIONS = new Set(['PART_UPSERT', 'ROUTE_PUSH', 'BOM_NOTIFY']);

const { Text } = Typography;

export default function SyncCenter() {
  const { t } = useI18n();
  const statusOptions = (Object.keys(STATUS_META) as SyncStatus[]).map((value) => ({
    value,
    label: t(STATUS_META[value].labelKey),
  }));
  const [logs, setLogs] = useState<SyncLog[]>([]);
  const [loading, setLoading] = useState(false);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [size, setSize] = useState(20);
  const [channel, setChannel] = useState<SyncChannel | undefined>();
  const [status, setStatus] = useState<SyncStatus | undefined>();
  const [bizNo, setBizNo] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageSyncLogs({
        current,
        size,
        channel,
        status,
        bizNo: bizNo || undefined,
      });
      setLogs(page.records);
      setTotal(Number(page.total));
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('int.syncLoadFailed'));
    } finally {
      setLoading(false);
    }
  }, [bizNo, channel, current, size, status]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleRetry = async (log: SyncLog) => {
    try {
      await retrySync(log.id);
      message.success(t('int.retried'));
      await load();
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('int.retryFailed'));
    }
  };

  const columns: TableProps<SyncLog>['columns'] = [
    { title: t('int.channel'), dataIndex: 'channel', width: 80 },
    { title: t('int.action'), dataIndex: 'action', width: 150 },
    {
      title: t('int.bizNo'),
      dataIndex: 'bizNo',
      width: 180,
      render: (value?: string, record?: SyncLog) => value || `#${record?.bizId ?? '-'}`,
    },
    {
      title: t('int.version'),
      dataIndex: 'versionNo',
      width: 90,
      render: (value?: string) => value || '-',
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      width: 90,
      render: (value: SyncStatus) => {
        const meta = STATUS_META[value];
        return (
          <Tag color={meta?.color ?? 'default'}>{meta ? t(meta.labelKey) : value}</Tag>
        );
      },
    },
    { title: t('int.retry'), dataIndex: 'retryCount', width: 70 },
    {
      title: t('int.lastError'),
      dataIndex: 'lastError',
      render: (value?: string) =>
        value ? (
          <Text type="danger" ellipsis={{ tooltip: value }}>
            {value}
          </Text>
        ) : (
          '-'
        ),
    },
    {
      title: t('int.finishedAt'),
      dataIndex: 'finishedAt',
      width: 170,
      render: (value?: string) => value || '-',
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 90,
      render: (_, record) =>
        record.status === 'FAILED' &&
        RETRYABLE_ACTIONS.has(record.action) &&
        hasPermission('sys:pdm:int:sync:retry') ? (
          <Button type="link" size="small" onClick={() => void handleRetry(record)}>
            {t('int.retry')}
          </Button>
        ) : (
          '-'
        ),
    },
  ];

  return (
    <Card title={t('int.syncTitle')}>
      <Space wrap style={{ marginBottom: 16 }}>
        <Select
          allowClear
          placeholder={t('int.channel')}
          style={{ width: 120 }}
          options={CHANNEL_OPTIONS}
          value={channel}
          onChange={(value) => {
            setChannel(value);
            setCurrent(1);
          }}
        />
        <Select
          allowClear
          placeholder={t('common.status')}
          style={{ width: 120 }}
          options={statusOptions}
          value={status}
          onChange={(value) => {
            setStatus(value);
            setCurrent(1);
          }}
        />
        <Input
          allowClear
          placeholder={t('int.bizNo')}
          style={{ width: 200 }}
          value={bizNo}
          onChange={(event) => {
            setBizNo(event.target.value);
            setCurrent(1);
          }}
        />
        <Button onClick={() => void load()}>{t('common.refresh')}</Button>
      </Space>
      <Table<SyncLog>
        rowKey="id"
        size="small"
        loading={loading}
        columns={columns}
        dataSource={logs}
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
    </Card>
  );
}
