// MES 采集页：采集设备 / 采集点 / 样本 / 看板 / 归档
import { useCallback, useEffect, useState } from 'react';
import {
  Button,
  Col,
  Descriptions,
  Form,
  Input,
  InputNumber,
  Modal,
  Row,
  Select,
  Space,
  Table,
  Tabs,
  Tag,
  Typography,
  message,
} from 'antd';
import type { TableProps, TabsProps } from 'antd';
import {
  fetchMesCollectBoardData,
  heartbeatMesCollectDevice,
  pageMesArchivePolicies,
  pageMesCollectBoards,
  pageMesCollectDevices,
  pageMesCollectPoints,
  pageMesMetricSamples,
  pageMesEquipments,
  runMesArchivePolicy,
  saveMesArchivePolicy,
  saveMesCollectBoard,
  saveMesCollectDevice,
  saveMesCollectPoint,
  type MesArchivePolicy,
  type MesCollectBoard,
  type MesCollectBoardData,
  type MesCollectDevice,
  type MesCollectPoint,
  type MesEquipment,
  type MesMetricSample,
} from '../api/mes';
import { hasPermission } from '../utils/permission';
import { useI18n } from '../i18n';

/** 采集页签 */
export type CollectTab = 'device' | 'point' | 'sample' | 'board' | 'archive';

/** 时间展示：ISO 转 `YYYY-MM-DD HH:mm` */
function formatTime(value?: string): string {
  return value ? String(value).replace('T', ' ').slice(0, 16) : '-';
}

