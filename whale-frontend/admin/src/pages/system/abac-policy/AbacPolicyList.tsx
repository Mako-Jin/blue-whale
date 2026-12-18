// 数据策略管理页（ABAC-M1）- 列表（分页 / 新增 / 编辑 / 删除）
// 权限码：sys:auth:abac:list / sys:auth:abac:edit

import {
  App,
  Button,
  Form,
  Input,
  InputNumber,
  Popconfirm,
  Select,
  Space,
  Tag,
  type TableProps,
} from 'antd';
import { useRef, useState } from 'react';
import {
  AuthButton,
  FormModal,
  ProTable,
  SearchForm,
  usePermission,
  type ProTableRef,
} from '@bluewhale/whale-ui';
import { useI18n } from '../../../i18n';
import {
  createAbacPolicy,
  deleteAbacPolicy,
  pageAbacPolicies,
  updateAbacPolicy,
  type AbacPolicyPageParams,
  type AbacPolicyVO,
} from '../../../api/abacPolicy';

type PolicyQuery = Pick<AbacPolicyPageParams, 'keyword' | 'subjectType' | 'effect'>;

interface PolicyFormValues {
  policyCode?: string;
  policyName: string;
  resourcePattern: string;
  action: string;
  subjectType: string;
  subjectValue: string;
  effect: string;
  conditionJson?: string;
  priority?: number;
  status?: number;
  description?: string;
}

