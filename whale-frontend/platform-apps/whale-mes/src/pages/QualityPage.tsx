// MES 车间质量页：检验计划 / 首件检验 / IPQC 巡检 / 不良品 / 处置 / 返工 / SPC / 质量看板
import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Col,
  DatePicker,
  Empty,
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
import {
  closeMesNcr,
  completeMesRework,
  createMesDisposition,
  createMesInspectionTask,
  createMesNcr,
  executeMesDisposition,
  fetchMesFirstArticleGate,
  fetchMesQualityBoard,
  fetchMesSpcChart,
  getMesInspectionPlan,
  getMesInspectionTask,
  judgeMesInspectionTask,
  listMesWorkOrders,
  pageMesDispositions,
  pageMesInspectionPlans,
  pageMesInspectionTasks,
  pageMesNcrs,
  pageMesReworks,
  pageMesSpcRules,
  pageMesSpcSamples,
  saveMesInspectionPlan,
  saveMesSpcRule,
  startMesRework,
  submitMesInspectionResults,
  submitMesSpcSample,
  type MesDisposition,
  type MesDispositionInput,
  type MesFirstArticleGate,
  type MesInspectionPlan,
  type MesInspectionPlanInput,
  type MesInspectionPlanItem,
  type MesInspectionResultInput,
  type MesInspectionTask,
  type MesInspectionTaskInput,
  type MesInspectionType,
  type MesNcr,
  type MesNcrInput,
  type MesQualityBoard,
  type MesReworkOrder,
  type MesSpcChartPoint,
  type MesSpcRule,
  type MesSpcRuleInput,
  type MesSpcSample,
  type MesWorkOrder,
} from '../api/mes';
import { useI18n } from '../i18n';
import type { MessageKey } from '../i18n/messages';
import { hasPermission } from '../utils/permission';

/** 页签键 */
export type QualityTab =
  'plan' | 'first-article' | 'ipqc' | 'ncr' | 'disposition' | 'rework' | 'spc' | 'board';

/** 检验类型文案 */
const INSPECTION_TYPE_LABEL_KEYS: Record<string, MessageKey> = {
  FIRST_ARTICLE: 'qa.itype.firstArticle',
  IPQC: 'qa.itype.ipqc',
};

/** 检验方式文案 */
const INSPECTION_METHOD_LABEL_KEYS: Record<string, MessageKey> = {
  VISUAL: 'qa.imethod.visual',
  MEASURE: 'qa.imethod.measure',
  FUNCTION: 'qa.imethod.function',
  TEST: 'qa.imethod.test',
};

/** 检验任务状态文案 */
const TASK_STATUS_LABEL_KEYS: Record<string, MessageKey> = {
  PENDING: 'qa.tstatus.pending',
  INSPECTED: 'qa.tstatus.inspected',
  PASSED: 'qa.tstatus.passed',
  FAILED: 'qa.tstatus.failed',
  CANCELLED: 'qa.tstatus.cancelled',
};

/** 检验任务状态颜色 */
const TASK_STATUS_COLOR: Record<string, string> = {
  PENDING: 'blue',
  INSPECTED: 'gold',
  PASSED: 'green',
  FAILED: 'red',
  CANCELLED: 'default',
};

/** NCR 状态文案 */
const NCR_STATUS_LABEL_KEYS: Record<string, MessageKey> = {
  OPEN: 'qa.ncrStatus.open',
  DISPOSITION: 'qa.ncrStatus.disposition',
  REWORK: 'qa.ncrStatus.rework',
  REPAIR: 'qa.ncrStatus.repair',
  SCRAP: 'qa.ncrStatus.scrap',
  CONCESSION: 'qa.ncrStatus.concession',
  CLOSED: 'qa.ncrStatus.closed',
};

/** NCR 状态颜色 */
const NCR_STATUS_COLOR: Record<string, string> = {
  OPEN: 'red',
  DISPOSITION: 'orange',
  REWORK: 'blue',
  REPAIR: 'cyan',
  SCRAP: 'default',
  CONCESSION: 'purple',
  CLOSED: 'green',
};

/** 可关闭的 NCR 状态 */
const NCR_CLOSABLE_STATUS = ['REWORK', 'REPAIR', 'SCRAP', 'CONCESSION'];

/** 处置类型文案 */
const DISPOSITION_TYPE_LABEL_KEYS: Record<string, MessageKey> = {
  REWORK: 'qa.dtype.rework',
  REPAIR: 'qa.dtype.repair',
  SCRAP: 'qa.dtype.scrap',
  CONCESSION: 'qa.dtype.concession',
};

/** 处置状态文案 */
const DISPOSITION_STATUS_LABEL_KEYS: Record<string, MessageKey> = {
  CONFIRMED: 'qa.dstatus.confirmed',
  EXECUTED: 'qa.dstatus.executed',
  CANCELLED: 'qa.dstatus.cancelled',
};

/** 返工状态文案 */
const REWORK_STATUS_LABEL_KEYS: Record<string, MessageKey> = {
  CREATED: 'qa.rwStatus.created',
  IN_PROGRESS: 'qa.rwStatus.inProgress',
  COMPLETED: 'qa.rwStatus.completed',
  CANCELLED: 'qa.rwStatus.cancelled',
};

/** 返工状态颜色 */
const REWORK_STATUS_COLOR: Record<string, string> = {
  CREATED: 'blue',
  IN_PROGRESS: 'processing',
  COMPLETED: 'green',
  CANCELLED: 'default',
};

/** 枚举查表转文案：未收录的值原样返回（后端新增枚举时不至于显示空白） */
function labelOf(
  table: Record<string, MessageKey>,
  value: string,
  translate: (key: MessageKey) => string,
): string {
  return table[value] ? translate(table[value]) : value;
}

/** 枚举转下拉项 */
function enumOptions(
  table: Record<string, MessageKey>,
  translate: (key: MessageKey) => string,
): { value: string; label: string }[] {
  return Object.entries(table).map(([value, key]) => ({ value, label: translate(key) }));
}

/** 数量展示 */
function formatQuantity(value?: number | string): string {
  return value === undefined || value === null || value === '' ? '-' : String(value);
}

/** 时间展示 */
function formatTime(value?: string): string {
  return value ? dayjs(value).format('YYYY-MM-DD HH:mm') : '-';
}

/** 字符串数值转数字（空值 / 非法值返回 undefined） */
function toNumber(value?: number | string): number | undefined {
  if (value === undefined || value === null || value === '') {
    return undefined;
  }
  const parsed = Number(value);
  return Number.isNaN(parsed) ? undefined : parsed;
}

/** 均值 */
function average(values: number[]): number {
  return values.length === 0 ? 0 : values.reduce((sum, value) => sum + value, 0) / values.length;
}

