// 数据源管理（M0）：分页 + 新建/编辑 + 测试连接 + 删除
//
// 密码只写不读：编辑时密码框留空即保留原密码；列表不展示密码，只展示状态。

import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  App as AntdApp,
  Button,
  Card,
  Col,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Row,
  Select,
  Space,
  Table,
  Typography,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  createDatasource,
  deleteDatasource,
  getDatasource,
  pageDatasources,
  testDatasource,
  updateDatasource,
  type Datasource,
  type DatasourcePayload,
} from '../api/bi';
import { errorText } from '../api/client';
import StatusTag from '../components/StatusTag';
import { testOkLabel } from '../i18n/format';
import { useI18n } from '../i18n';

const PAGE_SIZE = 10;
const DEFAULT_PORT = 3306;
const DEFAULT_TYPE = 'MySQL';
const DEFAULT_DIALECT = 'MYSQL';

/** M0 只开放 MySQL 一种连接类型与方言 */
const TYPE_OPTIONS = [{ value: DEFAULT_TYPE, label: DEFAULT_TYPE }];
const DIALECT_OPTIONS = [{ value: DEFAULT_DIALECT, label: DEFAULT_DIALECT }];

interface FormValues {
  code: string;
  name: string;
  type: string;
  dialect: string;
  host: string;
  port: number;
  databaseName: string;
  username: string;
  password?: string;
  description?: string;
}

/** 详情/列表项 → 表单值（密码永远置空，表示不修改） */
function toFormValues(record: Datasource): FormValues {
  return {
    code: record.code,
    name: record.name,
    type: record.type || DEFAULT_TYPE,
    dialect: record.dialect || DEFAULT_DIALECT,
    host: record.host,
    port: record.port ?? DEFAULT_PORT,
    databaseName: record.databaseName,
    username: record.username,
    password: '',
    description: record.description ?? '',
  };
}

/** 表单值 → 写入体（空密码不下发） */
function toPayload(values: FormValues): DatasourcePayload {
  const payload: DatasourcePayload = {
    code: values.code.trim(),
    name: values.name.trim(),
    type: values.type,
    dialect: values.dialect,
    host: values.host.trim(),
    port: Number(values.port),
    databaseName: values.databaseName.trim(),
    username: values.username.trim(),
    description: values.description?.trim() || undefined,
  };
  const password = values.password?.trim();
  if (password) {
    payload.password = password;
  }
  return payload;
}

