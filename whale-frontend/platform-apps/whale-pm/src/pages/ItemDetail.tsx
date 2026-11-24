// 工作项详情：字段、状态流转、评论、动态、附件与关联

import { useCallback, useEffect, useState } from 'react';
import {
  App,
  Button,
  Card,
  Descriptions,
  Form,
  Input,
  List,
  Modal,
  Select,
  Space,
  Spin,
  Table,
  Tabs,
  Tag,
  Typography,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { Link, useParams } from 'react-router-dom';
import {
  itemApi,
  workflowApi,
  type Activity,
  type Attachment,
  type Comment,
  type Status,
  type Transition,
  type WorkItem,
  type WorkItemLink,
} from '../api/pm';
import { useI18n } from '../i18n';
import {
  formatDate,
  formatTime,
  hasPermission,
  linkTypeOptions,
  priorityColor,
  priorityLabel,
  statusColor,
  typeLabel,
} from '../utils';

export default function ItemDetail() {
  const { t } = useI18n();
  const { projectId = '', itemId = '' } = useParams();
  const { message } = App.useApp();
  const [item, setItem] = useState<WorkItem | null>(null);
  const [statuses, setStatuses] = useState<Status[]>([]);
  const [transitions, setTransitions] = useState<Transition[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [comments, setComments] = useState<Comment[]>([]);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [links, setLinks] = useState<WorkItemLink[]>([]);
  const [loading, setLoading] = useState(true);
  const [commentText, setCommentText] = useState('');
  const [transitionModalOpen, setTransitionModalOpen] = useState(false);
  const [attachmentModalOpen, setAttachmentModalOpen] = useState(false);
  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [transitionForm] = Form.useForm();
  const [attachmentForm] = Form.useForm();
  const [linkForm] = Form.useForm();

  const load = useCallback(async () => {
    if (!itemId) {
      return;
    }
    setLoading(true);
    try {
      const [
        detail,
        statusList,
        transitionList,
        activityList,
        commentList,
        attachmentList,
        linkList,
      ] = await Promise.all([
        itemApi.detail(itemId),
        workflowApi.statuses(projectId),
        workflowApi.transitions(projectId),
        itemApi.activities(itemId),
        itemApi.comments(itemId),
        itemApi.attachments(itemId),
        itemApi.links(itemId),
      ]);
      setItem(detail);
      setStatuses(statusList);
      setTransitions(transitionList);
      setActivities(activityList);
      setComments(commentList);
      setAttachments(attachmentList);
      setLinks(linkList);
    } catch (error) {
      message.error((error as Error).message);
    } finally {
      setLoading(false);
    }
  }, [itemId, projectId, message]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleTransition = async () => {
    if (!item) {
      return;
    }
    const values = await transitionForm.validateFields();
    try {
      await itemApi.transition(item.id, {
        targetStatusId: values.targetStatusId,
        comment: values.comment,
      });
      message.success(t('runtime.statusTransitioned'));
      setTransitionModalOpen(false);
      await load();
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const submitComment = async () => {
    if (!item || !commentText.trim()) {
      return;
    }
    try {
      await itemApi.addComment(item.id, { content: commentText.trim() });
      setCommentText('');
      message.success(t('runtime.commentPublished'));
      await load();
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const removeComment = async (comment: Comment) => {
    try {
      await itemApi.removeComment(comment.id);
      message.success(t('runtime.commentDeleted'));
      await load();
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const addAttachment = async () => {
    if (!item) {
      return;
    }
    const values = await attachmentForm.validateFields();
    try {
      await itemApi.addAttachment(item.id, {
        fileId: Number(values.fileId),
        fileName: values.fileName,
      });
      message.success(t('runtime.attachmentRegistered'));
      setAttachmentModalOpen(false);
      await load();
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const removeAttachment = async (attachment: Attachment) => {
    try {
      await itemApi.removeAttachment(attachment.id);
      message.success(t('runtime.attachmentDetached'));
      await load();
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const addLink = async () => {
    if (!item) {
      return;
    }
    const values = await linkForm.validateFields();
    try {
      await itemApi.addLink(item.id, {
        targetItemId: Number(values.targetItemId),
        linkType: values.linkType,
      });
      message.success(t('runtime.linkAdded'));
      setLinkModalOpen(false);
      await load();
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const removeLink = async (link: WorkItemLink) => {
    try {
      await itemApi.removeLink(link.id);
      message.success(t('runtime.linkDeleted'));
      await load();
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const targetOptions = () => {
    if (!item) {
      return [];
    }
    const allowed = transitions.filter((transition) => transition.fromStatusId === item.statusId);
    const source = allowed.length
      ? statuses.filter((status) =>
          allowed.some((transition) => transition.toStatusId === status.id),
        )
      : statuses.filter((status) => status.id !== item.statusId);
    return source.map((status) => ({ value: status.id, label: status.name }));
  };

  const attachmentColumns: ColumnsType<Attachment> = [
    { title: t('item.fileName'), dataIndex: 'fileName' },
    { title: t('item.fileId'), dataIndex: 'fileId', width: 140 },
    {
      title: t('item.uploader'),
      dataIndex: 'uploaderId',
      width: 120,
      render: (value?: string) => value ?? '-',
    },
    { title: t('common.time'), dataIndex: 'createTime', width: 170, render: formatTime },
    {
      title: t('common.actions'),
      key: 'action',
      width: 100,
      render: (_, record) =>
        hasPermission('sys:pm:attachment:edit') && (
          <Button type="link" size="small" danger onClick={() => void removeAttachment(record)}>
            {t('item.detach')}
          </Button>
        ),
    },
  ];

  const linkColumns: ColumnsType<WorkItemLink> = [
    { title: t('item.linkType'), dataIndex: 'linkType', width: 140 },
    {
      title: t('item.targetKey'),
      dataIndex: 'targetKey',
      width: 140,
      render: (value?: string) => value ?? '-',
    },
    {
      title: t('item.targetTitle'),
      dataIndex: 'targetTitle',
      render: (value?: string) => value ?? '-',
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 100,
      render: (_, record) =>
        hasPermission('sys:pm:link:edit') && (
          <Button type="link" size="small" danger onClick={() => void removeLink(record)}>
            {t('common.delete')}
          </Button>
        ),
    },
  ];

  if (loading && !item) {
    return (
      <div style={{ padding: 48, textAlign: 'center' }}>
        <Spin />
      </div>
    );
  }

  return (
    <div style={{ padding: 24 }}>
      <Space style={{ marginBottom: 16 }} wrap>
        <Link to={`/project/${projectId}/backlog`}>{t('item.backToBacklog')}</Link>
        {item && (
          <>
            <Typography.Title level={5} style={{ margin: 0 }}>
              {item.key} · {item.title}
            </Typography.Title>
            <Tag>{typeLabel(item.type)}</Tag>
            <Tag color={statusColor(item.statusCategory)}>{item.statusName}</Tag>
            <Tag color={priorityColor(item.priority)}>{priorityLabel(item.priority)}</Tag>
            {hasPermission('sys:pm:item:transition') && (
              <Button
                onClick={() => {
                  transitionForm.resetFields();
                  setTransitionModalOpen(true);
                }}
              >
                {t('item.statusTransition')}
              </Button>
            )}
          </>
        )}
      </Space>

      {item && (
        <Card size="small" style={{ marginBottom: 16 }}>
          <Descriptions column={4} size="small">
            <Descriptions.Item label={t('common.description')} span={4}>
              {item.description ?? '-'}
            </Descriptions.Item>
            <Descriptions.Item label={t('common.assignee')}>
              {item.assigneeId ?? '-'}
            </Descriptions.Item>
            <Descriptions.Item label={t('item.reporter')}>
              {item.reporterId ?? '-'}
            </Descriptions.Item>
            <Descriptions.Item label={t('common.storyPoints')}>
              {item.storyPoints ?? '-'}
            </Descriptions.Item>
            <Descriptions.Item label={t('common.dueDate')}>
              {formatDate(item.dueDate)}
            </Descriptions.Item>
            <Descriptions.Item label={t('common.sprint')}>
              {item.sprintId ?? t('item.sprintPlaceholder')}
            </Descriptions.Item>
            <Descriptions.Item label={t('item.parent')}>{item.parentId ?? '-'}</Descriptions.Item>
            <Descriptions.Item label={t('common.createTime')}>
              {formatTime(item.createTime)}
            </Descriptions.Item>
            <Descriptions.Item label={t('common.updateTime')}>
              {formatTime(item.updateTime)}
            </Descriptions.Item>
          </Descriptions>
        </Card>
      )}

      <Tabs
        items={[
          {
            key: 'comment',
            label: t('item.tabComments', { count: comments.length }),
            children: (
              <div>
                <Space.Compact style={{ width: '100%', marginBottom: 12 }}>
                  <Input
                    placeholder={t('item.commentPlaceholder')}
                    value={commentText}
                    onChange={(event) => setCommentText(event.target.value)}
                    onPressEnter={() => void submitComment()}
                  />
                  <Button type="primary" onClick={() => void submitComment()}>
                    {t('item.publish')}
                  </Button>
                </Space.Compact>
                <List
                  size="small"
                  dataSource={comments}
                  locale={{ emptyText: t('common.noComments') }}
                  renderItem={(comment) => (
                    <List.Item
                      actions={
                        hasPermission('sys:pm:comment:delete')
                          ? [
                              <Button
                                key="remove"
                                type="link"
                                size="small"
                                danger
                                onClick={() => void removeComment(comment)}
                              >
                                {t('common.delete')}
                              </Button>,
                            ]
                          : []
                      }
                    >
                      <Space direction="vertical" size={2}>
                        <Typography.Text type="secondary">
                          {comment.authorId ?? '-'} · {formatTime(comment.createTime)}
                        </Typography.Text>
                        <Typography.Text>{comment.content}</Typography.Text>
                      </Space>
                    </List.Item>
                  )}
                />
              </div>
            ),
          },
          {
            key: 'activity',
            label: t('item.tabActivities', { count: activities.length }),
            children: (
              <List
                size="small"
                dataSource={activities}
                locale={{ emptyText: t('common.noActivity') }}
                renderItem={(activity) => (
                  <List.Item>
                    <Typography.Text type="secondary" style={{ marginRight: 8 }}>
                      {formatTime(activity.createTime)}
                    </Typography.Text>
                    <Tag>{activity.action}</Tag>
                    {activity.field
                      ? `${activity.field}: ${activity.oldValue ?? '-'} → ${activity.newValue ?? '-'}`
                      : activity.newValue}
                  </List.Item>
                )}
              />
            ),
          },
          {
            key: 'attachment',
            label: t('item.tabAttachments', { count: attachments.length }),
            children: (
              <div>
                {hasPermission('sys:pm:attachment:edit') && (
                  <Button
                    type="primary"
                    style={{ marginBottom: 12 }}
                    onClick={() => {
                      attachmentForm.resetFields();
                      setAttachmentModalOpen(true);
                    }}
                  >
                    {t('item.registerAttachment')}
                  </Button>
                )}
                <Table
                  rowKey="id"
                  size="small"
                  columns={attachmentColumns}
                  dataSource={attachments}
                  pagination={false}
                />
              </div>
            ),
          },
          {
            key: 'link',
            label: t('item.tabLinks', { count: links.length }),
            children: (
              <div>
                {hasPermission('sys:pm:link:edit') && (
                  <Button
                    type="primary"
                    style={{ marginBottom: 12 }}
                    onClick={() => {
                      linkForm.resetFields();
                      linkForm.setFieldsValue({ linkType: 'RELATES' });
                      setLinkModalOpen(true);
                    }}
                  >
                    {t('item.addLink')}
                  </Button>
                )}
                <Table
                  rowKey="id"
                  size="small"
                  columns={linkColumns}
                  dataSource={links}
                  pagination={false}
                />
              </div>
            ),
          },
        ]}
      />

      <Modal
        open={transitionModalOpen}
        title={t('item.statusTransition')}
        onCancel={() => setTransitionModalOpen(false)}
        onOk={() => void handleTransition()}
        okText={t('common.submit')}
        cancelText={t('common.cancel')}
      >
        <Form form={transitionForm} layout="vertical">
          <Form.Item
            name="targetStatusId"
            label={t('item.targetStatus')}
            rules={[{ required: true, message: t('item.targetStatusRequired') }]}
          >
            <Select options={targetOptions()} />
          </Form.Item>
          <Form.Item name="comment" label={t('item.remark')}>
            <Input.TextArea rows={3} maxLength={512} showCount />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        open={attachmentModalOpen}
        title={t('item.registerAttachment')}
        onCancel={() => setAttachmentModalOpen(false)}
        onOk={() => void addAttachment()}
        okText={t('item.registerOk')}
        cancelText={t('common.cancel')}
      >
        <Form form={attachmentForm} layout="vertical">
          <Form.Item
            name="fileId"
            label={t('item.fileId')}
            rules={[{ required: true, message: t('item.fileIdRequired') }]}
          >
            <Input placeholder={t('item.fileIdPlaceholder')} />
          </Form.Item>
          <Form.Item
            name="fileName"
            label={t('item.fileName')}
            rules={[{ required: true, message: t('item.fileNameRequired') }]}
          >
            <Input />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        open={linkModalOpen}
        title={t('item.addLink')}
        onCancel={() => setLinkModalOpen(false)}
        onOk={() => void addLink()}
        okText={t('common.add')}
        cancelText={t('common.cancel')}
      >
        <Form form={linkForm} layout="vertical">
          <Form.Item
            name="targetItemId"
            label={t('item.targetItemId')}
            rules={[{ required: true, message: t('item.targetItemRequired') }]}
          >
            <Input placeholder={t('item.targetItemPlaceholder')} />
          </Form.Item>
          <Form.Item name="linkType" label={t('item.linkType')} rules={[{ required: true }]}>
            <Select options={linkTypeOptions()} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
