// 发票与应收：开票申请全流程（草稿 / 审批 / 开票 / 寄送 / 红冲 / 取消）与应收快照对账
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
  cancelInvoice,
  createInvoice,
  getInvoice,
  issueInvoice,
  pageInvoices,
  redFlushInvoice,
  sendInvoice,
  submitInvoice,
  updateInvoice,
  type InvoiceItemInput,
  type InvoicePageQuery,
  type InvoiceSaveInput,
  type InvoiceView,
} from '../../api/commerce';
import { hasPermission } from '../../utils/permission';
import {
  INVOICE_REQUEST_TYPE_LABEL_KEYS,
  INVOICE_STATUS_COLOR,
  INVOICE_STATUS_LABEL_KEYS,
  INVOICE_TITLE_TYPE_LABEL_KEYS,
  INVOICE_TYPE_LABEL_KEYS,
  enumOptions,
  formatDateTime,
  labelOf,
} from '../../utils/dict';
import { useI18n } from '../../i18n';
import { tt } from '../../i18n/t';

/** 筛选条件 */
interface InvoiceFilterValues {
  keyword?: string;
  customerId?: number | null;
  contractId?: number | null;
  status?: string;
  requestType?: string;
}

/** 申请行表单值 */
interface InvoiceItemFormValues {
  itemName?: string;
  specification?: string;
  quantity: number;
  unitPrice: number;
  taxRate?: number;
  remark?: string;
}

