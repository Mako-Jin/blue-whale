// OA 人员异动页：入转调离返聘申请、审批提交、执行与离职清单
import { useCallback, useEffect, useState } from 'react';
import {
  App,
  Button,
  DatePicker,
  Descriptions,
  Drawer,
  Form,
  Input,
  InputNumber,
  Modal,
  Select,
  Space,
  Table,
  Tag,
} from 'antd';
import type { TableProps } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import {
  createChange,
  doneChangeTask,
  executeChange,
  getChange,
  pageChanges,
  submitChange,
  updateChange,
  type EmployeeChangeDetail,
  type EmployeeChangeListItem,
  type EmployeeChangeSaveCommand,
  type EmployeeChangeStatus,
  type EmployeeChangeTask,
  type EmployeeChangeType,
  type EmploymentStatus,
} from '../../api/hr';
import { hasPermission } from '../../utils/permission';
import { useI18n } from '../../i18n';
import type { MessageKey } from '../../i18n/messages';
import { tt } from '../../i18n/t';

/** 异动类型文案 */
const TYPE_META: Record<EmployeeChangeType, MessageKey> = {
  ONBOARD: 'hr.change.type.ONBOARD',
  REGULAR: 'hr.change.type.REGULAR',
  TRANSFER: 'hr.change.type.TRANSFER',
  LEAVE: 'hr.change.type.LEAVE',
  REHIRE: 'hr.change.type.REHIRE',
};

/** 异动状态文案与颜色 */
const STATUS_META: Record<EmployeeChangeStatus, { labelKey: MessageKey; color: string }> = {
  DRAFT: { labelKey: 'hr.change.status.DRAFT', color: 'default' },
  SUBMITTED: { labelKey: 'hr.change.status.SUBMITTED', color: 'processing' },
  APPROVED: { labelKey: 'hr.change.status.APPROVED', color: 'blue' },
  REJECTED: { labelKey: 'hr.change.status.REJECTED', color: 'red' },
  EXECUTED: { labelKey: 'hr.change.status.EXECUTED', color: 'green' },
  EXEC_FAILED: { labelKey: 'hr.change.status.EXEC_FAILED', color: 'orange' },
};

/** 在职状态文案 */
const EMPLOYMENT_META: Record<EmploymentStatus, MessageKey> = {
  ACTIVE: 'hr.profile.status.ACTIVE',
  PROBATION: 'hr.profile.status.PROBATION',
  REGULAR: 'hr.profile.status.REGULAR',
  LEFT: 'hr.profile.status.LEFT',
};

/** 表单字段 */
interface FormValues {
  changeType: EmployeeChangeType;
  userId?: number;
  employeeName: string;
  username?: string;
  fromDeptId?: number;
  toDeptId?: number;
  fromStatus?: EmploymentStatus;
  toStatus?: EmploymentStatus;
  effectiveDate: Dayjs;
  reason?: string;
  remark?: string;
}

/** 查询条件 */
interface Query {
  current: number;
  size: number;
  keyword: string;
  changeType?: EmployeeChangeType;
  status?: EmployeeChangeStatus;
}

/** 日期字符串转 dayjs */
function toDayjs(value?: string): Dayjs | undefined {
  return value ? dayjs(value) : undefined;
}

