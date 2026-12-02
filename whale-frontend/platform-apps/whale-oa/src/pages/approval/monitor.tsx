// 审批流程监控：只读查看全部流程实例与任务轨迹（需 sys:oa:approval:monitor）

import { useCallback, useEffect, useState } from 'react';
import { Button, Card, Empty, Input, Select, Space, Table, Tag, message } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import ApprovalDetailDrawer from './detail';
import { pageMonitor } from '../../api/approval';
import type { ApprovalInstanceRow } from '../../api/approval';
import { useI18n } from '../../i18n';
import { tt } from '../../i18n/t';
import { enumOptions, INSTANCE_STATUS_LABEL_KEYS, labelOf } from '../../utils/dict';

/** 时间展示 */
function formatTime(value?: string): string {
  return value ? value.replace('T', ' ').slice(0, 19) : '-';
}

export default function ApprovalMonitor() {
  const { t } = useI18n();
  const [records, setRecords] = useState<ApprovalInstanceRow[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [size, setSize] = useState(10);
  const [keyword, setKeyword] = useState('');
  const [status, setStatus] = useState<number | undefined>();
  const [definitionCode, setDefinitionCode] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [detailId, setDetailId] = useState<number | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await pageMonitor({
        current,
        size,
        keyword: keyword.trim() || undefined,
        status,
        definitionCode: definitionCode.trim() || undefined,
      });
      setRecords(result.records);
      setTotal(result.total);
    } catch (err) {
      message.error(err instanceof Error ? err.message : tt('approval.monitor.loadFailed'));
    } finally {
      setLoading(false);
    }
  }, [current, definitionCode, keyword, size, status]);

  useEffect(() => {
    void load();
  }, [load]);

  const columns: ColumnsType<ApprovalInstanceRow> = [
    {
      title: t('approval.monitor.col.instanceId'),
      dataIndex: 'workflowInstanceId',
      width: 110,
    },
    {
      title: t('common.title'),
      dataIndex: 'title',
      ellipsis: true,
      render: (value: string | undefined) => value || '-',
    },
    {
      title: t('approval.definition'),
      dataIndex: 'definitionCode',
      width: 150,
      render: (value: string | undefined) => value || '-',
    },
    {
      title: t('approval.initiator'),
      dataIndex: 'initiator',
      width: 110,
      render: (value: string | undefined) => value || '-',
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      width: 95,
      render: (value: number | undefined, row) => (
        <Tag
          color={
            value === 1 ? 'success' : value === 2 ? 'error' : value === 3 ? 'default' : 'processing'
          }
        >
          {row.statusName ??
            (value === undefined ? '-' : labelOf(INSTANCE_STATUS_LABEL_KEYS, value, t))}
        </Tag>
      ),
    },
    {
      title: t('approval.node.current'),
      dataIndex: 'currentNodeKey',
      width: 130,
      render: (value: string | undefined) => value || '-',
    },
    {
      title: t('approval.startTime'),
      dataIndex: 'createTime',
      width: 170,
      render: (value: string | undefined) => formatTime(value),
    },
    {
      title: t('common.actions'),
      key: 'actions',
      width: 80,
      render: (_, row) => (
        <Button
          type="link"
          onClick={() => {
            setDetailId(row.workflowInstanceId);
            setDetailOpen(true);
          }}
        >
          {t('common.view')}
        </Button>
      ),
    },
  ];

  return (
    <Card
      title={t('approval.monitor.title')}
      extra={
        <Space>
          <Input.Search
            allowClear
            placeholder={t('approval.searchPlaceholder')}
            style={{ width: 220 }}
            onSearch={(value) => {
              setKeyword(value);
              setCurrent(1);
            }}
          />
          <Select
            allowClear
            placeholder={t('approval.monitor.statusPlaceholder')}
            style={{ width: 130 }}
            value={status}
            onChange={(value) => {
              setStatus(value);
              setCurrent(1);
            }}
            options={enumOptions(INSTANCE_STATUS_LABEL_KEYS, t).map((option) => ({
              value: Number(option.value),
              label: option.label,
            }))}
          />
          <Input
            allowClear
            placeholder={t('approval.monitor.definitionCodePlaceholder')}
            style={{ width: 170 }}
            value={definitionCode}
            onChange={(event) => {
              setDefinitionCode(event.target.value);
              setCurrent(1);
            }}
          />
          <Button onClick={() => void load()}>{t('common.refresh')}</Button>
        </Space>
      }
    >
      <Table<ApprovalInstanceRow>
        rowKey="workflowInstanceId"
        loading={loading}
        columns={columns}
        dataSource={records}
        scroll={{ x: 'max-content' }}
        locale={{
          emptyText: (
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('approval.monitor.empty')} />
          ),
        }}
        pagination={{
          current,
          pageSize: size,
          total,
          showSizeChanger: true,
          showTotal: (count) => t('common.total', { count }),
          onChange: (page, pageSize) => {
            setCurrent(page);
            setSize(pageSize);
          },
        }}
      />
      <ApprovalDetailDrawer
        workflowInstanceId={detailId}
        open={detailOpen}
        monitor
        onClose={() => setDetailOpen(false)}
      />
    </Card>
  );
}
