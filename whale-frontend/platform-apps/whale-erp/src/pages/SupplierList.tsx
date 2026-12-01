// 供应商列表页：ERP 供应商主数据（不是 CRM 客户）
import { useCallback, useEffect, useState } from 'react';
import { Button, Popconfirm, Space, Table, Tag, message } from 'antd';
import type { TableProps } from 'antd';
import {
  deleteErpSupplier,
  listErpSuppliers,
  type ErpSupplier,
  type ErpSupplierCategory,
} from '../api/erp';
import { hasPermission } from '../utils/permission';
import { useI18n } from '../i18n';
import type { MessageKey } from '../i18n/messages';

/** 分类文案键映射 */
const CATEGORY_LABEL: Record<ErpSupplierCategory, MessageKey> = {
  MATERIAL: 'basic.material',
  SERVICE: 'basic.service',
  OUTSOURCE: 'basic.outsource',
  LOGISTICS: 'basic.logistics',
  OTHER: 'basic.other',
};

/** 状态文案键映射 */
const STATUS_LABEL: Record<ErpSupplier['status'], MessageKey> = {
  ENABLED: 'basic.enabled',
  DISABLED: 'basic.disabled',
};

interface SupplierListProps {
  /** 变更后刷新列表的触发器（父组件递增） */
  refreshKey: number;
  /** 点击「新增」回调 */
  onCreate: () => void;
  /** 点击行内「编辑」回调 */
  onEdit: (supplier: ErpSupplier) => void;
}

export default function SupplierList({ refreshKey, onCreate, onEdit }: SupplierListProps) {
  const { t } = useI18n();
  const [data, setData] = useState<ErpSupplier[]>([]);
  const [loading, setLoading] = useState(false);
  const [version, setVersion] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await listErpSuppliers());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load, refreshKey, version]);

  const handleDelete = async (id: string) => {
    await deleteErpSupplier(id);
    message.success(t('basic.deleted'));
    setVersion((value) => value + 1);
  };

  const columns: TableProps<ErpSupplier>['columns'] = [
    { title: t('common.code'), dataIndex: 'code', key: 'code', width: 120 },
    { title: t('common.name'), dataIndex: 'name', key: 'name' },
    {
      title: t('basic.category'),
      dataIndex: 'category',
      key: 'category',
      width: 90,
      render: (value) => <Tag>{t(CATEGORY_LABEL[value as ErpSupplierCategory])}</Tag>,
    },
    { title: t('basic.contact'), dataIndex: 'contactName', key: 'contactName', width: 100 },
    { title: t('basic.contactPhone'), dataIndex: 'contactPhone', key: 'contactPhone', width: 130 },
    {
      title: t('basic.rating'),
      dataIndex: 'rating',
      key: 'rating',
      width: 80,
      render: (value) => (value ? <Tag color="blue">{value}</Tag> : '-'),
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 90,
      render: (value) => {
        const status = value as ErpSupplier['status'];
        return (
          <Tag color={status === 'ENABLED' ? 'green' : 'default'}>{t(STATUS_LABEL[status])}</Tag>
        );
      },
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 140,
      render: (_, record) => (
        <Space size="small">
          {hasPermission('sys:erp:supplier:edit') ? (
            <Button type="link" size="small" onClick={() => onEdit(record)}>
              {t('common.edit')}
            </Button>
          ) : null}
          {hasPermission('sys:erp:supplier:delete') ? (
            <Popconfirm
              title={t('basic.confirmDeleteSupplier')}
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
      {hasPermission('sys:erp:supplier:add') ? (
        <Button type="primary" onClick={onCreate}>
          {t('basic.newSupplier')}
        </Button>
      ) : null}
      <Table<ErpSupplier> rowKey="id" loading={loading} columns={columns} dataSource={data} />
    </Space>
  );
}