/** 采集设备 */
function DevicePanel() {
  const { t } = useI18n();
  const [rows, setRows] = useState<MesCollectDevice[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<MesCollectDevice | null>(null);
  const [form] = Form.useForm();
  const canManage = hasPermission('sys:mes:collect:manage');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRows((await pageMesCollectDevices()).records);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const submit = async () => {
    const values = await form.validateFields();
    await saveMesCollectDevice({ ...values, id: editing?.id });
    message.success(t('cl.device.saved'));
    setOpen(false);
    await load();
  };

  const heartbeat = async (record: MesCollectDevice) => {
    await heartbeatMesCollectDevice(record.deviceCode);
    message.success(t('cl.device.heartbeatSent', { code: record.deviceCode }));
    await load();
  };

  const columns: TableProps<MesCollectDevice>['columns'] = [
    { title: t('cl.device.code'), dataIndex: 'deviceCode', key: 'deviceCode', width: 150 },
    { title: t('common.name'), dataIndex: 'deviceName', key: 'deviceName', width: 160 },
    { title: t('common.type'), dataIndex: 'deviceType', key: 'deviceType', width: 110 },
    { title: t('cl.protocol'), dataIndex: 'protocol', key: 'protocol', width: 90 },
    { title: t('cl.ip'), dataIndex: 'ipAddress', key: 'ipAddress', width: 130 },
    { title: t('common.line'), dataIndex: 'lineCode', key: 'lineCode', width: 110 },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (value: string) => (
        <Tag color={value === 'ONLINE' ? 'green' : value === 'DISABLED' ? 'default' : 'orange'}>
          {value === 'ONLINE'
            ? t('cl.online')
            : value === 'DISABLED'
              ? t('cl.disabled')
              : t('cl.offline')}
        </Tag>
      ),
    },
    {
      title: t('cl.device.lastHeartbeat'),
      dataIndex: 'lastHeartbeatAt',
      key: 'lastHeartbeatAt',
      width: 160,
      render: (value) => formatTime(value as string | undefined),
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 140,
      render: (_, record) => (
        <Space size="small">
          {canManage && (
            <>
              <Button
                type="link"
                size="small"
                onClick={() => {
                  setEditing(record);
                  form.setFieldsValue(record);
                  setOpen(true);
                }}
              >
                {t('common.edit')}
              </Button>
              <Button type="link" size="small" onClick={() => void heartbeat(record)}>
                {t('cl.device.heartbeat')}
              </Button>
            </>
          )}
        </Space>
      ),
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Button onClick={() => void load()}>{t('common.refresh')}</Button>
        {canManage && (
          <Button
            type="primary"
            onClick={() => {
              setEditing(null);
              form.resetFields();
              setOpen(true);
            }}
          >
            {t('cl.device.create')}
          </Button>
        )}
      </Space>
      <Table<MesCollectDevice>
        rowKey="id"
        size="small"
        loading={loading}
        columns={columns}
        dataSource={rows}
        pagination={{ pageSize: 10, showSizeChanger: true }}
      />

      <Modal
        title={editing ? t('cl.device.edit') : t('cl.device.create')}
        open={open}
        onCancel={() => setOpen(false)}
        onOk={() => void submit()}
        destroyOnHidden
      >
        <Form
          form={form}
          layout="vertical"
          initialValues={{ deviceType: 'GATEWAY', protocol: 'REST', status: 'OFFLINE' }}
        >
          <Form.Item
            name="deviceCode"
            label={t('cl.device.code')}
            rules={[{ required: true, message: t('cl.device.codeRequired') }]}
          >
            <Input />
          </Form.Item>
          <Form.Item
            name="deviceName"
            label={t('common.name')}
            rules={[{ required: true, message: t('cl.nameRequired') }]}
          >
            <Input />
          </Form.Item>
          <Form.Item name="deviceType" label={t('cl.device.type')}>
            <Select
              options={[
                { value: 'GATEWAY', label: t('cl.deviceType.GATEWAY') },
                { value: 'PLC', label: 'PLC' },
                { value: 'SCADA', label: 'SCADA' },
              ]}
            />
          </Form.Item>
          <Form.Item name="protocol" label={t('cl.protocol')}>
            <Select
              options={[
                { value: 'REST', label: 'REST' },
                { value: 'OPC_UA', label: 'OPC UA' },
                { value: 'MQTT', label: 'MQTT' },
                { value: 'MODBUS', label: 'Modbus' },
              ]}
            />
          </Form.Item>
          <Form.Item name="ipAddress" label={t('cl.ip')}>
            <Input />
          </Form.Item>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="lineId" label={t('cl.lineId')}>
                <Input />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="lineCode" label={t('cl.lineCode')}>
                <Input />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item name="status" label={t('common.status')}>
            <Select
              options={[
                { value: 'ONLINE', label: t('cl.online') },
                { value: 'OFFLINE', label: t('cl.offline') },
                { value: 'DISABLED', label: t('cl.disabled') },
              ]}
            />
          </Form.Item>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={2} />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}

/** 采集点 */
function PointPanel({
  devices,
  equipment,
}: {
  devices: MesCollectDevice[];
  equipment: MesEquipment[];
}) {
  const { t } = useI18n();
  const [rows, setRows] = useState<MesCollectPoint[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<MesCollectPoint | null>(null);
  const [form] = Form.useForm();
  const canManage = hasPermission('sys:mes:collect:manage');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRows((await pageMesCollectPoints()).records);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const submit = async () => {
    const values = await form.validateFields();
    await saveMesCollectPoint({ ...values, id: editing?.id });
    message.success(t('cl.point.saved'));
    setOpen(false);
    await load();
  };

  const columns: TableProps<MesCollectPoint>['columns'] = [
    { title: t('cl.point.code'), dataIndex: 'pointCode', key: 'pointCode', width: 150 },
    { title: t('common.name'), dataIndex: 'pointName', key: 'pointName', width: 160 },
    { title: t('cl.point.device'), dataIndex: 'deviceCode', key: 'deviceCode', width: 140 },
    { title: t('cl.equipmentCode'), dataIndex: 'equipmentCode', key: 'equipmentCode', width: 140 },
    { title: t('cl.metricType'), dataIndex: 'metricType', key: 'metricType', width: 110 },
    { title: t('cl.unit'), dataIndex: 'unit', key: 'unit', width: 80 },
    {
      title: t('cl.collectInterval'),
      dataIndex: 'collectIntervalSeconds',
      key: 'collectIntervalSeconds',
      width: 120,
    },
    {
      title: t('cl.enabledField'),
      dataIndex: 'enabled',
      key: 'enabled',
      width: 80,
      render: (value: number) =>
        value === 1 ? <Tag color="green">{t('cl.enabled')}</Tag> : <Tag>{t('cl.disabled')}</Tag>,
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 90,
      render: (_, record) =>
        canManage ? (
          <Button
            type="link"
            size="small"
            onClick={() => {
              setEditing(record);
              form.setFieldsValue(record);
              setOpen(true);
            }}
          >
            {t('common.edit')}
          </Button>
        ) : (
          '-'
        ),
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Button onClick={() => void load()}>{t('common.refresh')}</Button>
        {canManage && (
          <Button
            type="primary"
            onClick={() => {
              setEditing(null);
              form.resetFields();
              setOpen(true);
            }}
          >
            {t('cl.point.create')}
          </Button>
        )}
      </Space>
      <Table<MesCollectPoint>
        rowKey="id"
        size="small"
        loading={loading}
        columns={columns}
        dataSource={rows}
        pagination={{ pageSize: 10, showSizeChanger: true }}
      />

      <Modal
        title={editing ? t('cl.point.edit') : t('cl.point.create')}
        open={open}
        onCancel={() => setOpen(false)}
        onOk={() => void submit()}
        destroyOnHidden
      >
        <Form
          form={form}
          layout="vertical"
          initialValues={{ metricType: 'METRIC', collectIntervalSeconds: 60, enabled: 1 }}
        >
          <Form.Item
            name="pointCode"
            label={t('cl.point.code')}
            rules={[{ required: true, message: t('cl.point.codeRequired') }]}
          >
            <Input />
          </Form.Item>
          <Form.Item
            name="pointName"
            label={t('common.name')}
            rules={[{ required: true, message: t('cl.nameRequired') }]}
          >
            <Input />
          </Form.Item>
          <Form.Item name="deviceId" label={t('cl.point.device')}>
            <Select
              allowClear
              showSearch
              optionFilterProp="label"
              options={devices.map((item) => ({
                value: item.id,
                label: `${item.deviceCode} ${item.deviceName}`,
              }))}
            />
          </Form.Item>
          <Form.Item name="deviceCode" label={t('cl.point.deviceCode')}>
            <Input />
          </Form.Item>
          <Form.Item name="equipmentId" label={t('cl.relatedEquipment')}>
            <Select
              allowClear
              showSearch
              optionFilterProp="label"
              options={equipment.map((item) => ({
                value: item.id,
                label: `${item.equipmentCode} ${item.equipmentName}`,
              }))}
            />
          </Form.Item>
          <Form.Item name="operationCode" label={t('cl.operationCode')}>
            <Input />
          </Form.Item>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="metricType" label={t('cl.metricType')}>
                <Select
                  options={[
                    { value: 'METRIC', label: t('cl.metric.METRIC') },
                    { value: 'COUNTER', label: t('cl.metric.COUNTER') },
                    { value: 'STATUS', label: t('cl.metric.STATUS') },
                  ]}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="unit" label={t('cl.unit')}>
                <Input />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item name="collectIntervalSeconds" label={t('cl.collectIntervalFull')}>
            <InputNumber min={1} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="enabled" label={t('cl.enabledField')}>
            <Select
              options={[
                { value: 1, label: t('cl.enabled') },
                { value: 0, label: t('cl.disabled') },
              ]}
            />
          </Form.Item>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={2} />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}

/** 采集样本 */
function SamplePanel({ points }: { points: MesCollectPoint[] }) {
  const { t } = useI18n();
  const [rows, setRows] = useState<MesMetricSample[]>([]);
  const [loading, setLoading] = useState(false);
  const [pointCode, setPointCode] = useState<string | undefined>(undefined);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRows((await pageMesMetricSamples({ pointCode })).records);
    } finally {
      setLoading(false);
    }
  }, [pointCode]);

  useEffect(() => {
    void load();
  }, [load]);

  const columns: TableProps<MesMetricSample>['columns'] = [
    { title: t('cl.pointShort'), dataIndex: 'pointCode', key: 'pointCode', width: 150 },
    { title: t('cl.equipmentCode'), dataIndex: 'equipmentCode', key: 'equipmentCode', width: 140 },
    { title: t('cl.value'), dataIndex: 'metricValue', key: 'metricValue', width: 120 },
    { title: t('cl.unit'), dataIndex: 'unit', key: 'unit', width: 80 },
    {
      title: t('cl.sampledAt'),
      dataIndex: 'sampledAt',
      key: 'sampledAt',
      width: 170,
      render: (value) => formatTime(value as string | undefined),
    },
    { title: t('cl.seq'), dataIndex: 'seq', key: 'seq', width: 80 },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Select
          allowClear
          showSearch
          optionFilterProp="label"
          placeholder={t('cl.pointShort')}
          style={{ width: 220 }}
          value={pointCode}
          options={points.map((item) => ({
            value: item.pointCode,
            label: `${item.pointCode} ${item.pointName}`,
          }))}
          onChange={(value) => setPointCode(value)}
        />
        <Button onClick={() => void load()}>{t('common.search')}</Button>
      </Space>
      <Table<MesMetricSample>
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

/** 看板配置与实时数据 */
function BoardPanel() {
  const { t } = useI18n();
  const [rows, setRows] = useState<MesCollectBoard[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<MesCollectBoard | null>(null);
  const [boardData, setBoardData] = useState<MesCollectBoardData | null>(null);
  const [form] = Form.useForm();
  const canManage = hasPermission('sys:mes:collect:manage');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRows((await pageMesCollectBoards()).records);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const submit = async () => {
    const values = await form.validateFields();
    await saveMesCollectBoard({ ...values, id: editing?.id });
    message.success(t('cl.board.saved'));
    setOpen(false);
    await load();
  };

  const renderData = async (record: MesCollectBoard) => {
    setBoardData(await fetchMesCollectBoardData(record.boardCode));
  };

  const columns: TableProps<MesCollectBoard>['columns'] = [
    { title: t('cl.board.code'), dataIndex: 'boardCode', key: 'boardCode', width: 150 },
    { title: t('common.name'), dataIndex: 'boardName', key: 'boardName', width: 160 },
    { title: t('common.line'), dataIndex: 'lineCode', key: 'lineCode', width: 110 },
    { title: t('cl.metric'), dataIndex: 'metricCodes', key: 'metricCodes' },
    {
      title: t('cl.refreshSeconds'),
      dataIndex: 'refreshSeconds',
      key: 'refreshSeconds',
      width: 100,
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 170,
      render: (_, record) => (
        <Space size="small">
          {canManage && (
            <Button
              type="link"
              size="small"
              onClick={() => {
                setEditing(record);
                form.setFieldsValue(record);
                setOpen(true);
              }}
            >
              {t('common.edit')}
            </Button>
          )}
          <Button type="link" size="small" onClick={() => void renderData(record)}>
            {t('cl.realtime')}
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Button onClick={() => void load()}>{t('common.refresh')}</Button>
        {canManage && (
          <Button
            type="primary"
            onClick={() => {
              setEditing(null);
              form.resetFields();
              setOpen(true);
            }}
          >
            {t('cl.board.create')}
          </Button>
        )}
      </Space>
      <Table<MesCollectBoard>
        rowKey="id"
        size="small"
        loading={loading}
        columns={columns}
        dataSource={rows}
        pagination={{ pageSize: 10, showSizeChanger: true }}
      />

      <Modal
        title={editing ? t('cl.board.edit') : t('cl.board.create')}
        open={open}
        onCancel={() => setOpen(false)}
        onOk={() => void submit()}
        destroyOnHidden
      >
        <Form
          form={form}
          layout="vertical"
          initialValues={{ refreshSeconds: 30, status: 'ENABLED' }}
        >
          <Form.Item
            name="boardCode"
            label={t('cl.board.code')}
            rules={[{ required: true, message: t('cl.board.codeRequired') }]}
          >
            <Input />
          </Form.Item>
          <Form.Item
            name="boardName"
            label={t('common.name')}
            rules={[{ required: true, message: t('cl.nameRequired') }]}
          >
            <Input />
          </Form.Item>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="lineId" label={t('cl.lineId')}>
                <Input />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="lineCode" label={t('cl.lineCode')}>
                <Input />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item name="refreshSeconds" label={t('cl.refreshIntervalFull')}>
            <InputNumber min={1} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="metricCodes" label={t('cl.metricCodes')}>
            <Input.TextArea rows={2} />
          </Form.Item>
          <Form.Item name="layout" label={t('cl.layout')}>
            <Input placeholder="GRID / LIST" />
          </Form.Item>
          <Form.Item name="status" label={t('common.status')}>
            <Select
              options={[
                { value: 'ENABLED', label: t('cl.enabled') },
                { value: 'DISABLED', label: t('cl.disabled') },
              ]}
            />
          </Form.Item>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={2} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={t('cl.realtimeTitle', { code: boardData?.board.boardCode ?? '' })}
        open={boardData !== null}
        onCancel={() => setBoardData(null)}
        footer={null}
        destroyOnHidden
        width={720}
      >
        {boardData && (
          <>
            <Descriptions size="small" column={2} bordered style={{ marginBottom: 12 }}>
              <Descriptions.Item label={t('cl.board')}>
                {boardData.board.boardName}
              </Descriptions.Item>
              <Descriptions.Item label={t('cl.refreshInterval')}>
                {t('cl.seconds', { count: boardData.board.refreshSeconds ?? 0 })}
              </Descriptions.Item>
              <Descriptions.Item label={t('cl.generatedAt')}>
                {formatTime(boardData.generatedAt)}
              </Descriptions.Item>
            </Descriptions>
            <Table<MesMetricSample>
              rowKey="id"
              size="small"
              columns={[
                { title: t('cl.pointShort'), dataIndex: 'pointCode', key: 'pointCode' },
                { title: t('cl.value'), dataIndex: 'metricValue', key: 'metricValue' },
                { title: t('cl.unit'), dataIndex: 'unit', key: 'unit' },
                {
                  title: t('cl.sampledAt'),
                  dataIndex: 'sampledAt',
                  key: 'sampledAt',
                  render: (value) => formatTime(value as string | undefined),
                },
              ]}
              dataSource={boardData.latestSamples}
              pagination={false}
            />
          </>
        )}
      </Modal>
    </Space>
  );
}

/** 归档策略 */
function ArchivePanel() {
  const { t } = useI18n();
  const [rows, setRows] = useState<MesArchivePolicy[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<MesArchivePolicy | null>(null);
  const [form] = Form.useForm();
  const canManage = hasPermission('sys:mes:collect:manage');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRows((await pageMesArchivePolicies()).records);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const submit = async () => {
    const values = await form.validateFields();
    await saveMesArchivePolicy({ ...values, id: editing?.id });
    message.success(t('cl.archive.saved'));
    setOpen(false);
    await load();
  };

  const run = async (record: MesArchivePolicy) => {
    const result = await runMesArchivePolicy(record.id);
    message.success(t('cl.archive.ran', { count: result.lastCandidateCount ?? 0 }));
    await load();
  };

  const columns: TableProps<MesArchivePolicy>['columns'] = [
    { title: t('cl.policyCode'), dataIndex: 'policyCode', key: 'policyCode', width: 150 },
    { title: t('cl.tableName'), dataIndex: 'tableName', key: 'tableName', width: 200 },
    { title: t('cl.retentionDays'), dataIndex: 'retentionDays', key: 'retentionDays', width: 110 },
    {
      title: t('cl.batchSize'),
      dataIndex: 'archiveBatchSize',
      key: 'archiveBatchSize',
      width: 110,
    },
    { title: t('cl.cron'), dataIndex: 'cronExpr', key: 'cronExpr', width: 150 },
    {
      title: t('cl.lastRun'),
      dataIndex: 'lastRunAt',
      key: 'lastRunAt',
      width: 160,
      render: (value) => formatTime(value as string | undefined),
    },
    {
      title: t('cl.candidateCount'),
      dataIndex: 'lastCandidateCount',
      key: 'lastCandidateCount',
      width: 90,
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 150,
      render: (_, record) => (
        <Space size="small">
          {canManage && (
            <Button
              type="link"
              size="small"
              onClick={() => {
                setEditing(record);
                form.setFieldsValue(record);
                setOpen(true);
              }}
            >
              {t('common.edit')}
            </Button>
          )}
          <Button type="link" size="small" onClick={() => void run(record)}>
            {t('cl.run')}
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Button onClick={() => void load()}>{t('common.refresh')}</Button>
        {canManage && (
          <Button
            type="primary"
            onClick={() => {
              setEditing(null);
              form.resetFields();
              setOpen(true);
            }}
          >
            {t('cl.archive.create')}
          </Button>
        )}
      </Space>
      <Table<MesArchivePolicy>
        rowKey="id"
        size="small"
        loading={loading}
        columns={columns}
        dataSource={rows}
        pagination={{ pageSize: 10, showSizeChanger: true }}
      />

      <Modal
        title={editing ? t('cl.archive.edit') : t('cl.archive.create')}
        open={open}
        onCancel={() => setOpen(false)}
        onOk={() => void submit()}
        destroyOnHidden
      >
        <Form
          form={form}
          layout="vertical"
          initialValues={{
            tableName: 'mes_cl_metric_sample',
            retentionDays: 365,
            archiveBatchSize: 1000,
            cronExpr: '0 0 2 * * ?',
            status: 'ENABLED',
          }}
        >
          <Form.Item
            name="policyCode"
            label={t('cl.policyCode')}
            rules={[{ required: true, message: t('cl.policyCodeRequired') }]}
          >
            <Input />
          </Form.Item>
          <Form.Item
            name="tableName"
            label={t('cl.tableName')}
            rules={[{ required: true, message: t('cl.tableNameRequired') }]}
          >
            <Select options={[{ value: 'mes_cl_metric_sample', label: 'mes_cl_metric_sample' }]} />
          </Form.Item>
          <Form.Item
            name="retentionDays"
            label={t('cl.retentionDays')}
            rules={[{ required: true, message: t('cl.retentionRequired') }]}
          >
            <InputNumber min={1} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="archiveBatchSize" label={t('cl.batchSize')}>
            <InputNumber min={1} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="cronExpr" label={t('cl.cron')}>
            <Input />
          </Form.Item>
          <Form.Item name="status" label={t('common.status')}>
            <Select
              options={[
                { value: 'ENABLED', label: t('cl.enabled') },
                { value: 'DISABLED', label: t('cl.disabled') },
              ]}
            />
          </Form.Item>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={2} />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}

/** 采集页 */
export default function CollectPage({ initialTab = 'device' }: { initialTab?: CollectTab }) {
  const { t } = useI18n();
  const [tab, setTab] = useState<CollectTab>(initialTab);
  const [devices, setDevices] = useState<MesCollectDevice[]>([]);
  const [points, setPoints] = useState<MesCollectPoint[]>([]);
  const [equipment, setEquipment] = useState<MesEquipment[]>([]);

  const loadOptions = useCallback(async () => {
    const [devicePage, pointPage, equipmentPage] = await Promise.all([
      pageMesCollectDevices(),
      pageMesCollectPoints(),
      pageMesEquipments(),
    ]);
    setDevices(devicePage.records);
    setPoints(pointPage.records);
    setEquipment(equipmentPage.records);
  }, []);

  useEffect(() => {
    void loadOptions();
  }, [loadOptions]);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const items: TabsProps['items'] = [
    { key: 'device', label: t('cl.tab.device'), children: <DevicePanel /> },
    {
      key: 'point',
      label: t('cl.tab.point'),
      children: <PointPanel devices={devices} equipment={equipment} />,
    },
    { key: 'sample', label: t('cl.tab.sample'), children: <SamplePanel points={points} /> },
    { key: 'board', label: t('cl.tab.board'), children: <BoardPanel /> },
    { key: 'archive', label: t('cl.tab.archive'), children: <ArchivePanel /> },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Typography.Title level={5} style={{ margin: 0 }}>
        {t('cl.title')}
      </Typography.Title>
      <Tabs
        activeKey={tab}
        onChange={(key) => setTab(key as CollectTab)}
        items={items}
        destroyInactiveTabPane
      />
    </Space>
  );
}
