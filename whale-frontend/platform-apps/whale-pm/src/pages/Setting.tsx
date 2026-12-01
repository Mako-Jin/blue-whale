// 项目设置：成员、状态配置与流转配置

import { useCallback, useEffect, useState } from 'react';
import {
  App,
  Button,
  Card,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Switch,
  Table,
  Tabs,
  Tag,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  memberApi,
  workflowApi,
  type ProjectMember,
  type Status,
  type Transition,
} from '../api/pm';
import { useI18n } from '../i18n';
import { categoryOptions, hasPermission, roleOptions, statusColor } from '../utils';
import { useWorkspace } from '../workspace-context';

export default function Setting() {
  const { t } = useI18n();
  const { project } = useWorkspace();
  const { message } = App.useApp();
  const [members, setMembers] = useState<ProjectMember[]>([]);
  const [statuses, setStatuses] = useState<Status[]>([]);
  const [transitions, setTransitions] = useState<Transition[]>([]);
  const [memberForm] = Form.useForm();
  const [statusForm] = Form.useForm();
  const [transitionForm] = Form.useForm();
  const [memberModalOpen, setMemberModalOpen] = useState(false);
  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [transitionModalOpen, setTransitionModalOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      const [memberList, statusList, transitionList] = await Promise.all([
        memberApi.list(project.id),
        workflowApi.statuses(project.id),
        workflowApi.transitions(project.id),
      ]);
      setMembers(memberList);
      setStatuses(statusList);
      setTransitions(transitionList);
    } catch (error) {
      message.error((error as Error).message);
    }
  }, [project.id, message]);

  useEffect(() => {
    void load();
  }, [load]);

  const addMember = async () => {
    const values = await memberForm.validateFields();
    try {
      await memberApi.add(project.id, {
        userId: Number(values.userId),
        projectRole: values.projectRole,
      });
      message.success(t('runtime.memberAdded'));
      setMemberModalOpen(false);
      await load();
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const changeRole = async (member: ProjectMember, projectRole: string) => {
    try {
      await memberApi.updateRole(member.id, projectRole);
      message.success(t('runtime.roleUpdated'));
      await load();
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const removeMember = async (member: ProjectMember) => {
    try {
      await memberApi.remove(member.id);
      message.success(t('runtime.memberRemoved'));
      await load();
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const addStatus = async () => {
    const values = await statusForm.validateFields();
    try {
      await workflowApi.addStatus(project.id, values);
      message.success(t('runtime.statusAdded'));
      setStatusModalOpen(false);
      await load();
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const removeStatus = async (status: Status) => {
    try {
      await workflowApi.removeStatus(status.id);
      message.success(t('runtime.statusDeleted'));
      await load();
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const addTransition = async () => {
    const values = await transitionForm.validateFields();
    try {
      await workflowApi.addTransition(project.id, {
        fromStatusId: values.fromStatusId,
        toStatusId: values.toStatusId,
        name: values.name,
      });
      message.success(t('runtime.transitionAdded'));
      setTransitionModalOpen(false);
      await load();
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const removeTransition = async (transition: Transition) => {
    try {
      await workflowApi.removeTransition(transition.id);
      message.success(t('runtime.transitionDeleted'));
      await load();
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const memberColumns: ColumnsType<ProjectMember> = [
    { title: t('common.userId'), dataIndex: 'userId', width: 120 },
    {
      title: t('setting.projectRole'),
      dataIndex: 'projectRole',
      width: 180,
      render: (value: string, record) =>
        hasPermission('sys:pm:member:edit') ? (
          <Select
            size="small"
            value={value}
            options={roleOptions()}
            style={{ width: 120 }}
            onChange={(role) => void changeRole(record, role)}
          />
        ) : (
          <Tag>{value}</Tag>
        ),
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 100,
      render: (_, record) =>
        hasPermission('sys:pm:member:delete') && (
          <Popconfirm
            title={t('setting.removeMemberConfirm')}
            onConfirm={() => void removeMember(record)}
          >
            <Button type="link" size="small" danger>
              {t('common.remove')}
            </Button>
          </Popconfirm>
        ),
    },
  ];

  const statusColumns: ColumnsType<Status> = [
    { title: t('common.code'), dataIndex: 'code', width: 140 },
    { title: t('common.name'), dataIndex: 'name', width: 140 },
    {
      title: t('common.category'),
      dataIndex: 'category',
      width: 120,
      render: (value: string) => <Tag color={statusColor(value)}>{value}</Tag>,
    },
    {
      title: t('common.default'),
      dataIndex: 'isDefault',
      width: 80,
      render: (value?: boolean) => (value ? <Tag color="blue">{t('common.yes')}</Tag> : '-'),
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 100,
      render: (_, record) =>
        hasPermission('sys:pm:status:delete') &&
        !record.isDefault && (
          <Popconfirm
            title={t('setting.deleteStatusConfirm')}
            onConfirm={() => void removeStatus(record)}
          >
            <Button type="link" size="small" danger>
              {t('common.delete')}
            </Button>
          </Popconfirm>
        ),
    },
  ];

  const statusName = (id: string) => statuses.find((status) => status.id === id)?.name ?? id;

  const transitionColumns: ColumnsType<Transition> = [
    { title: t('setting.action'), dataIndex: 'name', width: 140 },
    {
      title: t('setting.fromStatus'),
      dataIndex: 'fromStatusId',
      width: 140,
      render: (value: string) => statusName(value),
    },
    {
      title: t('setting.toStatus'),
      dataIndex: 'toStatusId',
      width: 140,
      render: (value: string) => statusName(value),
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 100,
      render: (_, record) =>
        hasPermission('sys:pm:transition:delete') && (
          <Popconfirm
            title={t('setting.deleteTransitionConfirm')}
            onConfirm={() => void removeTransition(record)}
          >
            <Button type="link" size="small" danger>
              {t('common.delete')}
            </Button>
          </Popconfirm>
        ),
    },
  ];

  return (
    <Card>
      <Tabs
        items={[
          {
            key: 'member',
            label: t('setting.tabMembers'),
            children: (
              <div>
                {hasPermission('sys:pm:member:add') && (
                  <Button
                    type="primary"
                    style={{ marginBottom: 12 }}
                    onClick={() => {
                      memberForm.resetFields();
                      memberForm.setFieldsValue({ projectRole: 'MEMBER' });
                      setMemberModalOpen(true);
                    }}
                  >
                    {t('setting.addMember')}
                  </Button>
                )}
                <Table
                  rowKey="id"
                  size="small"
                  columns={memberColumns}
                  dataSource={members}
                  pagination={false}
                />
              </div>
            ),
          },
          {
            key: 'status',
            label: t('common.status'),
            children: (
              <div>
                {hasPermission('sys:pm:status:add') && (
                  <Button
                    type="primary"
                    style={{ marginBottom: 12 }}
                    onClick={() => {
                      statusForm.resetFields();
                      statusForm.setFieldsValue({ category: 'TODO', sortNo: statuses.length + 1 });
                      setStatusModalOpen(true);
                    }}
                  >
                    {t('setting.addStatus')}
                  </Button>
                )}
                <Table
                  rowKey="id"
                  size="small"
                  columns={statusColumns}
                  dataSource={statuses}
                  pagination={false}
                />
              </div>
            ),
          },
          {
            key: 'transition',
            label: t('setting.tabTransitions'),
            children: (
              <div>
                {hasPermission('sys:pm:transition:add') && (
                  <Button
                    type="primary"
                    style={{ marginBottom: 12 }}
                    onClick={() => {
                      transitionForm.resetFields();
                      setTransitionModalOpen(true);
                    }}
                  >
                    {t('setting.addTransition')}
                  </Button>
                )}
                <Table
                  rowKey="id"
                  size="small"
                  columns={transitionColumns}
                  dataSource={transitions}
                  pagination={false}
                />
              </div>
            ),
          },
        ]}
      />

      <Modal
        open={memberModalOpen}
        title={t('setting.addMember')}
        onCancel={() => setMemberModalOpen(false)}
        onOk={() => void addMember()}
        okText={t('common.add')}
        cancelText={t('common.cancel')}
      >
        <Form form={memberForm} layout="vertical">
          <Form.Item
            name="userId"
            label={t('common.userId')}
            rules={[{ required: true, message: t('setting.userIdRequired') }]}
          >
            <Input placeholder={t('common.numericUserId')} />
          </Form.Item>
          <Form.Item
            name="projectRole"
            label={t('setting.projectRole')}
            rules={[{ required: true }]}
          >
            <Select options={roleOptions()} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        open={statusModalOpen}
        title={t('setting.addStatus')}
        onCancel={() => setStatusModalOpen(false)}
        onOk={() => void addStatus()}
        okText={t('common.save')}
        cancelText={t('common.cancel')}
      >
        <Form form={statusForm} layout="vertical">
          <Form.Item
            name="code"
            label={t('setting.statusCode')}
            rules={[{ required: true, message: t('setting.statusCodeRequired') }]}
          >
            <Input placeholder={t('setting.statusCodePlaceholder')} />
          </Form.Item>
          <Form.Item
            name="name"
            label={t('setting.statusName')}
            rules={[{ required: true, message: t('setting.statusNameRequired') }]}
          >
            <Input />
          </Form.Item>
          <Form.Item name="category" label={t('common.category')} rules={[{ required: true }]}>
            <Select options={categoryOptions()} />
          </Form.Item>
          <Form.Item name="isDefault" label={t('setting.isDefault')} valuePropName="checked">
            <Switch />
          </Form.Item>
          <Form.Item name="sortNo" label={t('common.sortNo')}>
            <InputNumber min={1} style={{ width: '100%' }} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        open={transitionModalOpen}
        title={t('setting.addTransition')}
        onCancel={() => setTransitionModalOpen(false)}
        onOk={() => void addTransition()}
        okText={t('common.save')}
        cancelText={t('common.cancel')}
      >
        <Form form={transitionForm} layout="vertical">
          <Form.Item
            name="fromStatusId"
            label={t('setting.fromStatus')}
            rules={[{ required: true }]}
          >
            <Select
              options={statuses.map((status) => ({ value: status.id, label: status.name }))}
            />
          </Form.Item>
          <Form.Item name="toStatusId" label={t('setting.toStatus')} rules={[{ required: true }]}>
            <Select
              options={statuses.map((status) => ({ value: status.id, label: status.name }))}
            />
          </Form.Item>
          <Form.Item
            name="name"
            label={t('setting.actionName')}
            rules={[{ required: true, message: t('setting.actionNameRequired') }]}
          >
            <Input placeholder={t('setting.actionNamePlaceholder')} />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}
