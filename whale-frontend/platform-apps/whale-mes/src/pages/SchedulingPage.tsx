// MES 有限产能排程页：生成草稿 / 筛选计划 / 查看时段 / 锁定与取消
import { useCallback, useEffect, useState } from 'react';
import {
  Button,
  DatePicker,
  Descriptions,
  Drawer,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Space,
  Spin,
  Table,
  Tag,
  message,
} from 'antd';
import type { TableProps } from 'antd';
import type { Dayjs } from 'dayjs';
import {
  cancelMesSchedulePlan,
  generateMesSchedule,
  getMesSchedulePlan,
  lockMesSchedulePlan,
  pageMesSchedulePlans,
  type MesSchedulePlan,
  type MesScheduleSlot,
  type MesScheduleStatus,
} from '../api/mes';
import { hasPermission } from '../utils/permission';
import { useI18n } from '../i18n';
import type { MessageKey } from '../i18n/messages';

/** 计划状态文案：只存词条键，渲染期现翻 */
const STATUS_LABEL_KEYS: Record<MesScheduleStatus, MessageKey> = {
  DRAFT: 'sched.status.DRAFT',
  LOCKED: 'sched.status.LOCKED',
  CANCELLED: 'sched.status.CANCELLED',
};

/** 计划状态颜色 */
const STATUS_COLOR: Record<MesScheduleStatus, string> = {
  DRAFT: 'default',
  LOCKED: 'green',
  CANCELLED: 'red',
};

/** 时间展示 */
function formatTime(value?: string): string {
  return value ? String(value).replace('T', ' ').slice(0, 19) : '-';
}

/** 生成排程表单值 */
interface GenerateFormValues {
  planDate?: Dayjs;
  days?: number;
  plannedBy?: string;
}

