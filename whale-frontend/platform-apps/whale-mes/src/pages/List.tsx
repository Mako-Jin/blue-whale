// MES 工单列表页：按编码 / ERP 单号 / 状态 / 优先级筛选，展示工单生命周期与计划信息
import { useCallback, useEffect, useState } from 'react';
import { Button, Input, Popconfirm, Select, Space, Table, Tag, message } from 'antd';
import type { TableProps } from 'antd';
import {
  deleteMesWorkOrder,
  listMesWorkOrders,
  type MesWorkOrder,
  type MesWorkOrderPriority,
  type MesWorkOrderStatus,
} from '../api/mes';
import { hasPermission } from '../utils/permission';
import { useI18n } from '../i18n';
import type { MessageKey } from '../i18n/messages';

/** 状态文案：只存词条键，渲染期现翻 */
const STATUS_LABEL_KEYS: Record<MesWorkOrderStatus, MessageKey> = {
  RECEIVED: 'woStatus.RECEIVED',
  DISPATCHED: 'woStatus.DISPATCHED',
  IN_PROGRESS: 'woStatus.IN_PROGRESS',
  PAUSED: 'woStatus.PAUSED',
  COMPLETED: 'woStatus.COMPLETED',
  CLOSED: 'woStatus.CLOSED',
  CANCELLED: 'woStatus.CANCELLED',
};

/** 状态标签颜色 */
const STATUS_COLOR: Record<MesWorkOrderStatus, string> = {
  RECEIVED: 'blue',
  DISPATCHED: 'cyan',
  IN_PROGRESS: 'processing',
  PAUSED: 'orange',
  COMPLETED: 'green',
  CLOSED: 'default',
  CANCELLED: 'red',
};

/** 优先级文案：只存词条键 */
const PRIORITY_LABEL_KEYS: Record<MesWorkOrderPriority, MessageKey> = {
  NORMAL: 'prio.NORMAL',
  URGENT: 'prio.URGENT',
};

/** 允许删除的状态（与后端一致） */
const DELETABLE_STATUS: MesWorkOrderStatus[] = ['RECEIVED', 'CANCELLED'];

/** 时间展示：ISO 转 `YYYY-MM-DD HH:mm`，空值显示占位符 */
function formatTime(value?: string): string {
  return value ? String(value).replace('T', ' ').slice(0, 16) : '-';
}

interface ListProps {
  /** 变更后刷新列表的触发器（父组件递增） */
  refreshKey: number;
  /** 点击「新增」回调 */
  onCreate: () => void;
  /** 点击行内「编辑」回调 */
  onEdit: (item: MesWorkOrder) => void;
}

export default function List({ refreshKey, onCreate, onEdit }: ListProps) {
  const { t } = useI18n();
  // 筛选项必须在渲染期构造：模块级只算一次会把语言冻在首屏
  const statusFilter = Object.entries(STATUS_LABEL_KEYS).map(([value, labelKey]) => ({
    value,
    label: t(labelKey),
  }));
  const priorityFilter = Object.entries(PRIORITY_LABEL_KEYS).map(([value, labelKey]) => ({
    value,
    label: t(labelKey),
  }));
  const [data, setData] = useState<MesWorkOrder[]>([]);
  const [loading, setLoading] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [status, setStatus] = useState<MesWorkOrderStatus | undefined>(undefined);
  const [priority, setPriority] = useState<MesWorkOrderPriority | undefined>(undefined);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const rows = await listMesWorkOrders({ code: keyword || undefined, status, priority });
      setData(rows);
    } finally {
      setLoading(false);
    }
  }, [keyword, status, priority]);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  const handleDelete = async (id: string) => {
    try {
      await deleteMesWorkOrder(id);
      message.success(t('wo.deleteSuccess'));
      await load();
    } catch {
      message.error(t('wo.deleteFailed'));
    }
  };

  const columns: TableProps<MesWorkOrder>['columns'] = [
    { title: t('common.workOrderCode'), dataIndex: 'code', key: 'code', width: 130 },
    { title: t('wo.name'), dataIndex: 'name', key: 'name', width: 160 },
    { title: t('wo.erpOrderNo'), dataIndex: 'erpOrderNo', key: 'erpOrderNo', width: 150 },
    {
      title: t('common.material'),
      key: 'item',
      width: 180,
      render: (_, record) =>
        record.itemCode ? `${record.itemCode} ${record.itemName ?? ''}`.trim() : '-',
    },
    {
      title: t('common.plannedQuantity'),
      key: 'plannedQuantity',
      width: 120,
      render: (_, record) =>
        record.plannedQuantity === undefined || record.plannedQuantity === null
          ? '-'
          : `${record.plannedQuantity} ${record.uom ?? ''}`.trim(),
    },
    {
      title: t('common.priority'),
      dataIndex: 'priority',
      key: 'priority',
      width: 90,
      render: (value) => {
        const current = value as MesWorkOrderPriority | undefined;
        if (!current) return '-';
        return (
          <Tag color={current === 'URGENT' ? 'red' : 'default'}>
            {t(PRIORITY_LABEL_KEYS[current])}
          </Tag>
        );
      },
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (value) => {
        const current = value as MesWorkOrderStatus;
        return (
          <Tag color={STATUS_COLOR[current]}>
            {STATUS_LABEL_KEYS[current] ? t(STATUS_LABEL_KEYS[current]) : current}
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
    {
      title: t('wo.plannedEnd'),
      dataIndex: 'plannedEnd',
      key: 'plannedEnd',
      width: 150,
      render: (value) => formatTime(value as string | undefined),
    },
    { title: t('common.remark'), dataIndex: 'remark', key: 'remark' },
    {
      title: t('common.actions'),
      key: 'action',
      width: 140,
      render: (_, record) => (
        <Space size="small">
          {hasPermission('sys:mes:workorder:edit') ? (
            <Button type="link" size="small" onClick={() => onEdit(record)}>
              {t('common.edit')}
            </Button>
          ) : null}
          {hasPermission('sys:mes:workorder:delete') && DELETABLE_STATUS.includes(record.status) ? (
            <Popconfirm
              title={t('wo.confirmDelete')}
              okText={t('common.delete')}
              cancelText={t('common.cancel')}
              onConfirm={() => handleDelete(record.id)}
            >
              <Button type="link" size="small" danger>
                {t('common.delete')}
              </Button>
            </Popconfirm>
          ) : null}
        </Space>
      ),
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Input.Search
          allowClear
          placeholder={t('wo.searchPlaceholder')}
          style={{ width: 240 }}
          onSearch={(value) => setKeyword(value)}
        />
        <Select
          allowClear
          placeholder={t('common.status')}
          style={{ width: 140 }}
          options={statusFilter}
          value={status}
          onChange={(value) => setStatus(value as MesWorkOrderStatus | undefined)}
        />
        <Select
          allowClear
          placeholder={t('common.priority')}
          style={{ width: 120 }}
          options={priorityFilter}
          value={priority}
          onChange={(value) => setPriority(value as MesWorkOrderPriority | undefined)}
        />
        {hasPermission('sys:mes:workorder:add') ? (
          <Button type="primary" onClick={onCreate}>
            {t('common.create')}
          </Button>
        ) : null}
      </Space>
      <Table<MesWorkOrder>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={data}
        scroll={{ x: 1400 }}
      />
    </Space>
  );
}
