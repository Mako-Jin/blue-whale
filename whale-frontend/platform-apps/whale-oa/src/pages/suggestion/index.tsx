// OA 建议箱：建议提交、列表浏览、详情回复与关闭
import { useCallback, useEffect, useState } from 'react';
import {
  App,
  Button,
  Descriptions,
  Drawer,
  Form,
  Input,
  List,
  Modal,
  Popconfirm,
  Select,
  Space,
  Switch,
  Table,
  Tag,
} from 'antd';
import type { TableProps } from 'antd';
import {
  closeSuggestion,
  createSuggestion,
  getSuggestion,
  pageSuggestions,
  replySuggestion,
  type Suggestion,
  type SuggestionCategory,
  type SuggestionDetail,
  type SuggestionStatus,
} from '../../api/culture';
import { hasPermission } from '../../utils/permission';
import { useI18n } from '../../i18n';
import type { MessageKey } from '../../i18n/messages';
import { tt } from '../../i18n/t';

/** 建议类别文案 */
const CATEGORY_META: Record<SuggestionCategory, { labelKey: MessageKey; color: string }> = {
  SUGGESTION: { labelKey: 'misc.suggestion.category.SUGGESTION', color: 'blue' },
  COMPLAINT: { labelKey: 'misc.suggestion.category.COMPLAINT', color: 'red' },
  PRAISE: { labelKey: 'misc.suggestion.category.PRAISE', color: 'green' },
  OTHER: { labelKey: 'misc.suggestion.category.OTHER', color: 'default' },
};

/** 建议状态文案 */
const SUGGESTION_STATUS_META: Record<SuggestionStatus, { labelKey: MessageKey; color: string }> = {
  PENDING: { labelKey: 'misc.suggestion.status.PENDING', color: 'default' },
  PROCESSING: { labelKey: 'misc.suggestion.status.PROCESSING', color: 'processing' },
  REPLIED: { labelKey: 'misc.suggestion.status.REPLIED', color: 'success' },
  CLOSED: { labelKey: 'misc.suggestion.status.CLOSED', color: 'warning' },
};

/** 建议表单值 */
interface SuggestionFormValues {
  title: string;
  category: SuggestionCategory;
  content: string;
  anonymous: boolean;
}

/** 回复表单值 */
interface ReplyFormValues {
  content: string;
  status: SuggestionStatus;
}

/** 时间展示 */
function timeText(value?: string): string {
  return value ? value.replace('T', ' ').slice(0, 16) : '-';
}

/** 提交人展示（匿名时隐藏） */
function submitterText(record: Suggestion): string {
  if (record.anonymous) {
    return tt('misc.suggestion.anonymous');
  }
  return record.submitterName || (record.submitterId ? String(record.submitterId) : '-');
}

