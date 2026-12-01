// ERP 列表页：antd Table 展示物料列表，数据来自占位 API 层
import { useCallback, useEffect, useState } from 'react';
import { Button, Space, Table, Tag } from 'antd';
import type { TableProps } from 'antd';
import { listErpItems, type ErpItem } from '../api/erp';
import { hasPermission } from '../utils/permission';
import { useI18n } from '../i18n';
import type { MessageKey } from '../i18n/messages';

/** 状态文案键映射 */
const STATUS_LABEL: Record<ErpItem['status'], MessageKey> = {
  ENABLED: 'basic.enabled',
  DISABLED: 'basic.disabled',
};

interface ListProps {
  /** 变更后刷新列表的触发器（父组件递增） */
  refreshKey: number;
  /** 点击「新增」回调 */
  onCreate: () => void;
  /** 点击行内「编辑」回调 */
  onEdit: (item: ErpItem) => void;
}

export default function List({ refreshKey, onCreate, onEdit }: ListProps) {
  const { t } = useI18n();
  const [data, setData] = useState<ErpItem[]>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const rows = await listErpItems();
      setData(rows);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  const columns: TableProps<ErpItem>['columns'] = [
    { title: t('common.code'), dataIndex: 'code', key: 'code' },
    { title: t('common.name'), dataIndex: 'name', key: 'name' },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      render: (value) => {
        const status = value as ErpItem['status'];
        return (
          <Tag color={status === 'ENABLED' ? 'green' : 'default'}>{t(STATUS_LABEL[status])}</Tag>
        );
      },
    },
    { title: t('common.remark'), dataIndex: 'remark', key: 'remark' },
    {
      title: t('common.actions'),
      key: 'action',
      width: 120,
      render: (_, record) =>
        hasPermission('sys:erp:item:edit') ? (
          <Button type="link" onClick={() => onEdit(record)}>
            {t('common.edit')}
          </Button>
        ) : null,
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      {hasPermission('sys:erp:item:add') ? (
        <Button type="primary" onClick={onCreate}>
          {t('common.create')}
        </Button>
      ) : null}
      <Table<ErpItem> rowKey="id" loading={loading} columns={columns} dataSource={data} />
    </Space>
  );
}
