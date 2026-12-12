// 分享与开放（M3）：分享配置（票据 / 匿名链接 / 撤销）+ 开放应用（AppKey / 密钥轮换）
//
// 匿名嵌入默认关闭：三项齐全（anonymous + 域名白名单 + 过期时间）才能保存与生成链接；
// AppSecret 只在创建/轮换响应中出现一次，列表永不回显。

import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  App as AntdApp,
  Button,
  Card,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Space,
  Switch,
  Table,
  Tabs,
  Tag,
  Typography,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  createOpenApp,
  createShareAnonymousLink,
  createShare,
  deleteOpenApp,
  issueShareTicket,
  pageDashboards,
  pageDatasets,
  pageOpenApps,
  pageShares,
  revokeShare,
  rotateOpenAppSecret,
  updateOpenApp,
  updateShare,
  type Dashboard,
  type Dataset,
  type OpenApp,
  type OpenAppPayload,
  type OpenAppSecret,
  type Share,
  type ShareLink,
  type SharePayload,
  type ShareTicket,
} from '../api/bi';
import { errorText } from '../api/client';
import { useI18n } from '../i18n';

/** 每次加载的大屏选项数量 */
const DASHBOARD_OPTIONS = 200;

/** 每次加载的数据集选项数量（与开放应用白名单上限一致） */
const DATASET_OPTIONS = 200;

/** 分享表单值 */
interface ShareFormValues {
  dashboardId: string;
  shareCode?: string;
  anonymous?: boolean;
  domainWhitelist?: string;
  expireAt?: string;
  description?: string;
}

/** 开放应用表单值 */
interface OpenAppFormValues {
  appName: string;
  maxScope: 'TENANT' | 'ALL';
  datasetIds?: string[];
  rateLimit?: number;
  description?: string;
}

/** datetime-local 转后端 LocalDateTime */
function toExpireAt(value?: string): string | null {
  if (!value) {
    return null;
  }
  return value.length === 16 ? `${value}:00` : value;
}

/** 后端 LocalDateTime 转 datetime-local */
function toExpireInput(value?: string | null): string | undefined {
  return value ? value.slice(0, 16) : undefined;
}

