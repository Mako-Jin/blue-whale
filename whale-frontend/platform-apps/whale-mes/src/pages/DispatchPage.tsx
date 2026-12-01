// MES 调度派工页：待拆分工单 + 工序任务拆分 / 派工
import { useCallback, useEffect, useState } from 'react';
import { Button, Input, Popconfirm, Select, Space, Table, Tag, Typography, message } from 'antd';
import type { TableProps } from 'antd';
import {
  dispatchMesTasks,
  listMesMasterDataOptions,
  listMesWorkOrders,
  pageMesTasks,
  splitMesWorkOrder,
  type MesMasterData,
  type MesTask,
  type MesTaskStatus,
  type MesWorkOrder,
} from '../api/mes';
import { hasPermission } from '../utils/permission';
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

/** 时间展示：ISO 转 `YYYY-MM-DD HH:mm` */
function formatTime(value?: string): string {
  return value ? String(value).replace('T', ' ').slice(0, 16) : '-';
}

/** 数量展示：空值显示占位符 */
function formatQuantity(value?: number | string): string {
  return value === undefined || value === null ? '-' : String(value);
}

/** 调度派工页 */
export default function DispatchPage() {
  const { t } = useI18n();
  // 筛选项在渲染期构造，避免语言冻在首屏
  const taskStatusFilter = Object.entries(TASK_STATUS_LABEL_KEYS).map(([value, labelKey]) => ({
    value,
    label: t(labelKey),
  }));
  const [workOrders, setWorkOrders] = useState<MesWorkOrder[]>([]);
  const [tasks, setTasks] = useState<MesTask[]>([]);
  const [lineOptions, setLineOptions] = useState<MesMasterData[]>([]);
  const [teamOptions, setTeamOptions] = useState<MesMasterData[]>([]);
  const [loading, setLoading] = useState(false);
  const [splitting, setSplitting] = useState<string | null>(null);
  const [status, setStatus] = useState<MesTaskStatus | undefined>(undefined);
  const [selectedTaskIds, setSelectedTaskIds] = useState<string[]>([]);
  const [lineId, setLineId] = useState<string | undefined>(undefined);
  const [teamId, setTeamId] = useState<string | undefined>(undefined);
  const [remark, setRemark] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [pendingOrders, taskPage] = await Promise.all([
        listMesWorkOrders({ status: 'RECEIVED' }),
        pageMesTasks({ status }),
      ]);
      setWorkOrders(pendingOrders);
      setTasks(taskPage.records);
      setSelectedTaskIds((ids) =>
        ids.filter((id) => taskPage.records.some((row) => row.id === id)),
      );
    } finally {
      setLoading(false);
    }
  }, [status]);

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

  const handleSplit = async (id: string) => {
    setSplitting(id);
    try {
      const created = await splitMesWorkOrder(id);
      message.success(t('dispatch.splitSuccess', { count: created.length }));
      await load();
    } catch {
      message.error(t('dispatch.splitFailed'));
    } finally {
      setSplitting(null);
    }
  };

  const handleDispatch = async () => {
    if (!lineId) {
      message.warning(t('dispatch.lineRequired'));
      return;
    }
    try {
      await dispatchMesTasks({
        taskIds: selectedTaskIds,
        lineId,
        teamId,
        remark: remark || undefined,
      });
      message.success(t('dispatch.success'));
      setSelectedTaskIds([]);
      setRemark('');
      await load();
    } catch {
      message.error(t('dispatch.failed'));
    }
  };

  const workOrderColumns: TableProps<MesWorkOrder>['columns'] = [
    { title: t('common.workOrderCode'), dataIndex: 'code', key: 'code', width: 140 },
    { title: t('wo.name'), dataIndex: 'name', key: 'name', width: 180 },
    { title: t('wo.erpOrderNo'), dataIndex: 'erpOrderNo', key: 'erpOrderNo', width: 150 },
    {
      title: t('common.plannedQuantity'),
      key: 'plannedQuantity',
      width: 120,
      render: (_, record) => `${formatQuantity(record.plannedQuantity)} ${record.uom ?? ''}`.trim(),
    },
    {
      title: t('wo.plannedStart'),
      dataIndex: 'plannedStart',
      key: 'plannedStart',
      width: 150,
      render: (value) => formatTime(value as string | undefined),
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 120,
      render: (_, record) =>
        hasPermission('sys:mes:dispatch:split') ? (
          <Popconfirm
            title={t('dispatch.confirmSplit')}
            okText={t('dispatch.split')}
            cancelText={t('common.cancel')}
            onConfirm={() => handleSplit(record.id)}
          >
            <Button type="link" size="small" loading={splitting === record.id}>
              {t('dispatch.split')}
            </Button>
          </Popconfirm>
        ) : null,
    },
  ];

  const taskColumns: TableProps<MesTask>['columns'] = [
    { title: t('board.taskNo'), dataIndex: 'taskNo', key: 'taskNo', width: 190 },
    {
      title: t('common.workOrderCode'),
      dataIndex: 'workOrderCode',
      key: 'workOrderCode',
      width: 140,
    },
    { title: t('dispatch.seqNo'), dataIndex: 'seqNo', key: 'seqNo', width: 90 },
    {
      title: t('common.operation'),
      key: 'operation',
      width: 160,
      render: (_, record) =>
        `${record.operationCode ?? ''} ${record.operationName ?? ''}`.trim() || '-',
    },
    {
      title: t('dispatch.workCenter'),
      dataIndex: 'workCenterCode',
      key: 'workCenterCode',
      width: 130,
    },
    {
      title: t('dispatch.plannedDispatched'),
      key: 'quantity',
      width: 150,
      render: (_, record) =>
        `${formatQuantity(record.plannedQuantity)} / ${formatQuantity(record.dispatchedQuantity)}`,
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
    {
      title: t('wo.plannedStart'),
      dataIndex: 'plannedStart',
      key: 'plannedStart',
      width: 150,
      render: (value) => formatTime(value as string | undefined),
    },
  ];

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <section>
        <Typography.Title level={5}>{t('dispatch.pendingSplit')}</Typography.Title>
        <Table<MesWorkOrder>
          rowKey="id"
          loading={loading}
          columns={workOrderColumns}
          dataSource={workOrders}
          pagination={false}
          locale={{ emptyText: t('dispatch.emptyPending') }}
        />
      </section>
      <section>
        <Typography.Title level={5}>{t('dispatch.tasks')}</Typography.Title>
        <Space wrap style={{ marginBottom: 12 }}>
          <Select
            allowClear
            placeholder={t('common.status')}
            style={{ width: 140 }}
            options={taskStatusFilter}
            value={status}
            onChange={(value) => setStatus(value as MesTaskStatus | undefined)}
          />
          {hasPermission('sys:mes:dispatch:add') ? (
            <>
              <Select
                placeholder={t('dispatch.dispatchLine')}
                style={{ width: 200 }}
                showSearch
                optionFilterProp="label"
                options={lineOptions.map((item) => ({
                  value: item.id,
                  label: `${item.code} ${item.name}`.trim(),
                }))}
                value={lineId}
                onChange={(value) => setLineId(value)}
              />
              <Select
                allowClear
                placeholder={t('dispatch.teamOptional')}
                style={{ width: 200 }}
                showSearch
                optionFilterProp="label"
                options={teamOptions.map((item) => ({
                  value: item.id,
                  label: `${item.code} ${item.name}`.trim(),
                }))}
                value={teamId}
                onChange={(value) => setTeamId(value)}
              />
              <Input
                allowClear
                placeholder={t('dispatch.remarkPlaceholder')}
                style={{ width: 200 }}
                value={remark}
                onChange={(event) => setRemark(event.target.value)}
              />
              <Button
                type="primary"
                disabled={selectedTaskIds.length === 0}
                onClick={handleDispatch}
              >
                {t('dispatch.dispatchSelected', { count: selectedTaskIds.length })}
              </Button>
            </>
          ) : null}
        </Space>
        <Table<MesTask>
          rowKey="id"
          loading={loading}
          columns={taskColumns}
          dataSource={tasks}
          scroll={{ x: 1200 }}
          rowSelection={
            hasPermission('sys:mes:dispatch:add')
              ? {
                  selectedRowKeys: selectedTaskIds,
                  onChange: (keys) => setSelectedTaskIds(keys as string[]),
                  getCheckboxProps: (record) => ({ disabled: record.status !== 'PLANNED' }),
                }
              : undefined
          }
        />
      </section>
    </Space>
  );
}
