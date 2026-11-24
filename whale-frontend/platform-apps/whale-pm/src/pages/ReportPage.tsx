// 报表：燃尽、速率、累积流与成员负载（只读）

import { useCallback, useEffect, useState } from 'react';
import { App, Card, DatePicker, Empty, Select, Space, Table, Tabs, Tag, Typography } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import type { Dayjs } from 'dayjs';
import { useParams } from 'react-router-dom';
import {
  reportApi,
  sprintApi,
  type Burndown,
  type BurndownPoint,
  type CumulativeFlow,
  type Sprint,
  type VelocitySprint,
  type WorkloadMember,
} from '../api/pm';
import { formatDate } from '../utils';
import { useI18n } from '../i18n';

/** 燃尽图折线（纯 SVG，避免引入图表依赖） */
function BurndownChart({ points }: { points: BurndownPoint[] }) {
  const { t } = useI18n();
  if (points.length === 0) {
    return <Empty description={t('report.noBurndown')} />;
  }
  const width = 680;
  const height = 260;
  const pad = 36;
  const maxValue = Math.max(
    ...points.map((point) => Math.max(Number(point.remainingPoints), Number(point.idealPoints))),
    1,
  );
  const step = points.length > 1 ? (width - pad * 2) / (points.length - 1) : 0;
  const x = (index: number) => pad + index * step;
  const y = (value: number) => height - pad - (value / maxValue) * (height - pad * 2);
  const remaining = points
    .map((point, index) => `${x(index)},${y(Number(point.remainingPoints))}`)
    .join(' ');
  const ideal = points
    .map((point, index) => `${x(index)},${y(Number(point.idealPoints))}`)
    .join(' ');
  return (
    <svg viewBox={`0 0 ${width} ${height}`} style={{ width: '100%', maxWidth: width }}>
      <line x1={pad} y1={height - pad} x2={width - pad} y2={height - pad} stroke="#d9d9d9" />
      <line x1={pad} y1={pad} x2={pad} y2={height - pad} stroke="#d9d9d9" />
      <polyline points={ideal} fill="none" stroke="#91caff" strokeDasharray="6 4" strokeWidth={2} />
      <polyline points={remaining} fill="none" stroke="#1677ff" strokeWidth={2} />
      <text x={pad} y={20} fill="#1677ff">
        {t('report.remaining', { value: points[points.length - 1].remainingPoints })}
      </text>
    </svg>
  );
}

