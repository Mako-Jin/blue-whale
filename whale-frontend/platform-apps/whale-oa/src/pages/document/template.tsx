// OA 公文 - 模板管理：红头、版记与正文模板维护
import { useCallback, useEffect, useState } from 'react';
import {
  App,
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
} from 'antd';
import type { TableProps } from 'antd';
import {
  createDocumentTemplate,
  deleteDocumentTemplate,
  pageDocumentTemplates,
  updateDocumentTemplate,
  type OaDocTemplate,
  type OaDocTemplateInput,
  type OaDocType,
} from '../../api/document';
import { hasPermission } from '../../utils/permission';
import { useI18n } from '../../i18n';
import type { MessageKey } from '../../i18n/messages';
import { tt } from '../../i18n/t';

/** 模板状态文案 */
const STATUS_META: Record<string, { labelKey: MessageKey; color: string }> = {
  DRAFT: { labelKey: 'dict.status.DRAFT', color: 'default' },
  RELEASED: { labelKey: 'dict.status.PUBLISHED', color: 'success' },
  DISABLED: { labelKey: 'document.templateStatus.DISABLED', color: 'error' },
};

/** 适用范围选项 */
const DOC_TYPE_OPTIONS: { value: string; labelKey: MessageKey }[] = [
  { value: 'OUTGOING', labelKey: 'dict.docDirection.OUTGOING' },
  { value: 'INCOMING', labelKey: 'dict.docDirection.INCOMING' },
];

/** 模板表单值 */
interface TemplateFormValues {
  code: string;
  name: string;
  docType: OaDocType;
  version: number;
  status: string;
  headerText?: string;
  footerText?: string;
  bodyTemplate?: string;
  remark?: string;
}

/** 时间展示 */
function timeText(value?: string): string {
  return value ? value.replace('T', ' ').slice(0, 16) : '-';
}

/** 适用范围展示 */
function docTypeText(value?: string): string {
  const item = DOC_TYPE_OPTIONS.find((candidate) => candidate.value === value);
  return item ? tt(item.labelKey) : (value ?? '-');
}

