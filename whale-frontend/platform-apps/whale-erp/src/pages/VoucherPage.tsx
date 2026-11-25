// ERP 会计凭证页：查询、录入、记账与红冲
import { useCallback, useEffect, useState } from 'react';
import {
  Button,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Space,
  Table,
  Tag,
  message,
} from 'antd';
import type { TableProps } from 'antd';
import {
  createVoucher,
  getVoucher,
  pageVouchers,
  postVoucher,
  reverseVoucher,
  type Voucher,
  type VoucherInput,
  type VoucherLine,
} from '../api/finance';
import { hasPermission } from '../utils/permission';
import { useI18n } from '../i18n';
import type { MessageKey } from '../i18n/messages';

/** 凭证状态文案键（渲染期 t() 现翻，不冻中文；草稿复用通用词典） */
const STATUS_LABEL: Record<string, MessageKey> = {
  DRAFT: 'dict.status.DRAFT',
  POSTED: 'fin.voucher.status.POSTED',
  REVERSED: 'fin.voucher.status.REVERSED',
};

/** 状态颜色 */
function statusColor(status: string): string {
  if (status === 'POSTED') return 'green';
  if (status === 'REVERSED') return 'orange';
  return 'default';
}

/** 默认凭证日期 */
function today(): string {
  return new Date().toISOString().slice(0, 10);
}

