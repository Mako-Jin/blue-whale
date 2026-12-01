// 销售报价：筛选分页、新建编辑（含明细行）、提交审批、改价新版本、详情查看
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
  Spin,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import type { FormListFieldData, TableProps } from 'antd';
import {
  createQuote,
  getQuote,
  pageQuotes,
  reviseQuote,
  submitQuote,
  updateQuote,
  type QuoteLineInput,
  type QuoteLineView,
  type QuotePageQuery,
  type QuoteSaveInput,
  type QuoteView,
} from '../../api/crm';
import { hasPermission } from '../../utils/permission';
import { DateInput } from '../../utils/date-input';
import {
  QUOTE_STATUS_COLOR,
  QUOTE_STATUS_LABEL_KEYS,
  enumOptions,
  formatDateTime,
  labelOf,
} from '../../utils/dict';
import { useI18n } from '../../i18n';
import { tt } from '../../i18n/t';

/** 筛选条件 */
interface QuoteFilterValues {
  keyword?: string;
  opportunityId?: number | null;
  customerId?: number | null;
  status?: string;
  ownerId?: number | null;
}

/** 报价行表单值 */
interface QuoteLineFormValues {
  productName: string;
  specification?: string;
  unit?: string;
  quantity: number;
  unitPrice: number;
  discountRate?: number | null;
  taxRate?: number | null;
  remark?: string;
}

