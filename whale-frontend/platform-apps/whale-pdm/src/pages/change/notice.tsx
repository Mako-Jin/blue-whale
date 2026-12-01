// PDM 变更通知（ECN）页面：草稿 → 通知 → 生效（旧版本作废） → 关闭
import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Descriptions,
  Drawer,
  Form,
  Input,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
  message,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  cancelChgNotice,
  closeChgNotice,
  createChgNotice,
  deleteChgNotice,
  effectiveChgNotice,
  notifyChgNotice,
  pageChgNotices,
  pageChgNotifyLogs,
  retryChgNotice,
  updateChgNotice,
  type ChgNotice,
  type ChgNoticeInput,
  type ChgNoticeStatus,
  type ChgNotifyLog,
} from '../../api/changeNotice';
import { pageChgOrders, type ChgOrder } from '../../api/changeOrder';
import { hasPermission } from '../../utils/permission';
import { useI18n } from '../../i18n';
import { tt } from '../../i18n/t';
import type { MessageKey } from '../../i18n/messages';

/** 状态标签：颜色 + 词条键（模块级只存键，渲染期现翻） */
const STATUS_META: Record<ChgNoticeStatus, { labelKey: MessageKey; color: string }> = {
  DRAFT: { labelKey: 'ecn.statusDraft', color: 'default' },
  NOTIFIED: { labelKey: 'ecn.statusNotified', color: 'blue' },
  EFFECTIVE: { labelKey: 'ecn.statusEffective', color: 'green' },
  CLOSED: { labelKey: 'ecn.statusClosed', color: 'gray' },
  CANCELLED: { labelKey: 'ecn.statusCancelled', color: 'red' },
};

/** 表单值 */
interface NoticeFormValues {
  ecoId: number;
  title: string;
  content?: string;
  notifyTargets?: string[];
  notifyChannels?: string[];
  effectiveFrom: string;
}

/** 转换表单值为接口入参 */
function toInput(values: NoticeFormValues): ChgNoticeInput {
  const effectiveFrom =
    values.effectiveFrom.length === 16 ? `${values.effectiveFrom}:00` : values.effectiveFrom;
  return {
    ecoId: values.ecoId,
    title: values.title.trim(),
    content: values.content,
    notifyTargets: (values.notifyTargets ?? [])
      .map((item) => Number(item))
      .filter((item) => !Number.isNaN(item)),
    notifyChannels: values.notifyChannels ?? [],
    effectiveFrom,
  };
}

/**
 * 变更通知页
 */
