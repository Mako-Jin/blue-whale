// OA 协同 - 会议：会议室主数据、会议预约、参会人、纪要与行动项
import { useCallback, useEffect, useState } from 'react';
import {
  App,
  Button,
  Checkbox,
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
  Tabs,
  Tag,
} from 'antd';
import type { TableProps } from 'antd';
import dayjs from 'dayjs';
import type { Dayjs } from 'dayjs';
import {
  changeMeetingStatus,
  changeParticipantStatus,
  createMeeting,
  createRoom,
  deleteRoom,
  getMeeting,
  listRooms,
  pageMeetings,
  pageRooms,
  saveMeetingMinute,
  updateMeeting,
  updateRoom,
  type OaMeeting,
  type OaMeetingActionInput,
  type OaMeetingDetail,
  type OaMeetingInput,
  type OaMeetingParticipant,
  type OaMeetingParticipantInput,
  type OaMeetingRoom,
  type OaMeetingRoomInput,
  type OaMeetingStatus,
  type OaParticipantStatus,
} from '../../api/collab';
import { getCurrentUser } from '../../api/client';
import { useI18n } from '../../i18n';
import type { MessageKey } from '../../i18n/messages';
import { tt } from '../../i18n/t';
import { hasPermission } from '../../utils/permission';

/** 会议状态文案 */
const MEETING_STATUS_META: Record<OaMeetingStatus, { labelKey: MessageKey; color: string }> = {
  SCHEDULED: { labelKey: 'collab.meeting.status.SCHEDULED', color: 'processing' },
  FINISHED: { labelKey: 'collab.meeting.status.FINISHED', color: 'success' },
  CANCELLED: { labelKey: 'collab.meeting.status.CANCELLED', color: 'default' },
};

/** 参会状态文案 */
const PARTICIPANT_STATUS_META: Record<
  OaParticipantStatus,
  { labelKey: MessageKey; color: string }
> = {
  INVITED: { labelKey: 'collab.meeting.participantStatus.INVITED', color: 'processing' },
  ATTENDED: { labelKey: 'collab.meeting.participantStatus.ATTENDED', color: 'success' },
  ABSENT: { labelKey: 'collab.meeting.participantStatus.ABSENT', color: 'error' },
};

/** 会议室表单值 */
interface RoomFormValues {
  name: string;
  location?: string;
  capacity?: number;
  status: string;
  remark?: string;
}

/** 参会人表单值 */
interface ParticipantFormValue {
  userId?: number;
  userName?: string;
  required?: number;
  remark?: string;
}

/** 会议表单值 */
interface MeetingFormValues {
  title: string;
  roomId?: number;
  organizer?: string;
  organizerId?: number;
  deptId?: number;
  timeRange: [Dayjs, Dayjs];
  agenda?: string;
  remark?: string;
  participants: ParticipantFormValue[];
}

/** 纪要表单值 */
interface MinuteFormValues {
  content: string;
  author?: string;
  actions?: {
    content: string;
    ownerId: number;
    ownerName?: string;
    dueDate?: Dayjs;
    createTask?: boolean;
  }[];
}

/** 时间格式化为展示文本 */
function timeText(value?: string): string {
  return value ? value.replace('T', ' ').slice(0, 16) : '-';
}

