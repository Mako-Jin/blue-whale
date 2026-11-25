// ERP MRP 计划订单页：筛选、计划订单列表与需求追溯
import { useCallback, useEffect, useState } from 'react';
import { Button, Descriptions, Drawer, Input, Space, Table, Tag, message } from 'antd';
import type { TableProps } from 'antd';
import {
  getMrpPlannedOrder,
  pageMrpPlannedOrders,
  type MrpPlannedOrderView,
  type MrpTraceView,
} from '../api/mfg';
import { useI18n } from '../i18n';
import type { MessageKey } from '../i18n/messages';
import { quantity, scmStatusColor, scmStatusLabel } from '../utils/scm';

/** 计划订单建议类型文案键（渲染期 t() 现翻） */
const ORDER_TYPE_LABEL: Record<string, MessageKey> = {
  PURCHASE: 'mfg.mrp.typePurchase',
  PRODUCTION: 'mfg.mrp.typeProduction',
};

/** MRP 计划订单页 */
export default function MrpOrderPage() {
  const { t } = useI18n();
  const [data, setData] = useState<MrpPlannedOrderView[]>([]);
  const [loading, setLoading] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [orderType, setOrderType] = useState<string | undefined>();
  const [detail, setDetail] = useState<MrpPlannedOrderView | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageMrpPlannedOrders({ size: 50, keyword, orderType });
      setData(page.records);
    } finally {
      setLoading(false);
    }
  }, [keyword, orderType]);

  useEffect(() => {
    void load();
  }, [load]);

  const openTrace = async (id: number) => {
    setDetail(await getMrpPlannedOrder(id));
    setDetailOpen(true);
  };

  const columns: TableProps<MrpPlannedOrderView>['columns'] = [
    { title: t('mfg.mrp.orderNo'), dataIndex: 'orderNo', key: 'orderNo', width: 180 },
    {
      title: t('mfg.mrp.typeLabel'),
      dataIndex: 'orderType',
      key: 'orderType',
      width: 110,
      render: (value) => {
        const typeKey = ORDER_TYPE_LABEL[String(value)];
        return (
          <Tag color={value === 'PRODUCTION' ? 'blue' : 'orange'}>
            {typeKey ? t(typeKey) : value}
          </Tag>
        );
      },
    },
    {
      title: t('mfg.common.item'),
      key: 'item',
      render: (_, record) => `${record.itemCode}${record.itemName ? ` ${record.itemName}` : ''}`,
    },
    { title: t('mfg.common.uom'), dataIndex: 'uom', key: 'uom', width: 80 },
    { title: t('mfg.mrp.level'), dataIndex: 'itemLevel', key: 'itemLevel', width: 80 },
    {
      title: t('mfg.mrp.grossQuantity'),
      dataIndex: 'grossQuantity',
      key: 'grossQuantity',
      width: 110,
      render: quantity,
    },
    {
      title: t('mfg.mrp.availableQuantity'),
      dataIndex: 'availableQuantity',
      key: 'availableQuantity',
      width: 110,
      render: quantity,
    },
    { title: t('mfg.mrp.netQuantity'), dataIndex: 'netQuantity', key: 'netQuantity', width: 110, render: quantity },
    { title: t('mfg.mrp.demandDate'), dataIndex: 'needDate', key: 'needDate', width: 110 },
    {
      title: t('mfg.common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (value) => (
        <Tag color={scmStatusColor(String(value))}>{scmStatusLabel(String(value), t)}</Tag>
      ),
    },
    {
      title: t('mfg.common.action'),
      key: 'action',
      width: 120,
      render: (_, record) => (
        <Button type="link" size="small" onClick={() => openTrace(record.id)}>
          {t('mfg.order.viewTrace')}
        </Button>
      ),
    },
  ];

  const traceColumns: TableProps<MrpTraceView>['columns'] = [
    { title: t('mfg.order.sourceDemandLine'), dataIndex: 'demandLineNo', key: 'demandLineNo', width: 110 },
    { title: t('mfg.order.bomPath'), dataIndex: 'bomPath', key: 'bomPath', width: 130 },
    { title: t('mfg.mrp.level'), dataIndex: 'depth', key: 'depth', width: 80 },
    { title: t('mfg.order.unitUsage'), dataIndex: 'unitQty', key: 'unitQty', width: 130, render: quantity },
    {
      title: t('mfg.order.lossRate'),
      dataIndex: 'lossRate',
      key: 'lossRate',
      width: 110,
      render: quantity,
    },
    {
      title: t('mfg.order.contribution'),
      dataIndex: 'grossQuantity',
      key: 'grossQuantity',
      width: 130,
      render: quantity,
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Input.Search
          allowClear
          placeholder={t('mfg.order.searchPlaceholder')}
          style={{ width: 240 }}
          onSearch={(value) => setKeyword(value)}
        />
        <Button onClick={() => setOrderType(undefined)} type={orderType ? 'default' : 'primary'}>
          {t('mfg.common.all')}
        </Button>
        <Button
          onClick={() => setOrderType('PURCHASE')}
          type={orderType === 'PURCHASE' ? 'primary' : 'default'}
        >
          {t('mfg.mrp.typePurchase')}
        </Button>
        <Button
          onClick={() => setOrderType('PRODUCTION')}
          type={orderType === 'PRODUCTION' ? 'primary' : 'default'}
        >
          {t('mfg.mrp.typeProduction')}
        </Button>
        <Button onClick={() => message.info(t('mfg.order.infoMessage'))}>
          {t('mfg.order.infoButton')}
        </Button>
      </Space>
      <Table<MrpPlannedOrderView>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={data}
      />
      <Drawer
        open={detailOpen}
        title={detail ? t('mfg.order.detailTitle', { orderNo: detail.orderNo }) : t('mfg.order.detailTitleFallback')}
        width={1000}
        onClose={() => setDetailOpen(false)}
        destroyOnHidden
      >
        {detail ? (
          <Space direction="vertical" size="middle" style={{ width: '100%' }}>
            <Descriptions column={2} size="small" bordered>
              <Descriptions.Item label={t('mfg.mrp.typeLabel')}>
                <Tag color={detail.orderType === 'PRODUCTION' ? 'blue' : 'orange'}>
                  {ORDER_TYPE_LABEL[detail.orderType] ? t(ORDER_TYPE_LABEL[detail.orderType]) : detail.orderType}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label={t('mfg.common.status')}>
                <Tag color={scmStatusColor(detail.status)}>
                  {scmStatusLabel(detail.status, t)}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label={t('mfg.common.item')}>
                {detail.itemCode} {detail.itemName ?? ''}
              </Descriptions.Item>
              <Descriptions.Item label={t('mfg.common.uom')}>{detail.uom ?? '-'}</Descriptions.Item>
              <Descriptions.Item label="BOM">
                {detail.bomNo ? `${detail.bomNo} / ${detail.bomVersion}` : '-'}
              </Descriptions.Item>
              <Descriptions.Item label={t('mfg.order.bomMinLevel')}>{detail.itemLevel ?? '-'}</Descriptions.Item>
              <Descriptions.Item label={t('mfg.mrp.grossQuantity')}>{quantity(detail.grossQuantity)}</Descriptions.Item>
              <Descriptions.Item label={t('mfg.mrp.availableQuantity')}>
                {quantity(detail.availableQuantity)}
              </Descriptions.Item>
              <Descriptions.Item label={t('mfg.mrp.netQuantity')}>{quantity(detail.netQuantity)}</Descriptions.Item>
              <Descriptions.Item label={t('mfg.mrp.demandDate')}>{detail.needDate}</Descriptions.Item>
            </Descriptions>
            <Table<MrpTraceView>
              rowKey={(record) => `${record.demandLineNo}-${record.bomPath}`}
              size="small"
              title={() => t('mfg.order.trace')}
              columns={traceColumns}
              dataSource={detail.traces ?? []}
              pagination={false}
            />
          </Space>
        ) : null}
      </Drawer>
    </Space>
  );
}
