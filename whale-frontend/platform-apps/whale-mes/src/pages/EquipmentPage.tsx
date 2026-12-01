// MES 设备页：设备台账 / 状态与停机 / 保养 / 维修 / 备件 / OEE
import { useCallback, useEffect, useState } from 'react';
import {
  Button,
  Card,
  Col,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Row,
  Select,
  Space,
  Statistic,
  Table,
  Tabs,
  Tag,
  Typography,
  message,
} from 'antd';
import type { TableProps, TabsProps } from 'antd';
import dayjs from 'dayjs';
import type { Dayjs } from 'dayjs';
import {
  acceptMesMaintenanceOrder,
  assignMesRepair,
  changeMesEquipmentStatus,
  closeMesRepair,
  completeMesMaintenanceOrder,
  computeMesOee,
  createMesMaintenanceOrder,
  createMesRepair,
  fetchMesEquipmentGate,
  pageMesEquipmentDowntimes,
  pageMesEquipmentStatusEvents,
  pageMesEquipments,
  pageMesMaintenanceOrders,
  pageMesMaintenancePlans,
  pageMesOee,
  pageMesRepairs,
  pageMesSparePartMovements,
  pageMesSparePartStocks,
  pageMesSpareParts,
  saveMesEquipment,
  saveMesMaintenancePlan,
  saveMesSparePart,
  startMesMaintenanceOrder,
  startMesRepair,
  stockInMesSparePart,
  stockOutMesSparePart,
  verifyMesRepair,
  type MesEquipment,
  type MesEquipmentDowntime,
  type MesEquipmentInput,
  type MesEquipmentStatus,
  type MesEquipmentStatusEvent,
  type MesMaintenanceOrder,
  type MesMaintenancePlan,
  type MesOeeSnapshot,
  type MesRepairOrder,
  type MesSparePart,
  type MesSparePartMovement,
  type MesSparePartStock,
} from '../api/mes';
import { hasPermission } from '../utils/permission';
import { useI18n } from '../i18n';
import { tt } from '../i18n/t';
import type { MessageKey } from '../i18n/messages';

/** 设备页签 */
export type EquipmentTab = 'ledger' | 'status' | 'maintenance' | 'repair' | 'spare' | 'oee';

/** 设备状态文案：只存词条键，渲染期现翻 */
const EQUIPMENT_STATUS_LABEL_KEYS: Record<string, MessageKey> = {
  RUNNING: 'eq.status.RUNNING',
  IDLE: 'eq.status.IDLE',
  FAULT: 'eq.status.FAULT',
  MAINTENANCE: 'eq.status.MAINTENANCE',
  OFFLINE: 'eq.status.OFFLINE',
};

/** 设备状态颜色 */
const EQUIPMENT_STATUS_COLOR: Record<string, string> = {
  RUNNING: 'green',
  IDLE: 'blue',
  FAULT: 'red',
  MAINTENANCE: 'orange',
  OFFLINE: 'default',
};

/** 保养工单状态文案：只存词条键 */
const MAINTENANCE_STATUS_LABEL_KEYS: Record<string, MessageKey> = {
  PLANNED: 'eq.mtStatus.PLANNED',
  DUE: 'eq.mtStatus.DUE',
  OVERDUE: 'eq.mtStatus.OVERDUE',
  IN_PROGRESS: 'eq.mtStatus.IN_PROGRESS',
  COMPLETED: 'eq.mtStatus.COMPLETED',
  ACCEPTED: 'eq.mtStatus.ACCEPTED',
};

/** 保养工单状态颜色 */
const MAINTENANCE_STATUS_COLOR: Record<string, string> = {
  PLANNED: 'blue',
  DUE: 'orange',
  OVERDUE: 'red',
  IN_PROGRESS: 'processing',
  COMPLETED: 'cyan',
  ACCEPTED: 'green',
};

/** 维修工单状态文案：只存词条键 */
const REPAIR_STATUS_LABEL_KEYS: Record<string, MessageKey> = {
  REPORTED: 'eq.rpStatus.REPORTED',
  ASSIGNED: 'eq.rpStatus.ASSIGNED',
  REPAIRING: 'eq.rpStatus.REPAIRING',
  VERIFIED: 'eq.rpStatus.VERIFIED',
  CLOSED: 'eq.rpStatus.CLOSED',
};

/** 维修工单状态颜色 */
const REPAIR_STATUS_COLOR: Record<string, string> = {
  REPORTED: 'red',
  ASSIGNED: 'orange',
  REPAIRING: 'processing',
  VERIFIED: 'cyan',
  CLOSED: 'green',
};

/** 保养类型文案：只存词条键 */
const MAINTENANCE_TYPE_LABEL_KEYS: Record<string, MessageKey> = {
  ROUTINE: 'eq.mtType.ROUTINE',
  PREVENTIVE: 'eq.mtType.PREVENTIVE',
  CALIBRATION: 'eq.mtType.CALIBRATION',
};

/** 时间展示：ISO 转 `YYYY-MM-DD HH:mm` */
function formatTime(value?: string): string {
  return value ? String(value).replace('T', ' ').slice(0, 16) : '-';
}

/** 比率展示：小数转百分比 */
function formatRate(value?: number | string): string {
  const number = Number(value);
  return Number.isFinite(number) ? `${(number * 100).toFixed(2)}%` : '-';
}

/** 设备下拉选项 */
function equipmentOptions(equipment: MesEquipment[]) {
  return equipment.map((item) => ({
    value: item.id,
    label: `${item.equipmentCode} ${item.equipmentName}`.trim(),
  }));
}