export default function CollabMeetingPage() {
  const { message } = App.useApp();
  const { t } = useI18n();
  const user = getCurrentUser();

  const [rooms, setRooms] = useState<OaMeetingRoom[]>([]);
  const [roomTotal, setRoomTotal] = useState(0);
  const [roomPage, setRoomPage] = useState(1);
  const [roomKeyword, setRoomKeyword] = useState('');
  const [roomStatus, setRoomStatus] = useState<'ENABLED' | 'DISABLED' | ''>('');
  const [roomOptions, setRoomOptions] = useState<OaMeetingRoom[]>([]);

  const [meetings, setMeetings] = useState<OaMeeting[]>([]);
  const [meetingTotal, setMeetingTotal] = useState(0);
  const [meetingPage, setMeetingPage] = useState(1);
  const [meetingKeyword, setMeetingKeyword] = useState('');
  const [meetingStatus, setMeetingStatus] = useState<OaMeetingStatus | ''>('');
  const [loading, setLoading] = useState(false);

  const [roomModal, setRoomModal] = useState(false);
  const [editingRoom, setEditingRoom] = useState<OaMeetingRoom | null>(null);
  const [meetingModal, setMeetingModal] = useState(false);
  const [editingMeeting, setEditingMeeting] = useState<OaMeeting | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [detail, setDetail] = useState<OaMeetingDetail | null>(null);
  const [saving, setSaving] = useState(false);

  const [roomForm] = Form.useForm<RoomFormValues>();
  const [meetingForm] = Form.useForm<MeetingFormValues>();
  const [minuteForm] = Form.useForm<MinuteFormValues>();

  const canRoomManage = hasPermission('sys:oa:meeting:room:manage');
  const canManage = hasPermission('sys:oa:meeting:manage');

  const loadRooms = useCallback(async () => {
    try {
      const page = await pageRooms({
        current: roomPage,
        size: 10,
        keyword: roomKeyword.trim() || undefined,
        status: roomStatus,
      });
      setRooms(page.records);
      setRoomTotal(page.total);
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('collab.meeting.roomQueryFailed'));
      setRooms([]);
      setRoomTotal(0);
    }
  }, [roomPage, roomKeyword, roomStatus, message]);

  const loadRoomOptions = useCallback(async () => {
    try {
      setRoomOptions(await listRooms());
    } catch (error) {
      message.error(
        error instanceof Error ? error.message : tt('collab.meeting.roomOptionsFailed'),
      );
    }
  }, [message]);

  const loadMeetings = useCallback(async () => {
    try {
      const page = await pageMeetings({
        current: meetingPage,
        size: 10,
        keyword: meetingKeyword.trim() || undefined,
        status: meetingStatus,
      });
      setMeetings(page.records);
      setMeetingTotal(page.total);
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('collab.meeting.queryFailed'));
      setMeetings([]);
      setMeetingTotal(0);
    }
  }, [meetingPage, meetingKeyword, meetingStatus, message]);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      await Promise.all([loadRooms(), loadRoomOptions(), loadMeetings()]);
    } finally {
      setLoading(false);
    }
  }, [loadRooms, loadRoomOptions, loadMeetings]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const fillMinuteForm = useCallback(
    (data: OaMeetingDetail) => {
      minuteForm.setFieldsValue({
        content: data.minute?.content,
        author: data.minute?.author ?? data.organizer,
        actions: data.actions.map((item) => ({
          content: item.content,
          ownerId: item.ownerId,
          ownerName: item.ownerName,
          dueDate: item.dueDate ? dayjs(item.dueDate) : undefined,
          createTask: Boolean(item.taskId),
        })),
      });
    },
    [minuteForm],
  );

  const loadDetail = useCallback(
    async (id: number) => {
      try {
        const data = await getMeeting(id);
        setDetail(data);
        fillMinuteForm(data);
        return data;
      } catch (error) {
        message.error(
          error instanceof Error ? error.message : tt('collab.meeting.detailLoadFailed'),
        );
        return null;
      }
    },
    [message, fillMinuteForm],
  );

  const openRoom = (record: OaMeetingRoom | null) => {
    setEditingRoom(record);
    roomForm.resetFields();
    roomForm.setFieldsValue({
      name: record?.name,
      location: record?.location,
      capacity: record?.capacity ?? 10,
      status: record?.status ?? 'ENABLED',
      remark: record?.remark,
    });
    setRoomModal(true);
  };

  const saveRoom = async () => {
    const values = await roomForm.validateFields();
    const payload: OaMeetingRoomInput = {
      name: values.name.trim(),
      location: values.location?.trim() || undefined,
      capacity: values.capacity,
      status: values.status,
      remark: values.remark?.trim() || undefined,
    };
    setSaving(true);
    try {
      if (editingRoom) {
        await updateRoom(editingRoom.id, payload);
        message.success(t('collab.meeting.roomUpdated'));
      } else {
        await createRoom(payload);
        message.success(t('collab.meeting.roomCreated'));
      }
      setRoomModal(false);
      await refresh();
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('collab.meeting.roomSaveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const removeRoom = async (record: OaMeetingRoom) => {
    try {
      await deleteRoom(record.id);
      message.success(t('collab.meeting.roomDeleted'));
      await refresh();
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('collab.meeting.roomDeleteFailed'));
    }
  };

  const openMeeting = async (record: OaMeeting | null) => {
    setEditingMeeting(record);
    meetingForm.resetFields();
    let participants: ParticipantFormValue[] = [{ required: 1 }];
    if (record) {
      const data = await loadDetail(record.id);
      if (data) {
        participants = data.participants.length
          ? data.participants.map((item) => ({
              userId: item.userId,
              userName: item.userName,
              required: item.required ?? 1,
              remark: item.remark,
            }))
          : [{ required: 1 }];
      }
    }
    meetingForm.setFieldsValue({
      title: record?.title,
      roomId: record?.roomId,
      organizer: record?.organizer ?? user?.nickname ?? user?.username,
      organizerId:
        record?.organizerId ?? (typeof user?.userId === 'number' ? user.userId : undefined),
      deptId: record?.deptId,
      timeRange: record
        ? [dayjs(record.startTime), dayjs(record.endTime)]
        : [dayjs().hour(9).minute(0), dayjs().hour(10).minute(0)],
      agenda: record?.agenda,
      remark: record?.remark,
      participants,
    });
    setMeetingModal(true);
  };

  const saveMeeting = async () => {
    const values = await meetingForm.validateFields();
    const participants = (values.participants ?? [])
      .filter((item) => item?.userId !== undefined)
      .map<OaMeetingParticipantInput>((item) => ({
        userId: item.userId as number,
        userName: item.userName?.trim() || undefined,
        required: item.required ?? 1,
        remark: item.remark?.trim() || undefined,
      }));
    if (participants.length === 0) {
      message.error(t('collab.meeting.participantRequired'));
      return;
    }
    const payload: OaMeetingInput = {
      title: values.title.trim(),
      roomId: values.roomId,
      organizer: values.organizer?.trim() || undefined,
      organizerId: values.organizerId,
      deptId: values.deptId,
      startTime: values.timeRange[0].format('YYYY-MM-DDTHH:mm:ss'),
      endTime: values.timeRange[1].format('YYYY-MM-DDTHH:mm:ss'),
      agenda: values.agenda?.trim() || undefined,
      remark: values.remark?.trim() || undefined,
      participants,
    };
    setSaving(true);
    try {
      if (editingMeeting) {
        await updateMeeting(editingMeeting.id, payload);
        message.success(t('collab.meeting.updated'));
      } else {
        await createMeeting(payload);
        message.success(t('collab.meeting.created'));
      }
      setMeetingModal(false);
      await refresh();
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('collab.meeting.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const openDetail = async (record: OaMeeting) => {
    setDetailOpen(true);
    await loadDetail(record.id);
  };

  const changeStatus = async (record: OaMeeting, status: OaMeetingStatus) => {
    try {
      await changeMeetingStatus(record.id, status);
      message.success(t('collab.meeting.statusUpdated'));
      await refresh();
      if (detailOpen && detail?.id === record.id) {
        await loadDetail(record.id);
      }
    } catch (error) {
      message.error(
        error instanceof Error ? error.message : t('collab.meeting.statusUpdateFailed'),
      );
    }
  };

  const markParticipant = async (userId: number, status: OaParticipantStatus) => {
    if (!detail) {
      return;
    }
    try {
      await changeParticipantStatus(detail.id, userId, status);
      await loadDetail(detail.id);
      message.success(t('collab.meeting.participantStatusUpdated'));
    } catch (error) {
      message.error(
        error instanceof Error ? error.message : t('collab.meeting.participantStatusUpdateFailed'),
      );
    }
  };

  const saveMinute = async () => {
    if (!detail) {
      return;
    }
    const values = await minuteForm.validateFields();
    const actions = (values.actions ?? [])
      .filter((item) => item?.content && item?.ownerId)
      .map<OaMeetingActionInput>((item) => ({
        content: item.content.trim(),
        ownerId: item.ownerId,
        ownerName: item.ownerName?.trim() || undefined,
        dueDate: item.dueDate?.format('YYYY-MM-DD'),
        createTask: Boolean(item.createTask),
      }));
    setSaving(true);
    try {
      const data = await saveMeetingMinute(detail.id, {
        content: values.content.trim(),
        author: values.author?.trim() || undefined,
        authorId: typeof user?.userId === 'number' ? user.userId : undefined,
        actions,
      });
      setDetail(data);
      fillMinuteForm(data);
      message.success(t('collab.meeting.minuteSaved'));
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('collab.meeting.minuteSaveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const roomColumns: TableProps<OaMeetingRoom>['columns'] = [
    { title: t('collab.meeting.room'), dataIndex: 'name', key: 'name', width: 180 },
    { title: t('collab.meeting.location'), dataIndex: 'location', key: 'location', ellipsis: true },
    {
      title: t('collab.meeting.capacity'),
      dataIndex: 'capacity',
      key: 'capacity',
      width: 100,
      align: 'right',
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 90,
      render: (value: string) => (
        <Tag color={value === 'ENABLED' ? 'success' : 'default'}>
          {value === 'ENABLED' ? t('common.enabled') : t('common.disabled')}
        </Tag>
      ),
    },
    { title: t('common.remark'), dataIndex: 'remark', key: 'remark', ellipsis: true },
    {
      title: t('common.actions'),
      key: 'action',
      width: 140,
      render: (_value, record) => (
        <Space size={4}>
          {canRoomManage ? (
            <Button type="link" size="small" onClick={() => openRoom(record)}>
              {t('common.edit')}
            </Button>
          ) : null}
          {canRoomManage ? (
            <Popconfirm
              title={t('collab.meeting.confirmDeleteRoom')}
              onConfirm={() => void removeRoom(record)}
            >
              <Button type="link" size="small" danger>
                {t('common.delete')}
              </Button>
            </Popconfirm>
          ) : null}
        </Space>
      ),
    },
  ];

  const meetingColumns: TableProps<OaMeeting>['columns'] = [
    { title: t('collab.meeting.code'), dataIndex: 'code', key: 'code', width: 160 },
    { title: t('collab.meeting.subject'), dataIndex: 'title', key: 'title', ellipsis: true },
    {
      title: t('collab.meeting.room'),
      dataIndex: 'roomName',
      key: 'roomName',
      width: 130,
      render: (value?: string) => value ?? '-',
    },
    {
      title: t('collab.meeting.organizer'),
      dataIndex: 'organizer',
      key: 'organizer',
      width: 110,
      render: (value?: string) => value ?? '-',
    },
    {
      title: t('collab.meeting.time'),
      key: 'time',
      width: 300,
      render: (_value, record) => `${timeText(record.startTime)} ~ ${timeText(record.endTime)}`,
    },
    {
      title: t('collab.meeting.attendees'),
      dataIndex: 'participantCount',
      key: 'participantCount',
      width: 90,
      align: 'right',
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (value: OaMeetingStatus) => {
        const meta = MEETING_STATUS_META[value];
        return <Tag color={meta?.color ?? 'default'}>{meta ? t(meta.labelKey) : value}</Tag>;
      },
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 230,
      render: (_value, record) => (
        <Space size={4}>
          <Button type="link" size="small" onClick={() => void openDetail(record)}>
            {t('common.detail')}
          </Button>
          {record.status === 'SCHEDULED' && canManage ? (
            <Button type="link" size="small" onClick={() => void openMeeting(record)}>
              {t('common.edit')}
            </Button>
          ) : null}
          {record.status === 'SCHEDULED' && canManage ? (
            <Button type="link" size="small" onClick={() => void changeStatus(record, 'FINISHED')}>
              {t('collab.meeting.finish')}
            </Button>
          ) : null}
          {record.status === 'SCHEDULED' && canManage ? (
            <Popconfirm
              title={t('collab.meeting.confirmCancel')}
              onConfirm={() => void changeStatus(record, 'CANCELLED')}
            >
              <Button type="link" size="small" danger>
                {t('common.cancel')}
              </Button>
            </Popconfirm>
          ) : null}
        </Space>
      ),
    },
  ];

  return (
    <>
      <Tabs
        items={[
          {
            key: 'rooms',
            label: t('collab.meeting.room'),
            children: (
              <Space direction="vertical" size="middle" style={{ width: '100%' }}>
                <Space wrap>
                  <Input
                    allowClear
                    placeholder={t('collab.meeting.roomKeyword')}
                    style={{ width: 200 }}
                    value={roomKeyword}
                    onChange={(event) => {
                      setRoomKeyword(event.target.value);
                      setRoomPage(1);
                    }}
                  />
                  <Select
                    allowClear
                    placeholder={t('common.status')}
                    style={{ width: 130 }}
                    value={roomStatus || undefined}
                    options={[
                      { label: t('common.enabled'), value: 'ENABLED' },
                      { label: t('common.disabled'), value: 'DISABLED' },
                    ]}
                    onChange={(value) => {
                      setRoomStatus((value as 'ENABLED' | 'DISABLED') ?? '');
                      setRoomPage(1);
                    }}
                  />
                  {canRoomManage ? (
                    <Button type="primary" onClick={() => openRoom(null)}>
                      {t('collab.meeting.createRoom')}
                    </Button>
                  ) : null}
                  <Button onClick={() => void refresh()}>{t('common.refresh')}</Button>
                </Space>
                <Table<OaMeetingRoom>
                  rowKey="id"
                  loading={loading}
                  columns={roomColumns}
                  dataSource={rooms}
                  scroll={{ x: 900 }}
                  pagination={{
                    current: roomPage,
                    pageSize: 10,
                    total: roomTotal,
                    onChange: (page) => setRoomPage(page),
                  }}
                />
              </Space>
            ),
          },
          {
            key: 'meetings',
            label: t('collab.meeting.list'),
            children: (
              <Space direction="vertical" size="middle" style={{ width: '100%' }}>
                <Space wrap>
                  <Input
                    allowClear
                    placeholder={t('collab.meeting.meetingKeyword')}
                    style={{ width: 200 }}
                    value={meetingKeyword}
                    onChange={(event) => {
                      setMeetingKeyword(event.target.value);
                      setMeetingPage(1);
                    }}
                  />
                  <Select
                    allowClear
                    placeholder={t('common.status')}
                    style={{ width: 130 }}
                    value={meetingStatus || undefined}
                    options={Object.entries(MEETING_STATUS_META).map(([value, meta]) => ({
                      label: t(meta.labelKey),
                      value,
                    }))}
                    onChange={(value) => {
                      setMeetingStatus((value as OaMeetingStatus) ?? '');
                      setMeetingPage(1);
                    }}
                  />
                  {canManage ? (
                    <Button type="primary" onClick={() => void openMeeting(null)}>
                      {t('collab.meeting.create')}
                    </Button>
                  ) : null}
                  <Button onClick={() => void refresh()}>{t('common.refresh')}</Button>
                </Space>
                <Table<OaMeeting>
                  rowKey="id"
                  loading={loading}
                  columns={meetingColumns}
                  dataSource={meetings}
                  scroll={{ x: 1400 }}
                  pagination={{
                    current: meetingPage,
                    pageSize: 10,
                    total: meetingTotal,
                    onChange: (page) => setMeetingPage(page),
                  }}
                />
              </Space>
            ),
          },
        ]}
      />
      <Modal
        open={roomModal}
        title={editingRoom ? t('collab.meeting.editRoomTitle') : t('collab.meeting.createRoom')}
        onOk={() => void saveRoom()}
        confirmLoading={saving}
        onCancel={() => setRoomModal(false)}
        destroyOnClose
      >
        <Form form={roomForm} layout="vertical">
          <Space size="middle" style={{ display: 'flex' }}>
            <Form.Item
              name="name"
              label={t('collab.meeting.roomName')}
              rules={[{ required: true, message: t('collab.meeting.roomNameRequired') }]}
              style={{ flex: 2 }}
            >
              <Input maxLength={64} />
            </Form.Item>
            <Form.Item name="capacity" label={t('collab.meeting.capacity')} style={{ flex: 1 }}>
              <InputNumber style={{ width: '100%' }} min={1} max={1000} precision={0} />
            </Form.Item>
            <Form.Item name="status" label={t('common.status')} style={{ flex: 1 }}>
              <Select
                options={[
                  { label: t('common.enabled'), value: 'ENABLED' },
                  { label: t('common.disabled'), value: 'DISABLED' },
                ]}
              />
            </Form.Item>
          </Space>
          <Form.Item name="location" label={t('collab.meeting.location')}>
            <Input maxLength={128} />
          </Form.Item>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={2} maxLength={255} showCount />
          </Form.Item>
        </Form>
      </Modal>
      <Modal
        open={meetingModal}
        title={editingMeeting ? t('collab.meeting.editTitle') : t('collab.meeting.create')}
        width={720}
        onOk={() => void saveMeeting()}
        confirmLoading={saving}
        onCancel={() => setMeetingModal(false)}
        destroyOnClose
      >
        <Form form={meetingForm} layout="vertical">
          <Space size="middle" style={{ display: 'flex' }}>
            <Form.Item
              name="title"
              label={t('collab.meeting.title')}
              rules={[{ required: true, message: t('collab.meeting.titleRequired') }]}
              style={{ flex: 2 }}
            >
              <Input maxLength={128} />
            </Form.Item>
            <Form.Item name="roomId" label={t('collab.meeting.room')} style={{ flex: 1 }}>
              <Select
                allowClear
                options={roomOptions.map((item) => ({ label: item.name, value: item.id }))}
              />
            </Form.Item>
          </Space>
          <Form.Item
            name="timeRange"
            label={t('collab.meeting.time')}
            rules={[{ required: true, message: t('collab.meeting.timeRequired') }]}
          >
            <DatePicker.RangePicker showTime style={{ width: '100%' }} format="YYYY-MM-DD HH:mm" />
          </Form.Item>
          <Space size="middle" style={{ display: 'flex' }}>
            <Form.Item name="organizer" label={t('collab.meeting.organizer')} style={{ flex: 1 }}>
              <Input maxLength={64} />
            </Form.Item>
            <Form.Item
              name="organizerId"
              label={t('collab.meeting.organizerId')}
              style={{ flex: 1 }}
            >
              <InputNumber style={{ width: '100%' }} min={1} precision={0} />
            </Form.Item>
            <Form.Item name="deptId" label={t('collab.field.deptId')} style={{ flex: 1 }}>
              <InputNumber style={{ width: '100%' }} min={1} precision={0} />
            </Form.Item>
          </Space>
          <Form.Item name="agenda" label={t('collab.meeting.agenda')}>
            <Input.TextArea rows={3} maxLength={1000} showCount />
          </Form.Item>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={2} maxLength={255} showCount />
          </Form.Item>
          <Form.Item label={t('collab.meeting.attendees')} required>
            <Form.List name="participants">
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
                          style={{ width: 130 }}
                        />
                      </Form.Item>
                      <Form.Item name={[field.name, 'userName']} style={{ marginBottom: 0 }}>
                        <Input
                          placeholder={t('collab.field.userName')}
                          maxLength={64}
                          style={{ width: 140 }}
                        />
                      </Form.Item>
                      <Form.Item
                        name={[field.name, 'required']}
                        initialValue={1}
                        style={{ marginBottom: 0 }}
                      >
                        <Select
                          style={{ width: 100 }}
                          options={[
                            { label: t('collab.meeting.required'), value: 1 },
                            { label: t('collab.optional'), value: 0 },
                          ]}
                        />
                      </Form.Item>
                      <Button type="link" size="small" danger onClick={() => remove(field.name)}>
                        {t('collab.remove')}
                      </Button>
                    </Space>
                  ))}
                  <Button type="dashed" onClick={() => add({ required: 1 })}>
                    {t('collab.meeting.addAttendee')}
                  </Button>
                </Space>
              )}
            </Form.List>
          </Form.Item>
        </Form>
      </Modal>
      <Drawer
        open={detailOpen}
        width={760}
        title={detail ? `${detail.code} ${detail.title}` : t('collab.meeting.detailTitle')}
        onClose={() => setDetailOpen(false)}
      >
        {detail ? (
          <Tabs
            items={[
              {
                key: 'info',
                label: t('collab.meeting.basicInfo'),
                children: (
                  <Descriptions column={2} bordered size="small">
                    <Descriptions.Item label={t('collab.meeting.room')}>
                      {detail.roomName ?? '-'}
                    </Descriptions.Item>
                    <Descriptions.Item label={t('collab.meeting.organizer')}>
                      {detail.organizer ?? '-'}
                    </Descriptions.Item>
                    <Descriptions.Item label={t('collab.meeting.startTime')}>
                      {timeText(detail.startTime)}
                    </Descriptions.Item>
                    <Descriptions.Item label={t('collab.meeting.endTime')}>
                      {timeText(detail.endTime)}
                    </Descriptions.Item>
                    <Descriptions.Item label={t('common.status')}>
                      <Tag color={MEETING_STATUS_META[detail.status]?.color ?? 'default'}>
                        {MEETING_STATUS_META[detail.status]
                          ? t(MEETING_STATUS_META[detail.status].labelKey)
                          : detail.status}
                      </Tag>
                    </Descriptions.Item>
                    <Descriptions.Item label={t('collab.meeting.attendeeCount')}>
                      {detail.participantCount ?? 0}
                    </Descriptions.Item>
                    <Descriptions.Item label={t('collab.meeting.agendaShort')} span={2}>
                      {detail.agenda || '-'}
                    </Descriptions.Item>
                    <Descriptions.Item label={t('common.remark')} span={2}>
                      {detail.remark || '-'}
                    </Descriptions.Item>
                  </Descriptions>
                ),
              },
              {
                key: 'participants',
                label: t('collab.meeting.attendeesCount', { count: detail.participants.length }),
                children: (
                  <Table<OaMeetingParticipant>
                    rowKey="userId"
                    size="small"
                    pagination={false}
                    dataSource={detail.participants}
                    columns={[
                      {
                        title: t('collab.field.userId'),
                        dataIndex: 'userId',
                        key: 'userId',
                        width: 100,
                      },
                      {
                        title: t('collab.field.userName'),
                        dataIndex: 'userName',
                        key: 'userName',
                        render: (value?: string) => value ?? '-',
                      },
                      {
                        title: t('collab.meeting.required'),
                        dataIndex: 'required',
                        key: 'required',
                        width: 80,
                        render: (value?: number) => (value ? t('common.yes') : t('common.no')),
                      },
                      {
                        title: t('common.status'),
                        dataIndex: 'status',
                        key: 'status',
                        width: 100,
                        render: (value: OaParticipantStatus) => (
                          <Tag color={PARTICIPANT_STATUS_META[value]?.color ?? 'default'}>
                            {PARTICIPANT_STATUS_META[value]
                              ? t(PARTICIPANT_STATUS_META[value].labelKey)
                              : value}
                          </Tag>
                        ),
                      },
                      {
                        title: t('common.actions'),
                        key: 'action',
                        width: 140,
                        render: (_value, record) => (
                          <Space size={4}>
                            {canManage &&
                            detail.status !== 'CANCELLED' &&
                            record.status !== 'ATTENDED' ? (
                              <Button
                                type="link"
                                size="small"
                                onClick={() => void markParticipant(record.userId, 'ATTENDED')}
                              >
                                {t('collab.meeting.attend')}
                              </Button>
                            ) : null}
                            {canManage &&
                            detail.status !== 'CANCELLED' &&
                            record.status !== 'ABSENT' ? (
                              <Button
                                type="link"
                                size="small"
                                onClick={() => void markParticipant(record.userId, 'ABSENT')}
                              >
                                {t('collab.meeting.absent')}
                              </Button>
                            ) : null}
                          </Space>
                        ),
                      },
                    ]}
                  />
                ),
              },
              {
                key: 'minute',
                label: t('collab.meeting.minutes'),
                children: (
                  <Form form={minuteForm} layout="vertical">
                    <Form.Item
                      name="content"
                      label={t('collab.meeting.minuteContent')}
                      rules={[
                        { required: true, message: t('collab.meeting.minuteContentRequired') },
                      ]}
                    >
                      <Input.TextArea rows={5} maxLength={2000} showCount />
                    </Form.Item>
                    <Form.Item name="author" label={t('collab.meeting.minuteAuthor')}>
                      <Input maxLength={64} />
                    </Form.Item>
                    <Form.Item label={t('collab.meeting.actions')}>
                      <Form.List name="actions">
                        {(fields, { add, remove }) => (
                          <Space direction="vertical" style={{ width: '100%' }}>
                            {fields.map((field) => (
                              <Space key={field.key} wrap size="small" style={{ display: 'flex' }}>
                                <Form.Item
                                  name={[field.name, 'content']}
                                  rules={[
                                    { required: true, message: t('collab.meeting.actionRequired') },
                                  ]}
                                  style={{ marginBottom: 0 }}
                                >
                                  <Input
                                    placeholder={t('collab.meeting.actionContent')}
                                    maxLength={255}
                                    style={{ width: 200 }}
                                  />
                                </Form.Item>
                                <Form.Item
                                  name={[field.name, 'ownerId']}
                                  rules={[
                                    {
                                      required: true,
                                      message: t('collab.validation.ownerIdRequired'),
                                    },
                                  ]}
                                  style={{ marginBottom: 0 }}
                                >
                                  <InputNumber
                                    placeholder={t('collab.meeting.ownerIdPlaceholder')}
                                    min={1}
                                    precision={0}
                                    style={{ width: 120 }}
                                  />
                                </Form.Item>
                                <Form.Item
                                  name={[field.name, 'ownerName']}
                                  style={{ marginBottom: 0 }}
                                >
                                  <Input
                                    placeholder={t('collab.meeting.ownerNamePlaceholder')}
                                    maxLength={64}
                                    style={{ width: 120 }}
                                  />
                                </Form.Item>
                                <Form.Item
                                  name={[field.name, 'dueDate']}
                                  style={{ marginBottom: 0 }}
                                >
                                  <DatePicker
                                    placeholder={t('collab.meeting.dueDate')}
                                    style={{ width: 130 }}
                                  />
                                </Form.Item>
                                <Form.Item
                                  name={[field.name, 'createTask']}
                                  valuePropName="checked"
                                  style={{ marginBottom: 0 }}
                                >
                                  <Checkbox>{t('collab.meeting.generateTask')}</Checkbox>
                                </Form.Item>
                                <Button
                                  type="link"
                                  size="small"
                                  danger
                                  onClick={() => remove(field.name)}
                                >
                                  {t('collab.remove')}
                                </Button>
                              </Space>
                            ))}
                            <Button
                              type="dashed"
                              onClick={() => add({ createTask: true })}
                              disabled={detail.status !== 'SCHEDULED'}
                            >
                              {t('collab.meeting.addAction')}
                            </Button>
                          </Space>
                        )}
                      </Form.List>
                    </Form.Item>
                    {canManage && detail.status === 'SCHEDULED' ? (
                      <Button type="primary" loading={saving} onClick={() => void saveMinute()}>
                        {t('collab.meeting.saveMinute')}
                      </Button>
                    ) : null}
                  </Form>
                ),
              },
            ]}
          />
        ) : null}
      </Drawer>
    </>
  );
}
