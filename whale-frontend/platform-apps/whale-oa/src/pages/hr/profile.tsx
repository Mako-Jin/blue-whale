// OA 员工档案页：档案筛选查询、按 userId 幂等保存弹窗与删除
import { useCallback, useEffect, useState } from 'react';
import {
  App,
  Button,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Space,
  Switch,
  Table,
  Tag,
} from 'antd';
import type { TableProps } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import {
  deleteProfile,
  pageProfiles,
  saveProfile,
  type EmployeeProfile,
  type EmployeeProfileSaveCommand,
  type EmploymentStatus,
} from '../../api/hr';
import { hasPermission } from '../../utils/permission';
import { useI18n } from '../../i18n';
import { tt } from '../../i18n/t';
import type { MessageKey } from '../../i18n/messages';

/** 在职状态文案与颜色 */
const STATUS_META: Record<EmploymentStatus, { labelKey: MessageKey; color: string }> = {
  ACTIVE: { labelKey: 'hr.profile.status.ACTIVE', color: 'green' },
  PROBATION: { labelKey: 'hr.profile.status.PROBATION', color: 'blue' },
  REGULAR: { labelKey: 'hr.profile.status.REGULAR', color: 'cyan' },
  LEFT: { labelKey: 'hr.profile.status.LEFT', color: 'default' },
};

/** 表单字段 */
interface FormValues {
  userId: number;
  employeeNo?: string;
  deptId?: number;
  hireDate?: Dayjs | null;
  regularDate?: Dayjs | null;
  birthday?: Dayjs | null;
  employmentStatus?: EmploymentStatus;
  leaveDate?: Dayjs | null;
  cultureVisible?: boolean;
  remark?: string;
}

/** 查询条件 */
interface Query {
  current: number;
  size: number;
  userId?: number;
  employeeNo: string;
  employmentStatus?: EmploymentStatus;
}

/** 日期字符串转 dayjs */
function toDayjs(value?: string): Dayjs | undefined {
  return value ? dayjs(value) : undefined;
}

