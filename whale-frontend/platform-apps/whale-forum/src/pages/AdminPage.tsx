// 管理台：审核台 / 举报工单 / 敏感词库 / 运维
//
// 四个 Tab 对应四组权限（manage:audit / manage:dispose / manage:board / manage:ops）：
// 后端逐接口校验，无权限时返回 403，前端不做「隐藏入口」以外的判断——
// 隐藏入口只影响观感，真正的门在服务端。

import { useCallback, useEffect, useState } from 'react';
import {
  Button,
  Card,
  Descriptions,
  Empty,
  Form,
  Input,
  Modal,
  Pagination,
  Segmented,
  Select,
  Space,
  Table,
  Tabs,
  Tag,
  Typography,
  message,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  deleteSensitiveWord,
  fetchAdminAppeals,
  fetchAuditPage,
  fetchReports,
  fetchSearchStatus,
  fetchSensitiveWords,
  flushNotify,
  handleAppeal,
  handleReport,
  passAudit,
  reconcileCounts,
  rejectAudit,
  reindexSearch,
  reloadSensitiveWords,
  saveSensitiveWord,
  type AppealItem,
  type AuditItem,
  type ReconcileReport,
  type ReportItem,
  type SearchStatus,
  type SensitiveWordItem,
} from '../api/forum';
import { hasPermission } from '../api/client';
import AppealMaterials from '../components/AppealMaterials';
import { useI18n } from '../i18n';
import { tt } from '../i18n/t';

const { Text, Paragraph } = Typography;

/** 页大小 */
const PAGE_SIZE = 10;

/** 举报状态配色 */
function reportStatusTag(status: string) {
  switch (status) {
    case 'PENDING':
      return <Tag color="orange">{tt('enum.reportPending')}</Tag>;
    case 'HANDLING':
      return <Tag color="blue">{tt('enum.reportHandling')}</Tag>;
    case 'RESOLVED':
      return <Tag color="green">{tt('enum.reportResolved')}</Tag>;
    case 'REJECTED':
      return <Tag>{tt('enum.reportRejected')}</Tag>;
    default:
      return <Tag>{status}</Tag>;
  }
}

/** 词条动作配色 */
function actionTag(action: string) {
  if (action === 'BLOCK') {
    return <Tag color="red">{tt('enum.wordBlock')}</Tag>;
  }
  if (action === 'PENDING') {
    return <Tag color="orange">{tt('enum.wordPending')}</Tag>;
  }
  return <Tag color="blue">{tt('enum.wordReplace')}</Tag>;
}

export default function AdminPage() {
  const { t } = useI18n();
  return (
    <div className="forum-admin">
      <Typography.Title level={4} style={{ marginTop: 0 }}>
        {t('admin.title')}
      </Typography.Title>
      <Tabs
        items={[
          { key: 'audit', label: t('admin.tabAudit'), children: <AuditPanel /> },
          { key: 'report', label: t('admin.tabReport'), children: <ReportPanel /> },
          { key: 'appeal', label: t('admin.tabAppeal'), children: <AppealPanel /> },
          { key: 'word', label: t('admin.tabWord'), children: <WordPanel /> },
          { key: 'ops', label: t('admin.tabOps'), children: <OpsPanel /> },
        ]}
      />
    </div>
  );
}

