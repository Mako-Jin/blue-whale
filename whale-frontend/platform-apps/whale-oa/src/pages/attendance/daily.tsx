// OA 考勤日报页：筛选查询 + 按日期区间重算
import { useCallback, useEffect, useState } from 'react';
import { App, Button, DatePicker, Form, InputNumber, Modal, Select, Space, Table, Tag } from 'antd';
import type { TableProps } from 'antd';
import dayjs from 'dayjs';
import type { Dayjs } from 'dayjs';
import {
  pageDaily,
  recalculateDaily,
  type OaAttendanceDaily,
  type OaAttendanceDailyStatus,
} from '../../api/attendance';
import type { MessageKey } from '../../i18n/messages';
import { useI18n } from '../../i18n';
import { tt } from '../../i18n/t';
import { hasPermission } from '../../utils/permission';

/** 日报状态文案 */
const STATUS_META: Record<OaAttendanceDailyStatus, { textKey: MessageKey; color: string }> = {
  NORMAL: { textKey: 'attendance.dailyStatus.NORMAL', color: 'success' },
  LATE: { textKey: 'attendance.dailyStatus.LATE', color: 'warning' },
  EARLY: { textKey: 'attendance.dailyStatus.EARLY', color: 'warning' },
  LATE_AND_EARLY: { textKey: 'attendance.dailyStatus.LATE_AND_EARLY', color: 'error' },
  ABSENT: { textKey: 'attendance.dailyStatus.ABSENT', color: 'error' },
  LEAVE: { textKey: 'attendance.dailyStatus.LEAVE', color: 'blue' },
  OFFICIAL: { textKey: 'attendance.dailyStatus.OFFICIAL', color: 'purple' },
};

/** 时间字段去除日期前缀 */
function formatTime(value?: string): string {
  if (!value) {
    return '-';
  }
  const parts = value.split('T');
  return parts.length > 1 ? parts[1].slice(0, 5) : value;
}

export default function AttendanceDailyPage() {
  const { t } = useI18n();
  const { message } = App.useApp();
  const [data, setData] = useState<OaAttendanceDaily[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [size, setSize] = useState(10);
  const [loading, setLoading] = useState(false);
  const [userId, setUserId] = useState<number | undefined>();
  const [status, setStatus] = useState<OaAttendanceDailyStatus | ''>('');
  const [dateRange, setDateRange] = useState<[Dayjs, Dayjs] | null>(null);
  const [recalcOpen, setRecalcOpen] = useState(false);
  const [recalculating, setRecalculating] = useState(false);

  const [form] = Form.useForm<{ dateRange: [Dayjs, Dayjs]; userId?: number }>();

  const canRecalculate = hasPermission('sys:oa:attendance:daily:recalculate');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageDaily({
        current,
        size,
        userId,
        status,
        dateFrom: dateRange?.[0].format('YYYY-MM-DD'),
        dateTo: dateRange?.[1].format('YYYY-MM-DD'),
      });
      setData(page.records);
      setTotal(page.total);
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('attendance.daily.queryFailed'));
      setData([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [current, size, userId, status, dateRange, message]);

  useEffect(() => {
    void load();
  }, [load]);

  const openRecalculate = () => {
    form.resetFields();
    form.setFieldsValue({ dateRange: [dayjs().startOf('month'), dayjs()] });
    setRecalcOpen(true);
  };

  const handleRecalculate = async () => {
    const values = await form.validateFields();
    setRecalculating(true);
    try {
      const count = await recalculateDaily({
        dateFrom: values.dateRange[0].format('YYYY-MM-DD'),
        dateTo: values.dateRange[1].format('YYYY-MM-DD'),
        userId: values.userId,
      });
      message.success(t('attendance.daily.recalculated', { count }));
      setRecalcOpen(false);
      await load();
    } catch (error) {
      message.error(
        error instanceof Error ? error.message : t('attendance.daily.recalculateFailed'),
      );
    } finally {
      setRecalculating(false);
    }
  };

  const columns: TableProps<OaAttendanceDaily>['columns'] = [
    { title: t('common.date'), dataIndex: 'workDate', key: 'workDate', width: 120 },
    { title: t('attendance.userId'), dataIndex: 'userId', key: 'userId', width: 100 },
    { title: t('attendance.userName'), dataIndex: 'userName', key: 'userName', width: 110 },
    { title: t('attendance.col.shift'), dataIndex: 'shiftCode', key: 'shiftCode', width: 110 },
    {
      title: t('attendance.col.shiftRange'),
      key: 'shift',
      width: 130,
      render: (_value, record) => `${record.shiftStart ?? '-'} ~ ${record.shiftEnd ?? '-'}`,
    },
    {
      title: t('attendance.col.firstIn'),
      dataIndex: 'firstIn',
      key: 'firstIn',
      width: 110,
      render: (value: string) => formatTime(value),
    },
    {
      title: t('attendance.col.lastOut'),
      dataIndex: 'lastOut',
      key: 'lastOut',
      width: 110,
      render: (value: string) => formatTime(value),
    },
    {
      title: t('attendance.col.lateMinutes'),
      dataIndex: 'lateMinutes',
      key: 'lateMinutes',
      width: 90,
    },
    {
      title: t('attendance.col.earlyMinutes'),
      dataIndex: 'earlyMinutes',
      key: 'earlyMinutes',
      width: 90,
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 110,
      render: (value: OaAttendanceDailyStatus) => {
        const meta = STATUS_META[value];
        return <Tag color={meta?.color ?? 'default'}>{meta ? t(meta.textKey) : value}</Tag>;
      },
    },
    { title: t('common.remark'), dataIndex: 'remark', key: 'remark', ellipsis: true },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <InputNumber
          min={1}
          precision={0}
          placeholder={t('attendance.userId')}
          style={{ width: 120 }}
          value={userId}
          onChange={(value) => {
            setUserId(value ?? undefined);
            setCurrent(1);
          }}
        />
        <Select
          allowClear
          placeholder={t('common.status')}
          style={{ width: 140 }}
          value={status || undefined}
          options={Object.entries(STATUS_META).map(([value, meta]) => ({
            label: t(meta.textKey),
            value,
          }))}
          onChange={(value) => {
            setStatus((value as OaAttendanceDailyStatus) ?? '');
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
        {canRecalculate ? (
          <Button type="primary" onClick={openRecalculate}>
            {t('attendance.daily.recalculate')}
          </Button>
        ) : null}
        <Button onClick={() => void load()}>{t('common.refresh')}</Button>
      </Space>
      <Table<OaAttendanceDaily>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={data}
        scroll={{ x: 1300 }}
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
        open={recalcOpen}
        title={t('attendance.daily.recalcTitle')}
        onOk={() => void handleRecalculate()}
        confirmLoading={recalculating}
        onCancel={() => setRecalcOpen(false)}
        destroyOnClose
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="dateRange"
            label={t('attendance.daily.recalcRange')}
            rules={[{ required: true, message: t('attendance.daily.recalcRangeRequired') }]}
          >
            <DatePicker.RangePicker style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="userId" label={t('attendance.daily.userId')}>
            <InputNumber
              style={{ width: '100%' }}
              min={1}
              precision={0}
              placeholder={t('attendance.daily.userIdPlaceholder')}
            />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}