export default function DatasourcePage() {
  const { t } = useI18n();
  const { message } = AntdApp.useApp();
  const [form] = Form.useForm<FormValues>();
  const [rows, setRows] = useState<Datasource[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [keyword, setKeyword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Datasource | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [testingId, setTestingId] = useState<string | null>(null);

  const load = useCallback(async (page: number, search: string) => {
    setLoading(true);
    try {
      const data = await pageDatasources({
        current: page,
        size: PAGE_SIZE,
        keyword: search || undefined,
      });
      setRows(data.records ?? []);
      setTotal(Number(data.total ?? 0));
      setCurrent(Number(data.current ?? page));
      setError(null);
    } catch (err) {
      setRows([]);
      setTotal(0);
      setError(errorText(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(1, '');
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({
      type: DEFAULT_TYPE,
      dialect: DEFAULT_DIALECT,
      port: DEFAULT_PORT,
      description: '',
    });
    setModalOpen(true);
  };

  const openEdit = async (record: Datasource) => {
    setEditing(record);
    form.resetFields();
    form.setFieldsValue(toFormValues(record));
    setModalOpen(true);
    try {
      // 列表不带 hasPassword 等细节，打开编辑时再取一次详情
      const detail = await getDatasource(record.id);
      setEditing(detail);
      form.setFieldsValue(toFormValues(detail));
    } catch (err) {
      message.error(errorText(err));
    }
  };

  const submit = async () => {
    let values: FormValues;
    try {
      values = await form.validateFields();
    } catch {
      return;
    }
    setSubmitting(true);
    try {
      const payload = toPayload(values);
      if (editing) {
        await updateDatasource(editing.id, payload);
      } else {
        await createDatasource(payload);
      }
      message.success(t('datasource.saved'));
      setModalOpen(false);
      await load(editing ? current : 1, keyword);
    } catch (err) {
      message.error(errorText(err));
    } finally {
      setSubmitting(false);
    }
  };

  const remove = async (record: Datasource) => {
    try {
      await deleteDatasource(record.id);
      message.success(t('datasource.deleted'));
      await load(current, keyword);
    } catch (err) {
      message.error(errorText(err));
    }
  };

  const runTest = async (record: Datasource) => {
    setTestingId(record.id);
    try {
      const result = await testDatasource(record.id);
      if (result.success) {
        message.success(testOkLabel(t, result.costMs));
      } else {
        message.error(
          result.message
            ? t('datasource.testFailed', { reason: result.message })
            : t('datasource.testFailedGeneric'),
        );
      }
    } catch (err) {
      message.error(errorText(err));
    } finally {
      setTestingId(null);
    }
  };

  const columns: ColumnsType<Datasource> = [
    { title: t('common.code'), dataIndex: 'code', key: 'code', width: 160 },
    { title: t('common.name'), dataIndex: 'name', key: 'name', width: 180, ellipsis: true },
    { title: t('datasource.columnDialect'), dataIndex: 'dialect', key: 'dialect', width: 100 },
    {
      title: t('datasource.columnHost'),
      dataIndex: 'host',
      key: 'host',
      width: 200,
      ellipsis: true,
      render: (host: string, record) => `${host}:${record.port}`,
    },
    {
      title: t('datasource.columnDatabase'),
      dataIndex: 'databaseName',
      key: 'databaseName',
      width: 150,
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 90,
      render: (status: string) => <StatusTag status={status} />,
    },
    {
      title: t('common.updateTime'),
      dataIndex: 'updateTime',
      key: 'updateTime',
      width: 180,
      render: (value?: string | null) => value ?? '-',
    },
    {
      title: t('common.actions'),
      key: 'actions',
      width: 220,
      render: (_, record) => (
        <Space size={4}>
          <Button type="link" size="small" onClick={() => void openEdit(record)}>
            {t('common.edit')}
          </Button>
          <Button
            type="link"
            size="small"
            loading={testingId === record.id}
            onClick={() => void runTest(record)}
          >
            {t('datasource.test')}
          </Button>
          <Popconfirm
            title={t('datasource.deleteConfirm', { name: record.name })}
            okText={t('common.delete')}
            cancelText={t('common.cancel')}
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
    <Card
      title={t('datasource.title')}
      extra={
        <Space>
          <Input.Search
            allowClear
            placeholder={t('datasource.searchPlaceholder')}
            style={{ width: 240 }}
            onSearch={(value) => {
              const next = value.trim();
              setKeyword(next);
              void load(1, next);
            }}
          />
          <Button type="primary" onClick={openCreate}>
            {t('datasource.create')}
          </Button>
        </Space>
      }
    >
      <Typography.Paragraph type="secondary">{t('datasource.intro')}</Typography.Paragraph>

      {error ? (
        <Alert
          type="error"
          showIcon
          style={{ marginBottom: 12 }}
          message={t('datasource.loadFailed')}
          description={error}
          action={
            <Button size="small" onClick={() => void load(current, keyword)}>
              {t('common.refresh')}
            </Button>
          }
        />
      ) : null}

      <Table<Datasource>
        rowKey="id"
        size="small"
        loading={loading}
        columns={columns}
        dataSource={rows}
        locale={{ emptyText: t('common.empty') }}
        scroll={{ x: 1200 }}
        pagination={{
          current,
          pageSize: PAGE_SIZE,
          total,
          showSizeChanger: false,
          showTotal: (value) => t('common.totalRecords', { count: value }),
          onChange: (page) => void load(page, keyword),
        }}
      />

      <Modal
        open={modalOpen}
        title={editing ? t('datasource.edit') : t('datasource.create')}
        okText={t('common.save')}
        cancelText={t('common.cancel')}
        confirmLoading={submitting}
        maskClosable={false}
        width={640}
        onOk={() => void submit()}
        onCancel={() => setModalOpen(false)}
      >
        <Form form={form} layout="vertical" preserve={false}>
          <Form.Item
            name="code"
            label={t('common.code')}
            rules={[{ required: true, message: t('common.required', { label: t('common.code') }) }]}
          >
            <Input placeholder="erp_readonly" maxLength={64} />
          </Form.Item>
          <Form.Item
            name="name"
            label={t('common.name')}
            rules={[{ required: true, message: t('common.required', { label: t('common.name') }) }]}
          >
            <Input placeholder={t('datasource.namePlaceholder')} maxLength={128} />
          </Form.Item>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item
                name="type"
                label={t('datasource.formType')}
                rules={[
                  {
                    required: true,
                    message: t('common.required', { label: t('datasource.formType') }),
                  },
                ]}
              >
                <Select options={TYPE_OPTIONS} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="dialect"
                label={t('datasource.formDialect')}
                rules={[
                  {
                    required: true,
                    message: t('common.required', { label: t('datasource.formDialect') }),
                  },
                ]}
              >
                <Select options={DIALECT_OPTIONS} />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={12}>
            <Col span={16}>
              <Form.Item
                name="host"
                label={t('datasource.formHost')}
                rules={[
                  {
                    required: true,
                    message: t('common.required', { label: t('datasource.formHost') }),
                  },
                ]}
              >
                <Input placeholder="127.0.0.1" maxLength={255} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                name="port"
                label={t('datasource.formPort')}
                rules={[
                  {
                    required: true,
                    message: t('common.required', { label: t('datasource.formPort') }),
                  },
                ]}
              >
                <InputNumber min={1} max={65535} precision={0} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item
            name="databaseName"
            label={t('datasource.formDatabase')}
            rules={[
              {
                required: true,
                message: t('common.required', { label: t('datasource.formDatabase') }),
              },
            ]}
          >
            <Input placeholder="bluewhale_erp" maxLength={128} />
          </Form.Item>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item
                name="username"
                label={t('datasource.formUsername')}
                rules={[
                  {
                    required: true,
                    message: t('common.required', { label: t('datasource.formUsername') }),
                  },
                ]}
              >
                <Input placeholder="bi_readonly" maxLength={128} autoComplete="off" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="password"
                label={t('datasource.formPassword')}
                rules={
                  editing
                    ? []
                    : [
                        {
                          required: true,
                          message: t('common.required', { label: t('datasource.formPassword') }),
                        },
                      ]
                }
                extra={editing ? t('datasource.formPasswordKeep') : undefined}
              >
                <Input.Password autoComplete="new-password" />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item name="description" label={t('common.description')}>
            <Input.TextArea rows={2} maxLength={255} />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}