/** 报价表单值 */
interface QuoteFormValues {
  opportunityId: number;
  title: string;
  currency?: string;
  validUntil?: string;
  discountAmount?: number | null;
  remark?: string;
  lines: QuoteLineFormValues[];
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

interface QuoteFormModalProps {
  open: boolean;
  initial: QuoteView | null;
  onCancel: () => void;
  onSaved: () => void;
}

/** 报价新建 / 编辑弹窗（含明细行编辑） */
function QuoteFormModal({ open, initial, onCancel, onSaved }: QuoteFormModalProps) {
  const { t } = useI18n();
  const [form] = Form.useForm<QuoteFormValues>();
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) {
      return;
    }
    if (initial) {
      form.setFieldsValue({
        opportunityId: initial.opportunityId ?? undefined,
        title: initial.title,
        currency: initial.currency ?? 'CNY',
        validUntil: initial.validUntil ?? undefined,
        discountAmount:
          initial.discountAmount === null || initial.discountAmount === undefined
            ? null
            : Number(initial.discountAmount),
        remark: initial.remark ?? undefined,
        lines: (initial.lines ?? []).map((line) => ({
          productName: line.productName ?? '',
          specification: line.specification ?? undefined,
          unit: line.unit ?? undefined,
          quantity:
            line.quantity === null || line.quantity === undefined ? 1 : Number(line.quantity),
          unitPrice:
            line.unitPrice === null || line.unitPrice === undefined ? 0 : Number(line.unitPrice),
          discountRate:
            line.discountRate === null || line.discountRate === undefined
              ? 0
              : Number(line.discountRate),
          taxRate: line.taxRate === null || line.taxRate === undefined ? 13 : Number(line.taxRate),
          remark: line.remark ?? undefined,
        })),
      });
    } else {
      form.resetFields();
      form.setFieldsValue({
        currency: 'CNY',
        discountAmount: 0,
        lines: [{ productName: '', quantity: 1, unitPrice: 0, discountRate: 0, taxRate: 13 }],
      });
    }
  }, [open, initial, form]);

  const handleOk = async () => {
    setSaving(true);
    try {
      const values = await form.validateFields();
      if (!values.lines || values.lines.length === 0) {
        message.error(t('qt.requireLines'));
        return;
      }
      const lines: QuoteLineInput[] = values.lines.map((line) => ({
        productName: line.productName,
        specification: line.specification,
        unit: line.unit,
        quantity: line.quantity,
        unitPrice: line.unitPrice,
        discountRate: line.discountRate ?? 0,
        taxRate: line.taxRate ?? 13,
        remark: line.remark,
      }));
      const payload: QuoteSaveInput = {
        opportunityId: values.opportunityId,
        title: values.title,
        currency: values.currency,
        validUntil: values.validUntil || undefined,
        discountAmount: values.discountAmount ?? null,
        remark: values.remark,
        lines,
      };
      if (initial) {
        const result = await updateQuote(initial.id, payload);
        message.success(t('qt.updated', { no: result.quoteNo ?? '' }));
      } else {
        const result = await createQuote(payload);
        message.success(t('qt.created', { no: result.quoteNo ?? '' }));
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
      title={initial ? t('qt.editTitle', { no: initial.quoteNo ?? initial.title }) : t('qt.create')}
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
          <Form.Item
            name="opportunityId"
            label={t('qt.opportunityId')}
            rules={[{ required: true, message: t('qt.requiredOpportunityId') }]}
            style={{ flex: 1 }}
          >
            <InputNumber
              min={1}
              precision={0}
              style={{ width: '100%' }}
              disabled={Boolean(initial)}
            />
          </Form.Item>
          <Form.Item
            name="title"
            label={t('qt.quoteTitle')}
            rules={[{ required: true, message: t('qt.requiredTitle') }]}
            style={{ flex: 2 }}
          >
            <Input maxLength={100} />
          </Form.Item>
        </Space>
        <Space size={12} style={{ display: 'flex' }}>
          <Form.Item name="currency" label={t('qt.currency')} style={{ flex: 1 }}>
            <Select
              options={[
                { value: 'CNY', label: t('qt.cny') },
                { value: 'USD', label: t('qt.usd') },
                { value: 'EUR', label: t('qt.eur') },
              ]}
            />
          </Form.Item>
          <Form.Item name="validUntil" label={t('qt.validUntil')} style={{ flex: 1 }}>
            <DateInput />
          </Form.Item>
          <Form.Item name="discountAmount" label={t('qt.discountAmount')} style={{ flex: 1 }}>
            <InputNumber min={0} precision={2} style={{ width: '100%' }} />
          </Form.Item>
        </Space>
        <Form.Item name="remark" label={t('common.remark')}>
          <Input.TextArea rows={2} maxLength={500} showCount />
        </Form.Item>
        <Typography.Text strong>{t('qt.lines')}</Typography.Text>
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
                    title: t('qt.productName'),
                    width: 180,
                    render: (_, field) => (
                      <Form.Item
                        name={[field.name, 'productName']}
                        rules={[{ required: true, message: t('qt.requiredProductName') }]}
                        style={{ marginBottom: 0 }}
                      >
                        <Input maxLength={100} />
                      </Form.Item>
                    ),
                  },
                  {
                    title: t('qt.spec'),
                    width: 120,
                    render: (_, field) => (
                      <Form.Item name={[field.name, 'specification']} style={{ marginBottom: 0 }}>
                        <Input maxLength={50} />
                      </Form.Item>
                    ),
                  },
                  {
                    title: t('qt.unit'),
                    width: 80,
                    render: (_, field) => (
                      <Form.Item name={[field.name, 'unit']} style={{ marginBottom: 0 }}>
                        <Input maxLength={20} />
                      </Form.Item>
                    ),
                  },
                  {
                    title: t('qt.quantity'),
                    width: 100,
                    render: (_, field) => (
                      <Form.Item
                        name={[field.name, 'quantity']}
                        rules={[{ required: true, message: t('qt.requiredQuantity') }]}
                        style={{ marginBottom: 0 }}
                      >
                        <InputNumber min={0} precision={2} style={{ width: '100%' }} />
                      </Form.Item>
                    ),
                  },
                  {
                    title: t('qt.unitPrice'),
                    width: 110,
                    render: (_, field) => (
                      <Form.Item
                        name={[field.name, 'unitPrice']}
                        rules={[{ required: true, message: t('qt.requiredUnitPrice') }]}
                        style={{ marginBottom: 0 }}
                      >
                        <InputNumber min={0} precision={2} style={{ width: '100%' }} />
                      </Form.Item>
                    ),
                  },
                  {
                    title: t('qt.discountRate'),
                    width: 100,
                    render: (_, field) => (
                      <Form.Item name={[field.name, 'discountRate']} style={{ marginBottom: 0 }}>
                        <InputNumber min={0} max={100} precision={2} style={{ width: '100%' }} />
                      </Form.Item>
                    ),
                  },
                  {
                    title: t('qt.taxRate'),
                    width: 100,
                    render: (_, field) => (
                      <Form.Item name={[field.name, 'taxRate']} style={{ marginBottom: 0 }}>
                        <InputNumber min={0} max={100} precision={2} style={{ width: '100%' }} />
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
                onClick={() =>
                  add({ productName: '', quantity: 1, unitPrice: 0, discountRate: 0, taxRate: 13 })
                }
              >
                {t('qt.addLine')}
              </Button>
            </>
          )}
        </Form.List>
      </Form>
    </Modal>
  );
}