export default function SuggestionPage() {
  const { message } = App.useApp();
  const { t } = useI18n();

  const [data, setData] = useState<Suggestion[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [keyword, setKeyword] = useState('');
  const [status, setStatus] = useState<SuggestionStatus | ''>('');
  const [category, setCategory] = useState<SuggestionCategory | ''>('');
  const [mine, setMine] = useState(false);
  const [loading, setLoading] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm<SuggestionFormValues>();

  const [detailOpen, setDetailOpen] = useState(false);
  const [detail, setDetail] = useState<SuggestionDetail | null>(null);
  const [replying, setReplying] = useState(false);
  const [replyForm] = Form.useForm<ReplyFormValues>();

  const canAdd = hasPermission('sys:oa:suggestion:add');
  const canReply = hasPermission('sys:oa:suggestion:reply');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageSuggestions({
        current,
        size: 10,
        keyword: keyword.trim() || undefined,
        status: status || undefined,
        category: category || undefined,
        mine: mine || undefined,
      });
      setData(page.records);
      setTotal(page.total);
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('misc.suggestion.queryFailed'));
      setData([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [current, keyword, status, category, mine, message]);

  useEffect(() => {
    void load();
  }, [load]);

  const openCreate = () => {
    form.resetFields();
    form.setFieldsValue({ category: 'SUGGESTION', anonymous: false });
    setModalOpen(true);
  };

  const handleSave = async () => {
    const values = await form.validateFields();
    setSaving(true);
    try {
      await createSuggestion({
        title: values.title.trim(),
        category: values.category,
        content: values.content.trim(),
        anonymous: values.anonymous,
      });
      message.success(t('misc.suggestion.submitted'));
      setModalOpen(false);
      await load();
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('misc.suggestion.submitFailed'));
    } finally {
      setSaving(false);
    }
  };

  const openDetail = async (record: Suggestion) => {
    setDetailOpen(true);
    setDetail(null);
    replyForm.resetFields();
    replyForm.setFieldsValue({ status: 'REPLIED' });
    try {
      setDetail(await getSuggestion(record.id));
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('misc.suggestion.detailLoadFailed'));
    }
  };

  const handleReply = async () => {
    if (!detail) {
      return;
    }
    const values = await replyForm.validateFields();
    setReplying(true);
    try {
      await replySuggestion(detail.id, {
        content: values.content.trim(),
        status: values.status,
      });
      message.success(t('misc.suggestion.replySubmitted'));
      replyForm.resetFields();
      replyForm.setFieldsValue({ status: 'REPLIED' });
      setDetail(await getSuggestion(detail.id));
      await load();
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('misc.suggestion.replyFailed'));
    } finally {
      setReplying(false);
    }
  };

  const handleClose = async () => {
    if (!detail) {
      return;
    }
    try {
      await closeSuggestion(detail.id);
      message.success(t('misc.suggestion.closed'));
      setDetail(await getSuggestion(detail.id));
      await load();
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('misc.suggestion.closeFailed'));
    }
  };

  const columns: TableProps<Suggestion>['columns'] = [
    { title: t('common.title'), dataIndex: 'title', key: 'title', ellipsis: true },
    {
      title: t('common.type'),
      dataIndex: 'category',
      key: 'category',
      width: 100,
      render: (value: SuggestionCategory) => {
        const meta = CATEGORY_META[value] ?? { text: value, color: 'default' };
        return <Tag color={meta.color}>{t(meta.labelKey)}</Tag>;
      },
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 110,
      render: (value: SuggestionStatus) => {
        const meta = SUGGESTION_STATUS_META[value] ?? { text: value, color: 'default' };
        return <Tag color={meta.color}>{t(meta.labelKey)}</Tag>;
      },
    },
    {
      title: t('misc.submitter'),
      key: 'submitter',
      width: 110,
      render: (_value, record) => submitterText(record),
    },
    {
      title: t('misc.submitTime'),
      dataIndex: 'createTime',
      key: 'createTime',
      width: 160,
      render: (value?: string) => timeText(value),
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 100,
      render: (_value, record) => (
        <Button type="link" size="small" onClick={() => void openDetail(record)}>
          {t('common.detail')}
        </Button>
      ),
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Input
          allowClear
          placeholder={t('misc.suggestion.titleLabel')}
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
          value={category || undefined}
          options={Object.entries(CATEGORY_META).map(([value, meta]) => ({
            label: t(meta.labelKey),
            value,
          }))}
          onChange={(value) => {
            setCategory((value as SuggestionCategory) ?? '');
            setCurrent(1);
          }}
        />
        <Select
          allowClear
          placeholder={t('common.status')}
          style={{ width: 120 }}
          value={status || undefined}
          options={Object.entries(SUGGESTION_STATUS_META).map(([value, meta]) => ({
            label: t(meta.labelKey),
            value,
          }))}
          onChange={(value) => {
            setStatus((value as SuggestionStatus) ?? '');
            setCurrent(1);
          }}
        />
        <Space size={6}>
          <span>{t('misc.suggestion.onlyMine')}</span>
          <Switch
            checked={mine}
            onChange={(checked) => {
              setMine(checked);
              setCurrent(1);
            }}
          />
        </Space>
        {canAdd ? (
          <Button type="primary" onClick={openCreate}>
            {t('misc.suggestion.submit')}
          </Button>
        ) : null}
        <Button onClick={() => void load()}>{t('common.refresh')}</Button>
      </Space>
      <Table<Suggestion>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={data}
        scroll={{ x: 900 }}
        pagination={{
          current,
          pageSize: 10,
          total,
          onChange: (page) => setCurrent(page),
        }}
      />
      <Modal
        open={modalOpen}
        title={t('misc.suggestion.submit')}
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
            rules={[{ required: true, message: t('misc.suggestion.titleRequired') }]}
          >
            <Input maxLength={128} />
          </Form.Item>
          <Form.Item
            name="category"
            label={t('common.type')}
            rules={[{ required: true, message: t('misc.suggestion.categoryRequired') }]}
          >
            <Select
              options={Object.entries(CATEGORY_META).map(([value, meta]) => ({
                label: t(meta.labelKey),
                value,
              }))}
            />
          </Form.Item>
          <Form.Item
            name="content"
            label={t('common.content')}
            rules={[{ required: true, message: t('misc.suggestion.contentRequired') }]}
          >
            <Input.TextArea rows={6} maxLength={5000} showCount />
          </Form.Item>
          <Form.Item
            name="anonymous"
            label={t('misc.suggestion.anonymousSubmit')}
            valuePropName="checked"
          >
            <Switch />
          </Form.Item>
        </Form>
      </Modal>
      <Drawer
        open={detailOpen}
        width={640}
        title={detail?.title ?? t('misc.suggestion.detailTitle')}
        onClose={() => setDetailOpen(false)}
      >
        {detail ? (
          <Space direction="vertical" size="middle" style={{ width: '100%' }}>
            <Descriptions
              column={2}
              size="small"
              bordered
              items={[
                { key: 'title', label: t('common.title'), children: detail.title, span: 2 },
                {
                  key: 'category',
                  label: t('common.type'),
                  children: CATEGORY_META[detail.category]
                    ? t(CATEGORY_META[detail.category].labelKey)
                    : detail.category,
                },
                {
                  key: 'status',
                  label: t('common.status'),
                  children: SUGGESTION_STATUS_META[detail.status]
                    ? t(SUGGESTION_STATUS_META[detail.status].labelKey)
                    : detail.status,
                },
                ...(detail.anonymous
                  ? []
                  : [
                      {
                        key: 'submitter',
                        label: t('misc.submitter'),
                        children: submitterText(detail),
                      },
                    ]),
                {
                  key: 'createTime',
                  label: t('misc.submitTime'),
                  children: timeText(detail.createTime),
                },
                {
                  key: 'handler',
                  label: t('misc.suggestion.handler'),
                  children: detail.handlerName || '-',
                },
                {
                  key: 'handledTime',
                  label: t('misc.suggestion.handleTime'),
                  children: timeText(detail.handledTime),
                },
              ]}
            />
            <div>
              <div style={{ fontWeight: 600, marginBottom: 8 }}>{t('common.content')}</div>
              <div style={{ whiteSpace: 'pre-wrap' }}>{detail.content || '-'}</div>
            </div>
            <div>
              <div style={{ fontWeight: 600, marginBottom: 8 }}>{t('misc.suggestion.reply')}</div>
              <List
                size="small"
                dataSource={detail.replies}
                locale={{ emptyText: t('misc.suggestion.noReply') }}
                renderItem={(item) => (
                  <List.Item>
                    <Space direction="vertical" size={2} style={{ width: '100%' }}>
                      <Space size={8}>
                        <span style={{ fontWeight: 600 }}>
                          {item.replierName || item.replierId || '-'}
                        </span>
                        <span style={{ color: '#888' }}>{timeText(item.createTime)}</span>
                      </Space>
                      <div style={{ whiteSpace: 'pre-wrap' }}>{item.content}</div>
                    </Space>
                  </List.Item>
                )}
              />
            </div>
            {canReply && detail.status !== 'CLOSED' ? (
              <Form form={replyForm} layout="vertical">
                <Form.Item
                  name="content"
                  label={t('misc.suggestion.replyContent')}
                  rules={[{ required: true, message: t('misc.suggestion.replyRequired') }]}
                >
                  <Input.TextArea rows={3} maxLength={1000} showCount />
                </Form.Item>
                <Space size="middle" style={{ display: 'flex' }}>
                  <Form.Item
                    name="status"
                    label={t('misc.suggestion.statusLabel')}
                    style={{ flex: 1 }}
                  >
                    <Select
                      options={[
                        { label: t('misc.suggestion.status.PROCESSING'), value: 'PROCESSING' },
                        { label: t('misc.suggestion.status.REPLIED'), value: 'REPLIED' },
                      ]}
                    />
                  </Form.Item>
                  <Space>
                    <Button type="primary" loading={replying} onClick={() => void handleReply()}>
                      {t('misc.suggestion.reply')}
                    </Button>
                    <Popconfirm
                      title={t('misc.suggestion.closeConfirm')}
                      onConfirm={() => void handleClose()}
                    >
                      <Button danger>{t('common.close')}</Button>
                    </Popconfirm>
                  </Space>
                </Space>
              </Form>
            ) : null}
          </Space>
        ) : null}
      </Drawer>
    </Space>
  );
}