export default function ChangeNoticePage() {
  const { t } = useI18n();
  const statusOptions = (Object.keys(STATUS_META) as ChgNoticeStatus[]).map((value) => ({
    value,
    label: t(STATUS_META[value].labelKey),
  }));
  const [rows, setRows] = useState<ChgNotice[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [size, setSize] = useState(20);
  const [loading, setLoading] = useState(false);
  const [noticeNo, setNoticeNo] = useState('');
  const [status, setStatus] = useState<ChgNoticeStatus | undefined>();
  const [orders, setOrders] = useState<ChgOrder[]>([]);
  const [editing, setEditing] = useState<ChgNotice | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [logs, setLogs] = useState<ChgNotifyLog[]>([]);
  const [logOpen, setLogOpen] = useState(false);
  const [form] = Form.useForm<NoticeFormValues>();

  /** 加载列表 */
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await pageChgNotices({ current, size, noticeNo, status });
      setRows(result.records ?? []);
      setTotal(Number(result.total ?? 0));
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('ecn.loadFailed'));
    } finally {
      setLoading(false);
    }
  }, [current, size, noticeNo, status]);

  useEffect(() => {
    void load();
  }, [load]);

  /** 加载可创建通知的变更单 */
  const loadOrders = useCallback(async () => {
    try {
      const result = await pageChgOrders({ current: 1, size: 200 });
      setOrders(
        (result.records ?? []).filter((item) =>
          ['APPROVED', 'EXECUTING', 'COMPLETED', 'CLOSED'].includes(item.status),
        ),
      );
    } catch {
      setOrders([]);
    }
  }, []);

  /** 打开新建/编辑表单 */
  const openForm = (row?: ChgNotice) => {
    setEditing(row ?? null);
    setFormOpen(true);
    if (row) {
      form.setFieldsValue({
        ecoId: Number(row.ecoId),
        title: row.title,
        content: row.content,
        notifyTargets: (row.notifyTargets ?? []).map((item) => String(item)),
        notifyChannels: row.notifyChannels,
        effectiveFrom: row.effectiveFrom?.slice(0, 16),
      });
    } else {
      form.resetFields();
      form.setFieldsValue({ notifyChannels: ['INBOX'] });
      void loadOrders();
    }
  };

  /** 提交表单 */
  const submitForm = async () => {
    const values = await form.validateFields();
    setSubmitting(true);
    try {
      if (editing) {
        await updateChgNotice(editing.id, toInput(values));
        message.success(t('ecn.updated'));
      } else {
        await createChgNotice(toInput(values));
        message.success(t('ecn.created'));
      }
      setFormOpen(false);
      await load();
    } catch (error) {
      if (error instanceof Error) {
        message.error(error.message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  /** 执行状态动作 */
  const runAction = async (action: (id: string) => Promise<unknown>, text: string, id: string) => {
    try {
      await action(id);
      message.success(text);
      await load();
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('ecn.actionFailed'));
    }
  };

  /** 打开投递日志 */
  const openLogs = async (row: ChgNotice) => {
    setLogOpen(true);
    try {
      const result = await pageChgNotifyLogs(row.id);
      setLogs(result.records ?? []);
    } catch (error) {
      setLogs([]);
      message.error(error instanceof Error ? error.message : t('ecn.logLoadFailed'));
    }
  };

  const columns: ColumnsType<ChgNotice> = [
    { title: t('ecn.noticeNo'), dataIndex: 'noticeNo', width: 200 },
    {
      title: t('ecn.sourceOrder'),
      dataIndex: 'ecoNo',
      width: 180,
      render: (value: string) => value || '-',
    },
    { title: t('common.title'), dataIndex: 'title' },
    {
      title: t('ecn.effectiveFrom'),
      dataIndex: 'effectiveFrom',
      width: 180,
      render: (value: string) => value?.replace('T', ' ') ?? '-',
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      width: 100,
      render: (value: ChgNoticeStatus) => {
        const meta = STATUS_META[value];
        return <Tag color={meta?.color}>{meta ? t(meta.labelKey) : value}</Tag>;
      },
    },
    {
      title: t('common.actions'),
      width: 320,
      render: (_, row) => (
        <Space size="small" wrap>
          {row.status === 'DRAFT' && hasPermission('sys:pdm:change:notice:edit') && (
            <Button size="small" onClick={() => openForm(row)}>
              {t('common.edit')}
            </Button>
          )}
          {row.status === 'DRAFT' && hasPermission('sys:pdm:change:notice:notify') && (
            <Button
              size="small"
              type="primary"
              onClick={() => void runAction(notifyChgNotice, t('ecn.notified'), row.id)}
            >
              {t('ecn.notify')}
            </Button>
          )}
          {row.status === 'NOTIFIED' && hasPermission('sys:pdm:change:notice:notify') && (
            <Button
              size="small"
              onClick={() => void runAction(retryChgNotice, t('ecn.retried'), row.id)}
            >
              {t('ecn.retry')}
            </Button>
          )}
          {row.status === 'NOTIFIED' && hasPermission('sys:pdm:change:notice:effective') && (
            <Popconfirm
              title={t('ecn.confirmEffective')}
              onConfirm={() => void runAction(effectiveChgNotice, t('ecn.effectiveDone'), row.id)}
            >
              <Button size="small" danger>
                {t('ecn.effective')}
              </Button>
            </Popconfirm>
          )}
          {row.status === 'EFFECTIVE' && hasPermission('sys:pdm:change:notice:edit') && (
            <Button
              size="small"
              onClick={() => void runAction(closeChgNotice, t('ecn.closedDone'), row.id)}
            >
              {t('common.close')}
            </Button>
          )}
          {hasPermission('sys:pdm:change:notice:log') && (
            <Button size="small" type="link" onClick={() => void openLogs(row)}>
              {t('ecn.log')}
            </Button>
          )}
          {row.status === 'DRAFT' && hasPermission('sys:pdm:change:notice:edit') && (
            <Popconfirm
              title={t('ecn.confirmCancel')}
              onConfirm={() => void runAction(cancelChgNotice, t('ecn.cancelled'), row.id)}
            >
              <Button size="small" type="link" danger>
                {t('common.cancel')}
              </Button>
            </Popconfirm>
          )}
          {row.status === 'DRAFT' && hasPermission('sys:pdm:change:notice:edit') && (
            <Popconfirm
              title={t('ecn.confirmDelete')}
              onConfirm={async () => {
                try {
                  await deleteChgNotice(row.id);
                  message.success(t('ecn.deleted'));
                  await load();
                } catch (error) {
                  message.error(error instanceof Error ? error.message : t('ecn.deleteFailed'));
                }
              }}
            >
              <Button size="small" type="link" danger>
                {t('common.delete')}
              </Button>
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  return (
    <div style={{ padding: 16 }}>
      <Alert type="info" showIcon style={{ marginBottom: 16 }} message={t('ecn.alert')} />
      <Card>
        <Space style={{ marginBottom: 16 }} wrap>
          <Input
            allowClear
            placeholder={t('ecn.noticeNo')}
            value={noticeNo}
            onChange={(event) => setNoticeNo(event.target.value)}
            style={{ width: 220 }}
          />
          <Select
            allowClear
            placeholder={t('common.status')}
            style={{ width: 140 }}
            value={status}
            onChange={(value) => setStatus(value)}
            options={statusOptions}
          />
          <Button type="primary" onClick={() => void load()}>
            {t('common.search')}
          </Button>
          {hasPermission('sys:pdm:change:notice:add') && (
            <Button type="primary" onClick={() => openForm()}>
              {t('ecn.create')}
            </Button>
          )}
        </Space>
        <Table
          rowKey="id"
          loading={loading}
          columns={columns}
          dataSource={rows}
          pagination={{
            current,
            pageSize: size,
            total,
            showSizeChanger: true,
            onChange: (page, pageSize) => {
              setCurrent(page);
              setSize(pageSize);
            },
          }}
        />
      </Card>

      <Modal
        title={editing ? t('ecn.editTitle') : t('ecn.createTitle')}
        open={formOpen}
        confirmLoading={submitting}
        onOk={() => void submitForm()}
        onCancel={() => setFormOpen(false)}
        destroyOnClose
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="ecoId"
            label={t('ecn.sourceOrder')}
            rules={[{ required: true, message: t('ecn.sourceOrderRequired') }]}
          >
            <Select
              showSearch
              optionFilterProp="label"
              placeholder={t('ecn.sourceOrderPlaceholder')}
              options={orders.map((item) => ({
                value: Number(item.id),
                label: `${item.ecoNo} ${item.title}`,
              }))}
            />
          </Form.Item>
          <Form.Item
            name="title"
            label={t('ecn.noticeTitle')}
            rules={[{ required: true, message: t('ecn.noticeTitleRequired') }]}
          >
            <Input maxLength={200} />
          </Form.Item>
          <Form.Item name="content" label={t('ecn.content')}>
            <Input.TextArea rows={4} />
          </Form.Item>
          <Form.Item name="notifyTargets" label={t('ecn.targets')}>
            <Select
              mode="tags"
              tokenSeparators={[',', ' ']}
              placeholder={t('ecn.targetsPlaceholder')}
            />
          </Form.Item>
          <Form.Item name="notifyChannels" label={t('ecn.channels')}>
            <Select mode="tags" tokenSeparators={[',', ' ']} placeholder="INBOX / SMS / EMAIL" />
          </Form.Item>
          <Form.Item
            name="effectiveFrom"
            label={t('ecn.effectiveFromLabel')}
            rules={[{ required: true, message: t('ecn.effectiveFromRequired') }]}
          >
            <Input type="datetime-local" />
          </Form.Item>
        </Form>
      </Modal>

      <Drawer
        title={t('ecn.logDrawer')}
        open={logOpen}
        onClose={() => setLogOpen(false)}
        width={640}
      >
        <Table
          rowKey="id"
          size="small"
          dataSource={logs}
          pagination={false}
          columns={[
            { title: t('ecn.logEvent'), dataIndex: 'eventType', width: 160 },
            {
              title: t('ecn.logResult'),
              dataIndex: 'status',
              width: 90,
              render: (value: string) => (
                <Tag color={value === 'SUCCESS' ? 'green' : 'red'}>
                  {value === 'SUCCESS' ? t('ecn.logSuccess') : t('ecn.logFailed')}
                </Tag>
              ),
            },
            { title: t('ecn.logRetry'), dataIndex: 'retryCount', width: 70 },
            { title: t('ecn.logLastError'), dataIndex: 'lastError' },
            { title: t('ecn.logTime'), dataIndex: 'createTime', width: 170 },
          ]}
        />
      </Drawer>

      {editing && (
        <Descriptions style={{ marginTop: 16 }} title={t('ecn.current')} column={3}>
          <Descriptions.Item label={t('ecn.no')}>{editing.noticeNo}</Descriptions.Item>
          <Descriptions.Item label={t('common.status')}>
            {STATUS_META[editing.status] ? t(STATUS_META[editing.status].labelKey) : editing.status}
          </Descriptions.Item>
          <Descriptions.Item label={t('change.impactObjects')}>
            {t('eco.itemCount', { count: editing.impactObjects?.length ?? 0 })}
          </Descriptions.Item>
        </Descriptions>
      )}
    </div>
  );
}
