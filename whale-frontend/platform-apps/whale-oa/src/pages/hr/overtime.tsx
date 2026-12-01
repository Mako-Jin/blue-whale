// OA 加班申请页：筛选查询、新增/编辑弹窗、撤销与删除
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
  Table,
  Tag,
  TimePicker,
} from 'antd';
import type { TableProps } from 'antd';
import dayjs from 'dayjs';
import type { Dayjs } from 'dayjs';
import {
  createOvertime,
  deleteOvertime,
  pageOvertimes,
  updateOvertime,
  updateOvertimeStatus,
  type OaOvertime,
  type OaOvertimeCompensation,
  type OaOvertimeInput,
  type OaOvertimeStatus,
} from '../../api/overtime';
import { hasPermission } from '../../utils/permission';
import { useI18n } from '../../i18n';
import { tt } from '../../i18n/t';
import type { MessageKey } from '../../i18n/messages';

/** 状态文案与颜色 */
const STATUS_META: Record<OaOvertimeStatus, { labelKey: MessageKey; color: string }> = {
  PENDING: { labelKey: 'dict.status.PENDING', color: 'processing' },
  APPROVED: { labelKey: 'dict.status.APPROVED', color: 'success' },
  REJECTED: { labelKey: 'dict.status.REJECTED', color: 'error' },
  CANCELLED: { labelKey: 'dict.status.CANCELLED', color: 'default' },
};

/** 补偿方式文案 */
const COMPENSATION_META: Record<OaOvertimeCompensation, MessageKey> = {
  COMP_TIME: 'hr.overtime.compensation.COMP_TIME',
  PAY: 'hr.overtime.compensation.PAY',
};

/** 表单字段 */
interface OvertimeFormValues {
  code: string;
  applicant: string;
  applicantId?: number;
  overtimeDate: Dayjs;
  timeRange: [Dayjs, Dayjs];
  compensation: OaOvertimeCompensation;
  projectName?: string;
  reason?: string;
  remark?: string;
}

/** 时段格式化为 HH:mm */
function formatTime(value?: string): string {
  return value ? value.slice(0, 5) : '-';
}

