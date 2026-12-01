// OA 协同 - 公告：全员/部门/用户公告、发布撤回、已读统计与我的公告
import { useCallback, useEffect, useState } from 'react';
import {
  App,
  Button,
  Descriptions,
  Drawer,
  Form,
  Input,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
  Tabs,
  Tag,
} from 'antd';
import type { TableProps } from 'antd';
import {
  createNotice,
  getNotice,
  getNoticeStats,
  listNoticeRecipients,
  markNoticeRead,
  pageMyNotices,
  pageNotices,
  publishNotice,
  updateNotice,
  withdrawNotice,
  type OaNotice,
  type OaNoticeDetail,
  type OaNoticeInput,
  type OaNoticeRecipient,
  type OaNoticeScopeType,
  type OaNoticeStatus,
  type OaUserCandidate,
} from '../../api/collab';
import { hasPermission } from '../../utils/permission';
import { useI18n } from '../../i18n';
import { tt } from '../../i18n/t';
import type { MessageKey } from '../../i18n/messages';

/** 公告状态文案 */
const NOTICE_STATUS_META: Record<OaNoticeStatus, { labelKey: MessageKey; color: string }> = {
  DRAFT: { labelKey: 'collab.notice.status.DRAFT', color: 'default' },
  PUBLISHED: { labelKey: 'collab.notice.status.PUBLISHED', color: 'success' },
  WITHDRAWN: { labelKey: 'collab.notice.status.WITHDRAWN', color: 'warning' },
};

/** 公告范围文案 */
const SCOPE_META: Record<OaNoticeScopeType, { labelKey: MessageKey; color: string }> = {
  ALL: { labelKey: 'collab.notice.scopeType.ALL', color: 'blue' },
  DEPT: { labelKey: 'collab.notice.scopeType.DEPT', color: 'purple' },
  USER: { labelKey: 'collab.notice.scopeType.USER', color: 'cyan' },
};

/** 公告表单值 */
interface NoticeFormValues {
  title: string;
  content: string;
  scopeType: OaNoticeScopeType;
  scopeValue?: string;
  remark?: string;
  recipients?: number[];
}

/** 时间格式化为展示文本 */
function timeText(value?: string): string {
  return value ? value.replace('T', ' ').slice(0, 16) : '-';
}

/** 候选用户展示名 */
function candidateName(item: OaUserCandidate): string {
  return item.nickname || item.username || String(item.userId);
}

