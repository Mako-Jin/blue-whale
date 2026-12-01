// OA 协同 - 日程：月视图、共享/公开可见性、共享名单与临近提醒（会议按参会人同步展示）
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  App,
  Button,
  Calendar,
  DatePicker,
  Descriptions,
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
  Tooltip,
} from 'antd';
import type { TableProps } from 'antd';
import dayjs from 'dayjs';
import type { Dayjs } from 'dayjs';
import {
  createCalendar,
  deleteCalendar,
  getCalendar,
  listCalendarReminders,
  pageCalendars,
  replaceCalendarShares,
  updateCalendar,
  type OaCalendarDetail,
  type OaCalendarEntry,
  type OaCalendarInput,
  type OaCalendarShare,
  type OaCalendarVisibility,
} from '../../api/calendar';
import { pageMeetings, type OaMeeting } from '../../api/collab';
import { getCurrentUser } from '../../api/client';
import { hasPermission } from '../../utils/permission';
import { useI18n } from '../../i18n';
import type { MessageKey } from '../../i18n/messages';
import { tt } from '../../i18n/t';

/** 可见性文案 */
const VISIBILITY_META: Record<OaCalendarVisibility, { labelKey: MessageKey; color: string }> = {
  PRIVATE: { labelKey: 'collab.calendar.visibility.PRIVATE', color: 'default' },
  SHARED: { labelKey: 'collab.calendar.visibility.SHARED', color: 'purple' },
  PUBLIC: { labelKey: 'collab.calendar.visibility.PUBLIC', color: 'blue' },
};

/** 提醒选项（分钟）：标签只存词条键，渲染期现翻 */
const REMIND_OPTIONS: { labelKey: MessageKey; value: number }[] = [
  { labelKey: 'collab.calendar.remind.NONE', value: 0 },
  { labelKey: 'collab.calendar.remind.5', value: 5 },
  { labelKey: 'collab.calendar.remind.10', value: 10 },
  { labelKey: 'collab.calendar.remind.15', value: 15 },
  { labelKey: 'collab.calendar.remind.30', value: 30 },
  { labelKey: 'collab.calendar.remind.60', value: 60 },
  { labelKey: 'collab.calendar.remind.1440', value: 1440 },
];

/** 日程表单值 */
interface CalendarFormValues {
  title: string;
  description?: string;
  location?: string;
  timeRange: [Dayjs, Dayjs];
  allDay?: number;
  visibility: OaCalendarVisibility;
  remindMinutes?: number;
}

/** 共享表单值 */
interface ShareFormValues {
  users?: { userId?: number; userName?: string }[];
}

/** 月视图事件（个人日程 + 会议同步） */
interface DayEvent {
  key: string;
  dateKey: string;
  title: string;
  timeText: string;
  meeting: boolean;
  entry?: OaCalendarEntry;
}

/** 时间格式化为展示文本 */
function timeText(value?: string): string {
  return value ? value.replace('T', ' ').slice(0, 16) : '-';
}

