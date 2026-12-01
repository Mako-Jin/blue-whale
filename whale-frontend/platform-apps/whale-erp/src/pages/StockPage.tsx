// ERP 库存页：库存余额、出入库流水、批次追溯与库存调整（盘盈/盘亏）
import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Button,
  Descriptions,
  Drawer,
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
import type { TableProps, TabsProps } from 'antd';
import {
  adjustStock,
  pageStockBalances,
  pageStockBatches,
  pageStockMovements,
  traceStockBatch,
  type BatchTraceView,
  type StockAdjustInput,
  type StockBalanceView,
  type StockBatchView,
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

/** 库存余额页签入参：关键字 + 仓库过滤 + 调整后刷新版本 */
interface BalanceTabProps extends TabProps {
  warehouseId?: number;
}

/** 库存余额页签 */
function BalanceTab({ keyword, warehouseId, refreshKey }: BalanceTabProps) {
  const { t } = useI18n();
  const [data, setData] = useState<StockBalanceView[]>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageStockBalances({ size: 50, keyword, warehouseId });
      setData(page.records);
    } finally {
      setLoading(false);
    }
  }, [keyword, warehouseId]);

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
    {
      title: t('scm.common.balanceAmount'),
      dataIndex: 'amount',
      key: 'amount',
      width: 130,
      render: money,
    },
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
    { title: t('scm.batch.batchNo'), dataIndex: 'batchNo', key: 'batchNo', width: 130 },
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
    {
      title: t('scm.common.quantity'),
      dataIndex: 'quantity',
      key: 'quantity',
      width: 110,
      render: quantity,
    },
    {
      title: t('scm.common.unitCost'),
      dataIndex: 'unitCost',
      key: 'unitCost',
      width: 110,
      render: money,
    },
    { title: t('common.amount'), dataIndex: 'amount', key: 'amount', width: 120, render: money },
    { title: t('scm.stock.occurredAt'), dataIndex: 'occurredAt', key: 'occurredAt', width: 170 },
    { title: t('common.remark'), dataIndex: 'remark', key: 'remark' },
  ];

  return (
    <Table<StockMovementView> rowKey="id" loading={loading} columns={columns} dataSource={data} />
  );
}

/** 批次登记页签 */
function BatchTab({
  keyword,
  refreshKey,
  onTrace,
}: TabProps & { onTrace: (batch: StockBatchView) => void }) {
  const { t } = useI18n();
  const [data, setData] = useState<StockBatchView[]>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageStockBatches({ size: 50, keyword });
      setData(page.records);
    } finally {
      setLoading(false);
    }
  }, [keyword]);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  const columns: TableProps<StockBatchView>['columns'] = [
    { title: t('scm.batch.batchNo'), dataIndex: 'batchNo', key: 'batchNo', width: 140 },
    { title: t('scm.common.itemCode'), dataIndex: 'itemCode', key: 'itemCode', width: 140 },
    { title: t('scm.common.itemName'), dataIndex: 'itemName', key: 'itemName' },
    {
      title: t('scm.batch.productionDate'),
      dataIndex: 'productionDate',
      key: 'productionDate',
      width: 120,
    },
    { title: t('scm.batch.expiryDate'), dataIndex: 'expiryDate', key: 'expiryDate', width: 120 },
    {
      title: t('scm.batch.quantity'),
      dataIndex: 'quantity',
      key: 'quantity',
      width: 120,
      render: quantity,
    },
    { title: t('scm.batch.source'), dataIndex: 'sourceType', key: 'sourceType', width: 150 },
    {
      title: t('common.actions'),
      key: 'action',
      width: 100,
      render: (_, record) =>
        hasPermission('sys:erp:stock:batch:trace') ? (
          <Button type="link" size="small" onClick={() => onTrace(record)}>
            {t('scm.batch.trace')}
          </Button>
        ) : null,
    },
  ];

  return (
    <Table<StockBatchView> rowKey="id" loading={loading} columns={columns} dataSource={data} />
  );
}