/** 分享与开放页 */
export default function SharePage() {
  const { t } = useI18n();
  const { message } = AntdApp.useApp();
  const [shareForm] = Form.useForm<ShareFormValues>();
  const [openAppForm] = Form.useForm<OpenAppFormValues>();

  const [dashboards, setDashboards] = useState<Dashboard[]>([]);
  const [datasets, setDatasets] = useState<Dataset[]>([]);
  const [shares, setShares] = useState<Share[]>([]);
  const [shareTotal, setShareTotal] = useState(0);
  const [sharePage, setSharePage] = useState(1);
  const [shareKeyword, setShareKeyword] = useState('');
  const [shareLoading, setShareLoading] = useState(false);
  const [shareError, setShareError] = useState<string | null>(null);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [editingShare, setEditingShare] = useState<Share | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [apps, setApps] = useState<OpenApp[]>([]);
  const [appTotal, setAppTotal] = useState(0);
  const [appPage, setAppPage] = useState(1);
  const [appKeyword, setAppKeyword] = useState('');
  const [appLoading, setAppLoading] = useState(false);
  const [appError, setAppError] = useState<string | null>(null);
  const [appModalOpen, setAppModalOpen] = useState(false);
  const [editingApp, setEditingApp] = useState<OpenApp | null>(null);
  const [secretVisible, setSecretVisible] = useState(false);
  const [secret, setSecret] = useState<OpenAppSecret | null>(null);
  const [link, setLink] = useState<{ title: string; url: string; hint: string } | null>(null);

  const loadDashboards = useCallback(async () => {
    try {
      const result = await pageDashboards({ current: 1, size: DASHBOARD_OPTIONS });
      setDashboards(result.records ?? []);
    } catch (err) {
      message.error(errorText(err));
    }
  }, [message]);

  const loadShares = useCallback(async () => {
    setShareLoading(true);
    try {
      const result = await pageShares({ current: sharePage, size: 10, keyword: shareKeyword });
      setShares(result.records ?? []);
      setShareTotal(Number(result.total ?? 0));
      setShareError(null);
    } catch (err) {
      setShareError(errorText(err));
    } finally {
      setShareLoading(false);
    }
  }, [sharePage, shareKeyword]);

  const loadApps = useCallback(async () => {
    setAppLoading(true);
    try {
      const result = await pageOpenApps({ current: appPage, size: 10, keyword: appKeyword });
      setApps(result.records ?? []);
      setAppTotal(Number(result.total ?? 0));
      setAppError(null);
    } catch (err) {
      setAppError(errorText(err));
    } finally {
      setAppLoading(false);
    }
  }, [appPage, appKeyword]);

  useEffect(() => {
    void loadDashboards();
  }, [loadDashboards]);

  // 数据集选项只用于开放应用白名单多选，加载失败时退化为「只能看到已保存的 ID」
  useEffect(() => {
    pageDatasets({ current: 1, size: DATASET_OPTIONS })
      .then((result) => setDatasets(result.records ?? []))
      .catch(() => setDatasets([]));
  }, []);

  useEffect(() => {
    void loadShares();
  }, [loadShares]);

  useEffect(() => {
    void loadApps();
  }, [loadApps]);

  const openShareCreate = () => {
    setEditingShare(null);
    shareForm.resetFields();
    shareForm.setFieldsValue({ anonymous: false });
    setShareModalOpen(true);
  };

  const openShareEdit = (row: Share) => {
    setEditingShare(row);
    shareForm.setFieldsValue({
      dashboardId: row.dashboardId,
      shareCode: row.shareCode,
      anonymous: row.anonymous,
      domainWhitelist: row.domainWhitelist ?? undefined,
      expireAt: toExpireInput(row.expireAt),
      description: row.description ?? undefined,
    });
    setShareModalOpen(true);
  };

  const submitShare = async () => {
    const values = await shareForm.validateFields();
    setSubmitting(true);
    try {
      if (editingShare) {
        await updateShare(editingShare.id, {
          anonymous: Boolean(values.anonymous),
          domainWhitelist: values.domainWhitelist,
          expireAt: toExpireAt(values.expireAt),
          description: values.description,
          version: editingShare.version,
        });
        message.success(t('share.saved'));
      } else {
        const payload: SharePayload = {
          dashboardId: values.dashboardId,
          shareCode: values.shareCode?.trim() || undefined,
          anonymous: Boolean(values.anonymous),
          domainWhitelist: values.domainWhitelist,
          expireAt: toExpireAt(values.expireAt),
          description: values.description,
        };
        await createShare(payload);
        message.success(t('share.saved'));
      }
      setShareModalOpen(false);
      await loadShares();
    } catch (err) {
      message.error(errorText(err));
    } finally {
      setSubmitting(false);
    }
  };

  const showTicket = async (row: Share) => {
    try {
      const result: ShareTicket = await issueShareTicket(row.shareCode);
      setLink({
        title: t('share.ticketTitle'),
        url: result.embedUrl,
        hint: t('share.ticketHint', { seconds: result.expiresIn }),
      });
    } catch (err) {
      message.error(errorText(err));
    }
  };

  const showAnonymousLink = async (row: Share) => {
    try {
      const result: ShareLink = await createShareAnonymousLink(row.shareCode);
      setLink({
        title: t('share.linkTitle'),
        url: result.embedUrl,
        hint: t('share.linkHint', { seconds: result.validSeconds }),
      });
    } catch (err) {
      message.error(errorText(err));
    }
  };

  const revoke = async (row: Share) => {
    try {
      await revokeShare(row.id);
      message.success(t('share.revoked'));
      await loadShares();
    } catch (err) {
      message.error(errorText(err));
    }
  };

  const openAppCreate = () => {
    setEditingApp(null);
    openAppForm.resetFields();
    openAppForm.setFieldsValue({ maxScope: 'TENANT', rateLimit: 60 });
    setAppModalOpen(true);
  };

  const openAppEdit = (row: OpenApp) => {
    setEditingApp(row);
    openAppForm.setFieldsValue({
      appName: row.appName,
      maxScope: row.maxScope === 'ALL' ? 'ALL' : 'TENANT',
      datasetIds: row.datasetWhitelist
        ? row.datasetWhitelist
            .split(',')
            .map((item) => item.trim())
            .filter(Boolean)
        : [],
      rateLimit: row.rateLimit,
      description: row.description ?? undefined,
    });
    setAppModalOpen(true);
  };

  const submitOpenApp = async () => {
    const values = await openAppForm.validateFields();
    const datasetWhitelist = values.datasetIds?.length ? values.datasetIds.join(',') : undefined;
    setSubmitting(true);
    try {
      if (editingApp) {
        await updateOpenApp(editingApp.id, {
          appName: values.appName,
          maxScope: values.maxScope,
          datasetWhitelist,
          rateLimit: values.rateLimit,
          description: values.description,
          status: editingApp.status,
          version: editingApp.version,
        });
        message.success(t('openapp.saved'));
      } else {
        const payload: OpenAppPayload = {
          appName: values.appName,
          maxScope: values.maxScope,
          datasetWhitelist,
          rateLimit: values.rateLimit,
          description: values.description,
        };
        const created = await createOpenApp(payload);
        setSecret(created);
        setSecretVisible(true);
        message.success(t('openapp.saved'));
      }
      setAppModalOpen(false);
      await loadApps();
    } catch (err) {
      message.error(errorText(err));
    } finally {
      setSubmitting(false);
    }
  };

  const rotate = async (row: OpenApp) => {
    try {
      const rotated = await rotateOpenAppSecret(row.id);
      setSecret(rotated);
      setSecretVisible(true);
      message.success(t('openapp.rotated'));
      await loadApps();
    } catch (err) {
      message.error(errorText(err));
    }
  };

  const removeApp = async (row: OpenApp) => {
    try {
      await deleteOpenApp(row.id);
      message.success(t('openapp.deleted'));
      await loadApps();
    } catch (err) {
      message.error(errorText(err));
    }
  };

  const shareColumns: ColumnsType<Share> = [
    {
      title: t('share.columnDashboard'),
      key: 'dashboard',
      render: (_, row) => `${row.dashboardName ?? '-'}（${row.dashboardCode ?? '-'}）`,
    },
    { title: t('share.columnCode'), dataIndex: 'shareCode', width: 240 },
    {
      title: t('share.columnAnonymous'),
      dataIndex: 'anonymous',
      width: 110,
      render: (value: boolean, row) =>
        value ? (
          <Tag color={row.anonymousReady ? 'green' : 'orange'}>{t('common.yes')}</Tag>
        ) : (
          <Tag>{t('common.no')}</Tag>
        ),
    },
    {
      title: t('share.columnDomain'),
      dataIndex: 'domainWhitelist',
      width: 220,
      render: (value?: string | null) => value || '-',
    },
    {
      title: t('share.columnExpire'),
      dataIndex: 'expireAt',
      width: 180,
      render: (value?: string | null) => (value ? value.replace('T', ' ') : '-'),
    },
    {
      title: t('share.columnStatus'),
      dataIndex: 'status',
      width: 100,
      render: (value: number) =>
        value === 1 ? (
          <Tag color="green">{t('share.statusEnabled')}</Tag>
        ) : (
          <Tag>{t('share.statusRevoked')}</Tag>
        ),
    },
    {
      title: t('common.actions'),
      key: 'actions',
      width: 320,
      render: (_, row) => (
        <Space size={4} wrap>
          <Button size="small" onClick={() => void showTicket(row)}>
            {t('share.ticket')}
          </Button>
          <Button
            size="small"
            disabled={row.status !== 1 || !row.anonymousReady}
            onClick={() => void showAnonymousLink(row)}
          >
            {t('share.anonymousLink')}
          </Button>
          <Button size="small" onClick={() => openShareEdit(row)}>
            {t('common.edit')}
          </Button>
          <Popconfirm
            title={t('share.revokeConfirm', { name: row.dashboardName ?? row.shareCode })}
            onConfirm={() => void revoke(row)}
          >
            <Button size="small" danger disabled={row.status !== 1}>
              {t('share.revoke')}
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const appColumns: ColumnsType<OpenApp> = [
    { title: t('openapp.columnAppKey'), dataIndex: 'appKey', width: 260 },
    { title: t('common.name'), dataIndex: 'appName', width: 160 },
    { title: t('openapp.columnScope'), dataIndex: 'maxScope', width: 110 },
    {
      title: t('openapp.columnDatasets'),
      dataIndex: 'datasetWhitelist',
      render: (value?: string | null) =>
        value
          ? value
              .split(',')
              .map((id) => datasetLabel(id.trim()))
              .join('、')
          : t('share.unlimited'),
    },
    { title: t('openapp.columnRate'), dataIndex: 'rateLimit', width: 120 },
    {
      title: t('openapp.columnStatus'),
      dataIndex: 'status',
      width: 100,
      render: (value: number) =>
        value === 1 ? (
          <Tag color="green">{t('common.statusEnabled')}</Tag>
        ) : (
          <Tag>{t('common.statusDisabled')}</Tag>
        ),
    },
    {
      title: t('common.actions'),
      key: 'actions',
      width: 300,
      render: (_, row) => (
        <Space size={4} wrap>
          <Button size="small" onClick={() => openAppEdit(row)}>
            {t('common.edit')}
          </Button>
          <Popconfirm
            title={t('openapp.rotateConfirm', { name: row.appName })}
            onConfirm={() => void rotate(row)}
          >
            <Button size="small">{t('openapp.rotate')}</Button>
          </Popconfirm>
          <Popconfirm
            title={t('openapp.deleteConfirm', { name: row.appName })}
            onConfirm={() => void removeApp(row)}
          >
            <Button size="small" danger>
              {t('common.delete')}
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const anonymous = Form.useWatch('anonymous', shareForm);

  // 白名单列展示数据集名而非雪花 ID；找不到（已删除/超出一页）时回落 ID，避免显示空白
  const datasetLabel = (id: string): string => {
    const found = datasets.find((item) => item.id === id);
    return found ? `${found.name}（${found.code}）` : id;
  };

  return (
    <Card
      title={t('share.title')}
      extra={<Typography.Text type="secondary">{t('share.intro')}</Typography.Text>}
    >
      <Tabs
        items={[
          {
            key: 'share',
            label: t('share.tabShare'),
            children: (
              <Space direction="vertical" size={12} style={{ width: '100%' }}>
                <Space>
                  <Input.Search
                    allowClear
                    placeholder={t('share.searchPlaceholder')}
                    style={{ width: 280 }}
                    onSearch={(value) => {
                      setSharePage(1);
                      setShareKeyword(value);
                    }}
                  />
                  <Button type="primary" onClick={openShareCreate}>
                    {t('share.create')}
                  </Button>
                </Space>
                {shareError ? <Alert type="error" showIcon message={shareError} /> : null}
                <Table<Share>
                  rowKey="id"
                  size="small"
                  loading={shareLoading}
                  columns={shareColumns}
                  dataSource={shares}
                  scroll={{ x: 1280 }}
                  pagination={{
                    current: sharePage,
                    pageSize: 10,
                    total: shareTotal,
                    showSizeChanger: false,
                    onChange: setSharePage,
                  }}
                />
              </Space>
            ),
          },
          {
            key: 'open-app',
            label: t('share.tabOpenApp'),
            children: (
              <Space direction="vertical" size={12} style={{ width: '100%' }}>
                <Space>
                  <Input.Search
                    allowClear
                    placeholder={t('openapp.searchPlaceholder')}
                    style={{ width: 280 }}
                    onSearch={(value) => {
                      setAppPage(1);
                      setAppKeyword(value);
                    }}
                  />
                  <Button type="primary" onClick={openAppCreate}>
                    {t('openapp.create')}
                  </Button>
                </Space>
                <Alert type="info" showIcon message={t('openapp.intro')} />
                {appError ? <Alert type="error" showIcon message={appError} /> : null}
                <Table<OpenApp>
                  rowKey="id"
                  size="small"
                  loading={appLoading}
                  columns={appColumns}
                  dataSource={apps}
                  scroll={{ x: 1100 }}
                  pagination={{
                    current: appPage,
                    pageSize: 10,
                    total: appTotal,
                    showSizeChanger: false,
                    onChange: setAppPage,
                  }}
                />
              </Space>
            ),
          },
        ]}
      />

      <Modal
        open={shareModalOpen}
        title={editingShare ? t('share.edit') : t('share.create')}
        confirmLoading={submitting}
        onOk={() => void submitShare()}
        onCancel={() => setShareModalOpen(false)}
        destroyOnClose
      >
        <Form form={shareForm} layout="vertical" preserve={false}>
          <Form.Item
            name="dashboardId"
            label={t('share.formDashboard')}
            rules={[
              {
                required: true,
                message: t('common.required', { label: t('share.formDashboard') }),
              },
            ]}
          >
            <Select
              showSearch
              optionFilterProp="label"
              placeholder={t('share.formDashboardPlaceholder')}
              disabled={Boolean(editingShare)}
              options={dashboards.map((item) => ({
                value: item.id,
                label: t('chart.option', { name: item.name, code: item.code }),
              }))}
            />
          </Form.Item>
          <Form.Item name="shareCode" label={t('share.formCode')}>
            <Input placeholder={t('share.formCodePlaceholder')} disabled={Boolean(editingShare)} />
          </Form.Item>
          <Form.Item name="anonymous" label={t('share.formAnonymous')} valuePropName="checked">
            <Switch />
          </Form.Item>
          <Typography.Paragraph type="secondary" style={{ marginTop: -8 }}>
            {t('share.anonymousHint')}
          </Typography.Paragraph>
          <Form.Item
            name="domainWhitelist"
            label={t('share.formDomain')}
            rules={
              anonymous
                ? [
                    {
                      required: true,
                      message: t('common.required', { label: t('share.formDomain') }),
                    },
                  ]
                : []
            }
          >
            <Input placeholder={t('share.formDomainPlaceholder')} />
          </Form.Item>
          <Form.Item
            name="expireAt"
            label={t('share.formExpire')}
            rules={
              anonymous
                ? [
                    {
                      required: true,
                      message: t('common.required', { label: t('share.formExpire') }),
                    },
                  ]
                : []
            }
          >
            <Input type="datetime-local" />
          </Form.Item>
          <Form.Item name="description" label={t('share.formDescription')}>
            <Input.TextArea rows={2} maxLength={500} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal open={Boolean(link)} title={link?.title} footer={null} onCancel={() => setLink(null)}>
        <Alert type="info" showIcon message={link?.hint} style={{ marginBottom: 12 }} />
        {link ? (
          <Typography.Paragraph copyable={{ text: link.url }} style={{ wordBreak: 'break-all' }}>
            {link.url}
          </Typography.Paragraph>
        ) : null}
      </Modal>

      <Modal
        open={appModalOpen}
        title={editingApp ? t('openapp.edit') : t('openapp.create')}
        confirmLoading={submitting}
        onOk={() => void submitOpenApp()}
        onCancel={() => setAppModalOpen(false)}
        destroyOnClose
      >
        <Form form={openAppForm} layout="vertical" preserve={false}>
          <Form.Item
            name="appName"
            label={t('openapp.formName')}
            rules={[
              { required: true, message: t('common.required', { label: t('openapp.formName') }) },
            ]}
          >
            <Input maxLength={128} />
          </Form.Item>
          <Form.Item name="maxScope" label={t('openapp.formScope')}>
            <Select
              options={[
                { value: 'TENANT', label: t('share.scopeTenant') },
                { value: 'ALL', label: t('share.scopeAll') },
              ]}
            />
          </Form.Item>
          <Form.Item
            name="datasetIds"
            label={t('openapp.formDatasets')}
            extra={t('openapp.formDatasetsHint')}
          >
            <Select
              mode="multiple"
              allowClear
              showSearch
              optionFilterProp="label"
              placeholder={t('openapp.formDatasetsPlaceholder')}
              options={datasets.map((dataset) => ({
                value: dataset.id,
                label: `${dataset.name}（${dataset.code}）`,
              }))}
            />
          </Form.Item>
          <Form.Item name="rateLimit" label={t('openapp.formRate')}>
            <InputNumber min={1} max={6000} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="description" label={t('openapp.formDescription')}>
            <Input.TextArea rows={2} maxLength={500} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        open={secretVisible}
        title={t('openapp.secretTitle')}
        footer={null}
        onCancel={() => setSecretVisible(false)}
      >
        <Alert
          type="warning"
          showIcon
          message={t('openapp.secretHint')}
          style={{ marginBottom: 12 }}
        />
        {secret ? (
          <>
            <Typography.Paragraph>
              {t('openapp.secretAppKey')}：
              <Typography.Text copyable>{secret.appKey}</Typography.Text>
            </Typography.Paragraph>
            <Typography.Paragraph>
              {t('openapp.secretSecret')}：
              <Typography.Text copyable>{secret.appSecret}</Typography.Text>
            </Typography.Paragraph>
          </>
        ) : null}
      </Modal>
    </Card>
  );
}
