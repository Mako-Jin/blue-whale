// ERP 物料与库存回显：ERP 不可用时展示降级提示，不阻断零件页
import { useEffect, useState } from 'react';
import { Alert, Descriptions, Modal, Table, Tag } from 'antd';
import type { TableProps } from 'antd';
import {
  getPartErpStock,
  type PartErpStock,
  type PartErpWarehouse,
  type PdmPart,
} from '../../api/part';
import { useI18n } from '../../i18n';
import type { MessageKey } from '../../i18n/messages';

/** 仓库列：标题只存词条键，渲染期现翻 */
const WAREHOUSE_COLUMNS: Array<{
  titleKey: MessageKey;
  dataIndex: keyof PartErpWarehouse;
  width?: number;
}> = [
  { titleKey: 'part.warehouseId', dataIndex: 'warehouseId', width: 100 },
  { titleKey: 'part.warehouseCode', dataIndex: 'warehouseCode', width: 140 },
  { titleKey: 'part.warehouseName', dataIndex: 'warehouseName' },
  { titleKey: 'part.quantity', dataIndex: 'quantity', width: 120 },
];

interface ErpStockModalProps {
  part: PdmPart | null;
  onClose: () => void;
}

export default function ErpStockModal({ part, onClose }: ErpStockModalProps) {
  const { t } = useI18n();
  const [data, setData] = useState<PartErpStock | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!part) {
      setData(null);
      return;
    }
    setLoading(true);
    getPartErpStock(part.id)
      .then(setData)
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [part]);

  const warehouseColumns: TableProps<PartErpWarehouse>['columns'] = WAREHOUSE_COLUMNS.map(
    (column) => ({
      title: t(column.titleKey),
      dataIndex: column.dataIndex,
      width: column.width,
      render: (value?: string | number) => value || '—',
    }),
  );

  return (
    <Modal
      title={part ? t('part.erpStockOf', { code: part.code }) : t('part.erpStock')}
      open={part !== null}
      onCancel={onClose}
      footer={null}
      width={720}
      destroyOnHidden
    >
      {data?.degraded ? (
        <Alert type="warning" showIcon message={data.message || t('part.erpUnavailable')} />
      ) : null}
      <Descriptions column={2} size="small" style={{ marginTop: 12 }}>
        <Descriptions.Item label={t('part.erpItemCode')}>
          {data?.erpItemCode || '—'}
        </Descriptions.Item>
        <Descriptions.Item label={t('part.itemStatus')}>
          {data?.itemExists ? (
            <Tag color={data.itemStatus === 'ENABLED' ? 'green' : 'default'}>
              {data.itemStatus || t('part.itemExists')}
            </Tag>
          ) : (
            <Tag>{t('part.notSynced')}</Tag>
          )}
        </Descriptions.Item>
        <Descriptions.Item label={t('part.itemName')}>{data?.itemName || '—'}</Descriptions.Item>
        <Descriptions.Item label={t('part.totalQuantity')}>
          {data ? data.totalQuantity : '—'}
        </Descriptions.Item>
      </Descriptions>
      <Table<PartErpWarehouse>
        rowKey={(row) => `${row.warehouseId ?? 'unknown'}-${row.warehouseCode ?? ''}`}
        size="small"
        loading={loading}
        columns={warehouseColumns}
        dataSource={data?.warehouses ?? []}
        pagination={false}
        locale={{ emptyText: t('part.noStock') }}
        style={{ marginTop: 12 }}
      />
    </Modal>
  );
}