/** 申请表单值 */
interface InvoiceFormValues {
  sourceType: 'CONTRACT' | 'ORDER';
  sourceId?: number | null;
  currency?: string;
  amount: number;
  invoiceType?: string;
  titleType?: string;
  invoiceTitle?: string;
  taxNo?: string;
  remark?: string;
  items: InvoiceItemFormValues[];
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

interface InvoiceFormModalProps {
  open: boolean;
  initial: InvoiceView | null;
  onCancel: () => void;
  onSaved: () => void;
}

/** 开票申请新建 / 编辑弹窗 */
function InvoiceFormModal({ open, initial, onCancel, onSaved }: InvoiceFormModalProps) {
  const { t } = useI18n();
  const [form] = Form.useForm<InvoiceFormValues>();
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) {
      return;
    }
    if (initial) {
      form.setFieldsValue({
        sourceType: (initial.sourceType as 'CONTRACT' | 'ORDER') ?? 'CONTRACT',
        sourceId: initial.sourceId ?? undefined,
        currency: initial.currency ?? 'CNY',
        amount: Number(initial.amount ?? 0),
        invoiceType: initial.invoiceType ?? undefined,
        titleType: initial.titleType ?? undefined,
        invoiceTitle: initial.invoiceTitle ?? undefined,
        taxNo: initial.taxNo ?? undefined,
        remark: initial.remark ?? undefined,
        items: (initial.items ?? []).map((item) => ({
          itemName: item.itemName ?? undefined,
          specification: item.specification ?? undefined,
          quantity: Number(item.quantity ?? 1),
          unitPrice: Number(item.unitPrice ?? 0),
          taxRate:
            item.taxRate === null || item.taxRate === undefined ? undefined : Number(item.taxRate),
          remark: item.remark ?? undefined,
        })),
      });
    } else {
      form.resetFields();
      form.setFieldsValue({
        sourceType: 'CONTRACT',
        currency: 'CNY',
        amount: 0,
        items: [],
      });
    }
  }, [open, initial, form]);

  const handleOk = async () => {
    setSaving(true);
    try {
      const values = await form.validateFields();
      const items: InvoiceItemInput[] = (values.items ?? []).map((item) => ({
        itemName: item.itemName || undefined,
        specification: item.specification || undefined,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        taxRate: item.taxRate,
        remark: item.remark,
      }));
      const payload: InvoiceSaveInput = {
        sourceType: values.sourceType,
        sourceId: values.sourceId ?? null,
        currency: values.currency,
        amount: values.amount,
        invoiceType: values.invoiceType,
        titleType: values.titleType,
        invoiceTitle: values.invoiceTitle,
        taxNo: values.taxNo,
        remark: values.remark,
        items,
      };
      if (initial) {
        await updateInvoice(initial.id, payload);
        message.success(t('inv.updated'));
      } else {
        const created = await createInvoice(payload);
        message.success(t('inv.created', { invoiceNo: created.invoiceNo }));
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
      title={initial ? t('inv.editTitle', { invoiceNo: initial.invoiceNo }) : t('inv.createTitle')}
      width={1000}
      confirmLoading={saving}
      okText={t('common.save')}
      cancelText={t('common.cancel')}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnClose
    >
      <Form form={form} layout="vertical" preserve={false}>
        <Space size={12} style={{ display: 'flex' }}>
          <Form.Item name="sourceType" label={t('inv.sourceType')} style={{ flex: 1 }}>
            <Select
              disabled={Boolean(initial)}
              options={[
                { value: 'CONTRACT', label: t('inv.sourceContract') },
                { value: 'ORDER', label: t('inv.sourceOrder') },
              ]}
            />
          </Form.Item>
          <Form.Item
            name="sourceId"
            label={t('inv.sourceId')}
            rules={[{ required: true, message: t('inv.sourceIdRequired') }]}
            style={{ flex: 1 }}
          >
            <InputNumber
              min={1}
              precision={0}
              disabled={Boolean(initial)}
              style={{ width: '100%' }}
            />
          </Form.Item>
          <Form.Item
            name="amount"
            label={t('inv.amount')}
            rules={[{ required: true, message: t('inv.amountRequired') }]}
            style={{ flex: 1 }}
          >
            <InputNumber min={0} precision={2} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="currency" label={t('inv.currency')} style={{ flex: 1 }}>
            <Select
              options={[
                { value: 'CNY', label: t('inv.currencyCny') },
                { value: 'USD', label: t('inv.currencyUsd') },
                { value: 'EUR', label: t('inv.currencyEur') },
              ]}
            />
          </Form.Item>
        </Space>
        <Space size={12} style={{ display: 'flex' }}>
          <Form.Item name="invoiceType" label={t('inv.invoiceType')} style={{ flex: 1 }}>
            <Select allowClear options={enumOptions(INVOICE_TYPE_LABEL_KEYS, t)} />
          </Form.Item>
          <Form.Item name="titleType" label={t('inv.titleType')} style={{ flex: 1 }}>
            <Select allowClear options={enumOptions(INVOICE_TITLE_TYPE_LABEL_KEYS, t)} />
          </Form.Item>
          <Form.Item name="invoiceTitle" label={t('inv.invoiceTitle')} style={{ flex: 1 }}>
            <Input maxLength={100} />
          </Form.Item>
          <Form.Item name="taxNo" label={t('inv.taxNo')} style={{ flex: 1 }}>
            <Input maxLength={30} />
          </Form.Item>
        </Space>
        <Form.Item name="remark" label={t('common.remark')}>
          <Input.TextArea rows={2} maxLength={500} showCount />
        </Form.Item>
        <Typography.Text strong>{t('inv.itemsHint')}</Typography.Text>
        <Form.List name="items">
          {(fields, { add, remove }) => (
            <>
              <Table<FormListFieldData>
                style={{ marginTop: 8 }}
                rowKey="key"
                size="small"
                dataSource={fields}
                pagination={false}
                scroll={{ x: 820 }}
                columns={[
                  {
                    title: t('inv.itemName'),
                    width: 180,
                    render: (_, field) => (
                      <Form.Item name={[field.name, 'itemName']} style={{ marginBottom: 0 }}>
                        <Input maxLength={100} />
                      </Form.Item>
                    ),
                  },
                  {
                    title: t('inv.specification'),
                    width: 120,
                    render: (_, field) => (
                      <Form.Item name={[field.name, 'specification']} style={{ marginBottom: 0 }}>
                        <Input maxLength={50} />
                      </Form.Item>
                    ),
                  },
                  {
                    title: t('inv.quantity'),
                    width: 100,
                    render: (_, field) => (
                      <Form.Item
                        name={[field.name, 'quantity']}
                        rules={[{ required: true, message: t('inv.quantityRequired') }]}
                        style={{ marginBottom: 0 }}
                      >
                        <InputNumber min={0} precision={2} style={{ width: '100%' }} />
                      </Form.Item>
                    ),
                  },
                  {
                    title: t('inv.unitPrice'),
                    width: 110,
                    render: (_, field) => (
                      <Form.Item
                        name={[field.name, 'unitPrice']}
                        rules={[{ required: true, message: t('inv.unitPriceRequired') }]}
                        style={{ marginBottom: 0 }}
                      >
                        <InputNumber min={0} precision={2} style={{ width: '100%' }} />
                      </Form.Item>
                    ),
                  },
                  {
                    title: t('inv.taxRate'),
                    width: 100,
                    render: (_, field) => (
                      <Form.Item name={[field.name, 'taxRate']} style={{ marginBottom: 0 }}>
                        <InputNumber min={0} max={100} precision={2} style={{ width: '100%' }} />
                      </Form.Item>
                    ),
                  },
                  {
                    title: t('common.remark'),
                    width: 150,
                    render: (_, field) => (
                      <Form.Item name={[field.name, 'remark']} style={{ marginBottom: 0 }}>
                        <Input maxLength={100} />
                      </Form.Item>
                    ),
                  },
                  {
                    title: t('common.actions'),
                    width: 60,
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
                style={{ marginTop: 8 }}
                onClick={() => add({ quantity: 1, unitPrice: 0 })}
              >
                {t('inv.addItem')}
              </Button>
            </>
          )}
        </Form.List>
      </Form>
    </Modal>
  );
}

interface InvoiceDetailDrawerProps {
  invoiceId: number | null;
  onClose: () => void;
}

/** 开票申请详情抽屉 */
function InvoiceDetailDrawer({ invoiceId, onClose }: InvoiceDetailDrawerProps) {
  const { t } = useI18n();
  const [detail, setDetail] = useState<InvoiceView | null>(null);

  useEffect(() => {
    if (!invoiceId) {
      setDetail(null);
      return;
    }
    let active = true;
    getInvoice(invoiceId)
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
  }, [invoiceId]);

  return (
    <Drawer
      open={Boolean(invoiceId)}
      title={
        detail ? t('inv.detailTitle', { invoiceNo: detail.invoiceNo }) : t('inv.detailTitlePlain')
      }
      width={760}
      onClose={onClose}
    >
      {detail && (
        <>
          <Descriptions bordered size="small" column={2}>
            <Descriptions.Item label={t('inv.invoiceNo')}>{detail.invoiceNo}</Descriptions.Item>
            <Descriptions.Item label={t('common.status')}>
              <Tag color={INVOICE_STATUS_COLOR[detail.status as string]}>
                {labelOf(INVOICE_STATUS_LABEL_KEYS, detail.status as string, t)}
              </Tag>
            </Descriptions.Item>
            <Descriptions.Item label={t('inv.requestType')}>
              {labelOf(INVOICE_REQUEST_TYPE_LABEL_KEYS, detail.requestType, t)}
            </Descriptions.Item>
            <Descriptions.Item label={t('inv.originInvoiceId')}>
              {detail.originInvoiceId ?? '-'}
            </Descriptions.Item>
            <Descriptions.Item label={t('common.customer')}>
              {detail.customerName || detail.customerCode || '-'}
            </Descriptions.Item>
            <Descriptions.Item label={t('inv.contractNo')}>
              {detail.contractNo || '-'}
            </Descriptions.Item>
            <Descriptions.Item label={t('inv.amount')}>
              {formatAmount(detail.amount)}
            </Descriptions.Item>
            <Descriptions.Item label={t('inv.availableAmount')}>
              {formatAmount(detail.availableAmount)}
            </Descriptions.Item>
            <Descriptions.Item label={t('inv.invoiceType')}>
              {labelOf(INVOICE_TYPE_LABEL_KEYS, detail.invoiceType, t)}
            </Descriptions.Item>
            <Descriptions.Item label={t('inv.titleType')}>
              {labelOf(INVOICE_TITLE_TYPE_LABEL_KEYS, detail.titleType, t)}
            </Descriptions.Item>
            <Descriptions.Item label={t('inv.invoiceTitle')}>
              {detail.invoiceTitle || '-'}
            </Descriptions.Item>
            <Descriptions.Item label={t('inv.taxNo')}>{detail.taxNo || '-'}</Descriptions.Item>
            <Descriptions.Item label={t('inv.invoiceCode')}>
              {detail.invoiceCode || '-'}
            </Descriptions.Item>
            <Descriptions.Item label={t('inv.invoiceNumber')}>
              {detail.invoiceNumber || '-'}
            </Descriptions.Item>
            <Descriptions.Item label={t('inv.issuedAmount')}>
              {formatAmount(detail.issuedAmount)}
            </Descriptions.Item>
            <Descriptions.Item label={t('inv.issuedAt')}>
              {formatDateTime(detail.issuedAt)}
            </Descriptions.Item>
            <Descriptions.Item label={t('inv.courier')}>{detail.courier || '-'}</Descriptions.Item>
            <Descriptions.Item label={t('inv.trackingNo')}>
              {detail.trackingNo || '-'}
            </Descriptions.Item>
            <Descriptions.Item label={t('inv.sentAt')}>
              {formatDateTime(detail.sentAt)}
            </Descriptions.Item>
            <Descriptions.Item label={t('inv.redFlushReason')}>
              {detail.redFlushReason || '-'}
            </Descriptions.Item>
            <Descriptions.Item label={t('inv.redFlushedAt')}>
              {formatDateTime(detail.redFlushedAt)}
            </Descriptions.Item>
            <Descriptions.Item label={t('common.remark')} span={2}>
              {detail.remark || '-'}
            </Descriptions.Item>
          </Descriptions>
          <Typography.Text strong style={{ display: 'block', margin: '16px 0 8px' }}>
            {t('inv.items')}
          </Typography.Text>
          <Table
            rowKey={(item) => String(item.id ?? item.lineNo ?? 0)}
            size="small"
            pagination={false}
            dataSource={detail.items ?? []}
            columns={[
              { title: t('inv.lineNo'), dataIndex: 'lineNo', width: 60 },
              {
                title: t('inv.itemName'),
                dataIndex: 'itemName',
                width: 160,
                render: (value) => value || '-',
              },
              {
                title: t('inv.specification'),
                dataIndex: 'specification',
                width: 120,
                render: (value) => value || '-',
              },
              {
                title: t('inv.quantity'),
                dataIndex: 'quantity',
                width: 90,
                align: 'right',
                render: (value) => value ?? '-',
              },
              {
                title: t('inv.unitPrice'),
                dataIndex: 'unitPrice',
                width: 110,
                align: 'right',
                render: (value) => formatAmount(value),
              },
              {
                title: t('inv.taxRate'),
                dataIndex: 'taxRate',
                width: 90,
                align: 'right',
                render: (value) => value ?? '-',
              },
              {
                title: t('inv.lineAmount'),
                dataIndex: 'amount',
                width: 120,
                align: 'right',
                render: (value) => formatAmount(value),
              },
            ]}
          />
          <Typography.Text type="secondary" style={{ display: 'block', marginTop: 12 }}>
            {t('inv.detailFootnote')}
          </Typography.Text>
        </>
      )}
    </Drawer>
  );
}

/** 发票与应收页 */
export default function InvoicePage() {
  const { t } = useI18n();
  const [filterForm] = Form.useForm<InvoiceFilterValues>();
  const [rows, setRows] = useState<InvoiceView[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState<InvoicePageQuery>({});
  const [page, setPage] = useState({ current: 1, size: 10 });
  const [editing, setEditing] = useState<InvoiceView | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [detailId, setDetailId] = useState<number | null>(null);
  const [actionTarget, setActionTarget] = useState<InvoiceView | null>(null);
  const [actionType, setActionType] = useState<'issue' | 'send' | 'redFlush' | null>(null);
  const [issueForm] = Form.useForm<{
    invoiceCode?: string;
    invoiceNumber?: string;
    issuedAmount: number;
    taxAmount?: number;
  }>();
  const [sendForm] = Form.useForm<{ courier: string; trackingNo: string }>();
  const [redFlushForm] = Form.useForm<{ amount: number; reason: string }>();

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const result = await pageInvoices({ ...filters, current: page.current, size: page.size });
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

  const handleSearch = (values: InvoiceFilterValues) => {
    setFilters({
      keyword: values.keyword || undefined,
      customerId: values.customerId ?? null,
      contractId: values.contractId ?? null,
      status: values.status || undefined,
      requestType: values.requestType || undefined,
    });
    setPage((prev) => ({ ...prev, current: 1 }));
  };

  const handleReset = () => {
    filterForm.resetFields();
    setFilters({});
    setPage((prev) => ({ ...prev, current: 1 }));
  };

  const runAction = async (action: () => Promise<InvoiceView>, successText: string) => {
    try {
      await action();
      message.success(successText);
      void loadData();
    } catch (error) {
      message.error(errorText(error));
    }
  };

  const openAction = (row: InvoiceView, type: 'issue' | 'send' | 'redFlush') => {
    setActionTarget(row);
    setActionType(type);
    if (type === 'issue') {
      issueForm.setFieldsValue({
        invoiceCode: row.invoiceCode ?? undefined,
        invoiceNumber: row.invoiceNumber ?? undefined,
        issuedAmount: Number(row.amount ?? 0),
        taxAmount:
          row.taxAmount === null || row.taxAmount === undefined ? undefined : Number(row.taxAmount),
      });
    } else if (type === 'send') {
      sendForm.setFieldsValue({ courier: row.courier ?? '', trackingNo: row.trackingNo ?? '' });
    } else {
      redFlushForm.setFieldsValue({
        amount: Number(row.issuedAmount ?? row.amount ?? 0),
        reason: '',
      });
    }
  };

  const closeAction = () => {
    setActionTarget(null);
    setActionType(null);
  };

  const handleIssue = async () => {
    if (!actionTarget) {
      return;
    }
    const values = await issueForm.validateFields();
    await runAction(() => issueInvoice(actionTarget.id, values), t('inv.issueSuccess'));
    closeAction();
  };

  const handleSend = async () => {
    if (!actionTarget) {
      return;
    }
    const values = await sendForm.validateFields();
    await runAction(() => sendInvoice(actionTarget.id, values), t('inv.sendSuccess'));
    closeAction();
  };

  const handleRedFlush = async () => {
    if (!actionTarget) {
      return;
    }
    const values = await redFlushForm.validateFields();
    await runAction(() => redFlushInvoice(actionTarget.id, values), t('inv.redFlushSuccess'));
    closeAction();
  };

  const columns: TableProps<InvoiceView>['columns'] = [
    { title: t('inv.invoiceNo'), dataIndex: 'invoiceNo', width: 190, fixed: 'left' },
    {
      title: t('common.type'),
      dataIndex: 'requestType',
      width: 100,
      render: (value?: string | null) => (
        <Tag color={value === 'RED_FLUSH' ? 'purple' : 'blue'}>
          {labelOf(INVOICE_REQUEST_TYPE_LABEL_KEYS, value, t)}
        </Tag>
      ),
    },
    {
      title: t('common.customer'),
      dataIndex: 'customerName',
      width: 170,
      render: (value?: string | null) => value || '-',
    },
    {
      title: t('inv.customerCode'),
      dataIndex: 'customerCode',
      width: 130,
      render: (value?: string | null) => value || '-',
    },
    {
      title: t('inv.amount'),
      dataIndex: 'amount',
      width: 140,
      align: 'right',
      render: (value?: number | string | null) => formatAmount(value),
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      width: 110,
      render: (value?: string | null) => (
        <Tag color={INVOICE_STATUS_COLOR[value ?? '']}>
          {labelOf(INVOICE_STATUS_LABEL_KEYS, value, t)}
        </Tag>
      ),
    },
    {
      title: t('inv.invoiceNumber'),
      dataIndex: 'invoiceNumber',
      width: 150,
      render: (value?: string | null) => value || '-',
    },
    {
      title: t('inv.issuedAt'),
      dataIndex: 'issuedAt',
      width: 170,
      render: (value?: string | null) => formatDateTime(value),
    },
    {
      title: t('inv.trackingNo'),
      dataIndex: 'trackingNo',
      width: 150,
      render: (value?: string | null) => value || '-',
    },
    {
      title: t('common.actions'),
      key: 'action',
      fixed: 'right',
      width: 260,
      render: (_, row) => (
        <Space size={0}>
          <Button size="small" type="link" onClick={() => setDetailId(row.id)}>
            {t('common.detail')}
          </Button>
          {row.status === 'DRAFT' && hasPermission('sys:crm:invoice:create') && (
            <Button
              size="small"
              type="link"
              onClick={() => {
                setEditing(row);
                setFormOpen(true);
              }}
            >
              {t('common.edit')}
            </Button>
          )}
          {(row.status === 'DRAFT' || row.status === 'REJECTED') &&
            hasPermission('sys:crm:invoice:submit') && (
              <Popconfirm
                title={t('inv.submitTitle')}
                description={t('inv.submitDesc')}
                onConfirm={() =>
                  void runAction(() => submitInvoice(row.id), t('inv.submitSuccess'))
                }
              >
                <Button size="small" type="link">
                  {t('common.submit')}
                </Button>
              </Popconfirm>
            )}
          {row.status === 'APPROVED' && hasPermission('sys:crm:invoice:issue') && (
            <Button size="small" type="link" onClick={() => openAction(row, 'issue')}>
              {t('inv.issue')}
            </Button>
          )}
          {row.status === 'ISSUED' && hasPermission('sys:crm:invoice:send') && (
            <Button size="small" type="link" onClick={() => openAction(row, 'send')}>
              {t('inv.send')}
            </Button>
          )}
          {(row.status === 'ISSUED' || row.status === 'SENT') &&
            hasPermission('sys:crm:invoice:red-flush') && (
              <Button size="small" type="link" danger onClick={() => openAction(row, 'redFlush')}>
                {t('inv.redFlush')}
              </Button>
            )}
          {(row.status === 'DRAFT' || row.status === 'REJECTED') &&
            hasPermission('sys:crm:invoice:create') && (
              <Popconfirm
                title={t('inv.cancelTitle')}
                description={t('inv.cancelDesc')}
                onConfirm={() =>
                  void runAction(() => cancelInvoice(row.id), t('inv.cancelSuccess'))
                }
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
      title={t('inv.title')}
      extra={
        hasPermission('sys:crm:invoice:create') && (
          <Button
            type="primary"
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            {t('inv.createTitle')}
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
          <Input placeholder={t('inv.keywordPlaceholder')} allowClear style={{ width: 200 }} />
        </Form.Item>
        <Form.Item name="customerId">
          <InputNumber
            min={1}
            precision={0}
            placeholder={t('common.customerId')}
            style={{ width: 120 }}
          />
        </Form.Item>
        <Form.Item name="contractId">
          <InputNumber
            min={1}
            precision={0}
            placeholder={t('inv.contractIdPlaceholder')}
            style={{ width: 130 }}
          />
        </Form.Item>
        <Form.Item name="status">
          <Select
            placeholder={t('common.status')}
            allowClear
            style={{ width: 140 }}
            options={enumOptions(INVOICE_STATUS_LABEL_KEYS, t)}
          />
        </Form.Item>
        <Form.Item name="requestType">
          <Select
            placeholder={t('common.type')}
            allowClear
            style={{ width: 130 }}
            options={enumOptions(INVOICE_REQUEST_TYPE_LABEL_KEYS, t)}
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
      <Table<InvoiceView>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={rows}
        scroll={{ x: 1500 }}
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
        {t('inv.footnote')}
      </Typography.Text>

      <InvoiceFormModal
        open={formOpen}
        initial={editing}
        onCancel={() => setFormOpen(false)}
        onSaved={() => {
          setFormOpen(false);
          void loadData();
        }}
      />
      <InvoiceDetailDrawer invoiceId={detailId} onClose={() => setDetailId(null)} />

      <Modal
        open={actionType === 'issue'}
        title={t('inv.issueTitle')}
        okText={t('common.confirm')}
        cancelText={t('common.cancel')}
        onOk={() => void handleIssue()}
        onCancel={closeAction}
        destroyOnClose
      >
        <Form form={issueForm} layout="vertical" preserve={false}>
          <Form.Item name="invoiceCode" label={t('inv.invoiceCode')}>
            <Input maxLength={20} />
          </Form.Item>
          <Form.Item
            name="invoiceNumber"
            label={t('inv.invoiceNumber')}
            rules={[{ required: true, message: t('inv.invoiceNumberRequired') }]}
          >
            <Input maxLength={30} />
          </Form.Item>
          <Form.Item
            name="issuedAmount"
            label={t('inv.issuedAmount')}
            rules={[{ required: true, message: t('inv.issuedAmountRequired') }]}
          >
            <InputNumber min={0} precision={2} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="taxAmount" label={t('inv.taxAmount')}>
            <InputNumber min={0} precision={2} style={{ width: '100%' }} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        open={actionType === 'send'}
        title={t('inv.sendTitle')}
        okText={t('common.confirm')}
        cancelText={t('common.cancel')}
        onOk={() => void handleSend()}
        onCancel={closeAction}
        destroyOnClose
      >
        <Form form={sendForm} layout="vertical" preserve={false}>
          <Form.Item
            name="courier"
            label={t('inv.courier')}
            rules={[{ required: true, message: t('inv.courierRequired') }]}
          >
            <Input maxLength={50} />
          </Form.Item>
          <Form.Item
            name="trackingNo"
            label={t('inv.trackingNo')}
            rules={[{ required: true, message: t('inv.trackingRequired') }]}
          >
            <Input maxLength={50} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        open={actionType === 'redFlush'}
        title={t('inv.redFlushTitle')}
        okText={t('common.confirm')}
        cancelText={t('common.cancel')}
        onOk={() => void handleRedFlush()}
        onCancel={closeAction}
        destroyOnClose
      >
        <Form form={redFlushForm} layout="vertical" preserve={false}>
          <Form.Item
            name="amount"
            label={t('inv.redFlushAmount')}
            rules={[{ required: true, message: t('inv.redFlushAmountRequired') }]}
          >
            <InputNumber min={0} precision={2} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item
            name="reason"
            label={t('inv.redFlushReason')}
            rules={[{ required: true, message: t('inv.redFlushReasonRequired') }]}
          >
            <Input.TextArea rows={2} maxLength={200} showCount />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}
