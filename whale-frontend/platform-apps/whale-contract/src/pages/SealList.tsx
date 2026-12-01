// 印章管理：印章台账、新建/编辑、停用、用章授权与授权记录

import { useCallback, useEffect, useState } from 'react';
import {
  App,
  Button,
  DatePicker,
  Descriptions,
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
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import dayjs from 'dayjs';
import {
  sealApi,
  type Seal,
  type SealGrant,
  type SealGrantInput,
  type SealSaveInput,
} from '../api/esign';
import { useI18n } from '../i18n';
import {
  CATEGORY_OPTIONS,
  SEAL_STATUS_OPTIONS,
  SEAL_TYPE_OPTIONS,
  formatDate,
  formatTime,
  hasPermission,
  sealTypeLabel,
} from '../utils';

/** 印章表单值（日期为 dayjs 对象） */
interface SealFormValues {
  name: string;
  sealType?: string;
  imageFileId?: number;
  keeperUserId?: number;
  validFrom?: dayjs.Dayjs;
  validTo?: dayjs.Dayjs;
  status?: string;
}

/** 授权表单值 */
interface GrantFormValues {
  granteeUserId: number;
  contractCategory?: string;
  maxAmount?: number;
  validFrom?: dayjs.Dayjs;
  validTo?: dayjs.Dayjs;
}

/** 把可选日期转为 YYYY-MM-DD */
function toDate(value?: dayjs.Dayjs): string | undefined {
  return value ? value.format('YYYY-MM-DD') : undefined;
}

export default function SealList() {
  const { t } = useI18n();
  const { message } = App.useApp();
  const [queryForm] = Form.useForm();
  const [form] = Form.useForm<SealFormValues>();
  const [grantForm] = Form.useForm<GrantFormValues>();
  const [records, setRecords] = useState<Seal[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [size, setSize] = useState(10);
  const [query, setQuery] = useState<Record<string, unknown>>({});
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Seal | null>(null);
  const [grantTarget, setGrantTarget] = useState<Seal | null>(null);
  const [grantOpen, setGrantOpen] = useState(false);
  const [grantListOpen, setGrantListOpen] = useState(false);
  const [grants, setGrants] = useState<SealGrant[]>([]);
  const [previewTarget, setPreviewTarget] = useState<Seal | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await sealApi.page({ current, size, ...query });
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

  useEffect(
    () => () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    },
    [previewUrl],
  );

  const openPreview = async (record: Seal) => {
    try {
      const blob = await sealApi.preview(record.id);
      setPreviewTarget(record);
      setPreviewUrl(URL.createObjectURL(blob));
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const closePreview = () => {
    setPreviewTarget(null);
    setPreviewUrl(null);
  };

  const downloadOriginal = async (record: Seal) => {
    try {
      const blob = await sealApi.download(record.id);
      const extension =
        blob.type === 'image/jpeg' ? 'jpg' : blob.type === 'image/gif' ? 'gif' : 'png';
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `seal-${record.id}.${extension}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      message.success(t('runtime.sealDownloaded'));
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({ sealType: 'CONTRACT', status: 'ENABLED' });
    setModalOpen(true);
  };

  const openEdit = (record: Seal) => {
    setEditing(record);
    form.setFieldsValue({
      name: record.name,
      sealType: record.sealType ?? undefined,
      imageFileId: record.imageFileId ? Number(record.imageFileId) : undefined,
      keeperUserId: record.keeperUserId ? Number(record.keeperUserId) : undefined,
      validFrom: record.validFrom ? dayjs(record.validFrom) : undefined,
      validTo: record.validTo ? dayjs(record.validTo) : undefined,
      status: record.status,
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    const values = await form.validateFields();
    const payload: SealSaveInput = {
      name: values.name,
      sealType: values.sealType,
      imageFileId: values.imageFileId,
      keeperUserId: values.keeperUserId,
      validFrom: toDate(values.validFrom),
      validTo: toDate(values.validTo),
      status: values.status,
    };
    try {
      if (editing) {
        await sealApi.update(editing.id, payload);
      } else {
        await sealApi.create(payload);
      }
      message.success(editing ? t('runtime.sealUpdated') : t('runtime.sealCreated'));
      setModalOpen(false);
      setEditing(null);
      await load();
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const handleDelete = async (record: Seal) => {
    try {
      await sealApi.remove(record.id);
      message.success(t('runtime.sealDeleted'));
      await load();
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const openGrant = (record: Seal) => {
    setGrantTarget(record);
    grantForm.resetFields();
    grantForm.setFieldsValue({ validFrom: dayjs(), validTo: dayjs().add(1, 'year') });
    setGrantOpen(true);
  };

  const handleGrant = async () => {
    if (!grantTarget) {
      return;
    }
    const values = await grantForm.validateFields();
    const payload: SealGrantInput = {
      granteeUserId: values.granteeUserId,
      contractCategory: values.contractCategory,
      maxAmount: values.maxAmount,
      validFrom: toDate(values.validFrom),
      validTo: toDate(values.validTo),
    };
    try {
      await sealApi.grant(grantTarget.id, payload);
      message.success(t('runtime.grantAdded'));
      setGrantOpen(false);
      setGrantTarget(null);
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const openGrantList = async (record: Seal) => {
    setGrantTarget(record);
    setGrantListOpen(true);
    try {
      setGrants(await sealApi.grants(record.id));
    } catch (error) {
      message.error((error as Error).message);
      setGrants([]);
    }
  };

  const columns: ColumnsType<Seal> = [
    { title: t('common.sealName'), dataIndex: 'name', ellipsis: true },
    {
      title: t('common.type'),
      dataIndex: 'sealType',
      width: 130,
      render: (value: string | null) => sealTypeLabel(value),
    },
    {
      title: t('common.keeperUserId'),
      dataIndex: 'keeperUserId',
      width: 110,
      render: (value) => value || '-',
    },
    {
      title: t('common.validity'),
      key: 'validity',
      width: 210,
      render: (_, record) => `${formatDate(record.validFrom)} ~ ${formatDate(record.validTo)}`,
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      width: 90,
      render: (value: string) => (
        <Tag color={value === 'ENABLED' ? 'green' : 'default'}>
          {t(value === 'ENABLED' ? 'enum.sealStatus.enabled' : 'enum.sealStatus.disabled')}
        </Tag>
      ),
    },
    {
      title: t('common.createTime'),
      dataIndex: 'createTime',
      width: 160,
      render: (value) => formatTime(value),
    },
    {
      title: t('common.actions'),
      key: 'actions',
      width: 280,
      render: (_, record) => (
        <Space size={0} wrap>
          {hasPermission('sys:contract:seal:list') ? (
            <Button type="link" size="small" onClick={() => void openPreview(record)}>
              {t('common.preview')}
            </Button>
          ) : null}
          {hasPermission('sys:contract:seal:download') ? (
            <Button type="link" size="small" onClick={() => void downloadOriginal(record)}>
              {t('common.downloadOriginal')}
            </Button>
          ) : null}
          {hasPermission('sys:contract:seal:edit') ? (
            <Button type="link" size="small" onClick={() => openEdit(record)}>
              {t('common.edit')}
            </Button>
          ) : null}
          {hasPermission('sys:contract:seal:grant') ? (
            <Button type="link" size="small" onClick={() => openGrant(record)}>
              {t('common.grant')}
            </Button>
          ) : null}
          {hasPermission('sys:contract:seal:list') ? (
            <Button type="link" size="small" onClick={() => void openGrantList(record)}>
              {t('common.grantRecords')}
            </Button>
          ) : null}
          {hasPermission('sys:contract:seal:delete') ? (
            <Popconfirm title={t('seal.deleteConfirm')} onConfirm={() => void handleDelete(record)}>
              <Button type="link" size="small" danger>
                {t('common.delete')}
              </Button>
            </Popconfirm>
          ) : null}
        </Space>
      ),
    },
  ];

  const grantColumns: ColumnsType<SealGrant> = [
    { title: t('common.granteeUserId'), dataIndex: 'granteeUserId', width: 130 },
    {
      title: t('common.applicableCategory'),
      dataIndex: 'contractCategory',
      width: 120,
      render: (value: string | null) => {
        const key = CATEGORY_OPTIONS.find((option) => option.value === value)?.label;
        return t(key ?? 'common.all');
      },
    },
    {
      title: t('common.maxAmount'),
      dataIndex: 'maxAmount',
      width: 130,
      align: 'right',
      render: (value: number | null) =>
        value == null ? t('common.unlimited') : value.toLocaleString(),
    },
    {
      title: t('common.grantValidity'),
      key: 'validity',
      width: 210,
      render: (_, record) => `${formatDate(record.validFrom)} ~ ${formatDate(record.validTo)}`,
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      width: 90,
      render: (value: string) => (
        <Tag color={value === 'ENABLED' ? 'green' : 'default'}>
          {t(value === 'ENABLED' ? 'enum.sealGrantStatus.valid' : 'enum.sealGrantStatus.invalid')}
        </Tag>
      ),
    },
    {
      title: t('common.grantedBy'),
      dataIndex: 'grantedBy',
      width: 110,
      render: (value) => value || '-',
    },
    {
      title: t('common.grantTime'),
      dataIndex: 'createTime',
      width: 160,
      render: (value) => formatTime(value),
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
          <Form.Item name="keyword" label={t('common.name')}>
            <Input allowClear placeholder={t('seal.namePlaceholder')} style={{ width: 180 }} />
          </Form.Item>
          <Form.Item name="status" label={t('common.status')}>
            <Select
              allowClear
              options={SEAL_STATUS_OPTIONS.map((option) => ({
                value: option.value,
                label: t(option.label),
              }))}
              style={{ width: 120 }}
            />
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
          {hasPermission('sys:contract:seal:add') ? (
            <Form.Item>
              <Button type="primary" onClick={openCreate}>
                {t('seal.new')}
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
        title={editing ? t('seal.editTitle', { name: editing.name }) : t('seal.new')}
        open={modalOpen}
        width={640}
        onCancel={() => setModalOpen(false)}
        onOk={() => void handleSave()}
        destroyOnClose
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="name"
            label={t('common.sealName')}
            rules={[{ required: true, message: t('runtime.sealNameRequired') }]}
          >
            <Input maxLength={128} />
          </Form.Item>
          <Space size={12} style={{ width: '100%' }}>
            <Form.Item name="sealType" label={t('common.type')}>
              <Select
                options={SEAL_TYPE_OPTIONS.map((option) => ({
                  value: option.value,
                  label: t(option.label),
                }))}
                style={{ width: 160 }}
              />
            </Form.Item>
            <Form.Item name="status" label={t('common.status')}>
              <Select
                options={SEAL_STATUS_OPTIONS.map((option) => ({
                  value: option.value,
                  label: t(option.label),
                }))}
                style={{ width: 120 }}
              />
            </Form.Item>
          </Space>
          <Space size={12} style={{ width: '100%' }}>
            <Form.Item name="imageFileId" label={t('common.imageFileId')}>
              <InputNumber
                min={1}
                style={{ width: 200 }}
                placeholder={t('seal.imagePlaceholder')}
              />
            </Form.Item>
            <Form.Item name="keeperUserId" label={t('common.keeperUserLabel')}>
              <InputNumber min={1} style={{ width: 160 }} />
            </Form.Item>
          </Space>
          <Space size={12} style={{ width: '100%' }}>
            <Form.Item name="validFrom" label={t('common.validFrom')}>
              <DatePicker style={{ width: 160 }} />
            </Form.Item>
            <Form.Item
              name="validTo"
              label={t('common.validTo')}
              dependencies={['validFrom']}
              rules={[
                ({ getFieldValue }) => ({
                  validator(_, value?: dayjs.Dayjs) {
                    const start = getFieldValue('validFrom') as dayjs.Dayjs | undefined;
                    if (value && start && value.isBefore(start, 'day')) {
                      return Promise.reject(new Error(t('runtime.validToBeforeFrom')));
                    }
                    return Promise.resolve();
                  },
                }),
              ]}
            >
              <DatePicker style={{ width: 160 }} />
            </Form.Item>
          </Space>
        </Form>
      </Modal>

      <Modal
        title={
          grantTarget ? t('seal.grantTitleFor', { name: grantTarget.name }) : t('seal.grantTitle')
        }
        open={grantOpen}
        onCancel={() => setGrantOpen(false)}
        onOk={() => void handleGrant()}
        destroyOnClose
      >
        <Form form={grantForm} layout="vertical">
          <Form.Item
            name="granteeUserId"
            label={t('common.granteeUserId')}
            rules={[{ required: true, message: t('runtime.granteeRequired') }]}
          >
            <InputNumber min={1} style={{ width: 200 }} />
          </Form.Item>
          <Form.Item name="contractCategory" label={t('seal.grantCategoryLabel')}>
            <Select
              allowClear
              options={CATEGORY_OPTIONS.map((option) => ({
                value: option.value,
                label: t(option.label),
              }))}
              style={{ width: 200 }}
            />
          </Form.Item>
          <Form.Item name="maxAmount" label={t('seal.maxAmountLabel')}>
            <InputNumber min={0} precision={2} style={{ width: 200 }} />
          </Form.Item>
          <Space size={12} style={{ width: '100%' }}>
            <Form.Item name="validFrom" label={t('common.effectiveDate')}>
              <DatePicker style={{ width: 160 }} />
            </Form.Item>
            <Form.Item name="validTo" label={t('common.expireDate')}>
              <DatePicker style={{ width: 160 }} />
            </Form.Item>
          </Space>
        </Form>
      </Modal>

      <Modal
        title={
          grantTarget
            ? t('seal.grantRecordsTitleFor', { name: grantTarget.name })
            : t('seal.grantRecordsTitle')
        }
        open={grantListOpen}
        width={900}
        footer={null}
        onCancel={() => setGrantListOpen(false)}
      >
        <Space direction="vertical" size={12} style={{ width: '100%' }}>
          {grantTarget ? (
            <Descriptions size="small" column={3} bordered>
              <Descriptions.Item label={t('common.seal')}>{grantTarget.name}</Descriptions.Item>
              <Descriptions.Item label={t('common.type')}>
                {sealTypeLabel(grantTarget.sealType)}
              </Descriptions.Item>
              <Descriptions.Item label={t('common.status')}>
                <Tag color={grantTarget.status === 'ENABLED' ? 'green' : 'default'}>
                  {t(
                    grantTarget.status === 'ENABLED'
                      ? 'enum.sealStatus.enabled'
                      : 'enum.sealStatus.disabled',
                  )}
                </Tag>
              </Descriptions.Item>
            </Descriptions>
          ) : null}
          <Typography.Text type="secondary">{t('seal.grantHint')}</Typography.Text>
          <Table
            rowKey="id"
            size="small"
            columns={grantColumns}
            dataSource={grants}
            pagination={false}
          />
        </Space>
      </Modal>

      <Modal
        title={
          previewTarget
            ? t('seal.previewTitleFor', { name: previewTarget.name })
            : t('seal.previewTitle')
        }
        open={previewTarget !== null}
        width={360}
        footer={null}
        onCancel={closePreview}
        destroyOnClose
      >
        <Space direction="vertical" size={8} style={{ width: '100%', alignItems: 'center' }}>
          {previewUrl ? (
            <img
              src={previewUrl}
              alt={t('common.sealPreview')}
              style={{ maxWidth: '100%', maxHeight: 240, objectFit: 'contain' }}
            />
          ) : null}
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            {t('seal.previewHint')}
          </Typography.Text>
        </Space>
      </Modal>
    </div>
  );
}