/** 检验计划维护面板 */
function PlanPanel() {
  const [plans, setPlans] = useState<MesInspectionPlan[]>([]);
  const [loading, setLoading] = useState(false);
  const [planNo, setPlanNo] = useState<string>();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<MesInspectionPlan | null>(null);
  const [form] = Form.useForm<MesInspectionPlanInput>();
  const { t } = useI18n();
  const canEdit = hasPermission('sys:mes:quality:plan');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setPlans((await pageMesInspectionPlans({ planNo })).records);
    } finally {
      setLoading(false);
    }
  }, [planNo]);

  useEffect(() => {
    void load();
  }, [load]);

  const openForm = async (plan: MesInspectionPlan | null) => {
    setEditing(plan);
    form.resetFields();
    if (plan) {
      const detail = await getMesInspectionPlan(plan.id);
      form.setFieldsValue({
        planNo: detail.planNo,
        planName: detail.planName,
        inspectionType: detail.inspectionType,
        itemCode: detail.itemCode,
        operationCode: detail.operationCode,
        lineCode: detail.lineCode,
        sampleSize: detail.sampleSize,
        frequencyMinutes: detail.frequencyMinutes,
        autoNcr: detail.autoNcr,
        status: detail.status,
        remark: detail.remark,
        items: detail.items ?? [],
      });
    } else {
      form.setFieldsValue({
        inspectionType: 'FIRST_ARTICLE',
        sampleSize: 1,
        frequencyMinutes: 0,
        autoNcr: 1,
        status: 'ENABLED',
        items: [
          { itemNo: 1, itemName: '', inspectionMethod: 'VISUAL', criticalFlag: 0, sortNo: 1 },
        ],
      });
    }
    setOpen(true);
  };

  const submit = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) {
      return;
    }
    try {
      await saveMesInspectionPlan({
        ...values,
        id: editing?.id,
        items: (values.items ?? []).map((item, index) => ({ ...item, sortNo: index })),
      });
      message.success(t('qa.plan.saved'));
      setOpen(false);
      await load();
    } catch {
      message.error(t('qa.plan.saveFailed'));
    }
  };

  const columns: TableProps<MesInspectionPlan>['columns'] = [
    { title: t('qa.plan.col.planNo'), dataIndex: 'planNo', key: 'planNo', width: 170 },
    { title: t('qa.plan.col.planName'), dataIndex: 'planName', key: 'planName', width: 160 },
    {
      title: t('qa.plan.col.type'),
      dataIndex: 'inspectionType',
      key: 'inspectionType',
      width: 110,
      render: (value: string) => (
        <Tag color="blue">{labelOf(INSPECTION_TYPE_LABEL_KEYS, value, t)}</Tag>
      ),
    },
    { title: t('qa.plan.col.itemCode'), dataIndex: 'itemCode', key: 'itemCode', width: 130 },
    {
      title: t('qa.field.operationCode'),
      dataIndex: 'operationCode',
      key: 'operationCode',
      width: 120,
    },
    { title: t('qa.plan.col.sampleSize'), dataIndex: 'sampleSize', key: 'sampleSize', width: 90 },
    {
      title: t('qa.plan.col.frequency'),
      dataIndex: 'frequencyMinutes',
      key: 'frequencyMinutes',
      width: 120,
    },
    {
      title: t('qa.plan.col.autoNcr'),
      dataIndex: 'autoNcr',
      key: 'autoNcr',
      width: 100,
      render: (value: number) => (value === 1 ? t('common.yes') : t('common.no')),
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 90,
      render: (value: string) => (
        <Tag color={value === 'ENABLED' ? 'green' : 'default'}>
          {value === 'ENABLED' ? t('qa.enabled') : t('qa.disabled')}
        </Tag>
      ),
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 90,
      render: (_, record) =>
        canEdit ? (
          <Button type="link" size="small" onClick={() => void openForm(record)}>
            {t('common.edit')}
          </Button>
        ) : null,
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Input.Search
          allowClear
          placeholder={t('qa.plan.col.planNo')}
          style={{ width: 220 }}
          onSearch={(value) => setPlanNo(value || undefined)}
        />
        {canEdit ? (
          <Button type="primary" onClick={() => void openForm(null)}>
            {t('qa.plan.create')}
          </Button>
        ) : null}
      </Space>
      <Table<MesInspectionPlan>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={plans}
        scroll={{ x: 1100 }}
      />
      <Modal
        open={open}
        title={editing ? t('qa.plan.editTitle') : t('qa.plan.createTitle')}
        width={1100}
        onOk={submit}
        onCancel={() => setOpen(false)}
        okText={t('common.save')}
        cancelText={t('common.cancel')}
        destroyOnClose
      >
        <Form form={form} layout="vertical">
          <Row gutter={16}>
            <Col span={8}>
              <Form.Item name="planNo" label={t('qa.plan.field.planNo')}>
                <Input maxLength={64} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                name="planName"
                label={t('qa.plan.field.planName')}
                rules={[{ required: true, message: t('qa.plan.required.planName') }]}
              >
                <Input maxLength={128} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                name="inspectionType"
                label={t('qa.plan.col.type')}
                rules={[{ required: true, message: t('qa.plan.required.type') }]}
              >
                <Select options={enumOptions(INSPECTION_TYPE_LABEL_KEYS, t)} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="itemCode" label={t('qa.plan.field.itemCode')}>
                <Input maxLength={64} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="operationCode" label={t('qa.plan.field.operationCode')}>
                <Input maxLength={64} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="lineCode" label={t('qa.plan.field.lineCode')}>
                <Input maxLength={64} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                name="sampleSize"
                label={t('qa.plan.field.sampleSize')}
                rules={[{ required: true, message: t('qa.plan.required.sampleSize') }]}
              >
                <InputNumber min={1} max={200} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="frequencyMinutes" label={t('qa.plan.field.frequency')}>
                <InputNumber min={0} max={1440} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="autoNcr" label={t('qa.plan.field.autoNcr')}>
                <Select
                  options={[
                    { value: 1, label: t('common.yes') },
                    { value: 0, label: t('common.no') },
                  ]}
                />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="status" label={t('common.status')}>
                <Select
                  options={[
                    { value: 'ENABLED', label: t('qa.enabled') },
                    { value: 'DISABLED', label: t('qa.disabled') },
                  ]}
                />
              </Form.Item>
            </Col>
            <Col span={16}>
              <Form.Item name="remark" label={t('common.remark')}>
                <Input maxLength={255} />
              </Form.Item>
            </Col>
          </Row>
          <Typography.Title level={5}>{t('qa.plan.itemsTitle')}</Typography.Title>
          <Form.List
            name="items"
            rules={[
              {
                validator: async (_, items: MesInspectionPlanItem[]) => {
                  if (!items || items.length === 0) {
                    return Promise.reject(new Error(t('qa.plan.itemsRequired')));
                  }
                  const seen = new Set<number>();
                  for (const item of items) {
                    if (seen.has(item.itemNo)) {
                      return Promise.reject(
                        new Error(t('qa.plan.itemNoDuplicated', { no: item.itemNo })),
                      );
                    }
                    seen.add(item.itemNo);
                  }
                  return Promise.resolve();
                },
              },
            ]}
          >
            {(fields, { add, remove }, { errors }) => (
              <Space direction="vertical" size="small" style={{ width: '100%' }}>
                {fields.map((field) => (
                  <Space key={field.key} wrap align="baseline">
                    <Form.Item
                      {...field}
                      name={[field.name, 'itemNo']}
                      rules={[{ required: true, message: t('qa.plan.itemNo') }]}
                    >
                      <InputNumber
                        min={1}
                        placeholder={t('qa.plan.itemNo')}
                        style={{ width: 80 }}
                      />
                    </Form.Item>
                    <Form.Item
                      {...field}
                      name={[field.name, 'itemName']}
                      rules={[{ required: true, message: t('qa.plan.itemName') }]}
                    >
                      <Input
                        placeholder={t('qa.plan.itemName')}
                        maxLength={128}
                        style={{ width: 180 }}
                      />
                    </Form.Item>
                    <Form.Item {...field} name={[field.name, 'inspectionMethod']}>
                      <Select
                        style={{ width: 110 }}
                        options={enumOptions(INSPECTION_METHOD_LABEL_KEYS, t)}
                      />
                    </Form.Item>
                    <Form.Item {...field} name={[field.name, 'standardText']}>
                      <Input
                        placeholder={t('qa.plan.standardText')}
                        maxLength={128}
                        style={{ width: 160 }}
                      />
                    </Form.Item>
                    <Form.Item {...field} name={[field.name, 'minValue']}>
                      <InputNumber placeholder={t('qa.plan.minValue')} style={{ width: 100 }} />
                    </Form.Item>
                    <Form.Item {...field} name={[field.name, 'maxValue']}>
                      <InputNumber placeholder={t('qa.plan.maxValue')} style={{ width: 100 }} />
                    </Form.Item>
                    <Form.Item {...field} name={[field.name, 'unit']}>
                      <Input placeholder={t('qa.plan.unit')} maxLength={16} style={{ width: 80 }} />
                    </Form.Item>
                    <Form.Item {...field} name={[field.name, 'criticalFlag']}>
                      <Select
                        style={{ width: 100 }}
                        options={[
                          { value: 1, label: t('qa.critical') },
                          { value: 0, label: t('qa.general') },
                        ]}
                      />
                    </Form.Item>
                    <Button type="link" danger onClick={() => remove(field.name)}>
                      {t('common.delete')}
                    </Button>
                  </Space>
                ))}
                <Button
                  type="dashed"
                  block
                  onClick={() =>
                    add({ itemNo: fields.length + 1, inspectionMethod: 'VISUAL', criticalFlag: 0 })
                  }
                >
                  {t('qa.plan.addItem')}
                </Button>
                <Form.ErrorList errors={errors} />
              </Space>
            )}
          </Form.List>
        </Form>
      </Modal>
    </Space>
  );
}

