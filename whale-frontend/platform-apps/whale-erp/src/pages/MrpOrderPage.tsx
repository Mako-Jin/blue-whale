// ERP MRP 计划订单页：筛选、计划订单列表、需求追溯与转采购/转生产
import { useCallback, useEffect, useState } from 'react';
import {
  Button,
  Checkbox,
  DatePicker,
  Descriptions,
  Drawer,
  Form,
  Input,
  InputNumber,
  Modal,
  Select,
  Space,
  Table,
  Tag,
  message,
} from 'antd';
import type { TableProps } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import {
  convertMrpOrderToProduction,
  convertMrpOrderToPurchase,
  getMrpPlannedOrder,
  pageMrpPlannedOrders,
  type MrpPlannedOrderView,
  type MrpTraceView,
} from '../api/mfg';
import { listErpItems, listErpSuppliers, type ErpItem, type ErpSupplier } from '../api/erp';
import { pageWarehouses, type ErpWarehouse } from '../api/masterdata';
import { useI18n } from '../i18n';
import type { MessageKey } from '../i18n/messages';
import { hasPermission } from '../utils/permission';
import { quantity, scmStatusColor, scmStatusLabel } from '../utils/scm';

/** 计划订单建议类型文案键（渲染期 t() 现翻） */
const ORDER_TYPE_LABEL: Record<string, MessageKey> = {
  PURCHASE: 'mfg.mrp.typePurchase',
  PRODUCTION: 'mfg.mrp.typeProduction',
};

/** 转单目标类型文案键 */
const CONVERT_TYPE_LABEL: Record<string, MessageKey> = {
  PURCHASE_REQUISITION: 'mfg.mrp.convertTypePurchase',
  PRODUCTION_ORDER: 'mfg.mrp.convertTypeProduction',
};

/** 转采购申请表单值 */
interface PurchaseConvertFormValues {
  supplierId: number;
  warehouseId: number;
  unitPrice?: number;
  docDate: Dayjs;
  requiredDate?: Dayjs;
  currency?: string;
  remark?: string;
}

/** 生产用料表单值 */
interface MaterialFormValues {
  itemCode: string;
  requiredQuantity?: number;
  uom?: string;
  backflush?: boolean;
}

/** 转生产订单表单值 */
interface ProductionConvertFormValues {
  issueWarehouseId: number;
  targetWarehouseId: number;
  planStartDate: Dayjs;
  planEndDate?: Dayjs;
  remark?: string;
  materials: MaterialFormValues[];
}

