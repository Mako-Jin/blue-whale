// OA 打卡记录页：筛选查询 + 上班/下班打卡
import { useCallback, useEffect, useState } from 'react';
import { App, Button, DatePicker, InputNumber, Select, Space, Table, Tag } from 'antd';
import type { TableProps } from 'antd';
import type { Dayjs } from 'dayjs';
import { getCurrentUser } from '../../api/client';
import {
  pageRecords,
  punch,
  type OaAttendancePunchType,
  type OaAttendanceRecord,
  type OaAttendanceSource,
} from '../../api/attendance';
import type { MessageKey } from '../../i18n/messages';
import { useI18n } from '../../i18n';
import { tt } from '../../i18n/t';
import { labelOf } from '../../utils/dict';
import { hasPermission } from '../../utils/permission';

/** 打卡类型文案 */
const PUNCH_META: Record<OaAttendancePunchType, { textKey: MessageKey; color: string }> = {
  IN: { textKey: 'attendance.punchType.IN', color: 'blue' },
  OUT: { textKey: 'attendance.punchType.OUT', color: 'green' },
};

/** 来源文案 */
const SOURCE_META: Record<OaAttendanceSource, MessageKey> = {
  APP: 'attendance.source.APP',
  DEVICE: 'attendance.source.DEVICE',
  WEB: 'attendance.source.WEB',
};

export default function AttendancePunchPage() {
  const { t } = useI18n();
  const { message } = App.useApp();
  const user = getCurrentUser();
  const [data, setData] = useState<OaAttendanceRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [size, setSize] = useState(10);
  const [loading, setLoading] = useState(false);
  const [userId, setUserId] = useState<number | undefined>(
    typeof user?.userId === 'number' ? user.userId : undefined,
  );
  const [punchType, setPunchType] = useState<OaAttendancePunchType | ''>('');
  const [dateRange, setDateRange] = useState<[Dayjs, Dayjs] | null>(null);
  const [punching, setPunching] = useState(false);

  const canPunch = hasPermission('sys:oa:attendance:record:add');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageRecords({
        current,
        size,
        userId,
        punchType,
        dateFrom: dateRange?.[0].format('YYYY-MM-DD'),
        dateTo: dateRange?.[1].format('YYYY-MM-DD'),
      });
      setData(page.records);
      setTotal(page.total);
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('attendance.punch.queryFailed'));
      setData([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [current, size, userId, punchType, dateRange, message]);

  useEffect(() => {
    void load();
  }, [load]);

  const handlePunch = async (type: OaAttendancePunchType) => {
    setPunching(true);
    try {
      await punch({ punchType: type, source: 'WEB', userName: user?.nickname ?? user?.username });
      message.success(
        type === 'IN' ? t('attendance.punch.successIn') : t('attendance.punch.successOut'),
      );
      await load();
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('attendance.punch.failed'));
    } finally {
      setPunching(false);
    }
  };

  const columns: TableProps<OaAttendanceRecord>['columns'] = [
    { title: t('attendance.userId'), dataIndex: 'userId', key: 'userId', width: 100 },
    { title: t('attendance.userName'), dataIndex: 'userName', key: 'userName', width: 110 },
    {
      title: t('attendance.col.punchTime'),
      dataIndex: 'punchTime',
      key: 'punchTime',
      width: 180,
      render: (value: string) => value?.replace('T', ' ') ?? '-',
    },
    {
      title: t('common.type'),
      dataIndex: 'punchType',
      key: 'punchType',
      width: 90,
      render: (value: OaAttendancePunchType) => {
        const meta = PUNCH_META[value];
        return <Tag color={meta?.color ?? 'default'}>{meta ? t(meta.textKey) : value}</Tag>;
      },
    },
    {
      title: t('attendance.col.source'),
      dataIndex: 'source',
      key: 'source',
      width: 90,
      render: (value: OaAttendanceSource) => labelOf(SOURCE_META, value, t),
    },
    { title: t('attendance.col.address'), dataIndex: 'address', key: 'address', ellipsis: true },
    {
      title: t('attendance.col.deviceCode'),
      dataIndex: 'deviceCode',
      key: 'deviceCode',
      width: 130,
    },
    { title: t('common.remark'), dataIndex: 'remark', key: 'remark', width: 150, ellipsis: true },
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
          placeholder={t('attendance.placeholder.punchType')}
          style={{ width: 120 }}
          value={punchType || undefined}
          options={Object.entries(PUNCH_META).map(([value, meta]) => ({
            label: t(meta.textKey),
            value,
          }))}
          onChange={(value) => {
            setPunchType((value as OaAttendancePunchType) ?? '');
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
        {canPunch ? (
          <>
            <Button type="primary" loading={punching} onClick={() => void handlePunch('IN')}>
              {t('attendance.action.clockIn')}
            </Button>
            <Button loading={punching} onClick={() => void handlePunch('OUT')}>
              {t('attendance.action.clockOut')}
            </Button>
          </>
        ) : null}
        <Button onClick={() => void load()}>{t('common.refresh')}</Button>
      </Space>
      <Table<OaAttendanceRecord>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={data}
        scroll={{ x: 1200 }}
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
    </Space>
  );
}