/** 库存页 */
export default function StockPage() {
  const { t } = useI18n();
  const [searchParams] = useSearchParams();
  const [keyword, setKeyword] = useState(searchParams.get('keyword') ?? '');
  const [warehouseId, setWarehouseId] = useState<number | undefined>(() => {
    const value = searchParams.get('warehouseId');
    const parsed = Number(value);
    return value && Number.isFinite(parsed) ? parsed : undefined;
  });
  const [refreshKey, setRefreshKey] = useState(0);
  const [adjustOpen, setAdjustOpen] = useState(false);
  const [items, setItems] = useState<ErpItem[]>([]);
  const [warehouses, setWarehouses] = useState<ErpWarehouse[]>([]);
  const [traceOpen, setTraceOpen] = useState(false);
  const [traceLoading, setTraceLoading] = useState(false);
  const [trace, setTrace] = useState<BatchTraceView | null>(null);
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

  const handleTrace = async (batch: StockBatchView) => {
    setTraceOpen(true);
    setTrace(null);
    setTraceLoading(true);
    try {
      setTrace(await traceStockBatch(batch.id));
    } finally {
      setTraceLoading(false);
    }
  };

  const traceColumns: TableProps<StockMovementView>['columns'] = [
    { title: t('scm.stock.docNo'), dataIndex: 'docNo', key: 'docNo', width: 160 },
    { title: t('scm.stock.source'), dataIndex: 'sourceType', key: 'sourceType', width: 130 },
    { title: t('scm.common.warehouse'), dataIndex: 'warehouseId', key: 'warehouseId', width: 90 },
    {
      title: t('scm.common.quantity'),
      dataIndex: 'quantity',
      key: 'quantity',
      width: 110,
      render: quantity,
    },
    {
      title: t('scm.common.unitCost'),
      dataIndex: 'unitCost',
      key: 'unitCost',
      width: 110,
      render: money,
    },
    { title: t('scm.stock.occurredAt'), dataIndex: 'occurredAt', key: 'occurredAt', width: 170 },
    { title: t('common.remark'), dataIndex: 'remark', key: 'remark' },
  ];

  const items_: TabsProps['items'] = [
    {
      key: 'balance',
      label: t('scm.stock.tabBalance'),
      children: <BalanceTab keyword={keyword} warehouseId={warehouseId} refreshKey={refreshKey} />,
    },
    {
      key: 'movement',
      label: t('scm.stock.tabMovement'),
      children: <MovementTab keyword={keyword} refreshKey={refreshKey} />,
    },
    {
      key: 'batch',
      label: t('scm.stock.tabBatch'),
      children: <BatchTab keyword={keyword} refreshKey={refreshKey} onTrace={handleTrace} />,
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
        {warehouseId !== undefined ? (
          <Tag closable onClose={() => setWarehouseId(undefined)}>
            {t('scm.common.warehouse')} #{warehouseId}
          </Tag>
        ) : null}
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
      <Drawer
        open={traceOpen}
        width={900}
        title={
          trace
            ? t('scm.batch.traceTitle', { no: trace.batch.batchNo })
            : t('scm.batch.traceTitlePlain')
        }
        onClose={() => setTraceOpen(false)}
        destroyOnHidden
      >
        {traceLoading ? null : trace ? (
          <Space direction="vertical" size="large" style={{ width: '100%' }}>
            <Descriptions column={2} size="small" bordered>
              <Descriptions.Item label={t('scm.batch.batchNo')}>
                {trace.batch.batchNo}
              </Descriptions.Item>
              <Descriptions.Item label={t('scm.common.item')}>
                {`${trace.batch.itemCode} ${trace.batch.itemName}`}
              </Descriptions.Item>
              <Descriptions.Item label={t('scm.batch.productionDate')}>
                {trace.batch.productionDate ?? '-'}
              </Descriptions.Item>
              <Descriptions.Item label={t('scm.batch.expiryDate')}>
                {trace.batch.expiryDate ?? '-'}
              </Descriptions.Item>
              <Descriptions.Item label={t('scm.batch.quantity')}>
                {quantity(trace.batch.quantity)}
              </Descriptions.Item>
              <Descriptions.Item label={t('scm.batch.source')}>
                {trace.batch.sourceType ?? '-'}
              </Descriptions.Item>
            </Descriptions>
            <div>
              <h4>{t('scm.batch.inbound')}</h4>
              <Table<StockMovementView>
                rowKey="id"
                size="small"
                pagination={false}
                columns={traceColumns}
                dataSource={trace.inbound}
              />
            </div>
            <div>
              <h4>{t('scm.batch.outbound')}</h4>
              <Table<StockMovementView>
                rowKey="id"
                size="small"
                pagination={false}
                columns={traceColumns}
                dataSource={trace.outbound}
              />
            </div>
          </Space>
        ) : null}
      </Drawer>
    </Space>
  );
}