/** 凭证页 */
export default function VoucherPage() {
  const { t } = useI18n();
  const [data, setData] = useState<Voucher[]>([]);
  const [loading, setLoading] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [status, setStatus] = useState<string | undefined>();
  const [periodCode, setPeriodCode] = useState('');
  const [version, setVersion] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);
  const [detail, setDetail] = useState<Voucher | null>(null);
  const [form] = Form.useForm<VoucherInput>();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageVouchers({ size: 50, keyword, status, periodCode });
      setData(page.records);
    } finally {
      setLoading(false);
    }
  }, [keyword, status, periodCode]);

  useEffect(() => {
    void load();
  }, [load, version]);

  useEffect(() => {
    if (createOpen) {
      form.resetFields();
      form.setFieldsValue({
        voucherDate: today(),
        currency: 'CNY',
        lines: [
          { accountCode: '', summary: '', debitAmount: undefined, creditAmount: undefined },
          { accountCode: '', summary: '', debitAmount: undefined, creditAmount: undefined },
        ],
      });
    }
  }, [createOpen, form]);

  const handleCreate = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    await createVoucher({
      ...values,
      lines: values.lines.map((line) => ({
        accountCode: line.accountCode,
        summary: line.summary,
        debitAmount: line.debitAmount || undefined,
        creditAmount: line.creditAmount || undefined,
      })),
    });
    message.success(t('fin.voucher.savedDraft'));
    setCreateOpen(false);
    setVersion((value) => value + 1);
  };

  const handlePost = async (id: number) => {
    await postVoucher(id);
    message.success(t('fin.voucher.postSuccess'));
    setVersion((value) => value + 1);
  };

  const handleReverse = async (id: number) => {
    await reverseVoucher(id);
    message.success(t('fin.voucher.reverseSuccess'));
    setVersion((value) => value + 1);
  };

  const handleDetail = async (id: number) => {
    setDetail(await getVoucher(id));
  };

  const columns: TableProps<Voucher>['columns'] = [
    { title: t('fin.voucher.no'), dataIndex: 'voucherNo', key: 'voucherNo', width: 150 },
    { title: t('fin.voucher.date'), dataIndex: 'voucherDate', key: 'voucherDate', width: 110 },
    { title: t('fin.voucher.period'), dataIndex: 'periodCode', key: 'periodCode', width: 90 },
    {
      title: t('common.amount'),
      dataIndex: 'totalDebit',
      key: 'totalDebit',
      width: 130,
      render: (value) => Number(value ?? 0).toFixed(2),
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (value) => {
        const key = STATUS_LABEL[String(value)];
        return <Tag color={statusColor(String(value))}>{key ? t(key) : String(value)}</Tag>;
      },
    },
    { title: t('common.remark'), dataIndex: 'remark', key: 'remark' },
    {
      title: t('common.actions'),
      key: 'action',
      width: 220,
      render: (_, record) => (
        <Space size="small">
          <Button type="link" size="small" onClick={() => handleDetail(record.id)}>
            {t('common.view')}
          </Button>
          {record.status === 'DRAFT' && hasPermission('sys:erp:voucher:post') ? (
            <Button type="link" size="small" onClick={() => handlePost(record.id)}>
              {t('fin.voucher.post')}
            </Button>
          ) : null}
          {record.status === 'POSTED' && hasPermission('sys:erp:voucher:reverse') ? (
            <Popconfirm
              title={t('fin.voucher.reverseConfirm')}
              onConfirm={() => handleReverse(record.id)}
            >
              <Button type="link" size="small" danger>
                {t('fin.voucher.reverse')}
              </Button>
            </Popconfirm>
          ) : null}
        </Space>
      ),
    },
  ];

  const lineColumns: TableProps<VoucherLine>['columns'] = [
    { title: t('fin.voucher.line'), dataIndex: 'lineNo', key: 'lineNo', width: 60 },
    { title: t('fin.voucher.accountCode'), dataIndex: 'accountCode', key: 'accountCode', width: 110 },
    { title: t('fin.voucher.accountName'), dataIndex: 'accountName', key: 'accountName' },
    { title: t('fin.voucher.summary'), dataIndex: 'summary', key: 'summary' },
    {
      title: t('fin.voucher.debit'),
      dataIndex: 'debitAmount',
      key: 'debitAmount',
      width: 120,
      render: (value) => (value ? Number(value).toFixed(2) : ''),
    },
    {
      title: t('fin.voucher.credit'),
      dataIndex: 'creditAmount',
      key: 'creditAmount',
      width: 120,
      render: (value) => (value ? Number(value).toFixed(2) : ''),
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Input.Search
          allowClear
          placeholder={t('fin.voucher.searchPlaceholder')}
          style={{ width: 220 }}
          onSearch={(value) => setKeyword(value)}
        />
        <Input
          allowClear
          placeholder={t('fin.voucher.periodPlaceholder')}
          style={{ width: 140 }}
          onChange={(event) => setPeriodCode(event.target.value)}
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
          {t('fin.voucher.status.POSTED')}
        </Button>
        {hasPermission('sys:erp:voucher:add') ? (
          <Button type="primary" onClick={() => setCreateOpen(true)}>
            {t('fin.voucher.create')}
          </Button>
        ) : null}
      </Space>
      <Table<Voucher> rowKey="id" loading={loading} columns={columns} dataSource={data} />
      <Modal
        open={createOpen}
        title={t('fin.voucher.createTitle')}
        width={860}
        onOk={handleCreate}
        onCancel={() => setCreateOpen(false)}
        destroyOnHidden
      >
        <Form form={form} layout="vertical">
          <Space size="large">
            <Form.Item
              name="voucherDate"
              label={t('fin.voucher.date')}
              rules={[{ required: true, message: t('fin.voucher.selectDate') }]}
            >
              <Input type="date" style={{ width: 180 }} />
            </Form.Item>
            <Form.Item name="currency" label={t('fin.voucher.currency')}>
              <Input style={{ width: 120 }} maxLength={8} />
            </Form.Item>
            <Form.Item name="remark" label={t('common.remark')}>
              <Input style={{ width: 320 }} maxLength={128} />
            </Form.Item>
          </Space>
          <Form.List name="lines">
            {(fields, { add, remove }) => (
              <Space direction="vertical" size="small" style={{ width: '100%' }}>
                {fields.map((field) => (
                  <Space key={field.key} align="baseline" wrap>
                    <Form.Item
                      name={[field.name, 'accountCode']}
                      rules={[{ required: true, message: t('fin.voucher.accountCodeRequired') }]}
                    >
                      <Input
                        placeholder={t('fin.voucher.accountCode')}
                        style={{ width: 120 }}
                      />
                    </Form.Item>
                    <Form.Item name={[field.name, 'summary']}>
                      <Input placeholder={t('fin.voucher.summary')} style={{ width: 240 }} />
                    </Form.Item>
                    <Form.Item name={[field.name, 'debitAmount']}>
                      <InputNumber
                        placeholder={t('fin.voucher.debit')}
                        min={0}
                        precision={2}
                        style={{ width: 130 }}
                      />
                    </Form.Item>
                    <Form.Item name={[field.name, 'creditAmount']}>
                      <InputNumber
                        placeholder={t('fin.voucher.credit')}
                        min={0}
                        precision={2}
                        style={{ width: 130 }}
                      />
                    </Form.Item>
                    <Button type="link" danger onClick={() => remove(field.name)}>
                      {t('common.delete')}
                    </Button>
                  </Space>
                ))}
                <Button type="dashed" onClick={() => add()} block>
                  {t('fin.voucher.addLine')}
                </Button>
              </Space>
            )}
          </Form.List>
        </Form>
      </Modal>
      <Modal
        open={detail !== null}
        title={detail ? t('fin.voucher.detailTitle', { no: detail.voucherNo }) : t('fin.voucher.detail')}
        footer={null}
        width={860}
        onCancel={() => setDetail(null)}
        destroyOnHidden
      >
        {detail ? (
          <Space direction="vertical" size="middle" style={{ width: '100%' }}>
            <Space size="large">
              <span>{t('fin.voucher.dateLine', { value: detail.voucherDate })}</span>
              <span>{t('fin.voucher.periodLine', { value: detail.periodCode })}</span>
              <span>
                {t('fin.voucher.statusLine', {
                  value: STATUS_LABEL[detail.status]
                    ? t(STATUS_LABEL[detail.status])
                    : detail.status,
                })}
              </span>
              <span>
                {t('fin.voucher.debitTotalLine', {
                  value: Number(detail.totalDebit ?? 0).toFixed(2),
                })}
              </span>
              <span>
                {t('fin.voucher.creditTotalLine', {
                  value: Number(detail.totalCredit ?? 0).toFixed(2),
                })}
              </span>
            </Space>
            <Table<VoucherLine>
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
