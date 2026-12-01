// 退换货申请：按商务订单选行申请、提交审批、下发失败重试与对账 ERP 退货单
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
import { getOrder, type SalesOrderLineView, type SalesOrderView } from '../../api/commerce';
import {
  cancelReturn,
  createReturn,
  getReturn,
  pageReturns,
  reconcileReturn,
  retryReturn,
  submitReturn,
  updateReturn,
  type ReturnLineInput,
  type ReturnPageQuery,
  type ReturnRequestInput,
  type ReturnRequestView,
} from '../../api/service';
import { hasPermission } from '../../utils/permission';
import {
  RETURN_STATUS_COLOR,
  RETURN_STATUS_LABEL_KEYS,
  RETURN_TYPE_LABEL_KEYS,
  enumOptions,
  labelOf,
} from '../../utils/dict';
import { useI18n } from '../../i18n';
import { tt } from '../../i18n/t';
import type { MessageKey } from '../../i18n/messages';

/** 申请类型选项：换货本期禁用，文案单独给一条（含「暂未开放」） */
const REQUEST_TYPE_OPTIONS: { value: string; labelKey: MessageKey; disabled?: boolean }[] = [
  { value: 'RETURN', labelKey: 'rt.typeReturn' },
  { value: 'EXCHANGE', labelKey: 'rt.typeExchangeDisabled', disabled: true },
];

/** 是否具备退换货管理权限 */
const CAN_MANAGE = hasPermission('sys:crm:return:manage');

/** 筛选条件 */
interface ReturnFilterValues {
  keyword?: string;
  orderId?: number | null;
  customerId?: number | null;
  status?: string;
}

/** 申请行表单值 */
interface ReturnLineFormValues {
  orderLineNo: number;
  quantity: number;
}