/** 台账号筛选与编辑 */
function LedgerPanel({ onChanged }: { onChanged: () => Promise<void> }) {
  const { t } = useI18n();
  // 状态筛选项在渲染期构造，避免语言冻在首屏
  const equipmentStatusOptions = Object.entries(EQUIPMENT_STATUS_LABEL_KEYS).map(
    ([value, labelKey]) => ({ value, label: t(labelKey) }),
  );
  const [rows, setRows] = useState<MesEquipment[]>([]);
  const [loading, setLoading] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [status, setStatus] = useState<MesEquipmentStatus | undefined>(undefined);
  const [editing, setEditing] = useState<MesEquipment | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [statusTarget, setStatusTarget] = useState<MesEquipment | null>(null);
  const [form] = Form.useForm<MesEquipmentInput>();
  const [statusForm] = Form.useForm<{
    toStatus: MesEquipmentStatus;
    operator?: string;
    reasonName?: string;
    remark?: string;
  }>();
  const canManage = hasPermission('sys:mes:equipment:manage');
  const canChangeStatus = hasPermission('sys:mes:equipment:status');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageMesEquipments({ equipmentCode: keyword || undefined, status });
      setRows(page.records);
    } finally {
      setLoading(false);
    }
  }, [keyword, status]);

  useEffect(() => {
    void load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({ enabled: 1 });
    setFormOpen(true);
  };

  const openEdit = (record: MesEquipment) => {
    setEditing(record);
    form.setFieldsValue(record);
    setFormOpen(true);
  };

  const submitForm = async () => {
    const values = await form.validateFields();
    await saveMesEquipment({ ...values, id: editing?.id });
    message.success(t('eq.saved'));
    setFormOpen(false);
    await Promise.all([load(), onChanged()]);
  };

  const submitStatus = async () => {
    if (!statusTarget) {
      return;
    }
    const values = await statusForm.validateFields();
    await changeMesEquipmentStatus(statusTarget.id, values);
    message.success(
      t('eq.statusChanged', {
        status: EQUIPMENT_STATUS_LABEL_KEYS[values.toStatus]
          ? t(EQUIPMENT_STATUS_LABEL_KEYS[values.toStatus])
          : values.toStatus,
      }),
    );
    setStatusTarget(null);
    statusForm.resetFields();
    await Promise.all([load(), onChanged()]);
  };

  const checkGate = async (record: MesEquipment) => {
    const gate = await fetchMesEquipmentGate(record.equipmentCode);
    if (gate.passed) {
      message.success(t('eq.gatePassed', { code: record.equipmentCode }));
    } else {
      message.warning(t('eq.gateBlocked', { reason: gate.message ?? record.equipmentCode }));
    }
  };

  const columns: TableProps<MesEquipment>['columns'] = [
    { title: t('eq.equipmentCode'), dataIndex: 'equipmentCode', key: 'equipmentCode', width: 140 },
    { title: t('eq.equipmentName'), dataIndex: 'equipmentName', key: 'equipmentName', width: 160 },
    { title: t('common.type'), dataIndex: 'equipmentType', key: 'equipmentType', width: 110 },
    { title: t('common.line'), dataIndex: 'lineCode', key: 'lineCode', width: 110 },
    { title: t('eq.model'), dataIndex: 'modelNo', key: 'modelNo', width: 120 },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (value: string) => (
        <Tag color={EQUIPMENT_STATUS_COLOR[value]}>
          {EQUIPMENT_STATUS_LABEL_KEYS[value] ? t(EQUIPMENT_STATUS_LABEL_KEYS[value]) : value}
        </Tag>
      ),
    },
    {
      title: t('eq.enabledField'),
      dataIndex: 'enabled',
      key: 'enabled',
      width: 80,
      render: (value: number) =>
        value === 1 ? (
          <Tag color="green">{t('mdata.enabled')}</Tag>
        ) : (
          <Tag>{t('mdata.disabled')}</Tag>
        ),
    },
    {
      title: t('eq.maintenanceCycle'),
      dataIndex: 'maintenanceCycleDays',
      key: 'maintenanceCycleDays',
      width: 100,
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 220,
      render: (_, record) => (
        <Space size="small">
          {canManage && (
            <Button type="link" size="small" onClick={() => openEdit(record)}>
              {t('common.edit')}
            </Button>
          )}
          {canChangeStatus && (
            <Button
              type="link"
              size="small"
              onClick={() => {
                setStatusTarget(record);
                statusForm.setFieldsValue({ toStatus: record.status });
              }}
            >
              {t('eq.statusButton')}
            </Button>
          )}
          <Button type="link" size="small" onClick={() => void checkGate(record)}>
            {t('eq.gate')}
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Input
          allowClear
          placeholder={t('eq.equipmentCode')}
          style={{ width: 180 }}
          value={keyword}
          onChange={(event) => setKeyword(event.target.value)}
        />
        <Select
          allowClear
          placeholder={t('common.status')}
          style={{ width: 150 }}
          value={status}
          options={equipmentStatusOptions}
          onChange={(value) => setStatus(value as MesEquipmentStatus | undefined)}
        />
        <Button onClick={() => void load()}>{t('common.search')}</Button>
        {canManage && (
          <Button type="primary" onClick={openCreate}>
            {t('eq.create')}
          </Button>
        )}
      </Space>
      <Table<MesEquipment>
        rowKey="id"
        size="small"
        loading={loading}
        columns={columns}
        dataSource={rows}
        pagination={{ pageSize: 10, showSizeChanger: true }}
      />

      <Modal
        title={editing ? t('eq.edit') : t('eq.create')}
        open={formOpen}
        onCancel={() => setFormOpen(false)}
        onOk={() => void submitForm()}
        destroyOnHidden
        width={720}
      >
        <Form form={form} layout="vertical">
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="equipmentCode"
                label={t('eq.equipmentCode')}
                rules={[{ required: true, message: t('eq.codeRequired') }]}
              >
                <Input />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="equipmentName"
                label={t('eq.equipmentName')}
                rules={[{ required: true, message: t('eq.nameRequired') }]}
              >
                <Input />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="equipmentType" label={t('eq.typeField')}>
                <Input placeholder={t('eq.typePlaceholder')} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="lineCode" label={t('eq.lineCode')}>
                <Input />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="stationCode" label={t('eq.stationCode')}>
                <Input />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="workCenterCode" label={t('eq.workCenter')}>
                <Input />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="modelNo" label={t('eq.model')}>
                <Input />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="manufacturer" label={t('eq.manufacturer')}>
                <Input />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="maintenanceCycleDays" label={t('eq.cycleDays')}>
                <InputNumber min={1} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="enabled" label={t('eq.enabledField')} initialValue={1}>
                <Select
                  options={[
                    { value: 1, label: t('mdata.enabled') },
                    { value: 0, label: t('mdata.disabled') },
                  ]}
                />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="statusBaseline" label={t('eq.statusBaseline')}>
                <Input />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item name="remark" label={t('common.remark')}>
                <Input.TextArea rows={2} />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>

      <Modal
        title={t('eq.statusModalTitle', { code: statusTarget?.equipmentCode ?? '' })}
        open={statusTarget !== null}
        onCancel={() => {
          setStatusTarget(null);
          statusForm.resetFields();
        }}
        onOk={() => void submitStatus()}
        destroyOnHidden
      >
        <Form form={statusForm} layout="vertical">
          <Form.Item
            name="toStatus"
            label={t('eq.toStatus')}
            rules={[{ required: true, message: t('eq.toStatusRequired') }]}
          >
            <Select options={equipmentStatusOptions} />
          </Form.Item>
          <Form.Item name="operator" label={t('eq.operator')}>
            <Input />
          </Form.Item>
          <Form.Item name="reasonName" label={t('eq.reason')}>
            <Input />
          </Form.Item>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={2} />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}

/** 状态事件与停机记录 */
function StatusPanel({ equipment }: { equipment: MesEquipment[] }) {
  const { t } = useI18n();
  const [events, setEvents] = useState<MesEquipmentStatusEvent[]>([]);
  const [downtimes, setDowntimes] = useState<MesEquipmentDowntime[]>([]);
  const [equipmentId, setEquipmentId] = useState<string | undefined>(undefined);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [eventPage, downtimePage] = await Promise.all([
        pageMesEquipmentStatusEvents({ equipmentId }),
        pageMesEquipmentDowntimes({ equipmentId }),
      ]);
      setEvents(eventPage.records);
      setDowntimes(downtimePage.records);
    } finally {
      setLoading(false);
    }
  }, [equipmentId]);

  useEffect(() => {
    void load();
  }, [load]);

  const eventColumns: TableProps<MesEquipmentStatusEvent>['columns'] = [
    { title: t('eq.equipmentCode'), dataIndex: 'equipmentCode', key: 'equipmentCode', width: 140 },
    { title: t('eq.changeFrom'), dataIndex: 'fromStatus', key: 'fromStatus', width: 100 },
    {
      title: t('eq.changeTo'),
      dataIndex: 'toStatus',
      key: 'toStatus',
      width: 100,
      render: (value: string) => (
        <Tag color={EQUIPMENT_STATUS_COLOR[value]}>
          {EQUIPMENT_STATUS_LABEL_KEYS[value] ? t(EQUIPMENT_STATUS_LABEL_KEYS[value]) : value}
        </Tag>
      ),
    },
    { title: t('eq.eventType'), dataIndex: 'eventType', key: 'eventType', width: 130 },
    {
      title: t('eq.occurredAt'),
      dataIndex: 'occurredAt',
      key: 'occurredAt',
      width: 160,
      render: (value) => formatTime(value as string | undefined),
    },
    { title: t('eq.operator'), dataIndex: 'operator', key: 'operator', width: 110 },
    { title: t('common.remark'), dataIndex: 'remark', key: 'remark' },
  ];

  const downtimeColumns: TableProps<MesEquipmentDowntime>['columns'] = [
    { title: t('eq.downtimeNo'), dataIndex: 'downtimeNo', key: 'downtimeNo', width: 170 },
    { title: t('eq.equipmentCode'), dataIndex: 'equipmentCode', key: 'equipmentCode', width: 140 },
    { title: t('eq.reason'), dataIndex: 'reasonName', key: 'reasonName', width: 140 },
    {
      title: t('eq.plannedFlag'),
      dataIndex: 'plannedFlag',
      key: 'plannedFlag',
      width: 100,
      render: (value: number) =>
        value === 1 ? (
          <Tag color="blue">{t('eq.planned')}</Tag>
        ) : (
          <Tag color="red">{t('eq.unplanned')}</Tag>
        ),
    },
    {
      title: t('eq.startAt'),
      dataIndex: 'startAt',
      key: 'startAt',
      width: 160,
      render: (value) => formatTime(value as string | undefined),
    },
    {
      title: t('eq.endAt'),
      dataIndex: 'endAt',
      key: 'endAt',
      width: 160,
      render: (value) => formatTime(value as string | undefined),
    },
    {
      title: t('eq.durationMinutes'),
      dataIndex: 'durationMinutes',
      key: 'durationMinutes',
      width: 100,
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Select
          allowClear
          showSearch
          optionFilterProp="label"
          placeholder={t('common.equipment')}
          style={{ width: 240 }}
          value={equipmentId}
          options={equipmentOptions(equipment)}
          onChange={(value) => setEquipmentId(value)}
        />
        <Button onClick={() => void load()}>{t('common.refresh')}</Button>
      </Space>
      <Card title={t('eq.statusEventsCard')} size="small" loading={loading}>
        <Table<MesEquipmentStatusEvent>
          rowKey="id"
          size="small"
          columns={eventColumns}
          dataSource={events}
          pagination={{ pageSize: 5, showSizeChanger: true }}
        />
      </Card>
      <Card title={t('eq.downtimeCard')} size="small" loading={loading}>
        <Table<MesEquipmentDowntime>
          rowKey="downtimeNo"
          size="small"
          columns={downtimeColumns}
          dataSource={downtimes}
          pagination={{ pageSize: 5, showSizeChanger: true }}
        />
      </Card>
    </Space>
  );
}

