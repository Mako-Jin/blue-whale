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
import { format, messages as m } from '../messages';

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
        message.error(m.thTokensInvalid);
        return;
      }
      tokens = parsed as Record<string, unknown>;
    } catch {
      message.error(m.thTokensInvalid);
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
      message.success(m.thSaved);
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
      message.success(m.thDeleted);
      await load();
    } catch (err) {
      message.error(errorText(err));
    }
  };

  const columns: ColumnsType<Theme> = [
    {
      title: m.thColumnCode,
      dataIndex: 'code',
      width: 180,
      render: (value: string, record) => (
        <Space size={6}>
          <Typography.Text strong>{value}</Typography.Text>
          {record.defaultTheme ? <Tag color="blue">{m.thDefaultTag}</Tag> : null}
        </Space>
      ),
    },
    { title: m.thColumnName, dataIndex: 'name', width: 200 },
    {
      title: '色板',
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
      title: m.thColumnStatus,
      dataIndex: 'status',
      width: 90,
      render: (value: number) =>
        value === 1 ? <Tag color="green">{m.thStatusEnabled}</Tag> : <Tag>{m.thStatusDisabled}</Tag>,
    },
    {
      title: m.thFormDescription,
      dataIndex: 'description',
      render: (value?: string | null) => value || '-',
    },
    {
      title: '操作',
      key: 'actions',
      width: 160,
      render: (_value, record) => (
        <Space size={4}>
          <Button type="link" size="small" onClick={() => openEdit(record)}>
            编辑
          </Button>
          <Popconfirm
            title={format.thDeleteConfirm(record.name)}
            onConfirm={() => void remove(record)}
          >
            <Button type="link" size="small" danger>
              删除
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div className="bi-page">
      <Typography.Title level={4}>{m.thTitle}</Typography.Title>
      <Typography.Paragraph type="secondary">{m.thIntro}</Typography.Paragraph>
      {error ? <Alert type="error" showIcon message={error} style={{ marginBottom: 12 }} /> : null}
      <Space style={{ marginBottom: 12 }}>
        <Input.Search
          allowClear
          placeholder={m.thSearchPlaceholder}
          style={{ width: 260 }}
          onSearch={(value) => {
            setPage(1);
            setKeyword(value);
          }}
        />
        <Button type="primary" onClick={openCreate}>
          {m.thCreate}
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
        title={editing ? m.thEdit : m.thCreate}
        confirmLoading={submitting}
        onOk={() => void submit()}
        onCancel={() => setModalOpen(false)}
        destroyOnClose
        width={640}
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="code"
            label={m.thFormCode}
            rules={[
              { required: true, message: format.required(m.thFormCode) },
              { pattern: /^[a-z][a-z0-9_]{1,63}$/, message: '小写字母开头，长度 2-64' },
            ]}
          >
            <Input disabled={Boolean(editing)} placeholder="dark_blue" />
          </Form.Item>
          <Form.Item
            name="name"
            label={m.thFormName}
            rules={[{ required: true, message: format.required(m.thFormName) }]}
          >
            <Input maxLength={128} placeholder="深色蓝" />
          </Form.Item>
          <Form.Item name="tokensJson" label={m.thFormTokens} extra={m.thFormTokensHint}>
            <Input.TextArea rows={8} spellCheck={false} />
          </Form.Item>
          <Space size={32}>
            <Form.Item name="isDefault" label={m.thFormDefault} valuePropName="checked">
              <Switch />
            </Form.Item>
            <Form.Item name="status" label={m.thFormStatus} valuePropName="checked">
              <Switch />
            </Form.Item>
          </Space>
          <Form.Item name="description" label={m.thFormDescription}>
            <Input maxLength={500} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
