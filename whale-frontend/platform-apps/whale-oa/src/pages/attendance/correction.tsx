// OA 补卡与异常页：补卡申请（提交/审批/驳回）与考勤异常（确认/豁免）
import { useCallback, useEffect, useState } from 'react';
import { App, Button, DatePicker, Form, Input, Modal, Select, Space, Table, Tabs, Tag } from 'antd';
import type { TableProps } from 'antd';
import dayjs from 'dayjs';
import type { Dayjs } from 'dayjs';
import {
  createCorrection,
  handleException,
  pageCorrections,
  pageExceptions,
  updateCorrectionStatus,
  type OaAttendanceCorrection,
  type OaAttendanceCorrectionStatus,
  type OaAttendanceException,
  type OaAttendanceExceptionStatus,
  type OaAttendanceExceptionType,
  type OaAttendancePunchType,
} from '../../api/attendance';
import { getCurrentUser } from '../../api/client';
import type { MessageKey } from '../../i18n/messages';
import { useI18n } from '../../i18n';
import { tt } from '../../i18n/t';
import { enumOptions, FLOW_STATUS_LABEL_KEYS, labelOf, type LabelTable } from '../../utils/dict';
import { hasPermission } from '../../utils/permission';

/** 补卡状态文案（四态审批流复用共享枚举，仅颜色本页自定） */
const CORRECTION_META: Record<
  OaAttendanceCorrectionStatus,
  { textKey: MessageKey; color: string }
> = {
  PENDING: { textKey: 'dict.status.PENDING', color: 'processing' },
  APPROVED: { textKey: 'dict.status.APPROVED', color: 'success' },
  REJECTED: { textKey: 'dict.status.REJECTED', color: 'error' },
  CANCELLED: { textKey: 'dict.status.CANCELLED', color: 'default' },
};

/** 异常类型文案 */
const EXCEPTION_TYPE_LABEL_KEYS: LabelTable = {
  LATE: 'attendance.exceptionType.LATE',
  EARLY: 'attendance.exceptionType.EARLY',
  ABSENT: 'attendance.exceptionType.ABSENT',
};

/** 异常状态文案 */
const EXCEPTION_META: Record<OaAttendanceExceptionStatus, { textKey: MessageKey; color: string }> =
  {
    PENDING: { textKey: 'attendance.exceptionStatus.PENDING', color: 'processing' },
    CONFIRMED: { textKey: 'attendance.exceptionStatus.CONFIRMED', color: 'success' },
    WAIVED: { textKey: 'attendance.exceptionStatus.WAIVED', color: 'default' },
  };

/** 补卡表单值 */
interface CorrectionFormValues {
  workDate: Dayjs;
  punchTime: Dayjs;
  punchType: OaAttendancePunchType;
  reason?: string;
  userName?: string;
}

