// 学习看板（M6）：覆盖率 / 完成率 / 通过率 / 学分分布 + 趋势 + 历史快照 + 导出。
//
// 权限码与 migration-5.87-lms-m6.sql 对齐：
//   sys:lms:analytics:view（查看）、sys:lms:analytics:refresh（刷新快照）、
//   sys:lms:analytics:export（导出）。
// 口径：完成率的分母是「学习人数」而不是「在职人数」——完成率回答的是
// 「已经开始学的人里多少学完了」，若把没开始的人塞进分母，它就和覆盖率重复了。

import {
  Alert,
  Button,
  Card,
  Col,
  DatePicker,
  Progress,
  Row,
  Space,
  Statistic,
  Table,
  Tag,
  message,
} from 'antd';
import type { Dayjs } from 'dayjs';
import dayjs from 'dayjs';
import { useCallback, useEffect, useState } from 'react';
import { hasPermission } from '../api/client';
import {
  exportCsv,
  getOverview,
  pageSnapshots,
  refreshSnapshot,
  type AnalyticsOverview,
  type MetricSnapshotItem,
} from '../api/analytics';
import { useI18n } from '../i18n';

/** 比率展示（保留一位小数） */
function rate(value?: number): string {
  return `${(value ?? 0).toFixed(1)}%`;
}

