// OA 投票问卷：投票列表、创建/发布/关闭、参与投票（单选/多选）
import { useCallback, useEffect, useState } from 'react';
import {
  App,
  Button,
  Checkbox,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Radio,
  Select,
  Space,
  Spin,
  Switch,
  Table,
  Tag,
} from 'antd';
import type { TableProps } from 'antd';
import dayjs from 'dayjs';
import type { Dayjs } from 'dayjs';
import {
  closePoll,
  createPoll,
  deletePoll,
  getPoll,
  pagePolls,
  publishPoll,
  updatePoll,
  votePoll,
  type Poll,
  type PollDetail,
  type PollInput,
  type PollStatus,
} from '../../api/culture';
import { hasPermission } from '../../utils/permission';
import { useI18n } from '../../i18n';
import type { MessageKey } from '../../i18n/messages';
import { tt } from '../../i18n/t';

/** 投票状态文案 */
const POLL_STATUS_META: Record<PollStatus, { labelKey: MessageKey; color: string }> = {
  DRAFT: { labelKey: 'misc.poll.status.DRAFT', color: 'default' },
  PUBLISHED: { labelKey: 'misc.poll.status.PUBLISHED', color: 'success' },
  CLOSED: { labelKey: 'misc.poll.status.CLOSED', color: 'warning' },
};

/** 投票表单值 */
interface PollFormValues {
  title: string;
  description?: string;
  multipleChoice: boolean;
  anonymous: boolean;
  maxChoices?: number;
  timeRange?: [Dayjs, Dayjs];
  options: Array<{ optionText: string }>;
}

/** 时间展示 */
function timeText(value?: string): string {
  return value ? value.replace('T', ' ').slice(0, 16) : '-';
}

/** 起止时间展示 */
function rangeText(start?: string, end?: string): string {
  if (!start && !end) {
    return '-';
  }
  return `${timeText(start)} ~ ${timeText(end)}`;
}

