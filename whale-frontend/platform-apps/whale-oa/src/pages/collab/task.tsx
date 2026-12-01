// OA 协同 - 个人任务：任务列表、状态流转、优先级/截止日期、评论
import { useCallback, useEffect, useState } from 'react';
import {
  App,
  Button,
  DatePicker,
  Drawer,
  Form,
  Input,
  InputNumber,
  List,
  Modal,
  Popconfirm,
  Select,
  Space,
  Switch,
  Table,
  Tag,
} from 'antd';
import type { TableProps } from 'antd';
import dayjs from 'dayjs';
import type { Dayjs } from 'dayjs';
import {
  addTaskComment,
  changeTaskStatus,
  createTask,
  deleteTask,
  deleteTaskComment,
  listTaskComments,
  pageTasks,
  updateTask,
  type OaTask,
  type OaTaskComment,
  type OaTaskInput,
  type OaTaskPriority,
  type OaTaskSource,
  type OaTaskStatus,
} from '../../api/collab';
import { getCurrentUser } from '../../api/client';
import { hasPermission } from '../../utils/permission';
import { useI18n } from '../../i18n';
import { tt } from '../../i18n/t';
import type { MessageKey } from '../../i18n/messages';

/** 任务状态文案 */
const TASK_STATUS_META: Record<OaTaskStatus, { labelKey: MessageKey; color: string }> = {
  TODO: { labelKey: 'collab.task.status.TODO', color: 'default' },
  DOING: { labelKey: 'collab.task.status.DOING', color: 'processing' },
  DONE: { labelKey: 'collab.task.status.DONE', color: 'success' },
  CANCELLED: { labelKey: 'collab.task.status.CANCELLED', color: 'warning' },
};

/** 优先级文案 */
const PRIORITY_META: Record<OaTaskPriority, { labelKey: MessageKey; color: string }> = {
  HIGH: { labelKey: 'collab.task.priority.HIGH', color: 'error' },
  NORMAL: { labelKey: 'collab.task.priority.NORMAL', color: 'blue' },
  LOW: { labelKey: 'collab.task.priority.LOW', color: 'default' },
};

/** 来源文案 */
const SOURCE_META: Record<OaTaskSource, MessageKey> = {
  PERSONAL: 'collab.task.sourceType.PERSONAL',
  MEETING: 'collab.task.sourceType.MEETING',
  NOTICE: 'collab.task.sourceType.NOTICE',
};

/** 任务表单值 */
interface TaskFormValues {
  title: string;
  description?: string;
  ownerId: number;
  ownerName?: string;
  priority: OaTaskPriority;
  dueDate?: Dayjs;
  source: OaTaskSource;
  sourceId?: number;
}

/** 时间格式化为展示文本 */
function timeText(value?: string): string {
  return value ? value.replace('T', ' ').slice(0, 16) : '-';
}

