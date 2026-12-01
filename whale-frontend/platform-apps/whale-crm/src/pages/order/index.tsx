// 商务订单：筛选分页、报价 / 合同转单与手工建单、提交审批、下发重试、取消与对账
import { useCallback, useEffect, useState } from 'react';
import {
  Button,
  Card,
  Descriptions,
  Drawer,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import type { FormListFieldData, TableProps } from 'antd';
import {
  cancelOrder,
  createOrder,
  getOrder,
  pageOrders,
  reconcileOrders,
  retryOrder,
  submitOrder,
  updateOrder,
  type OrderSourceType,
  type SalesOrderCreateInput,
  type SalesOrderLineInput,
  type SalesOrderPageQuery,
  type SalesOrderUpdateInput,
  type SalesOrderView,
} from '../../api/commerce';
import { hasPermission } from '../../utils/permission';
import {
  ORDER_SOURCE_LABEL_KEYS,
  ORDER_STATUS_COLOR,
  ORDER_STATUS_LABEL_KEYS,
  enumOptions,
  formatDateTime,
  labelOf,
} from '../../utils/dict';
import { useI18n } from '../../i18n';
import { tt } from '../../i18n/t';

/** 筛选条件 */
interface OrderFilterValues {
  keyword?: string;
  customerId?: number | null;
  status?: string;
}

/** 订单行表单值 */
interface OrderLineFormValues {
  itemCode?: string;
  itemName?: string;
  specification?: string;
  uom?: string;
  quantity: number;
  unitPrice: number;
  remark?: string;
}

/** 订单表单值 */
interface OrderFormValues {
  sourceType: OrderSourceType;
  sourceId?: number | null;
  customerId?: number | null;
  title?: string;
  currency?: string;
  remark?: string;
  lines: OrderLineFormValues[];
}

/**
 * 读取错误文案。
 *
 * @param error 异常对象
 * @returns 可展示的错误信息
 */
function errorText(error: unknown): string {
  return error instanceof Error ? error.message : tt('common.failed');
}

/**
 * 格式化金额。
 *
 * @param value 后端金额
 * @returns 千分位金额文本
 */
function formatAmount(value?: number | string | null): string {
  if (value === null || value === undefined || value === '') {
    return '-';
  }
  const num = Number(value);
  return Number.isNaN(num)
    ? String(value)
    : num.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

interface OrderFormModalProps {
  open: boolean;
  initial: SalesOrderView | null;
  onCancel: () => void;
  onSaved: () => void;
}

/** 订单新建 / 编辑弹窗（含手工明细行） */
function OrderFormModal({ open, initial, onCancel, onSaved }: OrderFormModalProps) {
  const { t } = useI18n();
  const [form] = Form.useForm<OrderFormValues>();
  const [saving, setSaving] = useState(false);
  const [sourceType, setSourceType] = useState<OrderSourceType>('MANUAL');

  useEffect(() => {
    if (!open) {
      return;
    }
    if (initial) {
      setSourceType('MANUAL');
      form.setFieldsValue({
        sourceType: 'MANUAL',
        customerId: initial.customerId,
        title: initial.title ?? undefined,
        currency: initial.currency ?? 'CNY',
        remark: initial.remark ?? undefined,
        lines: (initial.lines ?? []).map((line) => ({
          itemCode: line.itemCode ?? undefined,
          itemName: line.itemName ?? undefined,
          specification: line.specification ?? undefined,
          uom: line.uom ?? undefined,
          quantity:
            line.quantity === null || line.quantity === undefined ? 1 : Number(line.quantity),
          unitPrice:
            line.unitPrice === null || line.unitPrice === undefined ? 0 : Number(line.unitPrice),
          remark: line.remark ?? undefined,
        })),
      });
    } else {
      setSourceType('MANUAL');
      form.resetFields();
      form.setFieldsValue({
        sourceType: 'MANUAL',
        currency: 'CNY',
        lines: [{ quantity: 1, unitPrice: 0 }],
      });
    }
  }, [open, initial, form]);

  const handleOk = async () => {
    setSaving(true);
    try {
      const values = await form.validateFields();
      const lines: SalesOrderLineInput[] = (values.lines ?? []).map((line) => ({
        itemCode: line.itemCode || undefined,
        itemName: line.itemName || undefined,
        specification: line.specification || undefined,
        uom: line.uom || undefined,
        quantity: line.quantity,
        unitPrice: line.unitPrice,
        remark: line.remark,
      }));
      if (initial) {
        const payload: SalesOrderUpdateInput = {
          title: values.title,
          currency: values.currency,
          remark: values.remark,
          lines,
        };
        await updateOrder(initial.id, payload);
        message.success(t('ord.updated'));
      } else if (values.sourceType === 'QUOTE') {
        const payload: SalesOrderCreateInput = {
          sourceType: 'QUOTE',
          sourceId: values.sourceId ?? null,
          title: values.title,
          currency: values.currency,
          remark: values.remark,
        };
        const created = await createOrder(payload);
        message.success(t('ord.createdWithHint', { no: created.orderNo }));
      } else {
        const payload: SalesOrderCreateInput = {
          sourceType: values.sourceType,
          sourceId: values.sourceType === 'CONTRACT' ? (values.sourceId ?? null) : null,
          customerId: values.sourceType === 'MANUAL' ? (values.customerId ?? null) : null,
          title: values.title,
          currency: values.currency,
          remark: values.remark,
          lines,
        };
        const created = await createOrder(payload);
        message.success(t('ord.created', { no: created.orderNo }));
      }
      onSaved();
    } catch (error) {
      if (error instanceof Error) {
        message.error(errorText(error));
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      title={initial ? t('ord.editTitle', { no: initial.orderNo }) : t('ord.createTitle')}
      width={1080}
      confirmLoading={saving}
      okText={t('common.save')}
      cancelText={t('common.cancel')}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnClose
    >
      <Form form={form} layout="vertical" preserve={false}>
        <Space size={12} style={{ display: 'flex' }}>
          <Form.Item name="sourceType" label={t('ord.sourceType')} style={{ flex: 1 }}>
            <Select
              disabled={Boolean(initial)}
              options={[
                { value: 'MANUAL', label: t('ord.sourceManual') },
                { value: 'QUOTE', label: t('ord.sourceQuote') },
                { value: 'CONTRACT', label: t('ord.sourceContract') },
              ]}
              onChange={(value: OrderSourceType) => setSourceType(value)}
            />
          </Form.Item>
          {!initial && sourceType !== 'MANUAL' && (
            <Form.Item
              name="sourceId"
              label={sourceType === 'QUOTE' ? t('ord.quoteId') : t('ord.contractId')}
              rules={[{ required: true, message: t('ord.requiredSourceId') }]}
              style={{ flex: 1 }}
            >
              <InputNumber min={1} precision={0} style={{ width: '100%' }} />
            </Form.Item>
          )}
          {!initial && sourceType === 'MANUAL' && (
            <Form.Item
              name="customerId"
              label={t('common.customerId')}
              rules={[{ required: true, message: t('ord.requiredCustomerId') }]}
              style={{ flex: 1 }}
            >
              <InputNumber min={1} precision={0} style={{ width: '100%' }} />
            </Form.Item>
          )}
          <Form.Item name="currency" label={t('ord.currency')} style={{ flex: 1 }}>
            <Select
              options={[
                { value: 'CNY', label: t('ord.cny') },
                { value: 'USD', label: t('ord.usd') },
                { value: 'EUR', label: t('ord.eur') },
              ]}
            />
          </Form.Item>
        </Space>
        <Form.Item name="title" label={t('ord.orderTitle')}>
          <Input maxLength={100} />
        </Form.Item>
        <Form.Item name="remark" label={t('common.remark')}>
          <Input.TextArea rows={2} maxLength={500} showCount />
        </Form.Item>
        {sourceType === 'QUOTE' && !initial ? (
          <Typography.Text type="secondary">{t('ord.quoteNotice')}</Typography.Text>
        ) : (
          <>
            <Typography.Text strong>{t('ord.lines')}</Typography.Text>
            <Form.List name="lines">
              {(fields, { add, remove }) => (
                <>
                  <Table<FormListFieldData>
                    style={{ marginTop: 8 }}
                    rowKey="key"
                    size="small"
                    dataSource={fields}
                    pagination={false}
                    scroll={{ x: 960 }}
                    columns={[
                      {
                        title: t('ord.itemCode'),
                        width: 140,
                        render: (_, field) => (
                          <Form.Item name={[field.name, 'itemCode']} style={{ marginBottom: 0 }}>
                            <Input maxLength={50} />
                          </Form.Item>
                        ),
                      },
                      {
                        title: t('ord.itemName'),
                        width: 160,
                        render: (_, field) => (
                          <Form.Item
                            name={[field.name, 'itemName']}
                            rules={[{ required: true, message: t('ord.requiredItemName') }]}
                            style={{ marginBottom: 0 }}
                          >
                            <Input maxLength={100} />
                          </Form.Item>
                        ),
                      },
                      {
                        title: t('ord.spec'),
                        width: 110,
                        render: (_, field) => (
                          <Form.Item
                            name={[field.name, 'specification']}
                            style={{ marginBottom: 0 }}
                          >
                            <Input maxLength={50} />
                          </Form.Item>
                        ),
                      },
                      {
                        title: t('ord.uom'),
                        width: 80,
                        render: (_, field) => (
                          <Form.Item name={[field.name, 'uom']} style={{ marginBottom: 0 }}>
                            <Input maxLength={20} />
                          </Form.Item>
                        ),
                      },
                      {
                        title: t('ord.quantity'),
                        width: 100,
                        render: (_, field) => (
                          <Form.Item
                            name={[field.name, 'quantity']}
                            rules={[{ required: true, message: t('ord.requiredQuantity') }]}
                            style={{ marginBottom: 0 }}
                          >
                            <InputNumber min={0} precision={2} style={{ width: '100%' }} />
                          </Form.Item>
                        ),
                      },
                      {
                        title: t('ord.unitPrice'),
                        width: 110,
                        render: (_, field) => (
                          <Form.Item
                            name={[field.name, 'unitPrice']}
                            rules={[{ required: true, message: t('ord.requiredUnitPrice') }]}
                            style={{ marginBottom: 0 }}
                          >
                            <InputNumber min={0} precision={2} style={{ width: '100%' }} />
                          </Form.Item>
                        ),
                      },
                      {
                        title: t('common.remark'),
                        width: 140,
                        render: (_, field) => (
                          <Form.Item name={[field.name, 'remark']} style={{ marginBottom: 0 }}>
                            <Input maxLength={100} />
                          </Form.Item>
                        ),
                      },
                      {
                        title: t('common.actions'),
                        width: 60,
                        fixed: 'right',
                        render: (_, field) => (
                          <Button
                            size="small"
                            type="link"
                            danger
                            onClick={() => remove(field.name)}
                          >
                            {t('common.delete')}
                          </Button>
                        ),
                      },
                    ]}
                  />
                  <Button
                    type="dashed"
                    block
                    style={{ marginTop: 8 }}
                    onClick={() => add({ quantity: 1, unitPrice: 0 })}
                  >
                    {t('ord.addLine')}
                  </Button>
                </>
              )}
            </Form.List>
          </>
        )}
      </Form>
    </Modal>
  );
}

interface OrderDetailDrawerProps {
  orderId: number | null;
  onClose: () => void;
}

/** 订单详情抽屉 */
function OrderDetailDrawer({ orderId, onClose }: OrderDetailDrawerProps) {
  const { t } = useI18n();
  const [detail, setDetail] = useState<SalesOrderView | null>(null);

  useEffect(() => {
    if (!orderId) {
      setDetail(null);
      return;
    }
    let active = true;
    getOrder(orderId)
      .then((data) => {
        if (active) {
          setDetail(data);
        }
      })
      .catch((error: unknown) => {
        message.error(errorText(error));
      });
    return () => {
      active = false;
    };
  }, [orderId]);

  return (
    <Drawer
      open={Boolean(orderId)}
      title={detail ? t('ord.detailTitle', { no: detail.orderNo }) : t('ord.detail')}
      width={780}
      onClose={onClose}
    >
      {detail && (
        <>
          <Descriptions bordered size="small" column={2}>
            <Descriptions.Item label={t('ord.orderNo')}>{detail.orderNo}</Descriptions.Item>
            <Descriptions.Item label={t('common.status')}>
              <Tag color={ORDER_STATUS_COLOR[detail.status as string]}>
                {labelOf(ORDER_STATUS_LABEL_KEYS, detail.status as string, t)}
              </Tag>
            </Descriptions.Item>
            <Descriptions.Item label={t('ord.sourceType')}>
              {labelOf(ORDER_SOURCE_LABEL_KEYS, detail.sourceType, t)}
            </Descriptions.Item>
            <Descriptions.Item label={t('ord.sourceDoc')}>
              {detail.sourceOrderNo || '-'}
            </Descriptions.Item>
            <Descriptions.Item label={t('common.customerId')}>
              {detail.customerId}
            </Descriptions.Item>
            <Descriptions.Item label={t('ord.customerCode')}>
              {detail.customerCode || '-'}
            </Descriptions.Item>
            <Descriptions.Item label={t('ord.totalAmount')}>
              {formatAmount(detail.totalAmount)}
            </Descriptions.Item>
            <Descriptions.Item label={t('ord.currency')}>
              {detail.currency || '-'}
            </Descriptions.Item>
            <Descriptions.Item label={t('ord.erpOrderNo')}>
              {detail.erpOrderNo || '-'}
            </Descriptions.Item>
            <Descriptions.Item label={t('ord.erpFulfillStatus')}>
              {detail.erpStatus || '-'}
            </Descriptions.Item>
            <Descriptions.Item label={t('ord.pushAttempts')}>
              {detail.pushAttempts ?? '-'}
            </Descriptions.Item>
            <Descriptions.Item label={t('ord.pushedAt')}>
              {formatDateTime(detail.pushedAt)}
            </Descriptions.Item>
            <Descriptions.Item label={t('ord.submittedAt')}>
              {formatDateTime(detail.submittedAt)}
            </Descriptions.Item>
            <Descriptions.Item label={t('ord.approvedAt')}>
              {formatDateTime(detail.approvedAt)}
            </Descriptions.Item>
            <Descriptions.Item label={t('ord.lastPushError')} span={2}>
              {detail.lastPushError || '-'}
            </Descriptions.Item>
            <Descriptions.Item label={t('common.remark')} span={2}>
              {detail.remark || '-'}
            </Descriptions.Item>
          </Descriptions>
          <Typography.Text strong style={{ display: 'block', margin: '16px 0 8px' }}>
            {t('ord.lines')}
          </Typography.Text>
          <Table
            rowKey={(line) => String(line.id ?? line.lineNo ?? 0)}
            size="small"
            pagination={false}
            dataSource={detail.lines ?? []}
            columns={[
              { title: t('ord.lineNo'), dataIndex: 'lineNo', width: 60 },
              {
                title: t('ord.itemCode'),
                dataIndex: 'itemCode',
                width: 130,
                render: (value) => value || '-',
              },
              {
                title: t('ord.itemName'),
                dataIndex: 'itemName',
                width: 160,
                render: (value) => value || '-',
              },
              {
                title: t('ord.quantity'),
                dataIndex: 'quantity',
                width: 90,
                align: 'right',
                render: (value) => value ?? '-',
              },
              {
                title: t('ord.unitPrice'),
                dataIndex: 'unitPrice',
                width: 110,
                align: 'right',
                render: (value) => formatAmount(value),
              },
              {
                title: t('ord.lineAmount'),
                dataIndex: 'amount',
                width: 120,
                align: 'right',
                render: (value) => formatAmount(value),
              },
            ]}
          />
          <Typography.Text type="secondary" style={{ display: 'block', marginTop: 12 }}>
            {t('ord.erpNote')}
          </Typography.Text>
        </>
      )}
    </Drawer>
  );
}

/** 商务订单页 */
export default function OrderPage() {
  const { t } = useI18n();
  const [filterForm] = Form.useForm<OrderFilterValues>();
  const [rows, setRows] = useState<SalesOrderView[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState<SalesOrderPageQuery>({});
  const [page, setPage] = useState({ current: 1, size: 10 });
  const [editing, setEditing] = useState<SalesOrderView | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [detailId, setDetailId] = useState<number | null>(null);
  const [reconciling, setReconciling] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const result = await pageOrders({ ...filters, current: page.current, size: page.size });
      setRows(result.records);
      setTotal(Number(result.total));
    } catch (error) {
      message.error(errorText(error));
    } finally {
      setLoading(false);
    }
  }, [filters, page]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSearch = (values: OrderFilterValues) => {
    setFilters({
      keyword: values.keyword || undefined,
      customerId: values.customerId ?? null,
      status: values.status || undefined,
    });
    setPage((prev) => ({ ...prev, current: 1 }));
  };

  const handleReset = () => {
    filterForm.resetFields();
    setFilters({});
    setPage((prev) => ({ ...prev, current: 1 }));
  };

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (row: SalesOrderView) => {
    setEditing(row);
    setFormOpen(true);
  };

  const runAction = async (action: () => Promise<SalesOrderView>, successText: string) => {
    try {
      await action();
      message.success(successText);
      void loadData();
    } catch (error) {
      message.error(errorText(error));
    }
  };

  const handleReconcile = async () => {
    setReconciling(true);
    try {
      const count = await reconcileOrders();
      message.success(t('ord.reconciled', { count }));
      void loadData();
    } catch (error) {
      message.error(errorText(error));
    } finally {
      setReconciling(false);
    }
  };

  const columns: TableProps<SalesOrderView>['columns'] = [
    { title: t('ord.orderNo'), dataIndex: 'orderNo', width: 190, fixed: 'left' },
    {
      title: t('ord.source'),
      dataIndex: 'sourceType',
      width: 110,
      render: (value?: string | null) => <Tag>{labelOf(ORDER_SOURCE_LABEL_KEYS, value, t)}</Tag>,
    },
    {
      title: t('ord.customerCode'),
      dataIndex: 'customerCode',
      width: 130,
      render: (value?: string | null) => value || '-',
    },
    {
      title: t('ord.title'),
      dataIndex: 'title',
      width: 200,
      ellipsis: true,
      render: (value?: string | null) => value || '-',
    },
    {
      title: t('ord.totalAmount'),
      dataIndex: 'totalAmount',
      width: 140,
      align: 'right',
      render: (value?: number | string | null) => formatAmount(value),
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      width: 110,
      render: (value?: string | null) => (
        <Tag color={ORDER_STATUS_COLOR[value ?? '']}>
          {labelOf(ORDER_STATUS_LABEL_KEYS, value, t)}
        </Tag>
      ),
    },
    {
      title: t('ord.erpOrderNo'),
      dataIndex: 'erpOrderNo',
      width: 170,
      render: (value?: string | null) => value || '-',
    },
    {
      title: t('ord.erpStatus'),
      dataIndex: 'erpStatus',
      width: 120,
      render: (value?: string | null) => value || '-',
    },
    {
      title: t('ord.attempts'),
      dataIndex: 'pushAttempts',
      width: 80,
      align: 'right',
      render: (value?: number | null) => value ?? '-',
    },
    {
      title: t('ord.lastPushError'),
      dataIndex: 'lastPushError',
      width: 220,
      ellipsis: true,
      render: (value?: string | null) => value || '-',
    },
    {
      title: t('common.actions'),
      key: 'action',
      fixed: 'right',
      width: 220,
      render: (_, row) => (
        <Space size={0}>
          <Button size="small" type="link" onClick={() => setDetailId(row.id)}>
            {t('common.detail')}
          </Button>
          {row.status === 'DRAFT' && hasPermission('sys:crm:order:update') && (
            <Button size="small" type="link" onClick={() => openEdit(row)}>
              {t('common.edit')}
            </Button>
          )}
          {(row.status === 'DRAFT' || row.status === 'REJECTED') &&
            hasPermission('sys:crm:order:submit') && (
              <Popconfirm
                title={t('ord.submitApproval')}
                description={t('ord.submitDesc')}
                onConfirm={() => void runAction(() => submitOrder(row.id), t('ord.submitted'))}
              >
                <Button size="small" type="link">
                  {t('common.submit')}
                </Button>
              </Popconfirm>
            )}
          {(row.status === 'APPROVED' || row.status === 'PUSH_FAILED') &&
            hasPermission('sys:crm:order:retry') && (
              <Popconfirm
                title={t('ord.retryPush')}
                description={t('ord.retryDesc')}
                onConfirm={() => void runAction(() => retryOrder(row.id), t('ord.retryDone'))}
              >
                <Button size="small" type="link">
                  {t('ord.retry')}
                </Button>
              </Popconfirm>
            )}
          {row.status !== 'CANCELLED' &&
            row.status !== 'PUSHED' &&
            hasPermission('sys:crm:order:cancel') && (
              <Popconfirm
                title={t('ord.cancelOrder')}
                description={t('ord.cancelDesc')}
                onConfirm={() => void runAction(() => cancelOrder(row.id), t('ord.cancelled'))}
              >
                <Button size="small" type="link" danger>
                  {t('common.cancel')}
                </Button>
              </Popconfirm>
            )}
        </Space>
      ),
    },
  ];

  return (
    <Card
      title={t('ord.pageTitle')}
      extra={
        <Space>
          {hasPermission('sys:crm:order:reconcile') && (
            <Button loading={reconciling} onClick={() => void handleReconcile()}>
              {t('ord.reconcile')}
            </Button>
          )}
          {hasPermission('sys:crm:order:create') && (
            <Button type="primary" onClick={openCreate}>
              {t('ord.create')}
            </Button>
          )}
        </Space>
      }
    >
      <Form
        form={filterForm}
        layout="inline"
        onFinish={handleSearch}
        style={{ marginBottom: 16, rowGap: 12 }}
      >
        <Form.Item name="keyword">
          <Input placeholder={t('ord.keywordPlaceholder')} allowClear style={{ width: 200 }} />
        </Form.Item>
        <Form.Item name="customerId">
          <InputNumber
            min={1}
            precision={0}
            placeholder={t('common.customerId')}
            style={{ width: 130 }}
          />
        </Form.Item>
        <Form.Item name="status">
          <Select
            placeholder={t('ord.statusPlaceholder')}
            allowClear
            style={{ width: 140 }}
            options={enumOptions(ORDER_STATUS_LABEL_KEYS, t)}
          />
        </Form.Item>
        <Form.Item>
          <Space>
            <Button type="primary" htmlType="submit">
              {t('common.search')}
            </Button>
            <Button onClick={handleReset}>{t('common.reset')}</Button>
          </Space>
        </Form.Item>
      </Form>
      <Table<SalesOrderView>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={rows}
        scroll={{ x: 1800 }}
        pagination={{
          current: page.current,
          pageSize: page.size,
          total,
          showSizeChanger: true,
          showTotal: (count) => t('common.total', { count }),
          onChange: (current, size) => setPage({ current, size }),
        }}
      />
      <Typography.Text type="secondary" style={{ display: 'block', marginTop: 12 }}>
        {t('ord.workflowNote')}
      </Typography.Text>

      <OrderFormModal
        open={formOpen}
        initial={editing}
        onCancel={() => setFormOpen(false)}
        onSaved={() => {
          setFormOpen(false);
          void loadData();
        }}
      />
      <OrderDetailDrawer orderId={detailId} onClose={() => setDetailId(null)} />
    </Card>
  );
}
