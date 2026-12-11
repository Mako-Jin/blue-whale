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
import { format, messages as m } from '../messages';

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
const CHANNEL_OPTIONS: Array<{ value: SubscriptionChannel; label: string }> = [
  { value: 'INAPP', label: m.suChannelInapp },
  { value: 'EMAIL', label: m.suChannelEmail },
  { value: 'SMS', label: m.suChannelSms },
  { value: 'IM', label: m.suChannelIm },
];

/** 渠道编码转文案 */
function channelLabel(channel: string): string {
  return CHANNEL_OPTIONS.find((item) => item.value === channel)?.label ?? channel;
}

/** 最近推送结果标签 */
function lastStatusTag(item: Subscription) {
  if (item.lastStatus === 'SUCCESS') {
    return <Tag color="green">{m.suStatusSuccess}</Tag>;
  }
  if (item.lastStatus === 'FAILED') {
    return (
      <Tag color="red" title={item.lastError ?? undefined}>
        {m.suStatusFailed}
      </Tag>
    );
  }
  return <Tag>{m.suStatusNever}</Tag>;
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
      message.success(m.suSaved);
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
        message.error(`${m.suSendFailed}：${updated.lastError ?? m.unknownError}`);
      } else {
        message.success(format.suSent(m.suStatusSuccess));
      }
      await load();
    } catch (exception) {
      message.error(`${m.suSendFailed}：${errorText(exception)}`);
      await load();
    } finally {
      setBusyId(null);
    }
  };

  const doDelete = async (item: Subscription) => {
    setBusyId(item.id);
    try {
      await deleteSubscription(item.id);
      message.success(m.suDeleted);
      await load();
    } catch (exception) {
      message.error(errorText(exception));
    } finally {
      setBusyId(null);
    }
  };

  const columns: ColumnsType<Subscription> = [
    {
      title: m.suColumnTarget,
      dataIndex: 'name',
      render: (_, item) => (
        <Space direction="vertical" size={0}>
          <span>{item.name}</span>
          <Typography.Text type="secondary">
            {item.targetType === 'DASHBOARD' ? m.suTargetDashboard : m.suTargetChart}：
            {item.targetType === 'DASHBOARD'
              ? item.dashboardName ?? m.suTargetDeleted
              : item.chartName ?? m.suTargetDeleted}
          </Typography.Text>
        </Space>
      ),
    },
    {
      title: m.suColumnSchedule,
      dataIndex: 'cron',
      width: 150,
      render: (value: string) => <Typography.Text code>{value}</Typography.Text>,
    },
    {
      title: m.suColumnChannels,
      dataIndex: 'channels',
      width: 200,
      render: (channels: SubscriptionChannel[]) => (
        <Space size={[4, 4]} wrap>
          {channels.map((channel) => (
            <Tag key={channel}>{channelLabel(channel)}</Tag>
          ))}
        </Space>
      ),
    },
    {
      title: m.suColumnRecipients,
      dataIndex: 'userIds',
      width: 160,
      render: (userIds: string[]) => format.suRecipientCount(userIds.length),
    },
    {
      title: m.suColumnLastResult,
      dataIndex: 'lastStatus',
      width: 180,
      render: (_, item) => (
        <Space direction="vertical" size={0}>
          {lastStatusTag(item)}
          <Typography.Text type="secondary">
            {item.lastSendAt ?? m.commonEmpty}
          </Typography.Text>
        </Space>
      ),
    },
    {
      title: m.commonStatus,
      dataIndex: 'status',
      width: 90,
      render: (status: number) => (
        <Tag color={status === 1 ? 'green' : 'default'}>
          {status === 1 ? m.statusEnabled : m.statusDisabled}
        </Tag>
      ),
    },
    {
      title: m.commonActions,
      key: 'actions',
      width: 240,
      render: (_, item) => (
        <Space>
          <Popconfirm title={m.suSendConfirm} onConfirm={() => void doSend(item)}>
            <Button size="small" loading={busyId === item.id}>
              {m.suSend}
            </Button>
          </Popconfirm>
          <Button size="small" onClick={() => openEdit(item)}>
            {m.commonEdit}
          </Button>
          <Popconfirm
            title={format.suDeleteConfirm(item.name)}
            onConfirm={() => void doDelete(item)}
          >
            <Button size="small" danger>
              {m.commonDelete}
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
            {m.suTitle}
          </Typography.Title>
          <Typography.Text type="secondary">{m.suIntro}</Typography.Text>
        </Space>
        <Button type="primary" onClick={openCreate}>
          {m.suCreate}
        </Button>
      </Space>

      {error && <Alert type="error" showIcon message={m.suLoadFailed} description={error} />}

      <Table
        rowKey="id"
        size="small"
        loading={loading}
        columns={columns}
        dataSource={items}
        locale={{ emptyText: m.suEmpty }}
        pagination={{
          current: page,
          pageSize: 10,
          total,
          onChange: setPage,
          showTotal: (value) => format.totalRecords(value),
        }}
      />

      <Modal
        open={modalOpen}
        title={editing ? m.suEdit : m.suCreate}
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
              label={m.suFormName}
              rules={[{ required: true, message: format.required(m.suFormName) }]}
              style={{ flex: 1 }}
            >
              <Input maxLength={128} />
            </Form.Item>
            <Form.Item
              name="targetType"
              label={m.suFormTargetType}
              rules={[{ required: true, message: m.suFormTargetType }]}
              style={{ flex: 1 }}
            >
              <Select
                options={[
                  { value: 'CHART', label: m.suFormChart },
                  { value: 'DASHBOARD', label: m.suFormDashboard },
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
                  label={m.suFormDashboard}
                  rules={[{ required: true, message: m.suFormDashboardPlaceholder }]}
                >
                  <Select
                    showSearch
                    optionFilterProp="label"
                    placeholder={m.suFormDashboardPlaceholder}
                    options={dashboards.map((dashboard) => ({
                      value: dashboard.id,
                      label: `${dashboard.name}（${dashboard.code}）`,
                    }))}
                  />
                </Form.Item>
              ) : (
                <Form.Item
                  name="chartId"
                  label={m.suFormChart}
                  rules={[{ required: true, message: m.suFormChartPlaceholder }]}
                >
                  <Select
                    showSearch
                    optionFilterProp="label"
                    placeholder={m.suFormChartPlaceholder}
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
              label={m.suFormCron}
              rules={[{ required: true, message: m.suFormCronHint }]}
              style={{ flex: 1 }}
            >
              <Input placeholder="0 0 9 * * ?" />
            </Form.Item>
            <Form.Item
              name="channels"
              label={m.suFormChannels}
              rules={[{ required: true, message: m.suFormChannelsPlaceholder }]}
              style={{ flex: 1 }}
            >
              <Select mode="multiple" placeholder={m.suFormChannelsPlaceholder} options={CHANNEL_OPTIONS} />
            </Form.Item>
          </Space>
          <Form.Item
            name="userIds"
            label={m.suFormUserIds}
            extra={m.suFormUserIdsHint}
            rules={[{ required: true, message: m.suFormUserIdsPlaceholder }]}
          >
            <Input placeholder={m.suFormUserIdsPlaceholder} />
          </Form.Item>
          <Space size="large" style={{ display: 'flex' }}>
            <Form.Item name="status" label={m.suFormStatus} valuePropName="checked">
              <Switch />
            </Form.Item>
          </Space>
          <Form.Item name="description" label={m.suFormDescription}>
            <Input.TextArea rows={2} maxLength={500} showCount />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}