export default function CollabCalendarPage() {
  const { message } = App.useApp();
  const { t } = useI18n();
  const user = getCurrentUser();
  const userId = typeof user?.userId === 'number' ? user.userId : undefined;

  const [month, setMonth] = useState(dayjs());
  const [selected, setSelected] = useState(dayjs());
  const [entries, setEntries] = useState<OaCalendarEntry[]>([]);
  const [meetings, setMeetings] = useState<OaMeeting[]>([]);
  const [reminders, setReminders] = useState<OaCalendarEntry[]>([]);
  const [keyword, setKeyword] = useState('');
  const [visibility, setVisibility] = useState<OaCalendarVisibility | ''>('');
  const [loading, setLoading] = useState(false);

  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState<OaCalendarEntry | null>(null);
  const [shareModal, setShareModal] = useState(false);
  const [shareTarget, setShareTarget] = useState<OaCalendarEntry | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [detail, setDetail] = useState<OaCalendarDetail | null>(null);
  const [saving, setSaving] = useState(false);

  const [form] = Form.useForm<CalendarFormValues>();
  const [shareForm] = Form.useForm<ShareFormValues>();

  const canManage = hasPermission('sys:oa:calendar:manage');
  const canReminder = hasPermission('sys:oa:calendar:reminder');
  const canMeeting = hasPermission('sys:oa:meeting:list');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const dateFrom = month.startOf('month').format('YYYY-MM-DD');
      const dateTo = month.endOf('month').format('YYYY-MM-DD');
      const [page, reminderList] = await Promise.all([
        pageCalendars({
          current: 1,
          size: 200,
          keyword: keyword.trim() || undefined,
          visibility,
          dateFrom,
          dateTo,
        }),
        canReminder ? listCalendarReminders(30) : Promise.resolve([]),
      ]);
      setEntries(page.records);
      setReminders(reminderList);
      if (canMeeting && userId !== undefined) {
        const meetingPage = await pageMeetings({
          current: 1,
          size: 200,
          participantId: userId,
          dateFrom,
          dateTo,
        });
        setMeetings(meetingPage.records.filter((item) => item.status !== 'CANCELLED'));
      } else {
        setMeetings([]);
      }
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('collab.calendar.loadFailed'));
      setEntries([]);
      setMeetings([]);
      setReminders([]);
    } finally {
      setLoading(false);
    }
  }, [month, keyword, visibility, canReminder, canMeeting, userId, message]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const dayEvents = useMemo<DayEvent[]>(() => {
    const fromEntries = entries.map<DayEvent>((entry) => ({
      key: `calendar-${entry.id}`,
      dateKey: dayjs(entry.startTime).format('YYYY-MM-DD'),
      title: entry.title,
      timeText: entry.allDay
        ? tt('collab.calendar.allDay')
        : `${dayjs(entry.startTime).format('HH:mm')} - ${dayjs(entry.endTime).format('HH:mm')}`,
      meeting: false,
      entry,
    }));
    const fromMeetings = meetings.map<DayEvent>((meeting) => ({
      key: `meeting-${meeting.id}`,
      dateKey: dayjs(meeting.startTime).format('YYYY-MM-DD'),
      title: tt('collab.calendar.meetingEvent', { title: meeting.title }),
      timeText: `${dayjs(meeting.startTime).format('HH:mm')} - ${dayjs(meeting.endTime).format('HH:mm')}`,
      meeting: true,
    }));
    return [...fromEntries, ...fromMeetings].sort((left, right) =>
      left.timeText.localeCompare(right.timeText),
    );
  }, [entries, meetings]);

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    const base = selected.hour(9).minute(0).second(0);
    form.setFieldsValue({
      timeRange: [base, base.add(1, 'hour')],
      visibility: 'PRIVATE',
      remindMinutes: 0,
    });
    setModal(true);
  };

  const openEdit = (entry: OaCalendarEntry) => {
    setEditing(entry);
    form.resetFields();
    form.setFieldsValue({
      title: entry.title,
      description: entry.description,
      location: entry.location,
      timeRange: [dayjs(entry.startTime), dayjs(entry.endTime)],
      allDay: entry.allDay ?? 0,
      visibility: entry.visibility,
      remindMinutes: entry.remindMinutes ?? 0,
    });
    setModal(true);
  };

  const save = async () => {
    const values = await form.validateFields();
    const payload: OaCalendarInput = {
      title: values.title.trim(),
      description: values.description?.trim() || undefined,
      location: values.location?.trim() || undefined,
      startTime: values.timeRange[0].format('YYYY-MM-DDTHH:mm:ss'),
      endTime: values.timeRange[1].format('YYYY-MM-DDTHH:mm:ss'),
      allDay: values.allDay ?? 0,
      visibility: values.visibility,
      remindMinutes: values.remindMinutes ?? 0,
    };
    setSaving(true);
    try {
      if (editing) {
        await updateCalendar(editing.id, payload);
        message.success(t('collab.calendar.updated'));
      } else {
        await createCalendar(payload);
        message.success(t('collab.calendar.created'));
      }
      setModal(false);
      await loadData();
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('collab.calendar.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!detail) {
      return;
    }
    try {
      await deleteCalendar(detail.id);
      message.success(t('collab.calendar.deleted'));
      setDetailOpen(false);
      await loadData();
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('collab.calendar.deleteFailed'));
    }
  };

  const openDetail = async (entry: OaCalendarEntry) => {
    setDetailOpen(true);
    try {
      setDetail(await getCalendar(entry.id));
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('collab.calendar.detailLoadFailed'));
    }
  };

  const openShare = async (entry: OaCalendarEntry) => {
    setShareTarget(entry);
    shareForm.resetFields();
    try {
      const data = await getCalendar(entry.id);
      shareForm.setFieldsValue({
        users: (data.shares ?? []).map((item) => ({
          userId: item.userId,
          userName: item.userName,
        })),
      });
      setShareModal(true);
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('collab.calendar.sharesLoadFailed'));
    }
  };

  const saveShares = async () => {
    if (!shareTarget) {
      return;
    }
    const values = await shareForm.validateFields();
    const users: OaCalendarShare[] = (values.users ?? [])
      .filter((item) => item?.userId !== undefined)
      .map((item) => ({
        userId: item.userId as number,
        userName: item.userName?.trim() || undefined,
      }));
    setSaving(true);
    try {
      await replaceCalendarShares(shareTarget.id, users);
      message.success(t('collab.calendar.sharesSaved'));
      setShareModal(false);
      await loadData();
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('collab.calendar.sharesSaveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const shareColumns: TableProps<OaCalendarShare>['columns'] = [
    { title: t('collab.field.userId'), dataIndex: 'userId', key: 'userId', width: 100 },
    {
      title: t('collab.field.userName'),
      dataIndex: 'userName',
      key: 'userName',
      render: (value?: string) => value ?? '-',
    },
  ];

  return (
    <>
      <Space direction="vertical" size="middle" style={{ width: '100%' }}>
        {reminders.length > 0 ? (
          <Alert
            type="info"
            showIcon
            message={t('collab.calendar.remindAlert', { count: reminders.length })}
            description={reminders
              .map((item) => `${dayjs(item.startTime).format('HH:mm')} ${item.title}`)
              .join('；')}
          />
        ) : null}
        <Space wrap>
          <Input
            allowClear
            placeholder={t('collab.calendar.keyword')}
            style={{ width: 200 }}
            value={keyword}
            onChange={(event) => setKeyword(event.target.value)}
          />
          <Select
            allowClear
            placeholder={t('collab.calendar.visibilityLabel')}
            style={{ width: 130 }}
            value={visibility || undefined}
            options={Object.entries(VISIBILITY_META).map(([value, meta]) => ({
              label: t(meta.labelKey),
              value,
            }))}
            onChange={(value) => setVisibility((value as OaCalendarVisibility) ?? '')}
          />
          {canManage ? (
            <Button type="primary" onClick={openCreate}>
              {t('collab.calendar.create')}
            </Button>
          ) : null}
          <Button loading={loading} onClick={() => void loadData()}>
            {t('common.refresh')}
          </Button>
        </Space>
        <Calendar
          value={selected}
          onSelect={(value) => {
            setSelected(value);
            if (value.month() !== month.month() || value.year() !== month.year()) {
              setMonth(value);
            }
          }}
          onPanelChange={(value) => {
            setSelected(value);
            setMonth(value);
          }}
          cellRender={(value, info) => {
            if (info.type !== 'date') {
              return info.originNode;
            }
            const list = dayEvents.filter((item) => item.dateKey === value.format('YYYY-MM-DD'));
            if (list.length === 0) {
              return info.originNode;
            }
            return (
              <div>
                {info.originNode}
                {list.slice(0, 2).map((item) => (
                  <Tooltip key={item.key} title={`${item.timeText} ${item.title}`}>
                    <div
                      onClick={(event) => {
                        event.stopPropagation();
                        if (item.entry) {
                          void openDetail(item.entry);
                        } else {
                          message.info(t('collab.calendar.meetingHint'));
                        }
                      }}
                      style={{
                        fontSize: 12,
                        lineHeight: '18px',
                        marginTop: 2,
                        padding: '0 4px',
                        overflow: 'hidden',
                        whiteSpace: 'nowrap',
                        textOverflow: 'ellipsis',
                        color: item.meeting ? '#1677ff' : '#389e0d',
                        cursor: 'pointer',
                      }}
                    >
                      {item.title}
                    </div>
                  </Tooltip>
                ))}
                {list.length > 2 ? (
                  <div style={{ fontSize: 12, color: '#999', padding: '0 4px' }}>
                    +{list.length - 2}
                  </div>
                ) : null}
              </div>
            );
          }}
        />
      </Space>
      <Modal
        open={modal}
        title={editing ? t('collab.calendar.editTitle') : t('collab.calendar.create')}
        width={640}
        onOk={() => void save()}
        confirmLoading={saving}
        onCancel={() => setModal(false)}
        destroyOnClose
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="title"
            label={t('collab.calendar.titleLabel')}
            rules={[{ required: true, message: t('collab.calendar.titleRequired') }]}
          >
            <Input maxLength={128} />
          </Form.Item>
          <Form.Item
            name="timeRange"
            label={t('collab.calendar.time')}
            rules={[{ required: true, message: t('collab.calendar.timeRequired') }]}
          >
            <DatePicker.RangePicker showTime style={{ width: '100%' }} format="YYYY-MM-DD HH:mm" />
          </Form.Item>
          <Space size="middle" style={{ display: 'flex' }}>
            <Form.Item
              name="visibility"
              label={t('collab.calendar.visibilityLabel')}
              style={{ flex: 1 }}
            >
              <Select
                options={Object.entries(VISIBILITY_META).map(([value, meta]) => ({
                  label: t(meta.labelKey),
                  value,
                }))}
              />
            </Form.Item>
            <Form.Item
              name="remindMinutes"
              label={t('collab.calendar.reminder')}
              style={{ flex: 1 }}
            >
              <Select
                options={REMIND_OPTIONS.map((item) => ({
                  label: t(item.labelKey),
                  value: item.value,
                }))}
              />
            </Form.Item>
            <Form.Item name="allDay" label={t('collab.calendar.allDay')} style={{ flex: 1 }}>
              <Select
                options={[
                  { label: t('common.no'), value: 0 },
                  { label: t('common.yes'), value: 1 },
                ]}
              />
            </Form.Item>
          </Space>
          <Form.Item name="location" label={t('collab.calendar.location')}>
            <Input maxLength={128} />
          </Form.Item>
          <Form.Item name="description" label={t('collab.calendar.description')}>
            <Input.TextArea rows={4} maxLength={2000} showCount />
          </Form.Item>
        </Form>
      </Modal>
      <Modal
        open={shareModal}
        title={t('collab.calendar.shareTitle')}
        onOk={() => void saveShares()}
        confirmLoading={saving}
        onCancel={() => setShareModal(false)}
        destroyOnClose
      >
        <Form form={shareForm} layout="vertical">
          <Form.Item label={t('collab.calendar.shareUsers')}>
            <Form.List name="users">
              {(fields, { add, remove }) => (
                <Space direction="vertical" style={{ width: '100%' }}>
                  {fields.map((field) => (
                    <Space key={field.key} size="small" style={{ display: 'flex' }}>
                      <Form.Item
                        name={[field.name, 'userId']}
                        rules={[{ required: true, message: t('collab.validation.userIdRequired') }]}
                        style={{ marginBottom: 0 }}
                      >
                        <InputNumber
                          placeholder={t('collab.field.userId')}
                          min={1}
                          precision={0}
                          style={{ width: 140 }}
                        />
                      </Form.Item>
                      <Form.Item name={[field.name, 'userName']} style={{ marginBottom: 0 }}>
                        <Input
                          placeholder={t('collab.field.userName')}
                          maxLength={64}
                          style={{ width: 160 }}
                        />
                      </Form.Item>
                      <Button type="link" size="small" danger onClick={() => remove(field.name)}>
                        {t('collab.remove')}
                      </Button>
                    </Space>
                  ))}
                  <Button type="dashed" onClick={() => add()}>
                    {t('collab.calendar.addShareUser')}
                  </Button>
                </Space>
              )}
            </Form.List>
          </Form.Item>
        </Form>
      </Modal>
      <Drawer
        open={detailOpen}
        width={560}
        title={detail?.title ?? t('collab.calendar.detailTitle')}
        onClose={() => setDetailOpen(false)}
        extra={
          detail && detail.editable && canManage ? (
            <Space>
              <Button size="small" onClick={() => openEdit(detail)}>
                {t('common.edit')}
              </Button>
              <Button size="small" onClick={() => void openShare(detail)}>
                {t('collab.calendar.share')}
              </Button>
              <Popconfirm
                title={t('collab.calendar.confirmDelete')}
                onConfirm={() => void remove()}
              >
                <Button size="small" danger>
                  {t('common.delete')}
                </Button>
              </Popconfirm>
            </Space>
          ) : null
        }
      >
        {detail ? (
          <Space direction="vertical" size="middle" style={{ width: '100%' }}>
            <Descriptions column={2} bordered size="small">
              <Descriptions.Item label={t('collab.calendar.time')} span={2}>
                {timeText(detail.startTime)} ~ {timeText(detail.endTime)}
              </Descriptions.Item>
              <Descriptions.Item label={t('collab.calendar.visibilityLabel')}>
                <Tag color={VISIBILITY_META[detail.visibility]?.color ?? 'default'}>
                  {VISIBILITY_META[detail.visibility]
                    ? t(VISIBILITY_META[detail.visibility].labelKey)
                    : detail.visibility}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label={t('collab.calendar.owner')}>
                {detail.ownerName ?? detail.ownerId}
              </Descriptions.Item>
              <Descriptions.Item label={t('collab.calendar.location')} span={2}>
                {detail.location || '-'}
              </Descriptions.Item>
              <Descriptions.Item label={t('collab.calendar.description')} span={2}>
                {detail.description || '-'}
              </Descriptions.Item>
              <Descriptions.Item label={t('collab.calendar.reminder')} span={2}>
                {detail.remindMinutes
                  ? t('collab.calendar.remindAhead', { minutes: detail.remindMinutes })
                  : t('collab.calendar.remind.NONE')}
              </Descriptions.Item>
            </Descriptions>
            {detail.editable ? (
              <Table<OaCalendarShare>
                rowKey="userId"
                size="small"
                pagination={false}
                columns={shareColumns}
                dataSource={detail.shares ?? []}
                locale={{ emptyText: t('collab.calendar.noShares') }}
              />
            ) : null}
          </Space>
        ) : null}
      </Drawer>
    </>
  );
}
