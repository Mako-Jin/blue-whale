// 迭代管理：创建/编辑/启动/关闭/删除，以及迭代工作项增删

import { useCallback, useEffect, useState } from 'react';
import {
  App,
  Button,
  Card,
  DatePicker,
  Form,
  Input,
  List,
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
import { useParams } from 'react-router-dom';
import { itemApi, sprintApi, type Sprint, type WorkItem } from '../api/pm';
import { useI18n } from '../i18n';
import {
  formatDate,
  hasPermission,
  sprintStatusColor,
  sprintStatusLabel,
  typeLabel,
} from '../utils';

export default function SprintPage() {
  const { t } = useI18n();
  const { projectId = '' } = useParams();
  const { message } = App.useApp();
  const [form] = Form.useForm();
  const [records, setRecords] = useState<Sprint[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [status, setStatus] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Sprint | null>(null);
  const [managing, setManaging] = useState<Sprint | null>(null);
  const [sprintItems, setSprintItems] = useState<WorkItem[]>([]);
  const [candidates, setCandidates] = useState<WorkItem[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await sprintApi.page({ projectId, current, size: 10, status });
      setRecords(result.records);
      setTotal(Number(result.total));
    } catch (error) {
      message.error((error as Error).message);
    } finally {
      setLoading(false);
    }
  }, [projectId, current, status, message]);

  useEffect(() => {
    void load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    setModalOpen(true);
  };

  const openEdit = (record: Sprint) => {
    setEditing(record);
    form.setFieldsValue({
      name: record.name,
      goal: record.goal,
      dates:
        record.startDate && record.endDate
          ? [dayjs(record.startDate), dayjs(record.endDate)]
          : undefined,
    });
    setModalOpen(true);
  };

  const handleSubmit = async () => {
    const values = await form.validateFields();
    const payload = {
      projectId: Number(projectId),
      name: values.name,
      goal: values.goal,
      startDate: values.dates?.[0]?.format('YYYY-MM-DD'),
      endDate: values.dates?.[1]?.format('YYYY-MM-DD'),
    };
    try {
      if (editing) {
        await sprintApi.update(editing.id, payload);
      } else {
        await sprintApi.create(payload);
      }
      message.success(t(editing ? 'runtime.sprintUpdated' : 'runtime.sprintCreated'));
      setModalOpen(false);
      setEditing(null);
      await load();
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const runAction = async (action: 'start' | 'close' | 'remove', record: Sprint) => {
    try {
      if (action === 'start') {
        await sprintApi.start(record.id);
        message.success(t('runtime.sprintStarted'));
      } else if (action === 'close') {
        await sprintApi.close(record.id);
        message.success(t('runtime.sprintClosed'));
      } else {
        await sprintApi.remove(record.id);
        message.success(t('runtime.sprintDeleted'));
      }
      await load();
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const openManaging = async (record: Sprint) => {
    try {
      const [items, all] = await Promise.all([
        sprintApi.items(record.id),
        itemApi.page({ projectId, current: 1, size: 200 }),
      ]);
      setSprintItems(items);
      setCandidates(all.records.filter((item) => !item.sprintId));
      setSelectedIds([]);
      setManaging(record);
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const addSelected = async () => {
    if (!managing || selectedIds.length === 0) {
      return;
    }
    try {
      const added = await sprintApi.addItems(managing.id, selectedIds);
      message.success(t('runtime.itemsAdded', { count: added }));
      await openManaging(managing);
      await load();
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const removeItem = async (itemId: string) => {
    if (!managing) {
      return;
    }
    try {
      await sprintApi.removeItem(managing.id, itemId);
      message.success(t('runtime.itemRemovedFromSprint'));
      await openManaging(managing);
      await load();
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const columns: ColumnsType<Sprint> = [
    { title: t('sprint.name'), dataIndex: 'name' },
    {
      title: t('common.status'),
      dataIndex: 'status',
      width: 100,
      render: (value: string) => (
        <Tag color={sprintStatusColor(value)}>{sprintStatusLabel(value)}</Tag>
      ),
    },
    {
      title: t('common.dateRange'),
      key: 'range',
      width: 220,
      render: (_, record) =>
        `${formatDate(record.startDate)} ~ ${formatDate(record.endDate ?? undefined)}`,
    },
    {
      title: t('common.goal'),
      dataIndex: 'goal',
      ellipsis: true,
      render: (value?: string) => value ?? '-',
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 300,
      render: (_, record) => (
        <Space size={4} wrap>
          <Button type="link" size="small" onClick={() => void openManaging(record)}>
            {t('sprint.items')}
          </Button>
          {hasPermission('sys:pm:sprint:manage') && record.status === 'FUTURE' && (
            <>
              <Button type="link" size="small" onClick={() => openEdit(record)}>
                {t('common.edit')}
              </Button>
              <Button type="link" size="small" onClick={() => void runAction('start', record)}>
                {t('sprint.start')}
              </Button>
              <Popconfirm
                title={t('sprint.deleteConfirm')}
                onConfirm={() => void runAction('remove', record)}
              >
                <Button type="link" size="small" danger>
                  {t('common.delete')}
                </Button>
              </Popconfirm>
            </>
          )}
          {hasPermission('sys:pm:sprint:manage') && record.status === 'ACTIVE' && (
            <Popconfirm
              title={t('sprint.closeConfirm')}
              onConfirm={() => void runAction('close', record)}
            >
              <Button type="link" size="small">
                {t('sprint.close')}
              </Button>
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  return (
    <div>
      <Space style={{ marginBottom: 16 }} wrap>
        <Select
          allowClear
          placeholder={t('sprint.statusFilter')}
          style={{ width: 140 }}
          options={[
            { value: 'FUTURE', label: t('enum.sprintStatus.future') },
            { value: 'ACTIVE', label: t('enum.sprintStatus.active') },
            { value: 'CLOSED', label: t('enum.sprintStatus.closed') },
          ]}
          onChange={(value) => {
            setStatus(value);
            setCurrent(1);
          }}
        />
        {hasPermission('sys:pm:sprint:manage') && (
          <Button type="primary" onClick={openCreate}>
            {t('sprint.create')}
          </Button>
        )}
      </Space>
      <Table
        rowKey="id"
        size="small"
        loading={loading}
        columns={columns}
        dataSource={records}
        pagination={{ current, pageSize: 10, total, onChange: setCurrent }}
      />

      <Modal
        open={modalOpen}
        title={editing ? t('sprint.editTitle') : t('sprint.create')}
        onCancel={() => setModalOpen(false)}
        onOk={() => void handleSubmit()}
        okText={t('common.save')}
        cancelText={t('common.cancel')}
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="name"
            label={t('sprint.name')}
            rules={[{ required: true, message: t('sprint.nameRequired') }]}
          >
            <Input maxLength={64} />
          </Form.Item>
          <Form.Item name="dates" label={t('sprint.dateRange')}>
            <DatePicker.RangePicker style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="goal" label={t('sprint.goalLabel')}>
            <Input.TextArea rows={3} maxLength={512} showCount />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        open={Boolean(managing)}
        title={t('sprint.itemsTitle', { name: managing?.name ?? '' })}
        width={760}
        onCancel={() => setManaging(null)}
        footer={null}
      >
        <Card size="small" title={t('sprint.joined')} style={{ marginBottom: 12 }}>
          <List
            size="small"
            dataSource={sprintItems}
            locale={{ emptyText: t('common.noWorkItems') }}
            renderItem={(item) => (
              <List.Item
                actions={[
                  <Button
                    key="remove"
                    type="link"
                    size="small"
                    danger
                    onClick={() => void removeItem(item.id)}
                  >
                    {t('sprint.removeItem')}
                  </Button>,
                ]}
              >
                <Space size={8}>
                  <Tag>{typeLabel(item.type)}</Tag>
                  <Typography.Text>{item.key}</Typography.Text>
                  <Typography.Text>{item.title}</Typography.Text>
                </Space>
              </List.Item>
            )}
          />
        </Card>
        <Card size="small" title={t('sprint.addFromBacklog')}>
          <Space direction="vertical" style={{ width: '100%' }}>
            <Select
              mode="multiple"
              style={{ width: '100%' }}
              placeholder={t('sprint.pickCandidates')}
              value={selectedIds}
              onChange={setSelectedIds}
              options={candidates.map((item) => ({
                value: item.id,
                label: `${item.key} ${item.title}`,
              }))}
            />
            <Button
              type="primary"
              disabled={selectedIds.length === 0}
              onClick={() => void addSelected()}
            >
              {t('sprint.addToSprint')}
            </Button>
          </Space>
        </Card>
      </Modal>
    </div>
  );
}
