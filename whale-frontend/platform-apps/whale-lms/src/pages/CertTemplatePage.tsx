// 证书模板页：定义发证口径（依据 / 有效期 / 编号前缀）+ 启停 + 删除。
//
// 权限码与 migration-5.87-lms-m4a.sql 对齐（sys:lms:cert:template）。
// 口径：模板决定发证前校验什么——「考试通过」发证时服务端会核实成绩，
// 前端在这里只负责把依据说清楚，不重复实现校验。

import {
  Button,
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
import { useCallback, useEffect, useState } from 'react';
import { hasPermission } from '../api/client';
import {
  changeCertTemplateStatus,
  createCertTemplate,
  deleteCertTemplate,
  pageCertTemplates,
  updateCertTemplate,
  type CertSource,
  type CertTemplateItem,
} from '../api/cert';
import { useI18n } from '../i18n';
import { businessSourceLabel, tagOf, type TagMeta } from '../utils/tag';

/** 发证依据可选项：只存词条键，渲染时现翻 */
const BASIS_OPTIONS: CertSource[] = ['MANUAL', 'COURSE', 'EXAM', 'TRAINING'];

/** 状态展示：颜色 + 词条键，渲染时现翻 */
const STATUS_TAG: Record<string, TagMeta> = {
  ENABLED: { color: 'green', labelKey: 'enum.enabled' },
  DISABLED: { color: 'default', labelKey: 'enum.disabled' },
};

/** 表单值 */
interface TemplateValues {
  templateCode: string;
  name: string;
  category?: string;
  issueBasis: CertSource;
  validMonths: number;
  certPrefix: string;
  content?: string;
  remark?: string;
}

/** 列表行 */
interface Row extends CertTemplateItem {
  key: string;
}

export default function CertTemplatePage() {
  const { t } = useI18n();
  const [form] = Form.useForm<TemplateValues>();
  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [keyword, setKeyword] = useState<string | undefined>();
  const [status, setStatus] = useState<string | undefined>();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<CertTemplateItem | null>(null);

  const canManage = hasPermission('sys:lms:cert:template');

  const load = useCallback(
    async (page = 1, nextKeyword = keyword, nextStatus = status) => {
      setLoading(true);
      try {
        const data = await pageCertTemplates({
          keyword: nextKeyword,
          status: nextStatus,
          current: page,
          size: 10,
        });
        setRows((data.records ?? []).map((item) => ({ ...item, key: String(item.id) })));
        setTotal(data.total ?? 0);
        setCurrent(page);
      } finally {
        setLoading(false);
      }
    },
    [keyword, status],
  );

  useEffect(() => {
    void load(1, undefined, undefined);
    // 首次加载
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({
      issueBasis: 'MANUAL',
      validMonths: 0,
      certPrefix: 'CERT',
      category: 'GENERAL',
    });
    setOpen(true);
  };

  const openEdit = (row: CertTemplateItem) => {
    setEditing(row);
    form.setFieldsValue({
      templateCode: row.templateCode,
      name: row.name,
      category: row.category,
      issueBasis: row.issueBasis,
      validMonths: row.validMonths,
      certPrefix: row.certPrefix,
      content: row.content,
      remark: row.remark,
    });
    setOpen(true);
  };

  const onSubmit = async (values: TemplateValues) => {
    setSaving(true);
    try {
      if (editing) {
        await updateCertTemplate(editing.id, values);
        message.success(t('cert.templateUpdated'));
      } else {
        await createCertTemplate(values);
        message.success(t('cert.templateCreated'));
      }
      setOpen(false);
      await load(editing ? current : 1, keyword, status);
    } finally {
      setSaving(false);
    }
  };

  const onToggle = async (row: Row) => {
    await changeCertTemplateStatus(row.id, row.status !== 'ENABLED');
    message.success(
      row.status === 'ENABLED' ? t('cert.templateDisabled') : t('cert.templateEnabled'),
    );
    await load(current, keyword, status);
  };

  const onDelete = async (row: Row) => {
    await deleteCertTemplate(row.id);
    message.success(t('cert.templateDeleted'));
    await load(current, keyword, status);
  };

  return (
    <div style={{ background: '#fff', padding: 16, borderRadius: 8 }}>
      <Space style={{ marginBottom: 12 }} wrap>
        <Input.Search
          placeholder={t('cert.templateSearchPlaceholder')}
          allowClear
          style={{ width: 240 }}
          onSearch={(value) => {
            setKeyword(value || undefined);
            void load(1, value || undefined, status);
          }}
        />
        <Select
          placeholder={t('common.status')}
          allowClear
          style={{ width: 120 }}
          options={Object.entries(STATUS_TAG).map(([value, item]) => ({
            value,
            label: t(item.labelKey),
          }))}
          onChange={(value) => {
            setStatus(value || undefined);
            void load(1, keyword, value || undefined);
          }}
        />
        {canManage && (
          <Button type="primary" onClick={openCreate}>
            {t('cert.templateCreate')}
          </Button>
        )}
      </Space>

      <Table<Row>
        rowKey="key"
        loading={loading}
        dataSource={rows}
        pagination={{
          current,
          total,
          pageSize: 10,
          onChange: (page) => void load(page, keyword, status),
        }}
        columns={[
          { title: t('cert.templateCode'), dataIndex: 'templateCode', width: 150 },
          { title: t('cert.templateName'), dataIndex: 'name' },
          {
            title: t('cert.templateBasis'),
            dataIndex: 'issueBasis',
            width: 110,
            render: (value: CertSource) => businessSourceLabel(value, t),
          },
          {
            title: t('cert.templateValidity'),
            dataIndex: 'validMonths',
            width: 100,
            render: (value: number, row) =>
              row.longTerm ? t('cert.longTermShort') : t('cert.templateMonths', { months: value }),
          },
          { title: t('cert.templatePrefix'), dataIndex: 'certPrefix', width: 100 },
          {
            title: t('common.status'),
            dataIndex: 'status',
            width: 90,
            render: (value: string) => {
              const tag = tagOf(STATUS_TAG, value, t);
              return <Tag color={tag.color}>{tag.label}</Tag>;
            },
          },
          {
            title: t('common.actions'),
            width: 190,
            render: (_, row) => (
              <Space size="small">
                {canManage && (
                  <Button size="small" type="link" onClick={() => openEdit(row)}>
                    {t('common.edit')}
                  </Button>
                )}
                {canManage && (
                  <Popconfirm
                    title={
                      row.status === 'ENABLED'
                        ? t('cert.templateDisableConfirm')
                        : t('cert.templateEnableConfirm')
                    }
                    onConfirm={() => void onToggle(row)}
                  >
                    <Button size="small" type="link">
                      {row.status === 'ENABLED' ? t('enum.disabled') : t('enum.enabled')}
                    </Button>
                  </Popconfirm>
                )}
                {canManage && (
                  <Popconfirm
                    title={t('cert.templateDeleteConfirm')}
                    onConfirm={() => void onDelete(row)}
                  >
                    <Button size="small" type="link" danger>
                      {t('common.delete')}
                    </Button>
                  </Popconfirm>
                )}
              </Space>
            ),
          },
        ]}
      />

      <Modal
        title={editing ? t('cert.templateEditTitle') : t('cert.templateNewTitle')}
        open={open}
        forceRender
        confirmLoading={saving}
        onCancel={() => setOpen(false)}
        onOk={() => form.submit()}
        width={640}
      >
        <Form form={form} layout="vertical" onFinish={onSubmit}>
          <Form.Item
            name="templateCode"
            label={t('cert.templateCode')}
            rules={[{ required: true, message: t('cert.templateCodeRequired') }]}
          >
            <Input placeholder={t('cert.templateCodePlaceholder')} />
          </Form.Item>
          <Form.Item
            name="name"
            label={t('cert.templateName')}
            rules={[{ required: true, message: t('cert.templateNameRequired') }]}
          >
            <Input placeholder={t('cert.templateNamePlaceholder')} />
          </Form.Item>
          <Space size="middle" style={{ display: 'flex' }}>
            <Form.Item name="category" label={t('cert.templateCategory')} style={{ flex: 1 }}>
              <Input placeholder={t('cert.templateCategoryPlaceholder')} />
            </Form.Item>
            <Form.Item
              name="issueBasis"
              label={t('cert.templateBasis')}
              style={{ flex: 1 }}
              extra={t('cert.templateBasisExtra')}
            >
              <Select
                options={BASIS_OPTIONS.map((value) => ({
                  value,
                  label: businessSourceLabel(value, t),
                }))}
              />
            </Form.Item>
          </Space>
          <Space size="middle" style={{ display: 'flex' }}>
            <Form.Item
              name="validMonths"
              label={t('cert.templateValidMonths')}
              style={{ flex: 1 }}
              extra={t('cert.templateValidityExtra')}
            >
              <InputNumber min={0} max={600} style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item
              name="certPrefix"
              label={t('cert.templatePrefix')}
              style={{ flex: 1 }}
              extra={t('cert.templatePrefixExtra')}
            >
              <Input placeholder="CERT" />
            </Form.Item>
          </Space>
          <Form.Item name="content" label={t('cert.templateContent')}>
            <Input.TextArea
              rows={3}
              maxLength={4000}
              placeholder={t('cert.templateContentPlaceholder')}
            />
          </Form.Item>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={2} maxLength={500} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
