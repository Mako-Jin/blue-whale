// OA 请假列表：分页 + 单号/状态筛选；PENDING 可编辑、通过、驳回、删除
import { useCallback, useEffect, useState } from 'react';
import { App, Button, Input, Popconfirm, Select, Space, Table, Tag } from 'antd';
import type { TableProps } from 'antd';
import {
  deleteLeave,
  pageLeaves,
  updateLeaveStatus,
  type OaLeave,
  type OaLeaveStatus,
} from '../api/oa';
import { hasPermission } from '../utils/permission';
import { useI18n } from '../i18n';
import { tt } from '../i18n/t';
import { enumOptions, labelOf, FLOW_STATUS_LABEL_KEYS, LEAVE_TYPE_LABEL_KEYS } from '../utils/dict';

/** 状态颜色 */
const STATUS_COLOR: Record<OaLeaveStatus, string> = {
  PENDING: 'processing',
  APPROVED: 'success',
  REJECTED: 'error',
  CANCELLED: 'default',
};

interface ListProps {
  /** 父组件保存成功后 +1，触发重新查询 */
  refreshKey: number;
  /** 新增入口 */
  onCreate: () => void;
  /** 编辑入口 */
  onEdit: (leave: OaLeave) => void;
}

interface ListQuery {
  current: number;
  size: number;
  code: string;
  status: OaLeaveStatus | '';
}

export default function List({ refreshKey, onCreate, onEdit }: ListProps) {
  const { message } = App.useApp();
  const { t } = useI18n();
  const [data, setData] = useState<OaLeave[]>([]);
  const [total, setTotal] = useState(0);
  const [query, setQuery] = useState<ListQuery>({ current: 1, size: 10, code: '', status: '' });
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageLeaves(query);
      setData(page.records);
      setTotal(page.total);
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('leave.queryFailed'));
      setData([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [query, message, t]);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  /** 审批 / 撤销 */
  const changeStatus = async (record: OaLeave, status: OaLeaveStatus) => {
    try {
      await updateLeaveStatus(record.id, status);
      // 非组件上下文用 tt()：现读语言，也不必把 t 塞进依赖数组
      message.success(
        tt('leave.statusChanged', { status: labelOf(FLOW_STATUS_LABEL_KEYS, status, tt) }),
      );
      await load();
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('leave.statusChangeFailed'));
    }
  };

  /** 删除（逻辑删除） */
  const remove = async (record: OaLeave) => {
    try {
      await deleteLeave(record.id);
      message.success(tt('common.deleted'));
      await load();
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('leave.deleteFailed'));
    }
  };

  const columns: TableProps<OaLeave>['columns'] = [
    { title: t('leave.col.code'), dataIndex: 'code', key: 'code' },
    { title: t('leave.col.applicant'), dataIndex: 'applicant', key: 'applicant', width: 120 },
    {
      title: t('leave.col.type'),
      dataIndex: 'leaveType',
      key: 'leaveType',
      width: 110,
      render: (value: string) => <Tag>{labelOf(LEAVE_TYPE_LABEL_KEYS, value, t)}</Tag>,
    },
    {
      title: t('leave.col.range'),
      key: 'range',
      width: 200,
      render: (_value, record) => `${record.startDate} ~ ${record.endDate}`,
    },
    {
      title: t('leave.col.period'),
      key: 'period',
      width: 240,
      // AM / PM 是国际通行缩写，不进词条
      render: (_value, record) =>
        `${record.startDate} ${record.startPeriod ?? 'AM'} ~ ${record.endDate} ${
          record.endPeriod ?? 'PM'
        }`,
    },
    { title: t('leave.col.days'), dataIndex: 'days', key: 'days', width: 80 },
    { title: t('leave.col.reason'), dataIndex: 'reason', key: 'reason', ellipsis: true },
    {
      title: t('leave.col.status'),
      dataIndex: 'status',
      key: 'status',
      width: 110,
      render: (value: OaLeaveStatus) => (
        <Tag color={STATUS_COLOR[value]}>{labelOf(FLOW_STATUS_LABEL_KEYS, value, t)}</Tag>
      ),
    },
    {
      title: t('leave.col.actions'),
      key: 'action',
      width: 220,
      render: (_value, record) => {
        const pending = record.status === 'PENDING';
        return (
          <Space size={4}>
            {hasPermission('sys:oa:leave:edit') ? (
              <Button type="link" size="small" disabled={!pending} onClick={() => onEdit(record)}>
                {t('common.edit')}
              </Button>
            ) : null}
            {hasPermission('sys:oa:leave:edit') ? (
              <Popconfirm
                title={t('leave.confirmApprove')}
                disabled={!pending}
                onConfirm={() => void changeStatus(record, 'APPROVED')}
              >
                <Button type="link" size="small" disabled={!pending}>
                  {t('leave.approve')}
                </Button>
              </Popconfirm>
            ) : null}
            {hasPermission('sys:oa:leave:edit') ? (
              <Popconfirm
                title={t('leave.confirmReject')}
                disabled={!pending}
                onConfirm={() => void changeStatus(record, 'REJECTED')}
              >
                <Button type="link" size="small" danger disabled={!pending}>
                  {t('leave.reject')}
                </Button>
              </Popconfirm>
            ) : null}
            {hasPermission('sys:oa:leave:delete') ? (
              <Popconfirm
                title={t('leave.confirmDelete')}
                disabled={!pending}
                onConfirm={() => void remove(record)}
              >
                <Button type="link" size="small" danger disabled={!pending}>
                  {t('common.delete')}
                </Button>
              </Popconfirm>
            ) : null}
          </Space>
        );
      },
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Input.Search
          allowClear
          placeholder={t('leave.searchPlaceholder')}
          style={{ width: 220 }}
          onSearch={(value) => setQuery((prev) => ({ ...prev, current: 1, code: value.trim() }))}
        />
        <Select
          allowClear
          placeholder={t('leave.statusPlaceholder')}
          style={{ width: 140 }}
          value={query.status || undefined}
          options={enumOptions(FLOW_STATUS_LABEL_KEYS, t)}
          onChange={(value) =>
            setQuery((prev) => ({ ...prev, current: 1, status: (value as OaLeaveStatus) ?? '' }))
          }
        />
        {hasPermission('sys:oa:leave:add') ? (
          <Button type="primary" onClick={onCreate}>
            {t('leave.create')}
          </Button>
        ) : null}
        <Button onClick={() => void load()}>{t('common.refresh')}</Button>
      </Space>
      <Table<OaLeave>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={data}
        scroll={{ x: 'max-content' }}
        pagination={{
          current: query.current,
          pageSize: query.size,
          total,
          showSizeChanger: true,
          onChange: (page, pageSize) =>
            setQuery((prev) => ({ ...prev, current: page, size: pageSize })),
        }}
      />
    </Space>
  );
}
