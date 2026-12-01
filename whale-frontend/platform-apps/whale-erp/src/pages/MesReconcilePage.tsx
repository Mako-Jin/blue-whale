// ERP MES 对账页：下发状态、MES 进度、数量差异、重推/拉取/人工确认入库
import { useCallback, useEffect, useState } from 'react';
import {
  Button,
  DatePicker,
  Descriptions,
  Drawer,
  Form,
  Input,
  InputNumber,
  Select,
  Space,
  Table,
  Tag,
  message,
} from 'antd';
import type { TableProps } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import {
  applyMesCompletion,
  getMesReconcileDetail,
  pageMesReconcile,
  pullMesOrder,
  pushMesOrder,
  type MesCallbackView,
  type MesReconcileDetailView,
  type MesReconcileView,
  type MesTaskView,
} from '../api/mfg';
import { useI18n } from '../i18n';
import { hasPermission } from '../utils/permission';
import { quantity } from '../utils/scm';

const { RangePicker } = DatePicker;

/** MES 同步状态标签颜色 */
const SYNC_COLORS: Record<string, string> = {
  PUSHED: 'green',
  FAILED: 'red',
  NOT_SYNCED: 'default',
};

/** 格式化时间 */
function formatTime(value?: string): string {
  return value ? dayjs(value).format('YYYY-MM-DD HH:mm:ss') : '-';
}