interface QuoteDetailDrawerProps {
  quote: QuoteView | null;
  onClose: () => void;
}

/** 报价详情抽屉 */
function QuoteDetailDrawer({ quote, onClose }: QuoteDetailDrawerProps) {
  const { t } = useI18n();
  const [detail, setDetail] = useState<QuoteView | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!quote) {
      setDetail(null);
      return;
    }
    let active = true;
    setLoading(true);
    getQuote(quote.id)
      .then((data) => {
        if (active) {
          setDetail(data);
        }
      })
      .catch((error: unknown) => {
        message.error(errorText(error));
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [quote]);

  const current = detail ?? quote;
  const lineColumns: TableProps<QuoteLineView>['columns'] = [
    {
      title: t('qt.lineNo'),
      dataIndex: 'lineNo',
      width: 70,
      render: (value?: number | null) => value ?? '-',
    },
    {
      title: t('qt.productName'),
      dataIndex: 'productName',
      width: 160,
      render: (value?: string | null) => value || '-',
    },
    {
      title: t('qt.spec'),
      dataIndex: 'specification',
      width: 110,
      render: (value?: string | null) => value || '-',
    },
    {
      title: t('qt.unit'),
      dataIndex: 'unit',
      width: 70,
      render: (value?: string | null) => value || '-',
    },
    {
      title: t('qt.quantity'),
      dataIndex: 'quantity',
      width: 90,
      align: 'right',
      render: (value?: number | string | null) => value ?? '-',
    },
    {
      title: t('qt.unitPrice'),
      dataIndex: 'unitPrice',
      width: 110,
      align: 'right',
      render: (value?: number | string | null) => formatAmount(value),
    },
    {
      title: t('qt.discountRateShort'),
      dataIndex: 'discountRate',
      width: 90,
      align: 'right',
      render: (value?: number | string | null) =>
        value === null || value === undefined ? '-' : `${value}%`,
    },
    {
      title: t('qt.taxRateShort'),
      dataIndex: 'taxRate',
      width: 80,
      align: 'right',
      render: (value?: number | string | null) =>
        value === null || value === undefined ? '-' : `${value}%`,
    },
    {
      title: t('qt.lineAmount'),
      dataIndex: 'lineAmount',
      width: 130,
      align: 'right',
      render: (value?: number | string | null) => formatAmount(value),
    },
    {
      title: t('common.remark'),
      dataIndex: 'remark',
      width: 140,
      render: (value?: string | null) => value || '-',
    },
  ];

  return (
    <Drawer
      open={Boolean(quote)}
      title={
        current ? t('qt.detailTitle', { no: current.quoteNo ?? current.title }) : t('qt.detail')
      }
      width={1000}
      onClose={onClose}
    >
      {current && (
        <Spin spinning={loading}>
          <Descriptions bordered size="small" column={2} style={{ marginBottom: 16 }}>
            <Descriptions.Item label={t('qt.quoteNo')}>{current.quoteNo ?? '-'}</Descriptions.Item>
            <Descriptions.Item label={t('qt.version')}>v{current.version ?? 1}</Descriptions.Item>
            <Descriptions.Item label={t('qt.title')}>{current.title}</Descriptions.Item>
            <Descriptions.Item label={t('common.status')}>
              <Tag color={QUOTE_STATUS_COLOR[current.status ?? '']}>
                {labelOf(QUOTE_STATUS_LABEL_KEYS, current.status, t)}
              </Tag>
            </Descriptions.Item>
            <Descriptions.Item label={t('qt.opportunity')}>
              {current.opportunityId ?? '-'}
            </Descriptions.Item>
            <Descriptions.Item label={t('common.customerId')}>
              {current.customerId ?? '-'}
            </Descriptions.Item>
            <Descriptions.Item label={t('qt.currency')}>
              {current.currency ?? '-'}
            </Descriptions.Item>
            <Descriptions.Item label={t('qt.validUntil')}>
              {current.validUntil ?? '-'}
            </Descriptions.Item>
            <Descriptions.Item label={t('qt.subtotal')}>
              {formatAmount(current.subtotalAmount)}
            </Descriptions.Item>
            <Descriptions.Item label={t('qt.taxAmount')}>
              {formatAmount(current.taxAmount)}
            </Descriptions.Item>
            <Descriptions.Item label={t('qt.discountTotal')}>
              {formatAmount(current.discountAmount)}
            </Descriptions.Item>
            <Descriptions.Item label={t('qt.totalAmount')}>
              {formatAmount(current.totalAmount)}
            </Descriptions.Item>
            <Descriptions.Item label={t('qt.submittedAt')}>
              {formatDateTime(current.submittedAt)}
            </Descriptions.Item>
            <Descriptions.Item label={t('qt.approvedAt')}>
              {formatDateTime(current.approvedAt)}
            </Descriptions.Item>
            <Descriptions.Item label={t('common.remark')} span={2}>
              {current.remark || '-'}
            </Descriptions.Item>
          </Descriptions>
          <Table<QuoteLineView>
            rowKey="id"
            size="small"
            columns={lineColumns}
            dataSource={current.lines ?? []}
            pagination={false}
            scroll={{ x: 1050 }}
          />
        </Spin>
      )}
    </Drawer>
  );
}