/** 首件门禁查询卡片 */
function FirstArticleGateCard() {
  const { t } = useI18n();
  const [workOrders, setWorkOrders] = useState<MesWorkOrder[]>([]);
  const [gate, setGate] = useState<MesFirstArticleGate | null>(null);
  const [loading, setLoading] = useState(false);
  const [form] = Form.useForm<{ workOrderId: string; operationCode?: string }>();

  useEffect(() => {
    void (async () => {
      setWorkOrders(await listMesWorkOrders());
    })();
  }, []);

  const query = async (values: { workOrderId: string; operationCode?: string }) => {
    setLoading(true);
    try {
      setGate(await fetchMesFirstArticleGate(values));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card title={t('qa.gate.title')} size="small" loading={loading}>
      <Form form={form} layout="inline" onFinish={(values) => void query(values)}>
        <Form.Item
          name="workOrderId"
          label={t('qa.gate.workOrder')}
          rules={[{ required: true, message: t('qa.gate.required.workOrder') }]}
        >
          <Select
            showSearch
            optionFilterProp="label"
            style={{ width: 260 }}
            options={workOrders.map((order) => ({
              value: order.id,
              label: `${order.code} ${order.name}`.trim(),
            }))}
          />
        </Form.Item>
        <Form.Item name="operationCode" label={t('qa.field.operationCode')}>
          <Input
            allowClear
            placeholder={t('qa.gate.operationPlaceholder')}
            style={{ width: 200 }}
          />
        </Form.Item>
        <Button type="primary" htmlType="submit">
          {t('qa.gate.query')}
        </Button>
      </Form>
      {gate ? (
        <Alert
          style={{ marginTop: 16 }}
          type={gate.passed ? 'success' : 'error'}
          showIcon
          message={gate.message}
          description={
            <Space wrap size="middle">
              <span>{t('qa.gate.lastTask', { no: gate.taskNo ?? '-' })}</span>
              <span>
                {t('qa.gate.status', {
                  status: gate.status ? labelOf(TASK_STATUS_LABEL_KEYS, gate.status, t) : '-',
                })}
              </span>
              <span>{t('qa.gate.judgedAt', { time: formatTime(gate.judgedAt) })}</span>
            </Space>
          }
        />
      ) : null}
    </Card>
  );
}

/** 检验结果表单值 */
interface InspectionResultFormValues {
  inspector?: string;
  remark?: string;
  results: MesInspectionResultInput[];
}

/** 首件 / IPQC 检验面板 */
function InspectionPanel({
  taskType,
  withGate = false,
}: {
  taskType: MesInspectionType;
  withGate?: boolean;
}) {
  const [tasks, setTasks] = useState<MesInspectionTask[]>([]);
  const [plans, setPlans] = useState<MesInspectionPlan[]>([]);
  const [loading, setLoading] = useState(false);
  const [taskNo, setTaskNo] = useState<string>();
  const [status, setStatus] = useState<string>();
  const [createOpen, setCreateOpen] = useState(false);
  const [resultOpen, setResultOpen] = useState(false);
  const [judgeOpen, setJudgeOpen] = useState(false);
  const [currentTask, setCurrentTask] = useState<MesInspectionTask | null>(null);
  const [planItems, setPlanItems] = useState<MesInspectionPlanItem[]>([]);
  const [createForm] = Form.useForm<MesInspectionTaskInput>();
  const [resultForm] = Form.useForm<InspectionResultFormValues>();
  const [judgeForm] = Form.useForm<{ judge?: string; conclusion: string }>();
  const { t } = useI18n();
  const canInspect = hasPermission('sys:mes:quality:inspection');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setTasks((await pageMesInspectionTasks({ taskType, taskNo, status })).records);
    } finally {
      setLoading(false);
    }
  }, [taskType, taskNo, status]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    void (async () => {
      setPlans(
        (await pageMesInspectionPlans({ inspectionType: taskType, status: 'ENABLED' })).records,
      );
    })();
  }, [taskType]);

  const openCreate = () => {
    createForm.resetFields();
    createForm.setFieldsValue({ taskType, sampleSize: 1 });
    setCreateOpen(true);
  };

  const submitCreate = async () => {
    const values = await createForm.validateFields().catch(() => null);
    if (!values) {
      return;
    }
    try {
      await createMesInspectionTask({ ...values, taskType });
      message.success(t('qa.insp.created'));
      setCreateOpen(false);
      await load();
    } catch {
      message.error(t('qa.insp.createFailed'));
    }
  };

  const openResults = async (task: MesInspectionTask) => {
    setCurrentTask(task);
    const detail = await getMesInspectionTask(task.id);
    const items = task.planId ? ((await getMesInspectionPlan(task.planId)).items ?? []) : [];
    const existing = new Map(
      detail.results.map((result) => [String(result.planItemId ?? ''), result]),
    );
    setPlanItems(items);
    resultForm.resetFields();
    resultForm.setFieldsValue({
      inspector: task.inspector,
      remark: task.remark,
      results: items.map((item) => {
        const found = existing.get(String(item.id ?? ''));
        return {
          planItemId: String(item.id ?? ''),
          itemNo: item.itemNo,
          itemName: item.itemName,
          sampleNo: found?.sampleNo ?? 1,
          measuredValue: found?.measuredValue,
          numericValue: toNumber(found?.numericValue),
          result: found?.result ?? 'OK',
          remark: found?.remark,
        };
      }),
    });
    setResultOpen(true);
  };

  const submitResults = async () => {
    if (!currentTask) {
      return;
    }
    const values = await resultForm.validateFields().catch(() => null);
    if (!values) {
      return;
    }
    try {
      await submitMesInspectionResults(currentTask.id, values);
      message.success(t('qa.insp.resultsSaved'));
      setResultOpen(false);
      await load();
    } catch {
      message.error(t('qa.insp.resultsFailed'));
    }
  };

  const openJudge = (task: MesInspectionTask) => {
    setCurrentTask(task);
    judgeForm.resetFields();
    judgeForm.setFieldsValue({ conclusion: t('qa.insp.defaultConclusion') });
    setJudgeOpen(true);
  };

  const submitJudge = async () => {
    if (!currentTask) {
      return;
    }
    const values = await judgeForm.validateFields().catch(() => null);
    if (!values) {
      return;
    }
    try {
      const judged = await judgeMesInspectionTask(currentTask.id, values);
      message.success(
        judged.status === 'FAILED' ? t('qa.insp.judgedFail') : t('qa.insp.judgedPass'),
      );
      setJudgeOpen(false);
      await load();
    } catch {
      message.error(t('qa.insp.judgeFailed'));
    }
  };

  const columns: TableProps<MesInspectionTask>['columns'] = [
    { title: t('qa.insp.col.taskNo'), dataIndex: 'taskNo', key: 'taskNo', width: 170 },
    { title: t('qa.insp.col.planNo'), dataIndex: 'planNo', key: 'planNo', width: 150 },
    {
      title: t('common.workOrderCode'),
      dataIndex: 'workOrderCode',
      key: 'workOrderCode',
      width: 140,
    },
    { title: t('common.operation'), dataIndex: 'operationCode', key: 'operationCode', width: 110 },
    { title: t('qa.col.batchNo'), dataIndex: 'batchNo', key: 'batchNo', width: 150 },
    { title: t('qa.insp.col.sampleSize'), dataIndex: 'sampleSize', key: 'sampleSize', width: 90 },
    {
      title: t('qa.insp.col.inspected'),
      dataIndex: 'inspectedQuantity',
      key: 'inspectedQuantity',
      width: 90,
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (value: string) => (
        <Tag color={TASK_STATUS_COLOR[value] ?? 'default'}>
          {labelOf(TASK_STATUS_LABEL_KEYS, value, t)}
        </Tag>
      ),
    },
    {
      title: t('common.createTime'),
      dataIndex: 'createTime',
      key: 'createTime',
      width: 160,
      render: (value?: string) => formatTime(value),
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 140,
      render: (_, record) => (
        <Space size="small">
          {canInspect && (record.status === 'PENDING' || record.status === 'INSPECTED') ? (
            <Button type="link" size="small" onClick={() => void openResults(record)}>
              {t('qa.action.record')}
            </Button>
          ) : null}
          {canInspect && ['PENDING', 'INSPECTED'].includes(record.status) ? (
            <Button type="link" size="small" onClick={() => openJudge(record)}>
              {t('qa.action.judge')}
            </Button>
          ) : null}
        </Space>
      ),
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      {withGate ? <FirstArticleGateCard /> : null}
      <Space wrap>
        <Input.Search
          allowClear
          placeholder={t('qa.insp.placeholder.taskNo')}
          style={{ width: 220 }}
          onSearch={(value) => setTaskNo(value || undefined)}
        />
        <Select
          allowClear
          placeholder={t('common.status')}
          style={{ width: 140 }}
          value={status}
          onChange={(value) => setStatus(value)}
          options={enumOptions(TASK_STATUS_LABEL_KEYS, t)}
        />
        {canInspect ? (
          <Button type="primary" onClick={openCreate}>
            {t('qa.insp.createBtn', { type: t(INSPECTION_TYPE_LABEL_KEYS[taskType]) })}
          </Button>
        ) : null}
      </Space>
      <Table<MesInspectionTask>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={tasks}
        scroll={{ x: 1200 }}
      />
      <Modal
        open={createOpen}
        title={t('qa.insp.createBtn', { type: t(INSPECTION_TYPE_LABEL_KEYS[taskType]) })}
        onOk={submitCreate}
        onCancel={() => setCreateOpen(false)}
        okText={t('qa.ok.create')}
        cancelText={t('common.cancel')}
        destroyOnClose
      >
        <Form form={createForm} layout="vertical">
          <Form.Item
            name="planId"
            label={t('qa.insp.field.plan')}
            rules={[{ required: true, message: t('qa.insp.required.plan') }]}
          >
            <Select
              showSearch
              optionFilterProp="label"
              options={plans.map((plan) => ({
                value: plan.id,
                label: `${plan.planNo} ${plan.planName}`,
              }))}
            />
          </Form.Item>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="workOrderCode" label={t('common.workOrderCode')}>
                <Input maxLength={64} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="operationCode" label={t('qa.insp.field.operationCode')}>
                <Input maxLength={64} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="lineCode" label={t('qa.insp.field.lineCode')}>
                <Input maxLength={64} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="stationCode" label={t('qa.insp.field.stationCode')}>
                <Input maxLength={64} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="batchNo" label={t('qa.col.batchNo')}>
                <Input maxLength={64} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="sampleSize" label={t('qa.insp.field.sampleSize')}>
                <InputNumber min={1} max={200} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="inspector" label={t('qa.field.inspector')}>
                <Input maxLength={64} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="remark" label={t('common.remark')}>
                <Input maxLength={255} />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>
      <Modal
        open={resultOpen}
        title={t('qa.insp.resultTitle', { no: currentTask?.taskNo ?? '' })}
        width={900}
        onOk={submitResults}
        onCancel={() => setResultOpen(false)}
        okText={t('common.submit')}
        cancelText={t('common.cancel')}
        destroyOnClose
      >
        <Form form={resultForm} layout="vertical">
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="inspector" label={t('qa.field.inspector')}>
                <Input maxLength={64} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="remark" label={t('common.remark')}>
                <Input maxLength={255} />
              </Form.Item>
            </Col>
          </Row>
          {planItems.length === 0 ? <Empty description={t('qa.insp.emptyItems')} /> : null}
          {planItems.map((item, index) => (
            <Card key={item.id ?? index} size="small" style={{ marginBottom: 8 }}>
              <Space direction="vertical" size="small" style={{ width: '100%' }}>
                <Space wrap>
                  <Typography.Text strong>
                    {item.itemNo}. {item.itemName}
                  </Typography.Text>
                  <Tag>
                    {item.inspectionMethod
                      ? labelOf(INSPECTION_METHOD_LABEL_KEYS, item.inspectionMethod, t)
                      : '-'}
                  </Tag>
                  {item.standardText ? (
                    <Typography.Text type="secondary">{item.standardText}</Typography.Text>
                  ) : null}
                  {item.minValue !== undefined || item.maxValue !== undefined ? (
                    <Typography.Text type="secondary">
                      {t('qa.insp.range', {
                        min: formatQuantity(item.minValue),
                        max: formatQuantity(item.maxValue),
                      })}{' '}
                      {item.unit ?? ''}
                    </Typography.Text>
                  ) : null}
                  {item.criticalFlag === 1 ? <Tag color="red">{t('qa.critical')}</Tag> : null}
                </Space>
                <Space wrap align="baseline">
                  <Form.Item name={['results', index, 'planItemId']} hidden>
                    <Input />
                  </Form.Item>
                  <Form.Item name={['results', index, 'itemNo']} hidden>
                    <InputNumber />
                  </Form.Item>
                  <Form.Item name={['results', index, 'itemName']} hidden>
                    <Input />
                  </Form.Item>
                  <Form.Item
                    name={['results', index, 'result']}
                    rules={[{ required: true, message: t('qa.insp.required.result') }]}
                  >
                    <Select
                      style={{ width: 100 }}
                      options={[
                        { value: 'OK', label: t('qa.result.ok') },
                        { value: 'NG', label: t('qa.result.ng') },
                      ]}
                    />
                  </Form.Item>
                  <Form.Item name={['results', index, 'measuredValue']}>
                    <Input
                      placeholder={t('qa.insp.placeholder.measuredText')}
                      maxLength={128}
                      style={{ width: 180 }}
                    />
                  </Form.Item>
                  <Form.Item name={['results', index, 'numericValue']}>
                    <InputNumber
                      placeholder={t('qa.insp.placeholder.numeric')}
                      style={{ width: 140 }}
                    />
                  </Form.Item>
                  <Form.Item name={['results', index, 'sampleNo']}>
                    <InputNumber
                      min={1}
                      placeholder={t('qa.insp.placeholder.sampleNo')}
                      style={{ width: 110 }}
                    />
                  </Form.Item>
                  <Form.Item name={['results', index, 'remark']}>
                    <Input
                      placeholder={t('common.remark')}
                      maxLength={255}
                      style={{ width: 200 }}
                    />
                  </Form.Item>
                </Space>
              </Space>
            </Card>
          ))}
        </Form>
      </Modal>
      <Modal
        open={judgeOpen}
        title={t('qa.insp.judgeTitle', { no: currentTask?.taskNo ?? '' })}
        onOk={submitJudge}
        onCancel={() => setJudgeOpen(false)}
        okText={t('qa.ok.judge')}
        cancelText={t('common.cancel')}
        destroyOnClose
      >
        <Form form={judgeForm} layout="vertical">
          <Form.Item
            name="conclusion"
            label={t('qa.insp.field.conclusion')}
            rules={[{ required: true, message: t('qa.insp.required.conclusion') }]}
          >
            <Input.TextArea rows={3} maxLength={255} />
          </Form.Item>
          <Form.Item name="judge" label={t('qa.insp.field.judge')}>
            <Input maxLength={64} />
          </Form.Item>
          <Alert type="info" showIcon message={t('qa.insp.judgeHint')} />
        </Form>
      </Modal>
    </Space>
  );
}