export default function AbacPolicyList() {
  const { message } = App.useApp();
  const { t } = useI18n();
  const { has } = usePermission();
  const tableRef = useRef<ProTableRef>(null);

  const actionOptions = [
    { value: 'READ', label: `${t('systemOps.abacPolicy.action.READ')} (READ)` },
    { value: 'UPDATE', label: `${t('systemOps.abacPolicy.action.UPDATE')} (UPDATE)` },
    { value: 'EXPORT', label: `${t('systemOps.abacPolicy.action.EXPORT')} (EXPORT)` },
    { value: 'DELETE', label: `${t('systemOps.abacPolicy.action.DELETE')} (DELETE)` },
    { value: '*', label: `${t('systemOps.abacPolicy.action.ALL')} (*)` },
  ];

  const subjectTypeOptions = [
    { value: 'ROLE', label: t('systemOps.abacPolicy.subjectType.ROLE') },
    { value: 'USER', label: t('systemOps.abacPolicy.subjectType.USER') },
    { value: 'DEPT', label: t('systemOps.abacPolicy.subjectType.DEPT') },
    { value: 'ALL', label: t('systemOps.abacPolicy.subjectType.ALL') },
  ];

  const effectOptions = [
    { value: 'ALLOW', label: t('systemOps.abacPolicy.effect.ALLOW') },
    { value: 'DENY', label: t('systemOps.abacPolicy.effect.DENY') },
  ];

  const statusOptions = [
    { value: 1, label: t('systemOps.common.enabled') },
    { value: 0, label: t('systemOps.common.disabled') },
  ];

  const renderStatus = (status: number | undefined) =>
    status === 0 ? (
      <Tag color="default">{t('systemOps.common.disabled')}</Tag>
    ) : (
      <Tag color="success">{t('systemOps.common.enabled')}</Tag>
    );

  const renderSubjectType = (value: string | undefined) => {
    switch (value) {
      case 'USER':
        return t('systemOps.abacPolicy.subjectType.USER');
      case 'ROLE':
        return t('systemOps.abacPolicy.subjectType.ROLE');
      case 'DEPT':
        return t('systemOps.abacPolicy.subjectType.DEPT');
      case 'ALL':
        return t('systemOps.abacPolicy.subjectType.ALL');
      default:
        return value ?? '-';
    }
  };

  const renderAction = (value: string | undefined) => {
    switch (value) {
      case '*':
        return t('systemOps.abacPolicy.action.ALL');
      case 'READ':
        return t('systemOps.abacPolicy.action.READ');
      case 'UPDATE':
        return t('systemOps.abacPolicy.action.UPDATE');
      case 'EXPORT':
        return t('systemOps.abacPolicy.action.EXPORT');
      case 'DELETE':
        return t('systemOps.abacPolicy.action.DELETE');
      default:
        return value ?? '-';
    }
  };

  const [filters, setFilters] = useState<PolicyQuery>({});

  const [editing, setEditing] = useState<AbacPolicyVO | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [formInitial, setFormInitial] = useState<Partial<PolicyFormValues> | undefined>(undefined);
  const [form] = Form.useForm<PolicyFormValues>();

  const showError = (error: unknown, fallback: string) => {
    message.error(error instanceof Error ? error.message : fallback);
  };

  const openCreate = () => {
    setEditing(null);
    setFormInitial({
      action: 'READ',
      subjectType: 'ROLE',
      effect: 'ALLOW',
      status: 1,
      priority: 100,
    });
    setFormOpen(true);
  };

  const openEdit = (record: AbacPolicyVO) => {
    setEditing(record);
    setFormInitial({
      policyCode: record.policyCode,
      policyName: record.policyName,
      resourcePattern: record.resourcePattern,
      action: record.action,
      subjectType: record.subjectType,
      subjectValue: record.subjectValue,
      effect: record.effect,
      conditionJson: record.conditionJson,
      priority: record.priority ?? 100,
      status: record.status ?? 1,
      description: record.description,
    });
    setFormOpen(true);
  };

  const handleSave = async (values: PolicyFormValues) => {
    const payload = {
      ...values,
      conditionJson: values.conditionJson?.trim() ? values.conditionJson : undefined,
    };
    try {
      if (editing) {
        await updateAbacPolicy(editing.id, payload);
        message.success(t('systemOps.abacPolicy.updateSuccess'));
      } else {
        await createAbacPolicy(payload);
        message.success(t('systemOps.abacPolicy.createSuccess'));
      }
      setFormOpen(false);
      tableRef.current?.reload();
    } catch (error) {
      showError(error, t('systemOps.common.saveFailed'));
      throw error;
    }
  };

  const handleDelete = async (row: AbacPolicyVO) => {
    try {
      await deleteAbacPolicy(row.id);
      message.success(t('systemOps.abacPolicy.deleteSuccess'));
      tableRef.current?.reload();
    } catch (error) {
      showError(error, t('systemOps.common.deleteFailed'));
    }
  };

  const columns: TableProps<AbacPolicyVO>['columns'] = [
    {
      title: t('systemOps.abacPolicy.col.code'),
      dataIndex: 'policyCode',
      width: 220,
      ellipsis: true,
    },
    {
      title: t('systemOps.abacPolicy.col.name'),
      dataIndex: 'policyName',
      width: 160,
      ellipsis: true,
    },
    {
      title: t('systemOps.abacPolicy.col.pattern'),
      dataIndex: 'resourcePattern',
      width: 180,
      ellipsis: true,
    },
    {
      title: t('systemOps.abacPolicy.col.action'),
      dataIndex: 'action',
      width: 100,
      render: (value: string | undefined) => renderAction(value),
    },
    {
      title: t('systemOps.abacPolicy.col.subject'),
      key: 'subject',
      width: 200,
      render: (_, row) => `${renderSubjectType(row.subjectType)}: ${row.subjectValue || '-'}`,
    },
    {
      title: t('systemOps.abacPolicy.col.effect'),
      dataIndex: 'effect',
      width: 90,
      render: (value: string | undefined) =>
        value === 'DENY' ? (
          <Tag color="red">{t('systemOps.abacPolicy.effect.DENY')}</Tag>
        ) : (
          <Tag color="green">{t('systemOps.abacPolicy.effect.ALLOW')}</Tag>
        ),
    },
    {
      title: t('systemOps.abacPolicy.col.priority'),
      dataIndex: 'priority',
      width: 80,
      align: 'center',
    },
    {
      title: t('systemOps.abacPolicy.col.status'),
      dataIndex: 'status',
      width: 80,
      render: (value: number | undefined) => renderStatus(value),
    },
    {
      title: t('systemOps.abacPolicy.col.updateTime'),
      dataIndex: 'updateTime',
      width: 170,
      render: (value: string | undefined) => value ?? '-',
    },
    {
      title: t('systemOps.common.action'),
      key: 'action',
      width: 150,
      render: (_, row) => (
        <Space size={4}>
          {has('sys:auth:abac:edit') && (
            <Button type="link" size="small" onClick={() => openEdit(row)}>
              {t('systemOps.common.edit')}
            </Button>
          )}
          {has('sys:auth:abac:edit') && (
            <Popconfirm
              title={t('systemOps.abacPolicy.confirm.delete')}
              onConfirm={() => void handleDelete(row)}
            >
              <Button type="link" size="small" danger>
                {t('systemOps.common.delete')}
              </Button>
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  return (
    <>
      <ProTable<AbacPolicyVO, PolicyQuery>
        ref={tableRef}
        rowKey="id"
        title={t('systemOps.abacPolicy.title')}
        columns={columns}
        request={pageAbacPolicies}
        params={filters}
        onError={(error) => showError(error, t('systemOps.abacPolicy.loadFailed'))}
        search={
          <SearchForm
            items={[
              {
                name: 'keyword',
                label: t('systemOps.common.keyword'),
                element: (
                  <Input
                    allowClear
                    placeholder={t('systemOps.abacPolicy.search.placeholder')}
                  />
                ),
              },
              {
                name: 'subjectType',
                label: t('systemOps.abacPolicy.field.subjectType'),
                element: (
                  <Select
                    allowClear
                    options={subjectTypeOptions}
                    placeholder={t('systemOps.common.all')}
                  />
                ),
              },
              {
                name: 'effect',
                label: t('systemOps.abacPolicy.field.effect'),
                element: (
                  <Select
                    allowClear
                    options={effectOptions}
                    placeholder={t('systemOps.common.all')}
                  />
                ),
              },
            ]}
            onSearch={(values) =>
              setFilters({
                keyword: (values.keyword as string) || undefined,
                subjectType: (values.subjectType as string) || undefined,
                effect: (values.effect as string) || undefined,
              })
            }
            onReset={() => setFilters({})}
          />
        }
        toolbar={
          <AuthButton perm="sys:auth:abac:edit" type="primary" onClick={openCreate}>
            {t('systemOps.abacPolicy.add')}
          </AuthButton>
        }
      />

      <FormModal<PolicyFormValues>
        open={formOpen}
        title={
          editing
            ? t('systemOps.abacPolicy.editTitle', { name: editing.policyName })
            : t('systemOps.abacPolicy.createTitle')
        }
        form={form}
        initialValues={formInitial}
        width={720}
        onOk={handleSave}
        onCancel={() => setFormOpen(false)}
      >
        <Space style={{ display: 'flex' }}>
          <Form.Item
            name="policyCode"
            label={t('systemOps.abacPolicy.field.code')}
            rules={[{ required: !editing, message: t('systemOps.abacPolicy.field.codeRequired') }]}
            extra={t('systemOps.abacPolicy.field.codeExtra')}
          >
            <Input maxLength={64} disabled={Boolean(editing)} style={{ width: 220 }} />
          </Form.Item>
          <Form.Item
            name="policyName"
            label={t('systemOps.abacPolicy.field.name')}
            rules={[{ required: true, message: t('systemOps.abacPolicy.field.nameRequired') }]}
          >
            <Input maxLength={128} style={{ width: 260 }} />
          </Form.Item>
        </Space>
        <Space style={{ display: 'flex' }} align="start">
          <Form.Item
            name="resourcePattern"
            label={t('systemOps.abacPolicy.field.pattern')}
            rules={[
              { required: true, message: t('systemOps.abacPolicy.field.patternRequired') },
            ]}
            extra={t('systemOps.abacPolicy.field.patternExtra')}
          >
            <Input maxLength={191} placeholder="data:crm:customer" style={{ width: 280 }} />
          </Form.Item>
          <Form.Item
            name="action"
            label={t('systemOps.abacPolicy.field.action')}
            rules={[{ required: true, message: t('systemOps.abacPolicy.field.actionRequired') }]}
            extra={t('systemOps.abacPolicy.field.actionExtra')}
          >
            <Select options={actionOptions} style={{ width: 160 }} />
          </Form.Item>
        </Space>
        <Space style={{ display: 'flex' }} align="start">
          <Form.Item
            name="subjectType"
            label={t('systemOps.abacPolicy.field.subjectType')}
            rules={[
              { required: true, message: t('systemOps.abacPolicy.field.subjectTypeRequired') },
            ]}
          >
            <Select options={subjectTypeOptions} style={{ width: 140 }} />
          </Form.Item>
          <Form.Item
            name="subjectValue"
            label={t('systemOps.abacPolicy.field.subjectValue')}
            rules={[
              { required: true, message: t('systemOps.abacPolicy.field.subjectValueRequired') },
            ]}
            extra={t('systemOps.abacPolicy.field.subjectValueExtra')}
          >
            <Input maxLength={128} placeholder="tenant_admin" style={{ width: 260 }} />
          </Form.Item>
        </Space>
        <Space style={{ display: 'flex' }} align="start">
          <Form.Item
            name="effect"
            label={t('systemOps.abacPolicy.field.effect')}
            rules={[{ required: true, message: t('systemOps.abacPolicy.field.effectRequired') }]}
            extra={t('systemOps.abacPolicy.field.effectExtra')}
          >
            <Select options={effectOptions} style={{ width: 140 }} />
          </Form.Item>
          <Form.Item
            name="priority"
            label={t('systemOps.abacPolicy.field.priority')}
            extra={t('systemOps.abacPolicy.field.priorityExtra')}
          >
            <InputNumber min={0} style={{ width: 120 }} />
          </Form.Item>
          <Form.Item
            name="status"
            label={t('systemOps.abacPolicy.field.status')}
          >
            <Select options={statusOptions} style={{ width: 120 }} />
          </Form.Item>
        </Space>
        <Form.Item
          name="conditionJson"
          label={t('systemOps.abacPolicy.field.conditionJson')}
          extra={t('systemOps.abacPolicy.field.conditionJsonExtra')}
        >
          <Input.TextArea rows={3} placeholder='{"deptScope":"SELF"}' />
        </Form.Item>
        <Form.Item
          name="description"
          label={t('systemOps.abacPolicy.field.description')}
        >
          <Input.TextArea rows={2} maxLength={255} />
        </Form.Item>
      </FormModal>
    </>
  );
}