/** MES 对账页 */
export default function MesReconcilePage() {
  const { t } = useI18n();
  const [data, setData] = useState<MesReconcileView[]>([]);
  const [loading, setLoading] = useState(false);
  const [current, setCurrent] = useState(1);
  const [size, setSize] = useState(20);
  const [total, setTotal] = useState(0);
  const [keyword, setKeyword] = useState('');
  const [range, setRange] = useState<[Dayjs | null, Dayjs | null] | null>(null);
  const [mesSyncStatus, setMesSyncStatus] = useState<string | undefined>();
  const [mesStatus, setMesStatus] = useState<string | undefined>();
  const [version, setVersion] = useState(0);
  const [detail, setDetail] = useState<MesReconcileDetailView | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [applying, setApplying] = useState<MesReconcileView | null>(null);
  const [applyOpen, setApplyOpen] = useState(false);
  const [form] = Form.useForm<{ quantity: number }>();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageMesReconcile({
        current,
        size,
        keyword,
        mesSyncStatus,
        mesStatus,
        fromDate: range?.[0]?.format('YYYY-MM-DD'),
        toDate: range?.[1]?.format('YYYY-MM-DD'),
      });
      setData(page.records);
      setTotal(page.total);
    } finally {
      setLoading(false);
    }
  }, [current, size, keyword, mesSyncStatus, mesStatus, range]);

  useEffect(() => {
    void load();
  }, [load, version]);

  const resetToFirst = () => {
    setCurrent(1);
    setVersion((value) => value + 1);
  };

  const handlePush = async (record: MesReconcileView) => {
    try {
      const order = await pushMesOrder(record.orderId);
      message.success(
        order.mesSyncStatus === 'PUSHED'
          ? t('mfg.mes.pushed', { code: order.mesWorkOrderCode ?? '' })
          : t('mfg.mes.pushFailed', { error: order.mesLastError ?? t('mfg.mes.unknownError') }),
      );
      setVersion((value) => value + 1);
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('mfg.mes.pushFailedPlain'));
    }
  };

  const handlePull = async (record: MesReconcileView) => {
    try {
      const progress = await pullMesOrder(record.orderId);
      message.success(
        progress
          ? t('mfg.mes.pulled', { code: progress.workOrderCode ?? '' })
          : t('mfg.mes.mesNotFound'),
      );
      setVersion((value) => value + 1);
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('mfg.mes.pullFailedPlain'));
    }
  };

  const openApply = (record: MesReconcileView) => {
    const diff = (record.mesCompletedQuantity ?? 0) - (record.completedQuantity ?? 0);
    setApplying(record);
    form.setFieldsValue({ quantity: diff > 0 ? diff : 0 });
    setApplyOpen(true);
  };

  const handleApply = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values || !applying) return;
    try {
      await applyMesCompletion(applying.orderId, values.quantity);
      message.success(t('mfg.mes.applySuccess'));
      setApplyOpen(false);
      setVersion((value) => value + 1);
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('mfg.mes.applyFailedPlain'));
    }
  };

  const openDetail = async (record: MesReconcileView) => {
    setDetail(await getMesReconcileDetail(record.orderId));
    setDetailOpen(true);
  };

  const columns: TableProps<MesReconcileView>['columns'] = [
    { title: t('mfg.mes.erpOrderNo'), dataIndex: 'orderNo', key: 'orderNo', width: 160 },
    {
      title: t('mfg.common.item'),
      key: 'item',
      render: (_, record) => `${record.itemCode} ${record.itemName ?? ''}`,
    },
    {
      title: t('mfg.mes.plannedQuantity'),
      dataIndex: 'plannedQuantity',
      key: 'plannedQuantity',
      width: 100,
      render: quantity,
    },
    {
      title: t('mfg.mes.erpCompleted'),
      dataIndex: 'completedQuantity',
      key: 'completedQuantity',
      width: 110,
      render: quantity,
    },
    {
      title: t('mfg.mes.mesStatus'),
      dataIndex: 'mesStatus',
      key: 'mesStatus',
      width: 110,
      render: (value?: string) => (value ? <Tag color="blue">{value}</Tag> : '-'),
    },
    {
      title: t('mfg.mes.mesReported'),
      dataIndex: 'mesReportedQuantity',
      key: 'mesReportedQuantity',
      width: 100,
      render: quantity,
    },
    {
      title: t('mfg.mes.mesQualified'),
      dataIndex: 'mesQualifiedQuantity',
      key: 'mesQualifiedQuantity',
      width: 100,
      render: quantity,
    },
    {
      title: t('mfg.mes.mesCompleted'),
      dataIndex: 'mesCompletedQuantity',
      key: 'mesCompletedQuantity',
      width: 100,
      render: quantity,
    },
    {
      title: t('mfg.mes.mismatch'),
      key: 'mismatch',
      width: 100,
      render: (_, record) =>
        record.completedMismatch ? (
          <Tag color="red">{t('mfg.mes.mismatchTag')}</Tag>
        ) : (
          <Tag color="green">{t('mfg.mes.matchTag')}</Tag>
        ),
    },
    {
      title: t('mfg.mes.syncStatus'),
      dataIndex: 'mesSyncStatus',
      key: 'mesSyncStatus',
      width: 110,
      render: (value?: string) => (
        <Tag color={SYNC_COLORS[value ?? 'NOT_SYNCED'] ?? 'default'}>{value ?? 'NOT_SYNCED'}</Tag>
      ),
    },
    {
      title: t('mfg.mes.lastCallback'),
      key: 'callback',
      width: 120,
      render: (_, record) =>
        record.lastCallbackStatus ? (
          <Tag color={record.lastCallbackStatus === 'REJECTED' ? 'red' : 'green'}>
            {record.lastCallbackStatus}
          </Tag>
        ) : (
          '-'
        ),
    },
    {
      title: t('mfg.mes.failReason'),
      dataIndex: 'mesLastError',
      key: 'mesLastError',
      ellipsis: true,
    },
    {
      title: t('mfg.common.action'),
      key: 'action',
      width: 300,
      render: (_, record) => (
        <Space size={4}>
          <Button size="small" onClick={() => void openDetail(record)}>
            {t('mfg.mes.detail')}
          </Button>
          {hasPermission('sys:erp:mes:push') ? (
            <Button size="small" onClick={() => void handlePush(record)}>
              {t('mfg.mes.push')}
            </Button>
          ) : null}
          {hasPermission('sys:erp:mes:pull') ? (
            <Button size="small" onClick={() => void handlePull(record)}>
              {t('mfg.mes.pull')}
            </Button>
          ) : null}
          {hasPermission('sys:erp:mes:complete') &&
          (record.completedMismatch || record.callbackRejected) ? (
            <Button size="small" type="primary" onClick={() => openApply(record)}>
              {t('mfg.mes.confirmReceipt')}
            </Button>
          ) : null}
        </Space>
      ),
    },
  ];

  const callbackColumns: TableProps<MesCallbackView>['columns'] = [
    {
      title: t('mfg.mes.time'),
      dataIndex: 'receivedAt',
      key: 'receivedAt',
      width: 160,
      render: formatTime,
    },
    { title: t('mfg.mes.type'), dataIndex: 'callbackType', key: 'callbackType', width: 100 },
    {
      title: t('mfg.mes.result'),
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (value: string) => (
        <Tag color={value === 'APPLIED' ? 'green' : value === 'REJECTED' ? 'red' : 'default'}>
          {value}
        </Tag>
      ),
    },
    {
      title: t('mfg.mes.eventKey'),
      dataIndex: 'sourceEventId',
      key: 'sourceEventId',
      ellipsis: true,
    },
    { title: t('mfg.mes.error'), dataIndex: 'error', key: 'error', ellipsis: true },
  ];

  const taskColumns: TableProps<MesTaskView>['columns'] = [
    { title: t('mfg.mes.taskNo'), dataIndex: 'taskNo', key: 'taskNo' },
    { title: t('mfg.mes.seqNo'), dataIndex: 'seqNo', key: 'seqNo', width: 70 },
    {
      title: t('mfg.common.operation'),
      dataIndex: 'operationCode',
      key: 'operationCode',
      width: 110,
    },
    {
      title: t('mfg.mes.planned'),
      dataIndex: 'plannedQuantity',
      key: 'plannedQuantity',
      width: 90,
      render: quantity,
    },
    {
      title: t('mfg.mes.reported'),
      dataIndex: 'reportedQuantity',
      key: 'reportedQuantity',
      width: 90,
      render: quantity,
    },
    {
      title: t('mfg.mes.qualified'),
      dataIndex: 'qualifiedQuantity',
      key: 'qualifiedQuantity',
      width: 90,
      render: quantity,
    },
    {
      title: t('mfg.mes.completed'),
      dataIndex: 'completedQuantity',
      key: 'completedQuantity',
      width: 90,
      render: quantity,
    },
    {
      title: t('mfg.common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 110,
      render: (value?: string) => (value ? <Tag>{value}</Tag> : '-'),
    },
  ];

  return (
    <>
      <Space wrap style={{ marginBottom: 12 }}>
        <Input
          allowClear
          placeholder={t('mfg.common.searchOrderItem')}
          style={{ width: 200 }}
          value={keyword}
          onChange={(event) => {
            setKeyword(event.target.value);
            resetToFirst();
          }}
        />
        <RangePicker
          value={range}
          onChange={(value) => {
            setRange(value as [Dayjs | null, Dayjs | null] | null);
            resetToFirst();
          }}
        />
        <Select
          allowClear
          placeholder={t('mfg.mes.syncStatusPlaceholder')}
          style={{ width: 140 }}
          value={mesSyncStatus}
          onChange={(value) => {
            setMesSyncStatus(value);
            resetToFirst();
          }}
          options={[
            { value: 'NOT_SYNCED', label: t('mfg.mes.syncNotSynced') },
            { value: 'PUSHED', label: t('mfg.mes.syncPushed') },
            { value: 'FAILED', label: t('mfg.mes.pushFailedPlain') },
          ]}
        />
        <Select
          allowClear
          placeholder={t('mfg.mes.mesStatus')}
          style={{ width: 140 }}
          value={mesStatus}
          onChange={(value) => {
            setMesStatus(value);
            resetToFirst();
          }}
          options={[
            { value: 'RECEIVED', label: t('mfg.mes.mesReceived') },
            { value: 'DISPATCHED', label: t('mfg.mes.mesDispatched') },
            { value: 'IN_PROGRESS', label: t('dict.status.IN_PROGRESS') },
            { value: 'COMPLETED', label: t('dict.status.COMPLETED') },
            { value: 'CLOSED', label: t('dict.status.CLOSED') },
            { value: 'CANCELLED', label: t('dict.status.CANCELLED') },
          ]}
        />
        <Button onClick={() => setVersion((value) => value + 1)}>{t('mfg.mes.refresh')}</Button>
      </Space>
      <Table
        rowKey="orderId"
        loading={loading}
        columns={columns}
        dataSource={data}
        scroll={{ x: 1500 }}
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
      <Drawer
        title={t('mfg.mes.detailTitle', { orderNo: detail?.order.orderNo ?? '' })}
        width={900}
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
      >
        {detail ? (
          <>
            <Descriptions column={2} size="small" bordered>
              <Descriptions.Item label={t('mfg.mes.erpStatus')}>
                {detail.order.status}
              </Descriptions.Item>
              <Descriptions.Item label={t('mfg.mes.mesStatus')}>
                {detail.progress?.mesStatus ?? '-'}
              </Descriptions.Item>
              <Descriptions.Item label={t('mfg.mes.mesWorkOrder')}>
                {detail.order.mesWorkOrderCode ?? detail.progress?.workOrderCode ?? '-'}
              </Descriptions.Item>
              <Descriptions.Item label={t('mfg.mes.lastSync')}>
                {formatTime(detail.order.mesSyncedAt)}
              </Descriptions.Item>
              <Descriptions.Item label={t('mfg.mes.erpCompleted')}>
                {quantity(detail.order.completedQuantity)}
              </Descriptions.Item>
              <Descriptions.Item label={t('mfg.mes.mesCompletedLabel')}>
                {quantity(detail.progress?.completedQuantity)}
              </Descriptions.Item>
              <Descriptions.Item label={t('mfg.mes.failReason')} span={2}>
                {detail.order.mesLastError ?? '-'}
              </Descriptions.Item>
            </Descriptions>
            <h4 style={{ marginTop: 16 }}>{t('mfg.mes.callbackHistory')}</h4>
            <Table
              rowKey="sourceEventId"
              size="small"
              columns={callbackColumns}
              dataSource={detail.callbacks}
              pagination={false}
            />
            <h4 style={{ marginTop: 16 }}>{t('mfg.mes.taskProgress')}</h4>
            <Table
              rowKey="taskNo"
              size="small"
              columns={taskColumns}
              dataSource={detail.progress?.tasks ?? []}
              pagination={false}
            />
          </>
        ) : null}
      </Drawer>
      <Drawer
        title={t('mfg.mes.confirmTitle')}
        width={360}
        open={applyOpen}
        onClose={() => setApplyOpen(false)}
        extra={
          <Button type="primary" onClick={() => void handleApply()}>
            {t('mfg.mes.confirmReceipt')}
          </Button>
        }
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="quantity"
            label={t('mfg.mes.applyQuantityLabel')}
            rules={[{ required: true, message: t('mfg.mes.quantityRequired') }]}
          >
            <InputNumber min={0.0001} step={1} style={{ width: '100%' }} />
          </Form.Item>
          <span style={{ color: '#999' }}>{t('mfg.mes.applyHint')}</span>
        </Form>
      </Drawer>
    </>
  );
}