/** 不良品 NCR 面板 */
function NcrPanel() {
  const [records, setRecords] = useState<MesNcr[]>([]);
  const [loading, setLoading] = useState(false);
  const [ncrNo, setNcrNo] = useState<string>();
  const [status, setStatus] = useState<string>();
  const [createOpen, setCreateOpen] = useState(false);
  const [dispositionOpen, setDispositionOpen] = useState(false);
  const [closeOpen, setCloseOpen] = useState(false);
  const [activeNcr, setActiveNcr] = useState<MesNcr | null>(null);
  const [createForm] = Form.useForm<MesNcrInput>();
  const [dispositionForm] = Form.useForm<MesDispositionInput>();
  const [closeForm] = Form.useForm<{ conclusion: string; closedBy?: string }>();
  const { t } = useI18n();
  const canNcr = hasPermission('sys:mes:quality:ncr');
  const canDisposition = hasPermission('sys:mes:quality:disposition');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRecords((await pageMesNcrs({ ncrNo, status })).records);
    } finally {
      setLoading(false);
    }
  }, [ncrNo, status]);

  useEffect(() => {
    void load();
  }, [load]);

  const openCreate = () => {
    createForm.resetFields();
    createForm.setFieldsValue({ defectQuantity: 1 });
    setCreateOpen(true);
  };

  const submitCreate = async () => {
    const values = await createForm.validateFields().catch(() => null);
    if (!values) {
      return;
    }
    try {
      await createMesNcr(values);
      message.success(t('qa.ncr.created'));
      setCreateOpen(false);
      await load();
    } catch {
      message.error(t('qa.ncr.createFailed'));
    }
  };

  const openDisposition = (ncr: MesNcr) => {
    setActiveNcr(ncr);
    dispositionForm.resetFields();
    dispositionForm.setFieldsValue({
      ncrId: ncr.id,
      dispositionType: 'REWORK',
      quantity: toNumber(ncr.defectQuantity) ?? 0,
      approvedBy: undefined,
      remark: undefined,
    });
    setDispositionOpen(true);
  };

  const submitDisposition = async () => {
    if (!activeNcr) {
      return;
    }
    const values = await dispositionForm.validateFields().catch(() => null);
    if (!values) {
      return;
    }
    try {
      await createMesDisposition({ ...values, ncrId: activeNcr.id });
      message.success(t('qa.ncr.dispositionCreated'));
      setDispositionOpen(false);
      await load();
    } catch {
      message.error(t('qa.ncr.dispositionFailed'));
    }
  };

  const openClose = (ncr: MesNcr) => {
    setActiveNcr(ncr);
    closeForm.resetFields();
    setCloseOpen(true);
  };

  const submitClose = async () => {
    if (!activeNcr) {
      return;
    }
    const values = await closeForm.validateFields().catch(() => null);
    if (!values) {
      return;
    }
    try {
      await closeMesNcr(activeNcr.id, values);
      message.success(t('qa.ncr.closed'));
      setCloseOpen(false);
      await load();
    } catch {
      message.error(t('qa.ncr.closeFailed'));
    }
  };

  const columns: TableProps<MesNcr>['columns'] = [
    { title: t('qa.ncr.col.no'), dataIndex: 'ncrNo', key: 'ncrNo', width: 170 },
    { title: t('qa.ncr.col.source'), dataIndex: 'sourceType', key: 'sourceType', width: 100 },
    {
      title: t('qa.ncr.col.inspectionTask'),
      dataIndex: 'inspectionTaskNo',
      key: 'inspectionTaskNo',
      width: 160,
    },
    {
      title: t('common.workOrderCode'),
      dataIndex: 'workOrderCode',
      key: 'workOrderCode',
      width: 140,
    },
    { title: t('common.material'), dataIndex: 'itemName', key: 'itemName', width: 130 },
    { title: t('qa.col.batchNo'), dataIndex: 'batchNo', key: 'batchNo', width: 150 },
    {
      title: t('qa.ncr.col.defect'),
      key: 'defect',
      width: 160,
      render: (_, record) =>
        `${record.defectName ?? record.defectCode ?? '-'} × ${formatQuantity(record.defectQuantity)}`,
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (value: string) => (
        <Tag color={NCR_STATUS_COLOR[value] ?? 'default'}>
          {labelOf(NCR_STATUS_LABEL_KEYS, value, t)}
        </Tag>
      ),
    },
    {
      title: t('common.createTime'),
      dataIndex: 'createTime',
      key: 'createTime',
      width: 160,
      render: (value?: string) => formatTime(value),
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 150,
      render: (_, record) => (
        <Space size="small">
          {canDisposition && record.status === 'OPEN' ? (
            <Button type="link" size="small" onClick={() => openDisposition(record)}>
              {t('qa.action.dispose')}
            </Button>
          ) : null}
          {canNcr && NCR_CLOSABLE_STATUS.includes(record.status) ? (
            <Button type="link" size="small" onClick={() => openClose(record)}>
              {t('common.close')}
            </Button>
          ) : null}
        </Space>
      ),
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Input.Search
          allowClear
          placeholder={t('qa.ncr.col.no')}
          style={{ width: 220 }}
          onSearch={(value) => setNcrNo(value || undefined)}
        />
        <Select
          allowClear
          placeholder={t('common.status')}
          style={{ width: 140 }}
          value={status}
          onChange={(value) => setStatus(value)}
          options={enumOptions(NCR_STATUS_LABEL_KEYS, t)}
        />
        {canNcr ? (
          <Button type="primary" onClick={openCreate}>
            {t('qa.ncr.create')}
          </Button>
        ) : null}
      </Space>
      <Table<MesNcr>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={records}
        scroll={{ x: 1400 }}
      />
      <Modal
        open={createOpen}
        title={t('qa.ncr.createTitle')}
        onOk={submitCreate}
        onCancel={() => setCreateOpen(false)}
        okText={t('qa.ok.create')}
        cancelText={t('common.cancel')}
        destroyOnClose
      >
        <Form form={createForm} layout="vertical">
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="workOrderCode" label={t('common.workOrderCode')}>
                <Input maxLength={64} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="operationCode" label={t('qa.field.operationCode')}>
                <Input maxLength={64} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="itemCode" label={t('qa.plan.col.itemCode')}>
                <Input maxLength={64} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="itemName" label={t('qa.ncr.field.itemName')}>
                <Input maxLength={128} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="batchNo" label={t('qa.col.batchNo')}>
                <Input maxLength={64} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="defectQuantity"
                label={t('qa.ncr.field.defectQuantity')}
                rules={[{ required: true, message: t('qa.ncr.required.defectQuantity') }]}
              >
                <InputNumber min={0.0001} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="defectCode" label={t('qa.ncr.field.defectCode')}>
                <Input maxLength={64} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="defectName" label={t('qa.ncr.field.defectName')}>
                <Input maxLength={128} />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={2} maxLength={255} />
          </Form.Item>
        </Form>
      </Modal>
      <Modal
        open={dispositionOpen}
        title={t('qa.ncr.dispTitle', { no: activeNcr?.ncrNo ?? '' })}
        onOk={submitDisposition}
        onCancel={() => setDispositionOpen(false)}
        okText={t('qa.ok.submitDisposition')}
        cancelText={t('common.cancel')}
        destroyOnClose
      >
        <Form form={dispositionForm} layout="vertical">
          <Form.Item name="ncrId" hidden>
            <Input />
          </Form.Item>
          <Form.Item
            name="dispositionType"
            label={t('qa.ncr.field.dispositionType')}
            rules={[{ required: true, message: t('qa.ncr.required.dispositionType') }]}
          >
            <Select options={enumOptions(DISPOSITION_TYPE_LABEL_KEYS, t)} />
          </Form.Item>
          <Form.Item label={t('qa.ncr.field.quantity')}>
            <Form.Item
              name="quantity"
              noStyle
              rules={[{ required: true, message: t('qa.ncr.required.quantity') }]}
            >
              <InputNumber min={0.0001} style={{ width: '100%' }} />
            </Form.Item>
          </Form.Item>
          <Form.Item name="reason" label={t('qa.ncr.field.reason')}>
            <Input.TextArea rows={2} maxLength={255} />
          </Form.Item>
          <Form.Item name="approvedBy" label={t('qa.ncr.field.approvedBy')}>
            <Input maxLength={64} />
          </Form.Item>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={2} maxLength={255} />
          </Form.Item>
        </Form>
      </Modal>
      <Modal
        open={closeOpen}
        title={t('qa.ncr.closeTitle', { no: activeNcr?.ncrNo ?? '' })}
        onOk={submitClose}
        onCancel={() => setCloseOpen(false)}
        okText={t('common.close')}
        cancelText={t('common.cancel')}
        destroyOnClose
      >
        <Form form={closeForm} layout="vertical">
          <Form.Item
            name="conclusion"
            label={t('qa.ncr.field.conclusion')}
            rules={[{ required: true, message: t('qa.ncr.required.conclusion') }]}
          >
            <Input.TextArea rows={3} maxLength={255} />
          </Form.Item>
          <Form.Item name="closedBy" label={t('qa.ncr.field.closedBy')}>
            <Input maxLength={64} />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}

/** 处置面板 */
function DispositionPanel() {
  const [records, setRecords] = useState<MesDisposition[]>([]);
  const [loading, setLoading] = useState(false);
  const [dispositionNo, setDispositionNo] = useState<string>();
  const [status, setStatus] = useState<string>();
  const { t } = useI18n();
  const canDisposition = hasPermission('sys:mes:quality:disposition');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRecords((await pageMesDispositions({ dispositionNo, status })).records);
    } finally {
      setLoading(false);
    }
  }, [dispositionNo, status]);

  useEffect(() => {
    void load();
  }, [load]);

  const execute = async (record: MesDisposition) => {
    try {
      await executeMesDisposition(record.id);
      message.success(
        record.dispositionType === 'REWORK' ? t('qa.disp.executedRework') : t('qa.disp.executed'),
      );
      await load();
    } catch {
      message.error(t('qa.disp.executeFailed'));
    }
  };

  const columns: TableProps<MesDisposition>['columns'] = [
    { title: t('qa.disp.col.no'), dataIndex: 'dispositionNo', key: 'dispositionNo', width: 170 },
    { title: t('qa.ncr.col.no'), dataIndex: 'ncrNo', key: 'ncrNo', width: 170 },
    {
      title: t('qa.disp.col.type'),
      dataIndex: 'dispositionType',
      key: 'dispositionType',
      width: 110,
      render: (value: string) => (
        <Tag color="blue">{labelOf(DISPOSITION_TYPE_LABEL_KEYS, value, t)}</Tag>
      ),
    },
    {
      title: t('common.quantity'),
      dataIndex: 'quantity',
      key: 'quantity',
      width: 90,
      render: (value?: number | string) => formatQuantity(value),
    },
    { title: t('qa.disp.col.reason'), dataIndex: 'reason', key: 'reason', width: 200 },
    { title: t('qa.disp.col.approvedBy'), dataIndex: 'approvedBy', key: 'approvedBy', width: 110 },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (value: string) => (
        <Tag color={value === 'EXECUTED' ? 'green' : value === 'CANCELLED' ? 'default' : 'orange'}>
          {labelOf(DISPOSITION_STATUS_LABEL_KEYS, value, t)}
        </Tag>
      ),
    },
    {
      title: t('qa.disp.col.executedAt'),
      dataIndex: 'executedAt',
      key: 'executedAt',
      width: 160,
      render: (value?: string) => formatTime(value),
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 100,
      render: (_, record) =>
        canDisposition && record.status === 'CONFIRMED' ? (
          <Popconfirm
            title={t('qa.disp.confirmExecute')}
            okText={t('qa.ok.execute')}
            cancelText={t('common.cancel')}
            onConfirm={() => execute(record)}
          >
            <Button type="link" size="small">
              {t('qa.action.execute')}
            </Button>
          </Popconfirm>
        ) : null,
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Input.Search
          allowClear
          placeholder={t('qa.disp.placeholder.no')}
          style={{ width: 220 }}
          onSearch={(value) => setDispositionNo(value || undefined)}
        />
        <Select
          allowClear
          placeholder={t('common.status')}
          style={{ width: 140 }}
          value={status}
          onChange={(value) => setStatus(value)}
          options={enumOptions(DISPOSITION_STATUS_LABEL_KEYS, t)}
        />
      </Space>
      <Table<MesDisposition>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={records}
        scroll={{ x: 1200 }}
      />
    </Space>
  );
}