/** 单个比率进度条 */
function RateBar({ label, value, hint }: { label: string; value: number; hint: string }) {
  return (
    <div style={{ marginBottom: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
        <span>{label}</span>
        <span style={{ color: '#8c8c8c' }}>{hint}</span>
      </div>
      <Progress percent={Number(value.toFixed(1))} status="active" />
    </div>
  );
}

/** 学习看板页 */
export default function AnalyticsPage() {
  const { t } = useI18n();
  const [day, setDay] = useState<Dayjs>(dayjs());
  const [data, setData] = useState<AnalyticsOverview | null>(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [history, setHistory] = useState<MetricSnapshotItem[]>([]);
  const [historyTotal, setHistoryTotal] = useState(0);
  const [historyPage, setHistoryPage] = useState(1);
  const [historyLoading, setHistoryLoading] = useState(false);

  const canRefresh = hasPermission('sys:lms:analytics:refresh');
  const canExport = hasPermission('sys:lms:analytics:export');

  const load = useCallback(
    async (target: Dayjs) => {
      setLoading(true);
      try {
        setData(await getOverview(target.format('YYYY-MM-DD')));
      } catch (error) {
        message.error(error instanceof Error ? error.message : t('analytics.loadFailed'));
      } finally {
        setLoading(false);
      }
    },
    [t],
  );

  const loadHistory = useCallback(
    async (page: number) => {
      setHistoryLoading(true);
      try {
        const result = await pageSnapshots({ current: page, size: 10 });
        setHistory(result.records);
        setHistoryTotal(result.total);
        setHistoryPage(page);
      } catch (error) {
        message.error(error instanceof Error ? error.message : t('analytics.historyLoadFailed'));
      } finally {
        setHistoryLoading(false);
      }
    },
    [t],
  );

  useEffect(() => {
    void load(day);
  }, [day, load]);

  useEffect(() => {
    void loadHistory(1);
  }, [loadHistory]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      const result = await refreshSnapshot(day.format('YYYY-MM-DD'));
      message.success(
        t('analytics.refreshed', {
          date: result.statDate,
          mode: result.created ? t('analytics.created') : t('analytics.overwritten'),
        }),
      );
      await load(day);
      await loadHistory(1);
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('analytics.refreshFailed'));
    } finally {
      setRefreshing(false);
    }
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      await exportCsv(30);
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('analytics.exportFailed'));
    } finally {
      setExporting(false);
    }
  };

  const historyColumns = [
    { title: t('analytics.statDate'), dataIndex: 'statDate', width: 110 },
    { title: t('analytics.scope'), dataIndex: 'scopeName', width: 90 },
    { title: t('analytics.headcount'), dataIndex: 'memberTotal', width: 70 },
    { title: t('analytics.learnerTotal'), dataIndex: 'learnerTotal', width: 90 },
    {
      title: t('analytics.coverageRate'),
      dataIndex: 'coverageRate',
      width: 90,
      render: (v: number) => rate(v),
    },
    { title: t('analytics.completedTotal'), dataIndex: 'learnerCompleted', width: 90 },
    {
      title: t('analytics.completionRate'),
      dataIndex: 'completionRate',
      width: 90,
      render: (v: number) => rate(v),
    },
    {
      title: t('analytics.takerPassed'),
      width: 110,
      render: (_: unknown, row: MetricSnapshotItem) =>
        `${row.examTakerTotal}/${row.examPassedTotal}`,
    },
    {
      title: t('analytics.passRate'),
      dataIndex: 'passRate',
      width: 90,
      render: (v: number) => rate(v),
    },
    { title: t('analytics.creditTotal'), dataIndex: 'creditTotal', width: 100 },
    { title: t('analytics.earners'), dataIndex: 'creditEarners', width: 90 },
    {
      title: t('analytics.computedAt'),
      dataIndex: 'computedAt',
      width: 170,
      render: (v?: string) => (v ? dayjs(v).format('YYYY-MM-DD HH:mm') : '-'),
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Card
        title={t('analytics.title')}
        extra={
          <Space>
            <DatePicker
              value={day}
              allowClear={false}
              onChange={(value) => value && setDay(value)}
              disabledDate={(current) => current.isAfter(dayjs(), 'day')}
            />
            {canRefresh && (
              <Button type="primary" loading={refreshing} onClick={handleRefresh}>
                {t('analytics.refreshSnapshot')}
              </Button>
            )}
            {canExport && (
              <Button loading={exporting} onClick={handleExport}>
                {t('analytics.export30')}
              </Button>
            )}
          </Space>
        }
        loading={loading}
      >
        {data?.live && (
          <Alert
            type="info"
            showIcon
            style={{ marginBottom: 16 }}
            message={t('analytics.liveTitle')}
            description={t('analytics.liveDesc')}
          />
        )}
        <Row gutter={[16, 16]}>
          <Col xs={12} md={6}>
            <Statistic
              title={t('analytics.headcountTotal')}
              value={data?.memberTotal ?? 0}
              suffix={t('analytics.peopleSuffix')}
            />
          </Col>
          <Col xs={12} md={6}>
            <Statistic
              title={t('analytics.learnerTotal')}
              value={data?.learnerTotal ?? 0}
              suffix={t('analytics.peopleSuffix')}
            />
          </Col>
          <Col xs={12} md={6}>
            <Statistic
              title={t('analytics.completedTotal')}
              value={data?.learnerCompleted ?? 0}
              suffix={t('analytics.peopleSuffix')}
            />
          </Col>
          <Col xs={12} md={6}>
            <Statistic
              title={t('analytics.creditTotal')}
              value={data?.creditTotal ?? 0}
              precision={1}
            />
          </Col>
        </Row>
      </Card>

      <Row gutter={[16, 16]}>
        <Col xs={24} md={12}>
          <Card title={t('analytics.learningStatus')}>
            <RateBar
              label={t('analytics.coverageLabel')}
              value={data?.coverageRate ?? 0}
              hint={t('analytics.headcountHint', {
                done: data?.learnerTotal ?? 0,
                total: data?.memberTotal ?? 0,
              })}
            />
            <RateBar
              label={t('analytics.completionLabel')}
              value={data?.completionRate ?? 0}
              hint={t('analytics.learnerHint', {
                done: data?.learnerCompleted ?? 0,
                total: data?.learnerTotal ?? 0,
              })}
            />
            <RateBar
              label={t('analytics.passRateLabel')}
              value={data?.passRate ?? 0}
              hint={t('analytics.takerHint', {
                passed: data?.examPassedTotal ?? 0,
                total: data?.examTakerTotal ?? 0,
              })}
            />
            <div style={{ color: '#8c8c8c', fontSize: 12 }}>{t('analytics.rateNote')}</div>
          </Card>
        </Col>
        <Col xs={24} md={12}>
          <Card
            title={t('analytics.creditDistribution')}
            extra={<Tag>{t('analytics.perPerson')}</Tag>}
          >
            {(data?.creditDistribution ?? []).length === 0 ? (
              <div style={{ color: '#8c8c8c' }}>{t('analytics.noCredit')}</div>
            ) : (
              (data?.creditDistribution ?? []).map((bucket) => {
                const max = Math.max(
                  ...(data?.creditDistribution ?? []).map((item) => item.earners),
                  1,
                );
                return (
                  <div key={bucket.label} style={{ marginBottom: 12 }}>
                    <div
                      style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}
                    >
                      <span>{t('analytics.bucketScore', { label: bucket.label })}</span>
                      <span style={{ color: '#8c8c8c' }}>
                        {t('common.peopleCount', { count: bucket.earners })}
                      </span>
                    </div>
                    <Progress
                      percent={Number(((bucket.earners / max) * 100).toFixed(1))}
                      showInfo={false}
                      strokeColor="#1677ff"
                    />
                  </div>
                );
              })
            )}
            <div style={{ color: '#8c8c8c', fontSize: 12 }}>{t('analytics.bucketNote')}</div>
          </Card>
        </Col>
      </Row>

      <Card
        title={t('analytics.history')}
        extra={
          <span style={{ color: '#8c8c8c' }}>
            {t('analytics.totalRecords', { total: historyTotal })}
          </span>
        }
      >
        <Table
          rowKey="statDate"
          size="small"
          loading={historyLoading}
          columns={historyColumns}
          dataSource={history}
          pagination={{
            current: historyPage,
            pageSize: 10,
            total: historyTotal,
            onChange: (page) => void loadHistory(page),
            showSizeChanger: false,
          }}
        />
      </Card>
    </Space>
  );
}
