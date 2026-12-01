// OA 企业文化：今日生日/周年祝福、文化动态浏览与发布
import { useCallback, useEffect, useState } from 'react';
import {
  App,
  Button,
  Card,
  DatePicker,
  Descriptions,
  Drawer,
  Empty,
  Form,
  Input,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
} from 'antd';
import type { TableProps } from 'antd';
import dayjs from 'dayjs';
import type { Dayjs } from 'dayjs';
import {
  createCultureEvent,
  createCultureWish,
  deleteCultureEvent,
  getCultureEvent,
  listBirthdays,
  pageCultureEvents,
  publishCultureEvent,
  updateCultureEvent,
  type BirthdayCelebration,
  type CultureEvent,
  type CultureEventInput,
  type CultureEventStatus,
  type CultureEventType,
} from '../../api/culture';
import { hasPermission } from '../../utils/permission';
import { useI18n } from '../../i18n';
import type { MessageKey } from '../../i18n/messages';
import { tt } from '../../i18n/t';

/** 动态类型文案 */
const EVENT_TYPE_META: Record<CultureEventType, { labelKey: MessageKey; color: string }> = {
  MILESTONE: { labelKey: 'misc.culture.type.MILESTONE', color: 'gold' },
  ACTIVITY: { labelKey: 'misc.culture.type.ACTIVITY', color: 'blue' },
  NEWS: { labelKey: 'misc.culture.type.NEWS', color: 'cyan' },
};

/** 动态状态文案 */
const EVENT_STATUS_META: Record<CultureEventStatus, { labelKey: MessageKey; color: string }> = {
  DRAFT: { labelKey: 'misc.culture.status.DRAFT', color: 'default' },
  PUBLISHED: { labelKey: 'misc.culture.status.PUBLISHED', color: 'success' },
  ARCHIVED: { labelKey: 'misc.culture.status.ARCHIVED', color: 'purple' },
};

/** 动态表单值 */
interface EventFormValues {
  title: string;
  eventType: CultureEventType;
  eventDate: Dayjs;
  content?: string;
  remark?: string;
}

/** 祝福表单值 */
interface WishFormValues {
  content: string;
}

/** 时间展示 */
function timeText(value?: string): string {
  return value ? value.replace('T', ' ').slice(0, 16) : '-';
}

/** 生日/周年卡片描述 */
function celebrationText(item: BirthdayCelebration): string {
  if (item.type === 'BIRTHDAY') {
    return tt('misc.culture.birthdayItem', { birthday: item.birthday || '-' });
  }
  return tt('misc.culture.anniversaryItem', { date: item.hireDate || '-', years: item.years ?? 0 });
}