/** 返工面板 */
function ReworkPanel() {
  const [records, setRecords] = useState<MesReworkOrder[]>([]);
  const [loading, setLoading] = useState(false);
  const [reworkNo, setReworkNo] = useState<string>();
  const [status, setStatus] = useState<string>();
  const { t } = useI18n();
  const canRework = hasPermission('sys:mes:quality:rework');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRecords((await pageMesReworks({ reworkNo, status })).records);
    } finally {
      setLoading(false);
    }
  }, [reworkNo, status]);

  useEffect(() => {
    void load();
  }, [load]);

  const run = async (record: MesReworkOrder, action: 'start' | 'complete') => {
    try {
      if (action === 'start') {
        await startMesRework(record.id);
      } else {
        await completeMesRework(record.id);
      }
      message.success(action === 'start' ? t('qa.rw.started') : t('qa.rw.completed'));
      await load();
    } catch {
      message.error(t('qa.rw.actionFailed'));
    }
  };

  const columns: TableProps<MesReworkOrder>['columns'] = [
    { title: t('qa.rw.col.no'), dataIndex: 'reworkNo', key: 'reworkNo', width: 170 },
    { title: t('qa.ncr.col.no'), dataIndex: 'ncrNo', key: 'ncrNo', width: 170 },
    {
      title: t('common.workOrderCode'),
      dataIndex: 'workOrderCode',
      key: 'workOrderCode',
      width: 140,
    },
    { title: t('common.material'), dataIndex: 'itemName', key: 'itemName', width: 130 },
    { title: t('qa.col.batchNo'), dataIndex: 'batchNo', key: 'batchNo', width: 150 },
    {
      title: t('common.quantity'),
      dataIndex: 'quantity',
      key: 'quantity',
      width: 90,
      render: (value?: number | string) => formatQuantity(value),
    },
    { title: t('qa.disp.col.reason'), dataIndex: 'reason', key: 'reason', width: 180 },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (value: string) => (
        <Tag color={REWORK_STATUS_COLOR[value] ?? 'default'}>
          {labelOf(REWORK_STATUS_LABEL_KEYS, value, t)}
        </Tag>
      ),
    },
    {
      title: t('qa.rw.col.startedAt'),
      dataIndex: 'startedAt',
      key: 'startedAt',
      width: 160,
      render: (value?: string) => formatTime(value),
    },
    {
      title: t('qa.rw.col.completedAt'),
      dataIndex: 'completedAt',
      key: 'completedAt',
      width: 160,
      render: (value?: string) => formatTime(value),
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 110,
      render: (_, record) => {
        if (!canRework) {
          return null;
        }
        if (record.status === 'CREATED') {
          return (
            <Popconfirm
              title={t('qa.rw.confirmStart')}
              okText={t('qa.rw.okStart')}
              cancelText={t('common.cancel')}
              onConfirm={() => run(record, 'start')}
            >
              <Button type="link" size="small">
                {t('qa.rw.okStart')}
              </Button>
            </Popconfirm>
          );
        }
        if (record.status === 'IN_PROGRESS') {
          return (
            <Popconfirm
              title={t('qa.rw.confirmComplete')}
              okText={t('qa.rw.okComplete')}
              cancelText={t('common.cancel')}
              onConfirm={() => run(record, 'complete')}
            >
              <Button type="link" size="small">
                {t('qa.rw.okComplete')}
              </Button>
            </Popconfirm>
          );
        }
        return null;
      },
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Input.Search
          allowClear
          placeholder={t('qa.rw.placeholder.no')}
          style={{ width: 220 }}
          onSearch={(value) => setReworkNo(value || undefined)}
        />
        <Select
          allowClear
          placeholder={t('common.status')}
          style={{ width: 140 }}
          value={status}
          onChange={(value) => setStatus(value)}
          options={enumOptions(REWORK_STATUS_LABEL_KEYS, t)}
        />
      </Space>
      <Table<MesReworkOrder>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={records}
        scroll={{ x: 1500 }}
      />
    </Space>
  );
}

