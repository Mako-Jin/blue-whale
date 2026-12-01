// MES 生产看板：当日目标 / 完工 / 不良 / 达成率与异常数概览，附带执行中任务
import { useCallback, useEffect, useState } from 'react';
import { Card, Col, Row, Select, Space, Statistic, Table, Tag, Typography } from 'antd';
import type { TableProps } from 'antd';
import {
  fetchMesBoard,
  listMesMasterDataOptions,
  type MesBoard,
  type MesMasterData,
  type MesTask,
  type MesTaskStatus,
} from '../api/mes';
import { useI18n } from '../i18n';
import type { MessageKey } from '../i18n/messages';

/** 任务状态文案：只存词条键，渲染期现翻 */
const TASK_STATUS_LABEL_KEYS: Record<MesTaskStatus, MessageKey> = {
  PLANNED: 'taskStatus.PLANNED',
  DISPATCHED: 'taskStatus.DISPATCHED',
  IN_PROGRESS: 'taskStatus.IN_PROGRESS',
  PAUSED: 'taskStatus.PAUSED',
  COMPLETED: 'taskStatus.COMPLETED',
  SCRAPPED: 'taskStatus.SCRAPPED',
};

/** 任务状态标签颜色 */
const TASK_STATUS_COLOR: Record<MesTaskStatus, string> = {
  PLANNED: 'default',
  DISPATCHED: 'blue',
  IN_PROGRESS: 'processing',
  PAUSED: 'orange',
  COMPLETED: 'green',
  SCRAPPED: 'red',
};

/** 数量展示 */
function formatQuantity(value?: number | string): string {
  return value === undefined || value === null ? '-' : String(value);
}

/** 生产看板页 */
export default function BoardPage() {
  const { t } = useI18n();
  const [board, setBoard] = useState<MesBoard | null>(null);
  const [loading, setLoading] = useState(false);
  const [lineOptions, setLineOptions] = useState<MesMasterData[]>([]);
  const [teamOptions, setTeamOptions] = useState<MesMasterData[]>([]);
  const [lineId, setLineId] = useState<string | undefined>(undefined);
  const [teamId, setTeamId] = useState<string | undefined>(undefined);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setBoard(await fetchMesBoard({ lineId, teamId }));
    } finally {
      setLoading(false);
    }
  }, [lineId, teamId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    void (async () => {
      const [lines, teams] = await Promise.all([
        listMesMasterDataOptions('line'),
        listMesMasterDataOptions('team'),
      ]);
      setLineOptions(lines);
      setTeamOptions(teams);
    })();
  }, []);

  const columns: TableProps<MesTask>['columns'] = [
    { title: t('board.taskNo'), dataIndex: 'taskNo', key: 'taskNo', width: 190 },
    {
      title: t('common.workOrderCode'),
      dataIndex: 'workOrderCode',
      key: 'workOrderCode',
      width: 140,
    },
    {
      title: t('common.operation'),
      key: 'operation',
      width: 160,
      render: (_, record) =>
        `${record.operationCode ?? ''} ${record.operationName ?? ''}`.trim() || '-',
    },
    {
      title: t('common.plannedQuantity'),
      dataIndex: 'plannedQuantity',
      key: 'plannedQuantity',
      width: 120,
      render: (value) => formatQuantity(value as number | string | undefined),
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (value) => {
        const current = value as MesTaskStatus;
        return (
          <Tag color={TASK_STATUS_COLOR[current]}>
            {TASK_STATUS_LABEL_KEYS[current] ? t(TASK_STATUS_LABEL_KEYS[current]) : current}
          </Tag>
        );
      },
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Typography.Title level={5} style={{ margin: 0 }}>
          {board?.boardDate
            ? t('board.titleWithDate', { date: String(board.boardDate).slice(0, 10) })
            : t('board.title')}
        </Typography.Title>
        <Select
          allowClear
          placeholder={t('common.line')}
          style={{ width: 200 }}
          showSearch
          optionFilterProp="label"
          value={lineId}
          onChange={(value) => setLineId(value)}
          options={lineOptions.map((item) => ({
            value: item.id,
            label: `${item.code} ${item.name}`.trim(),
          }))}
        />
        <Select
          allowClear
          placeholder={t('common.team')}
          style={{ width: 200 }}
          showSearch
          optionFilterProp="label"
          value={teamId}
          onChange={(value) => setTeamId(value)}
          options={teamOptions.map((item) => ({
            value: item.id,
            label: `${item.code} ${item.name}`.trim(),
          }))}
        />
      </Space>
      <Card loading={loading}>
        <Row gutter={16}>
          <Col xs={24} sm={12} md={6}>
            <Statistic
              title={t('common.todayTarget')}
              value={formatQuantity(board?.targetQuantity)}
            />
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Statistic
              title={t('common.todayCompleted')}
              value={formatQuantity(board?.completedQuantity)}
            />
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Statistic
              title={t('common.todayDefect')}
              value={formatQuantity(board?.defectQuantity)}
            />
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Statistic
              title={t('common.achievementRate')}
              value={board?.achievementRate ?? 0}
              suffix="%"
              precision={2}
            />
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Statistic title={t('common.openExceptions')} value={board?.exceptionCount ?? 0} />
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Statistic title={t('common.activeTasks')} value={board?.activeTaskCount ?? 0} />
          </Col>
        </Row>
      </Card>
      <Table<MesTask>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={board?.activeTasks ?? []}
        pagination={false}
        locale={{ emptyText: t('board.emptyActiveTasks') }}
      />
    </Space>
  );
}
