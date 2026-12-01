// ERP 销售退货页：列表、新建（引用已发货订单行）、过账与取消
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
  cancelSalesReturn,
  createSalesReturn,
  getSalesOrder,
  getSalesReturn,
  pageSalesOrders,
  pageSalesReturns,
  postSalesReturn,
  type OrderLineView,
  type SalesOrderView,
  type SalesReturnView,
  type ReturnLineView,
} from '../api/scm';
import { useI18n } from '../i18n';
import { hasPermission } from '../utils/permission';
import { money, quantity, scmStatusColor, scmStatusLabel } from '../utils/scm';

/** 新建表单值 */
interface ReturnFormValues {
  salesOrderId: number;
  docDate: Dayjs;
  remark?: string;
}

/** 销售退货页 */
export default function SalesReturnPage() {
  const { t } = useI18n();
  const [data, setData] = useState<SalesReturnView[]>([]);
  const [loading, setLoading] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [status, setStatus] = useState<string | undefined>();
  const [version, setVersion] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);
  const [orders, setOrders] = useState<SalesOrderView[]>([]);
  const [orderLines, setOrderLines] = useState<OrderLineView[]>([]);
  const [returnQuantities, setReturnQuantities] = useState<Record<number, number>>({});
  const [detail, setDetail] = useState<SalesReturnView | null>(null);
  const [form] = Form.useForm<ReturnFormValues>();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageSalesReturns({ size: 50, keyword, status });
      setData(page.records);
    } finally {
      setLoading(false);
    }
  }, [keyword, status]);

  useEffect(() => {
    void load();
  }, [load, version]);

  const openCreate = async () => {
    const page = await pageSalesOrders({ size: 50 });
    setOrders(
      page.records.filter(
        (order) => order.status === 'SHIPPED' || order.status === 'PARTIALLY_SHIPPED',
      ),
    );
    setOrderLines([]);
    setReturnQuantities({});
    form.resetFields();
    form.setFieldsValue({ docDate: dayjs() });
    setCreateOpen(true);
  };

  const handleOrderChange = async (orderId: number) => {
    const order = await getSalesOrder(orderId);
    setOrderLines(order.lines ?? []);
    setReturnQuantities({});
  };

  const handleCreate = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    const lines = Object.entries(returnQuantities)
      .map(([orderLineNo, value]) => ({
        orderLineNo: Number(orderLineNo),
        quantity: Number(value),
      }))
      .filter((line) => line.quantity > 0);
    if (lines.length === 0) {
      message.warning(t('scm.common.atLeastOneReturn'));
      return;
    }
    await createSalesReturn({
      salesOrderId: values.salesOrderId,
      docDate: values.docDate.format('YYYY-MM-DD'),
      remark: values.remark,
      lines,
    });
    message.success(t('scm.sret.created'));
    setCreateOpen(false);
    setVersion((value) => value + 1);
  };

  const handlePost = async (id: number) => {
    await postSalesReturn(id);
    message.success(t('scm.sret.posted'));
    setVersion((value) => value + 1);
  };

  const handleCancel = async (id: number) => {
    await cancelSalesReturn(id);
    message.success(t('scm.sret.cancelled'));
    setVersion((value) => value + 1);
  };

  const handleDetail = async (id: number) => {
    setDetail(await getSalesReturn(id));
  };

  const columns: TableProps<SalesReturnView>['columns'] = [
    { title: t('scm.pret.docNo'), dataIndex: 'docNo', key: 'docNo', width: 180 },
    { title: t('scm.pret.docDate'), dataIndex: 'docDate', key: 'docDate', width: 110 },
    { title: t('scm.common.customer'), dataIndex: 'customerName', key: 'customerName' },
    {
      title: t('scm.pret.totalAmount'),
      dataIndex: 'totalAmount',
      key: 'totalAmount',
      width: 120,
      render: money,
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (value) => (
        <Tag color={scmStatusColor(String(value))}>{scmStatusLabel(String(value), t)}</Tag>
      ),
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 200,
      render: (_, record) => (
        <Space size="small">
          <Button type="link" size="small" onClick={() => handleDetail(record.id)}>
            {t('common.view')}
          </Button>
          {record.status === 'DRAFT' && hasPermission('sys:erp:sales-return:post') ? (
            <Popconfirm title={t('scm.sret.postConfirm')} onConfirm={() => handlePost(record.id)}>
              <Button type="link" size="small">
                {t('scm.common.post')}
              </Button>
            </Popconfirm>
          ) : null}
          {record.status === 'DRAFT' && hasPermission('sys:erp:sales-return:cancel') ? (
            <Popconfirm
              title={t('scm.common.cancelReturnConfirm')}
              onConfirm={() => handleCancel(record.id)}
            >
              <Button type="link" size="small" danger>
                {t('common.cancel')}
              </Button>
            </Popconfirm>
          ) : null}
        </Space>
      ),
    },
  ];

  const lineColumns: TableProps<ReturnLineView>['columns'] = [
    { title: t('scm.common.line'), dataIndex: 'lineNo', key: 'lineNo', width: 60 },
    { title: t('scm.common.orderLine'), dataIndex: 'orderLineNo', key: 'orderLineNo', width: 80 },
    { title: t('scm.common.itemCode'), dataIndex: 'itemCode', key: 'itemCode', width: 140 },
    { title: t('scm.common.itemName'), dataIndex: 'itemName', key: 'itemName' },
    {
      title: t('scm.common.quantity'),
      dataIndex: 'quantity',
      key: 'quantity',
      width: 100,
      render: quantity,
    },
    {
      title: t('scm.common.unitPrice'),
      dataIndex: 'unitPrice',
      key: 'unitPrice',
      width: 100,
      render: money,
    },
    { title: t('common.amount'), dataIndex: 'amount', key: 'amount', width: 110, render: money },
    {
      title: t('scm.common.unitCost'),
      dataIndex: 'unitCost',
      key: 'unitCost',
      width: 110,
      render: money,
    },
    {
      title: t('scm.common.costAmount'),
      dataIndex: 'costAmount',
      key: 'costAmount',
      width: 110,
      render: money,
    },
  ];

  const orderLineColumns: TableProps<OrderLineView>['columns'] = [
    { title: t('scm.common.line'), dataIndex: 'lineNo', key: 'lineNo', width: 60 },
    { title: t('scm.common.itemCode'), dataIndex: 'itemCode', key: 'itemCode', width: 140 },
    { title: t('scm.common.itemName'), dataIndex: 'itemName', key: 'itemName' },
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
      width: 100,
      render: money,
    },
    {
      title: t('scm.common.returnQty'),
      key: 'returnQuantity',
      width: 140,
      render: (_, record) => (
        <InputNumber
          min={0}
          max={record.shippedQuantity ?? 0}
          precision={4}
          value={returnQuantities[record.lineNo]}
          onChange={(value) =>
            setReturnQuantities((current) => ({ ...current, [record.lineNo]: Number(value ?? 0) }))
          }
          style={{ width: 120 }}
        />
      ),
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Input.Search
          allowClear
          placeholder={t('scm.sret.searchPlaceholder')}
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
          onClick={() => setStatus('POSTED')}
          type={status === 'POSTED' ? 'primary' : 'default'}
        >
          {t('dict.status.POSTED')}
        </Button>
        {hasPermission('sys:erp:sales-return:add') ? (
          <Button type="primary" onClick={openCreate}>
            {t('scm.sret.createBtn')}
          </Button>
        ) : null}
      </Space>
      <Table<SalesReturnView> rowKey="id" loading={loading} columns={columns} dataSource={data} />
      <Modal
        open={createOpen}
        title={t('scm.sret.createTitle')}
        width={960}
        onOk={handleCreate}
        onCancel={() => setCreateOpen(false)}
        destroyOnHidden
      >
        <Form form={form} layout="vertical">
          <Space size="large" wrap>
            <Form.Item
              name="salesOrderId"
              label={t('scm.sret.sourceOrder')}
              rules={[{ required: true, message: t('scm.sret.sourceOrderRequired') }]}
            >
              <Select
                showSearch
                optionFilterProp="label"
                style={{ width: 320 }}
                onChange={handleOrderChange}
                options={orders.map((order) => ({
                  value: order.id,
                  label: `${order.docNo} / ${order.customerName ?? ''}`,
                }))}
              />
            </Form.Item>
            <Form.Item name="docDate" label={t('scm.pret.docDate')} rules={[{ required: true }]}>
              <DatePicker />
            </Form.Item>
          </Space>
          <Table<OrderLineView>
            rowKey="lineNo"
            size="small"
            columns={orderLineColumns}
            dataSource={orderLines}
            pagination={false}
          />
          <Form.Item name="remark" label={t('common.remark')} style={{ marginTop: 16 }}>
            <Input.TextArea rows={2} maxLength={255} />
          </Form.Item>
        </Form>
      </Modal>
      <Modal
        open={detail !== null}
        title={detail ? t('scm.sret.docTitle', { no: detail.docNo }) : t('scm.sret.detailTitle')}
        footer={null}
        width={960}
        onCancel={() => setDetail(null)}
        destroyOnHidden
      >
        {detail ? (
          <Space direction="vertical" size="middle" style={{ width: '100%' }}>
            <Space size="large" wrap>
              <span>{t('scm.common.customerLine', { value: String(detail.customerName) })}</span>
              <span>{t('scm.common.dateLine', { value: detail.docDate })}</span>
              <span>{t('scm.common.statusLine', { value: scmStatusLabel(detail.status, t) })}</span>
              <span>{t('scm.common.amountLine', { value: money(detail.totalAmount) })}</span>
            </Space>
            <Table<ReturnLineView>
              rowKey="lineNo"
              size="small"
              columns={lineColumns}
              dataSource={detail.lines ?? []}
              pagination={false}
            />
          </Space>
        ) : null}
      </Modal>
    </Space>
  );
}