export default function DocumentTemplatePage() {
  const { message } = App.useApp();
  const { t } = useI18n();
  const [data, setData] = useState<OaDocTemplate[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [keyword, setKeyword] = useState('');
  const [docType, setDocType] = useState<OaDocType | ''>('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<OaDocTemplate | null>(null);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm<TemplateFormValues>();

  const canManage = hasPermission('sys:oa:document:template');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageDocumentTemplates({
        current,
        size: 10,
        keyword: keyword.trim() || undefined,
        docType: docType || undefined,
        status: status || undefined,
      });
      setData(page.records);
      setTotal(page.total);
    } catch (error) {
      message.error(
        error instanceof Error ? error.message : tt('document.templatePage.queryFailed'),
      );
      setData([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [current, keyword, docType, status, message]);

  useEffect(() => {
    void load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({ docType: 'OUTGOING', version: 1, status: 'DRAFT' });
    setModalOpen(true);
  };

  const openEdit = (record: OaDocTemplate) => {
    setEditing(record);
    form.resetFields();
    form.setFieldsValue({
      code: record.code,
      name: record.name,
      docType: record.docType,
      version: record.version,
      status: record.status,
      headerText: record.headerText,
      footerText: record.footerText,
      bodyTemplate: record.bodyTemplate,
      remark: record.remark,
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    const values = await form.validateFields();
    const payload: OaDocTemplateInput = {
      code: values.code.trim(),
      name: values.name.trim(),
      docType: values.docType,
      version: values.version,
      status: values.status,
      headerText: values.headerText?.trim() || undefined,
      footerText: values.footerText?.trim() || undefined,
      bodyTemplate: values.bodyTemplate,
      remark: values.remark?.trim() || undefined,
    };
    setSaving(true);
    try {
      if (editing) {
        await updateDocumentTemplate(editing.id, payload);
        message.success(t('document.templatePage.updated'));
      } else {
        await createDocumentTemplate(payload);
        message.success(t('document.templatePage.created'));
      }
      setModalOpen(false);
      await load();
    } catch (error) {
      message.error(
        error instanceof Error ? error.message : tt('document.templatePage.saveFailed'),
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (record: OaDocTemplate) => {
    try {
      await deleteDocumentTemplate(record.id);
      message.success(t('document.templatePage.deleted'));
      await load();
    } catch (error) {
      message.error(
        error instanceof Error ? error.message : tt('document.templatePage.deleteFailed'),
      );
    }
  };

  const columns: TableProps<OaDocTemplate>['columns'] = [
    { title: t('document.templatePage.code'), dataIndex: 'code', key: 'code', width: 150 },
    { title: t('document.templatePage.name'), dataIndex: 'name', key: 'name', ellipsis: true },
    {
      title: t('document.templatePage.scope'),
      dataIndex: 'docType',
      key: 'docType',
      width: 100,
      render: (value?: string) => docTypeText(value),
    },
    { title: t('document.templatePage.version'), dataIndex: 'version', key: 'version', width: 80 },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (value: string) => {
        const meta = STATUS_META[value] ?? { text: value, color: 'default' };
        return <Tag color={meta.color}>{t(meta.labelKey)}</Tag>;
      },
    },
    {
      title: t('document.templatePage.header'),
      dataIndex: 'headerText',
      key: 'headerText',
      width: 180,
      ellipsis: true,
      render: (value?: string) => value || '-',
    },
    {
      title: t('common.updateTime'),
      dataIndex: 'updateTime',
      key: 'updateTime',
      width: 160,
      render: (value?: string) => timeText(value),
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 140,
      render: (_value, record) =>
        canManage ? (
          <Space size={4}>
            <Button type="link" size="small" onClick={() => openEdit(record)}>
              {t('common.edit')}
            </Button>
            <Popconfirm
              title={t('document.templatePage.deleteConfirm')}
              onConfirm={() => void handleDelete(record)}
            >
              <Button type="link" size="small" danger>
                {t('common.delete')}
              </Button>
            </Popconfirm>
          </Space>
        ) : null,
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Input
          allowClear
          placeholder={t('document.templatePage.keyword')}
          style={{ width: 200 }}
          value={keyword}
          onChange={(event) => {
            setKeyword(event.target.value);
            setCurrent(1);
          }}
        />
        <Select
          allowClear
          placeholder={t('document.templatePage.scope')}
          style={{ width: 120 }}
          value={docType || undefined}
          options={DOC_TYPE_OPTIONS}
          onChange={(value) => {
            setDocType((value as OaDocType) ?? '');
            setCurrent(1);
          }}
        />
        <Select
          allowClear
          placeholder={t('common.status')}
          style={{ width: 120 }}
          value={status || undefined}
          options={Object.entries(STATUS_META).map(([value, meta]) => ({
            label: t(meta.labelKey),
            value,
          }))}
          onChange={(value) => {
            setStatus(value ?? '');
            setCurrent(1);
          }}
        />
        {canManage ? (
          <Button type="primary" onClick={openCreate}>
            {t('document.templatePage.new')}
          </Button>
        ) : null}
        <Button onClick={() => void load()}>{t('common.refresh')}</Button>
      </Space>
      <Table<OaDocTemplate>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={data}
        scroll={{ x: 1100 }}
        pagination={{
          current,
          pageSize: 10,
          total,
          onChange: (page) => setCurrent(page),
        }}
      />
      <Modal
        open={modalOpen}
        title={editing ? t('document.templatePage.edit') : t('document.templatePage.new')}
        width={720}
        onOk={() => void handleSave()}
        confirmLoading={saving}
        onCancel={() => setModalOpen(false)}
        destroyOnClose
      >
        <Form form={form} layout="vertical">
          <Space size="middle" style={{ display: 'flex' }}>
            <Form.Item
              name="code"
              label={t('document.templatePage.code')}
              style={{ flex: 1 }}
              rules={[{ required: true, message: t('document.templatePage.codeRequired') }]}
            >
              <Input maxLength={64} />
            </Form.Item>
            <Form.Item
              name="name"
              label={t('document.templatePage.name')}
              style={{ flex: 1 }}
              rules={[{ required: true, message: t('document.templatePage.nameRequired') }]}
            >
              <Input maxLength={128} />
            </Form.Item>
          </Space>
          <Space size="middle" style={{ display: 'flex' }}>
            <Form.Item
              name="docType"
              label={t('document.templatePage.scope')}
              style={{ flex: 1 }}
              rules={[{ required: true, message: t('document.templatePage.scopeRequired') }]}
            >
              <Select options={DOC_TYPE_OPTIONS} />
            </Form.Item>
            <Form.Item
              name="version"
              label={t('document.templatePage.versionNo')}
              style={{ flex: 1 }}
            >
              <InputNumber style={{ width: '100%' }} min={1} precision={0} />
            </Form.Item>
            <Form.Item name="status" label={t('common.status')} style={{ flex: 1 }}>
              <Select
                options={Object.entries(STATUS_META).map(([value, meta]) => ({
                  label: t(meta.labelKey),
                  value,
                }))}
              />
            </Form.Item>
          </Space>
          <Form.Item name="headerText" label={t('document.templatePage.headerText')}>
            <Input maxLength={512} placeholder={t('document.optional')} />
          </Form.Item>
          <Form.Item name="footerText" label={t('document.templatePage.footerText')}>
            <Input maxLength={512} placeholder={t('document.optional')} />
          </Form.Item>
          <Form.Item name="bodyTemplate" label={t('document.templatePage.bodyTemplate')}>
            <Input.TextArea rows={6} placeholder={t('document.templatePage.bodyPlaceholder')} />
          </Form.Item>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea
              rows={2}
              maxLength={255}
              showCount
              placeholder={t('document.optional')}
            />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}
