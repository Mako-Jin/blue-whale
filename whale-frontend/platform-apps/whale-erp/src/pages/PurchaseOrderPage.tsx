// ERP 采购订单页：列表、新建（多分录）、审核、收货与取消
import { useCallback, useEffect, useState } from 'react';
import {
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
  approvePurchaseOrder,
  cancelPurchaseOrder,
  createPurchaseOrder,
  getPurchaseOrder,
  pagePurchaseOrders,
  receivePurchaseOrder,
  type OrderLineView,
  type PurchaseOrderView,
} from '../api/scm';
import { listErpItems, listErpSuppliers, type ErpItem, type ErpSupplier } from '../api/erp';
import { pageWarehouses, type ErpWarehouse } from '../api/masterdata';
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

/** 采购订单表单值 */
interface OrderFormValues {
  supplierId: number;
  docDate: Dayjs;
  expectedDate?: Dayjs;
  warehouseId: number;
  currency?: string;
  remark?: string;
  lines: OrderLineFormValues[];
}

/** 收货表单值 */
interface ReceiveFormValues {
  receiveDate: Dayjs;
  lines: {
    lineNo: number;
    quantity?: number;
    batchNo?: string;
    productionDate?: Dayjs;
    expiryDate?: Dayjs;
  }[];
}

/** 分录剩余待收数量 */
function remainingOf(line: OrderLineView): number {
  return Number(line.quantity ?? 0) - Number(line.receivedQuantity ?? 0);
}