/** Xbar 控制图（子组均值与 UCL / CL / LCL） */
function SpcChart({ points, rule }: { points: MesSpcChartPoint[]; rule?: MesSpcRule }) {
  const { t } = useI18n();
  if (points.length === 0) {
    return <Empty description={t('qa.spc.chartEmpty')} />;
  }
  const width = 760;
  const height = 220;
  const pad = 36;
  const values = points.map((point) => toNumber(point.subgroupXbar) ?? 0);
  const cl = toNumber(rule?.centerLine) ?? average(values);
  const ucl = toNumber(rule?.ucl) ?? Math.max(...values);
  const lcl = toNumber(rule?.lcl) ?? Math.min(...values);
  const min = Math.min(lcl, ...values);
  const max = Math.max(ucl, ...values);
  const span = max - min || 1;
  const scaleX = (index: number) =>
    pad + (index * (width - pad * 2)) / Math.max(points.length - 1, 1);
  const scaleY = (value: number) => height - pad - ((value - min) / span) * (height - pad * 2);
  const linePath = values
    .map(
      (value, index) =>
        `${index === 0 ? 'M' : 'L'}${scaleX(index).toFixed(1)},${scaleY(value).toFixed(1)}`,
    )
    .join(' ');

  return (
    <div style={{ overflowX: 'auto' }}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        width="100%"
        height={height}
        role="img"
        aria-label={t('qa.spc.chartAria')}
      >
        <line
          x1={pad}
          y1={scaleY(ucl)}
          x2={width - pad}
          y2={scaleY(ucl)}
          stroke="#ff4d4f"
          strokeDasharray="5 4"
        />
        <line
          x1={pad}
          y1={scaleY(cl)}
          x2={width - pad}
          y2={scaleY(cl)}
          stroke="#8c8c8c"
          strokeDasharray="3 3"
        />
        <line
          x1={pad}
          y1={scaleY(lcl)}
          x2={width - pad}
          y2={scaleY(lcl)}
          stroke="#ff4d4f"
          strokeDasharray="5 4"
        />
        <text x={pad + 4} y={scaleY(ucl) - 6} fontSize={11} fill="#ff4d4f">
          UCL {ucl.toFixed(2)}
        </text>
        <text x={pad + 4} y={scaleY(cl) - 6} fontSize={11} fill="#8c8c8c">
          CL {cl.toFixed(2)}
        </text>
        <text x={pad + 4} y={scaleY(lcl) - 6} fontSize={11} fill="#ff4d4f">
          LCL {lcl.toFixed(2)}
        </text>
        <path d={linePath} fill="none" stroke="#1677ff" strokeWidth={2} />
        {values.map((value, index) => (
          <circle
            key={points[index].subgroupNo}
            cx={scaleX(index)}
            cy={scaleY(value)}
            r={points[index].alertFlag === 1 ? 5 : 4}
            fill={points[index].alertFlag === 1 ? '#ff4d4f' : '#1677ff'}
          />
        ))}
      </svg>
    </div>
  );
}