export default function CollabNoticePage() {
  const { message } = App.useApp();
  const { t } = useI18n();

  const [tab, setTab] = useState<'all' | 'mine'>('all');
  const [notices, setNotices] = useState<OaNotice[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [keyword, setKeyword] = useState('');
  const [status, setStatus] = useState<OaNoticeStatus | ''>('');
  const [scopeType, setScopeType] = useState<OaNoticeScopeType | ''>('');
  const [loading, setLoading] = useState(false);

  const [modal, setModal] = useState(false);
  const [editingNotice, setEditingNotice] = useState<OaNotice | null>(null);
  const [candidates, setCandidates] = useState<OaUserCandidate[]>([]);
  const [detailOpen, setDetailOpen] = useState(false);
  const [detail, setDetail] = useState<OaNoticeDetail | null>(null);
  const [saving, setSaving] = useState(false);

  const [form] = Form.useForm<NoticeFormValues>();

  const canManage = hasPermission('sys:oa:notice:manage');
  const canStats = hasPermission('sys:oa:notice:stats');

  const loadNotices = useCallback(async () => {
    try {
      const params = {
        current: page,
        size: 10,
        keyword: keyword.trim() || undefined,
        status,
        scopeType,
      };
      const result = tab === 'mine' ? await pageMyNotices(params) : await pageNotices(params);
      setNotices(result.records);
      setTotal(result.total);
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('collab.notice.queryFailed'));
      setNotices([]);
      setTotal(0);
    }
  }, [tab, page, keyword, status, scopeType, message]);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      await loadNotices();
    } finally {
      setLoading(false);
    }
  }, [loadNotices]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const searchCandidates = async (value?: string) => {
    try {
      setCandidates(
        await listNoticeRecipients({ keyword: value?.trim() || undefined, limit: 100 }),
      );
    } catch (error) {
      message.error(
        error instanceof Error ? error.message : t('collab.notice.candidateQueryFailed'),
      );
    }
  };

  const openNotice = async (record: OaNotice | null) => {
    setEditingNotice(record);
    form.resetFields();
    let recipientIds: number[] = [];
    if (record) {
      try {
        const data = await getNotice(record.id);
        recipientIds = data.recipients.map((item) => item.userId);
      } catch (error) {
        message.error(error instanceof Error ? error.message : t('collab.notice.detailLoadFailed'));
        return;
      }
    }
    form.setFieldsValue({
      title: record?.title,
      content: record?.content,
      scopeType: record?.scopeType ?? 'ALL',
      scopeValue: record?.scopeValue,
      remark: record?.remark,
      recipients: recipientIds,
    });
    setModal(true);
    void searchCandidates();
  };

  const saveNotice = async () => {
    const values = await form.validateFields();
    const recipients = (values.recipients ?? []).map((userId) => {
      const candidate = candidates.find((item) => item.userId === userId);
      return {
        userId,
        userName: candidate ? candidateName(candidate) : undefined,
      };
    });
    if (values.scopeType === 'USER' && recipients.length === 0) {
      message.error(t('collab.notice.recipientsRequired'));
      return;
    }
    const payload: OaNoticeInput = {
      title: values.title.trim(),
      content: values.content,
      scopeType: values.scopeType,
      scopeValue: values.scopeType === 'ALL' ? undefined : values.scopeValue?.trim() || undefined,
      remark: values.remark?.trim() || undefined,
      recipients,
    };
    setSaving(true);
    try {
      if (editingNotice) {
        await updateNotice(editingNotice.id, payload);
        message.success(t('collab.notice.updated'));
      } else {
        await createNotice(payload);
        message.success(t('collab.notice.draftCreated'));
      }
      setModal(false);
      await refresh();
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('collab.notice.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const publish = async (record: OaNotice) => {
    try {
      await publishNotice(record.id);
      message.success(t('collab.notice.published'));
      await refresh();
      if (detailOpen && detail?.id === record.id) {
        await openDetail(record.id, canStats);
      }
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('collab.notice.publishFailed'));
    }
  };

  const withdraw = async (record: OaNotice) => {
    try {
      await withdrawNotice(record.id);
      message.success(t('collab.notice.withdrawn'));
      await refresh();
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('collab.notice.withdrawFailed'));
    }
  };

  const openDetail = async (id: number, withStats: boolean) => {
    setDetailOpen(true);
    try {
      const data = withStats ? await getNoticeStats(id) : await getNotice(id);
      setDetail(data);
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('collab.notice.detailLoadFailed'));
    }
  };

  const markRead = async () => {
    if (!detail) {
      return;
    }
    try {
      await markNoticeRead(detail.id);
      message.success(t('collab.notice.markedRead'));
      await openDetail(detail.id, canStats);
      await refresh();
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('collab.notice.markReadFailed'));
    }
  };

  const columns: TableProps<OaNotice>['columns'] = [
    { title: t('common.title'), dataIndex: 'title', key: 'title', ellipsis: true },
    {
      title: t('collab.notice.scope'),
      dataIndex: 'scopeType',
      key: 'scopeType',
      width: 100,
      render: (value: OaNoticeScopeType) => {
        const meta = SCOPE_META[value] ?? { labelKey: value as MessageKey, color: 'default' };
        return <Tag color={meta.color}>{t(meta.labelKey)}</Tag>;
      },
    },
    {
      title: t('collab.notice.scopeValue'),
      dataIndex: 'scopeValue',
      key: 'scopeValue',
      width: 110,
      render: (value?: string) => value ?? '-',
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (value: OaNoticeStatus) => {
        const meta = NOTICE_STATUS_META[value] ?? {
          labelKey: value as MessageKey,
          color: 'default',
        };
        return <Tag color={meta.color}>{t(meta.labelKey)}</Tag>;
      },
    },
    {
      title: t('collab.notice.publisher'),
      dataIndex: 'publisher',
      key: 'publisher',
      width: 110,
      render: (value?: string) => value ?? '-',
    },
    {
      title: t('collab.notice.publishTime'),
      dataIndex: 'publishTime',
      key: 'publishTime',
      width: 160,
      render: (value?: string) => timeText(value),
    },
    {
      title: t('collab.notice.readStat'),
      key: 'readStat',
      width: 110,
      render: (_value, record) =>
        record.recipientCount === undefined
          ? '-'
          : `${record.readCount ?? 0}/${record.recipientCount}`,
    },
    {
      title: t('collab.notice.readStatus'),
      dataIndex: 'myReadFlag',
      key: 'myReadFlag',
      width: 100,
      render: (value?: number) =>
        tab === 'mine' ? (
          <Tag color={value === 1 ? 'success' : 'processing'}>
            {value === 1 ? t('collab.read') : t('collab.unread')}
          </Tag>
        ) : (
          '-'
        ),
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 230,
      render: (_value, record) => (
        <Space size={4}>
          <Button type="link" size="small" onClick={() => void openDetail(record.id, canStats)}>
            {t('common.detail')}
          </Button>
          {canManage && record.status === 'DRAFT' ? (
            <Button type="link" size="small" onClick={() => void openNotice(record)}>
              {t('common.edit')}
            </Button>
          ) : null}
          {canManage && record.status === 'DRAFT' ? (
            <Popconfirm
              title={t('collab.notice.confirmPublish')}
              onConfirm={() => void publish(record)}
            >
              <Button type="link" size="small">
                {t('collab.publish')}
              </Button>
            </Popconfirm>
          ) : null}
          {canManage && record.status === 'PUBLISHED' ? (
            <Popconfirm
              title={t('collab.notice.confirmWithdraw')}
              onConfirm={() => void withdraw(record)}
            >
              <Button type="link" size="small" danger>
                {t('collab.notice.withdraw')}
              </Button>
            </Popconfirm>
          ) : null}
        </Space>
      ),
    },
  ];

  const recipientColumns: TableProps<OaNoticeRecipient>['columns'] = [
    { title: t('collab.field.userId'), dataIndex: 'userId', key: 'userId', width: 100 },
    {
      title: t('collab.field.userName'),
      dataIndex: 'userName',
      key: 'userName',
      render: (value?: string) => value ?? '-',
    },
    {
      title: t('collab.notice.readStatus'),
      dataIndex: 'readFlag',
      key: 'readFlag',
      width: 100,
      render: (value?: number) => (
        <Tag color={value === 1 ? 'success' : 'default'}>
          {value === 1 ? t('collab.read') : t('collab.unread')}
        </Tag>
      ),
    },
    {
      title: t('collab.notice.readTime'),
      dataIndex: 'readTime',
      key: 'readTime',
      width: 160,
      render: (value?: string) => timeText(value),
    },
  ];

  return (
    <>
      <Tabs
        activeKey={tab}
        onChange={(key) => {
          setTab(key as 'all' | 'mine');
          setPage(1);
        }}
        items={[
          { key: 'all', label: t('collab.notice.list') },
          { key: 'mine', label: t('collab.notice.mine') },
        ]}
      />
      <Space direction="vertical" size="middle" style={{ width: '100%' }}>
        <Space wrap>
          <Input
            allowClear
            placeholder={t('collab.notice.titleLabel')}
            style={{ width: 200 }}
            value={keyword}
            onChange={(event) => {
              setKeyword(event.target.value);
              setPage(1);
            }}
          />
          <Select
            allowClear
            placeholder={t('common.status')}
            style={{ width: 130 }}
            value={status || undefined}
            options={Object.entries(NOTICE_STATUS_META).map(([value, meta]) => ({
              label: t(meta.labelKey),
              value,
            }))}
            onChange={(value) => {
              setStatus((value as OaNoticeStatus) ?? '');
              setPage(1);
            }}
          />
          <Select
            allowClear
            placeholder={t('collab.notice.scope')}
            style={{ width: 130 }}
            value={scopeType || undefined}
            options={Object.entries(SCOPE_META).map(([value, meta]) => ({
              label: t(meta.labelKey),
              value,
            }))}
            onChange={(value) => {
              setScopeType((value as OaNoticeScopeType) ?? '');
              setPage(1);
            }}
          />
          {canManage ? (
            <Button type="primary" onClick={() => void openNotice(null)}>
              {t('collab.notice.create')}
            </Button>
          ) : null}
          <Button onClick={() => void refresh()}>{t('common.refresh')}</Button>
        </Space>
        <Table<OaNotice>
          rowKey="id"
          loading={loading}
          columns={columns}
          dataSource={notices}
          scroll={{ x: 1200 }}
          pagination={{
            current: page,
            pageSize: 10,
            total,
            onChange: (next) => setPage(next),
          }}
        />
      </Space>
      <Modal
        open={modal}
        title={editingNotice ? t('collab.notice.editTitle') : t('collab.notice.create')}
        width={720}
        onOk={() => void saveNotice()}
        confirmLoading={saving}
        onCancel={() => setModal(false)}
        destroyOnClose
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="title"
            label={t('collab.notice.titleLabel')}
            rules={[{ required: true, message: t('collab.notice.titleRequired') }]}
          >
            <Input maxLength={128} />
          </Form.Item>
          <Form.Item
            name="content"
            label={t('collab.notice.contentLabel')}
            rules={[{ required: true, message: t('collab.notice.contentRequired') }]}
          >
            <Input.TextArea rows={6} maxLength={5000} showCount />
          </Form.Item>
          <Space size="middle" style={{ display: 'flex' }}>
            <Form.Item name="scopeType" label={t('collab.notice.publishScope')} style={{ flex: 1 }}>
              <Select
                options={Object.entries(SCOPE_META).map(([value, meta]) => ({
                  label: t(meta.labelKey),
                  value,
                }))}
              />
            </Form.Item>
            <Form.Item noStyle shouldUpdate={(prev, next) => prev.scopeType !== next.scopeType}>
              {({ getFieldValue }) =>
                getFieldValue('scopeType') === 'ALL' ? null : (
                  <Form.Item
                    name="scopeValue"
                    label={t('collab.notice.scopeValueLabel')}
                    style={{ flex: 1 }}
                    rules={
                      getFieldValue('scopeType') === 'DEPT'
                        ? [{ required: true, message: t('collab.validation.deptIdRequired') }]
                        : []
                    }
                  >
                    <Input maxLength={64} />
                  </Form.Item>
                )
              }
            </Form.Item>
          </Space>
          <Form.Item name="recipients" label={t('collab.notice.recipients')}>
            <Select
              mode="multiple"
              allowClear
              showSearch
              filterOption={false}
              placeholder={t('collab.notice.searchRecipients')}
              onSearch={(value) => void searchCandidates(value)}
              options={candidates.map((item) => ({
                label: `${candidateName(item)}（ID:${item.userId}）`,
                value: item.userId,
              }))}
            />
          </Form.Item>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={2} maxLength={255} showCount />
          </Form.Item>
        </Form>
      </Modal>
      <Drawer
        open={detailOpen}
        width={720}
        title={detail?.title ?? t('collab.notice.detailTitle')}
        onClose={() => setDetailOpen(false)}
      >
        {detail ? (
          <Space direction="vertical" size="middle" style={{ width: '100%' }}>
            <Descriptions column={2} bordered size="small">
              <Descriptions.Item label={t('collab.notice.scope')}>
                <Tag color={SCOPE_META[detail.scopeType]?.color ?? 'default'}>
                  {SCOPE_META[detail.scopeType]
                    ? t(SCOPE_META[detail.scopeType].labelKey)
                    : detail.scopeType}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label={t('common.status')}>
                <Tag color={NOTICE_STATUS_META[detail.status]?.color ?? 'default'}>
                  {NOTICE_STATUS_META[detail.status]
                    ? t(NOTICE_STATUS_META[detail.status].labelKey)
                    : detail.status}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label={t('collab.notice.publisher')}>
                {detail.publisher ?? '-'}
              </Descriptions.Item>
              <Descriptions.Item label={t('collab.notice.publishTime')}>
                {timeText(detail.publishTime)}
              </Descriptions.Item>
              <Descriptions.Item label={t('collab.notice.readStat')} span={2}>
                {detail.readCount ?? 0} / {detail.recipientCount ?? 0}
              </Descriptions.Item>
            </Descriptions>
            <Input.TextArea value={detail.content} rows={8} readOnly />
            {tab === 'mine' && detail.status === 'PUBLISHED' && detail.myReadFlag !== 1 ? (
              <Button type="primary" onClick={() => void markRead()}>
                {t('collab.notice.markRead')}
              </Button>
            ) : null}
            <Table<OaNoticeRecipient>
              rowKey="userId"
              size="small"
              pagination={false}
              columns={recipientColumns}
              dataSource={detail.recipients}
            />
          </Space>
        ) : null}
      </Drawer>
    </>
  );
}