/** 采购订单页 */
export default function PurchaseOrderPage() {
  const { t } = useI18n();
  const [data, setData] = useState<PurchaseOrderView[]>([]);
  const [loading, setLoading] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [status, setStatus] = useState<string | undefined>();
  const [version, setVersion] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);
  const [detail, setDetail] = useState<PurchaseOrderView | null>(null);
  const [receiveOpen, setReceiveOpen] = useState(false);
  const [receiveOrder, setReceiveOrder] = useState<PurchaseOrderView | null>(null);
  const [pendingLines, setPendingLines] = useState<OrderLineView[]>([]);
  const [suppliers, setSuppliers] = useState<ErpSupplier[]>([]);
  const [warehouses, setWarehouses] = useState<ErpWarehouse[]>([]);
  const [items, setItems] = useState<ErpItem[]>([]);
  const [form] = Form.useForm<OrderFormValues>();
  const [receiveForm] = Form.useForm<ReceiveFormValues>();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pagePurchaseOrders({ size: 50, keyword, status });
      setData(page.records);
    } finally {
      setLoading(false);
    }
  }, [keyword, status]);

  useEffect(() => {
    void load();
  }, [load, version]);

  const openCreate = async () => {
    const [supplierList, warehousePage, itemList] = await Promise.all([
      listErpSuppliers(),
      pageWarehouses({ size: 100 }),
      listErpItems(),
    ]);
    setSuppliers(supplierList);
    setWarehouses(warehousePage.records);
    setItems(itemList);
    form.resetFields();
    form.setFieldsValue({
      docDate: dayjs(),
      expectedDate: dayjs().add(7, 'day'),
      currency: 'CNY',
      lines: [{ itemCode: '', quantity: 1, unitPrice: undefined }],
    });
    setCreateOpen(true);
  };

  const handleCreate = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    await createPurchaseOrder({
      supplierId: values.supplierId,
      docDate: values.docDate.format('YYYY-MM-DD'),
      expectedDate: values.expectedDate?.format('YYYY-MM-DD'),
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
    message.success(t('scm.po.created'));
    setCreateOpen(false);
    setVersion((value) => value + 1);
  };

  const handleApprove = async (id: number) => {
    await approvePurchaseOrder(id);
    message.success(t('scm.po.approved'));
    setVersion((value) => value + 1);
  };

  const handleCancel = async (id: number) => {
    await cancelPurchaseOrder(id);
    message.success(t('scm.po.cancelled'));
    setVersion((value) => value + 1);
  };

  const handleDetail = async (id: number) => {
    setDetail(await getPurchaseOrder(id));
  };

  const openReceive = async (id: number) => {
    const order = await getPurchaseOrder(id);
    const pending = (order.lines ?? []).filter((line) => remainingOf(line) > 0);
    if (pending.length === 0) {
      message.warning(t('scm.po.fullyReceived'));
      return;
    }
    setPendingLines(pending);
    setReceiveOrder(order);
    receiveForm.resetFields();
    receiveForm.setFieldsValue({
      receiveDate: dayjs(),
      lines: pending.map((line) => ({ lineNo: line.lineNo, quantity: remainingOf(line) })),
    });
    setReceiveOpen(true);
  };

  const handleReceive = async () => {
    if (!receiveOrder) return;
    const values = await receiveForm.validateFields().catch(() => null);
    if (!values) return;
    await receivePurchaseOrder(receiveOrder.id, {
      receiveDate: values.receiveDate.format('YYYY-MM-DD'),
      lines: (values.lines ?? []).map((line) => ({
        lineNo: Number(line.lineNo),
        quantity: Number(line.quantity ?? 0),
        batchNo: line.batchNo?.trim() || undefined,
        productionDate: line.productionDate?.format('YYYY-MM-DD'),
        expiryDate: line.expiryDate?.format('YYYY-MM-DD'),
      })),
    });
    message.success(t('scm.po.receiveSubmitted'));
    setReceiveOpen(false);
    setReceiveOrder(null);
    setVersion((value) => value + 1);
  };

  /** 可取消状态：未收货、未关闭、未取消 */
  const cancellable = (order: PurchaseOrderView): boolean =>
    !['RECEIVED', 'CLOSED', 'CANCELLED'].includes(order.status);

  const columns: TableProps<PurchaseOrderView>['columns'] = [
    { title: t('scm.common.orderNo'), dataIndex: 'docNo', key: 'docNo', width: 170 },
    { title: t('scm.common.supplier'), dataIndex: 'supplierName', key: 'supplierName' },
    { title: t('scm.common.docDate'), dataIndex: 'docDate', key: 'docDate', width: 110 },
    { title: t('scm.po.expectedDate'), dataIndex: 'expectedDate', key: 'expectedDate', width: 110 },
    {
      title: t('scm.common.orderAmount'),
      dataIndex: 'totalAmount',
      key: 'totalAmount',
      width: 120,
      render: money,
    },
    {
      title: t('scm.po.receivedAmount'),
      dataIndex: 'receivedAmount',
      key: 'receivedAmount',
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
          {record.status === 'DRAFT' && hasPermission('sys:erp:purchase:approve') ? (
            <Popconfirm
              title={t('scm.common.approveConfirm')}
              onConfirm={() => handleApprove(record.id)}
            >
              <Button type="link" size="small">
                {t('scm.common.approve')}
              </Button>
            </Popconfirm>
          ) : null}
          {['APPROVED', 'PARTIALLY_RECEIVED'].includes(record.status) &&
          hasPermission('sys:erp:purchase:receive') ? (
            <Button type="link" size="small" onClick={() => openReceive(record.id)}>
              {t('scm.po.receive')}
            </Button>
          ) : null}
          {cancellable(record) && hasPermission('sys:erp:purchase:cancel') ? (
            <Popconfirm title={t('scm.po.cancelConfirm')} onConfirm={() => handleCancel(record.id)}>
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
      title: t('scm.common.received'),
      dataIndex: 'receivedQuantity',
      key: 'receivedQuantity',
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
          placeholder={t('scm.po.searchPlaceholder')}
          style={{ width: 240 }}
          onSearch={(value) => setKeyword(value)}
        />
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
          onClick={() => setStatus('RECEIVED')}
          type={status === 'RECEIVED' ? 'primary' : 'default'}
        >
          {t('dict.status.RECEIVED')}
        </Button>
        {hasPermission('sys:erp:purchase:add') ? (
          <Button type="primary" onClick={openCreate}>
            {t('scm.po.createTitle')}
          </Button>
        ) : null}
      </Space>
      <Table<PurchaseOrderView> rowKey="id" loading={loading} columns={columns} dataSource={data} />
      <Modal
        open={createOpen}
        title={t('scm.po.createTitle')}
        width={960}
        onOk={handleCreate}
        onCancel={() => setCreateOpen(false)}
        destroyOnHidden
      >
        <Form form={form} layout="vertical">
          <Space size="large" wrap>
            <Form.Item
              name="supplierId"
              label={t('scm.common.supplier')}
              rules={[{ required: true, message: t('scm.po.supplierRequired') }]}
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
            <Form.Item name="docDate" label={t('scm.common.docDate')} rules={[{ required: true }]}>
              <DatePicker />
            </Form.Item>
            <Form.Item name="expectedDate" label={t('scm.po.expectedDate')}>
              <DatePicker />
            </Form.Item>
            <Form.Item name="currency" label={t('scm.common.currency')}>
              <Input style={{ width: 100 }} maxLength={8} />
            </Form.Item>
          </Space>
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
        title={detail ? t('scm.po.docTitle', { no: detail.docNo }) : t('scm.po.detailTitle')}
        footer={null}
        width={960}
        onCancel={() => setDetail(null)}
        destroyOnHidden
      >
        {detail ? (
          <Space direction="vertical" size="middle" style={{ width: '100%' }}>
            <Space size="large" wrap>
              <span>
                {t('scm.common.supplierLine', {
                  value: String(detail.supplierName ?? detail.supplierId),
                })}
              </span>
              <span>{t('scm.common.dateLine', { value: detail.docDate })}</span>
              <span>{t('scm.po.expectedDateLine', { value: detail.expectedDate ?? '-' })}</span>
              <span>{t('scm.common.statusLine', { value: scmStatusLabel(detail.status, t) })}</span>
              <span>{t('scm.common.amountLine', { value: money(detail.totalAmount) })}</span>
              <span>{t('scm.po.receivedAmountLine', { value: money(detail.receivedAmount) })}</span>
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
        open={receiveOpen}
        title={
          receiveOrder
            ? t('scm.po.receiveTitle', { no: receiveOrder.docNo })
            : t('scm.po.receiveTitlePlain')
        }
        onOk={handleReceive}
        onCancel={() => {
          setReceiveOpen(false);
          setReceiveOrder(null);
        }}
        destroyOnHidden
      >
        <Form form={receiveForm} layout="vertical">
          <Form.Item
            name="receiveDate"
            label={t('scm.po.receiveDate')}
            rules={[{ required: true }]}
          >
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
                rules={[{ required: true, message: t('scm.po.receiveQtyRequired') }]}
              >
                <InputNumber
                  min={0}
                  max={remainingOf(line)}
                  precision={4}
                  style={{ width: '100%' }}
                />
              </Form.Item>
              <Form.Item name={['lines', index, 'batchNo']} label={t('scm.batch.batchNoOptional')}>
                <Input maxLength={64} placeholder={t('scm.batch.batchNoPlaceholder')} />
              </Form.Item>
              <Space size="large" wrap>
                <Form.Item
                  name={['lines', index, 'productionDate']}
                  label={t('scm.batch.productionDate')}
                  style={{ marginBottom: 0 }}
                >
                  <DatePicker />
                </Form.Item>
                <Form.Item
                  name={['lines', index, 'expiryDate']}
                  label={t('scm.batch.expiryDate')}
                  style={{ marginBottom: 0 }}
                >
                  <DatePicker />
                </Form.Item>
              </Space>
            </div>
          ))}
        </Form>
      </Modal>
    </Space>
  );
}
