// 我的待办：antd Table 展示待办分页结果（任务名 / 流程实例 / 节点 / 创建时间 / 操作）
// 「去处理」打开审批抽屉，可填写意见后同意 / 驳回（POST /workflow/v1/task/{id}/approve|reject）
import { useCallback, useEffect, useState } from 'react';
import { App, Button, Descriptions, Drawer, Input, Space, Table, Tag } from 'antd';
import type { TableProps } from 'antd';
import { getCurrentUser } from '../api/client';
import { approveTask, pageMyTaskPage, rejectTask, type WorkflowTask } from '../api/workflow';
import { useI18n } from '../i18n';
import { tt } from '../i18n/t';
import type { MessageKey } from '../i18n/messages';

/** 任务状态文案：存词条键，渲染时按当前语言取（模块级中文常量切语言后不会变） */
const STATUS_TEXT_KEY: Record<number, MessageKey> = {
  0: 'todo.status.pending',
  1: 'todo.status.approved',
  2: 'todo.status.rejected',
  3: 'todo.status.cancelled',
};

/** 任务状态颜色 */
const STATUS_COLOR: Record<number, string> = {
  0: 'processing',
  1: 'success',
  2: 'error',
  3: 'default',
};

export default function Todo() {
  const { message } = App.useApp();
  const { t } = useI18n();
  const [data, setData] = useState<WorkflowTask[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeTask, setActiveTask] = useState<WorkflowTask | null>(null);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageMyTaskPage({
        pageSize: 50,
        status: 0,
        assignee: getCurrentUser()?.username,
      });
      setData(page.records);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  /** 打开审批抽屉并清空上次意见 */
  const openTask = (task: WorkflowTask) => {
    setActiveTask(task);
    setComment(task.comment ?? '');
  };

  /** 提交审批：同意 / 驳回后关闭抽屉并刷新列表 */
  const submit = async (action: 'approve' | 'reject') => {
    if (!activeTask) {
      return;
    }
    setSubmitting(true);
    try {
      if (action === 'approve') {
        await approveTask(activeTask.id, comment);
      } else {
        await rejectTask(activeTask.id, comment);
      }
      message.success(tt(action === 'approve' ? 'todo.msg.approved' : 'todo.msg.rejected'));
      setActiveTask(null);
      await load();
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('todo.msg.submitFailed'));
    } finally {
      setSubmitting(false);
    }
  };

  const columns: TableProps<WorkflowTask>['columns'] = [
    { title: t('todo.col.nodeName'), dataIndex: 'nodeName', key: 'nodeName' },
    { title: t('todo.col.instance'), dataIndex: 'instanceId', key: 'instanceId' },
    { title: t('todo.col.nodeKey'), dataIndex: 'nodeKey', key: 'nodeKey' },
    {
      title: t('todo.col.status'),
      dataIndex: 'status',
      key: 'status',
      render: (value: number) => (
        <Tag color={STATUS_COLOR[value] || 'default'}>
          {STATUS_TEXT_KEY[value] ? t(STATUS_TEXT_KEY[value]) : value}
        </Tag>
      ),
    },
    { title: t('todo.col.createTime'), dataIndex: 'createTime', key: 'createTime' },
    {
      title: t('todo.col.action'),
      key: 'action',
      width: 120,
      render: (_value, record) => (
        <Button type="link" disabled={record.status !== 0} onClick={() => openTask(record)}>
          {t('todo.action.handle')}
        </Button>
      ),
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Button onClick={() => void load()}>{t('todo.refresh')}</Button>
      <Table<WorkflowTask> rowKey="id" loading={loading} columns={columns} dataSource={data} />

      <Drawer
        title={t('todo.drawer.title')}
        width={520}
        open={activeTask !== null}
        onClose={() => setActiveTask(null)}
        extra={
          <Space>
            <Button onClick={() => setActiveTask(null)}>{t('common.cancel')}</Button>
            <Button danger loading={submitting} onClick={() => void submit('reject')}>
              {t('todo.reject')}
            </Button>
            <Button type="primary" loading={submitting} onClick={() => void submit('approve')}>
              {t('todo.approve')}
            </Button>
          </Space>
        }
      >
        {activeTask && (
          <Space direction="vertical" size="middle" style={{ width: '100%' }}>
            <Descriptions column={1} size="small" bordered>
              <Descriptions.Item label={t('todo.col.nodeName')}>
                {activeTask.nodeName}
              </Descriptions.Item>
              <Descriptions.Item label={t('todo.col.instance')}>
                {activeTask.instanceId}
              </Descriptions.Item>
              <Descriptions.Item label={t('todo.field.nodeKey')}>
                {activeTask.nodeKey}
              </Descriptions.Item>
              <Descriptions.Item label={t('todo.field.assignee')}>
                {activeTask.assignee ?? '-'}
              </Descriptions.Item>
              <Descriptions.Item label={t('todo.col.createTime')}>
                {activeTask.createTime}
              </Descriptions.Item>
            </Descriptions>
            <Input.TextArea
              rows={4}
              value={comment}
              placeholder={t('todo.comment.placeholder')}
              onChange={(event) => setComment(event.target.value)}
            />
          </Space>
        )}
      </Drawer>
    </Space>
  );
}