/** 审核台：待审帖子/楼层，通过或驳回（驳回必填意见） */
function AuditPanel() {
  const { t } = useI18n();
  const [targetType, setTargetType] = useState<'THREAD' | 'POST'>('THREAD');
  const [rows, setRows] = useState<AuditItem[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [loading, setLoading] = useState(false);
  const [rejecting, setRejecting] = useState<AuditItem | null>(null);
  const [remark, setRemark] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback((page: number, type: 'THREAD' | 'POST') => {
    setLoading(true);
    fetchAuditPage(type, page, PAGE_SIZE)
      .then((data) => {
        setRows(data.records);
        setTotal(data.total);
      })
      .catch((err: unknown) => {
        message.error(err instanceof Error ? err.message : tt('admin.auditLoadFailed'));
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load(current, targetType);
  }, [current, targetType, load]);

  const approve = async (row: AuditItem) => {
    try {
      await passAudit({ targetType: row.targetType, targetId: row.targetId });
      message.success(t('admin.auditApproved'));
      load(current, targetType);
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('runtime.operationFailed'));
    }
  };

  const doReject = async () => {
    if (!rejecting) {
      return;
    }
    if (!remark.trim()) {
      message.warning(t('admin.auditRejectRequired'));
      return;
    }
    setSubmitting(true);
    try {
      await rejectAudit({
        targetType: rejecting.targetType,
        targetId: rejecting.targetId,
        remark: remark.trim(),
      });
      message.success(t('admin.auditRejected'));
      setRejecting(null);
      setRemark('');
      load(current, targetType);
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('runtime.operationFailed'));
    } finally {
      setSubmitting(false);
    }
  };

  const columns: ColumnsType<AuditItem> = [
    { title: t('common.title'), dataIndex: 'title', ellipsis: true },
    { title: t('admin.auditSummary'), dataIndex: 'summary', ellipsis: true },
    { title: t('common.author'), dataIndex: 'authorId', width: 140 },
    { title: t('common.floor'), dataIndex: 'floor', width: 70 },
    { title: t('common.createTime'), dataIndex: 'createTime', width: 180 },
    {
      title: t('common.action'),
      width: 160,
      render: (_, row) => (
        <Space>
          <Button size="small" type="primary" onClick={() => approve(row)}>
            {t('common.approve')}
          </Button>
          <Button size="small" danger onClick={() => setRejecting(row)}>
            {t('common.reject')}
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <Space style={{ marginBottom: 12 }}>
        <Segmented
          value={targetType}
          onChange={(value) => {
            setCurrent(1);
            setTargetType(value as 'THREAD' | 'POST');
          }}
          options={[
            { label: t('enum.targetThread'), value: 'THREAD' },
            { label: t('enum.targetPost'), value: 'POST' },
          ]}
        />
        <Text type="secondary">{t('admin.auditPendingCount', { count: total })}</Text>
        <Button size="small" onClick={() => load(current, targetType)}>
          {t('common.refresh')}
        </Button>
      </Space>
      <Table
        rowKey="targetId"
        size="small"
        loading={loading}
        columns={columns}
        dataSource={rows}
        pagination={false}
        locale={{ emptyText: <Empty description={t('admin.auditNoItems')} /> }}
      />
      <Pagination
        style={{ marginTop: 12, textAlign: 'right' }}
        current={current}
        pageSize={PAGE_SIZE}
        total={total}
        onChange={(page) => setCurrent(page)}
        showSizeChanger={false}
      />

      <Modal
        open={rejecting !== null}
        title={t('admin.auditRejectTitle')}
        okText={t('admin.auditRejectConfirm')}
        okButtonProps={{ danger: true, loading: submitting }}
        onOk={doReject}
        onCancel={() => {
          setRejecting(null);
          setRemark('');
        }}
      >
        <Input.TextArea
          rows={4}
          value={remark}
          onChange={(event) => setRemark(event.target.value)}
          placeholder={t('admin.auditRejectPlaceholder')}
          maxLength={512}
          showCount
        />
      </Modal>
    </div>
  );
}

/** 申诉状态标签 */
function appealStatusTag(status: string) {
  switch (status) {
    case 'PENDING':
      return <Tag color="orange">{tt('enum.appealPending')}</Tag>;
    case 'APPROVED':
      return <Tag color="green">{tt('enum.appealApproved')}</Tag>;
    case 'REJECTED':
      return <Tag>{tt('enum.appealRejected')}</Tag>;
    default:
      return <Tag>{status}</Tag>;
  }
}

/** 申诉对象展示名 */
function appealTargetLabel(item: AppealItem) {
  const type =
    item.targetType === 'BAN'
      ? tt('enum.appealTargetBan')
      : item.targetType === 'THREAD'
        ? tt('enum.targetThread')
        : tt('enum.targetPost');
  return tt('admin.appealTarget', { type, id: item.targetId });
}

/**
 * 申诉工单复核。
 *
 * <p>通过/驳回只改工单状态；仅禁言申诉通过会由服务端自动解禁，
 * 所以按钮文案要提示这一点，避免版主误以为会顺带恢复帖子。</p>
 */
function AppealPanel() {
  const { t } = useI18n();
  const [items, setItems] = useState<AppealItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('PENDING');
  const [loading, setLoading] = useState(false);
  const [current, setCurrent] = useState<AppealItem | null>(null);
  const [form] = Form.useForm<{ approved: string; remark?: string }>();

  const load = useCallback(() => {
    setLoading(true);
    fetchAdminAppeals(status || undefined, page, PAGE_SIZE)
      .then((result) => {
        setItems(result.records);
        setTotal(Number(result.total));
      })
      .catch(() => {
        setItems([]);
        setTotal(0);
      })
      .finally(() => setLoading(false));
  }, [status, page]);

  useEffect(() => {
    load();
  }, [load]);

  /** 打开复核弹窗：默认通过，意见从空开始 */
  const openHandle = (item: AppealItem) => {
    setCurrent(item);
    form.setFieldsValue({ approved: 'APPROVED', remark: '' });
  };

  const submitHandle = async () => {
    const values = await form.validateFields();
    if (!current) {
      return;
    }
    try {
      await handleAppeal(current.id, values.approved === 'APPROVED', values.remark?.trim());
      void message.success(t('admin.appealReviewed'));
      setCurrent(null);
      load();
    } catch (err: unknown) {
      void message.error(err instanceof Error ? err.message : t('admin.appealReviewFailed'));
    }
  };

  const columns: ColumnsType<AppealItem> = [
    {
      title: t('admin.appealAppellant'),
      dataIndex: 'userId',
      width: 150,
      render: (value: string) => t('common.user', { id: value }),
    },
    {
      title: t('admin.appealTargetColumn'),
      width: 150,
      render: (_, row) => appealTargetLabel(row),
    },
    { title: t('admin.appealReason'), dataIndex: 'reason', ellipsis: true },
    {
      title: t('common.status'),
      dataIndex: 'status',
      width: 100,
      render: (value: string) => appealStatusTag(value),
    },
    { title: t('common.createTime'), dataIndex: 'createTime', width: 180 },
    {
      title: t('common.action'),
      width: 150,
      render: (_, row) =>
        row.status === 'PENDING' ? (
          <Button size="small" onClick={() => openHandle(row)}>
            {t('admin.appealReview')}
          </Button>
        ) : (
          <Text type="secondary" ellipsis>
            {row.handleRemark || '—'}
          </Text>
        ),
    },
  ];

  return (
    <>
      <Space style={{ marginBottom: 12 }}>
        <Segmented
          value={status}
          options={[
            { label: t('enum.appealPending'), value: 'PENDING' },
            { label: t('enum.appealApproved'), value: 'APPROVED' },
            { label: t('enum.appealRejected'), value: 'REJECTED' },
            { label: t('common.all'), value: '' },
          ]}
          onChange={(value) => {
            setStatus(String(value));
            setPage(1);
          }}
        />
      </Space>
      <Table
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={items}
        pagination={false}
        size="small"
      />
      <Pagination
        style={{ marginTop: 12, textAlign: 'right' }}
        current={page}
        pageSize={PAGE_SIZE}
        total={total}
        showSizeChanger={false}
        onChange={(next) => setPage(next)}
      />
      <Modal
        title={t('admin.appealReviewTitle')}
        open={current !== null}
        onOk={submitHandle}
        onCancel={() => setCurrent(null)}
        okText={t('admin.appealReviewSubmit')}
        cancelText={t('common.cancel')}
        destroyOnClose
      >
        {current ? (
          <>
            <Paragraph type="secondary">
              {appealTargetLabel(current)}｜{t('admin.appealReasonColon')}
              {current.reason}
            </Paragraph>
            {current.materials && current.materials.length > 0 ? (
              <div style={{ marginBottom: 12 }}>
                <Text strong>{t('profile.appealMaterialsLabel')}</Text>
                <div style={{ marginTop: 6 }}>
                  <AppealMaterials materials={current.materials} />
                </div>
              </div>
            ) : null}
          </>
        ) : null}
        <Form form={form} layout="vertical">
          <Form.Item
            name="approved"
            label={t('admin.appealConclusion')}
            rules={[{ required: true }]}
          >
            <Segmented
              options={[
                { label: t('common.approve'), value: 'APPROVED' },
                { label: t('common.reject'), value: 'REJECTED' },
              ]}
            />
          </Form.Item>
          <Form.Item
            name="remark"
            label={t('admin.appealReviewOpinion')}
            extra={t('admin.appealReviewHint')}
          >
            <Input.TextArea rows={3} maxLength={500} showCount />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}

/** 举报工单：结案 + 可选处置（删帖/禁言/封号） */
function ReportPanel() {
  const { t } = useI18n();
  const [status, setStatus] = useState('PENDING');
  const [rows, setRows] = useState<ReportItem[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [loading, setLoading] = useState(false);
  const [handling, setHandling] = useState<ReportItem | null>(null);
  const [form] = Form.useForm<{
    status: string;
    action: string;
    muteDays: number;
    remark: string;
  }>();
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback((page: number, state: string) => {
    setLoading(true);
    fetchReports(state, page, PAGE_SIZE)
      .then((data) => {
        setRows(data.records);
        setTotal(data.total);
      })
      .catch((err: unknown) => {
        message.error(err instanceof Error ? err.message : tt('admin.reportLoadFailed'));
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load(current, status);
  }, [current, status, load]);

  const submit = async () => {
    if (!handling) {
      return;
    }
    const values = await form.validateFields();
    setSubmitting(true);
    try {
      await handleReport(handling.id, {
        status: values.status,
        remark: values.remark,
        action: values.action ?? 'NONE',
        muteDays: values.muteDays,
      });
      message.success(t('admin.reportClosedToast'));
      setHandling(null);
      form.resetFields();
      load(current, status);
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('admin.reportHandleFailed'));
    } finally {
      setSubmitting(false);
    }
  };

  const columns: ColumnsType<ReportItem> = [
    { title: t('admin.reportTarget'), dataIndex: 'targetTitle', ellipsis: true },
    { title: t('common.type'), dataIndex: 'targetType', width: 90 },
    { title: t('admin.reportType'), dataIndex: 'reportType', width: 110 },
    { title: t('admin.reportDescription'), dataIndex: 'description', ellipsis: true },
    { title: t('admin.reportReporter'), dataIndex: 'reporterId', width: 130 },
    {
      title: t('common.status'),
      dataIndex: 'status',
      width: 100,
      render: (value: string) => reportStatusTag(value),
    },
    { title: t('common.createTime'), dataIndex: 'createTime', width: 180 },
    {
      title: t('common.action'),
      width: 100,
      render: (_, row) =>
        row.status === 'PENDING' || row.status === 'HANDLING' ? (
          <Button size="small" type="primary" onClick={() => setHandling(row)}>
            {t('admin.reportHandle')}
          </Button>
        ) : (
          <Text type="secondary">{tt('enum.reportClosed')}</Text>
        ),
    },
  ];

  return (
    <div>
      <Space style={{ marginBottom: 12 }}>
        <Select
          style={{ width: 160 }}
          value={status}
          onChange={(value) => {
            setCurrent(1);
            setStatus(value);
          }}
          options={[
            { label: tt('enum.reportPending'), value: 'PENDING' },
            { label: tt('enum.reportResolved'), value: 'RESOLVED' },
            { label: tt('enum.reportRejected'), value: 'REJECTED' },
            { label: t('common.all'), value: '' },
          ]}
        />
        <Text type="secondary">{t('common.totalItems', { count: total })}</Text>
        <Button size="small" onClick={() => load(current, status)}>
          {t('common.refresh')}
        </Button>
        <Button
          size="small"
          onClick={() => {
            flushNotify()
              .then((count) => message.success(t('admin.reportFlushed', { count })))
              .catch((err: unknown) =>
                message.error(err instanceof Error ? err.message : t('admin.reportFlushFailed')),
              );
          }}
        >
          {t('admin.reportFlush')}
        </Button>
      </Space>
      <Table
        rowKey="id"
        size="small"
        loading={loading}
        columns={columns}
        dataSource={rows}
        pagination={false}
        locale={{ emptyText: <Empty description={t('admin.reportNoItems')} /> }}
      />
      <Pagination
        style={{ marginTop: 12, textAlign: 'right' }}
        current={current}
        pageSize={PAGE_SIZE}
        total={total}
        onChange={(page) => setCurrent(page)}
        showSizeChanger={false}
      />

      <Modal
        open={handling !== null}
        title={t('admin.reportHandleTitle')}
        okText={t('admin.reportCloseSubmit')}
        okButtonProps={{ loading: submitting }}
        onOk={submit}
        onCancel={() => {
          setHandling(null);
          form.resetFields();
        }}
      >
        <Form
          form={form}
          layout="vertical"
          initialValues={{ status: 'RESOLVED', action: 'NONE', muteDays: 1 }}
        >
          <Form.Item name="status" label={t('admin.reportConclusion')} rules={[{ required: true }]}>
            <Select
              options={[
                { label: t('admin.reportUpheld'), value: 'RESOLVED' },
                { label: t('admin.reportNotUpheld'), value: 'REJECTED' },
              ]}
            />
          </Form.Item>
          <Form.Item name="action" label={t('admin.reportAction')}>
            <Select
              options={[
                { label: t('admin.reportActionNone'), value: 'NONE' },
                { label: t('admin.reportActionRemove'), value: 'REMOVE' },
                { label: t('admin.reportActionMute'), value: 'MUTE' },
                { label: t('admin.reportActionBan'), value: 'BAN' },
              ]}
            />
          </Form.Item>
          <Form.Item noStyle shouldUpdate={(prev, next) => prev.action !== next.action}>
            {({ getFieldValue }) =>
              getFieldValue('action') === 'MUTE' || getFieldValue('action') === 'BAN' ? (
                <Form.Item name="muteDays" label={t('admin.reportMuteDays')}>
                  <Input type="number" min={0} />
                </Form.Item>
              ) : null
            }
          </Form.Item>
          <Form.Item
            name="remark"
            label={t('admin.reportOpinion')}
            rules={[{ required: true, message: t('admin.reportOpinionRequired') }]}
          >
            <Input.TextArea rows={3} maxLength={512} showCount />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}

/** 敏感词库：增删查 + 重载缓存 */
function WordPanel() {
  const { t } = useI18n();
  const [keyword, setKeyword] = useState('');
  const [rows, setRows] = useState<SensitiveWordItem[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [loading, setLoading] = useState(false);
  const [form] = Form.useForm<{ word: string; action: string; category?: string }>();

  const load = useCallback((page: number, key: string) => {
    setLoading(true);
    fetchSensitiveWords(key, page, PAGE_SIZE)
      .then((data) => {
        setRows(data.records);
        setTotal(data.total);
      })
      .catch((err: unknown) => {
        message.error(err instanceof Error ? err.message : tt('admin.wordLoadFailed'));
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load(current, keyword);
  }, [current, keyword, load]);

  const add = async () => {
    const values = await form.validateFields();
    try {
      await saveSensitiveWord(values);
      message.success(t('admin.wordSaved'));
      form.resetFields();
      load(current, keyword);
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('runtime.saveFailed'));
    }
  };

  const columns: ColumnsType<SensitiveWordItem> = [
    { title: t('admin.word'), dataIndex: 'word' },
    {
      title: t('common.action'),
      dataIndex: 'action',
      width: 110,
      render: (value: string) => actionTag(value),
    },
    { title: t('admin.wordCategory'), dataIndex: 'category', width: 120 },
    { title: t('common.createdAt'), dataIndex: 'createTime', width: 180 },
    {
      title: t('common.action'),
      width: 90,
      render: (_, row) => (
        <Button
          size="small"
          danger
          onClick={() => {
            deleteSensitiveWord(row.id)
              .then(() => {
                message.success(t('admin.wordDeleted'));
                load(current, keyword);
              })
              .catch((err: unknown) =>
                message.error(err instanceof Error ? err.message : t('admin.wordDeleteFailed')),
              );
          }}
        >
          {t('common.delete')}
        </Button>
      ),
    },
  ];

  return (
    <div>
      <Space style={{ marginBottom: 12 }} wrap>
        <Input.Search
          placeholder={t('admin.wordSearchPlaceholder')}
          allowClear
          style={{ width: 200 }}
          onSearch={(value) => {
            setCurrent(1);
            setKeyword(value);
          }}
        />
        <Button
          size="small"
          onClick={() => {
            reloadSensitiveWords()
              .then((count) => message.success(t('admin.wordReloaded', { count })))
              .catch((err: unknown) =>
                message.error(err instanceof Error ? err.message : t('admin.wordReloadFailed')),
              );
          }}
        >
          {t('admin.wordReload')}
        </Button>
        <Text type="secondary">{t('common.totalItems', { count: total })}</Text>
      </Space>
      <Table
        rowKey="id"
        size="small"
        loading={loading}
        columns={columns}
        dataSource={rows}
        pagination={false}
        locale={{ emptyText: <Empty description={t('admin.wordNoItems')} /> }}
      />
      <Pagination
        style={{ marginTop: 12, textAlign: 'right' }}
        current={current}
        pageSize={PAGE_SIZE}
        total={total}
        onChange={(page) => setCurrent(page)}
        showSizeChanger={false}
      />

      <Form
        form={form}
        layout="inline"
        style={{ marginTop: 16 }}
        initialValues={{ action: 'BLOCK' }}
      >
        <Form.Item name="word" rules={[{ required: true, message: t('admin.wordRequired') }]}>
          <Input placeholder={t('admin.wordPlaceholder')} style={{ width: 180 }} />
        </Form.Item>
        <Form.Item name="action">
          <Select
            style={{ width: 150 }}
            options={[
              { label: t('admin.wordActionBlock'), value: 'BLOCK' },
              { label: t('admin.wordActionReplace'), value: 'REPLACE' },
              { label: t('admin.wordActionPending'), value: 'PENDING' },
            ]}
          />
        </Form.Item>
        <Form.Item name="category">
          <Input placeholder={t('admin.wordCategoryPlaceholder')} style={{ width: 140 }} />
        </Form.Item>
        <Form.Item>
          <Button type="primary" onClick={add}>
            {t('admin.wordAdd')}
          </Button>
        </Form.Item>
      </Form>
    </div>
  );
}

/** 运维面板：检索索引覆盖与重建、计数对账（需 sys:forum:manage:ops） */
function OpsPanel() {
  const { t } = useI18n();
  const canOps = hasPermission('sys:forum:manage:ops');
  const [status, setStatus] = useState<SearchStatus | null>(null);
  const [report, setReport] = useState<ReconcileReport | null>(null);
  const [busy, setBusy] = useState(false);

  const loadStatus = useCallback(() => {
    fetchSearchStatus()
      .then(setStatus)
      .catch((err: unknown) => {
        message.error(err instanceof Error ? err.message : tt('admin.opsStatusFailed'));
      });
  }, []);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  const runReindex = async () => {
    setBusy(true);
    try {
      const rows = await reindexSearch();
      message.success(t('admin.opsReindexed', { rows }));
      loadStatus();
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('admin.opsReindexFailed'));
    } finally {
      setBusy(false);
    }
  };

  const runReconcile = async (fix: boolean) => {
    setBusy(true);
    try {
      const result = await reconcileCounts(fix);
      setReport(result);
      if (result.diffCount === 0) {
        message.success(t('admin.opsReconcileOk'));
      } else if (fix) {
        message.warning(
          t('admin.opsReconcileFixed', { diff: result.diffCount, fixed: result.fixedCount }),
        );
      } else {
        message.info(t('admin.opsReconcileReportOnly', { diff: result.diffCount }));
      }
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('admin.opsReconcileFailed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <Card
        size="small"
        title={t('admin.opsIndexTitle')}
        extra={
          <Space>
            <Button size="small" onClick={loadStatus} disabled={busy}>
              {t('admin.opsRefreshStatus')}
            </Button>
            <Button size="small" type="primary" onClick={runReindex} disabled={busy || !canOps}>
              {t('admin.opsReindex')}
            </Button>
          </Space>
        }
      >
        {status ? (
          <Descriptions size="small" column={3}>
            <Descriptions.Item label={t('admin.opsEngine')}>{status.engine}</Descriptions.Item>
            <Descriptions.Item label={t('admin.opsIndexName')}>
              {status.indexName}
            </Descriptions.Item>
            <Descriptions.Item label={t('admin.opsTokenSize')}>
              {status.ngramTokenSize}
            </Descriptions.Item>
            <Descriptions.Item label={t('admin.opsTotalThreads')}>
              {status.totalThreads}
            </Descriptions.Item>
            <Descriptions.Item label={t('admin.opsIndexedThreads')}>
              {status.indexedThreads}
            </Descriptions.Item>
            <Descriptions.Item label={t('admin.opsPendingBackfill')}>
              {status.pendingBackfill}
            </Descriptions.Item>
          </Descriptions>
        ) : (
          <Text type="secondary">{t('common.loading')}</Text>
        )}
        <Paragraph type="secondary" style={{ marginBottom: 0 }}>
          {t('admin.opsIndexHint')}
        </Paragraph>
      </Card>

      <Card
        size="small"
        title={t('admin.opsReconcileTitle')}
        extra={
          <Space>
            <Button size="small" onClick={() => runReconcile(false)} disabled={busy}>
              {t('admin.opsReportOnly')}
            </Button>
            <Button
              size="small"
              danger
              onClick={() => runReconcile(true)}
              disabled={busy || !canOps}
            >
              {t('admin.opsReportAndFix')}
            </Button>
          </Space>
        }
      >
        {report ? (
          <>
            <Paragraph style={{ marginBottom: 8 }}>
              {t('admin.opsBatch', {
                batch: report.batchNo,
                diff: report.diffCount,
                fixed: report.fixedCount,
                mode: t(report.dryRun ? 'admin.opsDryRun' : 'admin.opsWritten'),
              })}
              {report.truncated ? t('admin.opsTruncated') : ''}
            </Paragraph>
            <Table
              size="small"
              rowKey={(row) => `${row.threadId}-${row.metric}`}
              dataSource={report.items}
              pagination={false}
              columns={[
                { title: t('admin.opsThread'), dataIndex: 'threadId' },
                { title: t('admin.opsMetric'), dataIndex: 'metric', width: 100 },
                { title: t('admin.opsBefore'), dataIndex: 'before', width: 90 },
                { title: t('admin.opsActual'), dataIndex: 'actual', width: 90 },
                {
                  title: t('admin.opsFixed'),
                  dataIndex: 'fixed',
                  width: 90,
                  render: (value: boolean) => (
                    <Tag color="green">{value ? t('common.yes') : t('common.no')}</Tag>
                  ),
                },
              ]}
            />
          </>
        ) : (
          <Text type="secondary">{t('admin.opsHint')}</Text>
        )}
      </Card>
    </Space>
  );
}