/** SPC 面板 */
function SpcPanel() {
  const [rules, setRules] = useState<MesSpcRule[]>([]);
  const [samples, setSamples] = useState<MesSpcSample[]>([]);
  const [chartPoints, setChartPoints] = useState<MesSpcChartPoint[]>([]);
  const [plans, setPlans] = useState<MesInspectionPlan[]>([]);
  const [itemOptions, setItemOptions] = useState<MesInspectionPlanItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [ruleCode, setRuleCode] = useState<string>();
  const [selectedRuleId, setSelectedRuleId] = useState<string>();
  const [ruleOpen, setRuleOpen] = useState(false);
  const [sampleOpen, setSampleOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<MesSpcRule | null>(null);
  const [ruleForm] = Form.useForm<MesSpcRuleInput>();
  const [sampleForm] = Form.useForm<{
    ruleId: string;
    subgroupNo: number;
    sampleSeq?: number;
    measuredValue: number;
  }>();
  const { t } = useI18n();
  const canSpc = hasPermission('sys:mes:quality:spc');

  const loadRules = useCallback(async () => {
    const page = await pageMesSpcRules({ ruleCode });
    setRules(page.records);
  }, [ruleCode]);

  const loadSamples = useCallback(async () => {
    if (!selectedRuleId) {
      setSamples([]);
      return;
    }
    setSamples((await pageMesSpcSamples({ ruleId: selectedRuleId })).records);
  }, [selectedRuleId]);

  const loadChart = useCallback(async () => {
    const rule = rules.find((item) => item.id === selectedRuleId);
    if (!rule) {
      setChartPoints([]);
      return;
    }
    setChartPoints(
      await fetchMesSpcChart({ planItemId: rule.planItemId, ruleId: rule.id, limit: 30 }),
    );
  }, [rules, selectedRuleId]);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      await Promise.all([loadRules(), loadSamples(), loadChart()]);
    } finally {
      setLoading(false);
    }
  }, [loadRules, loadSamples, loadChart]);

  useEffect(() => {
    void reload();
  }, [reload]);

  useEffect(() => {
    void (async () => {
      setPlans((await pageMesInspectionPlans({ status: 'ENABLED' })).records);
    })();
  }, []);

  const loadPlanItems = async (planId?: string) => {
    setItemOptions(planId ? ((await getMesInspectionPlan(planId)).items ?? []) : []);
  };

  const openRule = async (rule: MesSpcRule | null) => {
    setEditingRule(rule);
    ruleForm.resetFields();
    setItemOptions([]);
    if (rule) {
      ruleForm.setFieldsValue({
        id: rule.id,
        ruleCode: rule.ruleCode,
        ruleName: rule.ruleName,
        planItemId: rule.planItemId,
        operationCode: rule.operationCode,
        chartType: 'XBAR_R',
        subgroupSize: rule.subgroupSize,
        centerLine: toNumber(rule.centerLine),
        ucl: toNumber(rule.ucl),
        lcl: toNumber(rule.lcl),
        rUcl: toNumber(rule.rUcl),
        rLcl: toNumber(rule.rLcl),
        alertAction: rule.alertAction,
        status: rule.status,
        remark: rule.remark,
      });
    } else {
      ruleForm.setFieldsValue({
        chartType: 'XBAR_R',
        subgroupSize: 5,
        alertAction: 'WARN',
        status: 'ENABLED',
      });
    }
    setRuleOpen(true);
  };

  const submitRule = async () => {
    const values = await ruleForm.validateFields().catch(() => null);
    if (!values) {
      return;
    }
    try {
      await saveMesSpcRule({ ...values, id: editingRule?.id });
      message.success(t('qa.spc.ruleSaved'));
      setRuleOpen(false);
      await reload();
    } catch {
      message.error(t('qa.spc.ruleSaveFailed'));
    }
  };

  const openSample = () => {
    sampleForm.resetFields();
    sampleForm.setFieldsValue({
      ruleId: selectedRuleId ?? rules.find((item) => item.status === 'ENABLED')?.id,
      subgroupNo: 1,
      sampleSeq: 1,
      measuredValue: 0,
    });
    setSampleOpen(true);
  };

  const submitSample = async () => {
    const values = await sampleForm.validateFields().catch(() => null);
    if (!values) {
      return;
    }
    const rule = rules.find((item) => item.id === values.ruleId);
    if (!rule) {
      message.error(t('qa.spc.ruleInvalid'));
      return;
    }
    try {
      await submitMesSpcSample({
        ruleId: values.ruleId,
        planItemId: rule.planItemId,
        subgroupNo: values.subgroupNo,
        sampleSeq: values.sampleSeq,
        measuredValue: values.measuredValue,
      });
      message.success(t('qa.spc.sampleSaved'));
      setSampleOpen(false);
      await reload();
    } catch {
      message.error(t('qa.spc.sampleFailed'));
    }
  };

  const selectedRule = rules.find((item) => item.id === selectedRuleId);

  const ruleColumns: TableProps<MesSpcRule>['columns'] = [
    { title: t('qa.spc.col.ruleCode'), dataIndex: 'ruleCode', key: 'ruleCode', width: 150 },
    { title: t('qa.spc.col.ruleName'), dataIndex: 'ruleName', key: 'ruleName', width: 160 },
    { title: t('qa.spc.col.planItemId'), dataIndex: 'planItemId', key: 'planItemId', width: 110 },
    { title: t('common.operation'), dataIndex: 'operationCode', key: 'operationCode', width: 110 },
    { title: t('qa.spc.col.chartType'), dataIndex: 'chartType', key: 'chartType', width: 100 },
    {
      title: t('qa.spc.col.subgroupSize'),
      dataIndex: 'subgroupSize',
      key: 'subgroupSize',
      width: 100,
    },
    {
      title: t('qa.spc.col.limits'),
      key: 'limits',
      width: 220,
      render: (_, record) =>
        `${formatQuantity(record.lcl)} / ${formatQuantity(record.centerLine)} / ${formatQuantity(record.ucl)}`,
    },
    {
      title: t('qa.spc.col.alertAction'),
      dataIndex: 'alertAction',
      key: 'alertAction',
      width: 100,
      render: (value: string) => (
        <Tag color={value === 'BLOCK' ? 'red' : 'orange'}>
          {value === 'BLOCK' ? t('qa.alertAction.block') : t('qa.alertAction.warn')}
        </Tag>
      ),
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 90,
      render: (value: string) => (
        <Tag color={value === 'ENABLED' ? 'green' : 'default'}>
          {value === 'ENABLED' ? t('qa.enabled') : t('qa.disabled')}
        </Tag>
      ),
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 100,
      render: (_, record) =>
        canSpc ? (
          <Button type="link" size="small" onClick={() => void openRule(record)}>
            {t('common.edit')}
          </Button>
        ) : null,
    },
  ];

  const sampleColumns: TableProps<MesSpcSample>['columns'] = [
    { title: t('qa.spc.col.sampleNo'), dataIndex: 'sampleNo', key: 'sampleNo', width: 160 },
    { title: t('qa.spc.col.subgroupNo'), dataIndex: 'subgroupNo', key: 'subgroupNo', width: 80 },
    { title: t('qa.spc.col.sampleSeq'), dataIndex: 'sampleSeq', key: 'sampleSeq', width: 80 },
    {
      title: t('qa.spc.col.measuredValue'),
      dataIndex: 'measuredValue',
      key: 'measuredValue',
      width: 100,
      render: (value?: number | string) => formatQuantity(value),
    },
    {
      title: t('qa.spc.col.subgroupXbar'),
      dataIndex: 'subgroupXbar',
      key: 'subgroupXbar',
      width: 110,
      render: (value?: number | string) => formatQuantity(value),
    },
    {
      title: t('qa.spc.col.subgroupRange'),
      dataIndex: 'subgroupRange',
      key: 'subgroupRange',
      width: 110,
      render: (value?: number | string) => formatQuantity(value),
    },
    {
      title: t('qa.spc.col.alertFlag'),
      dataIndex: 'alertFlag',
      key: 'alertFlag',
      width: 100,
      render: (value: number) =>
        value === 1 ? (
          <Tag color="red">{t('qa.alertFlag.hit')}</Tag>
        ) : (
          <Tag>{t('qa.alertFlag.inControl')}</Tag>
        ),
    },
    { title: t('qa.spc.col.alertRule'), dataIndex: 'alertRule', key: 'alertRule', width: 140 },
    {
      title: t('qa.spc.col.sampledAt'),
      dataIndex: 'sampledAt',
      key: 'sampledAt',
      width: 160,
      render: (value?: string) => formatTime(value),
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Card
        size="small"
        title={t('qa.spc.chartTitle')}
        loading={loading}
        extra={
          <Space wrap>
            <Select
              allowClear
              placeholder={t('qa.spc.selectRule')}
              style={{ width: 260 }}
              value={selectedRuleId}
              onChange={(value) => setSelectedRuleId(value)}
              options={rules.map((rule) => ({
                value: rule.id,
                label: `${rule.ruleCode} ${rule.ruleName}`,
              }))}
            />
            {canSpc ? (
              <Button type="primary" onClick={openSample} disabled={!selectedRuleId}>
                {t('qa.spc.addSample')}
              </Button>
            ) : null}
          </Space>
        }
      >
        <SpcChart points={chartPoints} rule={selectedRule} />
      </Card>
      <Space wrap>
        <Input.Search
          allowClear
          placeholder={t('qa.spc.col.ruleCode')}
          style={{ width: 220 }}
          onSearch={(value) => setRuleCode(value || undefined)}
        />
        {canSpc ? (
          <Button type="primary" onClick={() => void openRule(null)}>
            {t('qa.spc.newRule')}
          </Button>
        ) : null}
      </Space>
      <Table<MesSpcRule>
        rowKey="id"
        loading={loading}
        columns={ruleColumns}
        dataSource={rules}
        scroll={{ x: 1300 }}
        onRow={(record) => ({
          onClick: () => setSelectedRuleId(record.id),
          style: {
            cursor: 'pointer',
            background: record.id === selectedRuleId ? '#e6f4ff' : undefined,
          },
        })}
      />
      <Typography.Title level={5} style={{ margin: 0 }}>
        {selectedRule
          ? t('qa.spc.samplesTitleWithRule', { code: selectedRule.ruleCode })
          : t('qa.spc.samplesTitle')}
      </Typography.Title>
      <Table<MesSpcSample>
        rowKey="id"
        loading={loading}
        columns={sampleColumns}
        dataSource={samples}
        scroll={{ x: 1200 }}
        locale={{ emptyText: t('qa.spc.emptySamples') }}
      />
      <Modal
        open={ruleOpen}
        title={editingRule ? t('qa.spc.editRule') : t('qa.spc.createRule')}
        width={720}
        onOk={submitRule}
        onCancel={() => setRuleOpen(false)}
        okText={t('common.save')}
        cancelText={t('common.cancel')}
        destroyOnClose
      >
        <Form form={ruleForm} layout="vertical">
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="ruleCode" label={t('qa.spc.field.ruleCode')}>
                <Input maxLength={64} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="ruleName"
                label={t('qa.spc.field.ruleName')}
                rules={[{ required: true, message: t('qa.spc.required.ruleName') }]}
              >
                <Input maxLength={128} />
              </Form.Item>
            </Col>
            {editingRule ? null : (
              <Col span={12}>
                <Form.Item label={t('qa.spc.field.plan')}>
                  <Select
                    showSearch
                    optionFilterProp="label"
                    placeholder={t('qa.spc.planPlaceholder')}
                    options={plans.map((plan) => ({
                      value: plan.id,
                      label: `${plan.planNo} ${plan.planName}`,
                    }))}
                    onChange={(value) => void loadPlanItems(value)}
                  />
                </Form.Item>
              </Col>
            )}
            <Col span={12}>
              {editingRule ? (
                <Form.Item name="planItemId" label={t('qa.spc.field.planItemId')}>
                  <Input disabled />
                </Form.Item>
              ) : (
                <Form.Item
                  name="planItemId"
                  label={t('qa.spc.field.planItem')}
                  rules={[{ required: true, message: t('qa.spc.required.planItem') }]}
                >
                  <Select
                    showSearch
                    optionFilterProp="label"
                    options={itemOptions.map((item) => ({
                      value: String(item.id ?? ''),
                      label: `${item.itemNo} ${item.itemName}`,
                    }))}
                  />
                </Form.Item>
              )}
            </Col>
            <Col span={12}>
              <Form.Item name="operationCode" label={t('qa.field.operationCode')}>
                <Input maxLength={64} />
              </Form.Item>
            </Col>
            <Col span={6}>
              <Form.Item
                name="subgroupSize"
                label={t('qa.spc.col.subgroupSize')}
                rules={[{ required: true, message: t('qa.spc.required.subgroupSize') }]}
              >
                <InputNumber min={2} max={10} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={6}>
              <Form.Item name="alertAction" label={t('qa.spc.col.alertAction')}>
                <Select
                  options={[
                    { value: 'WARN', label: t('qa.alertAction.warn') },
                    { value: 'BLOCK', label: t('qa.alertAction.block') },
                  ]}
                />
              </Form.Item>
            </Col>
            <Col span={6}>
              <Form.Item name="centerLine" label="CL">
                <InputNumber style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={6}>
              <Form.Item name="ucl" label="UCL">
                <InputNumber style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={6}>
              <Form.Item name="lcl" label="LCL">
                <InputNumber style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={6}>
              <Form.Item name="rUcl" label={t('qa.spc.field.rUcl')}>
                <InputNumber style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={6}>
              <Form.Item name="rLcl" label={t('qa.spc.field.rLcl')}>
                <InputNumber style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={6}>
              <Form.Item name="status" label={t('common.status')}>
                <Select
                  options={[
                    { value: 'ENABLED', label: t('qa.enabled') },
                    { value: 'DISABLED', label: t('qa.disabled') },
                  ]}
                />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item name="remark" label={t('common.remark')}>
                <Input maxLength={255} />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>
      <Modal
        open={sampleOpen}
        title={t('qa.spc.sampleTitle')}
        onOk={submitSample}
        onCancel={() => setSampleOpen(false)}
        okText={t('common.submit')}
        cancelText={t('common.cancel')}
        destroyOnClose
      >
        <Form form={sampleForm} layout="vertical">
          <Form.Item
            name="ruleId"
            label={t('qa.spc.field.rule')}
            rules={[{ required: true, message: t('qa.spc.required.rule') }]}
          >
            <Select
              showSearch
              optionFilterProp="label"
              options={rules
                .filter((rule) => rule.status === 'ENABLED')
                .map((rule) => ({ value: rule.id, label: `${rule.ruleCode} ${rule.ruleName}` }))}
            />
          </Form.Item>
          <Space size="middle" wrap>
            <Form.Item
              name="subgroupNo"
              label={t('qa.spc.field.subgroupNo')}
              rules={[{ required: true, message: t('qa.spc.required.subgroupNo') }]}
            >
              <InputNumber min={1} style={{ width: 120 }} />
            </Form.Item>
            <Form.Item name="sampleSeq" label={t('qa.spc.field.sampleSeq')}>
              <InputNumber min={1} style={{ width: 120 }} />
            </Form.Item>
            <Form.Item
              name="measuredValue"
              label={t('qa.spc.col.measuredValue')}
              rules={[{ required: true, message: t('qa.spc.required.measuredValue') }]}
            >
              <InputNumber style={{ width: 160 }} />
            </Form.Item>
          </Space>
          <Alert type="info" showIcon message={t('qa.spc.sampleHint')} />
        </Form>
      </Modal>
    </Space>
  );
}