/** 有限产能排程页 */
export default function SchedulingPage() {
  const { t } = useI18n();
  // 筛选项在渲染期构造，避免语言冻在首屏
  const statusFilter = Object.entries(STATUS_LABEL_KEYS).map(([value, labelKey]) => ({
    value,
    label: t(labelKey),
  }));
  const [plans, setPlans] = useState<MesSchedulePlan[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [size, setSize] = useState(20);
  const [loading, setLoading] = useState(false);
  const [planDate, setPlanDate] = useState<Dayjs | undefined>(undefined);
  const [workOrderCode, setWorkOrderCode] = useState('');
  const [status, setStatus] = useState<MesScheduleStatus | undefined>(undefined);
  const [generateOpen, setGenerateOpen] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [detail, setDetail] = useState<MesSchedulePlan | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [form] = Form.useForm<GenerateFormValues>();

  const canManage = hasPermission('sys:mes:scheduling:manage');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageMesSchedulePlans({
        planDate: planDate ? planDate.format('YYYY-MM-DD') : undefined,
        workOrderCode: workOrderCode || undefined,
        status,
        current,
        size,
      });
      setPlans(page.records);
      setTotal(page.total);
    } catch (error) {
      message.error((error as Error).message);
    } finally {
      setLoading(false);
    }
  }, [planDate, workOrderCode, status, current, size]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleGenerate = async () => {
    const values = await form.validateFields();
    setGenerating(true);
    try {
      const result = await generateMesSchedule({
        planDate: values.planDate ? values.planDate.format('YYYY-MM-DD') : undefined,
        days: values.days,
        plannedBy: values.plannedBy || undefined,
      });
      message.success(
        result.unscheduledTasks > 0
          ? t('sched.generateSuccessUnscheduled', {
              plans: result.planCount,
              slots: result.slotCount,
              tasks: result.unscheduledTasks,
            })
          : t('sched.generateSuccess', { plans: result.planCount, slots: result.slotCount }),
      );
      setGenerateOpen(false);
      form.resetFields();
      setCurrent(1);
      await load();
    } catch (error) {
      message.error((error as Error).message);
    } finally {
      setGenerating(false);
    }
  };

  const handleLock = async (plan: MesSchedulePlan) => {
    try {
      await lockMesSchedulePlan(plan.id);
      message.success(t('sched.locked'));
      await load();
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const handleCancel = async (plan: MesSchedulePlan) => {
    try {
      await cancelMesSchedulePlan(plan.id);
      message.success(t('sched.cancelled'));
      await load();
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const handleDetail = async (plan: MesSchedulePlan) => {
    setDetailLoading(true);
    try {
      setDetail(await getMesSchedulePlan(plan.id));
    } catch (error) {
      message.error((error as Error).message);
    } finally {
      setDetailLoading(false);
    }
  };

  const columns: TableProps<MesSchedulePlan>['columns'] = [
    {
      title: t('sched.planNo'),
      dataIndex: 'planNo',
      width: 170,
      render: (value: string, record) => (
        <Button
          type="link"
          size="small"
          style={{ padding: 0 }}
          onClick={() => void handleDetail(record)}
        >
          {value}
        </Button>
      ),
    },
    { title: t('common.workOrderCode'), dataIndex: 'workOrderCode', width: 150 },
    { title: t('sched.planDate'), dataIndex: 'planDate', width: 120 },
    {
      title: t('common.status'),
      dataIndex: 'status',
      width: 100,
      render: (value: MesScheduleStatus) => (
        <Tag color={STATUS_COLOR[value]}>{t(STATUS_LABEL_KEYS[value])}</Tag>
      ),
    },
    {
      title: t('sched.plannedBy'),
      dataIndex: 'plannedBy',
      width: 120,
      render: (value?: string) => value || '-',
    },
    {
      title: t('common.createTime'),
      dataIndex: 'createTime',
      width: 170,
      render: (value?: string) => formatTime(value),
    },
    { title: t('common.remark'), dataIndex: 'remark', render: (value?: string) => value || '-' },
    {
      title: t('common.actions'),
      key: 'action',
      width: 170,
      render: (_, record) =>
        record.status === 'DRAFT' && canManage ? (
          <Space size="small">
            <Popconfirm
              title={t('sched.confirmLock')}
              onConfirm={() => void handleLock(record)}
            >
              <Button type="link" size="small">
                {t('sched.lock')}
              </Button>
            </Popconfirm>
            <Popconfirm
              title={t('sched.confirmCancel')}
              onConfirm={() => void handleCancel(record)}
            >
              <Button type="link" size="small" danger>
                {t('common.cancel')}
              </Button>
            </Popconfirm>
          </Space>
        ) : (
          <Button type="link" size="small" onClick={() => void handleDetail(record)}>
            {t('common.detail')}
          </Button>
        ),
    },
  ];

  const slotColumns: TableProps<MesScheduleSlot>['columns'] = [
    { title: t('sched.planDate'), dataIndex: 'scheduleDate', width: 120 },
    { title: t('dispatch.workCenter'), dataIndex: 'workCenterCode', width: 120 },
    {
      title: t('board.taskNo'),
      dataIndex: 'taskNo',
      width: 150,
      render: (value?: string) => value || '-',
    },
    {
      title: t('common.operation'),
      dataIndex: 'operationName',
      render: (value: string | undefined, record) => value || record.operationCode || '-',
    },
    { title: t('sched.capacity'), dataIndex: 'capacityQuantity', width: 110 },
    { title: t('sched.allocated'), dataIndex: 'allocatedQuantity', width: 110 },
    {
      title: t('common.status'),
      dataIndex: 'status',
      width: 100,
      render: (value: string) =>
        value === 'RESERVED' ? (
          <Tag color="blue">{t('sched.reserved')}</Tag>
        ) : (
          <Tag>{t('sched.released')}</Tag>
        ),
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <DatePicker
          placeholder={t('sched.planDate')}
          value={planDate}
          onChange={(value) => {
            setPlanDate(value ?? undefined);
            setCurrent(1);
          }}
        />
        <Input
          placeholder={t('common.workOrderCode')}
          allowClear
          style={{ width: 180 }}
          value={workOrderCode}
          onChange={(event) => {
            setWorkOrderCode(event.target.value);
            setCurrent(1);
          }}
        />
        <Select
          placeholder={t('common.status')}
          allowClear
          style={{ width: 140 }}
          options={statusFilter}
          value={status}
          onChange={(value) => {
            setStatus(value);
            setCurrent(1);
          }}
        />
        <Button onClick={() => void load()}>{t('common.search')}</Button>
        {canManage && (
          <Button type="primary" onClick={() => setGenerateOpen(true)}>
            {t('sched.generate')}
          </Button>
        )}
      </Space>
      <Table
        rowKey="id"
        size="small"
        loading={loading}
        columns={columns}
        dataSource={plans}
        pagination={{
          current,
          pageSize: size,
          total,
          showSizeChanger: true,
          showTotal: (count) => t('sched.total', { count }),
          onChange: (page, pageSize) => {
            setCurrent(page);
            setSize(pageSize);
          },
        }}
      />

      <Modal
        title={t('sched.generateTitle')}
        open={generateOpen}
        confirmLoading={generating}
        onOk={() => void handleGenerate()}
        onCancel={() => setGenerateOpen(false)}
        destroyOnClose
      >
        <Form form={form} layout="vertical" initialValues={{ days: 7 }}>
          <Form.Item name="planDate" label={t('sched.generateStart')}>
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item
            name="days"
            label={t('sched.days')}
            rules={[{ required: true, message: t('sched.daysRequired') }]}
          >
            <InputNumber min={1} max={30} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="plannedBy" label={t('sched.plannedBy')}>
            <Input maxLength={64} placeholder={t('sched.plannedByOptional')} />
          </Form.Item>
        </Form>
      </Modal>

      <Drawer
        title={
          detail ? t('sched.detailWithNo', { no: detail.planNo }) : t('sched.detail')
        }
        width={760}
        open={detail !== null}
        onClose={() => setDetail(null)}
      >
        <Spin spinning={detailLoading}>
          {detail && (
            <Space direction="vertical" size="middle" style={{ width: '100%' }}>
              <Descriptions size="small" column={2} bordered>
                <Descriptions.Item label={t('common.workOrderCode')}>
                  {detail.workOrderCode || '-'}
                </Descriptions.Item>
                <Descriptions.Item label={t('sched.planDate')}>{detail.planDate}</Descriptions.Item>
                <Descriptions.Item label={t('common.status')}>
                  <Tag color={STATUS_COLOR[detail.status]}>{t(STATUS_LABEL_KEYS[detail.status])}</Tag>
                </Descriptions.Item>
                <Descriptions.Item label={t('sched.plannedBy')}>
                  {detail.plannedBy || '-'}
                </Descriptions.Item>
                <Descriptions.Item label={t('common.createTime')} span={2}>
                  {formatTime(detail.createTime)}
                </Descriptions.Item>
                <Descriptions.Item label={t('common.remark')} span={2}>
                  {detail.remark || '-'}
                </Descriptions.Item>
              </Descriptions>
              <Table
                rowKey="id"
                size="small"
                columns={slotColumns}
                dataSource={detail.slots ?? []}
                pagination={false}
              />
            </Space>
          )}
        </Spin>
      </Drawer>
    </Space>
  );
}
