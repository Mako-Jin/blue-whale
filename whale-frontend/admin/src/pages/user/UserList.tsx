// 用户管理页 - 分页查询 / 新增 / 编辑 / 删除 / 启停 / 重置密码 / 分配角色
// 操作按钮均按权限码渲染（AuthButton / usePermission），无权限自动隐藏

import {
  Alert,
  App,
  Button,
  Checkbox,
  Form,
  Input,
  Modal,
  Popconfirm,
  Select,
  Space,
  Switch,
  Tag,
  Typography,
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
import { treeDepts, type DeptVO } from '../../api/dept';
import { pageRoles, type RoleVO } from '../../api/role';
import {
  approveUserEnableRequest,
  assignUserRoles,
  changeUserStatus,
  createUser,
  deleteUser,
  getUserRoleIds,
  pageUserEnableRequests,
  pageUsers,
  rejectUserEnableRequest,
  requestUserEnable,
  resetUserPassword,
  updateUser,
  type ResetPasswordVO,
  type UserEnableRequestStatus,
  type UserEnableRequestVO,
  type UserVO,
} from '../../api/user';

interface UserFormValues {
  username?: string;
  password?: string;
  nickname?: string;
  phone?: string;
  email?: string;
  /** 后端 Long 序列化为字符串 */
  deptId?: string;
  status?: number;
}

type UserQuery = { keyword?: string };

/** 启用申请列表默认只看待审批 */
const ENABLE_REQ_FILTER: { status: UserEnableRequestStatus } = { status: 'PENDING' };

function flattenDepts(nodes: DeptVO[], acc: DeptVO[] = []): DeptVO[] {
  nodes.forEach((node) => {
    acc.push(node);
    if (node.children?.length) {
      flattenDepts(node.children, acc);
    }
  });
  return acc;
}

export default function UserList() {
  const { message } = App.useApp();
  const { has } = usePermission();
  const { t } = useI18n();
  const tableRef = useRef<ProTableRef>(null);

  const statusOptions = [
    { value: 1, label: t('user.status.enabled') },
    { value: 0, label: t('user.status.disabled') },
  ];

  const enableReqStatusOptions = [
    { value: 'PENDING', label: t('user.enable.status.pending') },
    { value: 'APPROVED', label: t('user.enable.status.approved') },
    { value: 'REJECTED', label: t('user.enable.status.rejected') },
  ];

  const [keyword, setKeyword] = useState<string | undefined>(undefined);
  const [depts, setDepts] = useState<DeptVO[]>([]);
  const [roles, setRoles] = useState<RoleVO[]>([]);

  // 新增/编辑
  const [editorOpen, setEditorOpen] = useState(false);
  const [editRecord, setEditRecord] = useState<UserVO | null>(null);
  const [editorForm] = Form.useForm<UserFormValues>();

  // 重置密码：确认后由后端生成一次性临时口令，仅在结果弹窗展示一次
  const [resetOpen, setResetOpen] = useState(false);
  const [resetRecord, setResetRecord] = useState<UserVO | null>(null);
  const [resetLoading, setResetLoading] = useState(false);
  const [resetResult, setResetResult] = useState<ResetPasswordVO | null>(null);

  // 分配角色
  const [assignOpen, setAssignOpen] = useState(false);
  const [assignRecord, setAssignRecord] = useState<UserVO | null>(null);
  const [assignSaving, setAssignSaving] = useState(false);
  const [checkedRoleIds, setCheckedRoleIds] = useState<string[]>([]);

  // 启用申请（三员双人复核）：停用账号需申请，另一名管理员批准后才真正启用
  const enableRequestTableRef = useRef<ProTableRef>(null);
  const [enableReqOpen, setEnableReqOpen] = useState(false);
  const [enableReqRow, setEnableReqRow] = useState<UserVO | null>(null);
  const [enableReason, setEnableReason] = useState('');
  const [enableSubmitting, setEnableSubmitting] = useState(false);
  const [enableReqStatus, setEnableReqStatus] = useState<UserEnableRequestStatus>('PENDING');

  useEffect(() => {
    treeDepts()
      .then(setDepts)
      .catch(() => setDepts([]));
    pageRoles({ current: 1, size: 200 })
      .then((result) => setRoles(result.records))
      .catch(() => setRoles([]));
  }, []);

  const showError = (error: unknown, fallback: string) => {
    message.error(error instanceof Error ? error.message : fallback);
  };

  const deptOptions = flattenDepts(depts).map((dept) => ({ value: dept.id, label: dept.deptName }));

  // 三员分立（等保 2.0）：同一用户最多持有系统管理员 / 安全管理员 / 安全审计员中的一个。
  // 已选中一个三员后，其余三员置灰——后端 RoleConstraintChecker 同样会拒，前端提前拦可避免
  // 「点提交才报错」的往返；已选中的那一个仍可取消，便于换岗。
  const selectedThreeAdmin = roles.filter(
    (role) => role.threeAdmin && checkedRoleIds.includes(role.id),
  );
  const isThreeAdminConflict = (role: RoleVO) =>
    Boolean(role.threeAdmin) && selectedThreeAdmin.length > 0 && !checkedRoleIds.includes(role.id);

  const handleToggleStatus = async (row: UserVO, status: number) => {
    try {
      await changeUserStatus(row.id, status);
      message.success(t(status === 1 ? 'user.msg.enabled' : 'user.msg.disabled'));
      tableRef.current?.reload();
    } catch (error) {
      showError(error, t('user.msg.statusFailed'));
    }
  };

  const handleDelete = async (row: UserVO) => {
    try {
      await deleteUser(row.id);
      message.success(t('user.msg.deleted'));
      tableRef.current?.reload();
    } catch (error) {
      showError(error, t('user.msg.deleteFailed'));
    }
  };

  const handleRequestEnable = async () => {
    if (!enableReqRow) {
      return;
    }
    setEnableSubmitting(true);
    try {
      await requestUserEnable(enableReqRow.id, enableReason.trim() || undefined);
      message.success(t('user.enable.requested'));
      setEnableReqRow(null);
      setEnableReason('');
      enableRequestTableRef.current?.reset();
    } catch (error) {
      showError(error, t('user.enable.requestFailed'));
    } finally {
      setEnableSubmitting(false);
    }
  };

  const handleDecideEnable = async (row: UserEnableRequestVO, approve: boolean) => {
    try {
      if (approve) {
        await approveUserEnableRequest(row.id);
      } else {
        await rejectUserEnableRequest(row.id);
      }
      message.success(t(approve ? 'user.enable.approved' : 'user.enable.rejected'));
      enableRequestTableRef.current?.reload();
      tableRef.current?.reload();
    } catch (error) {
      showError(error, t('user.enable.actionFailed'));
    }
  };

  const handleSubmit = async (values: UserFormValues) => {
    try {
      if (editRecord) {
        await updateUser(editRecord.id, {
          password: values.password || undefined,
          nickname: values.nickname,
          phone: values.phone,
          email: values.email,
          deptId: values.deptId,
          status: values.status,
        });
        message.success(t('user.msg.updated'));
      } else {
        await createUser({
          username: values.username ?? '',
          password: values.password ?? '',
          nickname: values.nickname,
          phone: values.phone,
          email: values.email,
          deptId: values.deptId,
          status: values.status,
        });
        message.success(t('user.msg.created'));
      }
      setEditorOpen(false);
      tableRef.current?.reload();
    } catch (error) {
      showError(error, t(editRecord ? 'user.msg.updateFailed' : 'user.msg.createFailed'));
      throw error;
    }
  };

  const handleResetPassword = async () => {
    if (!resetRecord) {
      return;
    }
    setResetLoading(true);
    try {
      const result = await resetUserPassword(resetRecord.id);
      setResetOpen(false);
      setResetResult(result);
      tableRef.current?.reload();
    } catch (error) {
      showError(error, t('user.msg.resetFailed'));
    } finally {
      setResetLoading(false);
    }
  };

  const openAssignRoles = async (row: UserVO) => {
    setAssignRecord(row);
    setCheckedRoleIds([]);
    setAssignOpen(true);
    try {
      setCheckedRoleIds(await getUserRoleIds(row.id));
    } catch (error) {
      showError(error, t('user.msg.rolesLoadFailed'));
    }
  };

  const handleAssignRoles = async () => {
    if (!assignRecord) {
      return;
    }
    setAssignSaving(true);
    try {
      await assignUserRoles(assignRecord.id, checkedRoleIds);
      message.success(t('user.msg.rolesAssigned'));
      setAssignOpen(false);
      tableRef.current?.reload();
    } catch (error) {
      showError(error, t('user.msg.assignFailed'));
    } finally {
      setAssignSaving(false);
    }
  };

  const columns: TableProps<UserVO>['columns'] = [
    { title: 'ID', dataIndex: 'id', width: 80 },
    { title: t('user.col.username'), dataIndex: 'username', width: 140 },
    {
      title: t('user.col.nickname'),
      dataIndex: 'nickname',
      render: (value: string | undefined) => value ?? '-',
    },
    {
      title: t('user.col.phone'),
      dataIndex: 'phone',
      render: (value: string | undefined) => value ?? '-',
    },
    {
      title: t('user.col.email'),
      dataIndex: 'email',
      render: (value: string | undefined) => value ?? '-',
    },
    {
      title: t('user.col.dept'),
      dataIndex: 'deptId',
      width: 140,
      render: (value: string | undefined) =>
        deptOptions.find((option) => option.value === value)?.label ?? '-',
    },
    {
      title: t('user.col.status'),
      dataIndex: 'status',
      width: 100,
      render: (value: number | undefined, row) => (
        <Switch
          checked={value === 1}
          disabled={!has('sys:user:status')}
          onChange={(checked) => void handleToggleStatus(row, checked ? 1 : 0)}
        />
      ),
    },
    {
      title: t('user.col.createTime'),
      dataIndex: 'createTime',
      width: 180,
      render: (value: string | undefined) => value ?? '-',
    },
    {
      title: t('user.col.action'),
      key: 'action',
      width: 300,
      render: (_, row) => (
        <Space size={4} wrap>
          <AuthButton
            perm="sys:user:edit"
            type="link"
            size="small"
            onClick={() => {
              setEditRecord(row);
              setEditorOpen(true);
            }}
          >
            {t('user.action.edit')}
          </AuthButton>
          <AuthButton
            perm="sys:user:resetpwd"
            type="link"
            size="small"
            onClick={() => {
              setResetRecord(row);
              setResetOpen(true);
            }}
          >
            {t('user.action.resetPassword')}
          </AuthButton>
          <AuthButton
            perm="sys:user:assign"
            type="link"
            size="small"
            onClick={() => void openAssignRoles(row)}
          >
            {t('user.action.assignRoles')}
          </AuthButton>
          {row.status === 0 && (
            <AuthButton
              perm="sys:user:status"
              type="link"
              size="small"
              onClick={() => {
                setEnableReqRow(row);
                setEnableReason('');
              }}
            >
              {t('user.action.requestEnable')}
            </AuthButton>
          )}
          {has('sys:user:delete') && (
            <Popconfirm title={t('user.confirm.delete')} onConfirm={() => void handleDelete(row)}>
              <Button type="link" size="small" danger>
                {t('user.action.delete')}
              </Button>
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  const renderEnableStatus = (value: UserEnableRequestStatus) => {
    const meta = {
      PENDING: { color: 'gold', label: t('user.enable.status.pending') },
      APPROVED: { color: 'green', label: t('user.enable.status.approved') },
      REJECTED: { color: 'red', label: t('user.enable.status.rejected') },
    }[value];
    return <Tag color={meta?.color}>{meta?.label ?? value}</Tag>;
  };

  const enableRequestColumns: TableProps<UserEnableRequestVO>['columns'] = [
    {
      title: t('user.enable.col.userId'),
      dataIndex: 'userId',
      width: 180,
      render: (value: string | undefined) => value ?? '-',
    },
    {
      title: t('user.enable.col.status'),
      dataIndex: 'status',
      width: 110,
      render: (value: UserEnableRequestStatus) => renderEnableStatus(value),
    },
    {
      title: t('user.enable.col.reason'),
      dataIndex: 'reason',
      render: (value: string | undefined) => value ?? '-',
    },
    {
      title: t('user.enable.col.requestedBy'),
      dataIndex: 'requestedBy',
      width: 180,
      render: (value: string | undefined) => value ?? '-',
    },
    {
      title: t('user.enable.col.requestedAt'),
      dataIndex: 'requestedAt',
      width: 180,
      render: (value: string | undefined) => value ?? '-',
    },
    {
      title: t('user.enable.col.decidedBy'),
      dataIndex: 'decidedBy',
      width: 180,
      render: (value: string | undefined) => value ?? '-',
    },
    {
      title: t('user.enable.col.decidedAt'),
      dataIndex: 'decidedAt',
      width: 180,
      render: (value: string | undefined) => value ?? '-',
    },
    {
      title: t('user.enable.col.decisionRemark'),
      dataIndex: 'decisionRemark',
      render: (value: string | undefined) => value ?? '-',
    },
    {
      title: t('user.enable.col.action'),
      key: 'action',
      width: 170,
      render: (_, row) =>
        row.status === 'PENDING' && has('sys:user:status') ? (
          <Space size={4}>
            <Popconfirm
              title={t('user.enable.confirm.approve')}
              onConfirm={() => void handleDecideEnable(row, true)}
            >
              <Button type="link" size="small">
                {t('user.enable.action.approve')}
              </Button>
            </Popconfirm>
            <Popconfirm
              title={t('user.enable.confirm.reject')}
              onConfirm={() => void handleDecideEnable(row, false)}
            >
              <Button type="link" size="small" danger>
                {t('user.enable.action.reject')}
              </Button>
            </Popconfirm>
          </Space>
        ) : (
          '-'
        ),
    },
  ];

  return (
    <>
      <ProTable<UserVO, UserQuery>
        ref={tableRef}
        rowKey="id"
        title={t('user.list.title')}
        columns={columns}
        request={pageUsers}
        params={{ keyword }}
        onError={(error) => showError(error, t('user.msg.loadFailed'))}
        search={
          <SearchForm
            items={[
              {
                name: 'keyword',
                label: t('user.search.keyword'),
                element: <Input allowClear placeholder={t('user.search.keywordPlaceholder')} />,
              },
            ]}
            onSearch={(values) => setKeyword((values.keyword as string) || undefined)}
            onReset={() => setKeyword(undefined)}
          />
        }
        toolbar={
          <Space>
            <AuthButton
              perm="sys:user:add"
              type="primary"
              onClick={() => {
                setEditRecord(null);
                setEditorOpen(true);
              }}
            >
              {t('user.action.create')}
            </AuthButton>
            {has('sys:user:list') && has('sys:user:status') && (
              <Button
                onClick={() => {
                  setEnableReqStatus('PENDING');
                  setEnableReqOpen(true);
                }}
              >
                {t('user.action.enableRequests')}
              </Button>
            )}
          </Space>
        }
      />

      <FormModal<UserFormValues>
        open={editorOpen}
        title={
          editRecord
            ? t('user.form.editTitle', { name: editRecord.username })
            : t('user.form.createTitle')
        }
        form={editorForm}
        initialValues={editRecord ?? undefined}
        onOk={handleSubmit}
        onCancel={() => setEditorOpen(false)}
      >
        {!editRecord && (
          <Form.Item
            name="username"
            label={t('user.form.username')}
            rules={[{ required: true, message: t('user.form.usernameRequired') }]}
          >
            <Input placeholder={t('user.form.usernamePlaceholder')} />
          </Form.Item>
        )}
        <Form.Item
          name="password"
          label={t(editRecord ? 'user.form.passwordEdit' : 'user.form.password')}
          rules={
            editRecord
              ? [{ min: 12, message: t('user.form.passwordMin') }]
              : [
                  { required: true, message: t('user.form.passwordRequired') },
                  { min: 12, message: t('user.form.passwordMin') },
                ]
          }
        >
          <Input.Password
            placeholder={t(
              editRecord ? 'user.form.passwordPlaceholderEdit' : 'user.form.passwordPlaceholder',
            )}
          />
        </Form.Item>
        <Form.Item name="nickname" label={t('user.form.nickname')}>
          <Input />
        </Form.Item>
        <Form.Item name="phone" label={t('user.form.phone')}>
          <Input />
        </Form.Item>
        <Form.Item name="email" label={t('user.form.email')}>
          <Input />
        </Form.Item>
        <Form.Item name="deptId" label={t('user.form.dept')}>
          <Select allowClear options={deptOptions} placeholder={t('user.form.deptPlaceholder')} />
        </Form.Item>
        <Form.Item name="status" label={t('user.form.status')} initialValue={1}>
          <Select options={statusOptions} />
        </Form.Item>
      </FormModal>

      <Modal
        open={resetOpen}
        title={t('user.reset.title', { name: resetRecord?.username ?? '' })}
        okText={t('user.reset.ok')}
        confirmLoading={resetLoading}
        onOk={() => void handleResetPassword()}
        onCancel={() => setResetOpen(false)}
      >
        <p style={{ margin: 0 }}>{t('user.reset.hint')}</p>
      </Modal>

      <Modal
        open={resetResult !== null}
        title={t('user.reset.resultTitle')}
        footer={
          <Button type="primary" onClick={() => setResetResult(null)}>
            {t('user.reset.saved')}
          </Button>
        }
        onCancel={() => setResetResult(null)}
      >
        <Alert type="warning" showIcon message={t('user.reset.warning')} />
        <div style={{ marginTop: 16 }}>
          {t('user.reset.account')}
          <Typography.Text strong>{resetResult?.username}</Typography.Text>
        </div>
        <div style={{ marginTop: 8 }}>
          <Typography.Text copyable={{ text: resetResult?.temporaryPassword ?? '' }} code>
            {resetResult?.temporaryPassword}
          </Typography.Text>
        </div>
      </Modal>

      <Modal
        open={assignOpen}
        title={t('user.assign.title', { name: assignRecord?.username ?? '' })}
        onOk={() => void handleAssignRoles()}
        onCancel={() => setAssignOpen(false)}
        confirmLoading={assignSaving}
      >
        <Checkbox.Group
          value={checkedRoleIds}
          onChange={(values) => setCheckedRoleIds(values as string[])}
          style={{ display: 'flex', flexDirection: 'column', gap: 8 }}
        >
          {roles.map((role) => {
            const conflict = isThreeAdminConflict(role);
            return (
              <Checkbox key={role.id} value={role.id} disabled={conflict}>
                {role.roleName}
                <Tag style={{ marginLeft: 8 }}>{role.roleCode}</Tag>
                {role.threeAdmin && (
                  <Tag color="purple" style={{ marginLeft: 4 }}>
                    {t('user.assign.threeAdminTag')}
                  </Tag>
                )}
                {conflict && (
                  <Typography.Text type="secondary" style={{ marginLeft: 8 }}>
                    {t('user.assign.conflict')}
                  </Typography.Text>
                )}
              </Checkbox>
            );
          })}
        </Checkbox.Group>
        <div className="admin-hint">{t('user.assign.hint')}</div>
      </Modal>

      <Modal
        open={enableReqRow !== null}
        title={t('user.enable.requestTitle', { name: enableReqRow?.username ?? '' })}
        okText={t('user.enable.submit')}
        confirmLoading={enableSubmitting}
        onOk={() => void handleRequestEnable()}
        onCancel={() => setEnableReqRow(null)}
        destroyOnHidden
      >
        <p style={{ marginTop: 0 }}>{t('user.enable.requestHint')}</p>
        <Input.TextArea
          rows={3}
          maxLength={255}
          showCount
          value={enableReason}
          onChange={(event) => setEnableReason(event.target.value)}
          placeholder={t('user.enable.reasonPlaceholder')}
        />
      </Modal>

      <Modal
        open={enableReqOpen}
        title={t('user.enable.listTitle')}
        footer={null}
        width={1200}
        onCancel={() => setEnableReqOpen(false)}
        destroyOnHidden
      >
        <ProTable<UserEnableRequestVO, { status?: UserEnableRequestStatus }>
          ref={enableRequestTableRef}
          rowKey="id"
          columns={enableRequestColumns}
          request={pageUserEnableRequests}
          params={{ status: enableReqStatus }}
          onError={(error) => showError(error, t('user.enable.loadFailed'))}
          search={
            <SearchForm
              items={[
                {
                  name: 'status',
                  label: t('user.enable.statusFilter'),
                  element: <Select options={enableReqStatusOptions} allowClear />,
                },
              ]}
              initialValues={ENABLE_REQ_FILTER}
              onSearch={(values) =>
                setEnableReqStatus((values.status as UserEnableRequestStatus) || 'PENDING')
              }
              onReset={() => setEnableReqStatus('PENDING')}
            />
          }
        />
        <div className="admin-hint">{t('user.enable.hint')}</div>
      </Modal>
    </>
  );
}