/** 申请表单值 */
interface ReturnFormValues {
  requestType: string;
  orderId: number;
  reason?: string;
  lines: ReturnLineFormValues[];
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

/**
 * 格式化数量。
 *
 * @param value 后端数量
 * @returns 数量文本
 */
function formatQuantity(value?: number | string | null): string {
  if (value === null || value === undefined || value === '') {
    return '-';
  }
  const num = Number(value);
  return Number.isNaN(num) ? String(value) : String(num);
}

interface ReturnFormModalProps {
  open: boolean;
  initial: ReturnRequestView | null;
  onCancel: () => void;
  onSaved: () => void;
}

/** 退换货申请新建 / 编辑弹窗（按商务订单行填写退货数量） */
function ReturnFormModal({ open, initial, onCancel, onSaved }: ReturnFormModalProps) {
  const { t } = useI18n();
  const [form] = Form.useForm<ReturnFormValues>();
  const [saving, setSaving] = useState(false);
  const [loadingOrder, setLoadingOrder] = useState(false);
  const [order, setOrder] = useState<SalesOrderView | null>(null);
  const [orderLines, setOrderLines] = useState<SalesOrderLineView[]>([]);

  /**
   * 按订单 ID 载入订单及其行。
   *
   * @param orderId 商务订单 ID
   */
  const loadOrder = useCallback(async (orderId: number) => {
    setLoadingOrder(true);
    try {
      const data = await getOrder(orderId);
      setOrder(data);
      setOrderLines(data.lines ?? []);
      return data;
    } catch (error) {
      setOrder(null);
      setOrderLines([]);
      message.error(errorText(error));
      return null;
    } finally {
      setLoadingOrder(false);
    }
  }, []);

  useEffect(() => {
    if (!open) {
      setOrder(null);
      setOrderLines([]);
      return;
    }
    if (initial) {
      form.setFieldsValue({
        requestType: initial.requestType ?? 'RETURN',
        orderId: initial.orderId ?? 0,
        reason: initial.reason ?? undefined,
        lines: (initial.items ?? []).map((item) => ({
          orderLineNo: item.orderLineNo ?? 0,
          quantity:
            item.quantity === null || item.quantity === undefined ? 1 : Number(item.quantity),
        })),
      });
      if (initial.orderId) {
        void loadOrder(initial.orderId);
      }
    } else {
      form.resetFields();
      form.setFieldsValue({ requestType: 'RETURN', lines: [] });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initial, form]);

  /**
   * 订单 ID 变更后载入订单行。
   */
  const handleOrderChange = async () => {
    const orderId = form.getFieldValue('orderId');
    if (!orderId) {
      setOrder(null);
      setOrderLines([]);
      return;
    }
    const data = await loadOrder(orderId as number);
    if (data) {
      form.setFieldValue('lines', []);
    }
  };

  const handleOk = async () => {
    setSaving(true);
    try {
      const values = await form.validateFields();
      const lines: ReturnLineInput[] = (values.lines ?? []).map((line) => ({
        orderLineNo: line.orderLineNo,
        quantity: line.quantity,
      }));
      const payload: ReturnRequestInput = {
        requestType: values.requestType,
        orderId: values.orderId,
        reason: values.reason,
        lines,
      };
      if (initial) {
        await updateReturn(initial.id, payload);
        message.success(t('rt.updated'));
      } else {
        const created = await createReturn(payload);
        message.success(t('rt.created', { no: created.returnNo }));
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
      title={initial ? t('rt.editTitle', { no: initial.returnNo }) : t('rt.newTitle')}
      width={860}
      confirmLoading={saving}
      okText={t('common.save')}
      cancelText={t('common.cancel')}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnClose
    >
      <Form form={form} layout="vertical" preserve={false}>
        <Space size={12} style={{ display: 'flex' }}>
          <Form.Item name="requestType" label={t('rt.requestType')} style={{ width: 160 }}>
            <Select
              options={REQUEST_TYPE_OPTIONS.map((item) => ({
                value: item.value,
                label: t(item.labelKey),
                disabled: item.disabled,
              }))}
            />
          </Form.Item>
          <Form.Item
            name="orderId"
            label={t('rt.orderId')}
            rules={[{ required: true, message: t('rt.requiredOrderId') }]}
            style={{ width: 220 }}
          >
            <InputNumber
              min={1}
              precision={0}
              style={{ width: '100%' }}
              onChange={() => {
                setOrder(null);
                setOrderLines([]);
                form.setFieldValue('lines', []);
              }}
            />
          </Form.Item>
          <Form.Item label=" ">
            <Button loading={loadingOrder} onClick={() => void handleOrderChange()}>
              {t('rt.loadOrderLines')}
            </Button>
          </Form.Item>
        </Space>
        {order && (
          <Typography.Text type="secondary" style={{ display: 'block', marginBottom: 12 }}>
            {t('rt.orderInfo', {
              no: order.orderNo,
              erpNo: order.erpOrderNo || t('rt.notPushed'),
              customerId: order.customerId,
            })}
            {!order.erpOrderNo && t('rt.orderNotPushed')}
          </Typography.Text>
        )}
        <Form.Item name="reason" label={t('rt.reason')}>
          <Input.TextArea rows={2} maxLength={500} showCount />
        </Form.Item>
        <Typography.Text strong>{t('rt.lines')}</Typography.Text>
        <Form.List name="lines">
          {(fields, { add, remove }) => (
            <>
              <Table<FormListFieldData>
                style={{ marginTop: 8 }}
                rowKey="key"
                size="small"
                dataSource={fields}
                pagination={false}
                locale={{ emptyText: t('rt.emptyLines') }}
                columns={[
                  {
                    title: t('rt.orderLine'),
                    width: 320,
                    render: (_, field) => (
                      <Form.Item
                        name={[field.name, 'orderLineNo']}
                        rules={[{ required: true, message: t('rt.requiredOrderLine') }]}
                        style={{ marginBottom: 0 }}
                      >
                        <Select
                          placeholder={t('rt.selectOrderLine')}
                          options={orderLines.map((line) => ({
                            value: line.lineNo ?? 0,
                            label: t('rt.lineOption', {
                              no: line.lineNo ?? '-',
                              name: line.itemName || line.itemCode || '-',
                              qty: formatQuantity(line.quantity),
                            }),
                          }))}
                        />
                      </Form.Item>
                    ),
                  },
                  {
                    title: t('rt.returnQty'),
                    width: 160,
                    render: (_, field) => (
                      <Form.Item
                        name={[field.name, 'quantity']}
                        rules={[{ required: true, message: t('rt.requiredReturnQty') }]}
                        style={{ marginBottom: 0 }}
                      >
                        <InputNumber min={0.0001} precision={4} style={{ width: '100%' }} />
                      </Form.Item>
                    ),
                  },
                  {
                    title: t('common.actions'),
                    width: 70,
                    render: (_, field) => (
                      <Button size="small" type="link" danger onClick={() => remove(field.name)}>
                        {t('common.delete')}
                      </Button>
                    ),
                  },
                ]}
              />
              <Button
                type="dashed"
                block
                disabled={orderLines.length === 0}
                style={{ marginTop: 8 }}
                onClick={() => add({ quantity: 1 })}
              >
                {t('rt.addLine')}
              </Button>
            </>
          )}
        </Form.List>
      </Form>
    </Modal>
  );
}

interface ReturnDetailDrawerProps {
  returnId: number | null;
  onClose: () => void;
  onRefresh: () => void;
}

/** 退换货申请详情抽屉 */
function ReturnDetailDrawer({ returnId, onClose, onRefresh }: ReturnDetailDrawerProps) {
  const { t } = useI18n();
  const [detail, setDetail] = useState<ReturnRequestView | null>(null);

  useEffect(() => {
    if (!returnId) {
      setDetail(null);
      return;
    }
    let active = true;
    getReturn(returnId)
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
  }, [returnId]);

  const runReconcile = async () => {
    if (!returnId) {
      return;
    }
    try {
      const data = await reconcileReturn(returnId);
      setDetail(data);
      message.success(t('rt.reconciled'));
      onRefresh();
    } catch (error) {
      message.error(errorText(error));
    }
  };

  return (
    <Drawer
      open={Boolean(returnId)}
      title={detail ? t('rt.detailTitle', { no: detail.returnNo }) : t('rt.detailPlain')}
      width={780}
      onClose={onClose}
      extra={
        CAN_MANAGE && detail?.status !== 'CANCELLED' ? (
          <Button onClick={() => void runReconcile()}>{t('rt.reconcile')}</Button>
        ) : null
      }
    >
      {detail && (
        <>
          <Descriptions bordered size="small" column={2}>
            <Descriptions.Item label={t('rt.returnNo')}>{detail.returnNo}</Descriptions.Item>
            <Descriptions.Item label={t('common.status')}>
              <Tag color={RETURN_STATUS_COLOR[detail.status as string]}>
                {labelOf(RETURN_STATUS_LABEL_KEYS, detail.status as string, t)}
              </Tag>
            </Descriptions.Item>
            <Descriptions.Item label={t('rt.requestType')}>
              {labelOf(RETURN_TYPE_LABEL_KEYS, detail.requestType, t)}
            </Descriptions.Item>
            <Descriptions.Item label={t('rt.orderId')}>{detail.orderId ?? '-'}</Descriptions.Item>
            <Descriptions.Item label={t('rt.erpOrderNo')}>
              {detail.erpOrderNo || '-'}
            </Descriptions.Item>
            <Descriptions.Item label={t('rt.erpReturnNo')}>
              {detail.erpReturnNo || '-'}
            </Descriptions.Item>
            <Descriptions.Item label={t('rt.customerCode')}>
              {detail.customerCode || '-'}
            </Descriptions.Item>
            <Descriptions.Item label={t('rt.customerName')}>
              {detail.customerName || '-'}
            </Descriptions.Item>
            <Descriptions.Item label={t('rt.totalAmount')}>
              {formatAmount(detail.totalAmount)}
            </Descriptions.Item>
            <Descriptions.Item label={t('rt.pushAttempts')}>
              {detail.pushAttempts ?? '-'}
            </Descriptions.Item>
            <Descriptions.Item label={t('rt.erpStatus')}>
              {detail.erpStatus || '-'}
            </Descriptions.Item>
            <Descriptions.Item label={t('rt.lastError')}>
              {detail.lastError || '-'}
            </Descriptions.Item>
            <Descriptions.Item label={t('rt.reason')} span={2}>
              {detail.reason || '-'}
            </Descriptions.Item>
          </Descriptions>
          <Typography.Text strong style={{ display: 'block', margin: '16px 0 8px' }}>
            {t('rt.lines')}
          </Typography.Text>
          <Table
            rowKey={(line) => String(line.lineNo ?? 0)}
            size="small"
            pagination={false}
            dataSource={detail.items ?? []}
            columns={[
              { title: t('rt.lineNo'), dataIndex: 'lineNo', width: 60 },
              { title: t('rt.orderLineNo'), dataIndex: 'orderLineNo', width: 90 },
              {
                title: t('rt.itemCode'),
                dataIndex: 'itemCode',
                width: 130,
                render: (value) => value || '-',
              },
              {
                title: t('rt.itemName'),
                dataIndex: 'itemName',
                width: 160,
                render: (value) => value || '-',
              },
              {
                title: t('rt.returnQty'),
                dataIndex: 'quantity',
                width: 100,
                align: 'right',
                render: (value) => formatQuantity(value),
              },
              {
                title: t('rt.unitPrice'),
                dataIndex: 'unitPrice',
                width: 110,
                align: 'right',
                render: (value) => formatAmount(value),
              },
              {
                title: t('rt.lineAmount'),
                dataIndex: 'amount',
                width: 120,
                align: 'right',
                render: (value) => formatAmount(value),
              },
            ]}
          />
          <Typography.Text type="secondary" style={{ display: 'block', marginTop: 12 }}>
            {t('rt.erpNote')}
          </Typography.Text>
        </>
      )}
    </Drawer>
  );
}

/** 退换货申请页 */
export default function ReturnPage() {
  const { t } = useI18n();
  const [filterForm] = Form.useForm<ReturnFilterValues>();
  const [rows, setRows] = useState<ReturnRequestView[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState<ReturnPageQuery>({});
  const [page, setPage] = useState({ current: 1, size: 10 });
  const [editing, setEditing] = useState<ReturnRequestView | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [detailId, setDetailId] = useState<number | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const result = await pageReturns({ ...filters, current: page.current, size: page.size });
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

  const handleSearch = (values: ReturnFilterValues) => {
    setFilters({
      keyword: values.keyword || undefined,
      orderId: values.orderId ?? null,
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

  const openEdit = async (row: ReturnRequestView) => {
    try {
      const detail = await getReturn(row.id);
      setEditing(detail);
      setFormOpen(true);
    } catch (error) {
      message.error(errorText(error));
    }
  };

  const runAction = async (action: () => Promise<ReturnRequestView>, successText: string) => {
    try {
      await action();
      message.success(successText);
      void loadData();
    } catch (error) {
      message.error(errorText(error));
    }
  };

  const columns: TableProps<ReturnRequestView>['columns'] = [
    { title: t('rt.returnNo'), dataIndex: 'returnNo', width: 200, fixed: 'left' },
    {
      title: t('rt.type'),
      dataIndex: 'requestType',
      width: 90,
      render: (value?: string | null) => <Tag>{labelOf(RETURN_TYPE_LABEL_KEYS, value, t)}</Tag>,
    },
    {
      title: t('rt.customerCode'),
      dataIndex: 'customerCode',
      width: 130,
      render: (value?: string | null) => value || '-',
    },
    {
      title: t('rt.orderId'),
      dataIndex: 'orderId',
      width: 110,
      align: 'right',
      render: (value?: number | null) => value ?? '-',
    },
    {
      title: t('rt.erpOrderNo'),
      dataIndex: 'erpOrderNo',
      width: 170,
      render: (value?: string | null) => value || '-',
    },
    {
      title: t('rt.returnAmount'),
      dataIndex: 'totalAmount',
      width: 130,
      align: 'right',
      render: (value?: number | string | null) => formatAmount(value),
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      width: 110,
      render: (value?: string | null) => (
        <Tag color={RETURN_STATUS_COLOR[value ?? '']}>
          {labelOf(RETURN_STATUS_LABEL_KEYS, value, t)}
        </Tag>
      ),
    },
    {
      title: t('rt.erpReturnNo'),
      dataIndex: 'erpReturnNo',
      width: 170,
      render: (value?: string | null) => value || '-',
    },
    {
      title: t('rt.erpStatusShort'),
      dataIndex: 'erpStatus',
      width: 120,
      render: (value?: string | null) => value || '-',
    },
    {
      title: t('rt.tryCount'),
      dataIndex: 'pushAttempts',
      width: 80,
      align: 'right',
      render: (value?: number | null) => value ?? '-',
    },
    {
      title: t('rt.lastError'),
      dataIndex: 'lastError',
      width: 220,
      ellipsis: true,
      render: (value?: string | null) => value || '-',
    },
    {
      title: t('common.actions'),
      key: 'action',
      fixed: 'right',
      width: 200,
      render: (_, row) => (
        <Space size={0}>
          <Button size="small" type="link" onClick={() => setDetailId(row.id)}>
            {t('rt.detail')}
          </Button>
          {row.status === 'DRAFT' && CAN_MANAGE && (
            <Button size="small" type="link" onClick={() => void openEdit(row)}>
              {t('rt.edit')}
            </Button>
          )}
          {(row.status === 'DRAFT' || row.status === 'REJECTED') && CAN_MANAGE && (
            <Popconfirm
              title={t('rt.submitTitle')}
              description={t('rt.submitDesc')}
              onConfirm={() => void runAction(() => submitReturn(row.id), t('rt.submitted'))}
            >
              <Button size="small" type="link">
                {t('rt.submit')}
              </Button>
            </Popconfirm>
          )}
          {(row.status === 'APPROVED' || row.status === 'FAILED') && CAN_MANAGE && (
            <Popconfirm
              title={t('rt.retryTitle')}
              description={t('rt.retryDesc')}
              onConfirm={() => void runAction(() => retryReturn(row.id), t('rt.retried'))}
            >
              <Button size="small" type="link">
                {t('rt.retry')}
              </Button>
            </Popconfirm>
          )}
          {(row.status === 'DRAFT' || row.status === 'REJECTED') && CAN_MANAGE && (
            <Popconfirm
              title={t('rt.cancelTitle')}
              description={t('rt.cancelDesc')}
              onConfirm={() => void runAction(() => cancelReturn(row.id), t('rt.cancelled'))}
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
      title={t('rt.title')}
      extra={
        CAN_MANAGE && (
          <Button type="primary" onClick={openCreate}>
            {t('rt.new')}
          </Button>
        )
      }
    >
      <Form
        form={filterForm}
        layout="inline"
        onFinish={handleSearch}
        style={{ marginBottom: 16, rowGap: 12 }}
      >
        <Form.Item name="keyword">
          <Input placeholder={t('rt.keywordPlaceholder')} allowClear style={{ width: 200 }} />
        </Form.Item>
        <Form.Item name="orderId">
          <InputNumber min={1} precision={0} placeholder={t('rt.orderId')} style={{ width: 130 }} />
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
            placeholder={t('rt.statusPlaceholder')}
            allowClear
            style={{ width: 140 }}
            options={enumOptions(RETURN_STATUS_LABEL_KEYS, t)}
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
      <Table<ReturnRequestView>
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
        {t('rt.footnote')}
      </Typography.Text>

      <ReturnFormModal
        open={formOpen}
        initial={editing}
        onCancel={() => setFormOpen(false)}
        onSaved={() => {
          setFormOpen(false);
          void loadData();
        }}
      />
      <ReturnDetailDrawer
        returnId={detailId}
        onClose={() => setDetailId(null)}
        onRefresh={() => void loadData()}
      />
    </Card>
  );
}
