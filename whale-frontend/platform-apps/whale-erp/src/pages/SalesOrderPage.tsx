// ERP 销售订单页：列表、新建（多分录）、审核、发货与取消
import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Alert,
  Button,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
  message,
} from 'antd';
import type { TableProps } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import {
  approveSalesOrder,
  cancelSalesOrder,
  createSalesOrder,
  getCreditUsage,
  getSalesOrder,
  pageSalesOrders,
  shipSalesOrder,
  type CreditUsageView,
  type OrderLineView,
  type SalesOrderView,
} from '../api/scm';
import { listErpItems, type ErpItem } from '../api/erp';
import { createProductionFromSalesOrder } from '../api/mfg';
import {
  pageCustomers,
  pageWarehouses,
  type ErpCustomer,
  type ErpWarehouse,
} from '../api/masterdata';
import { useI18n } from '../i18n';
import { hasPermission } from '../utils/permission';
import { money, quantity, scmStatusColor, scmStatusLabel } from '../utils/scm';

/** 可编辑的订单分录表单值 */
interface OrderLineFormValues {
  itemCode: string;
  quantity?: number;
  unitPrice?: number;
  uom?: string;
}

/** 销售订单表单值 */
interface OrderFormValues {
  customerId: number;
  docDate: Dayjs;
  deliveryDate?: Dayjs;
  warehouseId: number;
  currency?: string;
  remark?: string;
  lines: OrderLineFormValues[];
}

/** 发货表单值 */
interface ShipFormValues {
  shipDate: Dayjs;
  lines: { lineNo: number; quantity?: number; batchNo?: string }[];
}

/** 转生产表单值 */
interface ConvertFormValues {
  lineNo: number;
  issueWarehouseId: number;
  targetWarehouseId: number;
  planStartDate: Dayjs;
  planEndDate?: Dayjs;
  remark?: string;
  materials: { itemCode: string; requiredQuantity?: number; uom?: string; backflush?: boolean }[];
}

/** 分录剩余待发数量 */
function remainingOf(line: OrderLineView): number {
  return Number(line.quantity ?? 0) - Number(line.shippedQuantity ?? 0);
}

