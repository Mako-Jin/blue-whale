// 集成对账：BOM 拉取、MES 下发、OA 审批一致性检查，差异可重新通知/重推/补偿
import { useCallback, useEffect, useState } from 'react';
import { Button, Card, Modal, Radio, Select, Space, Table, Tag, Typography, message } from 'antd';
import type { TableProps } from 'antd';
import {
  compensateOa,
  notifyBom,
  pageReconcile,
  repushRoute,
  runBomReconcile,
  runOaReconcile,
  runRouteReconcile,
  type MatchStatus,
  type ReconcileRow,
  type SyncChannel,
} from '../../api/integration';
import { hasPermission } from '../../utils/permission';
import { useI18n } from '../../i18n';
import type { MessageKey } from '../../i18n/messages';
import { tt } from '../../i18n/t';

/** 对账结论 → 颜色 + 词条键（模块级只存键，渲染期现翻） */
const MATCH_META: Record<MatchStatus, { labelKey: MessageKey; color: string }> = {
  MATCH: { labelKey: 'int.match', color: 'green' },
  DIFF: { labelKey: 'int.diff', color: 'red' },
  MISSING: { labelKey: 'int.missing', color: 'orange' },
};

const { Text } = Typography;

export default function ReconcileCenter() {
  const { t } = useI18n();
  const matchOptions = (Object.keys(MATCH_META) as MatchStatus[]).map((value) => ({
    value,
    label: t(MATCH_META[value].labelKey),
  }));
  const [rows, setRows] = useState<ReconcileRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [size, setSize] = useState(20);
  const [channel, setChannel] = useState<SyncChannel | undefined>();
  const [matchStatus, setMatchStatus] = useState<MatchStatus | undefined>();
  const [compensating, setCompensating] = useState<ReconcileRow | undefined>();
  const [oaBizType, setOaBizType] = useState<'REQUEST' | 'ORDER'>('REQUEST');

  const canRun = hasPermission('sys:pdm:int:reconcile:bom');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageReconcile({ current, size, channel, matchStatus });
      setRows(page.records);
      setTotal(Number(page.total));
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('int.reconcileLoadFailed'));
    } finally {
      setLoading(false);
    }
  }, [channel, current, matchStatus, size]);

  useEffect(() => {
    void load();
  }, [load]);

  const runReconcile = async (action: () => Promise<ReconcileRow[]>) => {
    try {
      await action();
      message.success(t('int.reconcileDone'));
      await load();
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('int.reconcileFailed'));
    }
  };

  const handleNotify = async (row: ReconcileRow) => {
    if (!row.versionNo) {
      message.warning(t('int.notifyMissingVersion'));
      return;
    }
    try {
      await notifyBom(row.bizNo, row.versionNo);
      message.success(t('int.notified'));
      await load();
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('int.notifyFailed'));
    }
  };

  const handleRepush = async (row: ReconcileRow) => {
    if (!row.bizId) {
      message.warning(t('int.repushMissingId'));
      return;
    }
    try {
      await repushRoute(row.bizId);
      message.success(t('int.repushed'));
      await load();
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('int.repushFailed'));
    }
  };

  const handleCompensate = async () => {
    if (!compensating?.bizId) {
      message.warning(t('int.compensateMissingId'));
      return;
    }
    try {
      await compensateOa(oaBizType, compensating.bizId);
      message.success(t('int.compensated'));
      setCompensating(undefined);
      await load();
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('int.compensateFailed'));
    }
  };

  const columns: TableProps<ReconcileRow>['columns'] = [
    { title: t('int.channel'), dataIndex: 'channel', width: 80 },
    { title: t('int.type'), dataIndex: 'bizType', width: 90 },
    { title: t('int.bizNo'), dataIndex: 'bizNo', width: 180 },
    {
      title: t('int.version'),
      dataIndex: 'versionNo',
      width: 90,
      render: (value?: string) => value || '-',
    },
    {
      title: t('int.pdmStatus'),
      dataIndex: 'localStatus',
      width: 120,
      render: (value?: string) => value || '-',
    },
    {
      title: t('int.externalStatus'),
      dataIndex: 'remoteStatus',
      width: 120,
      render: (value?: string) => value || '-',
    },
    {
      title: t('int.conclusion'),
      dataIndex: 'matchStatus',
      width: 90,
      render: (value: MatchStatus) => {
        const meta = MATCH_META[value];
        return (
          <Tag color={meta?.color ?? 'default'}>{meta ? t(meta.labelKey) : value}</Tag>
        );
      },
    },
    {
      title: t('int.diffSummary'),
      dataIndex: 'diffSummary',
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
      title: t('int.checkedAt'),
      dataIndex: 'checkedAt',
      width: 170,
      render: (value?: string) => value || '-',
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 120,
      render: (_, record) => {
        if (!canRun) {
          return '-';
        }
        if (record.channel === 'ERP') {
          return (
            <Button type="link" size="small" onClick={() => void handleNotify(record)}>
              {t('int.renotify')}
            </Button>
          );
        }
        if (record.channel === 'MES') {
          return (
            <Button type="link" size="small" onClick={() => void handleRepush(record)}>
              {t('int.repush')}
            </Button>
          );
        }
        if (record.channel === 'OA' && hasPermission('sys:pdm:int:oa:compensate')) {
          return (
            <Button type="link" size="small" onClick={() => setCompensating(record)}>
              {t('int.compensate')}
            </Button>
          );
        }
        return '-';
      },
    },
  ];

  return (
    <Card
      title={t('int.reconcileTitle')}
      extra={
        <Space>
          <Button disabled={!canRun} onClick={() => void runReconcile(runBomReconcile)}>
            {t('int.reconcileBom')}
          </Button>
          <Button disabled={!canRun} onClick={() => void runReconcile(runRouteReconcile)}>
            {t('int.reconcileMes')}
          </Button>
          <Button disabled={!canRun} onClick={() => void runReconcile(runOaReconcile)}>
            {t('int.reconcileOa')}
          </Button>
        </Space>
      }
    >
      <Space wrap style={{ marginBottom: 16 }}>
        <Select
          allowClear
          placeholder={t('int.channel')}
          style={{ width: 120 }}
          options={[
            { label: 'ERP', value: 'ERP' },
            { label: 'MES', value: 'MES' },
            { label: 'OA', value: 'OA' },
          ]}
          value={channel}
          onChange={(value) => {
            setChannel(value);
            setCurrent(1);
          }}
        />
        <Select
          allowClear
          placeholder={t('int.conclusionFilter')}
          style={{ width: 120 }}
          options={matchOptions}
          value={matchStatus}
          onChange={(value) => {
            setMatchStatus(value);
            setCurrent(1);
          }}
        />
        <Button onClick={() => void load()}>{t('common.refresh')}</Button>
      </Space>
      <Table<ReconcileRow>
        rowKey="id"
        size="small"
        loading={loading}
        columns={columns}
        dataSource={rows}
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
      <Modal
        title={t('int.compensateTitle')}
        open={Boolean(compensating)}
        onCancel={() => setCompensating(undefined)}
        onOk={() => void handleCompensate()}
        okText={t('int.compensateOk')}
      >
        <Space direction="vertical">
          <Text>{t('int.compensateDesc', { no: compensating?.bizNo ?? '' })}</Text>
          <Radio.Group value={oaBizType} onChange={(event) => setOaBizType(event.target.value)}>
            <Radio value="REQUEST">{t('int.bizRequest')}</Radio>
            <Radio value="ORDER">{t('int.bizOrder')}</Radio>
          </Radio.Group>
        </Space>
      </Modal>
    </Card>
  );
}
