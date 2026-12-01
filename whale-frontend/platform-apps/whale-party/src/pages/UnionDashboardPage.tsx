// 工会数据看板（M-P4）：会员覆盖率 / 活动参与率 / 提案办结率。
//
// 覆盖率的分子来自工会会员台账、分母来自 ERP 员工快照；分母不能拿会员数冒名，
// 所以这里提供「同步员工目录」入口，同步失败时后端保留上一版快照。

import { Alert, Button, Card, DatePicker, Space, Table, Tag, message } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import dayjs, { type Dayjs } from 'dayjs';
import { useCallback, useEffect, useState } from 'react';
import {
  exportUnionMetric,
  getUnionOverview,
  refreshUnionMetric,
  syncEmployeeSnapshot,
  type MetricItemView,
  type MetricOverviewView,
  type MetricTrendPointView,
} from '../api/party';
import { useI18n } from '../i18n';
import { hasPermission } from '../api/client';

/** 工会数据看板页 */
export default function UnionDashboardPage() {
  const { t } = useI18n();
  const [date, setDate] = useState<Dayjs>(dayjs());
  const [overview, setOverview] = useState<MetricOverviewView | null>(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const canManage = hasPermission('sys:union:metric:manage');

  // 列定义在渲染期构建：模块级常量会把表头语言冻在首屏
  const metricColumns: ColumnsType<MetricItemView> = [
    { title: t('dashboard.metric'), dataIndex: 'label', key: 'label' },
    { title: t('dashboard.numerator'), dataIndex: 'numerator', key: 'numerator', align: 'right' },
    {
      title: t('dashboard.denominator'),
      dataIndex: 'denominator',
      key: 'denominator',
      align: 'right',
    },
    {
      title: t('dashboard.rate'),
      dataIndex: 'rate',
      key: 'rate',
      align: 'right',
      render: (rate: number, row) => (row.ratio ? `${rate}%` : '—'),
    },
  ];

  const trendColumns: ColumnsType<MetricTrendPointView> = [
    { title: t('dashboard.statDate'), dataIndex: 'statDate', key: 'statDate' },
    { title: t('dashboard.numerator'), dataIndex: 'numerator', key: 'numerator', align: 'right' },
    {
      title: t('dashboard.denominator'),
      dataIndex: 'denominator',
      key: 'denominator',
      align: 'right',
    },
    {
      title: t('dashboard.coverRate'),
      dataIndex: 'rate',
      key: 'rate',
      align: 'right',
      render: (rate: number) => `${rate}%`,
    },
  ];

  const load = useCallback(
    async (statDate: Dayjs) => {
      setLoading(true);
      try {
        setOverview(await getUnionOverview(statDate.format('YYYY-MM-DD')));
      } catch (err) {
        message.error(err instanceof Error ? err.message : t('dashboard.unionLoadFailed'));
      } finally {
        setLoading(false);
      }
    },
    [t],
  );

  useEffect(() => {
    void load(date);
  }, [date, load]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshUnionMetric(date.format('YYYY-MM-DD'));
      message.success(t('dashboard.unionRefreshed'));
      await load(date);
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('dashboard.refreshFailed'));
    } finally {
      setRefreshing(false);
    }
  };

  const handleSync = async () => {
    setSyncing(true);
    try {
      const result = await syncEmployeeSnapshot();
      message.success(
        t('dashboard.syncDone', { source: result.sourceTotal, active: result.activeTotal }),
      );
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('dashboard.syncFailed'));
    } finally {
      setSyncing(false);
    }
  };

  const handleExport = async () => {
    try {
      const text = date.format('YYYY-MM-DD');
      await exportUnionMetric(text, text);
      message.success(t('dashboard.exportStarted'));
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('dashboard.exportFailed'));
    }
  };

  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      <Card size="small">
        <Space wrap>
          <DatePicker
            allowClear={false}
            value={date}
            onChange={(value) => value && setDate(value)}
            placeholder={t('dashboard.statDate')}
          />
          <Tag color="geekblue">{overview?.scopeName ?? t('common.allTenants')}</Tag>
          {canManage ? (
            <>
              <Button loading={refreshing} onClick={() => void handleRefresh()}>
                {t('dashboard.refresh')}
              </Button>
              <Button loading={syncing} onClick={() => void handleSync()}>
                {t('dashboard.syncEmployees')}
              </Button>
            </>
          ) : null}
          <Button onClick={() => void handleExport()}>{t('dashboard.exportCsv')}</Button>
        </Space>
      </Card>

      {overview?.live ? (
        <Alert
          type="warning"
          showIcon
          message={t('dashboard.liveTitle')}
          description={t('dashboard.unionLiveDesc')}
        />
      ) : null}

      <Card title={t('dashboard.coreMetrics')} size="small">
        <Table
          rowKey="metricType"
          size="small"
          loading={loading}
          columns={metricColumns}
          dataSource={overview?.items ?? []}
          pagination={false}
        />
      </Card>

      <Card title={t('dashboard.coverTrend')} size="small">
        <Table
          rowKey="statDate"
          size="small"
          columns={trendColumns}
          dataSource={overview?.trend ?? []}
          pagination={false}
          locale={{ emptyText: t('dashboard.noTrend') }}
        />
      </Card>
    </Space>
  );
}