/** 销售订单页 */
export default function SalesOrderPage() {
  const { t } = useI18n();
  const [searchParams] = useSearchParams();
  const [data, setData] = useState<SalesOrderView[]>([]);
  const [loading, setLoading] = useState(false);
  const [keyword, setKeyword] = useState(searchParams.get('keyword') ?? '');
  const [status, setStatus] = useState<string | undefined>();
  const [fromDate, setFromDate] = useState<string | undefined>(
    searchParams.get('fromDate') ?? undefined,
  );
  const [toDate, setToDate] = useState<string | undefined>(searchParams.get('toDate') ?? undefined);
  const [version, setVersion] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);
  const [detail, setDetail] = useState<SalesOrderView | null>(null);
  const [shipOpen, setShipOpen] = useState(false);
  const [shipOrder, setShipOrder] = useState<SalesOrderView | null>(null);
  const [pendingLines, setPendingLines] = useState<OrderLineView[]>([]);
  const [customers, setCustomers] = useState<ErpCustomer[]>([]);
  const [warehouses, setWarehouses] = useState<ErpWarehouse[]>([]);
  const [items, setItems] = useState<ErpItem[]>([]);
  const [creditUsage, setCreditUsage] = useState<CreditUsageView | null>(null);
  const [convertOpen, setConvertOpen] = useState(false);
  const [convertOrder, setConvertOrder] = useState<SalesOrderView | null>(null);
  const [form] = Form.useForm<OrderFormValues>();
  const [shipForm] = Form.useForm<ShipFormValues>();
  const [convertForm] = Form.useForm<ConvertFormValues>();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageSalesOrders({ size: 50, keyword, status, fromDate, toDate });
      setData(page.records);
    } finally {
      setLoading(false);
    }
  }, [keyword, status, fromDate, toDate]);

  useEffect(() => {
    void load();
  }, [load, version]);

  const openCreate = async () => {
    const [customerPage, warehousePage, itemList] = await Promise.all([
      pageCustomers({ size: 100 }),
      pageWarehouses({ size: 100 }),
      listErpItems(),
    ]);
    setCustomers(customerPage.records);
    setWarehouses(warehousePage.records);
    setItems(itemList);
    setCreditUsage(null);
    form.resetFields();
    form.setFieldsValue({
      docDate: dayjs(),
      deliveryDate: dayjs().add(7, 'day'),
      currency: 'CNY',
      lines: [{ itemCode: '', quantity: 1, unitPrice: undefined }],
    });
    setCreateOpen(true);
  };

  /** 选择客户后加载信用占用（应收 + 在途预占 + 可用额度） */
  const loadCreditUsage = async (customerId: number) => {
    if (!hasPermission('sys:erp:credit-usage:view')) return;
    setCreditUsage(await getCreditUsage(customerId));
  };

  const handleCreate = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    await createSalesOrder({
      customerId: values.customerId,
      docDate: values.docDate.format('YYYY-MM-DD'),
      deliveryDate: values.deliveryDate?.format('YYYY-MM-DD'),
      warehouseId: values.warehouseId,
      currency: values.currency,
      remark: values.remark,
      lines: values.lines.map((line) => ({
        itemCode: line.itemCode,
        quantity: Number(line.quantity ?? 0),
        unitPrice: Number(line.unitPrice ?? 0),
        uom: line.uom,
      })),
    });
    message.success(t('scm.so.created'));
    setCreateOpen(false);
    setVersion((value) => value + 1);
  };

  const handleApprove = async (id: number) => {
    await approveSalesOrder(id);
    message.success(t('scm.so.approved'));
    setVersion((value) => value + 1);
  };

  const handleCancel = async (id: number) => {
    await cancelSalesOrder(id);
    message.success(t('scm.so.cancelled'));
    setVersion((value) => value + 1);
  };

  const handleDetail = async (id: number) => {
    setDetail(await getSalesOrder(id));
  };

  /** 打开转生产弹窗：产出物料与数量取自所选订单行 */
  const openConvert = async (id: number) => {
    const order = await getSalesOrder(id);
    const [warehousePage, itemList] = await Promise.all([
      pageWarehouses({ size: 100 }),
      listErpItems(),
    ]);
    setWarehouses(warehousePage.records);
    setItems(itemList);
    setConvertOrder(order);
    convertForm.resetFields();
    const firstLine = order.lines?.[0];
    convertForm.setFieldsValue({
      lineNo: firstLine?.lineNo ?? 1,
      planStartDate: dayjs(),
      materials: [{ itemCode: '', requiredQuantity: firstLine?.quantity ?? 1 }],
    });
    setConvertOpen(true);
  };

  const handleConvert = async () => {
    if (!convertOrder) return;
    const values = await convertForm.validateFields().catch(() => null);
    if (!values) return;
    await createProductionFromSalesOrder(convertOrder.id, values.lineNo, {
      issueWarehouseId: values.issueWarehouseId,
      targetWarehouseId: values.targetWarehouseId,
      planStartDate: values.planStartDate.format('YYYY-MM-DD'),
      planEndDate: values.planEndDate?.format('YYYY-MM-DD'),
      remark: values.remark,
      materials: values.materials.map((material) => ({
        itemCode: material.itemCode,
        requiredQuantity: Number(material.requiredQuantity ?? 0),
        uom: material.uom,
        backflush: material.backflush,
      })),
    });
    message.success(t('scm.so.convertSubmitted'));
    setConvertOpen(false);
    setVersion((value) => value + 1);
  };

  const openShip = async (id: number) => {
    const order = await getSalesOrder(id);
    const pending = (order.lines ?? []).filter((line) => remainingOf(line) > 0);
    if (pending.length === 0) {
      message.warning(t('scm.so.fullyShipped'));
      return;
    }
    setPendingLines(pending);
    setShipOrder(order);
    shipForm.resetFields();
    shipForm.setFieldsValue({
      shipDate: dayjs(),
      lines: pending.map((line) => ({ lineNo: line.lineNo, quantity: remainingOf(line) })),
    });
    setShipOpen(true);
  };

  const handleShip = async () => {
    if (!shipOrder) return;
    const values = await shipForm.validateFields().catch(() => null);
    if (!values) return;
    await shipSalesOrder(shipOrder.id, {
      shipDate: values.shipDate.format('YYYY-MM-DD'),
      lines: (values.lines ?? []).map((line) => ({
        lineNo: Number(line.lineNo),
        quantity: Number(line.quantity ?? 0),
        batchNo: line.batchNo?.trim() || undefined,
      })),
    });
    message.success(t('scm.so.shipSubmitted'));
    setShipOpen(false);
    setShipOrder(null);
    setVersion((value) => value + 1);
  };

  /** 可取消状态：未发货、未关闭、未取消 */
  const cancellable = (order: SalesOrderView): boolean =>
    !['SHIPPED', 'CLOSED', 'CANCELLED'].includes(order.status);

  const columns: TableProps<SalesOrderView>['columns'] = [
    { title: t('scm.common.orderNo'), dataIndex: 'docNo', key: 'docNo', width: 170 },
    { title: t('scm.common.customer'), dataIndex: 'customerName', key: 'customerName' },
    { title: t('scm.common.docDate'), dataIndex: 'docDate', key: 'docDate', width: 110 },
    { title: t('scm.so.deliveryDate'), dataIndex: 'deliveryDate', key: 'deliveryDate', width: 110 },
    {
      title: t('scm.common.orderAmount'),
      dataIndex: 'totalAmount',
      key: 'totalAmount',
      width: 120,
      render: money,
    },
    {
      title: t('scm.so.shippedAmount'),
      dataIndex: 'shippedAmount',
      key: 'shippedAmount',
      width: 120,
      render: money,
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 110,
      render: (value) => (
        <Tag color={scmStatusColor(String(value))}>{scmStatusLabel(String(value), t)}</Tag>
      ),
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 240,
      render: (_, record) => (
        <Space size="small">
          <Button type="link" size="small" onClick={() => handleDetail(record.id)}>
            {t('common.view')}
          </Button>
          {record.status === 'DRAFT' && hasPermission('sys:erp:sales:approve') ? (
            <Popconfirm
              title={t('scm.common.approveConfirm')}
              onConfirm={() => handleApprove(record.id)}
            >
              <Button type="link" size="small">
                {t('scm.common.approve')}
              </Button>
            </Popconfirm>
          ) : null}
          {['APPROVED', 'PARTIALLY_SHIPPED'].includes(record.status) &&
          hasPermission('sys:erp:sales:ship') ? (
            <Button type="link" size="small" onClick={() => openShip(record.id)}>
              {t('scm.so.ship')}
            </Button>
          ) : null}
          {['APPROVED', 'PARTIALLY_SHIPPED'].includes(record.status) &&
          hasPermission('sys:erp:production:add') ? (
            <Button type="link" size="small" onClick={() => openConvert(record.id)}>
              {t('scm.so.toProduction')}
            </Button>
          ) : null}
          {cancellable(record) && hasPermission('sys:erp:sales:cancel') ? (
            <Popconfirm title={t('scm.so.cancelConfirm')} onConfirm={() => handleCancel(record.id)}>
              <Button type="link" size="small" danger>
                {t('common.cancel')}
              </Button>
            </Popconfirm>
          ) : null}
        </Space>
      ),
    },
  ];

  const lineColumns: TableProps<OrderLineView>['columns'] = [
    { title: t('scm.common.line'), dataIndex: 'lineNo', key: 'lineNo', width: 60 },
    { title: t('scm.common.itemCode'), dataIndex: 'itemCode', key: 'itemCode', width: 130 },
    { title: t('scm.common.itemName'), dataIndex: 'itemName', key: 'itemName' },
    { title: t('scm.common.uom'), dataIndex: 'uom', key: 'uom', width: 90 },
    {
      title: t('scm.common.quantity'),
      dataIndex: 'quantity',
      key: 'quantity',
      width: 100,
      render: quantity,
    },
    {
      title: t('scm.common.shipped'),
      dataIndex: 'shippedQuantity',
      key: 'shippedQuantity',
      width: 100,
      render: quantity,
    },
    {
      title: t('scm.common.unitPrice'),
      dataIndex: 'unitPrice',
      key: 'unitPrice',
      width: 110,
      render: money,
    },
    { title: t('common.amount'), dataIndex: 'amount', key: 'amount', width: 120, render: money },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Input.Search
          allowClear
          placeholder={t('scm.so.searchPlaceholder')}
          style={{ width: 240 }}
          onSearch={(value) => setKeyword(value)}
        />
        {fromDate || toDate ? (
          <Tag
            closable
            onClose={() => {
              setFromDate(undefined);
              setToDate(undefined);
            }}
          >
            {`${fromDate ?? '-'} ~ ${toDate ?? '-'}`}
          </Tag>
        ) : null}
        <Button onClick={() => setStatus(undefined)} type={status ? 'default' : 'primary'}>
          {t('common.all')}
        </Button>
        <Button
          onClick={() => setStatus('DRAFT')}
          type={status === 'DRAFT' ? 'primary' : 'default'}
        >
          {t('dict.status.DRAFT')}
        </Button>
        <Button
          onClick={() => setStatus('APPROVED')}
          type={status === 'APPROVED' ? 'primary' : 'default'}
        >
          {t('dict.status.APPROVED')}
        </Button>
        <Button
          onClick={() => setStatus('SHIPPED')}
          type={status === 'SHIPPED' ? 'primary' : 'default'}
        >
          {t('dict.status.SHIPPED')}
        </Button>
        {hasPermission('sys:erp:sales:add') ? (
          <Button type="primary" onClick={openCreate}>
            {t('scm.so.createTitle')}
          </Button>
        ) : null}
      </Space>
      <Table<SalesOrderView> rowKey="id" loading={loading} columns={columns} dataSource={data} />
      <Modal
        open={createOpen}
        title={t('scm.so.createTitle')}
        width={960}
        onOk={handleCreate}
        onCancel={() => setCreateOpen(false)}
        destroyOnHidden
      >
        <Form
          form={form}
          layout="vertical"
          onValuesChange={(changed: Partial<OrderFormValues>) => {
            if (changed.customerId) void loadCreditUsage(Number(changed.customerId));
          }}
        >
          <Space size="large" wrap>
            <Form.Item
              name="customerId"
              label={t('scm.common.customer')}
              rules={[{ required: true, message: t('scm.common.customerRequired') }]}
            >
              <Select
                showSearch
                optionFilterProp="label"
                style={{ width: 240 }}
                options={customers.map((item) => ({
                  value: item.id,
                  label: `${item.code} ${item.name}`,
                }))}
              />
            </Form.Item>
            <Form.Item
              name="warehouseId"
              label={t('scm.so.shipWarehouse')}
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
            <Form.Item name="docDate" label={t('scm.common.docDate')} rules={[{ required: true }]}>
              <DatePicker />
            </Form.Item>
            <Form.Item name="deliveryDate" label={t('scm.so.deliveryDate')}>
              <DatePicker />
            </Form.Item>
            <Form.Item name="currency" label={t('scm.common.currency')}>
              <Input style={{ width: 100 }} maxLength={8} />
            </Form.Item>
          </Space>
          {creditUsage ? (
            <Alert
              style={{ marginBottom: 16 }}
              type={creditUsage.exceeded ? 'warning' : 'info'}
              showIcon
              message={
                creditUsage.unlimited
                  ? t('scm.so.creditUnlimited', { name: String(creditUsage.customerName) })
                  : t('scm.so.creditUsage', {
                      name: String(creditUsage.customerName),
                      limit: money(creditUsage.creditLimit),
                      occupied: money(creditUsage.occupied),
                      outstanding: money(creditUsage.outstanding),
                      reserved: money(creditUsage.reserved),
                      available: money(creditUsage.available ?? 0),
                    })
              }
            />
          ) : null}
          <Form.List name="lines">
            {(fields, { add, remove }) => (
              <Space direction="vertical" size="small" style={{ width: '100%' }}>
                {fields.map((field) => (
                  <Space key={field.key} align="baseline" wrap>
                    <Form.Item
                      name={[field.name, 'itemCode']}
                      rules={[{ required: true, message: t('scm.common.itemRequired') }]}
                    >
                      <Select
                        showSearch
                        optionFilterProp="label"
                        placeholder={t('scm.common.item')}
                        style={{ width: 240 }}
                        options={items.map((item) => ({
                          value: item.code,
                          label: `${item.code} ${item.name}`,
                        }))}
                      />
                    </Form.Item>
                    <Form.Item
                      name={[field.name, 'quantity']}
                      rules={[{ required: true, message: t('scm.common.quantity') }]}
                    >
                      <InputNumber
                        placeholder={t('scm.common.quantity')}
                        min={0.0001}
                        precision={4}
                        style={{ width: 120 }}
                      />
                    </Form.Item>
                    <Form.Item
                      name={[field.name, 'unitPrice']}
                      rules={[{ required: true, message: t('scm.common.unitPrice') }]}
                    >
                      <InputNumber
                        placeholder={t('scm.common.unitPrice')}
                        min={0.01}
                        precision={2}
                        style={{ width: 120 }}
                      />
                    </Form.Item>
                    <Form.Item name={[field.name, 'uom']}>
                      <Input
                        placeholder={t('scm.common.uom')}
                        style={{ width: 90 }}
                        maxLength={16}
                      />
                    </Form.Item>
                    <Button type="link" danger onClick={() => remove(field.name)}>
                      {t('common.delete')}
                    </Button>
                  </Space>
                ))}
                <Button type="dashed" onClick={() => add({ quantity: 1 })} block>
                  {t('scm.common.addLine')}
                </Button>
              </Space>
            )}
          </Form.List>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={2} maxLength={255} />
          </Form.Item>
        </Form>
      </Modal>
      <Modal
        open={detail !== null}
        title={detail ? t('scm.so.docTitle', { no: detail.docNo }) : t('scm.so.detailTitle')}
        footer={null}
        width={960}
        onCancel={() => setDetail(null)}
        destroyOnHidden
      >
        {detail ? (
          <Space direction="vertical" size="middle" style={{ width: '100%' }}>
            <Space size="large" wrap>
              <span>
                {t('scm.common.customerLine', {
                  value: String(detail.customerName ?? detail.customerId),
                })}
              </span>
              <span>{t('scm.common.dateLine', { value: detail.docDate })}</span>
              <span>{t('scm.so.deliveryDateLine', { value: detail.deliveryDate ?? '-' })}</span>
              <span>{t('scm.common.statusLine', { value: scmStatusLabel(detail.status, t) })}</span>
              <span>{t('scm.common.amountLine', { value: money(detail.totalAmount) })}</span>
              <span>{t('scm.so.shippedAmountLine', { value: money(detail.shippedAmount) })}</span>
            </Space>
            <Table<OrderLineView>
              rowKey="lineNo"
              size="small"
              columns={lineColumns}
              dataSource={detail.lines ?? []}
              pagination={false}
            />
          </Space>
        ) : null}
      </Modal>
      <Modal
        open={shipOpen}
        title={
          shipOrder ? t('scm.so.shipTitle', { no: shipOrder.docNo }) : t('scm.so.shipTitlePlain')
        }
        onOk={handleShip}
        onCancel={() => {
          setShipOpen(false);
          setShipOrder(null);
        }}
        destroyOnHidden
      >
        <Form form={shipForm} layout="vertical">
          <Form.Item name="shipDate" label={t('scm.so.shipDate')} rules={[{ required: true }]}>
            <DatePicker />
          </Form.Item>
          {pendingLines.map((line, index) => (
            <div
              key={line.lineNo}
              style={{
                border: '1px solid #f0f0f0',
                borderRadius: 8,
                padding: 12,
                marginBottom: 12,
              }}
            >
              <Form.Item
                name={['lines', index, 'quantity']}
                label={t('scm.common.lineRemaining', {
                  line: line.lineNo,
                  code: line.itemCode,
                  remaining: quantity(remainingOf(line)),
                })}
                rules={[{ required: true, message: t('scm.so.shipQtyRequired') }]}
              >
                <InputNumber
                  min={0}
                  max={remainingOf(line)}
                  precision={4}
                  style={{ width: '100%' }}
                />
              </Form.Item>
              <Form.Item
                name={['lines', index, 'batchNo']}
                label={t('scm.batch.batchNoOptional')}
                style={{ marginBottom: 0 }}
              >
                <Input maxLength={64} placeholder={t('scm.batch.batchNoPlaceholder')} />
              </Form.Item>
            </div>
          ))}
        </Form>
      </Modal>
      <Modal
        open={convertOpen}
        title={`${t('scm.so.convertTitle')}${convertOrder ? t('scm.so.convertTitleSuffix', { no: convertOrder.docNo }) : ''}`}
        width={960}
        onOk={handleConvert}
        onCancel={() => setConvertOpen(false)}
        destroyOnHidden
      >
        <Form form={convertForm} layout="vertical">
          <Space size="large" wrap>
            <Form.Item
              name="lineNo"
              label={t('scm.common.orderLine')}
              rules={[{ required: true, message: t('scm.so.orderLineRequired') }]}
            >
              <Select
                style={{ width: 320 }}
                options={(convertOrder?.lines ?? []).map((line) => ({
                  value: line.lineNo,
                  label: `${line.lineNo} ${line.itemCode} ${line.itemName} × ${quantity(line.quantity)}`,
                }))}
              />
            </Form.Item>
            <Form.Item
              name="issueWarehouseId"
              label={t('scm.so.issueWarehouse')}
              rules={[{ required: true, message: t('scm.so.issueWarehouseRequired') }]}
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
              name="targetWarehouseId"
              label={t('scm.so.targetWarehouse')}
              rules={[{ required: true, message: t('scm.so.targetWarehouseRequired') }]}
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
              name="planStartDate"
              label={t('scm.so.planStartDate')}
              rules={[{ required: true }]}
            >
              <DatePicker />
            </Form.Item>
            <Form.Item name="planEndDate" label={t('scm.so.planEndDate')}>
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
                      rules={[{ required: true, message: t('scm.so.materialRequired') }]}
                    >
                      <Select
                        showSearch
                        optionFilterProp="label"
                        placeholder={t('scm.so.material')}
                        style={{ width: 240 }}
                        options={items.map((item) => ({
                          value: item.code,
                          label: `${item.code} ${item.name}`,
                        }))}
                      />
                    </Form.Item>
                    <Form.Item
                      name={[field.name, 'requiredQuantity']}
                      rules={[{ required: true, message: t('scm.so.usage') }]}
                    >
                      <InputNumber
                        placeholder={t('scm.so.usage')}
                        min={0.0001}
                        precision={4}
                        style={{ width: 120 }}
                      />
                    </Form.Item>
                    <Button type="link" danger onClick={() => remove(field.name)}>
                      {t('common.delete')}
                    </Button>
                  </Space>
                ))}
                <Button
                  type="dashed"
                  block
                  onClick={() => add({ itemCode: '', requiredQuantity: 1 })}
                >
                  {t('scm.so.addMaterial')}
                </Button>
              </Space>
            )}
          </Form.List>
          <Form.Item name="remark" label={t('common.remark')} style={{ marginTop: 16 }}>
            <Input.TextArea rows={2} maxLength={200} />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}
