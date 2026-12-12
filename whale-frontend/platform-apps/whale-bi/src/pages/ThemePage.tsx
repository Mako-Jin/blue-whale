// 主题管理（M4）：主题 token 维护、默认主题切换、引用保护删除
//
// token 只接受 JSON 对象；默认主题唯一且不可停用/删除，避免“打开大屏没有主题可用”。

import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  App as AntdApp,
  Button,
  Form,
  Input,
  Modal,
  Popconfirm,
  Space,
  Switch,
  Table,
  Tag,
  Typography,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  createTheme,
  deleteTheme,
  pageThemes,
  updateTheme,
  type Theme,
  type ThemePayload,
} from '../api/bi';
import { errorText } from '../api/client';
import { useI18n } from '../i18n';

/** 主题表单值 */
interface ThemeFormValues {
  code: string;
  name: string;
  tokensJson?: string;
  isDefault?: boolean;
  status?: boolean;
  description?: string;
}

/** 从 token JSON 提取色板（只取 #RGB/#RRGGBB 值） */
function paletteOf(tokensJson?: string | null): string[] {
  if (!tokensJson) {
    return [];
  }
  try {
    const tokens = JSON.parse(tokensJson) as Record<string, unknown>;
    const colors: string[] = [];
    Object.values(tokens).forEach((value) => {
      if (typeof value === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(value) && colors.length < 8) {
        colors.push(value);
      }
    });
    return colors;
  } catch {
    return [];
  }
}

