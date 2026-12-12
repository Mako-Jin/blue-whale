// 订阅推送（M5b-2）：把图表 / 大屏的数据摘要按 cron 推到指定渠道。
//
// 前端只配置「订阅谁、什么时候推、推给谁」；到期判定、抢占与发送都在后端调度任务里，
// 前端不参与“这次该不该发”的决策，只展示最近一次推送结果。

import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  App as AntdApp,
  Button,
  Form,
  Input,
  Modal,
  Popconfirm,
  Select,
  Space,
  Switch,
  Table,
  Tag,
  Typography,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  createSubscription,
  deleteSubscription,
  pageCharts,
  pageDashboards,
  pageSubscriptions,
  sendSubscription,
  updateSubscription,
  type Chart,
  type Dashboard,
  type Subscription,
  type SubscriptionChannel,
  type SubscriptionPayload,
  type SubscriptionTargetType,
} from '../api/bi';
import { errorText } from '../api/client';
import { useI18n, type Translate } from '../i18n';

/** 订阅表单值 */
interface SubscriptionFormValues {
  name: string;
  targetType: SubscriptionTargetType;
  chartId?: string;
  dashboardId?: string;
  cron: string;
  channels: SubscriptionChannel[];
  userIds: string;
  status?: boolean;
  description?: string;
}

/** 渠道选项 */
function channelOptions(t: Translate): Array<{ value: SubscriptionChannel; label: string }> {
  return [
    { value: 'INAPP', label: t('subscription.channelInapp') },
    { value: 'EMAIL', label: t('subscription.channelEmail') },
    { value: 'SMS', label: t('subscription.channelSms') },
    { value: 'IM', label: t('subscription.channelIm') },
  ];
}

/** 渠道编码转文案 */
function channelLabel(t: Translate, channel: string): string {
  return channelOptions(t).find((item) => item.value === channel)?.label ?? channel;
}

/** 最近推送结果标签 */
function lastStatusTag(t: Translate, item: Subscription) {
  if (item.lastStatus === 'SUCCESS') {
    return <Tag color="green">{t('subscription.statusSuccess')}</Tag>;
  }
  if (item.lastStatus === 'FAILED') {
    return (
      <Tag color="red" title={item.lastError ?? undefined}>
        {t('subscription.statusFailed')}
      </Tag>
    );
  }
  return <Tag>{t('subscription.statusNever')}</Tag>;
}

