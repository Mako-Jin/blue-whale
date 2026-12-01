// OA 公文 - 归档管理：归档映射查询与失败重试
import { useCallback, useEffect, useState } from 'react';
import { App, Button, Input, Popconfirm, Select, Space, Table, Tag } from 'antd';
import type { TableProps } from 'antd';
import {
  pageArchiveRefs,
  retryArchiveRef,
  type OaArchiveStatus,
  type OaDocArchiveRef,
  type OaDocType,
} from '../../api/document';
import { hasPermission } from '../../utils/permission';
import { useI18n } from '../../i18n';
import type { MessageKey } from '../../i18n/messages';
import { tt } from '../../i18n/t';

/** 归档状态文案 */
const STATUS_META: Record<OaArchiveStatus, { labelKey: MessageKey; color: string }> = {
  PENDING: { labelKey: 'dict.push.PENDING', color: 'processing' },
  ARCHIVED: { labelKey: 'dict.status.ARCHIVED', color: 'success' },
  FAILED: { labelKey: 'dict.push.FAILED', color: 'error' },
};

/** 单据类型选项 */
const DOC_TYPE_OPTIONS: { value: string; labelKey: MessageKey }[] = [
  { value: 'OUTGOING', labelKey: 'dict.docDirection.OUTGOING' },
  { value: 'INCOMING', labelKey: 'dict.docDirection.INCOMING' },
];

/** 时间展示 */
function timeText(value?: string): string {
  return value ? value.replace('T', ' ').slice(0, 16) : '-';
}

/** 单据类型展示 */
function docTypeText(value?: string): string {
  const item = DOC_TYPE_OPTIONS.find((candidate) => candidate.value === value);
  return item ? tt(item.labelKey) : (value ?? '-');
}

export default function DocumentArchivePage() {
  const { message } = App.useApp();
  const { t } = useI18n();
  const [data, setData] = useState<OaDocArchiveRef[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [keyword, setKeyword] = useState('');
  const [status, setStatus] = useState<OaArchiveStatus | ''>('');
  const [docType, setDocType] = useState<OaDocType | ''>('');
  const [loading, setLoading] = useState(false);

  const canArchive = hasPermission('sys:oa:document:archive');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageArchiveRefs({
        current,
        size: 10,
        keyword: keyword.trim() || undefined,
        status: status || undefined,
        docType: docType || undefined,
      });
      setData(page.records);
      setTotal(page.total);
    } catch (error) {
      message.error(
        error instanceof Error ? error.message : tt('document.archivePage.queryFailed'),
      );
      setData([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [current, keyword, status, docType, message]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleRetry = async (record: OaDocArchiveRef) => {
    try {
      await retryArchiveRef(record.id);
      message.success(t('document.archivePage.retried'));
      await load();
    } catch (error) {
      message.error(
        error instanceof Error ? error.message : tt('document.archivePage.retryFailed'),
      );
      await load();
    }
  };

  const columns: TableProps<OaDocArchiveRef>['columns'] = [
    {
      title: t('document.archivePage.docType'),
      dataIndex: 'docType',
      key: 'docType',
      width: 100,
      render: (value?: string) => docTypeText(value),
    },
    {
      title: t('document.docNo'),
      dataIndex: 'docNo',
      key: 'docNo',
      width: 170,
      render: (value?: string) => value || '-',
    },
    { title: t('common.title'), dataIndex: 'docTitle', key: 'docTitle', ellipsis: true },
    { title: t('document.sourceId'), dataIndex: 'sourceId', key: 'sourceId', width: 130 },
    {
      title: t('document.archiveItem'),
      dataIndex: 'archiveItemId',
      key: 'archiveItemId',
      width: 140,
      render: (value?: string) => value || '-',
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (value: OaArchiveStatus) => {
        const meta = STATUS_META[value] ?? { labelKey: value as MessageKey, color: 'default' };
        return <Tag color={meta.color}>{t(meta.labelKey)}</Tag>;
      },
    },
    {
      title: t('document.failureReason'),
      dataIndex: 'errorMessage',
      key: 'errorMessage',
      width: 220,
      ellipsis: true,
      render: (value?: string) => value || '-',
    },
    {
      title: t('document.pushedAt'),
      dataIndex: 'pushedAt',
      key: 'pushedAt',
      width: 160,
      render: (value?: string) => timeText(value),
    },
    {
      title: t('common.createTime'),
      dataIndex: 'createTime',
      key: 'createTime',
      width: 160,
      render: (value?: string) => timeText(value),
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 90,
      render: (_value, record) =>
        record.status === 'FAILED' && canArchive ? (
          <Popconfirm
            title={t('document.archivePage.retryConfirm')}
            onConfirm={() => void handleRetry(record)}
          >
            <Button type="link" size="small">
              {t('document.archivePage.retry')}
            </Button>
          </Popconfirm>
        ) : null,
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Input
          allowClear
          placeholder={t('document.archivePage.keyword')}
          style={{ width: 200 }}
          value={keyword}
          onChange={(event) => {
            setKeyword(event.target.value);
            setCurrent(1);
          }}
        />
        <Select
          allowClear
          placeholder={t('document.archivePage.docType')}
          style={{ width: 120 }}
          value={docType || undefined}
          options={DOC_TYPE_OPTIONS}
          onChange={(value) => {
            setDocType((value as OaDocType) ?? '');
            setCurrent(1);
          }}
        />
        <Select
          allowClear
          placeholder={t('document.archiveStatus')}
          style={{ width: 130 }}
          value={status || undefined}
          options={Object.entries(STATUS_META).map(([value, meta]) => ({
            label: t(meta.labelKey),
            value,
          }))}
          onChange={(value) => {
            setStatus((value as OaArchiveStatus) ?? '');
            setCurrent(1);
          }}
        />
        <Button onClick={() => void load()}>{t('common.refresh')}</Button>
      </Space>
      <Table<OaDocArchiveRef>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={data}
        scroll={{ x: 1400 }}
        pagination={{
          current,
          pageSize: 10,
          total,
          onChange: (page) => setCurrent(page),
        }}
      />
    </Space>
  );
}