/** 主题管理页 */
export default function ThemePage() {
  const { t } = useI18n();
  const { message } = AntdApp.useApp();
  const [form] = Form.useForm<ThemeFormValues>();
  const [themes, setThemes] = useState<Theme[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [keyword, setKeyword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Theme | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await pageThemes({ current: page, size: 10, keyword });
      setThemes(result.records ?? []);
      setTotal(Number(result.total ?? 0));
      setError(null);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setLoading(false);
    }
  }, [keyword, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({ tokensJson: '{}', status: true, isDefault: false });
    setModalOpen(true);
  };

  const openEdit = (theme: Theme) => {
    setEditing(theme);
    form.resetFields();
    form.setFieldsValue({
      code: theme.code,
      name: theme.name,
      tokensJson: theme.tokensJson ?? '{}',
      isDefault: theme.defaultTheme,
      status: theme.status === 1,
      description: theme.description ?? undefined,
    });
    setModalOpen(true);
  };

  const submit = async () => {
    const values = await form.validateFields();
    let tokens: Record<string, unknown> = {};
    try {
      const parsed = JSON.parse(values.tokensJson || '{}') as unknown;
      if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
        message.error(t('theme.tokensInvalid'));
        return;
      }
      tokens = parsed as Record<string, unknown>;
    } catch {
      message.error(t('theme.tokensInvalid'));
      return;
    }
    const payload: ThemePayload = {
      code: values.code.trim(),
      name: values.name.trim(),
      tokensJson: JSON.stringify(tokens),
      isDefault: Boolean(values.isDefault),
      status: values.status === false ? 0 : 1,
      description: values.description?.trim() || undefined,
    };
    setSubmitting(true);
    try {
      if (editing) {
        await updateTheme(editing.id, { ...payload, version: editing.version });
      } else {
        await createTheme(payload);
      }
      message.success(t('theme.saved'));
      setModalOpen(false);
      await load();
    } catch (err) {
      message.error(errorText(err));
    } finally {
      setSubmitting(false);
    }
  };

  const remove = async (theme: Theme) => {
    try {
      await deleteTheme(theme.id);
      message.success(t('theme.deleted'));
      await load();
    } catch (err) {
      message.error(errorText(err));
    }
  };

  const columns: ColumnsType<Theme> = [
    {
      title: t('theme.columnCode'),
      dataIndex: 'code',
      width: 180,
      render: (value: string, record) => (
        <Space size={6}>
          <Typography.Text strong>{value}</Typography.Text>
          {record.defaultTheme ? <Tag color="blue">{t('theme.defaultTag')}</Tag> : null}
        </Space>
      ),
    },
    { title: t('theme.columnName'), dataIndex: 'name', width: 200 },
    {
      title: t('theme.columnPalette'),
      key: 'palette',
      render: (_value, record) => {
        const colors = paletteOf(record.tokensJson);
        if (colors.length === 0) {
          return <Typography.Text type="secondary">-</Typography.Text>;
        }
        return (
          <Space size={4}>
            {colors.map((color) => (
              <span
                key={color}
                title={color}
                style={{
                  display: 'inline-block',
                  width: 16,
                  height: 16,
                  borderRadius: 3,
                  border: '1px solid rgba(0,0,0,0.15)',
                  background: color,
                }}
              />
            ))}
          </Space>
        );
      },
    },
    {
      title: t('theme.columnStatus'),
      dataIndex: 'status',
      width: 90,
      render: (value: number) =>
        value === 1 ? (
          <Tag color="green">{t('theme.statusEnabled')}</Tag>
        ) : (
          <Tag>{t('theme.statusDisabled')}</Tag>
        ),
    },
    {
      title: t('theme.formDescription'),
      dataIndex: 'description',
      render: (value?: string | null) => value || '-',
    },
    {
      title: t('common.actions'),
      key: 'actions',
      width: 160,
      render: (_value, record) => (
        <Space size={4}>
          <Button type="link" size="small" onClick={() => openEdit(record)}>
            {t('common.edit')}
          </Button>
          <Popconfirm
            title={t('theme.deleteConfirm', { name: record.name })}
            onConfirm={() => void remove(record)}
          >
            <Button type="link" size="small" danger>
              {t('common.delete')}
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div className="bi-page">
      <Typography.Title level={4}>{t('theme.title')}</Typography.Title>
      <Typography.Paragraph type="secondary">{t('theme.intro')}</Typography.Paragraph>
      {error ? <Alert type="error" showIcon message={error} style={{ marginBottom: 12 }} /> : null}
      <Space style={{ marginBottom: 12 }}>
        <Input.Search
          allowClear
          placeholder={t('theme.searchPlaceholder')}
          style={{ width: 260 }}
          onSearch={(value) => {
            setPage(1);
            setKeyword(value);
          }}
        />
        <Button type="primary" onClick={openCreate}>
          {t('theme.create')}
        </Button>
      </Space>
      <Table<Theme>
        rowKey="id"
        size="middle"
        loading={loading}
        columns={columns}
        dataSource={themes}
        pagination={{
          current: page,
          pageSize: 10,
          total,
          showSizeChanger: false,
          onChange: setPage,
        }}
      />
      <Modal
        open={modalOpen}
        title={editing ? t('theme.edit') : t('theme.create')}
        confirmLoading={submitting}
        onOk={() => void submit()}
        onCancel={() => setModalOpen(false)}
        destroyOnClose
        width={640}
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="code"
            label={t('theme.formCode')}
            rules={[
              { required: true, message: t('common.required', { label: t('theme.formCode') }) },
              { pattern: /^[a-z][a-z0-9_]{1,63}$/, message: t('common.codePattern') },
            ]}
          >
            <Input disabled={Boolean(editing)} placeholder="dark_blue" />
          </Form.Item>
          <Form.Item
            name="name"
            label={t('theme.formName')}
            rules={[
              { required: true, message: t('common.required', { label: t('theme.formName') }) },
            ]}
          >
            <Input maxLength={128} placeholder={t('theme.namePlaceholder')} />
          </Form.Item>
          <Form.Item
            name="tokensJson"
            label={t('theme.formTokens')}
            extra={t('theme.formTokensHint')}
          >
            <Input.TextArea rows={8} spellCheck={false} />
          </Form.Item>
          <Space size={32}>
            <Form.Item name="isDefault" label={t('theme.formDefault')} valuePropName="checked">
              <Switch />
            </Form.Item>
            <Form.Item name="status" label={t('theme.formStatus')} valuePropName="checked">
              <Switch />
            </Form.Item>
          </Space>
          <Form.Item name="description" label={t('theme.formDescription')}>
            <Input maxLength={500} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