/** MRP 计划订单页 */
export default function MrpOrderPage() {
  const { t } = useI18n();
  const [data, setData] = useState<MrpPlannedOrderView[]>([]);
  const [loading, setLoading] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [orderType, setOrderType] = useState<string | undefined>();
  const [detail, setDetail] = useState<MrpPlannedOrderView | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [convertOpen, setConvertOpen] = useState(false);
  const [convertKind, setConvertKind] = useState<'purchase' | 'production'>('purchase');
  const [convertTarget, setConvertTarget] = useState<MrpPlannedOrderView | null>(null);
  const [suppliers, setSuppliers] = useState<ErpSupplier[]>([]);
  const [warehouses, setWarehouses] = useState<ErpWarehouse[]>([]);
  const [items, setItems] = useState<ErpItem[]>([]);
  const [purchaseForm] = Form.useForm<PurchaseConvertFormValues>();
  const [productionForm] = Form.useForm<ProductionConvertFormValues>();

  const canConvert = hasPermission('sys:erp:mrp:order:convert');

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

  const openConvertPurchase = async (record: MrpPlannedOrderView) => {
    const [supplierList, warehousePage] = await Promise.all([
      listErpSuppliers(),
      pageWarehouses({ size: 100 }),
    ]);
    setSuppliers(supplierList);
    setWarehouses(warehousePage.records);
    purchaseForm.resetFields();
    purchaseForm.setFieldsValue({
      docDate: dayjs(),
      requiredDate: record.needDate ? dayjs(record.needDate) : undefined,
      currency: 'CNY',
    });
    setConvertTarget(record);
    setConvertKind('purchase');
    setConvertOpen(true);
  };

  const openConvertProduction = async (record: MrpPlannedOrderView) => {
    const [warehousePage, itemList] = await Promise.all([
      pageWarehouses({ size: 100 }),
      listErpItems(),
    ]);
    setWarehouses(warehousePage.records);
    setItems(itemList);
    productionForm.resetFields();
    productionForm.setFieldsValue({
      planStartDate: dayjs(),
      planEndDate: record.needDate ? dayjs(record.needDate) : undefined,
      materials: [{ itemCode: '', requiredQuantity: 1 }],
    });
    setConvertTarget(record);
    setConvertKind('production');
    setConvertOpen(true);
  };

  const handleConvertPurchase = async () => {
    if (!convertTarget) return;
    const values = await purchaseForm.validateFields().catch(() => null);
    if (!values) return;
    const converted = await convertMrpOrderToPurchase(convertTarget.id, {
      supplierId: values.supplierId,
      warehouseId: values.warehouseId,
      unitPrice: Number(values.unitPrice ?? 0),
      docDate: values.docDate?.format('YYYY-MM-DD'),
      requiredDate: values.requiredDate?.format('YYYY-MM-DD'),
      currency: values.currency,
      remark: values.remark,
    });
    message.success(t('mfg.mrp.convertPurchaseDone', { no: converted.convertedOrderNo ?? '' }));
    setConvertOpen(false);
    void load();
  };

  const handleConvertProduction = async () => {
    if (!convertTarget) return;
    const values = await productionForm.validateFields().catch(() => null);
    if (!values) return;
    const converted = await convertMrpOrderToProduction(convertTarget.id, {
      issueWarehouseId: values.issueWarehouseId,
      targetWarehouseId: values.targetWarehouseId,
      planStartDate: values.planStartDate.format('YYYY-MM-DD'),
      planEndDate: values.planEndDate?.format('YYYY-MM-DD'),
      remark: values.remark,
      materials: values.materials.map((material) => ({
        itemCode: material.itemCode,
        requiredQuantity: Number(material.requiredQuantity ?? 0),
        uom: material.uom,
        backflush: Boolean(material.backflush),
      })),
    });
    message.success(t('mfg.mrp.convertProductionDone', { no: converted.convertedOrderNo ?? '' }));
    setConvertOpen(false);
    void load();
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
    {
      title: t('mfg.mrp.netQuantity'),
      dataIndex: 'netQuantity',
      key: 'netQuantity',
      width: 110,
      render: quantity,
    },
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
      width: 220,
      render: (_, record) => (
        <Space size="small">
          <Button type="link" size="small" onClick={() => openTrace(record.id)}>
            {t('mfg.order.viewTrace')}
          </Button>
          {record.status === 'PLANNED' && record.orderType === 'PURCHASE' && canConvert ? (
            <Button type="link" size="small" onClick={() => openConvertPurchase(record)}>
              {t('mfg.mrp.convertPurchase')}
            </Button>
          ) : null}
          {record.status === 'PLANNED' && record.orderType === 'PRODUCTION' && canConvert ? (
            <Button type="link" size="small" onClick={() => openConvertProduction(record)}>
              {t('mfg.mrp.convertProduction')}
            </Button>
          ) : null}
        </Space>
      ),
    },
  ];

  const traceColumns: TableProps<MrpTraceView>['columns'] = [
    {
      title: t('mfg.order.sourceDemandLine'),
      dataIndex: 'demandLineNo',
      key: 'demandLineNo',
      width: 110,
    },
    { title: t('mfg.order.bomPath'), dataIndex: 'bomPath', key: 'bomPath', width: 130 },
    { title: t('mfg.mrp.level'), dataIndex: 'depth', key: 'depth', width: 80 },
    {
      title: t('mfg.order.unitUsage'),
      dataIndex: 'unitQty',
      key: 'unitQty',
      width: 130,
      render: quantity,
    },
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
        title={
          detail
            ? t('mfg.order.detailTitle', { orderNo: detail.orderNo })
            : t('mfg.order.detailTitleFallback')
        }
        width={1000}
        onClose={() => setDetailOpen(false)}
        destroyOnHidden
      >
        {detail ? (
          <Space direction="vertical" size="middle" style={{ width: '100%' }}>
            <Descriptions column={2} size="small" bordered>
              <Descriptions.Item label={t('mfg.mrp.typeLabel')}>
                <Tag color={detail.orderType === 'PRODUCTION' ? 'blue' : 'orange'}>
                  {ORDER_TYPE_LABEL[detail.orderType]
                    ? t(ORDER_TYPE_LABEL[detail.orderType])
                    : detail.orderType}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label={t('mfg.common.status')}>
                <Tag color={scmStatusColor(detail.status)}>{scmStatusLabel(detail.status, t)}</Tag>
              </Descriptions.Item>
              <Descriptions.Item label={t('mfg.common.item')}>
                {detail.itemCode} {detail.itemName ?? ''}
              </Descriptions.Item>
              <Descriptions.Item label={t('mfg.common.uom')}>{detail.uom ?? '-'}</Descriptions.Item>
              <Descriptions.Item label="BOM">
                {detail.bomNo ? `${detail.bomNo} / ${detail.bomVersion}` : '-'}
              </Descriptions.Item>
              <Descriptions.Item label={t('mfg.order.bomMinLevel')}>
                {detail.itemLevel ?? '-'}
              </Descriptions.Item>
              <Descriptions.Item label={t('mfg.mrp.grossQuantity')}>
                {quantity(detail.grossQuantity)}
              </Descriptions.Item>
              <Descriptions.Item label={t('mfg.mrp.availableQuantity')}>
                {quantity(detail.availableQuantity)}
              </Descriptions.Item>
              <Descriptions.Item label={t('mfg.mrp.netQuantity')}>
                {quantity(detail.netQuantity)}
              </Descriptions.Item>
              <Descriptions.Item label={t('mfg.mrp.demandDate')}>
                {detail.needDate}
              </Descriptions.Item>
              {detail.convertedType ? (
                <Descriptions.Item label={t('mfg.mrp.convertType')}>
                  {CONVERT_TYPE_LABEL[detail.convertedType]
                    ? t(CONVERT_TYPE_LABEL[detail.convertedType])
                    : detail.convertedType}
                </Descriptions.Item>
              ) : null}
              {detail.convertedOrderNo ? (
                <Descriptions.Item label={t('mfg.mrp.convertOrderNo')}>
                  {detail.convertedOrderNo}
                </Descriptions.Item>
              ) : null}
              {detail.convertedAt ? (
                <Descriptions.Item label={t('mfg.mrp.convertAt')}>
                  {detail.convertedAt}
                </Descriptions.Item>
              ) : null}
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
      <Modal
        open={convertOpen && convertKind === 'purchase'}
        title={
          convertTarget
            ? t('mfg.mrp.convertPurchaseTitle', { no: convertTarget.orderNo })
            : t('mfg.mrp.convertPurchase')
        }
        width={760}
        onOk={handleConvertPurchase}
        onCancel={() => setConvertOpen(false)}
        destroyOnHidden
      >
        <Form form={purchaseForm} layout="vertical">
          <Space size="large" wrap>
            <Form.Item
              name="supplierId"
              label={t('scm.common.supplier')}
              rules={[{ required: true, message: t('mfg.mrp.supplierRequired') }]}
            >
              <Select
                showSearch
                optionFilterProp="label"
                style={{ width: 240 }}
                options={suppliers.map((item) => ({
                  value: Number(item.id),
                  label: `${item.code} ${item.name}`,
                }))}
              />
            </Form.Item>
            <Form.Item
              name="warehouseId"
              label={t('scm.po.receiveWarehouse')}
              rules={[{ required: true, message: t('scm.common.warehouseRequired') }]}
            >
              <Select
                showSearch
                optionFilterProp="label"
                style={{ width: 200 }}
                options={warehouses.map((item) => ({
                  value: item.id,
                  label: `${item.code} ${item.name}`,
                }))}
              />
            </Form.Item>
            <Form.Item
              name="unitPrice"
              label={t('mfg.mrp.unitPrice')}
              rules={[{ required: true, message: t('mfg.mrp.unitPrice') }]}
            >
              <InputNumber min={0.01} precision={2} style={{ width: 140 }} />
            </Form.Item>
            <Form.Item name="docDate" label={t('scm.pr.docDate')} rules={[{ required: true }]}>
              <DatePicker />
            </Form.Item>
            <Form.Item name="requiredDate" label={t('scm.pr.requiredDate')}>
              <DatePicker />
            </Form.Item>
            <Form.Item name="currency" label={t('scm.common.currency')}>
              <Input style={{ width: 100 }} maxLength={8} />
            </Form.Item>
          </Space>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={2} maxLength={255} />
          </Form.Item>
        </Form>
      </Modal>
      <Modal
        open={convertOpen && convertKind === 'production'}
        title={
          convertTarget
            ? t('mfg.mrp.convertProductionTitle', { no: convertTarget.orderNo })
            : t('mfg.mrp.convertProduction')
        }
        width={960}
        onOk={handleConvertProduction}
        onCancel={() => setConvertOpen(false)}
        destroyOnHidden
      >
        <Form form={productionForm} layout="vertical">
          <Space size="large" wrap>
            <Form.Item
              name="issueWarehouseId"
              label={t('mfg.prod.issueWarehouse')}
              rules={[{ required: true, message: t('mfg.prod.issueWarehouseRequired') }]}
            >
              <Select
                showSearch
                optionFilterProp="label"
                style={{ width: 220 }}
                options={warehouses.map((item) => ({
                  value: item.id,
                  label: `${item.code} ${item.name}`,
                }))}
              />
            </Form.Item>
            <Form.Item
              name="targetWarehouseId"
              label={t('mfg.prod.targetWarehouse')}
              rules={[{ required: true, message: t('mfg.prod.targetWarehouseRequired') }]}
            >
              <Select
                showSearch
                optionFilterProp="label"
                style={{ width: 220 }}
                options={warehouses.map((item) => ({
                  value: item.id,
                  label: `${item.code} ${item.name}`,
                }))}
              />
            </Form.Item>
          </Space>
          <Space size="large" wrap>
            <Form.Item
              name="planStartDate"
              label={t('mfg.prod.planStartDate')}
              rules={[{ required: true }]}
            >
              <DatePicker />
            </Form.Item>
            <Form.Item name="planEndDate" label={t('mfg.prod.planEndDate')}>
              <DatePicker />
            </Form.Item>
          </Space>
          <Form.List name="materials">
            {(fields, { add, remove }) => (
              <Space direction="vertical" size="small" style={{ width: '100%' }}>
                {fields.map((field) => (
                  <Space key={field.key} align="baseline" wrap>
                    <Form.Item
                      name={[field.name, 'itemCode']}
                      rules={[{ required: true, message: t('mfg.prod.materialRequired') }]}
                    >
                      <Select
                        showSearch
                        optionFilterProp="label"
                        placeholder={t('mfg.prod.materialPlaceholder')}
                        style={{ width: 280 }}
                        options={items.map((item) => ({
                          value: item.code,
                          label: `${item.code} ${item.name}`,
                        }))}
                      />
                    </Form.Item>
                    <Form.Item
                      name={[field.name, 'requiredQuantity']}
                      rules={[{ required: true, message: t('mfg.prod.requiredQuantity') }]}
                    >
                      <InputNumber
                        placeholder={t('mfg.prod.requiredQuantity')}
                        min={0.0001}
                        precision={4}
                        style={{ width: 120 }}
                      />
                    </Form.Item>
                    <Form.Item name={[field.name, 'uom']}>
                      <Input
                        placeholder={t('mfg.common.uom')}
                        style={{ width: 90 }}
                        maxLength={16}
                      />
                    </Form.Item>
                    <Form.Item name={[field.name, 'backflush']} valuePropName="checked">
                      <Checkbox>{t('mfg.prod.backflush')}</Checkbox>
                    </Form.Item>
                    <Button type="link" danger onClick={() => remove(field.name)}>
                      {t('mfg.common.delete')}
                    </Button>
                  </Space>
                ))}
                <Button type="dashed" onClick={() => add({ requiredQuantity: 1 })} block>
                  {t('mfg.prod.addMaterial')}
                </Button>
              </Space>
            )}
          </Form.List>
          <Form.Item name="remark" label={t('mfg.common.remark')}>
            <Input.TextArea rows={2} maxLength={255} />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}