export default function AttendanceCorrectionPage() {
  const { t } = useI18n();
  const { message } = App.useApp();
  const user = getCurrentUser();

  const [corrections, setCorrections] = useState<OaAttendanceCorrection[]>([]);
  const [correctionTotal, setCorrectionTotal] = useState(0);
  const [correctionPage, setCorrectionPage] = useState(1);
  const [correctionStatus, setCorrectionStatus] = useState<OaAttendanceCorrectionStatus | ''>('');
  const [correctionRange, setCorrectionRange] = useState<[Dayjs, Dayjs] | null>(null);

  const [exceptions, setExceptions] = useState<OaAttendanceException[]>([]);
  const [exceptionTotal, setExceptionTotal] = useState(0);
  const [exceptionPage, setExceptionPage] = useState(1);
  const [exceptionType, setExceptionType] = useState<OaAttendanceExceptionType | ''>('');
  const [exceptionStatus, setExceptionStatus] = useState<OaAttendanceExceptionStatus | ''>('');

  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm<CorrectionFormValues>();

  const canCreate = hasPermission('sys:oa:attendance:correction:edit');
  const canHandle = hasPermission('sys:oa:attendance:exception:handle');

  const loadCorrections = useCallback(async () => {
    try {
      const page = await pageCorrections({
        current: correctionPage,
        size: 10,
        status: correctionStatus,
        dateFrom: correctionRange?.[0].format('YYYY-MM-DD'),
        dateTo: correctionRange?.[1].format('YYYY-MM-DD'),
      });
      setCorrections(page.records);
      setCorrectionTotal(page.total);
    } catch (error) {
      message.error(
        error instanceof Error ? error.message : tt('attendance.correction.queryFailed'),
      );
      setCorrections([]);
      setCorrectionTotal(0);
    }
  }, [correctionPage, correctionStatus, correctionRange, message]);

  const loadExceptions = useCallback(async () => {
    try {
      const page = await pageExceptions({
        current: exceptionPage,
        size: 10,
        type: exceptionType,
        status: exceptionStatus,
      });
      setExceptions(page.records);
      setExceptionTotal(page.total);
    } catch (error) {
      message.error(
        error instanceof Error ? error.message : tt('attendance.exception.queryFailed'),
      );
      setExceptions([]);
      setExceptionTotal(0);
    }
  }, [exceptionPage, exceptionType, exceptionStatus, message]);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      await Promise.all([loadCorrections(), loadExceptions()]);
    } finally {
      setLoading(false);
    }
  }, [loadCorrections, loadExceptions]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const openCreate = () => {
    form.resetFields();
    form.setFieldsValue({
      workDate: dayjs(),
      punchTime: dayjs(),
      punchType: 'IN',
      userName: user?.nickname ?? user?.username,
    });
    setModalOpen(true);
  };

  const handleCreate = async () => {
    const values = await form.validateFields();
    setSaving(true);
    try {
      await createCorrection({
        workDate: values.workDate.format('YYYY-MM-DD'),
        punchTime: values.punchTime.format('YYYY-MM-DDTHH:mm:ss'),
        punchType: values.punchType,
        reason: values.reason?.trim() || undefined,
        userName: values.userName?.trim() || undefined,
      });
      message.success(t('attendance.correction.submitted'));
      setModalOpen(false);
      await refresh();
    } catch (error) {
      message.error(
        error instanceof Error ? error.message : t('attendance.correction.submitFailed'),
      );
    } finally {
      setSaving(false);
    }
  };

  const changeCorrection = async (
    record: OaAttendanceCorrection,
    status: string,
    successKey: MessageKey,
  ) => {
    try {
      await updateCorrectionStatus(record.id, status);
      message.success(t(successKey));
      await refresh();
    } catch (error) {
      message.error(
        error instanceof Error ? error.message : t('attendance.correction.handleFailed'),
      );
    }
  };

  const changeException = async (
    record: OaAttendanceException,
    status: string,
    successKey: MessageKey,
  ) => {
    try {
      await handleException(record.id, status);
      message.success(t(successKey));
      await refresh();
    } catch (error) {
      message.error(
        error instanceof Error ? error.message : t('attendance.exception.handleFailed'),
      );
    }
  };

  const correctionColumns: TableProps<OaAttendanceCorrection>['columns'] = [
    { title: t('attendance.col.correctionCode'), dataIndex: 'code', key: 'code', width: 170 },
    { title: t('attendance.userName'), dataIndex: 'userName', key: 'userName', width: 110 },
    { title: t('attendance.col.workDate'), dataIndex: 'workDate', key: 'workDate', width: 120 },
    {
      title: t('attendance.col.correctionTime'),
      dataIndex: 'punchTime',
      key: 'punchTime',
      width: 180,
      render: (value: string) => value?.replace('T', ' ') ?? '-',
    },
    { title: t('common.type'), dataIndex: 'punchType', key: 'punchType', width: 80 },
    { title: t('common.reason'), dataIndex: 'reason', key: 'reason', ellipsis: true },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (value: OaAttendanceCorrectionStatus) => {
        const meta = CORRECTION_META[value];
        return <Tag color={meta?.color ?? 'default'}>{meta ? t(meta.textKey) : value}</Tag>;
      },
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 170,
      render: (_value, record) => {
        if (record.status !== 'PENDING' || !canHandle) {
          return '-';
        }
        return (
          <Space size={4}>
            <Button
              type="link"
              size="small"
              onClick={() =>
                void changeCorrection(record, 'APPROVED', 'attendance.correction.approved')
              }
            >
              {t('attendance.action.approve')}
            </Button>
            <Button
              type="link"
              size="small"
              danger
              onClick={() =>
                void changeCorrection(record, 'REJECTED', 'attendance.correction.rejected')
              }
            >
              {t('attendance.action.reject')}
            </Button>
          </Space>
        );
      },
    },
  ];

  const exceptionColumns: TableProps<OaAttendanceException>['columns'] = [
    { title: t('common.date'), dataIndex: 'workDate', key: 'workDate', width: 120 },
    { title: t('attendance.userId'), dataIndex: 'userId', key: 'userId', width: 100 },
    { title: t('attendance.userName'), dataIndex: 'userName', key: 'userName', width: 110 },
    {
      title: t('common.type'),
      dataIndex: 'type',
      key: 'type',
      width: 90,
      render: (value: OaAttendanceExceptionType) => labelOf(EXCEPTION_TYPE_LABEL_KEYS, value, t),
    },
    {
      title: t('common.description'),
      dataIndex: 'description',
      key: 'description',
      ellipsis: true,
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (value: OaAttendanceExceptionStatus) => {
        const meta = EXCEPTION_META[value];
        return <Tag color={meta?.color ?? 'default'}>{meta ? t(meta.textKey) : value}</Tag>;
      },
    },
    { title: t('attendance.col.handler'), dataIndex: 'handler', key: 'handler', width: 110 },
    {
      title: t('common.actions'),
      key: 'action',
      width: 170,
      render: (_value, record) => {
        if (record.status !== 'PENDING' || !canHandle) {
          return '-';
        }
        return (
          <Space size={4}>
            <Button
              type="link"
              size="small"
              onClick={() =>
                void changeException(record, 'CONFIRMED', 'attendance.exception.confirmed')
              }
            >
              {t('attendance.action.confirm')}
            </Button>
            <Button
              type="link"
              size="small"
              onClick={() => void changeException(record, 'WAIVED', 'attendance.exception.waived')}
            >
              {t('attendance.action.waive')}
            </Button>
          </Space>
        );
      },
    },
  ];

  return (
    <>
      <Tabs
        items={[
          {
            key: 'corrections',
            label: t('attendance.tab.corrections'),
            children: (
              <Space direction="vertical" size="middle" style={{ width: '100%' }}>
                <Space wrap>
                  <Select
                    allowClear
                    placeholder={t('common.status')}
                    style={{ width: 130 }}
                    value={correctionStatus || undefined}
                    options={enumOptions(FLOW_STATUS_LABEL_KEYS, t)}
                    onChange={(value) => {
                      setCorrectionStatus((value as OaAttendanceCorrectionStatus) ?? '');
                      setCorrectionPage(1);
                    }}
                  />
                  <DatePicker.RangePicker
                    value={correctionRange}
                    onChange={(value) => {
                      setCorrectionRange(value as [Dayjs, Dayjs] | null);
                      setCorrectionPage(1);
                    }}
                  />
                  {canCreate ? (
                    <Button type="primary" onClick={openCreate}>
                      {t('attendance.correction.create')}
                    </Button>
                  ) : null}
                  <Button onClick={() => void refresh()}>{t('common.refresh')}</Button>
                </Space>
                <Table<OaAttendanceCorrection>
                  rowKey="id"
                  loading={loading}
                  columns={correctionColumns}
                  dataSource={corrections}
                  scroll={{ x: 1300 }}
                  pagination={{
                    current: correctionPage,
                    pageSize: 10,
                    total: correctionTotal,
                    onChange: (page) => setCorrectionPage(page),
                  }}
                />
              </Space>
            ),
          },
          {
            key: 'exceptions',
            label: t('attendance.tab.exceptions'),
            children: (
              <Space direction="vertical" size="middle" style={{ width: '100%' }}>
                <Space wrap>
                  <Select
                    allowClear
                    placeholder={t('attendance.placeholder.exceptionType')}
                    style={{ width: 130 }}
                    value={exceptionType || undefined}
                    options={enumOptions(EXCEPTION_TYPE_LABEL_KEYS, t)}
                    onChange={(value) => {
                      setExceptionType((value as OaAttendanceExceptionType) ?? '');
                      setExceptionPage(1);
                    }}
                  />
                  <Select
                    allowClear
                    placeholder={t('attendance.placeholder.exceptionStatus')}
                    style={{ width: 130 }}
                    value={exceptionStatus || undefined}
                    options={Object.entries(EXCEPTION_META).map(([value, meta]) => ({
                      label: t(meta.textKey),
                      value,
                    }))}
                    onChange={(value) => {
                      setExceptionStatus((value as OaAttendanceExceptionStatus) ?? '');
                      setExceptionPage(1);
                    }}
                  />
                  <Button onClick={() => void refresh()}>{t('common.refresh')}</Button>
                </Space>
                <Table<OaAttendanceException>
                  rowKey="id"
                  loading={loading}
                  columns={exceptionColumns}
                  dataSource={exceptions}
                  scroll={{ x: 1100 }}
                  pagination={{
                    current: exceptionPage,
                    pageSize: 10,
                    total: exceptionTotal,
                    onChange: (page) => setExceptionPage(page),
                  }}
                />
              </Space>
            ),
          },
        ]}
      />
      <Modal
        open={modalOpen}
        title={t('attendance.correction.modalTitle')}
        onOk={() => void handleCreate()}
        confirmLoading={saving}
        onCancel={() => setModalOpen(false)}
        destroyOnClose
      >
        <Form form={form} layout="vertical">
          <Space size="middle" style={{ display: 'flex' }}>
            <Form.Item
              name="workDate"
              label={t('attendance.col.workDate')}
              rules={[{ required: true, message: t('attendance.required.workDate') }]}
              style={{ flex: 1 }}
            >
              <DatePicker style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item
              name="punchTime"
              label={t('attendance.col.correctionTime')}
              rules={[{ required: true, message: t('attendance.required.correctionTime') }]}
              style={{ flex: 1 }}
            >
              <DatePicker showTime style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item
              name="punchType"
              label={t('attendance.field.correctionPunchType')}
              style={{ flex: 1 }}
            >
              <Select
                options={[
                  { label: t('attendance.punchType.IN'), value: 'IN' },
                  { label: t('attendance.punchType.OUT'), value: 'OUT' },
                ]}
              />
            </Form.Item>
          </Space>
          <Form.Item name="userName" label={t('attendance.userName')}>
            <Input maxLength={64} placeholder={t('attendance.optional')} />
          </Form.Item>
          <Form.Item name="reason" label={t('attendance.correctionReason')}>
            <Input.TextArea
              rows={3}
              maxLength={512}
              showCount
              placeholder={t('attendance.placeholder.correctionReason')}
            />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}