/** 销售报价页 */
export default function QuotePage() {
  const { t } = useI18n();
  const [form] = Form.useForm<QuoteFilterValues>();
  const [rows, setRows] = useState<QuoteView[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState<QuotePageQuery>({});
  const [page, setPage] = useState({ current: 1, size: 10 });
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<QuoteView | null>(null);
  const [detailQuote, setDetailQuote] = useState<QuoteView | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const result = await pageQuotes({ ...filters, current: page.current, size: page.size });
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

  const handleSearch = (values: QuoteFilterValues) => {
    setFilters({
      keyword: values.keyword || undefined,
      opportunityId: values.opportunityId ?? null,
      customerId: values.customerId ?? null,
      status: values.status || undefined,
      ownerId: values.ownerId ?? null,
    });
    setPage((prev) => ({ ...prev, current: 1 }));
  };

  const handleReset = () => {
    form.resetFields();
    setFilters({});
    setPage((prev) => ({ ...prev, current: 1 }));
  };

  const handleEdit = async (row: QuoteView) => {
    try {
      const detail = await getQuote(row.id);
      setEditing(detail);
      setFormOpen(true);
    } catch (error) {
      message.error(errorText(error));
    }
  };

  const handleSubmit = async (row: QuoteView) => {
    try {
      const result = await submitQuote(row.id);
      message.success(t('qt.submitted', { no: result.quoteNo ?? '' }));
      void loadData();
    } catch (error) {
      message.error(errorText(error));
    }
  };

  const handleRevise = async (row: QuoteView) => {
    try {
      const result = await reviseQuote(row.id);
      message.success(t('qt.revised', { no: result.quoteNo ?? '', version: result.version ?? 1 }));
      void loadData();
    } catch (error) {
      message.error(errorText(error));
    }
  };

  const columns: TableProps<QuoteView>['columns'] = [
    {
      title: t('qt.quoteNo'),
      dataIndex: 'quoteNo',
      width: 170,
      render: (value?: string | null) => value || '-',
    },
    { title: t('qt.title'), dataIndex: 'title', width: 180, ellipsis: true },
    {
      title: t('qt.version'),
      dataIndex: 'version',
      width: 70,
      render: (value?: number | null) => `v${value ?? 1}`,
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      width: 110,
      render: (value?: string | null) => (
        <Tag color={QUOTE_STATUS_COLOR[value ?? '']}>
          {labelOf(QUOTE_STATUS_LABEL_KEYS, value, t)}
        </Tag>
      ),
    },
    {
      title: t('common.customerId'),
      dataIndex: 'customerId',
      width: 110,
      render: (value?: number | null) => value ?? '-',
    },
    {
      title: t('qt.opportunityIdShort'),
      dataIndex: 'opportunityId',
      width: 110,
      render: (value?: number | null) => value ?? '-',
    },
    {
      title: t('qt.totalAmount'),
      dataIndex: 'totalAmount',
      width: 140,
      align: 'right',
      render: (value?: number | string | null) => formatAmount(value),
    },
    {
      title: t('qt.currency'),
      dataIndex: 'currency',
      width: 80,
      render: (value?: string | null) => value || '-',
    },
    {
      title: t('qt.validUntil'),
      dataIndex: 'validUntil',
      width: 120,
      render: (value?: string | null) => value || '-',
    },
    {
      title: t('common.owner'),
      dataIndex: 'ownerId',
      width: 100,
      render: (value?: number | null) => value ?? '-',
    },
    {
      title: t('qt.submittedAt'),
      dataIndex: 'submittedAt',
      width: 170,
      render: (value?: string | null) => formatDateTime(value),
    },
    {
      title: t('common.updateTime'),
      dataIndex: 'updateTime',
      width: 170,
      render: (value?: string | null) => formatDateTime(value),
    },
    {
      title: t('common.actions'),
      key: 'action',
      fixed: 'right',
      width: 240,
      render: (_, row) => (
        <Space size={0} wrap>
          <Button size="small" type="link" onClick={() => setDetailQuote(row)}>
            {t('common.detail')}
          </Button>
          {hasPermission('sys:crm:quote:update') && row.status === 'DRAFT' && (
            <Button size="small" type="link" onClick={() => void handleEdit(row)}>
              {t('common.edit')}
            </Button>
          )}
          {hasPermission('sys:crm:quote:submit') && row.status === 'DRAFT' && (
            <Popconfirm
              title={t('qt.submitApproval')}
              description={t('qt.submitDesc')}
              okText={t('common.submit')}
              cancelText={t('common.cancel')}
              onConfirm={() => void handleSubmit(row)}
            >
              <Button size="small" type="link">
                {t('common.submit')}
              </Button>
            </Popconfirm>
          )}
          {hasPermission('sys:crm:quote:revise') &&
            (row.status === 'APPROVED' || row.status === 'REJECTED') && (
              <Popconfirm
                title={t('qt.reviseTitle')}
                description={t('qt.reviseDesc')}
                okText={t('qt.generate')}
                cancelText={t('common.cancel')}
                onConfirm={() => void handleRevise(row)}
              >
                <Button size="small" type="link">
                  {t('qt.revise')}
                </Button>
              </Popconfirm>
            )}
        </Space>
      ),
    },
  ];

  return (
    <Card
      title={t('qt.pageTitle')}
      extra={
        hasPermission('sys:crm:quote:create') ? (
          <Button
            type="primary"
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            {t('qt.create')}
          </Button>
        ) : null
      }
    >
      <Form
        form={form}
        layout="inline"
        onFinish={handleSearch}
        style={{ marginBottom: 16, rowGap: 12 }}
      >
        <Form.Item name="keyword">
          <Input placeholder={t('qt.keywordPlaceholder')} allowClear style={{ width: 190 }} />
        </Form.Item>
        <Form.Item name="opportunityId">
          <InputNumber
            min={1}
            precision={0}
            placeholder={t('qt.opportunityIdShort')}
            style={{ width: 130 }}
          />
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
            placeholder={t('qt.statusPlaceholder')}
            allowClear
            style={{ width: 130 }}
            options={enumOptions(QUOTE_STATUS_LABEL_KEYS, t)}
          />
        </Form.Item>
        <Form.Item name="ownerId">
          <InputNumber min={1} precision={0} placeholder={t('qt.ownerId')} style={{ width: 130 }} />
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
      <Table<QuoteView>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={rows}
        scroll={{ x: 1600 }}
        pagination={{
          current: page.current,
          pageSize: page.size,
          total,
          showSizeChanger: true,
          showTotal: (count) => t('common.total', { count }),
          onChange: (current, size) => setPage({ current, size }),
        }}
      />

      <QuoteFormModal
        open={formOpen}
        initial={editing}
        onCancel={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        onSaved={() => {
          setFormOpen(false);
          setEditing(null);
          void loadData();
        }}
      />
      <QuoteDetailDrawer quote={detailQuote} onClose={() => setDetailQuote(null)} />
      <Typography.Text type="secondary" style={{ display: 'block', marginTop: 12 }}>
        {t('qt.note')}
      </Typography.Text>
    </Card>
  );
}
