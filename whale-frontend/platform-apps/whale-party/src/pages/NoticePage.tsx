// 通知与提醒（M-P4）：通知留痕 + 手动扫描。
//
// 留痕只回标题与投递元数据，不回正文（正文可能含姓名、金额）。
// 扫描接口返回「本次实际发出条数」：同一批数据重复扫描应为 0，
// 页面显式展示这个 0，作为幂等重发的可观测证据。

import { Alert, Button, Card, Input, Select, Space, Table, Tag, message } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import dayjs from 'dayjs';
import { useCallback, useEffect, useState } from 'react';
import {
  pageNotifyLogs,
  scanPartyNotices,
  scanUnionNotices,
  type NoticeScanResultView,
  type NotifyLogView,
} from '../api/party';
import { hasPermission } from '../api/client';
import { useI18n } from '../i18n';
import type { MessageKey } from '../i18n/messages';

/** 每页条数 */
const PAGE_SIZE = 10;

/** 通知场景选项：只存词条键，渲染时现翻 */
const SCENE_OPTIONS: Array<{ value: string; labelKey: MessageKey }> = [
  { value: 'PARTY_PROBATION', labelKey: 'enum.sceneProbation' },
  { value: 'PARTY_FEE', labelKey: 'enum.sceneFee' },
  { value: 'PARTY_ACTIVITY', labelKey: 'enum.sceneActivity' },
  { value: 'PARTY_BRANCH_TERM', labelKey: 'enum.sceneBranchTerm' },
  { value: 'UNION_ACTIVITY', labelKey: 'enum.sceneUnionActivity' },
  { value: 'UNION_PROPOSAL_FEEDBACK', labelKey: 'enum.sceneProposalFeedback' },
];

/** 投递状态选项：只存词条键，渲染时现翻 */
const STATUS_OPTIONS: Array<{ value: string; labelKey: MessageKey }> = [
  { value: 'SENT', labelKey: 'enum.sent' },
  { value: 'FAILED', labelKey: 'enum.failed' },
];

/** 通知与提醒页 */
export default function NoticePage() {
  const { t } = useI18n();
  const [rows, setRows] = useState<NotifyLogView[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [scene, setScene] = useState<string | undefined>();
  const [sendStatus, setSendStatus] = useState<string | undefined>();
  const [idempotencyKey, setIdempotencyKey] = useState('');
  const [loading, setLoading] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scanResult, setScanResult] = useState<NoticeScanResultView | null>(null);

  const canManage = hasPermission('sys:party:metric:manage');
  const canManageUnion = hasPermission('sys:union:metric:manage');

  // 列定义在渲染期构建：模块级常量会把表头语言冻在首屏
  const columns: ColumnsType<NotifyLogView> = [
    { title: t('notice.colTitle'), dataIndex: 'title', key: 'title', width: 220 },
    { title: t('notice.scene'), dataIndex: 'sceneLabel', key: 'sceneLabel', width: 140 },
    { title: t('notice.recipient'), dataIndex: 'userId', key: 'userId', width: 90 },
    {
      title: t('common.status'),
      dataIndex: 'sendStatus',
      key: 'sendStatus',
      width: 90,
      render: (status: string, row) => (
        <Tag color={status === 'SENT' ? 'green' : 'red'}>{row.sendStatusLabel}</Tag>
      ),
    },
    {
      title: t('notice.idempotencyKey'),
      dataIndex: 'idempotencyKey',
      key: 'idempotencyKey',
      width: 240,
    },
    {
      title: t('notice.sentAt'),
      dataIndex: 'sentAt',
      key: 'sentAt',
      width: 170,
      render: (value?: string | null) => (value ? dayjs(value).format('YYYY-MM-DD HH:mm:ss') : '—'),
    },
    {
      title: t('notice.failReason'),
      dataIndex: 'failReason',
      key: 'failReason',
      render: (value?: string | null) => value ?? '—',
    },
  ];

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageNotifyLogs({
        scene,
        sendStatus,
        idempotencyKey: idempotencyKey || undefined,
        current,
        size: PAGE_SIZE,
      });
      setRows(page.records);
      setTotal(Number(page.total));
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('notice.loadFailed'));
    } finally {
      setLoading(false);
    }
  }, [current, idempotencyKey, scene, sendStatus, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleScanParty = async () => {
    setScanning(true);
    try {
      const result = await scanPartyNotices();
      setScanResult(result);
      message.success(t('notice.partySent', { count: result.totalSent }));
      await load();
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('notice.scanFailed'));
    } finally {
      setScanning(false);
    }
  };

  const handleScanUnion = async () => {
    setScanning(true);
    try {
      const result = await scanUnionNotices();
      setScanResult(result);
      message.success(t('notice.unionSent', { count: result.totalSent }));
      await load();
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('notice.scanFailed'));
    } finally {
      setScanning(false);
    }
  };

  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      <Card size="small">
        <Space wrap>
          <Select
            allowClear
            placeholder={t('notice.scenePlaceholder')}
            style={{ width: 180 }}
            options={SCENE_OPTIONS.map((item) => ({
              value: item.value,
              label: t(item.labelKey),
            }))}
            value={scene}
            onChange={(value) => {
              setCurrent(1);
              setScene(value);
            }}
          />
          <Select
            allowClear
            placeholder={t('notice.sendStatus')}
            style={{ width: 140 }}
            options={STATUS_OPTIONS.map((item) => ({
              value: item.value,
              label: t(item.labelKey),
            }))}
            value={sendStatus}
            onChange={(value) => {
              setCurrent(1);
              setSendStatus(value);
            }}
          />
          <Input.Search
            allowClear
            placeholder={t('notice.idempotencyKey')}
            style={{ width: 240 }}
            value={idempotencyKey}
            onChange={(event) => setIdempotencyKey(event.target.value)}
            onSearch={() => {
              setCurrent(1);
              void load();
            }}
          />
          {canManage ? (
            <Button loading={scanning} onClick={() => void handleScanParty()}>
              {t('notice.scanParty')}
            </Button>
          ) : null}
          {canManageUnion ? (
            <Button loading={scanning} onClick={() => void handleScanUnion()}>
              {t('notice.scanUnion')}
            </Button>
          ) : null}
        </Space>
      </Card>

      {scanResult ? (
        <Alert
          type="info"
          showIcon
          message={t('notice.scanSummary', { count: scanResult.totalSent })}
          description={
            Object.keys(scanResult.sentByScene).length === 0
              ? t('notice.allDelivered')
              : Object.entries(scanResult.sentByScene)
                  .map(([key, count]) => t('notice.sceneLine', { scene: key, count }))
                  .join(t('common.listSeparator'))
          }
        />
      ) : null}

      <Card title={t('notice.logs')} size="small">
        <Table
          rowKey="id"
          size="small"
          loading={loading}
          columns={columns}
          dataSource={rows}
          pagination={{
            current,
            pageSize: PAGE_SIZE,
            total,
            showSizeChanger: false,
            onChange: setCurrent,
          }}
        />
      </Card>
    </Space>
  );
}
