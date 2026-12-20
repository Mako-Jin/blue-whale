// 文档模板管理页（M3）：列表、创建、编辑、删除与从模板建页

import type { EntityId } from '@bluewhale/whale-common-tools';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  App,
  Button,
  Card,
  Empty,
  Form,
  Input,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
  TreeSelect,
  Typography,
} from 'antd';
import { DeleteOutlined, EditOutlined, FileAddOutlined, PlusOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { hasPermission } from '../api/client';
import { pageApi } from '../api/page';
import { spaceApi } from '../api/space';
import { templateApi, type TemplateSavePayload } from '../api/template';
import type { DocJson, DocPageTree, DocSpace, DocTemplate } from '../api/types';
import { useI18n } from '../i18n';

const { Text } = Typography;

/** 模板表单值 */
interface TemplateFormValues {
  spaceId: EntityId;
  name: string;
  description?: string;
  icon?: string;
  content: string;
}

/** 应用模板表单值 */
interface ApplyFormValues {
  spaceId: EntityId;
  parentId: EntityId;
  title?: string;
}

/** 树选择节点 */
interface ParentOption {
  title: string;
  value: EntityId;
  children?: ParentOption[];
}

/** 纯文本转 TipTap 段落 JSON */
function textToDoc(text: string): DocJson {
  const lines = text.split('\n');
  return {
    type: 'doc',
    content: lines.map((line) => ({
      type: 'paragraph',
      content: line ? [{ type: 'text', text: line }] : [],
    })),
  };
}

/** 从 TipTap JSON 粗略提取纯文本（用于回填编辑框） */
function docToText(contentJson?: string | null): string {
  if (!contentJson) {
    return '';
  }
  try {
    const doc = JSON.parse(contentJson) as { content?: Array<Record<string, unknown>> };
    const lines: string[] = [];
    for (const node of doc.content ?? []) {
      const inner = node.content as Array<{ text?: string }> | undefined;
      lines.push((inner ?? []).map((item) => item.text ?? '').join(''));
    }
    return lines.join('\n');
  } catch {
    return '';
  }
}

/** 页面树转父节点选项 */
function toParentOptions(nodes: DocPageTree[]): ParentOption[] {
  return nodes.map((node) => ({
    title: `${node.pageType === 'FOLDER' ? '📁' : '📄'} ${node.title}`,
    value: node.id,
    children: toParentOptions(node.children ?? []),
  }));
}

export default function TemplatesPage() {
  const { message } = App.useApp();
  const { t } = useI18n();
  const navigate = useNavigate();
  const [form] = Form.useForm<TemplateFormValues>();
  const [applyForm] = Form.useForm<ApplyFormValues>();
  const [templates, setTemplates] = useState<DocTemplate[]>([]);
  const [spaces, setSpaces] = useState<DocSpace[]>([]);
  const [filterSpace, setFilterSpace] = useState<number | undefined>(undefined);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<DocTemplate | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [applying, setApplying] = useState<DocTemplate | null>(null);
  const [applyTree, setApplyTree] = useState<DocPageTree[]>([]);

  const canManage = hasPermission('sys:doc:template:manage');
  const canCreatePage = hasPermission('sys:doc:page:add');

  const spaceOptions = useMemo(
    () =>
      spaces.map((space) => ({ value: space.id, label: `${space.icon || '📄'} ${space.name}` })),
    [spaces],
  );

  const load = useCallback(
    async (spaceId?: EntityId) => {
      setLoading(true);
      try {
        setTemplates(await templateApi.list(spaceId));
      } catch (error) {
        message.error((error as Error).message);
      } finally {
        setLoading(false);
      }
    },
    [message],
  );

  useEffect(() => {
    void (async () => {
      try {
        setSpaces(await spaceApi.my());
      } catch {
        setSpaces([]);
      }
      await load();
    })();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({ spaceId: 0, content: '' });
    setEditorOpen(true);
  };

  const openEdit = (template: DocTemplate) => {
    setEditing(template);
    form.setFieldsValue({
      spaceId: template.spaceId,
      name: template.name,
      description: template.description ?? undefined,
      icon: template.icon ?? undefined,
      content: docToText(template.contentJson),
    });
    setEditorOpen(true);
  };

  const submitTemplate = async () => {
    const values = await form.validateFields();
    setSaving(true);
    try {
      const payload: TemplateSavePayload = {
        spaceId: values.spaceId ?? 0,
        name: values.name.trim(),
        description: values.description,
        icon: values.icon,
        pageType: 'PAGE',
        contentJson: textToDoc(values.content ?? ''),
      };
      if (editing) {
        await templateApi.update(editing.id, payload);
        message.success(t('template.updated'));
      } else {
        await templateApi.create(payload);
        message.success(t('template.created'));
      }
      setEditorOpen(false);
      await load(filterSpace);
    } catch (error) {
      message.error((error as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (template: DocTemplate) => {
    try {
      await templateApi.remove(template.id);
      message.success(t('template.removed'));
      await load(filterSpace);
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const openApply = async (template: DocTemplate) => {
    setApplying(template);
    applyForm.resetFields();
    const defaultSpace = template.spaceId || spaces[0]?.id;
    applyForm.setFieldsValue({ spaceId: defaultSpace, parentId: 0, title: template.name });
    if (defaultSpace) {
      await loadTree(defaultSpace);
    }
  };

  const loadTree = async (spaceId: EntityId) => {
    try {
      setApplyTree(await pageApi.tree(spaceId));
    } catch {
      setApplyTree([]);
    }
  };

  const submitApply = async () => {
    if (!applying) {
      return;
    }
    const values = await applyForm.validateFields();
    setSaving(true);
    try {
      const created = await templateApi.apply(applying.id, {
        spaceId: values.spaceId,
        parentId: values.parentId ?? 0,
        title: values.title,
      });
      message.success(t('template.pageCreated'));
      setApplying(null);
      navigate(`/space/${created.spaceId}?pageId=${created.id}`);
    } catch (error) {
      message.error((error as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card
      title={t('template.title')}
      extra={
        <Space>
          <Select
            allowClear
            placeholder={t('template.filterPlaceholder')}
            value={filterSpace}
            options={spaceOptions}
            onChange={(value) => {
              setFilterSpace(value);
              void load(value);
            }}
            style={{ width: 220 }}
          />
          {canManage && (
            <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
              {t('template.create')}
            </Button>
          )}
        </Space>
      }
    >
      <Text type="secondary" style={{ display: 'block', marginBottom: 12 }}>
        {t('template.hint')}
      </Text>
      <Table<DocTemplate>
        rowKey="id"
        loading={loading}
        dataSource={templates}
        locale={{ emptyText: <Empty description={t('template.empty')} /> }}
        pagination={{ pageSize: 10, hideOnSinglePage: true }}
        columns={[
          {
            title: t('common.name'),
            dataIndex: 'name',
            render: (value: string, record) => (
              <Space size={6}>
                <Text>{record.icon || '📄'}</Text>
                <Text strong>{value}</Text>
              </Space>
            ),
          },
          {
            title: t('common.scope'),
            dataIndex: 'spaceId',
            width: 180,
            render: (value: number) =>
              value ? (
                <Tag color="blue">
                  {spaces.find((item) => item.id === value)?.name ??
                    t('template.spaceFallback', { id: value })}
                </Tag>
              ) : (
                <Tag>{t('template.tenantLevel')}</Tag>
              ),
          },
          {
            title: t('common.description'),
            dataIndex: 'description',
            ellipsis: true,
            render: (value?: string | null) => value || '—',
          },
          {
            title: t('common.updatedAt'),
            dataIndex: 'updateTime',
            width: 180,
            render: (value?: string | null) => value || '—',
          },
          {
            title: t('common.actions'),
            width: 200,
            render: (_, record) => (
              <Space size={4}>
                {canCreatePage && (
                  <Button
                    type="link"
                    icon={<FileAddOutlined />}
                    onClick={() => void openApply(record)}
                  >
                    {t('common.use')}
                  </Button>
                )}
                {canManage && (
                  <Button type="link" icon={<EditOutlined />} onClick={() => openEdit(record)}>
                    {t('common.edit')}
                  </Button>
                )}
                {canManage && (
                  <Popconfirm
                    title={t('template.deleteConfirm')}
                    okText={t('common.delete')}
                    onConfirm={() => void remove(record)}
                  >
                    <Button type="link" danger icon={<DeleteOutlined />}>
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
        title={editing ? t('template.editTitle') : t('template.createTitle')}
        open={editorOpen}
        confirmLoading={saving}
        onOk={() => void submitTemplate()}
        onCancel={() => setEditorOpen(false)}
        destroyOnHidden
        width={640}
      >
        <Form form={form} layout="vertical" preserve={false}>
          <Form.Item name="spaceId" label={t('template.fieldSpace')} initialValue={0}>
            <Select options={[{ value: 0, label: t('template.tenantOption') }, ...spaceOptions]} />
          </Form.Item>
          <Form.Item
            name="name"
            label={t('template.fieldName')}
            rules={[
              { required: true, message: t('template.nameRequired') },
              { max: 100, message: t('common.maxChars', { count: 100 }) },
            ]}
          >
            <Input placeholder={t('template.namePlaceholder')} />
          </Form.Item>
          <Form.Item
            name="description"
            label={t('common.description')}
            rules={[{ max: 500, message: t('common.maxChars', { count: 500 }) }]}
          >
            <Input placeholder={t('template.descriptionPlaceholder')} />
          </Form.Item>
          <Form.Item
            name="icon"
            label={t('space.fieldIcon')}
            rules={[{ max: 64, message: t('common.maxChars', { count: 64 }) }]}
          >
            <Input placeholder={t('template.iconPlaceholder')} />
          </Form.Item>
          <Form.Item name="content" label={t('template.fieldContent')}>
            <Input.TextArea
              autoSize={{ minRows: 6, maxRows: 14 }}
              placeholder={t('template.contentPlaceholder')}
            />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={t('template.applyTitle', { name: applying?.name ?? '' })}
        open={Boolean(applying)}
        confirmLoading={saving}
        onOk={() => void submitApply()}
        onCancel={() => setApplying(null)}
        destroyOnHidden
      >
        <Form form={applyForm} layout="vertical" preserve={false}>
          <Form.Item
            name="spaceId"
            label={t('template.targetSpace')}
            rules={[{ required: true, message: t('template.spaceRequired') }]}
          >
            <Select
              options={spaceOptions}
              placeholder={t('template.selectSpace')}
              onChange={(value: number) => {
                applyForm.setFieldValue('parentId', 0);
                void loadTree(value);
              }}
            />
          </Form.Item>
          <Form.Item name="parentId" label={t('workspace.parentNode')} initialValue={0}>
            <TreeSelect
              treeData={[
                {
                  title: t('workspace.rootFolder'),
                  value: 0,
                  children: toParentOptions(applyTree),
                },
              ]}
              treeDefaultExpandAll
              placeholder={t('template.parentPlaceholder')}
              allowClear
            />
          </Form.Item>
          <Form.Item
            name="title"
            label={t('template.pageTitle')}
            rules={[{ max: 200, message: t('common.maxChars', { count: 200 }) }]}
          >
            <Input placeholder={t('template.titlePlaceholder')} />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}