export default function CulturePage() {
  const { message } = App.useApp();
  const { t } = useI18n();

  const [birthdays, setBirthdays] = useState<BirthdayCelebration[]>([]);
  const [events, setEvents] = useState<CultureEvent[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [keyword, setKeyword] = useState('');
  const [status, setStatus] = useState<CultureEventStatus | ''>('');
  const [eventType, setEventType] = useState<CultureEventType | ''>('');
  const [loading, setLoading] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CultureEvent | null>(null);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm<EventFormValues>();

  const [wishTarget, setWishTarget] = useState<BirthdayCelebration | null>(null);
  const [wishing, setWishing] = useState(false);
  const [wishForm] = Form.useForm<WishFormValues>();

  const [detail, setDetail] = useState<CultureEvent | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  const canManage = hasPermission('sys:oa:culture:add');

  const loadEvents = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageCultureEvents({
        current,
        size: 10,
        keyword: keyword.trim() || undefined,
        status: status || undefined,
        eventType: eventType || undefined,
      });
      setEvents(page.records);
      setTotal(page.total);
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('misc.culture.queryFailed'));
      setEvents([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [current, keyword, status, eventType, message]);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  const loadBirthdays = useCallback(async () => {
    try {
      setBirthdays(await listBirthdays(dayjs().format('YYYY-MM-DD')));
    } catch (error) {
      message.error(
        error instanceof Error ? error.message : tt('misc.culture.birthdayQueryFailed'),
      );
      setBirthdays([]);
    }
  }, [message]);

  useEffect(() => {
    void loadBirthdays();
  }, [loadBirthdays]);

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({ eventType: 'ACTIVITY', eventDate: dayjs() });
    setModalOpen(true);
  };

  const openEdit = (record: CultureEvent) => {
    setEditing(record);
    form.resetFields();
    form.setFieldsValue({
      title: record.title,
      eventType: record.eventType,
      eventDate: record.eventDate ? dayjs(record.eventDate) : dayjs(),
      content: record.content,
      remark: record.remark,
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    const values = await form.validateFields();
    const payload: CultureEventInput = {
      title: values.title.trim(),
      eventType: values.eventType,
      eventDate: values.eventDate.format('YYYY-MM-DD'),
      content: values.content?.trim() || undefined,
      remark: values.remark?.trim() || undefined,
    };
    setSaving(true);
    try {
      if (editing) {
        await updateCultureEvent(editing.id, payload);
        message.success(t('misc.culture.updated'));
      } else {
        await createCultureEvent(payload);
        message.success(t('misc.culture.created'));
      }
      setModalOpen(false);
      await loadEvents();
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('misc.culture.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async (record: CultureEvent) => {
    try {
      await publishCultureEvent(record.id);
      message.success(t('misc.culture.published'));
      await loadEvents();
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('misc.culture.publishFailed'));
    }
  };

  const handleDelete = async (record: CultureEvent) => {
    try {
      await deleteCultureEvent(record.id);
      message.success(t('misc.culture.deleted'));
      await loadEvents();
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('misc.culture.deleteFailed'));
    }
  };

  const openDetail = async (record: CultureEvent) => {
    setDetailOpen(true);
    setDetail(null);
    try {
      setDetail(await getCultureEvent(record.id));
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('misc.culture.detailLoadFailed'));
    }
  };

  const openWish = (item: BirthdayCelebration) => {
    setWishTarget(item);
    wishForm.resetFields();
  };

  const handleWish = async () => {
    if (!wishTarget) {
      return;
    }
    const values = await wishForm.validateFields();
    setWishing(true);
    try {
      await createCultureWish({
        wishType: wishTarget.type,
        targetUserId: wishTarget.userId,
        targetName: wishTarget.userName,
        content: values.content.trim(),
      });
      message.success(t('misc.culture.wishSent'));
      setWishTarget(null);
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('misc.culture.wishFailed'));
    } finally {
      setWishing(false);
    }
  };

  const columns: TableProps<CultureEvent>['columns'] = [
    { title: t('common.title'), dataIndex: 'title', key: 'title', ellipsis: true },
    {
      title: t('common.type'),
      dataIndex: 'eventType',
      key: 'eventType',
      width: 100,
      render: (value: CultureEventType) => {
        const meta = EVENT_TYPE_META[value];
        return <Tag color={meta?.color ?? 'default'}>{meta ? t(meta.labelKey) : value}</Tag>;
      },
    },
    {
      title: t('common.date'),
      dataIndex: 'eventDate',
      key: 'eventDate',
      width: 120,
      render: (value?: string) => value || '-',
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (value: CultureEventStatus) => {
        const meta = EVENT_STATUS_META[value];
        return <Tag color={meta?.color ?? 'default'}>{meta ? t(meta.labelKey) : value}</Tag>;
      },
    },
    {
      title: t('misc.publishTime'),
      dataIndex: 'publishTime',
      key: 'publishTime',
      width: 160,
      render: (value?: string) => timeText(value),
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 220,
      render: (_value, record) => (
        <Space size={4}>
          <Button type="link" size="small" onClick={() => void openDetail(record)}>
            {t('common.detail')}
          </Button>
          {canManage && record.status === 'DRAFT' ? (
            <Button type="link" size="small" onClick={() => openEdit(record)}>
              {t('common.edit')}
            </Button>
          ) : null}
          {canManage && record.status === 'DRAFT' ? (
            <Popconfirm
              title={t('misc.culture.confirmPublish')}
              onConfirm={() => void handlePublish(record)}
            >
              <Button type="link" size="small">
                {t('misc.publish')}
              </Button>
            </Popconfirm>
          ) : null}
          {canManage && record.status !== 'PUBLISHED' ? (
            <Popconfirm
              title={t('misc.culture.confirmDelete')}
              onConfirm={() => void handleDelete(record)}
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

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Card
        size="small"
        title={t('misc.culture.birthdaySection')}
        extra={<span style={{ color: '#888' }}>{dayjs().format('YYYY-MM-DD')}</span>}
      >
        {birthdays.length > 0 ? (
          <Space wrap size="middle">
            {birthdays.map((item) => (
              <Card
                key={`${item.type}-${item.userId}`}
                size="small"
                style={{ width: 240 }}
                title={item.userName ?? String(item.userId)}
                extra={
                  <Tag color={item.type === 'BIRTHDAY' ? 'red' : 'blue'}>
                    {item.type === 'BIRTHDAY'
                      ? t('misc.culture.birthday')
                      : t('misc.culture.anniversary')}
                  </Tag>
                }
                actions={[
                  <Button key="wish" type="link" size="small" onClick={() => openWish(item)}>
                    {t('misc.culture.wishAction')}
                  </Button>,
                ]}
              >
                {celebrationText(item)}
              </Card>
            ))}
          </Space>
        ) : (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={t('misc.culture.birthdayEmpty')}
          />
        )}
      </Card>
      <Space wrap>
        <Input
          allowClear
          placeholder={t('misc.culture.titleLabel')}
          style={{ width: 200 }}
          value={keyword}
          onChange={(event) => {
            setKeyword(event.target.value);
            setCurrent(1);
          }}
        />
        <Select
          allowClear
          placeholder={t('common.type')}
          style={{ width: 120 }}
          value={eventType || undefined}
          options={Object.entries(EVENT_TYPE_META).map(([value, meta]) => ({
            label: t(meta.labelKey),
            value,
          }))}
          onChange={(value) => {
            setEventType((value as CultureEventType) ?? '');
            setCurrent(1);
          }}
        />
        <Select
          allowClear
          placeholder={t('common.status')}
          style={{ width: 130 }}
          value={status || undefined}
          options={Object.entries(EVENT_STATUS_META).map(([value, meta]) => ({
            label: t(meta.labelKey),
            value,
          }))}
          onChange={(value) => {
            setStatus((value as CultureEventStatus) ?? '');
            setCurrent(1);
          }}
        />
        {canManage ? (
          <Button type="primary" onClick={openCreate}>
            {t('misc.culture.publishShort')}
          </Button>
        ) : null}
        <Button onClick={() => void loadEvents()}>{t('common.refresh')}</Button>
      </Space>
      <Table<CultureEvent>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={events}
        scroll={{ x: 1000 }}
        pagination={{
          current,
          pageSize: 10,
          total,
          onChange: (page) => setCurrent(page),
        }}
      />
      <Modal
        open={modalOpen}
        title={editing ? t('misc.culture.edit') : t('misc.culture.publish')}
        width={640}
        onOk={() => void handleSave()}
        confirmLoading={saving}
        onCancel={() => setModalOpen(false)}
        destroyOnClose
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="title"
            label={t('common.title')}
            rules={[{ required: true, message: t('misc.culture.titleRequired') }]}
          >
            <Input maxLength={128} />
          </Form.Item>
          <Space size="middle" style={{ display: 'flex' }}>
            <Form.Item
              name="eventType"
              label={t('common.type')}
              style={{ flex: 1 }}
              rules={[{ required: true, message: t('misc.culture.typeRequired') }]}
            >
              <Select
                options={Object.entries(EVENT_TYPE_META).map(([value, meta]) => ({
                  label: t(meta.labelKey),
                  value,
                }))}
              />
            </Form.Item>
            <Form.Item
              name="eventDate"
              label={t('common.date')}
              style={{ flex: 1 }}
              rules={[{ required: true, message: t('misc.culture.dateRequired') }]}
            >
              <DatePicker style={{ width: '100%' }} />
            </Form.Item>
          </Space>
          <Form.Item name="content" label={t('misc.body')}>
            <Input.TextArea rows={5} maxLength={5000} showCount placeholder={t('misc.optional')} />
          </Form.Item>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={2} maxLength={255} showCount placeholder={t('misc.optional')} />
          </Form.Item>
        </Form>
      </Modal>
      <Modal
        open={wishTarget !== null}
        title={
          wishTarget
            ? tt('misc.culture.wishTitle', { name: wishTarget.userName ?? wishTarget.userId })
            : t('misc.culture.wishAction')
        }
        onOk={() => void handleWish()}
        confirmLoading={wishing}
        onCancel={() => setWishTarget(null)}
        destroyOnClose
      >
        <Form form={wishForm} layout="vertical">
          <Form.Item
            name="content"
            label={t('misc.culture.wishContent')}
            rules={[{ required: true, message: t('misc.culture.wishContentRequired') }]}
          >
            <Input.TextArea rows={4} maxLength={255} showCount />
          </Form.Item>
        </Form>
      </Modal>
      <Drawer
        open={detailOpen}
        width={640}
        title={detail?.title ?? t('misc.culture.detailTitle')}
        onClose={() => setDetailOpen(false)}
      >
        {detail ? (
          <Space direction="vertical" size="middle" style={{ width: '100%' }}>
            <Descriptions
              column={2}
              size="small"
              bordered
              items={[
                {
                  key: 'eventType',
                  label: t('common.type'),
                  children: EVENT_TYPE_META[detail.eventType]
                    ? t(EVENT_TYPE_META[detail.eventType].labelKey)
                    : detail.eventType,
                },
                {
                  key: 'status',
                  label: t('common.status'),
                  children: EVENT_STATUS_META[detail.status]
                    ? t(EVENT_STATUS_META[detail.status].labelKey)
                    : detail.status,
                },
                { key: 'eventDate', label: t('common.date'), children: detail.eventDate || '-' },
                {
                  key: 'publisher',
                  label: t('misc.culture.publisher'),
                  children: detail.publisherName || '-',
                },
                {
                  key: 'publishTime',
                  label: t('misc.publishTime'),
                  children: timeText(detail.publishTime),
                },
                { key: 'remark', label: t('common.remark'), children: detail.remark || '-' },
              ]}
            />
            <div>
              <div style={{ fontWeight: 600, marginBottom: 8 }}>{t('misc.body')}</div>
              <div style={{ whiteSpace: 'pre-wrap' }}>{detail.content || '-'}</div>
            </div>
          </Space>
        ) : null}
      </Drawer>
    </Space>
  );
}
