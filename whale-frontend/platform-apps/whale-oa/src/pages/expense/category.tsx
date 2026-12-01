// OA 费用类别页：类别维护 + 类别下的费用标准维护
import { useCallback, useEffect, useState } from 'react';
import {
  App,
  Button,
  Drawer,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Space,
  Switch,
  Table,
  Tag,
} from 'antd';
import type { TableProps } from 'antd';
import {
  deleteCategory,
  deleteStandard,
  listCategories,
  listStandards,
  saveCategory,
  saveStandard,
  type OaExpenseCategory,
  type OaExpenseCategoryInput,
  type OaExpenseStandard,
} from '../../api/expense';
import { hasPermission } from '../../utils/permission';
import { useI18n } from '../../i18n';
import { tt } from '../../i18n/t';

/** 类别表单值 */
interface CategoryFormValues {
  code: string;
  name: string;
  accountSubject?: string;
  requireInvoice: boolean;
  singleLimit?: number;
  sortNo?: number;
  enabled: boolean;
}

/** 标准表单值 */
interface StandardFormValues {
  levelCode: string;
  limitAmount: number;
  enabled: boolean;
  remark?: string;
}

export default function ExpenseCategoryPage() {
  const { message } = App.useApp();
  const { t } = useI18n();
  const [categories, setCategories] = useState<OaExpenseCategory[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<OaExpenseCategory | null>(null);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm<CategoryFormValues>();

  const [standards, setStandards] = useState<OaExpenseStandard[]>([]);
  const [standardOwner, setStandardOwner] = useState<OaExpenseCategory | null>(null);
  const [standardOpen, setStandardOpen] = useState(false);
  const [standardModal, setStandardModal] = useState(false);
  const [editingStandard, setEditingStandard] = useState<OaExpenseStandard | null>(null);
  const [standardForm] = Form.useForm<StandardFormValues>();

  // 后端只发放 sys:oa:expense:category:list / edit 两个权限码
  // （ExpenseCategoryController：新增/删除/编辑统一由 edit 保护）
  const canAdd = hasPermission('sys:oa:expense:category:edit');
  const canEdit = hasPermission('sys:oa:expense:category:edit');
  const canDelete = hasPermission('sys:oa:expense:category:edit');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setCategories(await listCategories());
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('expense.category.queryFailed'));
    } finally {
      setLoading(false);
    }
  }, [message]);

  useEffect(() => {
    void load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({ requireInvoice: true, enabled: true, sortNo: 0 });
    setModalOpen(true);
  };

  const openEdit = (record: OaExpenseCategory) => {
    setEditing(record);
    form.resetFields();
    form.setFieldsValue({
      code: record.code,
      name: record.name,
      accountSubject: record.accountSubject,
      requireInvoice: record.requireInvoice !== false,
      singleLimit: record.singleLimit === undefined ? undefined : Number(record.singleLimit),
      sortNo: record.sortNo ?? 0,
      enabled: record.enabled !== false,
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    const values = await form.validateFields();
    const payload: OaExpenseCategoryInput = {
      id: editing?.id,
      code: values.code.trim(),
      name: values.name.trim(),
      accountSubject: values.accountSubject?.trim() || undefined,
      requireInvoice: values.requireInvoice,
      singleLimit: values.singleLimit,
      sortNo: values.sortNo ?? 0,
      enabled: values.enabled,
    };
    setSaving(true);
    try {
      await saveCategory(payload);
      message.success(editing ? t('expense.category.updated') : t('expense.category.created'));
      setModalOpen(false);
      await load();
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('expense.category.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (record: OaExpenseCategory) => {
    try {
      await deleteCategory(record.id);
      message.success(t('expense.category.deleted'));
      await load();
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('expense.category.deleteFailed'));
    }
  };

  const openStandards = async (record: OaExpenseCategory) => {
    setStandardOwner(record);
    setStandardOpen(true);
    try {
      setStandards(await listStandards(record.id));
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('expense.standard.queryFailed'));
      setStandards([]);
    }
  };

  const openStandard = (record: OaExpenseStandard | null) => {
    setEditingStandard(record);
    standardForm.resetFields();
    standardForm.setFieldsValue({
      levelCode: record?.levelCode ?? 'DEFAULT',
      limitAmount: record ? Number(record.limitAmount) : 1000,
      enabled: record?.enabled !== false,
      remark: record?.remark,
    });
    setStandardModal(true);
  };

  const handleSaveStandard = async () => {
    if (!standardOwner) {
      return;
    }
    const values = await standardForm.validateFields();
    setSaving(true);
    try {
      await saveStandard({
        id: editingStandard?.id,
        categoryId: standardOwner.id,
        levelCode: values.levelCode.trim(),
        limitAmount: values.limitAmount,
        enabled: values.enabled,
        remark: values.remark?.trim() || undefined,
      });
      message.success(
        editingStandard ? t('expense.standard.updated') : t('expense.standard.created'),
      );
      setStandardModal(false);
      setStandards(await listStandards(standardOwner.id));
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('expense.standard.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteStandard = async (record: OaExpenseStandard) => {
    if (!standardOwner) {
      return;
    }
    try {
      await deleteStandard(record.id);
      message.success(t('expense.standard.deleted'));
      setStandards(await listStandards(standardOwner.id));
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('expense.standard.deleteFailed'));
    }
  };

  const columns: TableProps<OaExpenseCategory>['columns'] = [
    { title: t('common.code'), dataIndex: 'code', key: 'code', width: 130 },
    { title: t('common.name'), dataIndex: 'name', key: 'name', width: 150 },
    {
      title: t('expense.category.accountSubject'),
      dataIndex: 'accountSubject',
      key: 'accountSubject',
      width: 160,
    },
    {
      title: t('expense.category.requireInvoice'),
      dataIndex: 'requireInvoice',
      key: 'requireInvoice',
      width: 90,
      render: (value: boolean) => (value ? t('common.yes') : t('common.no')),
    },
    {
      title: t('expense.category.singleLimit'),
      dataIndex: 'singleLimit',
      key: 'singleLimit',
      width: 130,
      align: 'right',
      render: (value?: number) =>
        value === undefined || value === null ? '-' : Number(value).toFixed(2),
    },
    {
      title: t('common.status'),
      dataIndex: 'enabled',
      key: 'enabled',
      width: 90,
      render: (value: boolean) => (
        <Tag color={value ? 'success' : 'default'}>
          {value ? t('common.enabled') : t('common.disabled')}
        </Tag>
      ),
    },
    { title: t('expense.sortNo'), dataIndex: 'sortNo', key: 'sortNo', width: 80 },
    {
      title: t('common.actions'),
      key: 'action',
      width: 200,
      render: (_value, record) => (
        <Space size={4}>
          <Button type="link" size="small" onClick={() => void openStandards(record)}>
            {t('expense.category.standards')}
          </Button>
          {canEdit ? (
            <Button type="link" size="small" onClick={() => openEdit(record)}>
              {t('common.edit')}
            </Button>
          ) : null}
          {canDelete ? (
            <Popconfirm
              title={t('expense.category.confirmDelete')}
              onConfirm={() => void handleDelete(record)}
            >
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
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space>
        {canAdd ? (
          <Button type="primary" onClick={openCreate}>
            {t('expense.category.createTitle')}
          </Button>
        ) : null}
        <Button loading={loading} onClick={() => void load()}>
          {t('common.refresh')}
        </Button>
      </Space>
      <Table<OaExpenseCategory>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={categories}
        scroll={{ x: 1100 }}
        pagination={false}
      />
      <Modal
        open={modalOpen}
        title={editing ? t('expense.category.editTitle') : t('expense.category.createTitle')}
        onOk={() => void handleSave()}
        confirmLoading={saving}
        onCancel={() => setModalOpen(false)}
        destroyOnClose
      >
        <Form form={form} layout="vertical">
          <Space size="middle" style={{ display: 'flex' }}>
            <Form.Item
              name="code"
              label={t('expense.category.code')}
              rules={[{ required: true, message: t('expense.category.codeRequired') }]}
              style={{ flex: 1 }}
            >
              <Input maxLength={32} disabled={!!editing} />
            </Form.Item>
            <Form.Item
              name="name"
              label={t('expense.category.name')}
              rules={[{ required: true, message: t('expense.category.nameRequired') }]}
              style={{ flex: 1 }}
            >
              <Input maxLength={64} />
            </Form.Item>
          </Space>
          <Form.Item name="accountSubject" label={t('expense.category.accountSubject')}>
            <Input maxLength={64} placeholder={t('expense.category.optional')} />
          </Form.Item>
          <Space size="large">
            <Form.Item
              name="requireInvoice"
              label={t('expense.category.requireInvoiceForm')}
              valuePropName="checked"
            >
              <Switch />
            </Form.Item>
            <Form.Item name="enabled" label={t('common.enabled')} valuePropName="checked">
              <Switch />
            </Form.Item>
            <Form.Item name="singleLimit" label={t('expense.category.singleLimit')}>
              <InputNumber
                style={{ width: 160 }}
                min={0}
                precision={2}
                placeholder={t('expense.category.noLimit')}
              />
            </Form.Item>
            <Form.Item name="sortNo" label={t('expense.sortNo')}>
              <InputNumber style={{ width: 100 }} min={0} precision={0} />
            </Form.Item>
          </Space>
        </Form>
      </Modal>
      <Drawer
        open={standardOpen}
        width={640}
        title={t('expense.standard.title', { name: standardOwner?.name ?? '' })}
        onClose={() => setStandardOpen(false)}
        destroyOnClose
      >
        <Space direction="vertical" size="middle" style={{ width: '100%' }}>
          {canEdit ? (
            <Button type="primary" onClick={() => openStandard(null)}>
              {t('expense.standard.create')}
            </Button>
          ) : null}
          <Table<OaExpenseStandard>
            rowKey="id"
            pagination={false}
            dataSource={standards}
            columns={[
              {
                title: t('expense.standard.levelCode'),
                dataIndex: 'levelCode',
                key: 'levelCode',
                width: 140,
              },
              {
                title: t('expense.standard.limitAmount'),
                dataIndex: 'limitAmount',
                key: 'limitAmount',
                width: 120,
                align: 'right',
                render: (value: number) => Number(value ?? 0).toFixed(2),
              },
              {
                title: t('common.enabled'),
                dataIndex: 'enabled',
                key: 'enabled',
                width: 80,
                render: (value: boolean) => (value ? t('common.yes') : t('common.no')),
              },
              { title: t('common.remark'), dataIndex: 'remark', key: 'remark', ellipsis: true },
              {
                title: t('common.actions'),
                key: 'action',
                width: 140,
                render: (_value, record) => (
                  <Space size={4}>
                    {canEdit ? (
                      <Button type="link" size="small" onClick={() => openStandard(record)}>
                        {t('common.edit')}
                      </Button>
                    ) : null}
                    {canDelete ? (
                      <Popconfirm
                        title={t('expense.standard.confirmDelete')}
                        onConfirm={() => void handleDeleteStandard(record)}
                      >
                        <Button type="link" size="small" danger>
                          {t('common.delete')}
                        </Button>
                      </Popconfirm>
                    ) : null}
                  </Space>
                ),
              },
            ]}
          />
        </Space>
      </Drawer>
      <Modal
        open={standardModal}
        title={
          editingStandard ? t('expense.standard.editTitle') : t('expense.standard.createTitle')
        }
        onOk={() => void handleSaveStandard()}
        confirmLoading={saving}
        onCancel={() => setStandardModal(false)}
        destroyOnClose
      >
        <Form form={standardForm} layout="vertical">
          <Space size="middle" style={{ display: 'flex' }}>
            <Form.Item
              name="levelCode"
              label={t('expense.standard.levelCode')}
              rules={[{ required: true, message: t('expense.standard.levelCodeRequired') }]}
              style={{ flex: 1 }}
            >
              <Input maxLength={32} placeholder={t('expense.standard.levelCodePlaceholder')} />
            </Form.Item>
            <Form.Item
              name="limitAmount"
              label={t('expense.standard.limitAmount')}
              rules={[{ required: true, message: t('expense.standard.limitRequired') }]}
              style={{ flex: 1 }}
            >
              <InputNumber style={{ width: '100%' }} min={0} precision={2} />
            </Form.Item>
            <Form.Item name="enabled" label={t('common.enabled')} valuePropName="checked">
              <Switch />
            </Form.Item>
          </Space>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={2} maxLength={255} showCount />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}