export default function CollabTaskPage() {
  const { message } = App.useApp();
  const { t } = useI18n();
  const user = getCurrentUser();

  const [tasks, setTasks] = useState<OaTask[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [mine, setMine] = useState(true);
  const [keyword, setKeyword] = useState('');
  const [status, setStatus] = useState<OaTaskStatus | ''>('');
  const [priority, setPriority] = useState<OaTaskPriority | ''>('');
  const [source, setSource] = useState<OaTaskSource | ''>('');
  const [loading, setLoading] = useState(false);

  const [modal, setModal] = useState(false);
  const [editingTask, setEditingTask] = useState<OaTask | null>(null);
  const [saving, setSaving] = useState(false);

  const [commentOpen, setCommentOpen] = useState(false);
  const [commentTask, setCommentTask] = useState<OaTask | null>(null);
  const [comments, setComments] = useState<OaTaskComment[]>([]);
  const [commentContent, setCommentContent] = useState('');

  const [form] = Form.useForm<TaskFormValues>();

  const canManage = hasPermission('sys:oa:task:manage');
  const canComment = hasPermission('sys:oa:task:comment');

  const loadTasks = useCallback(async () => {
    try {
      const result = await pageTasks({
        current: page,
        size: 10,
        mine,
        keyword: keyword.trim() || undefined,
        status,
        priority,
        source,
      });
      setTasks(result.records);
      setTotal(result.total);
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('collab.task.queryFailed'));
      setTasks([]);
      setTotal(0);
    }
  }, [page, mine, keyword, status, priority, source, message]);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      await loadTasks();
    } finally {
      setLoading(false);
    }
  }, [loadTasks]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const openTask = (record: OaTask | null) => {
    setEditingTask(record);
    form.resetFields();
    form.setFieldsValue({
      title: record?.title,
      description: record?.description,
      ownerId: record?.ownerId ?? (typeof user?.userId === 'number' ? user.userId : undefined),
      ownerName: record?.ownerName ?? user?.nickname ?? user?.username,
      priority: record?.priority ?? 'NORMAL',
      dueDate: record?.dueDate ? dayjs(record.dueDate) : undefined,
      source: record?.source ?? 'PERSONAL',
      sourceId: record?.sourceId,
    });
    setModal(true);
  };

  const saveTask = async () => {
    const values = await form.validateFields();
    const payload: OaTaskInput = {
      title: values.title.trim(),
      description: values.description?.trim() || undefined,
      ownerId: values.ownerId,
      ownerName: values.ownerName?.trim() || undefined,
      priority: values.priority,
      dueDate: values.dueDate?.format('YYYY-MM-DD'),
      source: values.source,
      sourceId: values.sourceId,
    };
    setSaving(true);
    try {
      if (editingTask) {
        await updateTask(editingTask.id, payload);
        message.success(t('collab.task.updated'));
      } else {
        await createTask(payload);
        message.success(t('collab.task.created'));
      }
      setModal(false);
      await refresh();
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('collab.task.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const changeStatus = async (record: OaTask, target: OaTaskStatus) => {
    try {
      await changeTaskStatus(record.id, target);
      message.success(t('collab.task.statusUpdated'));
      await refresh();
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('collab.task.statusUpdateFailed'));
    }
  };

  const removeTask = async (record: OaTask) => {
    try {
      await deleteTask(record.id);
      message.success(t('collab.task.deleted'));
      await refresh();
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('collab.task.deleteFailed'));
    }
  };

  const openComments = async (record: OaTask) => {
    setCommentTask(record);
    setCommentContent('');
    setCommentOpen(true);
    try {
      setComments(await listTaskComments(record.id));
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('collab.task.commentsLoadFailed'));
      setComments([]);
    }
  };

  const submitComment = async () => {
    if (!commentTask) {
      return;
    }
    if (!commentContent.trim()) {
      message.error(t('collab.task.commentRequired'));
      return;
    }
    try {
      await addTaskComment(commentTask.id, commentContent.trim());
      setCommentContent('');
      setComments(await listTaskComments(commentTask.id));
      message.success(t('collab.task.commentPublished'));
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('collab.task.commentPublishFailed'));
    }
  };

  const removeComment = async (commentId: number) => {
    if (!commentTask) {
      return;
    }
    try {
      await deleteTaskComment(commentTask.id, commentId);
      setComments(await listTaskComments(commentTask.id));
      message.success(t('collab.task.commentDeleted'));
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('collab.task.commentDeleteFailed'));
    }
  };

  const columns: TableProps<OaTask>['columns'] = [
    { title: t('collab.task.title'), dataIndex: 'title', key: 'title', ellipsis: true },
    {
      title: t('common.owner'),
      dataIndex: 'ownerName',
      key: 'ownerName',
      width: 110,
      render: (value?: string) => value ?? '-',
    },
    {
      title: t('common.priority'),
      dataIndex: 'priority',
      key: 'priority',
      width: 90,
      render: (value: OaTaskPriority) => {
        const meta = PRIORITY_META[value] ?? { labelKey: value as MessageKey, color: 'default' };
        return <Tag color={meta.color}>{t(meta.labelKey)}</Tag>;
      },
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (value: OaTaskStatus) => {
        const meta = TASK_STATUS_META[value] ?? { labelKey: value as MessageKey, color: 'default' };
        return <Tag color={meta.color}>{t(meta.labelKey)}</Tag>;
      },
    },
    {
      title: t('collab.task.dueDate'),
      dataIndex: 'dueDate',
      key: 'dueDate',
      width: 120,
      render: (value?: string) => value ?? '-',
    },
    {
      title: t('collab.task.source'),
      dataIndex: 'source',
      key: 'source',
      width: 90,
      render: (value: OaTaskSource) => (SOURCE_META[value] ? t(SOURCE_META[value]) : value),
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 300,
      render: (_value, record) => (
        <Space size={4}>
          <Button type="link" size="small" onClick={() => void openComments(record)}>
            {t('collab.task.comment')}
          </Button>
          {canManage && record.status !== 'DONE' && record.status !== 'CANCELLED' ? (
            <Button type="link" size="small" onClick={() => void openTask(record)}>
              {t('common.edit')}
            </Button>
          ) : null}
          {canManage && record.status === 'TODO' ? (
            <Button type="link" size="small" onClick={() => void changeStatus(record, 'DOING')}>
              {t('collab.task.start')}
            </Button>
          ) : null}
          {canManage && record.status === 'DOING' ? (
            <Button type="link" size="small" onClick={() => void changeStatus(record, 'TODO')}>
              {t('collab.task.pause')}
            </Button>
          ) : null}
          {canManage && record.status !== 'DONE' && record.status !== 'CANCELLED' ? (
            <Button type="link" size="small" onClick={() => void changeStatus(record, 'DONE')}>
              {t('collab.task.complete')}
            </Button>
          ) : null}
          {canManage && record.status !== 'DONE' && record.status !== 'CANCELLED' ? (
            <Popconfirm
              title={t('collab.task.confirmCancel')}
              onConfirm={() => void changeStatus(record, 'CANCELLED')}
            >
              <Button type="link" size="small" danger>
                {t('common.cancel')}
              </Button>
            </Popconfirm>
          ) : null}
          {canManage ? (
            <Popconfirm
              title={t('collab.task.confirmDelete')}
              onConfirm={() => void removeTask(record)}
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
    <>
      <Space direction="vertical" size="middle" style={{ width: '100%' }}>
        <Space wrap>
          <Space size={4}>
            <span>{t('collab.task.onlyMine')}</span>
            <Switch
              checked={mine}
              onChange={(checked) => {
                setMine(checked);
                setPage(1);
              }}
            />
          </Space>
          <Input
            allowClear
            placeholder={t('collab.task.title')}
            style={{ width: 200 }}
            value={keyword}
            onChange={(event) => {
              setKeyword(event.target.value);
              setPage(1);
            }}
          />
          <Select
            allowClear
            placeholder={t('common.status')}
            style={{ width: 130 }}
            value={status || undefined}
            options={Object.entries(TASK_STATUS_META).map(([value, meta]) => ({
              label: t(meta.labelKey),
              value,
            }))}
            onChange={(value) => {
              setStatus((value as OaTaskStatus) ?? '');
              setPage(1);
            }}
          />
          <Select
            allowClear
            placeholder={t('common.priority')}
            style={{ width: 120 }}
            value={priority || undefined}
            options={Object.entries(PRIORITY_META).map(([value, meta]) => ({
              label: t(meta.labelKey),
              value,
            }))}
            onChange={(value) => {
              setPriority((value as OaTaskPriority) ?? '');
              setPage(1);
            }}
          />
          <Select
            allowClear
            placeholder={t('collab.task.source')}
            style={{ width: 120 }}
            value={source || undefined}
            options={Object.entries(SOURCE_META).map(([value, labelKey]) => ({
              label: t(labelKey),
              value,
            }))}
            onChange={(value) => {
              setSource((value as OaTaskSource) ?? '');
              setPage(1);
            }}
          />
          {canManage ? (
            <Button type="primary" onClick={() => openTask(null)}>
              {t('collab.task.create')}
            </Button>
          ) : null}
          <Button onClick={() => void refresh()}>{t('common.refresh')}</Button>
        </Space>
        <Table<OaTask>
          rowKey="id"
          loading={loading}
          columns={columns}
          dataSource={tasks}
          scroll={{ x: 1200 }}
          pagination={{
            current: page,
            pageSize: 10,
            total,
            onChange: (next) => setPage(next),
          }}
        />
      </Space>
      <Modal
        open={modal}
        title={editingTask ? t('collab.task.editTitle') : t('collab.task.create')}
        width={640}
        onOk={() => void saveTask()}
        confirmLoading={saving}
        onCancel={() => setModal(false)}
        destroyOnClose
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="title"
            label={t('collab.task.title')}
            rules={[{ required: true, message: t('collab.task.titleRequired') }]}
          >
            <Input maxLength={128} />
          </Form.Item>
          <Form.Item name="description" label={t('collab.task.description')}>
            <Input.TextArea rows={4} maxLength={2000} showCount />
          </Form.Item>
          <Space size="middle" style={{ display: 'flex' }}>
            <Form.Item
              name="ownerId"
              label={t('collab.task.ownerIdLabel')}
              rules={[{ required: true, message: t('collab.validation.ownerIdRequired') }]}
              style={{ flex: 1 }}
            >
              <InputNumber style={{ width: '100%' }} min={1} precision={0} />
            </Form.Item>
            <Form.Item name="ownerName" label={t('collab.task.ownerNameLabel')} style={{ flex: 1 }}>
              <Input maxLength={64} />
            </Form.Item>
            <Form.Item name="priority" label={t('common.priority')} style={{ flex: 1 }}>
              <Select
                options={Object.entries(PRIORITY_META).map(([value, meta]) => ({
                  label: t(meta.labelKey),
                  value,
                }))}
              />
            </Form.Item>
          </Space>
          <Space size="middle" style={{ display: 'flex' }}>
            <Form.Item name="dueDate" label={t('collab.task.dueDate')} style={{ flex: 1 }}>
              <DatePicker style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="source" label={t('collab.task.source')} style={{ flex: 1 }}>
              <Select
                options={Object.entries(SOURCE_META).map(([value, labelKey]) => ({
                  label: t(labelKey),
                  value,
                }))}
              />
            </Form.Item>
            <Form.Item name="sourceId" label={t('collab.task.sourceId')} style={{ flex: 1 }}>
              <InputNumber style={{ width: '100%' }} min={1} precision={0} />
            </Form.Item>
          </Space>
        </Form>
      </Modal>
      <Drawer
        open={commentOpen}
        width={520}
        title={
          commentTask
            ? t('collab.task.commentsOf', { title: commentTask.title })
            : t('collab.task.commentsTitle')
        }
        onClose={() => setCommentOpen(false)}
      >
        <Space direction="vertical" size="middle" style={{ width: '100%' }}>
          {canComment ? (
            <Space.Compact style={{ width: '100%' }}>
              <Input
                value={commentContent}
                maxLength={500}
                placeholder={t('collab.task.commentPlaceholder')}
                onChange={(event) => setCommentContent(event.target.value)}
                onPressEnter={() => void submitComment()}
              />
              <Button type="primary" onClick={() => void submitComment()}>
                {t('collab.publish')}
              </Button>
            </Space.Compact>
          ) : null}
          <List<OaTaskComment>
            dataSource={comments}
            locale={{ emptyText: t('collab.task.noComments') }}
            renderItem={(item) => (
              <List.Item
                actions={
                  canComment
                    ? [
                        <Button
                          key="delete"
                          type="link"
                          size="small"
                          danger
                          onClick={() => void removeComment(item.id)}
                        >
                          {t('common.delete')}
                        </Button>,
                      ]
                    : undefined
                }
              >
                <List.Item.Meta
                  title={`${item.userName ?? item.userId ?? '-'} · ${timeText(item.createTime)}`}
                  description={item.content}
                />
              </List.Item>
            )}
          />
        </Space>
      </Drawer>
    </>
  );
}