export default function ProfileCenter() {
  const { message } = App.useApp();
  const { t } = useI18n();
  const [form] = Form.useForm<FormValues>();
  const [data, setData] = useState<EmployeeProfile[]>([]);
  const [total, setTotal] = useState(0);
  const [query, setQuery] = useState<Query>({ current: 1, size: 10, employeeNo: '' });
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<EmployeeProfile | null>(null);

  const canEdit = hasPermission('sys:oa:hr:profile:edit');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageProfiles({
        current: query.current,
        size: query.size,
        userId: query.userId,
        employeeNo: query.employeeNo || undefined,
        employmentStatus: query.employmentStatus,
      });
      setData(page.records);
      setTotal(page.total);
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('hr.profile.queryFailed'));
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
        userId: editing.userId,
        employeeNo: editing.employeeNo,
        deptId: editing.deptId,
        hireDate: toDayjs(editing.hireDate),
        regularDate: toDayjs(editing.regularDate),
        birthday: toDayjs(editing.birthday),
        employmentStatus: editing.employmentStatus,
        leaveDate: toDayjs(editing.leaveDate),
        cultureVisible: editing.cultureVisible,
        remark: editing.remark,
      });
    } else {
      form.resetFields();
      form.setFieldsValue({ employmentStatus: 'ACTIVE', cultureVisible: true });
    }
  }, [modalOpen, editing, form]);

  const openCreate = () => {
    setEditing(null);
    setModalOpen(true);
  };

  const openEdit = (record: EmployeeProfile) => {
    setEditing(record);
    setModalOpen(true);
  };

  const handleOk = async () => {
    const values = await form.validateFields();
    const payload: EmployeeProfileSaveCommand = {
      userId: values.userId,
      employeeNo: values.employeeNo?.trim() || undefined,
      deptId: values.deptId ?? undefined,
      hireDate: values.hireDate?.format('YYYY-MM-DD'),
      regularDate: values.regularDate?.format('YYYY-MM-DD'),
      birthday: values.birthday?.format('YYYY-MM-DD'),
      employmentStatus: values.employmentStatus,
      leaveDate: values.leaveDate?.format('YYYY-MM-DD'),
      cultureVisible: values.cultureVisible,
      remark: values.remark?.trim() || undefined,
    };
    try {
      await saveProfile(payload);
      message.success(t('leave.saveSuccess'));
      setModalOpen(false);
      setEditing(null);
      await load();
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('hr.profile.saveFailed'));
    }
  };

  const remove = async (record: EmployeeProfile) => {
    try {
      await deleteProfile(record.userId);
      message.success(t('common.deleted'));
      await load();
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('hr.profile.deleteFailed'));
    }
  };

  const columns: TableProps<EmployeeProfile>['columns'] = [
    { title: t('hr.field.userId'), dataIndex: 'userId', key: 'userId', width: 140 },
    {
      title: t('common.employeeNo'),
      dataIndex: 'employeeNo',
      key: 'employeeNo',
      width: 140,
      render: (value?: string) => value || '-',
    },
    {
      title: t('hr.profile.deptId'),
      dataIndex: 'deptId',
      key: 'deptId',
      width: 120,
      render: (value?: number) => value || '-',
    },
    {
      title: t('hr.profile.hireDate'),
      dataIndex: 'hireDate',
      key: 'hireDate',
      width: 120,
      render: (value?: string) => value || '-',
    },
    {
      title: t('hr.profile.regularDate'),
      dataIndex: 'regularDate',
      key: 'regularDate',
      width: 120,
      render: (value?: string) => value || '-',
    },
    {
      title: t('hr.profile.birthday'),
      dataIndex: 'birthday',
      key: 'birthday',
      width: 120,
      render: (value?: string) => value || '-',
    },
    {
      title: t('common.status'),
      dataIndex: 'employmentStatus',
      key: 'employmentStatus',
      width: 90,
      render: (value?: EmploymentStatus) => {
        if (!value) {
          return '-';
        }
        const meta = STATUS_META[value] ?? { labelKey: value as MessageKey, color: 'default' };
        return <Tag color={meta.color}>{t(meta.labelKey)}</Tag>;
      },
    },
    {
      title: t('hr.profile.cultureVisible'),
      dataIndex: 'cultureVisible',
      key: 'cultureVisible',
      width: 110,
      render: (value?: boolean) => (
        <Tag color={value ? 'green' : 'default'}>{value ? t('common.yes') : t('common.no')}</Tag>
      ),
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 140,
      render: (_value, record) => {
        if (!canEdit) {
          return null;
        }
        return (
          <Space size={4}>
            <Button type="link" size="small" onClick={() => openEdit(record)}>
              {t('common.edit')}
            </Button>
            <Popconfirm title={t('hr.profile.confirmDelete')} onConfirm={() => void remove(record)}>
              <Button type="link" size="small" danger>
                {t('common.delete')}
              </Button>
            </Popconfirm>
          </Space>
        );
      },
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <InputNumber
          placeholder={t('hr.field.userId')}
          style={{ width: 160 }}
          min={1}
          precision={0}
          value={query.userId}
          onChange={(value) =>
            setQuery((prev) => ({ ...prev, current: 1, userId: value ?? undefined }))
          }
        />
        <Input.Search
          allowClear
          placeholder={t('hr.profile.searchEmployeeNo')}
          style={{ width: 200 }}
          onSearch={(value) =>
            setQuery((prev) => ({ ...prev, current: 1, employeeNo: value.trim() }))
          }
        />
        <Select
          allowClear
          placeholder={t('hr.profile.employmentStatus')}
          style={{ width: 140 }}
          value={query.employmentStatus}
          options={Object.entries(STATUS_META).map(([value, meta]) => ({
            value,
            label: t(meta.labelKey),
          }))}
          onChange={(value) =>
            setQuery((prev) => ({
              ...prev,
              current: 1,
              employmentStatus: value as EmploymentStatus | undefined,
            }))
          }
        />
        {canEdit ? (
          <Button type="primary" onClick={openCreate}>
            {t('hr.profile.modal.create')}
          </Button>
        ) : null}
        <Button onClick={() => void load()}>{t('common.refresh')}</Button>
      </Space>
      <Table<EmployeeProfile>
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
        title={editing ? t('hr.profile.modal.edit') : t('hr.profile.modal.create')}
        onOk={() => void handleOk()}
        onCancel={() => {
          setModalOpen(false);
          setEditing(null);
        }}
        destroyOnClose
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="userId"
            label={t('hr.field.userId')}
            rules={[{ required: true, message: t('hr.field.pleaseInputUserId') }]}
          >
            <InputNumber
              style={{ width: '100%' }}
              min={1}
              precision={0}
              disabled={Boolean(editing)}
            />
          </Form.Item>
          <Form.Item name="employeeNo" label={t('common.employeeNo')}>
            <Input placeholder={t('hr.optional')} maxLength={64} />
          </Form.Item>
          <Form.Item name="deptId" label={t('hr.profile.deptId')}>
            <InputNumber
              style={{ width: '100%' }}
              min={1}
              precision={0}
              placeholder={t('hr.optional')}
            />
          </Form.Item>
          <Form.Item name="hireDate" label={t('hr.profile.hireDateLabel')}>
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="regularDate" label={t('hr.profile.regularDateLabel')}>
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="birthday" label={t('hr.profile.birthday')}>
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="employmentStatus" label={t('hr.profile.employmentStatus')}>
            <Select
              options={Object.entries(STATUS_META).map(([value, meta]) => ({
                value,
                label: t(meta.labelKey),
              }))}
            />
          </Form.Item>
          <Form.Item name="leaveDate" label={t('hr.profile.leaveDate')}>
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item
            name="cultureVisible"
            label={t('hr.profile.cultureVisible')}
            valuePropName="checked"
          >
            <Switch />
          </Form.Item>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={2} maxLength={255} showCount placeholder={t('hr.optional')} />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}
