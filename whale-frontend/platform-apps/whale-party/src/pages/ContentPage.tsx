// 党建内容（M-P2）：草稿 → 待审 → 发布 → 下线 的先审后发管理。
//
// 页面不在「发布态编辑」后直接提示成功：后端会把内容退回待审，
// 这里同步给出明确提示，避免作者以为改完就上线了。
// 审核按钮只对持有 sys:party:content:audit 的角色展示，支部委员可投稿但无权自审。

import {
  Button,
  Card,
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
  Timeline,
  Typography,
  message,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useCallback, useEffect, useState } from 'react';
import {
  approveContent,
  branchTree,
  createContent,
  getContent,
  listContentAudits,
  listContentReads,
  offlineContent,
  pageContent,
  rejectContent,
  submitContent,
  updateContent,
  type BranchTreeView,
  type ContentAuditView,
  type ContentReadView,
  type ContentSaveCommand,
  type ContentView,
} from '../api/party';
import { hasPermission } from '../api/client';
import { useI18n } from '../i18n';
import type { MessageKey } from '../i18n/messages';

/** 每页条数 */
const PAGE_SIZE = 10;

/** 状态选项：只存词条键，渲染时现翻 */
const STATUS_OPTIONS: Array<{ value: string; labelKey: MessageKey }> = [
  { value: 'DRAFT', labelKey: 'enum.draft' },
  { value: 'PENDING', labelKey: 'enum.pendingReview' },
  { value: 'PUBLISHED', labelKey: 'enum.published' },
  { value: 'OFFLINE', labelKey: 'enum.offline' },
];

/** 可见范围选项：只存词条键，渲染时现翻 */
const VISIBILITY_OPTIONS: Array<{ value: string; labelKey: MessageKey }> = [
  { value: 'ALL_MEMBERS', labelKey: 'enum.visibilityAllMembers' },
  { value: 'BRANCHES', labelKey: 'enum.visibilityBranches' },
  { value: 'ALL_STAFF', labelKey: 'enum.visibilityAllStaff' },
];

/** 状态颜色 */
const STATUS_COLOR: Record<string, string> = {
  DRAFT: 'default',
  PENDING: 'orange',
  PUBLISHED: 'green',
  OFFLINE: 'gray',
};

/** 内容表单值 */
interface ContentFormValues {
  category: string;
  title: string;
  summary?: string;
  coverFileId?: number | null;
  body?: string;
  attachments?: string;
  visibility: string;
  branchIds?: number[];
  remark?: string;
}

/**
 * 把支部树拍平成下拉选项。
 *
 * @param nodes 树节点
 * @param depth 当前层级
 * @returns 选项列表
 */
function flattenBranches(
  nodes: BranchTreeView[],
  depth = 0,
): Array<{ value: number; label: string }> {
  return nodes.flatMap((node) => [
    { value: node.id, label: `${'　'.repeat(depth)}${node.branchCode} ${node.branchName}` },
    ...flattenBranches(node.children ?? [], depth + 1),
  ]);
}

/**
 * 逗号分隔的文件 ID 转数组。
 *
 * @param text 输入文本
 * @returns 文件 ID 数组
 */
function parseFileIds(text?: string): number[] {
  if (!text) {
    return [];
  }
  return text
    .split(/[,，\s]+/)
    .map((part) => Number(part))
    .filter((value) => Number.isFinite(value) && value > 0);
}