export default function OvertimePage() {
  const { message } = App.useApp();
  const { t } = useI18n();
  const [data, setData] = useState<OaOvertime[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [size, setSize] = useState(10);
  const [loading, setLoading] = useState(false);
  const [code, setCode] = useState('');
  const [status, setStatus] = useState<OaOvertimeStatus | ''>('');
  const [applicant, setApplicant] = useState('');
  const [dateRange, setDateRange] = useState<[Dayjs, Dayjs] | null>(null);

  const [editing, setEditing] = useState<OaOvertime | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm<OvertimeFormValues>();

  const canAdd = hasPermission('sys:oa:overtime:add');
  const canEdit = hasPermission('sys:oa:overtime:edit');
  const canDelete = hasPermission('sys:oa:overtime:delete');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageOvertimes({
        current,
        size,
        code: code.trim() || undefined,
        status,
        applicant: applicant.trim() || undefined,
        dateFrom: dateRange?.[0].format('YYYY-MM-DD'),
        dateTo: dateRange?.[1].format('YYYY-MM-DD'),
      });
      setData(page.records);
      setTotal(page.total);
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('hr.overtime.queryFailed'));
      setData([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [current, size, code, status, applicant, dateRange, message]);

  useEffect(() => {
    void load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({
      compensation: 'COMP_TIME',
      overtimeDate: dayjs(),
      timeRange: [dayjs().hour(18).minute(0), dayjs().hour(21).minute(0)],
    });
    setModalOpen(true);
  };

  const openEdit = (record: OaOvertime) => {
    setEditing(record);
    form.resetFields();
    form.setFieldsValue({
      code: record.code,
      applicant: record.applicant,
      applicantId: record.applicantId,
      overtimeDate: dayjs(record.overtimeDate),
      timeRange: [dayjs(`2000-01-01 ${record.startTime}`), dayjs(`2000-01-01 ${record.endTime}`)],
      compensation: record.compensation,
      projectName: record.projectName,
      reason: record.reason,
      remark: record.remark,
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    const values = await form.validateFields();
    const payload: OaOvertimeInput = {
      code: values.code.trim(),
      applicant: values.applicant.trim(),
      applicantId: values.applicantId,
      overtimeDate: values.overtimeDate.format('YYYY-MM-DD'),
      startTime: values.timeRange[0].format('HH:mm:ss'),
      endTime: values.timeRange[1].format('HH:mm:ss'),
      compensation: values.compensation,
      projectName: values.projectName?.trim() || undefined,
      reason: values.reason?.trim() || undefined,
      remark: values.remark?.trim() || undefined,
    };
    setSaving(true);
    try {
      if (editing) {
        await updateOvertime(editing.id, payload);
        message.success(t('hr.overtime.updated'));
      } else {
        await createOvertime(payload);
        message.success(t('hr.overtime.submitted'));
      }
      setModalOpen(false);
      await load();
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('hr.overtime.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = async (record: OaOvertime) => {
    try {
      await updateOvertimeStatus(record.id, 'CANCELLED');
      message.success(t('hr.overtime.cancelled'));
      await load();
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('hr.overtime.cancelFailed'));
    }
  };

  const handleDelete = async (record: OaOvertime) => {
    try {
      await deleteOvertime(record.id);
      message.success(t('hr.overtime.deleted'));
      await load();
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('hr.overtime.deleteFailed'));
    }
  };

  const columns: TableProps<OaOvertime>['columns'] = [
    { title: t('common.applyCode'), dataIndex: 'code', key: 'code', width: 170 },
    { title: t('common.applicant'), dataIndex: 'applicant', key: 'applicant', width: 120 },
    {
      title: t('hr.overtime.col.date'),
      dataIndex: 'overtimeDate',
      key: 'overtimeDate',
      width: 120,
    },
    {
      title: t('hr.overtime.col.timeRange'),
      key: 'period',
      width: 130,
      render: (_value, record) => `${formatTime(record.startTime)}-${formatTime(record.endTime)}`,
    },
    {
      title: t('hr.overtime.col.hours'),
      dataIndex: 'hours',
      key: 'hours',
      width: 110,
      render: (value: number) => value ?? '-',
    },
    {
      title: t('hr.overtime.col.compensation'),
      dataIndex: 'compensation',
      key: 'compensation',
      width: 100,
      render: (value: OaOvertimeCompensation) =>
        COMPENSATION_META[value] ? t(COMPENSATION_META[value]) : value,
    },
    {
      title: t('hr.overtime.col.project'),
      dataIndex: 'projectName',
      key: 'projectName',
      ellipsis: true,
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (value: OaOvertimeStatus) => {
        const meta = STATUS_META[value] ?? { labelKey: value as MessageKey, color: 'default' };
        return <Tag color={meta.color}>{t(meta.labelKey)}</Tag>;
      },
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 180,
      render: (_value, record) => {
        if (record.status !== 'PENDING') {
          return '-';
        }
        return (
          <Space size={4}>
            {canEdit ? (
              <>
                <Button type="link" size="small" onClick={() => openEdit(record)}>
                  {t('common.edit')}
                </Button>
                <Button type="link" size="small" onClick={() => void handleCancel(record)}>
                  {t('hr.overtime.cancel')}
                </Button>
              </>
            ) : null}
            {canDelete ? (
              <Popconfirm
                title={t('hr.overtime.confirmDelete')}
                onConfirm={() => void handleDelete(record)}
              >
                <Button type="link" size="small" danger>
                  {t('common.delete')}
                </Button>
              </Popconfirm>
            ) : null}
          </Space>
        );
      },
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Input
          allowClear
          placeholder={t('common.applyCode')}
          style={{ width: 180 }}
          value={code}
          onChange={(event) => {
            setCode(event.target.value);
            setCurrent(1);
          }}
        />
        <Input
          allowClear
          placeholder={t('hr.overtime.applicantAccount')}
          style={{ width: 160 }}
          value={applicant}
          onChange={(event) => {
            setApplicant(event.target.value);
            setCurrent(1);
          }}
        />
        <Select
          allowClear
          placeholder={t('common.status')}
          style={{ width: 140 }}
          value={status || undefined}
          options={Object.entries(STATUS_META).map(([value, meta]) => ({
            label: t(meta.labelKey),
            value,
          }))}
          onChange={(value) => {
            setStatus((value as OaOvertimeStatus) ?? '');
            setCurrent(1);
          }}
        />
        <DatePicker.RangePicker
          value={dateRange}
          onChange={(value) => {
            setDateRange(value as [Dayjs, Dayjs] | null);
            setCurrent(1);
          }}
        />
        {canAdd ? (
          <Button type="primary" onClick={openCreate}>
            {t('hr.overtime.modal.create')}
          </Button>
        ) : null}
        <Button onClick={() => void load()}>{t('common.refresh')}</Button>
      </Space>
      <Table<OaOvertime>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={data}
        pagination={{
          current,
          pageSize: size,
          total,
          showSizeChanger: true,
          onChange: (page, pageSize) => {
            setCurrent(page);
            setSize(pageSize);
          },
        }}
      />
      <Modal
        open={modalOpen}
        title={editing ? t('hr.overtime.modal.edit') : t('hr.overtime.modal.create')}
        onOk={() => void handleSave()}
        confirmLoading={saving}
        onCancel={() => setModalOpen(false)}
        destroyOnClose
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="code"
            label={t('common.applyCode')}
            rules={[{ required: true, message: t('hr.overtime.pleaseInputCode') }]}
          >
            <Input maxLength={64} placeholder={t('hr.overtime.codePlaceholder')} />
          </Form.Item>
          <Form.Item
            name="applicant"
            label={t('hr.overtime.applicantAccount')}
            rules={[{ required: true, message: t('hr.overtime.pleaseInputApplicant') }]}
          >
            <Input maxLength={64} />
          </Form.Item>
          <Form.Item name="applicantId" label={t('hr.overtime.field.applicantId')}>
            <InputNumber
              style={{ width: '100%' }}
              min={1}
              precision={0}
              placeholder={t('hr.overtime.applicantIdPlaceholder')}
            />
          </Form.Item>
          <Form.Item
            name="overtimeDate"
            label={t('hr.overtime.col.date')}
            rules={[{ required: true, message: t('hr.overtime.pleaseSelectDate') }]}
          >
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item
            name="timeRange"
            label={t('hr.overtime.timeRange')}
            rules={[{ required: true, message: t('hr.overtime.pleaseSelectTimeRange') }]}
          >
            <TimePicker.RangePicker
              style={{ width: '100%' }}
              format="HH:mm"
              minuteStep={30}
              order
            />
          </Form.Item>
          <Form.Item name="compensation" label={t('hr.overtime.col.compensation')}>
            <Select
              options={Object.entries(COMPENSATION_META).map(([value, labelKey]) => ({
                label: t(labelKey),
                value,
              }))}
            />
          </Form.Item>
          <Form.Item name="projectName" label={t('hr.overtime.projectName')}>
            <Input maxLength={128} placeholder={t('hr.optional')} />
          </Form.Item>
          <Form.Item name="reason" label={t('hr.overtime.reason')}>
            <Input.TextArea rows={2} maxLength={512} showCount placeholder={t('hr.optional')} />
          </Form.Item>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={2} maxLength={255} showCount placeholder={t('hr.optional')} />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}
