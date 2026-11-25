// 职代会提案（M-P3）：提交 → 立案 → 办理 → 反馈 → 评价（单向，评价后终态）。
//
// 管理端只展示可执行动作：立案（SUBMITTED）、办理（FILED）、反馈（HANDLING）；
// 「我的提案」给提交人提交、查看与评价，评价入口只在 FEEDBACK 出现——后端校验提交人本人，
// 前端不猜身份，只按状态收敛入口。

import {
  Button,
  Card,
  Descriptions,
  Drawer,
  Form,
  Input,
  Modal,
  Rate,
  Select,
  Space,
  Table,
  Tabs,
  Tag,
  Typography,
  message,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import dayjs from 'dayjs';
import { useCallback, useState, useEffect } from 'react';
import {
  createUnionProposal,
  feedbackUnionProposal,
  fileUnionProposal,
  getUnionProposal,
  getUnionProposalPortal,
  handleUnionProposal,
  pageUnionProposalPortal,
  pageUnionProposals,
  rateUnionProposal,
  type UnionProposalSaveCommand,
  type UnionProposalView,
} from '../api/party';
import { hasPermission } from '../api/client';
import { useI18n } from '../i18n';
import type { MessageKey } from '../i18n/messages';

/** 每页条数 */
const PAGE_SIZE = 10;

/** 提案状态选项：只存词条键，渲染时现翻 */
const STATUS_OPTIONS: Array<{ value: string; labelKey: MessageKey }> = [
  { value: 'SUBMITTED', labelKey: 'enum.submitted' },
  { value: 'FILED', labelKey: 'enum.filed' },
  { value: 'HANDLING', labelKey: 'enum.handling' },
  { value: 'FEEDBACK', labelKey: 'enum.feedback' },
  { value: 'RATED', labelKey: 'enum.rated' },
];

/** 状态 → 词条键 */
const STATUS_LABEL_KEYS: Record<string, MessageKey> = {
  SUBMITTED: 'enum.submitted',
  FILED: 'enum.filed',
  HANDLING: 'enum.handling',
  FEEDBACK: 'enum.feedback',
  RATED: 'enum.rated',
};

/** 状态颜色 */
const STATUS_COLOR: Record<string, string> = {
  SUBMITTED: 'default',
  FILED: 'blue',
  HANDLING: 'orange',
  FEEDBACK: 'green',
  RATED: 'purple',
};

/** 管理动作 */
type ActionMode = 'FILE' | 'HANDLE' | 'FEEDBACK' | 'RATE';

/** 管理动作标题：只存词条键 */
const ACTION_TITLE_KEYS: Record<ActionMode, MessageKey> = {
  FILE: 'proposal.actionFiled',
  HANDLE: 'proposal.actionHandle',
  FEEDBACK: 'proposal.actionFeedback',
  RATE: 'proposal.actionRate',
};

/** 管理动作确认文案：只存词条键 */
const ACTION_OK_TEXT_KEYS: Record<ActionMode, MessageKey> = {
  FILE: 'proposal.okFiled',
  HANDLE: 'proposal.okHandle',
  FEEDBACK: 'proposal.okFeedback',
  RATE: 'proposal.okRate',
};

/** 管理动作表单值 */
interface ActionFormValues {
  handler?: string;
  feedback?: string;
  rating?: number;
}

/**
 * 格式化时间。
 *
 * @param value 时间文本
 * @returns 展示用时间
 */
function formatTime(value?: string | null): string {
  return value ? dayjs(value).format('YYYY-MM-DD HH:mm') : '—';
}

/** 职代会提案页 */
export default function UnionProposalPage() {
  const { t } = useI18n();
  const canManage = hasPermission('sys:union:proposal:manage');
  const canList = hasPermission('sys:union:proposal:list');

  const [activeTab, setActiveTab] = useState(canList ? 'manage' : 'mine');

  const [rows, setRows] = useState<UnionProposalView[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [keyword, setKeyword] = useState('');
  const [status, setStatus] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);

  const [myRows, setMyRows] = useState<UnionProposalView[]>([]);
  const [myTotal, setMyTotal] = useState(0);
  const [myCurrent, setMyCurrent] = useState(1);
  const [myLoading, setMyLoading] = useState(false);

  const [detail, setDetail] = useState<UnionProposalView | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [createForm] = Form.useForm<UnionProposalSaveCommand>();

  const [actionMode, setActionMode] = useState<ActionMode | null>(null);
  const [actionTarget, setActionTarget] = useState<UnionProposalView | null>(null);
  const [actionForm] = Form.useForm<ActionFormValues>();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageUnionProposals({
        keyword: keyword || undefined,
        status,
        current,
        size: PAGE_SIZE,
      });
      setRows(page.records);
      setTotal(Number(page.total));
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('proposal.loadFailed'));
    } finally {
      setLoading(false);
    }
  }, [current, keyword, status, t]);

  const loadMine = useCallback(async () => {
    setMyLoading(true);
    try {
      const page = await pageUnionProposalPortal({ current: myCurrent, size: PAGE_SIZE });
      setMyRows(page.records);
      setMyTotal(Number(page.total));
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('proposal.mineLoadFailed'));
    } finally {
      setMyLoading(false);
    }
  }, [myCurrent, t]);

  useEffect(() => {
    if (activeTab === 'manage') {
      void load();
    }
  }, [activeTab, load]);

  useEffect(() => {
    if (activeTab === 'mine') {
      void loadMine();
    }
  }, [activeTab, loadMine]);

  const reloadCurrent = useCallback(async () => {
    if (activeTab === 'mine') {
      await loadMine();
    } else {
      await load();
    }
  }, [activeTab, load, loadMine]);

  const openDetail = async (row: UnionProposalView, portal: boolean) => {
    try {
      setDetail(portal ? await getUnionProposalPortal(row.id) : await getUnionProposal(row.id));
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('proposal.detailLoadFailed'));
    }
  };

  const openAction = (row: UnionProposalView, mode: ActionMode) => {
    setActionTarget(row);
    actionForm.resetFields();
    setActionMode(mode);
  };

  const submitProposal = async () => {
    const values = await createForm.validateFields();
    try {
      await createUnionProposal({ title: values.title, content: values.content });
      message.success(t('proposal.submitted'));
      setCreateOpen(false);
      createForm.resetFields();
      await loadMine();
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('proposal.submitFailed'));
    }
  };

  const confirmAction = async () => {
    if (!actionTarget || !actionMode) {
      return;
    }
    const values = await actionForm.validateFields();
    try {
      if (actionMode === 'FILE') {
        await fileUnionProposal(actionTarget.id, values.handler?.trim() || undefined);
      } else if (actionMode === 'HANDLE') {
        await handleUnionProposal(actionTarget.id, values.handler ?? '');
      } else if (actionMode === 'FEEDBACK') {
        await feedbackUnionProposal(actionTarget.id, values.feedback ?? '');
      } else {
        await rateUnionProposal(actionTarget.id, values.rating ?? 0);
      }
      message.success(t('proposal.actionDone', { action: t(ACTION_TITLE_KEYS[actionMode]) }));
      setActionMode(null);
      setActionTarget(null);
      actionForm.resetFields();
      await reloadCurrent();
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('common.actionFailed'));
    }
  };

  const manageColumns: ColumnsType<UnionProposalView> = [
    { title: t('proposal.no'), dataIndex: 'proposalNo', width: 130 },
    { title: t('proposal.colTitle'), dataIndex: 'title', ellipsis: true },
    {
      title: t('proposal.submitter'),
      dataIndex: 'submitterName',
      width: 100,
      render: (value) => value ?? '—',
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      width: 90,
      render: (value: string) => {
        const key = STATUS_LABEL_KEYS[value];
        return <Tag color={STATUS_COLOR[value] ?? 'default'}>{key ? t(key) : value}</Tag>;
      },
    },
    {
      title: t('proposal.handler'),
      dataIndex: 'handler',
      width: 100,
      render: (value) => value ?? '—',
    },
    {
      title: t('proposal.feedback'),
      dataIndex: 'feedback',
      ellipsis: true,
      render: (value) => value ?? '—',
    },
    {
      title: t('proposal.rating'),
      dataIndex: 'rating',
      width: 80,
      render: (value?: number | null) =>
        value ? t('proposal.ratingStars', { rating: value }) : '—',
    },
    {
      title: t('proposal.submitTime'),
      dataIndex: 'createTime',
      width: 160,
      render: (value?: string | null) => formatTime(value),
    },
    {
      title: t('common.operation'),
      key: 'actions',
      width: 190,
      render: (_value, row) => (
        <Space size={4} wrap>
          <Button type="link" size="small" onClick={() => void openDetail(row, false)}>
            {t('common.view')}
          </Button>
          {canManage && row.status === 'SUBMITTED' ? (
            <Button type="link" size="small" onClick={() => openAction(row, 'FILE')}>
              {t('proposal.file')}
            </Button>
          ) : null}
          {canManage && row.status === 'FILED' ? (
            <Button type="link" size="small" onClick={() => openAction(row, 'HANDLE')}>
              {t('proposal.handle')}
            </Button>
          ) : null}
          {canManage && row.status === 'HANDLING' ? (
            <Button type="link" size="small" onClick={() => openAction(row, 'FEEDBACK')}>
              {t('proposal.feedbackAction')}
            </Button>
          ) : null}
        </Space>
      ),
    },
  ];

  const myColumns: ColumnsType<UnionProposalView> = [
    { title: t('proposal.no'), dataIndex: 'proposalNo', width: 130 },
    { title: t('proposal.colTitle'), dataIndex: 'title', ellipsis: true },
    {
      title: t('common.status'),
      dataIndex: 'status',
      width: 90,
      render: (value: string) => {
        const key = STATUS_LABEL_KEYS[value];
        return <Tag color={STATUS_COLOR[value] ?? 'default'}>{key ? t(key) : value}</Tag>;
      },
    },
    {
      title: t('proposal.feedback'),
      dataIndex: 'feedback',
      ellipsis: true,
      render: (value) => value ?? '—',
    },
    {
      title: t('proposal.rating'),
      dataIndex: 'rating',
      width: 80,
      render: (value?: number | null) =>
        value ? t('proposal.ratingStars', { rating: value }) : '—',
    },
    {
      title: t('proposal.submitTime'),
      dataIndex: 'createTime',
      width: 160,
      render: (value?: string | null) => formatTime(value),
    },
    {
      title: t('common.operation'),
      key: 'actions',
      width: 140,
      render: (_value, row) => (
        <Space size={4}>
          <Button type="link" size="small" onClick={() => void openDetail(row, true)}>
            {t('common.view')}
          </Button>
          {row.status === 'FEEDBACK' ? (
            <Button type="link" size="small" onClick={() => openAction(row, 'RATE')}>
              {t('proposal.rate')}
            </Button>
          ) : null}
        </Space>
      ),
    },
  ];

  const manageTab = (
    <Card
      title={t('proposal.manageTab')}
      size="small"
      extra={
        <Space>
          <Input.Search
            allowClear
            placeholder={t('proposal.searchPlaceholder')}
            style={{ width: 200 }}
            onSearch={(value) => {
              setCurrent(1);
              setKeyword(value.trim());
            }}
          />
          <Select
            allowClear
            placeholder={t('common.allStatus')}
            style={{ width: 120 }}
            options={STATUS_OPTIONS.map((item) => ({
              value: item.value,
              label: t(item.labelKey),
            }))}
            value={status}
            onChange={(value) => {
              setCurrent(1);
              setStatus(value);
            }}
          />
        </Space>
      }
    >
      <Table
        rowKey="id"
        size="small"
        loading={loading}
        columns={manageColumns}
        dataSource={rows}
        scroll={{ x: 1200 }}
        pagination={{
          current,
          pageSize: PAGE_SIZE,
          total,
          showSizeChanger: false,
          onChange: setCurrent,
        }}
      />
    </Card>
  );

  const mineTab = (
    <Card
      title={t('proposal.mineTab')}
      size="small"
      extra={
        <Button type="primary" onClick={() => setCreateOpen(true)}>
          {t('proposal.submit')}
        </Button>
      }
    >
      <Table
        rowKey="id"
        size="small"
        loading={myLoading}
        columns={myColumns}
        dataSource={myRows}
        scroll={{ x: 1000 }}
        locale={{ emptyText: t('proposal.emptyMine') }}
        pagination={{
          current: myCurrent,
          pageSize: PAGE_SIZE,
          total: myTotal,
          showSizeChanger: false,
          onChange: setMyCurrent,
        }}
      />
    </Card>
  );

  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      <Tabs
        activeKey={activeTab}
        onChange={setActiveTab}
        items={
          canList
            ? [
                { key: 'manage', label: t('proposal.manageTab'), children: manageTab },
                { key: 'mine', label: t('proposal.mineTab'), children: mineTab },
              ]
            : [{ key: 'mine', label: t('proposal.mineTab'), children: mineTab }]
        }
      />

      <Modal
        title={t('proposal.submit')}
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        onOk={() => void submitProposal()}
        okText={t('proposal.submit')}
        destroyOnClose
      >
        <Form form={createForm} layout="vertical" preserve={false}>
          <Form.Item
            name="title"
            label={t('proposal.titleLabel')}
            rules={[{ required: true, message: t('proposal.titleRequired') }]}
          >
            <Input maxLength={200} showCount />
          </Form.Item>
          <Form.Item
            name="content"
            label={t('proposal.contentLabel')}
            rules={[{ required: true, message: t('proposal.contentRequired') }]}
          >
            <Input.TextArea rows={6} maxLength={2000} showCount />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={`${actionMode ? t(ACTION_TITLE_KEYS[actionMode]) : ''} · ${actionTarget?.title ?? ''}`}
        open={actionMode !== null}
        onCancel={() => setActionMode(null)}
        onOk={() => void confirmAction()}
        okText={actionMode ? t(ACTION_OK_TEXT_KEYS[actionMode]) : t('proposal.confirm')}
        destroyOnClose
      >
        <Form form={actionForm} layout="vertical" preserve={false}>
          {actionMode === 'FILE' || actionMode === 'HANDLE' ? (
            <Form.Item
              name="handler"
              label={t('proposal.handler')}
              rules={
                actionMode === 'HANDLE'
                  ? [{ required: true, message: t('proposal.handlerRequired') }]
                  : undefined
              }
            >
              <Input maxLength={64} placeholder={t('proposal.handlerPlaceholder')} />
            </Form.Item>
          ) : null}
          {actionMode === 'FEEDBACK' ? (
            <Form.Item
              name="feedback"
              label={t('proposal.feedbackLabel')}
              rules={[{ required: true, message: t('proposal.feedbackRequired') }]}
            >
              <Input.TextArea rows={5} maxLength={1000} showCount />
            </Form.Item>
          ) : null}
          {actionMode === 'RATE' ? (
            <Form.Item
              name="rating"
              label={t('proposal.ratingLabel')}
              rules={[{ required: true, message: t('proposal.ratingRequired') }]}
            >
              <Rate count={5} />
            </Form.Item>
          ) : null}
        </Form>
      </Modal>

      <Drawer
        title={t('proposal.detail')}
        width={640}
        open={detail !== null}
        onClose={() => setDetail(null)}
      >
        {detail ? (
          <Space direction="vertical" size={12} style={{ width: '100%' }}>
            <Descriptions size="small" column={2}>
              <Descriptions.Item label={t('proposal.no')}>{detail.proposalNo}</Descriptions.Item>
              <Descriptions.Item label={t('common.status')}>
                <Tag color={STATUS_COLOR[detail.status] ?? 'default'}>
                  {(() => {
                    const key = STATUS_LABEL_KEYS[detail.status];
                    return key ? t(key) : detail.status;
                  })()}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label={t('proposal.submitter')}>
                {detail.submitterName ?? '—'}
              </Descriptions.Item>
              <Descriptions.Item label={t('proposal.submitTime')}>
                {formatTime(detail.createTime)}
              </Descriptions.Item>
              <Descriptions.Item label={t('proposal.handler')}>
                {detail.handler ?? '—'}
              </Descriptions.Item>
              <Descriptions.Item label={t('proposal.filedAt')}>
                {formatTime(detail.filedAt)}
              </Descriptions.Item>
              <Descriptions.Item label={t('proposal.handledAt')}>
                {formatTime(detail.handledAt)}
              </Descriptions.Item>
              <Descriptions.Item label={t('proposal.feedbackAt')}>
                {formatTime(detail.feedbackAt)}
              </Descriptions.Item>
              <Descriptions.Item label={t('proposal.rating')}>
                {detail.rating ? <Rate disabled value={detail.rating} /> : '—'}
              </Descriptions.Item>
              <Descriptions.Item label={t('proposal.ratedAt')}>
                {formatTime(detail.ratedAt)}
              </Descriptions.Item>
            </Descriptions>
            <Typography.Title level={5} style={{ margin: 0 }}>
              {detail.title}
            </Typography.Title>
            <Typography.Paragraph style={{ whiteSpace: 'pre-wrap', marginBottom: 0 }}>
              {detail.content || t('proposal.noContent')}
            </Typography.Paragraph>
            {detail.feedback ? (
              <>
                <Typography.Text strong>{t('proposal.feedbackSection')}</Typography.Text>
                <Typography.Paragraph style={{ whiteSpace: 'pre-wrap', marginBottom: 0 }}>
                  {detail.feedback}
                </Typography.Paragraph>
              </>
            ) : null}
          </Space>
        ) : null}
      </Drawer>
    </Space>
  );
}