/** 接收人输入串转用户ID列表 */
function parseUserIds(text: string): string[] {
  return text
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

/** 订阅推送页 */
export default function SubscriptionPage() {
  const { t } = useI18n();
  const { message } = AntdApp.useApp();
  const [form] = Form.useForm<SubscriptionFormValues>();
  const [items, setItems] = useState<Subscription[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [charts, setCharts] = useState<Chart[]>([]);
  const [dashboards, setDashboards] = useState<Dashboard[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Subscription | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await pageSubscriptions({ current: page, size: 10 });
      setItems(result.records);
      setTotal(Number(result.total));
    } catch (exception) {
      setError(errorText(exception));
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    pageCharts({ current: 1, size: 200 })
      .then((result) => setCharts(result.records))
      .catch(() => setCharts([]));
    pageDashboards({ current: 1, size: 200 })
      .then((result) => setDashboards(result.records))
      .catch(() => setDashboards([]));
  }, []);

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({
      targetType: 'CHART',
      channels: ['INAPP'],
      status: true,
      cron: '0 0 9 * * ?',
    });
    setModalOpen(true);
  };

  const openEdit = (item: Subscription) => {
    setEditing(item);
    form.setFieldsValue({
      name: item.name,
      targetType: item.targetType,
      chartId: item.chartId ?? undefined,
      dashboardId: item.dashboardId ?? undefined,
      cron: item.cron,
      channels: item.channels,
      userIds: item.userIds.join(','),
      status: item.status === 1,
      description: item.description ?? undefined,
    });
    setModalOpen(true);
  };

  const submit = async () => {
    const values = await form.validateFields();
    const payload: SubscriptionPayload = {
      name: values.name.trim(),
      targetType: values.targetType,
      chartId: values.targetType === 'CHART' ? values.chartId : undefined,
      dashboardId: values.targetType === 'DASHBOARD' ? values.dashboardId : undefined,
      cron: values.cron.trim(),
      channels: values.channels,
      userIds: parseUserIds(values.userIds),
      status: values.status === false ? 0 : 1,
      description: values.description?.trim() || undefined,
    };
    setSubmitting(true);
    try {
      if (editing) {
        await updateSubscription(editing.id, payload);
      } else {
        await createSubscription(payload);
      }
      message.success(t('subscription.saved'));
      setModalOpen(false);
      await load();
    } catch (exception) {
      message.error(errorText(exception));
    } finally {
      setSubmitting(false);
    }
  };

  const doSend = async (item: Subscription) => {
    setBusyId(item.id);
    try {
      const updated = await sendSubscription(item.id);
      if (updated.lastStatus === 'FAILED') {
        message.error(
          `${t('subscription.sendFailed')}：${updated.lastError ?? t('shell.unknownError')}`,
        );
      } else {
        message.success(t('subscription.sent', { status: t('subscription.statusSuccess') }));
      }
      await load();
    } catch (exception) {
      message.error(`${t('subscription.sendFailed')}：${errorText(exception)}`);
      await load();
    } finally {
      setBusyId(null);
    }
  };

  const doDelete = async (item: Subscription) => {
    setBusyId(item.id);
    try {
      await deleteSubscription(item.id);
      message.success(t('subscription.deleted'));
      await load();
    } catch (exception) {
      message.error(errorText(exception));
    } finally {
      setBusyId(null);
    }
  };

  const columns: ColumnsType<Subscription> = [
    {
      title: t('subscription.columnTarget'),
      dataIndex: 'name',
      render: (_, item) => (
        <Space direction="vertical" size={0}>
          <span>{item.name}</span>
          <Typography.Text type="secondary">
            {item.targetType === 'DASHBOARD'
              ? t('subscription.targetDashboard')
              : t('subscription.targetChart')}
            ：
            {item.targetType === 'DASHBOARD'
              ? (item.dashboardName ?? t('subscription.targetDeleted'))
              : (item.chartName ?? t('subscription.targetDeleted'))}
          </Typography.Text>
        </Space>
      ),
    },
    {
      title: t('subscription.columnSchedule'),
      dataIndex: 'cron',
      width: 150,
      render: (value: string) => <Typography.Text code>{value}</Typography.Text>,
    },
    {
      title: t('subscription.columnChannels'),
      dataIndex: 'channels',
      width: 200,
      render: (channels: SubscriptionChannel[]) => (
        <Space size={[4, 4]} wrap>
          {channels.map((channel) => (
            <Tag key={channel}>{channelLabel(t, channel)}</Tag>
          ))}
        </Space>
      ),
    },
    {
      title: t('subscription.columnRecipients'),
      dataIndex: 'userIds',
      width: 160,
      render: (userIds: string[]) => t('subscription.recipientCount', { count: userIds.length }),
    },
    {
      title: t('subscription.columnLastResult'),
      dataIndex: 'lastStatus',
      width: 180,
      render: (_, item) => (
        <Space direction="vertical" size={0}>
          {lastStatusTag(t, item)}
          <Typography.Text type="secondary">{item.lastSendAt ?? t('common.empty')}</Typography.Text>
        </Space>
      ),
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      width: 90,
      render: (status: number) => (
        <Tag color={status === 1 ? 'green' : 'default'}>
          {status === 1 ? t('common.statusEnabled') : t('common.statusDisabled')}
        </Tag>
      ),
    },
    {
      title: t('common.actions'),
      key: 'actions',
      width: 240,
      render: (_, item) => (
        <Space>
          <Popconfirm title={t('subscription.sendConfirm')} onConfirm={() => void doSend(item)}>
            <Button size="small" loading={busyId === item.id}>
              {t('subscription.send')}
            </Button>
          </Popconfirm>
          <Button size="small" onClick={() => openEdit(item)}>
            {t('common.edit')}
          </Button>
          <Popconfirm
            title={t('subscription.deleteConfirm', { name: item.name })}
            onConfirm={() => void doDelete(item)}
          >
            <Button size="small" danger>
              {t('common.delete')}
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space style={{ width: '100%', justifyContent: 'space-between' }}>
        <Space direction="vertical" size={0}>
          <Typography.Title level={4} style={{ margin: 0 }}>
            {t('subscription.title')}
          </Typography.Title>
          <Typography.Text type="secondary">{t('subscription.intro')}</Typography.Text>
        </Space>
        <Button type="primary" onClick={openCreate}>
          {t('subscription.create')}
        </Button>
      </Space>

      {error && (
        <Alert type="error" showIcon message={t('subscription.loadFailed')} description={error} />
      )}

      <Table
        rowKey="id"
        size="small"
        loading={loading}
        columns={columns}
        dataSource={items}
        locale={{ emptyText: t('subscription.empty') }}
        pagination={{
          current: page,
          pageSize: 10,
          total,
          onChange: setPage,
          showTotal: (value) => t('common.totalRecords', { count: value }),
        }}
      />

      <Modal
        open={modalOpen}
        title={editing ? t('subscription.edit') : t('subscription.create')}
        confirmLoading={submitting}
        onCancel={() => setModalOpen(false)}
        onOk={() => void submit()}
        width={680}
        destroyOnClose
      >
        <Form form={form} layout="vertical" preserve={false}>
          <Space size="large" style={{ display: 'flex' }}>
            <Form.Item
              name="name"
              label={t('subscription.formName')}
              rules={[
                {
                  required: true,
                  message: t('common.required', { label: t('subscription.formName') }),
                },
              ]}
              style={{ flex: 1 }}
            >
              <Input maxLength={128} />
            </Form.Item>
            <Form.Item
              name="targetType"
              label={t('subscription.formTargetType')}
              rules={[{ required: true, message: t('subscription.formTargetType') }]}
              style={{ flex: 1 }}
            >
              <Select
                options={[
                  { value: 'CHART', label: t('subscription.formChart') },
                  { value: 'DASHBOARD', label: t('subscription.formDashboard') },
                ]}
                onChange={() => form.setFieldsValue({ chartId: undefined, dashboardId: undefined })}
              />
            </Form.Item>
          </Space>
          <Form.Item noStyle shouldUpdate={(prev, next) => prev.targetType !== next.targetType}>
            {({ getFieldValue }) =>
              getFieldValue('targetType') === 'DASHBOARD' ? (
                <Form.Item
                  name="dashboardId"
                  label={t('subscription.formDashboard')}
                  rules={[{ required: true, message: t('subscription.formDashboardPlaceholder') }]}
                >
                  <Select
                    showSearch
                    optionFilterProp="label"
                    placeholder={t('subscription.formDashboardPlaceholder')}
                    options={dashboards.map((dashboard) => ({
                      value: dashboard.id,
                      label: `${dashboard.name}（${dashboard.code}）`,
                    }))}
                  />
                </Form.Item>
              ) : (
                <Form.Item
                  name="chartId"
                  label={t('subscription.formChart')}
                  rules={[{ required: true, message: t('subscription.formChartPlaceholder') }]}
                >
                  <Select
                    showSearch
                    optionFilterProp="label"
                    placeholder={t('subscription.formChartPlaceholder')}
                    options={charts.map((chart) => ({
                      value: chart.id,
                      label: `${chart.name}（${chart.code}）`,
                    }))}
                  />
                </Form.Item>
              )
            }
          </Form.Item>
          <Space size="large" style={{ display: 'flex' }}>
            <Form.Item
              name="cron"
              label={t('subscription.formCron')}
              rules={[{ required: true, message: t('subscription.formCronHint') }]}
              style={{ flex: 1 }}
            >
              <Input placeholder="0 0 9 * * ?" />
            </Form.Item>
            <Form.Item
              name="channels"
              label={t('subscription.formChannels')}
              rules={[{ required: true, message: t('subscription.formChannelsPlaceholder') }]}
              style={{ flex: 1 }}
            >
              <Select
                mode="multiple"
                placeholder={t('subscription.formChannelsPlaceholder')}
                options={channelOptions(t)}
              />
            </Form.Item>
          </Space>
          <Form.Item
            name="userIds"
            label={t('subscription.formUserIds')}
            extra={t('subscription.formUserIdsHint')}
            rules={[{ required: true, message: t('subscription.formUserIdsPlaceholder') }]}
          >
            <Input placeholder={t('subscription.formUserIdsPlaceholder')} />
          </Form.Item>
          <Space size="large" style={{ display: 'flex' }}>
            <Form.Item name="status" label={t('subscription.formStatus')} valuePropName="checked">
              <Switch />
            </Form.Item>
          </Space>
          <Form.Item name="description" label={t('subscription.formDescription')}>
            <Input.TextArea rows={2} maxLength={500} showCount />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}
