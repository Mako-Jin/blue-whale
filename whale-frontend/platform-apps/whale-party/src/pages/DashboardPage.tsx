// 党务数据看板（M-P4）：党员结构 / 党费收缴 / 组织生活 / 转正与换届提醒。
//
// 看板只读快照或实时兜底，不在这里改业务数据：
// 「刷新快照」是写归档值，「导出」只带聚合数，三个权限拆开控权。
// live=true 时必须显式提示「当日尚未生成快照」，避免把实时值当审计值。

import { Alert, Button, Card, DatePicker, Space, Table, Tag, message } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import dayjs, { type Dayjs } from 'dayjs';
import { useCallback, useEffect, useState } from 'react';
import {
  exportPartyMetric,
  getPartyOverview,
  refreshPartyMetric,
  type MetricItemView,
  type MetricOverviewView,
  type MetricTrendPointView,
} from '../api/party';
import { useI18n } from '../i18n';
import { hasPermission } from '../api/client';

/** 党务数据看板页 */
export default function DashboardPage() {
  const { t } = useI18n();
  const [date, setDate] = useState<Dayjs>(dayjs());
  const [overview, setOverview] = useState<MetricOverviewView | null>(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const canManage = hasPermission('sys:party:metric:manage');
  const canExport = hasPermission('sys:party:metric:export');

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
      title: t('dashboard.collectRate'),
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
        setOverview(await getPartyOverview(statDate.format('YYYY-MM-DD')));
      } catch (err) {
        message.error(err instanceof Error ? err.message : t('dashboard.partyLoadFailed'));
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
      await refreshPartyMetric(date.format('YYYY-MM-DD'));
      message.success(t('dashboard.refreshed'));
      await load(date);
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('dashboard.refreshFailed'));
    } finally {
      setRefreshing(false);
    }
  };

  const handleExport = async () => {
    try {
      const text = date.format('YYYY-MM-DD');
      await exportPartyMetric(text, text);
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
          <Tag color={overview?.scopeType === 'BRANCH' ? 'blue' : 'geekblue'}>
            {overview?.scopeName ?? t('common.allTenants')}
          </Tag>
          {canManage ? (
            <Button loading={refreshing} onClick={() => void handleRefresh()}>
              {t('dashboard.refresh')}
            </Button>
          ) : null}
          {canExport ? (
            <Button onClick={() => void handleExport()}>{t('dashboard.exportCsv')}</Button>
          ) : null}
        </Space>
      </Card>

      {overview?.live ? (
        <Alert
          type="warning"
          showIcon
          message={t('dashboard.liveTitle')}
          description={t('dashboard.liveDesc')}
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

      <Card title={t('dashboard.duesTrend')} size="small">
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
