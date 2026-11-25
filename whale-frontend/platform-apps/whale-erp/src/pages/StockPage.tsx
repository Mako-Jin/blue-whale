// ERP 库存页：库存余额、出入库流水与库存调整（盘盈/盘亏）
import { useCallback, useEffect, useState } from 'react';
import {
  Button,
  Form,
  Input,
  InputNumber,
  Modal,
  Select,
  Space,
  Table,
  Tabs,
  Tag,
  message,
} from 'antd';
import type { TabsProps, TableProps } from 'antd';
import {
  adjustStock,
  pageStockBalances,
  pageStockMovements,
  type StockAdjustInput,
  type StockBalanceView,
  type StockMovementView,
} from '../api/scm';
import { listErpItems, type ErpItem } from '../api/erp';
import { pageWarehouses, type ErpWarehouse } from '../api/masterdata';
import { useI18n } from '../i18n';
import { hasPermission } from '../utils/permission';
import { money, quantity } from '../utils/scm';

/** 页签入参：关键字 + 调整后刷新版本 */
interface TabProps {
  keyword: string;
  refreshKey: number;
}

/** 库存余额页签 */
function BalanceTab({ keyword, refreshKey }: TabProps) {
  const { t } = useI18n();
  const [data, setData] = useState<StockBalanceView[]>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageStockBalances({ size: 50, keyword });
      setData(page.records);
    } finally {
      setLoading(false);
    }
  }, [keyword]);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  const columns: TableProps<StockBalanceView>['columns'] = [
    { title: t('scm.common.itemCode'), dataIndex: 'itemCode', key: 'itemCode', width: 140 },
    { title: t('scm.common.itemName'), dataIndex: 'itemName', key: 'itemName' },
    { title: t('scm.common.warehouse'), dataIndex: 'warehouseId', key: 'warehouseId', width: 100 },
    {
      title: t('scm.common.balanceQty'),
      dataIndex: 'quantity',
      key: 'quantity',
      width: 120,
      render: quantity,
    },
    { title: t('scm.common.balanceAmount'), dataIndex: 'amount', key: 'amount', width: 130, render: money },
  ];

  return (
    <Table<StockBalanceView> rowKey="id" loading={loading} columns={columns} dataSource={data} />
  );
}

/** 库存流水页签 */
function MovementTab({ keyword, refreshKey }: TabProps) {
  const { t } = useI18n();
  const [data, setData] = useState<StockMovementView[]>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageStockMovements({ size: 50, keyword });
      setData(page.records);
    } finally {
      setLoading(false);
    }
  }, [keyword]);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  const columns: TableProps<StockMovementView>['columns'] = [
    { title: t('scm.stock.docNo'), dataIndex: 'docNo', key: 'docNo', width: 170 },
    { title: t('scm.stock.source'), dataIndex: 'sourceType', key: 'sourceType', width: 130 },
    { title: t('scm.common.itemCode'), dataIndex: 'itemCode', key: 'itemCode', width: 140 },
    { title: t('scm.common.itemName'), dataIndex: 'itemName', key: 'itemName' },
    {
      title: t('scm.stock.direction'),
      dataIndex: 'direction',
      key: 'direction',
      width: 90,
      render: (value) => (
        <Tag color={String(value) === 'IN' ? 'green' : 'red'}>
          {String(value) === 'IN' ? t('scm.stock.in') : t('scm.stock.out')}
        </Tag>
      ),
    },
    { title: t('scm.common.quantity'), dataIndex: 'quantity', key: 'quantity', width: 110, render: quantity },
    { title: t('scm.common.unitCost'), dataIndex: 'unitCost', key: 'unitCost', width: 110, render: money },
    { title: t('common.amount'), dataIndex: 'amount', key: 'amount', width: 120, render: money },
    { title: t('scm.stock.occurredAt'), dataIndex: 'occurredAt', key: 'occurredAt', width: 170 },
    { title: t('common.remark'), dataIndex: 'remark', key: 'remark' },
  ];

  return (
    <Table<StockMovementView> rowKey="id" loading={loading} columns={columns} dataSource={data} />
  );
}

/** 库存页 */
export default function StockPage() {
  const { t } = useI18n();
  const [keyword, setKeyword] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [adjustOpen, setAdjustOpen] = useState(false);
  const [items, setItems] = useState<ErpItem[]>([]);
  const [warehouses, setWarehouses] = useState<ErpWarehouse[]>([]);
  const [form] = Form.useForm<StockAdjustInput>();

  const openAdjust = async () => {
    const [itemList, warehousePage] = await Promise.all([
      listErpItems(),
      pageWarehouses({ size: 100 }),
    ]);
    setItems(itemList);
    setWarehouses(warehousePage.records);
    form.resetFields();
    setAdjustOpen(true);
  };

  const handleAdjust = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    await adjustStock({
      itemCode: values.itemCode,
      warehouseId: values.warehouseId,
      quantity: Number(values.quantity),
      remark: values.remark,
    });
    message.success(t('scm.stock.adjusted'));
    setAdjustOpen(false);
    setRefreshKey((value) => value + 1);
  };

  const items_: TabsProps['items'] = [
    {
      key: 'balance',
      label: t('scm.stock.tabBalance'),
      children: <BalanceTab keyword={keyword} refreshKey={refreshKey} />,
    },
    {
      key: 'movement',
      label: t('scm.stock.tabMovement'),
      children: <MovementTab keyword={keyword} refreshKey={refreshKey} />,
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Input.Search
          allowClear
          placeholder={t('scm.stock.searchPlaceholder')}
          style={{ width: 240 }}
          onSearch={(value) => setKeyword(value)}
        />
        {hasPermission('sys:erp:stock:adjust') ? (
          <Button type="primary" onClick={openAdjust}>
            {t('scm.stock.adjust')}
          </Button>
        ) : null}
      </Space>
      <Tabs items={items_} />
      <Modal
        open={adjustOpen}
        title={t('scm.stock.adjustTitle')}
        onOk={handleAdjust}
        onCancel={() => setAdjustOpen(false)}
        destroyOnHidden
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="itemCode"
            label={t('scm.common.item')}
            rules={[{ required: true, message: t('scm.common.itemRequired') }]}
          >
            <Select
              showSearch
              optionFilterProp="label"
              options={items.map((item) => ({
                value: item.code,
                label: `${item.code} ${item.name}`,
              }))}
            />
          </Form.Item>
          <Form.Item
            name="warehouseId"
            label={t('scm.common.warehouse')}
            rules={[{ required: true, message: t('scm.common.warehouseRequired') }]}
          >
            <Select
              showSearch
              optionFilterProp="label"
              options={warehouses.map((item) => ({
                value: item.id,
                label: `${item.code} ${item.name}`,
              }))}
            />
          </Form.Item>
          <Form.Item
            name="quantity"
            label={t('scm.stock.adjustQtyLabel')}
            rules={[{ required: true, message: t('scm.stock.adjustQtyRequired') }]}
          >
            <InputNumber precision={4} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={2} maxLength={255} />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}