export default function EmployeeChangePage() {
  const { message, modal } = App.useApp();
  const { t } = useI18n();
  const [form] = Form.useForm<FormValues>();
  const [data, setData] = useState<EmployeeChangeListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [query, setQuery] = useState<Query>({ current: 1, size: 10, keyword: '' });
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<EmployeeChangeDetail | null>(null);
  const [detail, setDetail] = useState<EmployeeChangeDetail | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const canManage = hasPermission('sys:oa:hr:change:manage');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageChanges({
        current: query.current,
        size: query.size,
        keyword: query.keyword || undefined,
        changeType: query.changeType,
        status: query.status,
      });
      setData(page.records);
      setTotal(page.total);
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('hr.change.queryFailed'));
      setData([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [query, message]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!modalOpen) {
      return;
    }
    if (editing) {
      form.setFieldsValue({
        changeType: editing.changeType,
        userId: editing.userId,
        employeeName: editing.employeeName,
        username: editing.username,
        fromDeptId: editing.fromDeptId,
        toDeptId: editing.toDeptId,
        fromStatus: editing.fromStatus,
        toStatus: editing.toStatus,
        effectiveDate: toDayjs(editing.effectiveDate) ?? dayjs(),
        reason: editing.reason,
        remark: editing.remark,
      });
    } else {
      form.resetFields();
      form.setFieldsValue({ changeType: 'TRANSFER', effectiveDate: dayjs() });
    }
  }, [modalOpen, editing, form]);

  const openCreate = () => {
    setEditing(null);
    setModalOpen(true);
  };

  const openEdit = async (record: EmployeeChangeListItem) => {
    try {
      const change = await getChange(record.id);
      setEditing(change);
      setModalOpen(true);
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('hr.change.detailFailed'));
    }
  };

  const openDetail = async (record: EmployeeChangeListItem) => {
    try {
      setDetail(await getChange(record.id));
      setDrawerOpen(true);
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('hr.change.detailFailed'));
    }
  };

  const handleOk = async () => {
    const values = await form.validateFields();
    const payload: EmployeeChangeSaveCommand = {
      changeType: values.changeType,
      userId: values.userId ?? undefined,
      employeeName: values.employeeName.trim(),
      username: values.username?.trim() || undefined,
      fromDeptId: values.fromDeptId ?? undefined,
      toDeptId: values.toDeptId ?? undefined,
      fromStatus: values.fromStatus,
      toStatus: values.toStatus,
      effectiveDate: values.effectiveDate.format('YYYY-MM-DD'),
      reason: values.reason?.trim() || undefined,
      remark: values.remark?.trim() || undefined,
    };
    try {
      if (editing) {
        await updateChange(editing.id, payload);
      } else {
        await createChange(payload);
      }
      message.success(t('leave.saveSuccess'));
      setModalOpen(false);
      setEditing(null);
      await load();
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('hr.change.saveFailed'));
    }
  };

  const submit = async (record: EmployeeChangeListItem) => {
    try {
      await submitChange(record.id);
      message.success(t('hr.change.submitted'));
      await load();
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('hr.change.submitFailed'));
    }
  };

  const execute = async (record: EmployeeChangeListItem) => {
    try {
      const result = await executeChange(record.id);
      if (result.status === 'EXEC_FAILED') {
        message.error(result.message || tt('hr.change.executeFailed'));
      } else {
        message.success(result.message || tt('hr.change.executeSuccess'));
      }
      if (result.temporaryPassword) {
        modal.info({
          title: t('hr.change.tempPasswordTitle'),
          content: tt('hr.change.tempPasswordContent', { password: result.temporaryPassword }),
        });
      }
      await load();
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('hr.change.executeFailed'));
    }
  };

  const finishTask = async (changeId: number, task: EmployeeChangeTask) => {
    try {
      await doneChangeTask(changeId, task.id);
      message.success(t('hr.change.taskDone'));
      setDetail(await getChange(changeId));
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('hr.change.taskDoneFailed'));
    }
  };

  const columns: TableProps<EmployeeChangeListItem>['columns'] = [
    { title: t('hr.change.col.no'), dataIndex: 'changeNo', key: 'changeNo', width: 170 },
    {
      title: t('common.type'),
      dataIndex: 'changeType',
      key: 'changeType',
      width: 90,
      render: (value: EmployeeChangeType) => (TYPE_META[value] ? t(TYPE_META[value]) : value),
    },
    { title: t('common.employee'), dataIndex: 'employeeName', key: 'employeeName', width: 120 },
    {
      title: t('hr.change.effectiveDate'),
      dataIndex: 'effectiveDate',
      key: 'effectiveDate',
      width: 120,
      render: (value?: string) => value || '-',
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (value: EmployeeChangeStatus) => {
        const meta = STATUS_META[value] ?? { labelKey: value as MessageKey, color: 'default' };
        return <Tag color={meta.color}>{t(meta.labelKey)}</Tag>;
      },
    },
    {
      title: t('common.applicant'),
      dataIndex: 'applicantName',
      key: 'applicantName',
      width: 110,
      render: (value?: string) => value || '-',
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 240,
      render: (_value, record) => (
        <Space size={4} wrap>
          <Button type="link" size="small" onClick={() => void openDetail(record)}>
            {t('common.detail')}
          </Button>
          {canManage ? (
            <>
              {record.status === 'DRAFT' ||
              record.status === 'REJECTED' ||
              record.status === 'EXEC_FAILED' ? (
                <Button type="link" size="small" onClick={() => void openEdit(record)}>
                  {t('common.edit')}
                </Button>
              ) : null}
              {record.status === 'DRAFT' || record.status === 'REJECTED' ? (
                <Button type="link" size="small" onClick={() => void submit(record)}>
                  {t('hr.change.submitted')}
                </Button>
              ) : null}
              {record.status === 'APPROVED' || record.status === 'EXEC_FAILED' ? (
                <Button type="link" size="small" onClick={() => void execute(record)}>
                  {t('hr.change.execute')}
                </Button>
              ) : null}
            </>
          ) : null}
        </Space>
      ),
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Input.Search
          allowClear
          placeholder={t('hr.change.searchPlaceholder')}
          style={{ width: 220 }}
          onSearch={(value) => setQuery((prev) => ({ ...prev, current: 1, keyword: value.trim() }))}
        />
        <Select
          allowClear
          placeholder={t('hr.change.changeType')}
          style={{ width: 130 }}
          value={query.changeType}
          options={Object.entries(TYPE_META).map(([value, label]) => ({ value, label }))}
          onChange={(value) =>
            setQuery((prev) => ({
              ...prev,
              current: 1,
              changeType: value as EmployeeChangeType | undefined,
            }))
          }
        />
        <Select
          allowClear
          placeholder={t('common.status')}
          style={{ width: 130 }}
          value={query.status}
          options={Object.entries(STATUS_META).map(([value, meta]) => ({
            value,
            label: t(meta.labelKey),
          }))}
          onChange={(value) =>
            setQuery((prev) => ({
              ...prev,
              current: 1,
              status: value as EmployeeChangeStatus | undefined,
            }))
          }
        />
        {canManage ? (
          <Button type="primary" onClick={openCreate}>
            {t('hr.change.create')}
          </Button>
        ) : null}
        <Button onClick={() => void load()}>{t('common.refresh')}</Button>
      </Space>
      <Table<EmployeeChangeListItem>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={data}
        pagination={{
          current: query.current,
          pageSize: query.size,
          total,
          showSizeChanger: true,
          onChange: (page, pageSize) =>
            setQuery((prev) => ({ ...prev, current: page, size: pageSize })),
        }}
      />
      <Modal
        open={modalOpen}
        title={editing ? t('hr.change.modal.edit') : t('hr.change.modal.create')}
        width={640}
        onOk={() => void handleOk()}
        onCancel={() => {
          setModalOpen(false);
          setEditing(null);
        }}
        destroyOnClose
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="changeType"
            label={t('hr.change.changeType')}
            rules={[{ required: true, message: t('hr.change.pleaseSelectType') }]}
          >
            <Select
              options={Object.entries(TYPE_META).map(([value, label]) => ({ value, label }))}
              disabled={Boolean(editing)}
            />
          </Form.Item>
          <Form.Item
            name="employeeName"
            label={t('hr.change.field.employeeName')}
            rules={[{ required: true, message: t('hr.change.pleaseInputEmployeeName') }]}
          >
            <Input maxLength={64} />
          </Form.Item>
          <Form.Item name="userId" label={t('hr.change.field.userId')}>
            <InputNumber
              style={{ width: '100%' }}
              min={1}
              precision={0}
              placeholder={t('hr.change.userIdPlaceholder')}
            />
          </Form.Item>
          <Form.Item name="username" label={t('hr.change.field.username')}>
            <Input maxLength={64} placeholder={t('hr.change.usernamePlaceholder')} />
          </Form.Item>
          <Space size="middle" style={{ display: 'flex' }}>
            <Form.Item
              name="fromDeptId"
              label={t('hr.change.field.fromDeptId')}
              style={{ flex: 1 }}
            >
              <InputNumber
                style={{ width: '100%' }}
                min={1}
                precision={0}
                placeholder={t('hr.optional')}
              />
            </Form.Item>
            <Form.Item name="toDeptId" label={t('hr.change.field.toDeptId')} style={{ flex: 1 }}>
              <InputNumber
                style={{ width: '100%' }}
                min={1}
                precision={0}
                placeholder={t('hr.change.toDeptPlaceholder')}
              />
            </Form.Item>
          </Space>
          <Space size="middle" style={{ display: 'flex' }}>
            <Form.Item
              name="fromStatus"
              label={t('hr.change.field.fromStatus')}
              style={{ flex: 1 }}
            >
              <Select
                allowClear
                options={Object.entries(EMPLOYMENT_META).map(([value, label]) => ({
                  value,
                  label,
                }))}
              />
            </Form.Item>
            <Form.Item name="toStatus" label={t('hr.change.field.toStatus')} style={{ flex: 1 }}>
              <Select
                allowClear
                placeholder={t('hr.change.toStatusPlaceholder')}
                options={Object.entries(EMPLOYMENT_META).map(([value, label]) => ({
                  value,
                  label,
                }))}
              />
            </Form.Item>
          </Space>
          <Form.Item
            name="effectiveDate"
            label={t('hr.change.effectiveDate')}
            rules={[{ required: true, message: t('hr.change.pleaseSelectEffectiveDate') }]}
          >
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="reason" label={t('hr.change.field.reason')}>
            <Input.TextArea rows={2} maxLength={512} showCount placeholder={t('hr.optional')} />
          </Form.Item>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={2} maxLength={255} showCount placeholder={t('hr.optional')} />
          </Form.Item>
        </Form>
      </Modal>
      <Drawer
        open={drawerOpen}
        width={640}
        title={
          detail ? `${detail.changeNo} ${detail.changeTypeLabel ?? ''}` : t('hr.change.detailTitle')
        }
        onClose={() => setDrawerOpen(false)}
      >
        {detail ? (
          <Space direction="vertical" size="middle" style={{ width: '100%' }}>
            <Descriptions column={2} size="small" bordered>
              <Descriptions.Item label={t('common.employee')}>
                {detail.employeeName}
              </Descriptions.Item>
              <Descriptions.Item label={t('common.status')}>
                {STATUS_META[detail.status]
                  ? t(STATUS_META[detail.status].labelKey)
                  : detail.status}
              </Descriptions.Item>
              <Descriptions.Item label={t('hr.change.effectiveDate')}>
                {detail.effectiveDate || '-'}
              </Descriptions.Item>
              <Descriptions.Item label={t('common.applicant')}>
                {detail.applicantName || '-'}
              </Descriptions.Item>
              <Descriptions.Item label={t('hr.change.fromDept')}>
                {detail.fromDeptId ?? '-'}
              </Descriptions.Item>
              <Descriptions.Item label={t('hr.change.toDept')}>
                {detail.toDeptId ?? '-'}
              </Descriptions.Item>
              <Descriptions.Item label={t('hr.change.fromStatus')}>
                {detail.fromStatus && EMPLOYMENT_META[detail.fromStatus]
                  ? t(EMPLOYMENT_META[detail.fromStatus])
                  : '-'}
              </Descriptions.Item>
              <Descriptions.Item label={t('hr.change.toStatus')}>
                {detail.toStatus && EMPLOYMENT_META[detail.toStatus]
                  ? t(EMPLOYMENT_META[detail.toStatus])
                  : '-'}
              </Descriptions.Item>
              <Descriptions.Item label={t('common.reason')} span={2}>
                {detail.reason || '-'}
              </Descriptions.Item>
              <Descriptions.Item label={t('hr.change.executeResult')} span={2}>
                {detail.executeResult || '-'}
              </Descriptions.Item>
            </Descriptions>
            {detail.tasks && detail.tasks.length > 0 ? (
              <Table<EmployeeChangeTask>
                rowKey="id"
                size="small"
                pagination={false}
                dataSource={detail.tasks}
                columns={[
                  { title: t('hr.change.col.task'), dataIndex: 'taskName', key: 'taskName' },
                  {
                    title: t('common.status'),
                    dataIndex: 'status',
                    key: 'status',
                    width: 90,
                    render: (value?: string) => (
                      <Tag color={value === 'DONE' ? 'green' : 'default'}>
                        {value === 'DONE' ? t('dict.status.DONE') : t('dict.status.TODO')}
                      </Tag>
                    ),
                  },
                  {
                    title: t('common.actions'),
                    key: 'action',
                    width: 100,
                    render: (_value, task) =>
                      canManage && task.status === 'PENDING' ? (
                        <Button
                          type="link"
                          size="small"
                          onClick={() => void finishTask(detail.id, task)}
                        >
                          {t('hr.change.complete')}
                        </Button>
                      ) : null,
                  },
                ]}
              />
            ) : null}
          </Space>
        ) : null}
      </Drawer>
    </Space>
  );
}
