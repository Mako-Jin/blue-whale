// 项目列表：分页检索、创建/编辑、归档/恢复与删除

import { useCallback, useEffect, useState } from 'react';
import {
  App,
  Button,
  Form,
  Input,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
  Typography,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useNavigate } from 'react-router-dom';
import { projectApi, type Project } from '../api/pm';
import { useI18n } from '../i18n';
import { formatTime, hasPermission, projectStatusLabel } from '../utils';

const PROJECT_TYPES = [
  { value: 'SCRUM', label: 'Scrum' },
  { value: 'KANBAN', label: 'Kanban' },
];

export default function ProjectList() {
  const { t } = useI18n();
  const { message } = App.useApp();
  const navigate = useNavigate();
  const [form] = Form.useForm<Partial<Project>>();
  const [records, setRecords] = useState<Project[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [size, setSize] = useState(10);
  const [keyword, setKeyword] = useState('');
  const [status, setStatus] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Project | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await projectApi.page({ current, size, keyword, status });
      setRecords(result.records);
      setTotal(Number(result.total));
    } catch (error) {
      message.error((error as Error).message);
    } finally {
      setLoading(false);
    }
  }, [current, size, keyword, status, message]);

  useEffect(() => {
    void load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({ projectType: 'SCRUM', visibility: 'PRIVATE' });
    setModalOpen(true);
  };

  const openEdit = (record: Project) => {
    setEditing(record);
    form.setFieldsValue(record);
    setModalOpen(true);
  };

  const handleSubmit = async () => {
    const values = await form.validateFields();
    try {
      const payload = {
        ...values,
        leadUserId: values.leadUserId ? Number(values.leadUserId) : undefined,
      };
      if (editing) {
        await projectApi.update(editing.id, payload);
      } else {
        await projectApi.create(payload);
      }
      message.success(t(editing ? 'runtime.projectUpdated' : 'runtime.projectCreated'));
      setModalOpen(false);
      setEditing(null);
      await load();
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const toggleArchive = async (record: Project) => {
    try {
      await projectApi.changeStatus(
        record.id,
        record.status === 'ARCHIVED' ? 'ACTIVE' : 'ARCHIVED',
      );
      message.success(
        t(record.status === 'ARCHIVED' ? 'runtime.projectRestored' : 'runtime.projectArchived'),
      );
      await load();
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const handleDelete = async (record: Project) => {
    try {
      await projectApi.remove(record.id);
      message.success(t('runtime.projectDeleted'));
      await load();
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const columns: ColumnsType<Project> = [
    {
      title: t('project.key'),
      dataIndex: 'key',
      width: 100,
      render: (value: string, record) => (
        <Typography.Link onClick={() => navigate(`/project/${record.id}/overview`)}>
          {value}
        </Typography.Link>
      ),
    },
    { title: t('project.name'), dataIndex: 'name' },
    { title: t('common.type'), dataIndex: 'projectType', width: 100 },
    {
      title: t('common.status'),
      dataIndex: 'status',
      width: 100,
      render: (value: string) => (
        <Tag color={value === 'ARCHIVED' ? 'default' : 'green'}>{projectStatusLabel(value)}</Tag>
      ),
    },
    {
      title: t('common.assignee'),
      dataIndex: 'leadUserId',
      width: 100,
      render: (value?: string) => value ?? '-',
    },
    { title: t('common.createTime'), dataIndex: 'createTime', width: 170, render: formatTime },
    {
      title: t('common.actions'),
      key: 'action',
      width: 260,
      render: (_, record) => (
        <Space size={8}>
          <Button
            type="link"
            size="small"
            onClick={() => navigate(`/project/${record.id}/overview`)}
          >
            {t('project.enter')}
          </Button>
          {hasPermission('sys:pm:project:edit') && (
            <Button type="link" size="small" onClick={() => openEdit(record)}>
              {t('common.edit')}
            </Button>
          )}
          {hasPermission('sys:pm:project:edit') && (
            <Button type="link" size="small" onClick={() => void toggleArchive(record)}>
              {record.status === 'ARCHIVED' ? t('project.restore') : t('project.archive')}
            </Button>
          )}
          {hasPermission('sys:pm:project:delete') && (
            <Popconfirm
              title={t('project.deleteConfirm')}
              description={t('project.deleteDescription')}
              onConfirm={() => void handleDelete(record)}
            >
              <Button type="link" size="small" danger>
                {t('common.delete')}
              </Button>
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  return (
    <div style={{ padding: 24 }}>
      <Space style={{ marginBottom: 16 }} wrap>
        <Typography.Title level={4} style={{ margin: 0 }}>
          {t('project.title')}
        </Typography.Title>
        <Input.Search
          allowClear
          placeholder={t('project.searchPlaceholder')}
          style={{ width: 240 }}
          onSearch={(value) => {
            setKeyword(value);
            setCurrent(1);
          }}
        />
        <Select
          allowClear
          placeholder={t('project.filterStatus')}
          style={{ width: 140 }}
          options={[
            { value: 'ACTIVE', label: t('enum.projectStatus.active') },
            { value: 'ARCHIVED', label: t('enum.projectStatus.archived') },
          ]}
          onChange={(value) => {
            setStatus(value);
            setCurrent(1);
          }}
        />
        {hasPermission('sys:pm:project:add') && (
          <Button type="primary" onClick={openCreate}>
            {t('project.create')}
          </Button>
        )}
      </Space>
      <Table
        rowKey="id"
        size="small"
        loading={loading}
        columns={columns}
        dataSource={records}
        pagination={{
          current,
          pageSize: size,
          total,
          showSizeChanger: true,
          onChange: (page, pageSize) => {
            setCurrent(page);
            setSize(pageSize);
          },
        }}
      />
      <Modal
        open={modalOpen}
        title={editing ? t('project.edit') : t('project.create')}
        onCancel={() => setModalOpen(false)}
        onOk={() => void handleSubmit()}
        okText={t('common.save')}
        cancelText={t('common.cancel')}
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="key"
            label={t('project.key')}
            rules={[{ required: true, message: t('project.keyRequired') }]}
          >
            <Input
              placeholder={t('project.keyPlaceholder')}
              disabled={Boolean(editing)}
            />
          </Form.Item>
          <Form.Item
            name="name"
            label={t('project.name')}
            rules={[{ required: true, message: t('project.nameRequired') }]}
          >
            <Input placeholder={t('project.namePlaceholder')} />
          </Form.Item>
          <Form.Item name="projectType" label={t('project.type')} rules={[{ required: true }]}>
            <Select options={PROJECT_TYPES} />
          </Form.Item>
          <Form.Item name="visibility" label={t('project.visibility')}>
            <Select
              options={[
                { value: 'PRIVATE', label: t('enum.visibility.private') },
                { value: 'TEAM', label: t('enum.visibility.team') },
              ]}
            />
          </Form.Item>
          <Form.Item name="leadUserId" label={t('project.leadUserId')}>
            <Input placeholder={t('common.numericUserId')} />
          </Form.Item>
          <Form.Item name="description" label={t('common.description')}>
            <Input.TextArea rows={3} maxLength={512} showCount />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