/** 质量看板面板 */
function BoardPanel() {
  const { t } = useI18n();
  const [board, setBoard] = useState<MesQualityBoard | null>(null);
  const [loading, setLoading] = useState(false);
  const [boardDate, setBoardDate] = useState(dayjs());

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setBoard(await fetchMesQualityBoard({ boardDate: boardDate.format('YYYY-MM-DD') }));
    } finally {
      setLoading(false);
    }
  }, [boardDate]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Typography.Title level={5} style={{ margin: 0 }}>
          {t('qa.board.title')}
        </Typography.Title>
        <DatePicker
          allowClear={false}
          value={boardDate}
          onChange={(value) => setBoardDate(value ?? dayjs())}
        />
      </Space>
      <Card loading={loading}>
        <Row gutter={[16, 16]}>
          <Col xs={24} sm={12} md={6}>
            <Statistic
              title={t('qa.board.inspectionTasks')}
              value={board?.inspectionTaskCount ?? 0}
            />
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Statistic title={t('qa.board.pendingTasks')} value={board?.pendingTaskCount ?? 0} />
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Statistic
              title={t('qa.board.failedTasks')}
              value={board?.failedTaskCount ?? 0}
              valueStyle={{ color: '#cf1322' }}
            />
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Statistic
              title={t('qa.board.firstPassRate')}
              value={board?.firstArticlePassRate ?? 0}
              suffix="%"
              precision={2}
            />
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Statistic
              title={t('qa.board.ncrOpen')}
              value={board?.ncrOpenCount ?? 0}
              valueStyle={{ color: '#d46b08' }}
            />
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Statistic title={t('qa.board.ncrClosed')} value={board?.ncrClosedCount ?? 0} />
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Statistic title={t('qa.board.dispositions')} value={board?.dispositionCount ?? 0} />
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Statistic title={t('qa.board.reworkOpen')} value={board?.reworkOpenCount ?? 0} />
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Statistic
              title={t('qa.board.spcAlert')}
              value={board?.spcAlertCount ?? 0}
              valueStyle={{ color: '#cf1322' }}
            />
          </Col>
        </Row>
      </Card>
    </Space>
  );
}

/** 车间质量页 */
export default function QualityPage({ initialTab = 'plan' }: { initialTab?: QualityTab }) {
  const { t } = useI18n();
  const [tab, setTab] = useState<QualityTab>(initialTab);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const items: TabsProps['items'] = [
    { key: 'plan', label: t('qa.tab.plan'), children: <PlanPanel /> },
    {
      key: 'first-article',
      label: t('qa.tab.firstArticle'),
      children: <InspectionPanel taskType="FIRST_ARTICLE" withGate />,
    },
    { key: 'ipqc', label: t('qa.tab.ipqc'), children: <InspectionPanel taskType="IPQC" /> },
    { key: 'ncr', label: t('qa.tab.ncr'), children: <NcrPanel /> },
    { key: 'disposition', label: t('qa.tab.disposition'), children: <DispositionPanel /> },
    { key: 'rework', label: t('qa.tab.rework'), children: <ReworkPanel /> },
    { key: 'spc', label: t('qa.tab.spc'), children: <SpcPanel /> },
    { key: 'board', label: t('qa.tab.board'), children: <BoardPanel /> },
  ];

  return (
    <Tabs
      activeKey={tab}
      onChange={(key) => setTab(key as QualityTab)}
      items={items}
      destroyInactiveTabPane
    />
  );
}
