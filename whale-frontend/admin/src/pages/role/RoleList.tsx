// 角色管理页 - 分页查询 / 新增 / 编辑 / 删除 / 分配权限
// 操作按钮均按权限码渲染（AuthButton / usePermission），无权限自动隐藏

import {
  App,
  Button,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
  Tooltip,
  type TableProps,
} from 'antd';
import { useEffect, useRef, useState } from 'react';
import {
  AuthButton,
  FormModal,
  ProTable,
  SearchForm,
  usePermission,
  type ProTableRef,
} from '@bluewhale/whale-ui';
import { useI18n } from '../../i18n';
import RoleGroupManager from './RoleGroupManager';
import {
  assignRolePermissions,
  createRole,
  deleteRole,
  getRolePermissionIds,
  pageRoles,
  updateRole,
  type RoleVO,
} from '../../api/role';
import { pagePermissions, type PermissionVO } from '../../api/permission';

interface RoleFormValues {
  roleCode?: string;
  roleName: string;
  description?: string;
  sortNo?: number;
  status?: number;
}

type RoleQuery = { keyword?: string };

export default function RoleList() {
  const { message } = App.useApp();
  const { has } = usePermission();
  const { t } = useI18n();
  const tableRef = useRef<ProTableRef>(null);

  const statusOptions = [
    { value: 1, label: t('role.status.enabled') },
    { value: 0, label: t('role.status.disabled') },
  ];

  const [keyword, setKeyword] = useState<string | undefined>(undefined);
  const [editorOpen, setEditorOpen] = useState(false);
  const [groupOpen, setGroupOpen] = useState(false);
  const [editRecord, setEditRecord] = useState<RoleVO | null>(null);
  const [editorForm] = Form.useForm<RoleFormValues>();

  const [permOpen, setPermOpen] = useState(false);
  const [permRecord, setPermRecord] = useState<RoleVO | null>(null);
  const [permSaving, setPermSaving] = useState(false);
  const [permLoading, setPermLoading] = useState(false);
  const [allPermissions, setAllPermissions] = useState<PermissionVO[]>([]);
  const [checkedPermIds, setCheckedPermIds] = useState<string[]>([]);

  useEffect(() => {
    pagePermissions({ current: 1, size: 200 })
      .then((result) => setAllPermissions(result.records))
      .catch(() => setAllPermissions([]));
  }, []);

  const showError = (error: unknown, fallback: string) => {
    message.error(error instanceof Error ? error.message : fallback);
  };

  const handleDelete = async (row: RoleVO) => {
    try {
      await deleteRole(row.id);
      message.success(t('role.msg.deleted'));
      tableRef.current?.reload();
    } catch (error) {
      showError(error, t('role.msg.deleteFailed'));
    }
  };

  const handleSubmit = async (values: RoleFormValues) => {
    try {
      if (editRecord) {
        await updateRole(editRecord.id, {
          roleName: values.roleName,
          description: values.description,
          sortNo: values.sortNo,
          status: values.status,
        });
        message.success(t('role.msg.updated'));
      } else {
        await createRole({
          roleCode: values.roleCode ?? '',
          roleName: values.roleName,
          description: values.description,
          sortNo: values.sortNo,
          status: values.status,
        });
        message.success(t('role.msg.created'));
      }
      setEditorOpen(false);
      tableRef.current?.reload();
    } catch (error) {
      showError(error, t(editRecord ? 'role.msg.updateFailed' : 'role.msg.createFailed'));
      throw error;
    }
  };

  const openAssignPermissions = async (row: RoleVO) => {
    setPermRecord(row);
    setCheckedPermIds([]);
    setPermOpen(true);
    setPermLoading(true);
    try {
      setCheckedPermIds(await getRolePermissionIds(row.id));
    } catch (error) {
      showError(error, t('role.msg.permLoadFailed'));
    } finally {
      setPermLoading(false);
    }
  };

  const handleAssignPermissions = async () => {
    if (!permRecord) {
      return;
    }
    setPermSaving(true);
    try {
      await assignRolePermissions(permRecord.id, checkedPermIds);
      message.success(t('role.msg.permsAssigned'));
      setPermOpen(false);
    } catch (error) {
      showError(error, t('role.msg.assignFailed'));
    } finally {
      setPermSaving(false);
    }
  };

  const columns: TableProps<RoleVO>['columns'] = [
    { title: 'ID', dataIndex: 'id', width: 80 },
    { title: t('role.col.roleCode'), dataIndex: 'roleCode', width: 180 },
    {
      title: t('role.col.roleName'),
      dataIndex: 'roleName',
      width: 220,
      render: (value: string | undefined, row) => (
        <Space size={4} wrap>
          <span>{value}</span>
          {row.builtIn && (
            <Tooltip title={t('role.tip.builtIn')}>
              <Tag color="gold">{t('role.tag.builtIn')}</Tag>
            </Tooltip>
          )}
          {row.threeAdmin && (
            <Tooltip title={t('role.tip.threeAdmin')}>
              <Tag color="purple">{t('role.tag.threeAdmin')}</Tag>
            </Tooltip>
          )}
        </Space>
      ),
    },
    {
      title: t('role.col.description'),
      dataIndex: 'description',
      render: (value: string | undefined) => value ?? '-',
    },
    { title: t('role.col.sort'), dataIndex: 'sortNo', width: 80 },
    {
      title: t('role.col.status'),
      dataIndex: 'status',
      width: 100,
      render: (value: number | undefined) =>
        value === 1 ? (
          <Tag color="green">{t('role.status.enabled')}</Tag>
        ) : (
          <Tag color="red">{t('role.status.disabled')}</Tag>
        ),
    },
    {
      title: t('role.col.action'),
      key: 'action',
      width: 260,
      render: (_, row) => (
        <Space size={4} wrap>
          <AuthButton
            perm="sys:role:edit"
            type="link"
            size="small"
            onClick={() => {
              setEditRecord(row);
              setEditorOpen(true);
            }}
          >
            {t('role.action.edit')}
          </AuthButton>
          <AuthButton
            perm="sys:role:assign"
            type="link"
            size="small"
            disabled={row.threeAdmin}
            title={row.threeAdmin ? t('role.tip.threeAdminAssign') : undefined}
            onClick={() => void openAssignPermissions(row)}
          >
            {t('role.action.assignPermissions')}
          </AuthButton>
          {has('sys:role:delete') &&
            (row.builtIn ? (
              <Tooltip title={t('role.tip.builtInDelete')}>
                <Button type="link" size="small" danger disabled>
                  {t('role.action.delete')}
                </Button>
              </Tooltip>
            ) : (
              <Popconfirm title={t('role.confirm.delete')} onConfirm={() => void handleDelete(row)}>
                <Button type="link" size="small" danger>
                  {t('role.action.delete')}
                </Button>
              </Popconfirm>
            ))}
        </Space>
      ),
    },
  ];

  return (
    <>
      <ProTable<RoleVO, RoleQuery>
        ref={tableRef}
        rowKey="id"
        title={t('role.list.title')}
        columns={columns}
        request={pageRoles}
        params={{ keyword }}
        onError={(error) => showError(error, t('role.msg.loadFailed'))}
        search={
          <SearchForm
            items={[
              {
                name: 'keyword',
                label: t('role.search.keyword'),
                element: <Input allowClear placeholder={t('role.search.keywordPlaceholder')} />,
              },
            ]}
            onSearch={(values) => setKeyword((values.keyword as string) || undefined)}
            onReset={() => setKeyword(undefined)}
          />
        }
        toolbar={
          <Space>
            <AuthButton perm="sys:role:list" onClick={() => setGroupOpen(true)}>
              {t('role.group.entry')}
            </AuthButton>
            <AuthButton
              perm="sys:role:add"
              type="primary"
              onClick={() => {
                setEditRecord(null);
                setEditorOpen(true);
              }}
            >
              {t('role.action.create')}
            </AuthButton>
          </Space>
        }
      />

      <RoleGroupManager open={groupOpen} onClose={() => setGroupOpen(false)} />

      <FormModal<RoleFormValues>
        open={editorOpen}
        title={
          editRecord
            ? t('role.form.editTitle', { name: editRecord.roleName })
            : t('role.form.createTitle')
        }
        form={editorForm}
        initialValues={editRecord ?? undefined}
        onOk={handleSubmit}
        onCancel={() => setEditorOpen(false)}
      >
        <Form.Item
          name="roleCode"
          label={t('role.form.roleCode')}
          rules={editRecord ? [] : [{ required: true, message: t('role.form.roleCodeRequired') }]}
        >
          <Input placeholder={t('role.form.roleCodePlaceholder')} disabled={Boolean(editRecord)} />
        </Form.Item>
        <Form.Item
          name="roleName"
          label={t('role.form.roleName')}
          rules={[{ required: true, message: t('role.form.roleNameRequired') }]}
          extra={editRecord?.builtIn ? t('role.form.roleNameLocked') : undefined}
        >
          <Input disabled={Boolean(editRecord?.builtIn)} />
        </Form.Item>
        <Form.Item name="description" label={t('role.form.description')}>
          <Input.TextArea rows={2} />
        </Form.Item>
        <Form.Item name="sortNo" label={t('role.form.sort')} initialValue={1}>
          <InputNumber min={0} style={{ width: '100%' }} />
        </Form.Item>
        <Form.Item name="status" label={t('role.form.status')} initialValue={1}>
          <Select
            options={statusOptions.map((option) => ({
              ...option,
              // 三员停用等于让职责分离岗位失效，后端同样拒绝
              disabled: option.value === 0 && Boolean(editRecord?.threeAdmin),
            }))}
          />
        </Form.Item>
      </FormModal>

      <Modal
        open={permOpen}
        title={t('role.perm.title', { name: permRecord?.roleName ?? '' })}
        width={640}
        onOk={() => void handleAssignPermissions()}
        onCancel={() => setPermOpen(false)}
        confirmLoading={permSaving}
      >
        <Table<PermissionVO>
          rowKey="id"
          size="small"
          loading={permLoading}
          dataSource={allPermissions}
          pagination={false}
          scroll={{ y: 360 }}
          rowSelection={{
            selectedRowKeys: checkedPermIds,
            onChange: (keys) => setCheckedPermIds(keys as string[]),
          }}
          columns={[
            { title: t('role.perm.col.code'), dataIndex: 'permCode', width: 200 },
            { title: t('role.perm.col.name'), dataIndex: 'permName' },
            { title: t('role.perm.col.type'), dataIndex: 'permType', width: 80 },
          ]}
        />
        <div className="admin-hint">
          {t('role.perm.checked', {
            checked: checkedPermIds.length,
            total: allPermissions.length,
          })}
        </div>
      </Modal>
    </>
  );
}
