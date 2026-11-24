// 合同列表：分页检索、新建/编辑、提交审批与状态流转

import { useCallback, useEffect, useState } from 'react';
import {
  App,
  Button,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Space,
  Switch,
  Table,
  Tag,
  Typography,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import dayjs from 'dayjs';
import { useNavigate } from 'react-router-dom';
import {
  contractApi,
  type Contract,
  type ContractParty,
  type ContractSaveInput,
} from '../api/contract';
import { useI18n } from '../i18n';
import {
  CATEGORY_OPTIONS,
  PARTY_TYPE_OPTIONS,
  STATUS_OPTIONS,
  categoryLabel,
  formatDate,
  hasPermission,
  statusColor,
  statusLabel,
} from '../utils';

/** 表单值（日期为 dayjs 对象，提交时转换） */
interface ContractFormValues {
  title: string;
  category: string;
  amount?: number;
  currency?: string;
  effectiveDate?: dayjs.Dayjs;
  expireDate?: dayjs.Dayjs;
  remark?: string;
  parties?: ContractParty[];
}

/** 可提交审批的状态 */
const SUBMITTABLE = ['DRAFT', 'REJECTED', 'WITHDRAWN'];

export default function ContractList() {
  const { t } = useI18n();
  const { message } = App.useApp();
  const navigate = useNavigate();
  const [queryForm] = Form.useForm();
  const [form] = Form.useForm<ContractFormValues>();
  const [records, setRecords] = useState<Contract[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [size, setSize] = useState(10);
  const [query, setQuery] = useState<Record<string, unknown>>({});
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Contract | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await contractApi.page({ current, size, ...query });
      setRecords(result.records);
      setTotal(Number(result.total));
    } catch (error) {
      message.error((error as Error).message);
    } finally {
      setLoading(false);
    }
  }, [current, size, query, message]);

  useEffect(() => {
    void load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({ category: 'PURCHASE', currency: 'CNY', parties: [] });
    setModalOpen(true);
  };

  const openEdit = (record: Contract) => {
    setEditing(record);
    form.setFieldsValue({
      title: record.title,
      category: record.category,
      amount: record.amount ?? undefined,
      currency: record.currency ?? 'CNY',
      effectiveDate: record.effectiveDate ? dayjs(record.effectiveDate) : undefined,
      expireDate: record.expireDate ? dayjs(record.expireDate) : undefined,
      remark: record.remark ?? undefined,
      parties: record.parties ?? [],
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    const values = await form.validateFields();
    const payload: ContractSaveInput = {
      title: values.title,
      category: values.category,
      amount: values.amount,
      currency: values.currency,
      effectiveDate: values.effectiveDate?.format('YYYY-MM-DD'),
      expireDate: values.expireDate?.format('YYYY-MM-DD'),
      remark: values.remark,
      parties: (values.parties ?? []).filter((party) => party?.name),
    };
    try {
      if (editing) {
        await contractApi.update(editing.id, payload);
      } else {
        await contractApi.create(payload);
      }
      message.success(editing ? t('runtime.contractUpdated') : t('runtime.contractCreated'));
      setModalOpen(false);
      setEditing(null);
      await load();
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const runAction = async (
    record: Contract,
    action: 'submit' | 'withdraw' | 'terminate' | 'archive',
  ) => {
    try {
      await contractApi[action](record.id);
      message.success(t('runtime.actionSuccess'));
      await load();
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const handleDelete = async (record: Contract) => {
    try {
      await contractApi.remove(record.id);
      message.success(t('runtime.contractDeleted'));
      await load();
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const columns: ColumnsType<Contract> = [
    {
      title: t('common.contractCode'),
      dataIndex: 'code',
      width: 190,
      render: (value: string, record) => (
        <Typography.Link onClick={() => navigate(`/${record.id}`)}>{value}</Typography.Link>
      ),
    },
    { title: t('common.title'), dataIndex: 'title', ellipsis: true },
    {
      title: t('common.category'),
      dataIndex: 'category',
      width: 110,
      render: (value: string) => categoryLabel(value),
    },
    {
      title: t('common.amount'),
      dataIndex: 'amount',
      width: 130,
      align: 'right',
      render: (value: number | null, record) =>
        value == null ? '-' : `${record.currency ?? 'CNY'} ${value.toLocaleString()}`,
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      width: 100,
      render: (value: string) => <Tag color={statusColor(value)}>{statusLabel(value)}</Tag>,
    },
    {
      title: t('common.version'),
      dataIndex: 'currentVersion',
      width: 70,
      align: 'center',
      render: (value: number) => `v${value}`,
    },
    {
      title: t('common.expireDate'),
      dataIndex: 'expireDate',
      width: 130,
      render: (value: string | null, record) => {
        const days = record.daysToExpire;
        const warning = days != null && days >= 0 && days <= 30;
        return (
          <Space size={4}>
            <span>{formatDate(value)}</span>
            {warning ? <Tag color="orange">{t('common.days', { count: days })}</Tag> : null}
          </Space>
        );
      },
    },
    {
      title: t('common.actions'),
      key: 'actions',
      width: 260,
      render: (_, record) => (
        <Space size={0} wrap>
          <Button type="link" size="small" onClick={() => navigate(`/${record.id}`)}>
            {t('common.details')}
          </Button>
          {record.status === 'DRAFT' && hasPermission('sys:contract:edit') ? (
            <Button type="link" size="small" onClick={() => openEdit(record)}>
              {t('common.edit')}
            </Button>
          ) : null}
          {SUBMITTABLE.includes(record.status) && hasPermission('sys:contract:submit') ? (
            <Button type="link" size="small" onClick={() => void runAction(record, 'submit')}>
              {t('common.submitApproval')}
            </Button>
          ) : null}
          {record.status === 'APPROVING' && hasPermission('sys:contract:withdraw') ? (
            <Popconfirm
              title={t('list.withdrawConfirm')}
              onConfirm={() => void runAction(record, 'withdraw')}
            >
              <Button type="link" size="small">
                {t('common.withdraw')}
              </Button>
            </Popconfirm>
          ) : null}
          {['APPROVED', 'SIGNING', 'SIGNED', 'EFFECTIVE'].includes(record.status) &&
          hasPermission('sys:contract:terminate') ? (
            <Popconfirm
              title={t('list.terminateConfirm')}
              onConfirm={() => void runAction(record, 'terminate')}
            >
              <Button type="link" size="small" danger>
                {t('common.terminate')}
              </Button>
            </Popconfirm>
          ) : null}
          {record.status === 'EFFECTIVE' && hasPermission('sys:contract:archive') ? (
            <Popconfirm
              title={t('list.archiveConfirm')}
              onConfirm={() => void runAction(record, 'archive')}
            >
              <Button type="link" size="small">
                {t('common.archive')}
              </Button>
            </Popconfirm>
          ) : null}
          {record.status === 'DRAFT' && hasPermission('sys:contract:delete') ? (
            <Popconfirm title={t('list.deleteConfirm')} onConfirm={() => void handleDelete(record)}>
              <Button type="link" size="small" danger>
                {t('common.delete')}
              </Button>
            </Popconfirm>
          ) : null}
        </Space>
      ),
    },
  ];

  return (
    <div style={{ padding: 16 }}>
      <Space direction="vertical" size={12} style={{ width: '100%' }}>
        <Form
          form={queryForm}
          layout="inline"
          onFinish={(values) => {
            setCurrent(1);
            setQuery(values as Record<string, unknown>);
          }}
        >
          <Form.Item name="code" label={t('common.contractCode')}>
            <Input allowClear placeholder={t('list.codePlaceholder')} style={{ width: 160 }} />
          </Form.Item>
          <Form.Item name="title" label={t('common.title')}>
            <Input allowClear placeholder={t('common.keyword')} style={{ width: 160 }} />
          </Form.Item>
          <Form.Item name="category" label={t('common.category')}>
            <Select
              allowClear
              options={CATEGORY_OPTIONS.map((option) => ({
                value: option.value,
                label: t(option.label),
              }))}
              style={{ width: 130 }}
            />
          </Form.Item>
          <Form.Item name="status" label={t('common.status')}>
            <Select
              allowClear
              options={STATUS_OPTIONS.map((option) => ({
                value: option.value,
                label: t(option.label),
              }))}
              style={{ width: 130 }}
            />
          </Form.Item>
          <Form.Item name="expiringSoon" label={t('common.expiringSoon')} valuePropName="checked">
            <Switch />
          </Form.Item>
          <Form.Item>
            <Space>
              <Button type="primary" htmlType="submit">
                {t('common.query')}
              </Button>
              <Button
                onClick={() => {
                  queryForm.resetFields();
                  setCurrent(1);
                  setQuery({});
                }}
              >
                {t('common.reset')}
              </Button>
            </Space>
          </Form.Item>
          {hasPermission('sys:contract:add') ? (
            <Form.Item>
              <Button type="primary" onClick={openCreate}>
                {t('list.new')}
              </Button>
            </Form.Item>
          ) : null}
        </Form>

        <Table
          rowKey="id"
          loading={loading}
          columns={columns}
          dataSource={records}
          pagination={{
            current,
            pageSize: size,
            total,
            showSizeChanger: true,
            showTotal: (count) => t('common.total', { count }),
            onChange: (page, pageSize) => {
              setCurrent(page);
              setSize(pageSize);
            },
          }}
        />
      </Space>

      <Modal
        title={editing ? t('list.editTitle', { code: editing.code }) : t('list.new')}
        open={modalOpen}
        width={720}
        onCancel={() => setModalOpen(false)}
        onOk={() => void handleSave()}
        destroyOnClose
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="title"
            label={t('common.contractTitle')}
            rules={[{ required: true, message: t('runtime.contractTitleRequired') }]}
          >
            <Input maxLength={255} />
          </Form.Item>
          <Space size={12} style={{ width: '100%' }}>
            <Form.Item
              name="category"
              label={t('common.contractCategory')}
              rules={[{ required: true, message: t('runtime.categoryRequired') }]}
            >
              <Select
                options={CATEGORY_OPTIONS.map((option) => ({
                  value: option.value,
                  label: t(option.label),
                }))}
                style={{ width: 160 }}
              />
            </Form.Item>
            <Form.Item name="amount" label={t('common.amount')}>
              <InputNumber min={0} precision={2} style={{ width: 180 }} />
            </Form.Item>
            <Form.Item name="currency" label={t('common.currency')}>
              <Select
                options={[
                  { value: 'CNY', label: 'CNY' },
                  { value: 'USD', label: 'USD' },
                  { value: 'EUR', label: 'EUR' },
                ]}
                style={{ width: 100 }}
              />
            </Form.Item>
          </Space>
          <Space size={12} style={{ width: '100%' }}>
            <Form.Item name="effectiveDate" label={t('common.effectiveDate')}>
              <DatePicker style={{ width: 160 }} />
            </Form.Item>
            <Form.Item
              name="expireDate"
              label={t('common.expireDate')}
              dependencies={['effectiveDate']}
              rules={[
                ({ getFieldValue }) => ({
                  validator(_, value?: dayjs.Dayjs) {
                    const start = getFieldValue('effectiveDate') as dayjs.Dayjs | undefined;
                    if (value && start && value.isBefore(start, 'day')) {
                      return Promise.reject(new Error(t('runtime.expireBeforeEffective')));
                    }
                    return Promise.resolve();
                  },
                }),
              ]}
            >
              <DatePicker style={{ width: 160 }} />
            </Form.Item>
          </Space>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={2} maxLength={255} />
          </Form.Item>

          <Form.List name="parties">
            {(fields, { add, remove }) => (
              <Space direction="vertical" size={8} style={{ width: '100%' }}>
                <Space>
                  <Typography.Text strong>{t('common.counterparty')}</Typography.Text>
                  <Button size="small" onClick={() => add({ partyType: 'B' })}>
                    {t('common.addCounterparty')}
                  </Button>
                </Space>
                {fields.map((field) => (
                  <Space key={field.key} align="baseline" wrap>
                    <Form.Item
                      name={[field.name, 'partyType']}
                      rules={[{ required: true, message: t('runtime.partyTypeRequired') }]}
                    >
                      <Select
                        options={PARTY_TYPE_OPTIONS.map((option) => ({
                          value: option.value,
                          label: t(option.label),
                        }))}
                        placeholder={t('common.type')}
                        style={{ width: 90 }}
                      />
                    </Form.Item>
                    <Form.Item
                      name={[field.name, 'name']}
                      rules={[{ required: true, message: t('runtime.partyNameRequired') }]}
                    >
                      <Input placeholder={t('list.partyNamePlaceholder')} style={{ width: 220 }} />
                    </Form.Item>
                    <Form.Item name={[field.name, 'creditCode']}>
                      <Input placeholder={t('list.creditCodePlaceholder')} style={{ width: 200 }} />
                    </Form.Item>
                    <Form.Item name={[field.name, 'contact']}>
                      <Input placeholder={t('common.contact')} style={{ width: 100 }} />
                    </Form.Item>
                    <Form.Item name={[field.name, 'phone']}>
                      <Input placeholder={t('common.phone')} style={{ width: 130 }} />
                    </Form.Item>
                    <Button type="link" danger size="small" onClick={() => remove(field.name)}>
                      {t('common.remove')}
                    </Button>
                  </Space>
                ))}
              </Space>
            )}
          </Form.List>
        </Form>
      </Modal>
    </div>
  );
}