export default function PollPage() {
  const { message } = App.useApp();
  const { t } = useI18n();

  const [data, setData] = useState<Poll[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [keyword, setKeyword] = useState('');
  const [status, setStatus] = useState<PollStatus | ''>('');
  const [loading, setLoading] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Poll | null>(null);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm<PollFormValues>();

  const [voteOpen, setVoteOpen] = useState(false);
  const [voteDetail, setVoteDetail] = useState<PollDetail | null>(null);
  const [voteLoading, setVoteLoading] = useState(false);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [voting, setVoting] = useState(false);

  const canManage = hasPermission('sys:oa:poll:add');
  const canVote = hasPermission('sys:oa:poll:vote');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pagePolls({
        current,
        size: 10,
        keyword: keyword.trim() || undefined,
        status: status || undefined,
      });
      setData(page.records);
      setTotal(page.total);
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('misc.poll.queryFailed'));
      setData([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [current, keyword, status, message]);

  useEffect(() => {
    void load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({
      multipleChoice: false,
      anonymous: false,
      maxChoices: 2,
      options: [{ optionText: '' }, { optionText: '' }],
    });
    setModalOpen(true);
  };

  const openEdit = async (record: Poll) => {
    setEditing(record);
    form.resetFields();
    try {
      const detail = await getPoll(record.id);
      form.setFieldsValue({
        title: detail.title,
        description: detail.description,
        multipleChoice: Boolean(detail.multipleChoice),
        anonymous: Boolean(detail.anonymous),
        maxChoices: detail.maxChoices ?? 2,
        timeRange:
          detail.startTime && detail.endTime
            ? [dayjs(detail.startTime), dayjs(detail.endTime)]
            : undefined,
        options: detail.options.map((option) => ({ optionText: option.optionText })),
      });
      setModalOpen(true);
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('misc.poll.detailLoadFailed'));
    }
  };

  const handleSave = async () => {
    const values = await form.validateFields();
    const multiple = values.multipleChoice;
    const payload: PollInput = {
      title: values.title.trim(),
      description: values.description?.trim() || undefined,
      multipleChoice: multiple,
      anonymous: values.anonymous,
      maxChoices: multiple ? (values.maxChoices ?? 2) : 1,
      startTime: values.timeRange?.[0].format('YYYY-MM-DDTHH:mm:ss'),
      endTime: values.timeRange?.[1].format('YYYY-MM-DDTHH:mm:ss'),
      options: values.options.map((item, index) => ({
        optionText: item.optionText.trim(),
        sortNo: index + 1,
      })),
    };
    setSaving(true);
    try {
      if (editing) {
        await updatePoll(editing.id, payload);
        message.success(t('misc.poll.updated'));
      } else {
        await createPoll(payload);
        message.success(t('misc.poll.created'));
      }
      setModalOpen(false);
      await load();
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('misc.poll.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async (record: Poll) => {
    try {
      await publishPoll(record.id);
      message.success(t('misc.poll.published'));
      await load();
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('misc.poll.publishFailed'));
    }
  };

  const handleClose = async (record: Poll) => {
    try {
      await closePoll(record.id);
      message.success(t('misc.poll.closed'));
      await load();
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('misc.poll.closeFailed'));
    }
  };

  const handleDelete = async (record: Poll) => {
    try {
      await deletePoll(record.id);
      message.success(t('misc.poll.deleted'));
      await load();
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('misc.poll.deleteFailed'));
    }
  };

  const openVote = async (record: Poll) => {
    setVoteOpen(true);
    setVoteLoading(true);
    setSelectedIds([]);
    setVoteDetail(null);
    try {
      const detail = await getPoll(record.id);
      setVoteDetail(detail);
      setSelectedIds(detail.options.filter((option) => option.myChoice).map((option) => option.id));
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('misc.poll.detailLoadFailed'));
    } finally {
      setVoteLoading(false);
    }
  };

  const handleVote = async () => {
    if (!voteDetail) {
      return;
    }
    if (selectedIds.length === 0) {
      message.error(t('misc.poll.optionRequired'));
      return;
    }
    if (
      voteDetail.multipleChoice &&
      voteDetail.maxChoices &&
      selectedIds.length > voteDetail.maxChoices
    ) {
      message.error(tt('misc.poll.maxChoices', { count: voteDetail.maxChoices }));
      return;
    }
    setVoting(true);
    try {
      await votePoll(voteDetail.id, selectedIds);
      message.success(t('misc.poll.submitted'));
      setVoteOpen(false);
      await load();
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('misc.poll.submitFailed'));
    } finally {
      setVoting(false);
    }
  };

  const votable = canVote && voteDetail?.status === 'PUBLISHED' && !voteDetail.myVoted;

  const columns: TableProps<Poll>['columns'] = [
    { title: t('common.title'), dataIndex: 'title', key: 'title', ellipsis: true },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (value: PollStatus) => {
        const meta = POLL_STATUS_META[value] ?? { text: value, color: 'default' };
        return <Tag color={meta.color}>{t(meta.labelKey)}</Tag>;
      },
    },
    {
      title: t('misc.poll.timeRange'),
      key: 'timeRange',
      width: 300,
      render: (_value, record) => rangeText(record.startTime, record.endTime),
    },
    {
      title: t('common.creator'),
      dataIndex: 'creatorName',
      key: 'creatorName',
      width: 110,
      render: (value: string | undefined, record) => value ?? record.creatorId ?? '-',
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 260,
      render: (_value, record) => (
        <Space size={4}>
          <Button type="link" size="small" onClick={() => void openVote(record)}>
            {record.status === 'PUBLISHED' ? t('misc.poll.tab') : t('common.view')}
          </Button>
          {canManage && record.status === 'DRAFT' ? (
            <Button type="link" size="small" onClick={() => void openEdit(record)}>
              {t('common.edit')}
            </Button>
          ) : null}
          {canManage && record.status === 'DRAFT' ? (
            <Popconfirm
              title={t('misc.poll.confirmPublish')}
              onConfirm={() => void handlePublish(record)}
            >
              <Button type="link" size="small">
                {t('misc.publish')}
              </Button>
            </Popconfirm>
          ) : null}
          {canManage && record.status === 'PUBLISHED' ? (
            <Popconfirm
              title={t('misc.poll.confirmClose')}
              onConfirm={() => void handleClose(record)}
            >
              <Button type="link" size="small">
                {t('common.close')}
              </Button>
            </Popconfirm>
          ) : null}
          {canManage && record.status !== 'PUBLISHED' ? (
            <Popconfirm
              title={t('misc.poll.confirmDelete')}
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
      <Space wrap>
        <Input
          allowClear
          placeholder={t('misc.poll.titleLabel')}
          style={{ width: 200 }}
          value={keyword}
          onChange={(event) => {
            setKeyword(event.target.value);
            setCurrent(1);
          }}
        />
        <Select
          allowClear
          placeholder={t('common.status')}
          style={{ width: 130 }}
          value={status || undefined}
          options={Object.entries(POLL_STATUS_META).map(([value, meta]) => ({
            label: t(meta.labelKey),
            value,
          }))}
          onChange={(value) => {
            setStatus((value as PollStatus) ?? '');
            setCurrent(1);
          }}
        />
        {canManage ? (
          <Button type="primary" onClick={openCreate}>
            {t('misc.poll.create')}
          </Button>
        ) : null}
        <Button onClick={() => void load()}>{t('common.refresh')}</Button>
      </Space>
      <Table<Poll>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={data}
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
        title={editing ? t('misc.poll.edit') : t('misc.poll.create')}
        width={760}
        onOk={() => void handleSave()}
        confirmLoading={saving}
        onCancel={() => setModalOpen(false)}
        destroyOnClose
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="title"
            label={t('common.title')}
            rules={[{ required: true, message: t('misc.poll.titleRequired') }]}
          >
            <Input maxLength={128} />
          </Form.Item>
          <Form.Item name="description" label={t('common.description')}>
            <Input.TextArea rows={3} maxLength={1000} showCount placeholder={t('misc.optional')} />
          </Form.Item>
          <Space size="middle" style={{ display: 'flex' }}>
            <Form.Item
              name="multipleChoice"
              label={t('misc.poll.multi')}
              valuePropName="checked"
              style={{ flex: 1 }}
            >
              <Switch
                checkedChildren={t('misc.poll.multi')}
                unCheckedChildren={t('misc.poll.single')}
              />
            </Form.Item>
            <Form.Item
              name="anonymous"
              label={t('misc.poll.anonymous')}
              valuePropName="checked"
              style={{ flex: 1 }}
            >
              <Switch />
            </Form.Item>
            <Form.Item
              noStyle
              shouldUpdate={(prev, next) => prev.multipleChoice !== next.multipleChoice}
            >
              {({ getFieldValue }) =>
                getFieldValue('multipleChoice') ? (
                  <Form.Item
                    name="maxChoices"
                    label={t('misc.poll.maxSelectable')}
                    style={{ flex: 1 }}
                  >
                    <InputNumber min={2} max={20} style={{ width: '100%' }} />
                  </Form.Item>
                ) : null
              }
            </Form.Item>
          </Space>
          <Form.Item
            name="timeRange"
            label={t('misc.poll.timeRange')}
            rules={[{ required: true, message: t('misc.poll.timeRangeRequired') }]}
          >
            <DatePicker.RangePicker showTime style={{ width: '100%' }} />
          </Form.Item>
          <Form.List
            name="options"
            rules={[
              {
                validator: async (_rule, value: Array<{ optionText: string }> | undefined) => {
                  if (!value || value.length < 2) {
                    throw new Error(t('misc.poll.minOptions'));
                  }
                },
              },
            ]}
          >
            {(fields, { add, remove }, { errors }) => (
              <>
                {fields.map((field, index) => (
                  <Space key={field.key} align="baseline" style={{ display: 'flex' }}>
                    <Form.Item
                      name={[field.name, 'optionText']}
                      rules={[{ required: true, message: t('misc.poll.optionPlaceholder') }]}
                      style={{ flex: 1 }}
                    >
                      <Input
                        placeholder={tt('misc.poll.optionLabel', { index: index + 1 })}
                        maxLength={128}
                      />
                    </Form.Item>
                    <Button
                      danger
                      type="link"
                      disabled={fields.length <= 2}
                      onClick={() => remove(field.name)}
                    >
                      {t('common.delete')}
                    </Button>
                  </Space>
                ))}
                <Space>
                  <Button type="dashed" onClick={() => add({ optionText: '' })}>
                    {t('misc.poll.addOption')}
                  </Button>
                  <Form.ErrorList errors={errors} />
                </Space>
              </>
            )}
          </Form.List>
        </Form>
      </Modal>
      <Modal
        open={voteOpen}
        title={voteDetail?.title ?? t('misc.poll.tab')}
        width={640}
        okText={t('misc.poll.submit')}
        onOk={() => void handleVote()}
        confirmLoading={voting}
        okButtonProps={{ disabled: !votable || selectedIds.length === 0 }}
        onCancel={() => setVoteOpen(false)}
        destroyOnClose
      >
        <Spin spinning={voteLoading}>
          {voteDetail ? (
            <Space direction="vertical" size="middle" style={{ width: '100%' }}>
              {voteDetail.description ? <div>{voteDetail.description}</div> : null}
              <Space wrap size={8}>
                <Tag color={POLL_STATUS_META[voteDetail.status]?.color ?? 'default'}>
                  {POLL_STATUS_META[voteDetail.status]
                    ? t(POLL_STATUS_META[voteDetail.status].labelKey)
                    : voteDetail.status}
                </Tag>
                <Tag color={voteDetail.multipleChoice ? 'blue' : 'default'}>
                  {voteDetail.multipleChoice ? t('misc.poll.multi') : t('misc.poll.single')}
                </Tag>
                {voteDetail.maxChoices && voteDetail.multipleChoice ? (
                  <Tag>{t('misc.poll.maxTag', { count: voteDetail.maxChoices })}</Tag>
                ) : null}
                <Tag color="cyan">
                  {t('misc.poll.totalVotes', { count: voteDetail.totalVotes ?? 0 })}
                </Tag>
                {voteDetail.myVoted ? <Tag color="success">{t('misc.poll.voted')}</Tag> : null}
              </Space>
              {voteDetail.multipleChoice ? (
                <Checkbox.Group
                  value={selectedIds}
                  disabled={!votable}
                  onChange={(values) => setSelectedIds(values.map((value) => Number(value)))}
                  style={{ display: 'flex', flexDirection: 'column', gap: 8 }}
                >
                  {voteDetail.options.map((option) => {
                    const count = option.voteCount ?? 0;
                    const percent = voteDetail.totalVotes
                      ? Math.round((count * 100) / voteDetail.totalVotes)
                      : 0;
                    return (
                      <Checkbox key={option.id} value={option.id}>
                        {option.optionText}
                        <span style={{ color: '#888', marginLeft: 8 }}>
                          {t('misc.poll.voteStat', { count, percent })}
                        </span>
                      </Checkbox>
                    );
                  })}
                </Checkbox.Group>
              ) : (
                <Radio.Group
                  value={selectedIds[0]}
                  disabled={!votable}
                  onChange={(event) => setSelectedIds([Number(event.target.value)])}
                  style={{ display: 'flex', flexDirection: 'column', gap: 8 }}
                >
                  {voteDetail.options.map((option) => {
                    const count = option.voteCount ?? 0;
                    const percent = voteDetail.totalVotes
                      ? Math.round((count * 100) / voteDetail.totalVotes)
                      : 0;
                    return (
                      <Radio key={option.id} value={option.id}>
                        {option.optionText}
                        <span style={{ color: '#888', marginLeft: 8 }}>
                          {t('misc.poll.voteStat', { count, percent })}
                        </span>
                      </Radio>
                    );
                  })}
                </Radio.Group>
              )}
              {!votable ? (
                <span style={{ color: '#888' }}>
                  {voteDetail.myVoted
                    ? t('misc.poll.alreadyVoted')
                    : voteDetail.status !== 'PUBLISHED'
                      ? t('misc.poll.notOpen')
                      : t('misc.poll.noPermission')}
                </span>
              ) : null}
            </Space>
          ) : null}
        </Spin>
      </Modal>
    </Space>
  );
}