/** 保养计划与工单 */
function MaintenancePanel({ equipment }: { equipment: MesEquipment[] }) {
  const { t } = useI18n();
  const maintenanceTypeOptions = Object.entries(MAINTENANCE_TYPE_LABEL_KEYS).map(
    ([value, labelKey]) => ({ value, label: t(labelKey) }),
  );
  const [plans, setPlans] = useState<MesMaintenancePlan[]>([]);
  const [orders, setOrders] = useState<MesMaintenanceOrder[]>([]);
  const [loading, setLoading] = useState(false);
  const [planOpen, setPlanOpen] = useState(false);
  const [orderOpen, setOrderOpen] = useState(false);
  const [completing, setCompleting] = useState<MesMaintenanceOrder | null>(null);
  const [accepting, setAccepting] = useState<MesMaintenanceOrder | null>(null);
  const [planForm] = Form.useForm();
  const [orderForm] = Form.useForm();
  const [completeForm] = Form.useForm<{
    completedBy?: string;
    checklistText: string;
    remark?: string;
  }>();
  const [acceptForm] = Form.useForm<{ acceptedBy?: string; conclusion: string }>();
  const canManage = hasPermission('sys:mes:equipment:maintenance');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [planPage, orderPage] = await Promise.all([
        pageMesMaintenancePlans(),
        pageMesMaintenanceOrders(),
      ]);
      setPlans(planPage.records);
      setOrders(orderPage.records);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const submitPlan = async () => {
    const values = await planForm.validateFields();
    await saveMesMaintenancePlan(values);
    message.success(t('eq.planSaved'));
    setPlanOpen(false);
    planForm.resetFields();
    await load();
  };

  const submitOrder = async () => {
    const values = await orderForm.validateFields();
    await createMesMaintenanceOrder({
      planId: values.planId,
      dueAt: values.dueAt ? (values.dueAt as Dayjs).format('YYYY-MM-DDTHH:mm:ss') : undefined,
      assignee: values.assignee,
      remark: values.remark,
    });
    message.success(t('eq.orderCreated'));
    setOrderOpen(false);
    orderForm.resetFields();
    await load();
  };

  const startOrder = async (record: MesMaintenanceOrder) => {
    await startMesMaintenanceOrder(record.id, record.assignee);
    message.success(t('eq.mtStarted'));
    await load();
  };

  const openComplete = (record: MesMaintenanceOrder) => {
    setCompleting(record);
    const items = (record.checklist ?? '')
      .split(';')
      .map((item) => item.trim())
      .filter((item) => item !== '')
      .map((item) => `${item}=${t('eq.normal')}`);
    completeForm.setFieldsValue({ completedBy: record.assignee, checklistText: items.join('\n') });
  };

  const submitComplete = async () => {
    if (!completing) {
      return;
    }
    const values = await completeForm.validateFields();
    await completeMesMaintenanceOrder(completing.id, {
      completedBy: values.completedBy,
      checklistResults: values.checklistText
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line !== ''),
      remark: values.remark,
    });
    message.success(t('eq.mtCompleted'));
    setCompleting(null);
    await load();
  };

  const submitAccept = async () => {
    if (!accepting) {
      return;
    }
    const values = await acceptForm.validateFields();
    await acceptMesMaintenanceOrder(accepting.id, values);
    message.success(t('eq.mtAccepted'));
    setAccepting(null);
    await load();
  };

  const planColumns: TableProps<MesMaintenancePlan>['columns'] = [
    { title: t('eq.planNo'), dataIndex: 'planNo', key: 'planNo', width: 170 },
    { title: t('eq.equipmentCode'), dataIndex: 'equipmentCode', key: 'equipmentCode', width: 140 },
    {
      title: t('common.type'),
      dataIndex: 'maintenanceType',
      key: 'maintenanceType',
      width: 120,
      render: (value: string) =>
        MAINTENANCE_TYPE_LABEL_KEYS[value] ? t(MAINTENANCE_TYPE_LABEL_KEYS[value]) : value,
    },
    { title: t('eq.cycleShort'), dataIndex: 'cycleDays', key: 'cycleDays', width: 90 },
    { title: t('eq.checklist'), dataIndex: 'checklist', key: 'checklist' },
    {
      title: t('eq.nextDue'),
      dataIndex: 'nextDueAt',
      key: 'nextDueAt',
      width: 160,
      render: (value) => formatTime(value as string | undefined),
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (value: string) => (
        <Tag color={value === 'ENABLED' ? 'green' : 'default'}>
          {value === 'ENABLED' ? t('mdata.enabled') : value}
        </Tag>
      ),
    },
  ];

  const orderColumns: TableProps<MesMaintenanceOrder>['columns'] = [
    { title: t('eq.orderNo'), dataIndex: 'orderNo', key: 'orderNo', width: 170 },
    { title: t('eq.equipmentCode'), dataIndex: 'equipmentCode', key: 'equipmentCode', width: 140 },
    {
      title: t('eq.dueAt'),
      dataIndex: 'dueAt',
      key: 'dueAt',
      width: 160,
      render: (value) => formatTime(value as string | undefined),
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (value: string) => (
        <Tag color={MAINTENANCE_STATUS_COLOR[value]}>
          {MAINTENANCE_STATUS_LABEL_KEYS[value] ? t(MAINTENANCE_STATUS_LABEL_KEYS[value]) : value}
        </Tag>
      ),
    },
    { title: t('eq.assignee'), dataIndex: 'assignee', key: 'assignee', width: 100 },
    { title: t('eq.checklistResult'), dataIndex: 'checklistResult', key: 'checklistResult' },
    {
      title: t('common.actions'),
      key: 'action',
      width: 180,
      render: (_, record) => {
        if (!canManage) {
          return '-';
        }
        if (['PLANNED', 'DUE', 'OVERDUE'].includes(record.status)) {
          return (
            <Button type="link" size="small" onClick={() => void startOrder(record)}>
              {t('eq.start')}
            </Button>
          );
        }
        if (record.status === 'IN_PROGRESS') {
          return (
            <Button type="link" size="small" onClick={() => openComplete(record)}>
              {t('eq.complete')}
            </Button>
          );
        }
        if (record.status === 'COMPLETED') {
          return (
            <Button
              type="link"
              size="small"
              onClick={() => {
                setAccepting(record);
                acceptForm.setFieldsValue({
                  acceptedBy: record.completedBy,
                  conclusion: t('eq.acceptedPassed'),
                });
              }}
            >
              {t('eq.accept')}
            </Button>
          );
        }
        return '-';
      },
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Button onClick={() => void load()}>{t('common.refresh')}</Button>
        {canManage && (
          <>
            <Button
              type="primary"
              onClick={() => {
                planForm.resetFields();
                setPlanOpen(true);
              }}
            >
              {t('eq.newPlan')}
            </Button>
            <Button
              onClick={() => {
                orderForm.resetFields();
                setOrderOpen(true);
              }}
            >
              {t('eq.newOrder')}
            </Button>
          </>
        )}
      </Space>
      <Card title={t('eq.planCard')} size="small" loading={loading}>
        <Table<MesMaintenancePlan>
          rowKey="id"
          size="small"
          columns={planColumns}
          dataSource={plans}
          pagination={{ pageSize: 5, showSizeChanger: true }}
        />
      </Card>
      <Card title={t('eq.orderCard')} size="small" loading={loading}>
        <Table<MesMaintenanceOrder>
          rowKey="id"
          size="small"
          columns={orderColumns}
          dataSource={orders}
          pagination={{ pageSize: 5, showSizeChanger: true }}
        />
      </Card>

      <Modal
        title={t('eq.newPlan')}
        open={planOpen}
        onCancel={() => setPlanOpen(false)}
        onOk={() => void submitPlan()}
        destroyOnHidden
      >
        <Form
          form={planForm}
          layout="vertical"
          initialValues={{ maintenanceType: 'ROUTINE', status: 'ENABLED', cycleDays: 30 }}
        >
          <Form.Item
            name="equipmentId"
            label={t('common.equipment')}
            rules={[{ required: true, message: t('eq.equipmentRequired') }]}
          >
            <Select showSearch optionFilterProp="label" options={equipmentOptions(equipment)} />
          </Form.Item>
          <Form.Item name="maintenanceType" label={t('eq.mtTypeField')}>
            <Select options={maintenanceTypeOptions} />
          </Form.Item>
          <Form.Item
            name="cycleDays"
            label={t('eq.cycleDays')}
            rules={[{ required: true, message: t('eq.cycleRequired') }]}
          >
            <InputNumber min={1} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item
            name="checklist"
            label={t('eq.checklistField')}
            rules={[{ required: true, message: t('eq.checklistRequired') }]}
          >
            <Input.TextArea rows={2} placeholder={t('eq.checklistPlaceholder')} />
          </Form.Item>
          <Form.Item name="status" label={t('common.status')}>
            <Select
              options={[
                { value: 'ENABLED', label: t('mdata.enabled') },
                { value: 'DISABLED', label: t('mdata.disabled') },
              ]}
            />
          </Form.Item>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={2} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={t('eq.newOrder')}
        open={orderOpen}
        onCancel={() => setOrderOpen(false)}
        onOk={() => void submitOrder()}
        destroyOnHidden
      >
        <Form form={orderForm} layout="vertical">
          <Form.Item
            name="planId"
            label={t('eq.planCard')}
            rules={[{ required: true, message: t('eq.planRequired') }]}
          >
            <Select
              showSearch
              optionFilterProp="label"
              options={plans.map((item) => ({
                value: item.id,
                label: `${item.planNo} ${item.equipmentCode}`.trim(),
              }))}
            />
          </Form.Item>
          <Form.Item name="dueAt" label={t('eq.dueAt')}>
            <DatePicker showTime style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="assignee" label={t('eq.assignee')}>
            <Input />
          </Form.Item>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={2} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={t('eq.completeTitle', { no: completing?.orderNo ?? '' })}
        open={completing !== null}
        onCancel={() => setCompleting(null)}
        onOk={() => void submitComplete()}
        destroyOnHidden
      >
        <Form form={completeForm} layout="vertical">
          <Form.Item
            name="completedBy"
            label={t('eq.completedBy')}
            rules={[{ required: true, message: t('eq.completedByRequired') }]}
          >
            <Input />
          </Form.Item>
          <Form.Item
            name="checklistText"
            label={t('eq.checklistTextField')}
            rules={[{ required: true, message: t('eq.checklistTextRequired') }]}
          >
            <Input.TextArea rows={6} />
          </Form.Item>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={2} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={t('eq.acceptTitle', { no: accepting?.orderNo ?? '' })}
        open={accepting !== null}
        onCancel={() => setAccepting(null)}
        onOk={() => void submitAccept()}
        destroyOnHidden
      >
        <Form form={acceptForm} layout="vertical">
          <Form.Item
            name="acceptedBy"
            label={t('eq.acceptedBy')}
            rules={[{ required: true, message: t('eq.acceptedByRequired') }]}
          >
            <Input />
          </Form.Item>
          <Form.Item
            name="conclusion"
            label={t('eq.conclusion')}
            rules={[{ required: true, message: t('eq.conclusionRequired') }]}
          >
            <Input.TextArea rows={2} />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}

/** 维修工单 */
function RepairPanel({ equipment }: { equipment: MesEquipment[] }) {
  const { t } = useI18n();
  const [rows, setRows] = useState<MesRepairOrder[]>([]);
  const [loading, setLoading] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [action, setAction] = useState<{
    type: 'assign' | 'start' | 'verify' | 'close';
    order: MesRepairOrder;
  } | null>(null);
  const [createForm] = Form.useForm();
  const [actionForm] = Form.useForm();
  const canRepair = hasPermission('sys:mes:equipment:repair');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRows((await pageMesRepairs()).records);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const submitCreate = async () => {
    const values = await createForm.validateFields();
    await createMesRepair(values);
    message.success(t('eq.repairCreated'));
    setCreateOpen(false);
    createForm.resetFields();
    await load();
  };

  const submitAction = async () => {
    if (!action) {
      return;
    }
    const values = await actionForm.validateFields();
    if (action.type === 'assign') {
      await assignMesRepair(action.order.id, values);
    } else if (action.type === 'start') {
      await startMesRepair(action.order.id, values);
    } else if (action.type === 'verify') {
      await verifyMesRepair(action.order.id, values);
    } else {
      await closeMesRepair(action.order.id, values);
    }
    message.success(t('eq.repairUpdated'));
    setAction(null);
    actionForm.resetFields();
    await load();
  };

  // 动作标题：只存词条键，渲染期现翻
  const actionLabelKeys: Record<string, MessageKey> = {
    assign: 'eq.repairAssign',
    start: 'eq.repairStart',
    verify: 'eq.repairVerify',
    close: 'eq.repairClose',
  };

  const columns: TableProps<MesRepairOrder>['columns'] = [
    { title: t('eq.repairNo'), dataIndex: 'repairNo', key: 'repairNo', width: 160 },
    { title: t('eq.equipmentCode'), dataIndex: 'equipmentCode', key: 'equipmentCode', width: 140 },
    { title: t('eq.faultDesc'), dataIndex: 'faultDesc', key: 'faultDesc' },
    { title: t('eq.severityField'), dataIndex: 'severity', key: 'severity', width: 90 },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (value: string) => (
        <Tag color={REPAIR_STATUS_COLOR[value]}>
          {REPAIR_STATUS_LABEL_KEYS[value] ? t(REPAIR_STATUS_LABEL_KEYS[value]) : value}
        </Tag>
      ),
    },
    { title: t('eq.repairPerson'), dataIndex: 'assignee', key: 'assignee', width: 100 },
    {
      title: t('eq.reportedAt'),
      dataIndex: 'reportedAt',
      key: 'reportedAt',
      width: 160,
      render: (value) => formatTime(value as string | undefined),
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 180,
      render: (_, record) => {
        if (!canRepair) {
          return '-';
        }
        if (record.status === 'REPORTED') {
          return (
            <Button
              type="link"
              size="small"
              onClick={() => {
                setAction({ type: 'assign', order: record });
                actionForm.setFieldsValue({ assignee: record.assignee });
              }}
            >
              {t('eq.assign')}
            </Button>
          );
        }
        if (record.status === 'ASSIGNED') {
          return (
            <Button
              type="link"
              size="small"
              onClick={() => {
                setAction({ type: 'start', order: record });
                actionForm.resetFields();
              }}
            >
              {t('eq.start')}
            </Button>
          );
        }
        if (record.status === 'REPAIRING') {
          return (
            <Button
              type="link"
              size="small"
              onClick={() => {
                setAction({ type: 'verify', order: record });
                actionForm.setFieldsValue({ verifiedBy: record.assignee });
              }}
            >
              {t('eq.verify')}
            </Button>
          );
        }
        if (record.status === 'VERIFIED') {
          return (
            <Popconfirm
              title={t('eq.confirmClose')}
              okText={t('eq.close')}
              cancelText={t('common.cancel')}
              onConfirm={() => void closeMesRepair(record.id, {}).then(() => load())}
            >
              <Button type="link" size="small">
                {t('eq.close')}
              </Button>
            </Popconfirm>
          );
        }
        return '-';
      },
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Button onClick={() => void load()}>{t('common.refresh')}</Button>
        {canRepair && (
          <Button
            type="primary"
            onClick={() => {
              createForm.resetFields();
              setCreateOpen(true);
            }}
          >
            {t('eq.newRepair')}
          </Button>
        )}
      </Space>
      <Table<MesRepairOrder>
        rowKey="id"
        size="small"
        loading={loading}
        columns={columns}
        dataSource={rows}
        pagination={{ pageSize: 10, showSizeChanger: true }}
      />

      <Modal
        title={t('eq.newRepair')}
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        onOk={() => void submitCreate()}
        destroyOnHidden
      >
        <Form form={createForm} layout="vertical" initialValues={{ severity: 'MAJOR' }}>
          <Form.Item
            name="equipmentId"
            label={t('common.equipment')}
            rules={[{ required: true, message: t('eq.equipmentRequired') }]}
          >
            <Select showSearch optionFilterProp="label" options={equipmentOptions(equipment)} />
          </Form.Item>
          <Form.Item
            name="faultDesc"
            label={t('eq.faultDesc')}
            rules={[{ required: true, message: t('eq.faultRequired') }]}
          >
            <Input.TextArea rows={2} />
          </Form.Item>
          <Form.Item name="severity" label={t('eq.severityField')}>
            <Select
              options={[
                { value: 'MINOR', label: t('eq.severity.MINOR') },
                { value: 'MAJOR', label: t('eq.severity.MAJOR') },
                { value: 'CRITICAL', label: t('eq.severity.CRITICAL') },
              ]}
            />
          </Form.Item>
          <Form.Item name="reportedBy" label={t('eq.reportedBy')}>
            <Input />
          </Form.Item>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={2} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={action ? `${t(actionLabelKeys[action.type])}：${action.order.repairNo}` : ''}
        open={action !== null}
        onCancel={() => setAction(null)}
        onOk={() => void submitAction()}
        destroyOnHidden
      >
        <Form form={actionForm} layout="vertical">
          {action?.type === 'assign' && (
            <Form.Item
              name="assignee"
              label={t('eq.repairPerson')}
              rules={[{ required: true, message: t('eq.repairPersonRequired') }]}
            >
              <Input />
            </Form.Item>
          )}
          {action?.type === 'verify' && (
            <>
              <Form.Item name="repairDesc" label={t('eq.repairDesc')}>
                <Input.TextArea rows={2} />
              </Form.Item>
              <Form.Item
                name="verifiedBy"
                label={t('eq.verifiedBy')}
                rules={[{ required: true, message: t('eq.verifiedByRequired') }]}
              >
                <Input />
              </Form.Item>
              <Form.Item
                name="verifyConclusion"
                label={t('eq.verifyConclusion')}
                rules={[{ required: true, message: t('eq.verifyConclusionRequired') }]}
              >
                <Input.TextArea rows={2} />
              </Form.Item>
            </>
          )}
          {action?.type === 'close' && (
            <Form.Item name="remark" label={t('eq.closeRemark')}>
              <Input.TextArea rows={2} />
            </Form.Item>
          )}
        </Form>
      </Modal>
    </Space>
  );
}

/** 备件主档、库存、流水 */
function SparePanel() {
  const { t } = useI18n();
  const [parts, setParts] = useState<MesSparePart[]>([]);
  const [stocks, setStocks] = useState<MesSparePartStock[]>([]);
  const [movements, setMovements] = useState<MesSparePartMovement[]>([]);
  const [loading, setLoading] = useState(false);
  const [partOpen, setPartOpen] = useState(false);
  const [stockOpen, setStockOpen] = useState<'in' | 'out' | null>(null);
  const [partForm] = Form.useForm();
  const [stockForm] = Form.useForm();
  const canManage = hasPermission('sys:mes:equipment:spare-part');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [partPage, stockPage, movementPage] = await Promise.all([
        pageMesSpareParts(),
        pageMesSparePartStocks(),
        pageMesSparePartMovements(),
      ]);
      setParts(partPage.records);
      setStocks(stockPage.records);
      setMovements(movementPage.records);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const submitPart = async () => {
    const values = await partForm.validateFields();
    await saveMesSparePart(values);
    message.success(t('eq.partSaved'));
    setPartOpen(false);
    partForm.resetFields();
    await load();
  };

  const submitStock = async () => {
    if (!stockOpen) {
      return;
    }
    const values = await stockForm.validateFields();
    if (stockOpen === 'in') {
      await stockInMesSparePart(values);
      message.success(t('eq.stockInOk'));
    } else {
      await stockOutMesSparePart(values);
      message.success(t('eq.stockOutOk'));
    }
    setStockOpen(null);
    stockForm.resetFields();
    await load();
  };

  const partColumns: TableProps<MesSparePart>['columns'] = [
    { title: t('eq.partCode'), dataIndex: 'partCode', key: 'partCode', width: 140 },
    { title: t('common.name'), dataIndex: 'partName', key: 'partName', width: 160 },
    { title: t('eq.spec'), dataIndex: 'spec', key: 'spec' },
    { title: t('eq.uom'), dataIndex: 'uom', key: 'uom', width: 80 },
    { title: t('eq.safetyStock'), dataIndex: 'safetyStock', key: 'safetyStock', width: 110 },
  ];

  const stockColumns: TableProps<MesSparePartStock>['columns'] = [
    { title: t('eq.partCode'), dataIndex: 'partCode', key: 'partCode', width: 140 },
    { title: t('eq.warehouse'), dataIndex: 'warehouseCode', key: 'warehouseCode', width: 120 },
    { title: t('eq.stockQty'), dataIndex: 'quantity', key: 'quantity', width: 120 },
    {
      title: t('common.updateTime'),
      dataIndex: 'updateTime',
      key: 'updateTime',
      width: 160,
      render: (value) => formatTime(value as string | undefined),
    },
  ];

  const movementColumns: TableProps<MesSparePartMovement>['columns'] = [
    { title: t('eq.movementNo'), dataIndex: 'movementNo', key: 'movementNo', width: 170 },
    { title: t('eq.partCode'), dataIndex: 'partCode', key: 'partCode', width: 140 },
    { title: t('common.type'), dataIndex: 'movementType', key: 'movementType', width: 100 },
    { title: t('common.quantity'), dataIndex: 'quantity', key: 'quantity', width: 100 },
    { title: t('eq.beforeQty'), dataIndex: 'beforeQuantity', key: 'beforeQuantity', width: 100 },
    { title: t('eq.afterQty'), dataIndex: 'afterQuantity', key: 'afterQuantity', width: 100 },
    { title: t('eq.operator'), dataIndex: 'operator', key: 'operator', width: 100 },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Button onClick={() => void load()}>{t('common.refresh')}</Button>
        {canManage && (
          <>
            <Button
              type="primary"
              onClick={() => {
                partForm.resetFields();
                setPartOpen(true);
              }}
            >
              {t('eq.newPart')}
            </Button>
            <Button
              onClick={() => {
                stockForm.resetFields();
                stockForm.setFieldsValue({ warehouseCode: 'DEFAULT' });
                setStockOpen('in');
              }}
            >
              {t('eq.inbound')}
            </Button>
            <Button
              onClick={() => {
                stockForm.resetFields();
                stockForm.setFieldsValue({ warehouseCode: 'DEFAULT' });
                setStockOpen('out');
              }}
            >
              {t('eq.issue')}
            </Button>
          </>
        )}
      </Space>
      <Card title={t('eq.partCard')} size="small" loading={loading}>
        <Table<MesSparePart>
          rowKey="id"
          size="small"
          columns={partColumns}
          dataSource={parts}
          pagination={{ pageSize: 5, showSizeChanger: true }}
        />
      </Card>
      <Card title={t('eq.stockCard')} size="small" loading={loading}>
        <Table<MesSparePartStock>
          rowKey="id"
          size="small"
          columns={stockColumns}
          dataSource={stocks}
          pagination={{ pageSize: 5, showSizeChanger: true }}
        />
      </Card>
      <Card title={t('eq.movementCard')} size="small" loading={loading}>
        <Table<MesSparePartMovement>
          rowKey="movementNo"
          size="small"
          columns={movementColumns}
          dataSource={movements}
          pagination={{ pageSize: 5, showSizeChanger: true }}
        />
      </Card>

      <Modal
        title={t('eq.newPart')}
        open={partOpen}
        onCancel={() => setPartOpen(false)}
        onOk={() => void submitPart()}
        destroyOnHidden
      >
        <Form
          form={partForm}
          layout="vertical"
          initialValues={{ status: 'ENABLED', uom: tt('eq.uomPiece') }}
        >
          <Form.Item
            name="partCode"
            label={t('eq.partCode')}
            rules={[{ required: true, message: t('eq.partCodeRequired') }]}
          >
            <Input />
          </Form.Item>
          <Form.Item
            name="partName"
            label={t('common.name')}
            rules={[{ required: true, message: t('eq.plainNameRequired') }]}
          >
            <Input />
          </Form.Item>
          <Form.Item name="spec" label={t('eq.spec')}>
            <Input />
          </Form.Item>
          <Form.Item name="uom" label={t('eq.uom')}>
            <Input />
          </Form.Item>
          <Form.Item name="safetyStock" label={t('eq.safetyStock')}>
            <InputNumber min={0} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="status" label={t('common.status')}>
            <Select
              options={[
                { value: 'ENABLED', label: t('mdata.enabled') },
                { value: 'DISABLED', label: t('mdata.disabled') },
              ]}
            />
          </Form.Item>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={2} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={stockOpen === 'in' ? t('eq.stockInTitle') : t('eq.stockOutTitle')}
        open={stockOpen !== null}
        onCancel={() => setStockOpen(null)}
        onOk={() => void submitStock()}
        destroyOnHidden
      >
        <Form form={stockForm} layout="vertical" initialValues={{ warehouseCode: 'DEFAULT' }}>
          <Form.Item
            name="partCode"
            label={t('eq.partCode')}
            rules={[{ required: true, message: t('eq.partCodeRequired') }]}
          >
            <Select
              showSearch
              optionFilterProp="label"
              options={parts.map((item) => ({
                value: item.partCode,
                label: `${item.partCode} ${item.partName}`,
              }))}
            />
          </Form.Item>
          <Form.Item name="warehouseCode" label={t('eq.warehouse')}>
            <Input />
          </Form.Item>
          <Form.Item
            name="quantity"
            label={t('common.quantity')}
            rules={[{ required: true, message: t('eq.qtyRequired') }]}
          >
            <InputNumber min={0.001} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="refNo" label={t('eq.refNo')}>
            <Input />
          </Form.Item>
          <Form.Item name="operator" label={t('eq.operator')}>
            <Input />
          </Form.Item>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={2} />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}

/** OEE 计算与快照 */
function OeePanel({ equipment }: { equipment: MesEquipment[] }) {
  const { t } = useI18n();
  const [rows, setRows] = useState<MesOeeSnapshot[]>([]);
  const [loading, setLoading] = useState(false);
  const [form] = Form.useForm<{
    equipmentId: string;
    shiftDate: Dayjs;
    shiftCode: string;
    plannedMinutes: number;
    plannedDowntimeMinutes?: number;
    runMinutes: number;
    downtimeMinutes?: number;
    totalCount: number;
    goodCount: number;
    idealCycleSeconds: number;
  }>();
  const canCompute = hasPermission('sys:mes:equipment:oee');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRows((await pageMesOee()).records);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const submit = async () => {
    const values = await form.validateFields();
    await computeMesOee({
      ...values,
      shiftDate: values.shiftDate.format('YYYY-MM-DD'),
    });
    message.success(t('eq.oeeComputed'));
    await load();
  };

  const columns: TableProps<MesOeeSnapshot>['columns'] = [
    { title: t('eq.snapshotNo'), dataIndex: 'snapshotNo', key: 'snapshotNo', width: 170 },
    { title: t('eq.equipmentCode'), dataIndex: 'equipmentCode', key: 'equipmentCode', width: 140 },
    { title: t('eq.shiftDate'), dataIndex: 'shiftDate', key: 'shiftDate', width: 110 },
    { title: t('eq.shiftCode'), dataIndex: 'shiftCode', key: 'shiftCode', width: 80 },
    {
      title: t('eq.availability'),
      dataIndex: 'availability',
      key: 'availability',
      width: 100,
      render: (value) => formatRate(value as number | string | undefined),
    },
    {
      title: t('eq.performance'),
      dataIndex: 'performance',
      key: 'performance',
      width: 100,
      render: (value) => formatRate(value as number | string | undefined),
    },
    {
      title: t('eq.quality'),
      dataIndex: 'quality',
      key: 'quality',
      width: 100,
      render: (value) => formatRate(value as number | string | undefined),
    },
    {
      title: 'OEE',
      dataIndex: 'oee',
      key: 'oee',
      width: 100,
      render: (value) => (
        <Tag color="green">{formatRate(value as number | string | undefined)}</Tag>
      ),
    },
    {
      title: t('eq.computedAt'),
      dataIndex: 'computedAt',
      key: 'computedAt',
      width: 160,
      render: (value) => formatTime(value as string | undefined),
    },
  ];

  const latest = rows[0];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Card title={t('eq.oeeCalc')} size="small">
        <Form
          form={form}
          layout="inline"
          initialValues={{
            shiftDate: dayjs(),
            shiftCode: 'DAY',
            plannedMinutes: 480,
            plannedDowntimeMinutes: 0,
            runMinutes: 420,
            totalCount: 400,
            goodCount: 380,
            idealCycleSeconds: 60,
          }}
          onFinish={() => void submit()}
        >
          <Form.Item
            name="equipmentId"
            label={t('common.equipment')}
            rules={[{ required: true, message: t('eq.equipmentRequired') }]}
          >
            <Select
              showSearch
              optionFilterProp="label"
              style={{ width: 200 }}
              options={equipmentOptions(equipment)}
            />
          </Form.Item>
          <Form.Item
            name="shiftDate"
            label={t('common.date')}
            rules={[{ required: true, message: t('eq.dateRequired') }]}
          >
            <DatePicker />
          </Form.Item>
          <Form.Item
            name="shiftCode"
            label={t('common.shift')}
            rules={[{ required: true, message: t('eq.shiftRequired') }]}
          >
            <Input style={{ width: 90 }} />
          </Form.Item>
          <Form.Item
            name="plannedMinutes"
            label={t('eq.plannedMinutes')}
            rules={[{ required: true, message: t('eq.plannedMinutesRequired') }]}
          >
            <InputNumber min={1} style={{ width: 110 }} />
          </Form.Item>
          <Form.Item name="plannedDowntimeMinutes" label={t('eq.plannedDowntime')}>
            <InputNumber min={0} style={{ width: 110 }} />
          </Form.Item>
          <Form.Item
            name="runMinutes"
            label={t('eq.runMinutes')}
            rules={[{ required: true, message: t('eq.runMinutesRequired') }]}
          >
            <InputNumber min={0} style={{ width: 110 }} />
          </Form.Item>
          <Form.Item name="downtimeMinutes" label={t('eq.downtimeMinutes')}>
            <InputNumber min={0} style={{ width: 110 }} />
          </Form.Item>
          <Form.Item
            name="totalCount"
            label={t('eq.totalCount')}
            rules={[{ required: true, message: t('eq.totalCountRequired') }]}
          >
            <InputNumber min={0} style={{ width: 110 }} />
          </Form.Item>
          <Form.Item
            name="goodCount"
            label={t('eq.goodCount')}
            rules={[{ required: true, message: t('eq.goodCountRequired') }]}
          >
            <InputNumber min={0} style={{ width: 110 }} />
          </Form.Item>
          <Form.Item
            name="idealCycleSeconds"
            label={t('eq.idealCycle')}
            rules={[{ required: true, message: t('eq.idealCycleRequired') }]}
          >
            <InputNumber min={0.001} style={{ width: 120 }} />
          </Form.Item>
          <Form.Item>
            <Button type="primary" htmlType="submit" disabled={!canCompute}>
              {t('eq.compute')}
            </Button>
          </Form.Item>
        </Form>
      </Card>
      {latest && (
        <Card size="small">
          <Row gutter={16}>
            <Col span={6}>
              <Statistic
                title={t('eq.availabilityOf', { code: latest.equipmentCode })}
                value={formatRate(latest.availability)}
              />
            </Col>
            <Col span={6}>
              <Statistic title={t('eq.performance')} value={formatRate(latest.performance)} />
            </Col>
            <Col span={6}>
              <Statistic title={t('eq.quality')} value={formatRate(latest.quality)} />
            </Col>
            <Col span={6}>
              <Statistic title="OEE" value={formatRate(latest.oee)} />
            </Col>
          </Row>
        </Card>
      )}
      <Table<MesOeeSnapshot>
        rowKey="id"
        size="small"
        loading={loading}
        columns={columns}
        dataSource={rows}
        pagination={{ pageSize: 10, showSizeChanger: true }}
      />
    </Space>
  );
}

/** 设备页 */
export default function EquipmentPage({ initialTab = 'ledger' }: { initialTab?: EquipmentTab }) {
  const { t } = useI18n();
  const [tab, setTab] = useState<EquipmentTab>(initialTab);
  const [equipment, setEquipment] = useState<MesEquipment[]>([]);

  const loadEquipment = useCallback(async () => {
    const page = await pageMesEquipments();
    setEquipment(page.records);
  }, []);

  useEffect(() => {
    void loadEquipment();
  }, [loadEquipment]);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const items: TabsProps['items'] = [
    {
      key: 'ledger',
      label: t('eq.tab.ledger'),
      children: <LedgerPanel onChanged={loadEquipment} />,
    },
    { key: 'status', label: t('eq.tab.status'), children: <StatusPanel equipment={equipment} /> },
    {
      key: 'maintenance',
      label: t('eq.tab.maintenance'),
      children: <MaintenancePanel equipment={equipment} />,
    },
    { key: 'repair', label: t('eq.tab.repair'), children: <RepairPanel equipment={equipment} /> },
    { key: 'spare', label: t('eq.tab.spare'), children: <SparePanel /> },
    { key: 'oee', label: t('eq.tab.oee'), children: <OeePanel equipment={equipment} /> },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Typography.Title level={5} style={{ margin: 0 }}>
        {t('eq.title')}
      </Typography.Title>
      <Tabs
        activeKey={tab}
        onChange={(key) => setTab(key as EquipmentTab)}
        items={items}
        destroyInactiveTabPane
      />
    </Space>
  );
}
