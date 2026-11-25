// 知识库引用：FAQ 元数据 / whale-doc 版本引用 / 命中计数（正文不复制）
import { useCallback, useEffect, useState } from 'react';
import {
  Button,
  Card,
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
import type { TableProps } from 'antd';
import { hasPermission } from '../../utils/permission';
import {
  createKbRef,
  deleteKbRef,
  hitKbRef,
  pageKbRefs,
  updateKbRef,
  type KbPageQuery,
  type KbRefInput,
  type KbRefView,
} from '../../api/service';
import {
  KB_STATUS_COLOR,
  KB_STATUS_LABEL_KEYS,
  KB_VISIBLE_SCOPE_LABEL_KEYS,
  enumOptions,
  labelOf,
} from '../../utils/dict';
import { useI18n } from '../../i18n';
import { tt } from '../../i18n/t';

/** 筛选条件 */
interface KbFilterValues {
  keyword?: string;
  category?: string;
  visibleScope?: string;
  status?: string;
}

/** 知识引用表单值 */
interface KbFormValues {
  title: string;
  category?: string;
  productTags?: string;
  faultTags?: string;
  visibleScope?: string;
  docId?: number | null;
  docVersion?: number | null;
  status?: string;
  ownerId?: number | null;
  deptId?: number | null;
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

interface KbFormModalProps {
  open: boolean;
  record: KbRefView | null;
  onCancel: () => void;
  onSaved: () => void;
}

/** 知识引用新建 / 编辑弹窗 */
function KbFormModal({ open, record, onCancel, onSaved }: KbFormModalProps) {
  const { t } = useI18n();
  const [form] = Form.useForm<KbFormValues>();
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) {
      return;
    }
    form.resetFields();
    if (record) {
      form.setFieldsValue({
        title: record.title,
        category: record.category ?? undefined,
        productTags: record.productTags ?? undefined,
        faultTags: record.faultTags ?? undefined,
        visibleScope: record.visibleScope ?? 'INTERNAL',
        docId: record.docId ?? undefined,
        docVersion: record.docVersion ?? undefined,
        status: record.status ?? 'ENABLED',
        ownerId: record.ownerId ?? undefined,
        deptId: record.deptId ?? undefined,
      });
    } else {
      form.setFieldsValue({ visibleScope: 'INTERNAL', status: 'ENABLED' });
    }
  }, [open, record, form]);

  const handleOk = async () => {
    setSaving(true);
    try {
      const values = await form.validateFields();
      const payload: KbRefInput = {
        title: values.title,
        category: values.category || undefined,
        productTags: values.productTags || undefined,
        faultTags: values.faultTags || undefined,
        visibleScope: values.visibleScope,
        docId: values.docId ?? null,
        docVersion: values.docVersion ?? null,
        status: values.status,
        ownerId: values.ownerId ?? null,
        deptId: values.deptId ?? null,
      };
      if (record) {
        await updateKbRef(record.id, payload);
        message.success(t('kb.updated'));
      } else {
        await createKbRef(payload);
        message.success(t('kb.created'));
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
      title={record ? t('kb.editRef', { name: record.title }) : t('kb.newRef')}
      width={820}
      confirmLoading={saving}
      okText={t('common.save')}
      cancelText={t('common.cancel')}
      onOk={() => void handleOk()}
      onCancel={onCancel}
      destroyOnClose
    >
      <Form form={form} layout="vertical" preserve={false}>
        <Form.Item
          name="title"
          label={t('kb.faqTitle')}
          rules={[{ required: true, message: t('kb.requiredFaqTitle') }]}
        >
          <Input maxLength={255} showCount />
        </Form.Item>
        <Space size={12} style={{ display: 'flex' }}>
          <Form.Item name="category" label={t('kb.category')} style={{ flex: 1 }}>
            <Input maxLength={64} />
          </Form.Item>
          <Form.Item name="visibleScope" label={t('kb.visibleScope')} style={{ flex: 1 }}>
            <Select options={enumOptions(KB_VISIBLE_SCOPE_LABEL_KEYS, t)} />
          </Form.Item>
          <Form.Item name="status" label={t('common.status')} style={{ flex: 1 }}>
            <Select options={enumOptions(KB_STATUS_LABEL_KEYS, t)} />
          </Form.Item>
        </Space>
        <Space size={12} style={{ display: 'flex' }}>
          <Form.Item name="productTags" label={t('kb.productTags')} style={{ flex: 1 }}>
            <Input maxLength={255} />
          </Form.Item>
          <Form.Item name="faultTags" label={t('kb.faultTags')} style={{ flex: 1 }}>
            <Input maxLength={255} />
          </Form.Item>
        </Space>
        <Space size={12} style={{ display: 'flex' }}>
          <Form.Item name="docId" label={t('kb.docId')} style={{ flex: 1 }}>
            <InputNumber min={1} precision={0} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="docVersion" label={t('kb.docVersion')} style={{ flex: 1 }}>
            <InputNumber min={1} precision={0} style={{ width: '100%' }} />
          </Form.Item>
        </Space>
        <Space size={12} style={{ display: 'flex' }}>
          <Form.Item name="ownerId" label={t('kb.ownerId')} style={{ flex: 1 }}>
            <InputNumber min={1} precision={0} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="deptId" label={t('kb.deptId')} style={{ flex: 1 }}>
            <InputNumber min={0} precision={0} style={{ width: '100%' }} />
          </Form.Item>
        </Space>
      </Form>
    </Modal>
  );
}

/** 知识库页 */
export default function KbPage() {
  const { t } = useI18n();
  const [filterForm] = Form.useForm<KbFilterValues>();
  const [rows, setRows] = useState<KbRefView[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState<KbPageQuery>({});
  const [page, setPage] = useState({ current: 1, size: 10 });
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<KbRefView | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const result = await pageKbRefs({ ...filters, current: page.current, size: page.size });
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

  const handleSearch = (values: KbFilterValues) => {
    setFilters({
      keyword: values.keyword || undefined,
      category: values.category || undefined,
      visibleScope: values.visibleScope || undefined,
      status: values.status || undefined,
    });
    setPage((prev) => ({ ...prev, current: 1 }));
  };

  const handleReset = () => {
    filterForm.resetFields();
    setFilters({});
    setPage((prev) => ({ ...prev, current: 1 }));
  };

  const handleDelete = async (row: KbRefView) => {
    try {
      await deleteKbRef(row.id);
      message.success(t('kb.deleted'));
      void loadData();
    } catch (error) {
      message.error(errorText(error));
    }
  };

  const handleHit = async (row: KbRefView) => {
    try {
      const updated = await hitKbRef(row.id);
      setRows((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      message.success(t('kb.hitRecorded'));
    } catch (error) {
      message.error(errorText(error));
    }
  };

  const columns: TableProps<KbRefView>['columns'] = [
    { title: t('kb.faqTitle'), dataIndex: 'title', width: 260, ellipsis: true },
    {
      title: t('kb.category'),
      dataIndex: 'category',
      width: 120,
      render: (value?: string | null) => value || '-',
    },
    {
      title: t('kb.tags'),
      dataIndex: 'productTags',
      width: 220,
      render: (_: unknown, row) => (
        <Space direction="vertical" size={2}>
          <Typography.Text>{row.productTags || '-'}</Typography.Text>
          <Typography.Text type="secondary">{row.faultTags || '-'}</Typography.Text>
        </Space>
      ),
    },
    {
      title: t('kb.visibleScope'),
      dataIndex: 'visibleScope',
      width: 110,
      render: (value?: string | null) => labelOf(KB_VISIBLE_SCOPE_LABEL_KEYS, value, t),
    },
    {
      title: t('kb.docRef'),
      dataIndex: 'docId',
      width: 170,
      render: (_: unknown, row) => (
        <Space size={4} wrap>
          <Typography.Text>{row.docId ? `#${row.docId}` : t('kb.notLinked')}</Typography.Text>
          {row.docVersion ? <Tag>v{row.docVersion}</Tag> : null}
          {row.docId ? (
            <Tag color={row.docAvailable ? 'green' : 'red'}>
              {row.docAvailable ? t('kb.available') : t('kb.unavailable')}
            </Tag>
          ) : null}
        </Space>
      ),
    },
    {
      title: t('kb.hits'),
      dataIndex: 'hitCount',
      width: 90,
      render: (value?: number | null) => value ?? 0,
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      width: 100,
      render: (value?: string | null) => (
        <Tag color={KB_STATUS_COLOR[value ?? '']}>
          {labelOf(KB_STATUS_LABEL_KEYS, value, t)}
        </Tag>
      ),
    },
    {
      title: t('common.actions'),
      key: 'action',
      fixed: 'right',
      width: 220,
      render: (_, row) => (
        <Space size={0} wrap>
          {hasPermission('sys:crm:kb:manage') && (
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
          {hasPermission('sys:crm:kb:manage') && (
            <Button size="small" type="link" onClick={() => void handleHit(row)}>
              {t('kb.hitPlus')}
            </Button>
          )}
          {hasPermission('sys:crm:kb:manage') && (
            <Popconfirm
              title={t('kb.deleteRef')}
              description={t('kb.deleteDesc')}
              onConfirm={() => void handleDelete(row)}
            >
              <Button size="small" type="link" danger>
                {t('common.delete')}
              </Button>
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  return (
    <Card
      title={t('kb.title')}
      extra={
        hasPermission('sys:crm:kb:manage') && (
          <Button
            type="primary"
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            {t('kb.newRef')}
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
          <Input placeholder={t('kb.keywordPlaceholder')} allowClear style={{ width: 240 }} />
        </Form.Item>
        <Form.Item name="category">
          <Input placeholder={t('kb.category')} allowClear style={{ width: 140 }} />
        </Form.Item>
        <Form.Item name="visibleScope">
          <Select
            placeholder={t('kb.visibleScope')}
            allowClear
            style={{ width: 140 }}
            options={enumOptions(KB_VISIBLE_SCOPE_LABEL_KEYS, t)}
          />
        </Form.Item>
        <Form.Item name="status">
          <Select
            placeholder={t('common.status')}
            allowClear
            style={{ width: 120 }}
            options={enumOptions(KB_STATUS_LABEL_KEYS, t)}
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
      <Table<KbRefView>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={rows}
        scroll={{ x: 1400 }}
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
        {t('kb.footnote')}
      </Typography.Text>

      <KbFormModal
        open={formOpen}
        record={editing}
        onCancel={() => setFormOpen(false)}
        onSaved={() => {
          setFormOpen(false);
          void loadData();
        }}
      />
    </Card>
  );
}