export default function ReportPage() {
  const { t } = useI18n();
  const { projectId = '' } = useParams();
  const { message } = App.useApp();
  const [sprints, setSprints] = useState<Sprint[]>([]);
  const [sprintId, setSprintId] = useState<string>();
  const [burndown, setBurndown] = useState<Burndown | null>(null);
  const [velocity, setVelocity] = useState<VelocitySprint[]>([]);
  const [flow, setFlow] = useState<CumulativeFlow | null>(null);
  const [workload, setWorkload] = useState<WorkloadMember[]>([]);
  const [range, setRange] = useState<[Dayjs, Dayjs] | null>(null);

  const loadBurndown = useCallback(async () => {
    try {
      setBurndown(await reportApi.burndown(projectId, sprintId));
    } catch (error) {
      message.error((error as Error).message);
    }
  }, [projectId, sprintId, message]);

  useEffect(() => {
    void loadBurndown();
  }, [loadBurndown]);

  useEffect(() => {
    Promise.all([
      sprintApi.page({ projectId, current: 1, size: 100 }),
      reportApi.velocity(projectId),
      reportApi.workload(projectId),
    ])
      .then(([sprintPage, velocityData, workloadData]) => {
        setSprints(sprintPage.records);
        setVelocity(velocityData.sprints);
        setWorkload(workloadData.members);
      })
      .catch((error: Error) => message.error(error.message));
  }, [projectId, message]);

  const loadFlow = useCallback(async () => {
    try {
      setFlow(
        await reportApi.cumulativeFlow(projectId, {
          sprintId,
          startDate: range?.[0]?.format('YYYY-MM-DD'),
          endDate: range?.[1]?.format('YYYY-MM-DD'),
        }),
      );
    } catch (error) {
      message.error((error as Error).message);
    }
  }, [projectId, sprintId, range, message]);

  useEffect(() => {
    void loadFlow();
  }, [loadFlow]);

  const velocityColumns: ColumnsType<VelocitySprint> = [
    { title: t('common.sprint'), dataIndex: 'sprintName' },
    {
      title: t('common.dateRange'),
      key: 'range',
      render: (_, record) => `${formatDate(record.startDate)} ~ ${formatDate(record.endDate)}`,
    },
    { title: t('report.committedPoints'), dataIndex: 'committedPoints', width: 140 },
    { title: t('report.completedPoints'), dataIndex: 'completedPoints', width: 140 },
    {
      title: t('report.completionRate'),
      key: 'rate',
      width: 120,
      render: (_, record) =>
        record.committedPoints > 0
          ? `${Math.round((Number(record.completedPoints) / Number(record.committedPoints)) * 100)}%`
          : '-',
    },
  ];

  const workloadColumns: ColumnsType<WorkloadMember> = [
    {
      title: t('common.assignee'),
      dataIndex: 'assigneeId',
      render: (value?: string) => value ?? t('report.unassigned'),
    },
    { title: t('report.totalCount'), dataIndex: 'totalCount', width: 100 },
    { title: t('report.openCount'), dataIndex: 'openCount', width: 100 },
    { title: t('report.doneCount'), dataIndex: 'doneCount', width: 100 },
    { title: t('report.openPoints'), dataIndex: 'openPoints', width: 140 },
    { title: t('report.donePoints'), dataIndex: 'donePoints', width: 140 },
  ];

  const flowColumns = flow
    ? [
        {
          title: t('report.date'),
          dataIndex: 'date',
          width: 140,
          render: formatDate,
        },
        ...flow.series.map((series) => ({
          title: series.category,
          key: series.category,
          width: 140,
          render: (_: unknown, record: { date: string; values: Record<string, number> }) =>
            record.values[series.category] ?? 0,
        })),
      ]
    : [];

  const flowRows = flow
    ? flow.dates.map((date, index) => ({
        key: date,
        date,
        values: Object.fromEntries(
          flow.series.map((series) => [series.category, series.values[index]]),
        ),
      }))
    : [];

  return (
    <Card>
      <Space style={{ marginBottom: 12 }} wrap>
        <Select
          allowClear
          style={{ minWidth: 200 }}
          placeholder={t('report.sprintPlaceholder')}
          value={sprintId}
          options={sprints.map((sprint) => ({ value: sprint.id, label: sprint.name }))}
          onChange={setSprintId}
        />
      </Space>
      <Tabs
        items={[
          {
            key: 'burndown',
            label: t('report.tabBurndown'),
            children: (
              <div>
                <Space style={{ marginBottom: 8 }}>
                  <Typography.Text strong>
                    {burndown?.sprintName ?? t('report.noActiveSprint')}
                  </Typography.Text>
                  <Tag>{t('report.committed', { value: burndown?.totalPoints ?? 0 })}</Tag>
                  {burndown?.startDate && (
                    <Typography.Text type="secondary">
                      {formatDate(burndown.startDate)}
                    </Typography.Text>
                  )}
                  {burndown?.endDate && (
                    <Typography.Text type="secondary">
                      ~ {formatDate(burndown.endDate)}
                    </Typography.Text>
                  )}
                </Space>
                <BurndownChart points={burndown?.points ?? []} />
              </div>
            ),
          },
          {
            key: 'velocity',
            label: t('report.tabVelocity'),
            children: (
              <Table
                rowKey="sprintId"
                size="small"
                columns={velocityColumns}
                dataSource={velocity}
                pagination={false}
              />
            ),
          },
          {
            key: 'flow',
            label: t('report.tabFlow'),
            children: (
              <div>
                <Space style={{ marginBottom: 12 }}>
                  <DatePicker.RangePicker
                    value={range}
                    onChange={(value) => setRange(value as [Dayjs, Dayjs] | null)}
                  />
                </Space>
                <Table
                  rowKey="key"
                  size="small"
                  columns={flowColumns}
                  dataSource={flowRows}
                  pagination={{ pageSize: 10 }}
                />
              </div>
            ),
          },
          {
            key: 'workload',
            label: t('report.tabWorkload'),
            children: (
              <Table
                rowKey={(record) => record.assigneeId ?? 'unassigned'}
                size="small"
                columns={workloadColumns}
                dataSource={workload}
                pagination={false}
              />
            ),
          },
        ]}
      />
    </Card>
  );
}
