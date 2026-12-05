// 角色组管理抽屉：组维护 + 组内角色多选（三员角色不可加入）

import { useCallback, useEffect, useState } from 'react';
import {
  App,
  Button,
  Drawer,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
} from 'antd';
import { usePermission } from '@bluewhale/whale-ui';
import { useI18n } from '../../i18n';
import {
  assignRoleGroupRoles,
  createRoleGroup,
  deleteRoleGroup,
  getRoleGroupRoleIds,
  listRoleGroups,
  pageRoles,
  updateRoleGroup,
  type RoleGroupVO,
  type RoleVO,
} from '../../api/role';

interface RoleGroupManagerProps {
  open: boolean;
  onClose: () => void;
}

interface GroupFormValues {
  groupCode: string;
  groupName: string;
  description?: string;
  sortNo?: number;
  status?: number;
}

export default function RoleGroupManager({ open, onClose }: RoleGroupManagerProps) {
  const { message } = App.useApp();
  const { t } = useI18n();
  const { has } = usePermission();
  const canAdd = has('sys:role:add');
  const canEdit = has('sys:role:edit');
  const canDelete = has('sys:role:delete');
  const canAssign = has('sys:role:assign');
  const [form] = Form.useForm<GroupFormValues>();
  const [groups, setGroups] = useState<RoleGroupVO[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<RoleGroupVO | null>(null);
  const [memberOpen, setMemberOpen] = useState(false);
  const [memberGroup, setMemberGroup] = useState<RoleGroupVO | null>(null);
  const [memberIds, setMemberIds] = useState<string[]>([]);
  const [memberSaving, setMemberSaving] = useState(false);
  const [allRoles, setAllRoles] = useState<RoleVO[]>([]);

  const loadGroups = useCallback(async () => {
    setLoading(true);
    try {
      setGroups(await listRoleGroups());
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('role.group.msg.loadFailed'));
    } finally {
      setLoading(false);
    }
  }, [message, t]);

  useEffect(() => {
    if (open) {
      void loadGroups();
    }
  }, [open, loadGroups]);

  /** 懒加载全部角色（一次 500 条，管理端角色规模远小于该上限） */
  const loadRoles = useCallback(async () => {
    if (allRoles.length > 0) {
      return;
    }
    try {
      const page = await pageRoles({ current: 1, size: 500 });
      setAllRoles(page.records ?? []);
    } catch {
      // 成员选择加载失败不影响组列表
    }
  }, [allRoles.length]);

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({ sortNo: 0, status: 1 });
    setFormOpen(true);
  };

  const openEdit = (group: RoleGroupVO) => {
    setEditing(group);
    form.setFieldsValue({
      groupCode: group.groupCode,
      groupName: group.groupName,
      description: group.description,
      sortNo: group.sortNo ?? 0,
      status: group.status ?? 1,
    });
    setFormOpen(true);
  };

  const submitForm = async () => {
    const values = await form.validateFields();
    setSaving(true);
    try {
      if (editing) {
        await updateRoleGroup(editing.id, {
          groupName: values.groupName,
          description: values.description,
          sortNo: values.sortNo,
          status: values.status,
        });
        message.success(t('role.group.msg.updated'));
      } else {
        await createRoleGroup(values);
        message.success(t('role.group.msg.created'));
      }
      setFormOpen(false);
      await loadGroups();
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('role.group.msg.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const openMembers = (group: RoleGroupVO) => {
    setMemberGroup(group);
    setMemberIds([]);
    setMemberOpen(true);
    void loadRoles();
    void getRoleGroupRoleIds(group.id)
      .then((ids) => setMemberIds(ids ?? []))
      .catch(() => setMemberIds([]));
  };

  const saveMembers = async () => {
    if (!memberGroup) {
      return;
    }
    setMemberSaving(true);
    try {
      await assignRoleGroupRoles(memberGroup.id, memberIds);
      message.success(t('role.group.msg.membersSaved'));
      setMemberOpen(false);
      await loadGroups();
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('role.group.msg.saveFailed'));
    } finally {
      setMemberSaving(false);
    }
  };

  const removeGroup = async (group: RoleGroupVO) => {
    try {
      await deleteRoleGroup(group.id);
      message.success(t('role.group.msg.deleted'));
      await loadGroups();
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('role.group.msg.deleteFailed'));
    }
  };

  const roleOptions = allRoles.map((role) => ({
    label: `${role.roleName} (${role.roleCode})`,
    value: role.id,
    disabled: role.threeAdmin,
  }));

  return (
    <>
      <Drawer
        open={open}
        onClose={onClose}
        width={720}
        title={t('role.group.title')}
        extra={
          canAdd ? (
            <Button type="primary" onClick={openCreate}>
              {t('role.group.create')}
            </Button>
          ) : null
        }
      >
        <Table<RoleGroupVO>
          rowKey="id"
          size="small"
          loading={loading}
          dataSource={groups}
          pagination={false}
          columns={[
            { title: t('role.group.col.code'), dataIndex: 'groupCode', width: 140 },
            { title: t('role.group.col.name'), dataIndex: 'groupName', width: 160 },
            { title: t('role.group.col.description'), dataIndex: 'description', ellipsis: true },
            {
              title: t('role.group.col.roleCount'),
              dataIndex: 'roleCount',
              width: 90,
            },
            {
              title: t('role.group.col.status'),
              dataIndex: 'status',
              width: 90,
              render: (status: number) =>
                status === 1 ? (
                  <Tag color="green">{t('role.status.enabled')}</Tag>
                ) : (
                  <Tag>{t('role.status.disabled')}</Tag>
                ),
            },
            {
              title: t('role.group.col.action'),
              key: 'action',
              width: 200,
              render: (_value, record) => (
                <Space size={4}>
                  {canAssign && (
                    <Button type="link" size="small" onClick={() => openMembers(record)}>
                      {t('role.group.members')}
                    </Button>
                  )}
                  {canEdit && (
                    <Button type="link" size="small" onClick={() => openEdit(record)}>
                      {t('role.action.edit')}
                    </Button>
                  )}
                  {canDelete && (
                    <Popconfirm
                      title={t('role.group.deleteConfirm')}
                      onConfirm={() => void removeGroup(record)}
                    >
                      <Button type="link" size="small" danger>
                        {t('role.action.delete')}
                      </Button>
                    </Popconfirm>
                  )}
                </Space>
              ),
            },
          ]}
        />
      </Drawer>

      <Modal
        open={formOpen}
        title={editing ? t('role.group.edit', { name: editing.groupName }) : t('role.group.create')}
        onCancel={() => setFormOpen(false)}
        onOk={() => void submitForm()}
        confirmLoading={saving}
        okText={t('role.group.save')}
        cancelText={t('role.group.cancel')}
        destroyOnClose
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="groupCode"
            label={t('role.group.form.code')}
            rules={[{ required: true, message: t('role.group.form.codeRequired') }]}
          >
            <Input disabled={Boolean(editing)} maxLength={64} />
          </Form.Item>
          <Form.Item
            name="groupName"
            label={t('role.group.form.name')}
            rules={[{ required: true, message: t('role.group.form.nameRequired') }]}
          >
            <Input maxLength={128} />
          </Form.Item>
          <Form.Item name="description" label={t('role.group.col.description')}>
            <Input.TextArea rows={2} maxLength={512} />
          </Form.Item>
          <Space size={16}>
            <Form.Item name="sortNo" label={t('role.group.form.sort')} style={{ marginBottom: 0 }}>
              <InputNumber min={0} precision={0} />
            </Form.Item>
            <Form.Item
              name="status"
              label={t('role.group.form.status')}
              style={{ marginBottom: 0 }}
            >
              <Select
                style={{ width: 140 }}
                options={[
                  { label: t('role.status.enabled'), value: 1 },
                  { label: t('role.status.disabled'), value: 0 },
                ]}
              />
            </Form.Item>
          </Space>
        </Form>
      </Modal>

      <Modal
        open={memberOpen}
        title={
          memberGroup
            ? t('role.group.memberTitle', { name: memberGroup.groupName })
            : t('role.group.members')
        }
        onCancel={() => setMemberOpen(false)}
        onOk={() => void saveMembers()}
        confirmLoading={memberSaving}
        okText={t('role.group.save')}
        cancelText={t('role.group.cancel')}
        destroyOnClose
      >
        <Select
          mode="multiple"
          style={{ width: '100%' }}
          value={memberIds}
          onChange={(values: string[]) => setMemberIds(values)}
          options={roleOptions}
          placeholder={t('role.group.memberPlaceholder')}
          optionFilterProp="label"
          showSearch
        />
      </Modal>
    </>
  );
}