/** 党建内容管理页 */
export default function ContentPage() {
  const { t } = useI18n();
  const [rows, setRows] = useState<ContentView[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [keyword, setKeyword] = useState('');
  const [status, setStatus] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);
  const [branchOptions, setBranchOptions] = useState<Array<{ value: number; label: string }>>([]);

  const [editing, setEditing] = useState<ContentView | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [form] = Form.useForm<ContentFormValues>();
  const visibility = Form.useWatch('visibility', form);

  const [auditTarget, setAuditTarget] = useState<ContentView | null>(null);
  const [audits, setAudits] = useState<ContentAuditView[]>([]);
  const [auditOpen, setAuditOpen] = useState(false);

  const [readsTarget, setReadsTarget] = useState<ContentView | null>(null);
  const [reads, setReads] = useState<ContentReadView[]>([]);
  const [readsOpen, setReadsOpen] = useState(false);

  const [rejectTarget, setRejectTarget] = useState<ContentView | null>(null);
  const [rejectForm] = Form.useForm<{ opinion: string }>();

  const canAudit = hasPermission('sys:party:content:audit');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageContent({
        keyword: keyword || undefined,
        status,
        current,
        size: PAGE_SIZE,
      });
      setRows(page.records);
      setTotal(Number(page.total));
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('content.loadFailed'));
    } finally {
      setLoading(false);
    }
  }, [current, keyword, status, t]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    branchTree()
      .then((tree) => setBranchOptions(flattenBranches(tree)))
      .catch(() => setBranchOptions([]));
  }, []);

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({ visibility: 'ALL_MEMBERS', branchIds: [] });
    setEditorOpen(true);
  };

  const openEdit = (row: ContentView) => {
    if (row.status === 'PENDING') {
      message.warning(t('content.pendingNotEditable'));
      return;
    }
    if (row.status === 'OFFLINE') {
      message.warning(t('content.offlineNotEditable'));
      return;
    }
    if (row.status === 'PUBLISHED') {
      message.warning(t('content.publishedEditWarning'));
    }
    setEditing(row);
    form.setFieldsValue({
      category: row.category,
      title: row.title,
      summary: row.summary ?? undefined,
      coverFileId: row.coverFileId ?? undefined,
      body: row.body ?? undefined,
      attachments: (row.attachmentFileIds ?? []).join(','),
      visibility: row.visibility,
      branchIds: row.branchIds ?? [],
      remark: row.remark ?? undefined,
    });
    setEditorOpen(true);
  };

  const submitEditor = async () => {
    const values = await form.validateFields();
    const payload: ContentSaveCommand = {
      category: values.category,
      title: values.title,
      summary: values.summary ?? null,
      coverFileId: values.coverFileId ?? null,
      body: values.body ?? null,
      attachmentFileIds: parseFileIds(values.attachments),
      visibility: values.visibility,
      branchIds: values.visibility === 'BRANCHES' ? (values.branchIds ?? []) : [],
      remark: values.remark ?? null,
    };
    try {
      if (editing) {
        const view = await updateContent(editing.id, payload);
        message.success(view.status === 'PENDING' ? t('content.savedPending') : t('content.saved'));
      } else {
        await createContent(payload);
        message.success(t('content.draftCreated'));
      }
      setEditorOpen(false);
      await load();
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('common.actionFailed'));
    }
  };

  const submitForAudit = async (row: ContentView) => {
    try {
      await submitContent(row.id);
      message.success(t('content.submitted'));
      await load();
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('content.submitFailed'));
    }
  };

  const approve = async (row: ContentView) => {
    try {
      await approveContent(row.id);
      message.success(t('content.approved'));
      await load();
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('content.approveFailed'));
    }
  };

  const reject = async () => {
    if (!rejectTarget) {
      return;
    }
    const values = await rejectForm.validateFields();
    try {
      await rejectContent(rejectTarget.id, values.opinion);
      message.success(t('content.rejected'));
      setRejectTarget(null);
      rejectForm.resetFields();
      await load();
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('content.rejectFailed'));
    }
  };

  const offline = async (row: ContentView) => {
    try {
      await offlineContent(row.id);
      message.success(t('content.offlined'));
      await load();
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('content.offlineFailed'));
    }
  };

  const openAudits = async (row: ContentView) => {
    try {
      setAuditTarget(row);
      setAudits(await listContentAudits(row.id));
      setAuditOpen(true);
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('content.auditLoadFailed'));
    }
  };

  const openReads = async (row: ContentView) => {
    try {
      setReadsTarget(row);
      setReads(await listContentReads(row.id));
      setReadsOpen(true);
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('content.readLoadFailed'));
    }
  };

  const preview = async (row: ContentView) => {
    try {
      const detail = await getContent(row.id);
      Modal.info({
        title: detail.title,
        width: 720,
        content: (
          <Space direction="vertical" size={12} style={{ width: '100%' }}>
            <Descriptions size="small" column={2}>
              <Descriptions.Item label={t('content.colCategory')}>
                {detail.category}
              </Descriptions.Item>
              <Descriptions.Item label={t('content.colScope')}>
                {detail.visibilityLabel}
              </Descriptions.Item>
              <Descriptions.Item label={t('content.colAuthor')}>
                {detail.authorName ?? '—'}
              </Descriptions.Item>
              <Descriptions.Item label={t('content.readers')}>{detail.readCount}</Descriptions.Item>
            </Descriptions>
            <Typography.Paragraph style={{ whiteSpace: 'pre-wrap', marginBottom: 0 }}>
              {detail.body || t('content.noBody')}
            </Typography.Paragraph>
          </Space>
        ),
      });
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('content.previewLoadFailed'));
    }
  };

  const columns: ColumnsType<ContentView> = [
    { title: t('content.colTitle'), dataIndex: 'title', ellipsis: true },
    { title: t('content.colCategory'), dataIndex: 'category', width: 110 },
    { title: t('content.colScope'), dataIndex: 'visibilityLabel', width: 100 },
    {
      title: t('content.colAuthor'),
      dataIndex: 'authorName',
      width: 100,
      render: (value) => value ?? '—',
    },
    {
      title: t('content.colReads'),
      dataIndex: 'readCount',
      width: 80,
      render: (value: number) => t('common.peopleCount', { count: value ?? 0 }),
    },
    {
      title: t('common.status'),
      dataIndex: 'statusLabel',
      width: 90,
      render: (_value, row) => (
        <Tag color={STATUS_COLOR[row.status] ?? 'default'}>{row.statusLabel}</Tag>
      ),
    },
    {
      title: t('content.colUpdateTime'),
      dataIndex: 'updateTime',
      width: 160,
      render: (value) => value ?? '—',
    },
    {
      title: t('common.operation'),
      key: 'actions',
      width: 260,
      render: (_value, row) => (
        <Space size={4} wrap>
          <Button type="link" size="small" onClick={() => void preview(row)}>
            {t('content.preview')}
          </Button>
          <Button type="link" size="small" onClick={() => openEdit(row)}>
            {t('common.edit')}
          </Button>
          {row.status === 'DRAFT' ? (
            <Button type="link" size="small" onClick={() => void submitForAudit(row)}>
              {t('content.submit')}
            </Button>
          ) : null}
          {row.status === 'PENDING' && canAudit ? (
            <>
              <Button type="link" size="small" onClick={() => void approve(row)}>
                {t('content.approve')}
              </Button>
              <Button
                type="link"
                size="small"
                danger
                onClick={() => {
                  setRejectTarget(row);
                  rejectForm.resetFields();
                }}
              >
                {t('content.reject')}
              </Button>
            </>
          ) : null}
          {row.status === 'PUBLISHED' && canAudit ? (
            <Popconfirm title={t('content.offlineConfirm')} onConfirm={() => void offline(row)}>
              <Button type="link" size="small" danger>
                {t('content.offline')}
              </Button>
            </Popconfirm>
          ) : null}
          <Button type="link" size="small" onClick={() => void openAudits(row)}>
            {t('content.trail')}
          </Button>
          <Button type="link" size="small" onClick={() => void openReads(row)}>
            {t('content.reads')}
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      <Card
        title={t('content.title')}
        size="small"
        extra={
          <Space>
            <Input.Search
              allowClear
              placeholder={t('content.searchPlaceholder')}
              style={{ width: 220 }}
              onSearch={(value) => {
                setCurrent(1);
                setKeyword(value.trim());
              }}
            />
            <Select
              allowClear
              placeholder={t('common.status')}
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
            <Button type="primary" onClick={openCreate}>
              {t('content.create')}
            </Button>
          </Space>
        }
      >
        <Table
          rowKey="id"
          size="small"
          loading={loading}
          columns={columns}
          dataSource={rows}
          scroll={{ x: 1100 }}
          pagination={{
            current,
            pageSize: PAGE_SIZE,
            total,
            showSizeChanger: false,
            onChange: setCurrent,
          }}
        />
      </Card>

      <Drawer
        title={editing ? t('content.edit') : t('content.newTitle')}
        width={760}
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        extra={
          <Space>
            <Button onClick={() => setEditorOpen(false)}>{t('common.cancel')}</Button>
            <Button type="primary" onClick={() => void submitEditor()}>
              {t('common.save')}
            </Button>
          </Space>
        }
      >
        <Form form={form} layout="vertical" preserve={false}>
          <Form.Item
            name="title"
            label={t('content.formTitle')}
            rules={[{ required: true, message: t('content.formTitleRequired') }]}
          >
            <Input maxLength={200} showCount />
          </Form.Item>
          <Form.Item
            name="category"
            label={t('content.formCategory')}
            rules={[{ required: true, message: t('content.formCategoryRequired') }]}
          >
            <Input maxLength={64} placeholder={t('content.formCategoryPlaceholder')} />
          </Form.Item>
          <Form.Item name="summary" label={t('content.formSummary')}>
            <Input.TextArea maxLength={500} rows={2} showCount />
          </Form.Item>
          <Form.Item name="coverFileId" label={t('content.formCover')}>
            <InputNumber min={1} precision={0} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="body" label={t('content.formBody')}>
            <Input.TextArea rows={10} maxLength={65000} showCount />
          </Form.Item>
          <Form.Item name="attachments" label={t('content.formAttachments')}>
            <Input placeholder={t('content.formAttachmentsPlaceholder')} />
          </Form.Item>
          <Form.Item
            name="visibility"
            label={t('content.formVisibility')}
            rules={[{ required: true }]}
          >
            <Select
              options={VISIBILITY_OPTIONS.map((item) => ({
                value: item.value,
                label: t(item.labelKey),
              }))}
            />
          </Form.Item>
          {visibility === 'BRANCHES' ? (
            <Form.Item
              name="branchIds"
              label={t('content.formBranches')}
              rules={[{ required: true, message: t('content.formBranchesRequired') }]}
            >
              <Select mode="multiple" options={branchOptions} showSearch optionFilterProp="label" />
            </Form.Item>
          ) : null}
          <Form.Item name="remark" label={t('common.remark')}>
            <Input maxLength={255} />
          </Form.Item>
        </Form>
      </Drawer>

      <Modal
        title={t('content.rejectTitle', { title: rejectTarget?.title ?? '' })}
        open={rejectTarget !== null}
        onCancel={() => setRejectTarget(null)}
        onOk={() => void reject()}
        okText={t('content.rejectOk')}
        destroyOnClose
      >
        <Form form={rejectForm} layout="vertical" preserve={false}>
          <Form.Item
            name="opinion"
            label={t('content.rejectOpinion')}
            rules={[{ required: true, message: t('content.rejectOpinionRequired') }]}
          >
            <Input.TextArea
              rows={4}
              maxLength={1000}
              showCount
              placeholder={t('content.rejectOpinionPlaceholder')}
            />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={t('content.auditTitle', { title: auditTarget?.title ?? '' })}
        open={auditOpen}
        footer={null}
        width={640}
        onCancel={() => setAuditOpen(false)}
      >
        <Timeline
          items={audits.map((audit) => ({
            color:
              audit.action === 'REJECT' ? 'red' : audit.action === 'APPROVE' ? 'green' : 'blue',
            children: (
              <Space direction="vertical" size={2}>
                <Typography.Text strong>{audit.actionLabel}</Typography.Text>
                <Typography.Text type="secondary">
                  {audit.operatorName ?? '—'} · {audit.createTime ?? '—'}
                  {audit.fromStatus ? ` · ${audit.fromStatus} → ${audit.toStatus ?? ''}` : ''}
                </Typography.Text>
                {audit.opinion ? (
                  <Typography.Text>{t('content.opinion', { text: audit.opinion })}</Typography.Text>
                ) : null}
              </Space>
            ),
          }))}
        />
      </Modal>

      <Modal
        title={t('content.readTitle', { title: readsTarget?.title ?? '' })}
        open={readsOpen}
        footer={null}
        width={560}
        onCancel={() => setReadsOpen(false)}
      >
        <Table
          rowKey="id"
          size="small"
          pagination={false}
          dataSource={reads}
          locale={{ emptyText: t('content.noReads') }}
          columns={[
            {
              title: t('content.reader'),
              dataIndex: 'userName',
              render: (value) => value ?? '—',
            },
            {
              title: t('content.lastReadAt'),
              dataIndex: 'readAt',
              render: (value) => value ?? '—',
            },
          ]}
        />
      </Modal>
    </Space>
  );
}
