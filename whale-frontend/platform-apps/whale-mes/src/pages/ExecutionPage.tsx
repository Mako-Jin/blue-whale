// MES 生产执行页：工序任务开工 / 暂停 / 恢复 / 完工 / 报废与扫码报工
import { useCallback, useEffect, useState } from 'react';
import {
  Button,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import type { TableProps } from 'antd';
import {
  listMesMasterDataOptions,
  pageMesTasks,
  reportMesProduction,
  runMesTaskAction,
  type MesMasterData,
  type MesReportInput,
  type MesTask,
  type MesTaskAction,
  type MesTaskStatus,
} from '../api/mes';
import { hasPermission } from '../utils/permission';
import { useI18n } from '../i18n';
import type { MessageKey } from '../i18n/messages';

/** 任务状态文案：只存词条键，渲染期现翻 */
const TASK_STATUS_LABEL_KEYS: Record<MesTaskStatus, MessageKey> = {
  PLANNED: 'taskStatus.PLANNED',
  DISPATCHED: 'taskStatus.DISPATCHED',
  IN_PROGRESS: 'taskStatus.IN_PROGRESS',
  PAUSED: 'taskStatus.PAUSED',
  COMPLETED: 'taskStatus.COMPLETED',
  SCRAPPED: 'taskStatus.SCRAPPED',
};

/** 任务状态标签颜色 */
const TASK_STATUS_COLOR: Record<MesTaskStatus, string> = {
  PLANNED: 'default',
  DISPATCHED: 'blue',
  IN_PROGRESS: 'processing',
  PAUSED: 'orange',
  COMPLETED: 'green',
  SCRAPPED: 'red',
};

/** 执行筛选状态：只看可执行任务 */
const EXECUTABLE_STATUS: MesTaskStatus[] = [
  'DISPATCHED',
  'IN_PROGRESS',
  'PAUSED',
  'COMPLETED',
  'SCRAPPED',
];

/** 数量展示 */
function formatQuantity(value?: number | string): string {
  return value === undefined || value === null ? '-' : String(value);
}

/** 报工表单值 */
interface ReportFormValues {
  reportQuantity: number;
  qualifiedQuantity: number;
  defectQuantity: number;
  reporter?: string;
  remark?: string;
  defects?: Array<{ defectCode: string; quantity: number }>;
}

/** 报废表单值 */
interface ScrapFormValues {
  quantity: number;
  remark: string;
}

/** 生产执行页 */
export default function ExecutionPage() {
  const { t } = useI18n();
  const [tasks, setTasks] = useState<MesTask[]>([]);
  const [status, setStatus] = useState<MesTaskStatus | undefined>('DISPATCHED');
  const [loading, setLoading] = useState(false);
  const [defectOptions, setDefectOptions] = useState<MesMasterData[]>([]);
  const [reportTask, setReportTask] = useState<MesTask | null>(null);
  const [scrapTask, setScrapTask] = useState<MesTask | null>(null);
  const [reportForm] = Form.useForm<ReportFormValues>();
  const [scrapForm] = Form.useForm<ScrapFormValues>();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageMesTasks({ status });
      setTasks(page.records);
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    void (async () => {
      setDefectOptions(await listMesMasterDataOptions('defect-code'));
    })();
  }, []);

  const handleAction = async (task: MesTask, action: MesTaskAction) => {
    try {
      await runMesTaskAction(task.id, action);
      message.success(
        t('exec.actionSubmitted', {
          status: t(TASK_STATUS_LABEL_KEYS[task.status]),
          action,
        }),
      );
      await load();
    } catch {
      message.error(t('exec.actionFailed'));
    }
  };

  const openReport = (task: MesTask) => {
    setReportTask(task);
    reportForm.resetFields();
    reportForm.setFieldsValue({
      reportQuantity: 0,
      qualifiedQuantity: 0,
      defectQuantity: 0,
      defects: [],
    });
  };

  const submitReport = async () => {
    if (!reportTask) return;
    const values = await reportForm.validateFields().catch(() => null);
    if (!values) return;
    try {
      const input: MesReportInput = {
        taskId: reportTask.id,
        reportQuantity: values.reportQuantity,
        qualifiedQuantity: values.qualifiedQuantity,
        defectQuantity: values.defectQuantity,
        reporter: values.reporter || undefined,
        remark: values.remark || undefined,
        defects: values.defects?.filter((item) => item?.defectCode && item.quantity > 0),
      };
      await reportMesProduction(input);
      message.success(t('exec.reportSuccess'));
      setReportTask(null);
      await load();
    } catch {
      message.error(t('exec.reportFailed'));
    }
  };

  const openScrap = (task: MesTask) => {
    setScrapTask(task);
    scrapForm.resetFields();
    scrapForm.setFieldsValue({ quantity: 0, remark: '' });
  };

  const submitScrap = async () => {
    if (!scrapTask) return;
    const values = await scrapForm.validateFields().catch(() => null);
    if (!values) return;
    try {
      await runMesTaskAction(scrapTask.id, 'scrap', {
        quantity: values.quantity,
        remark: values.remark,
      });
      message.success(t('exec.scrapSuccess'));
      setScrapTask(null);
      await load();
    } catch {
      message.error(t('exec.scrapFailed'));
    }
  };

  const columns: TableProps<MesTask>['columns'] = [
    { title: t('board.taskNo'), dataIndex: 'taskNo', key: 'taskNo', width: 190 },
    {
      title: t('common.workOrderCode'),
      dataIndex: 'workOrderCode',
      key: 'workOrderCode',
      width: 140,
    },
    {
      title: t('common.operation'),
      key: 'operation',
      width: 160,
      render: (_, record) =>
        `${record.operationCode ?? ''} ${record.operationName ?? ''}`.trim() || '-',
    },
    {
      title: t('exec.dispatchedCompleted'),
      key: 'quantity',
      width: 150,
      render: (_, record) =>
        `${formatQuantity(record.dispatchedQuantity)} / ${formatQuantity(record.completedQuantity)}`,
    },
    {
      title: t('exec.reported'),
      key: 'reportedQuantity',
      width: 140,
      render: (_, record) =>
        t('exec.reportedDetail', {
          reported: formatQuantity(record.reportedQuantity),
          qualified: formatQuantity(record.qualifiedQuantity),
          defect: formatQuantity(record.defectQuantity),
        }),
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (value) => {
        const current = value as MesTaskStatus;
        return (
          <Tag color={TASK_STATUS_COLOR[current]}>
            {TASK_STATUS_LABEL_KEYS[current] ? t(TASK_STATUS_LABEL_KEYS[current]) : current}
          </Tag>
        );
      },
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 300,
      render: (_, record) => {
        if (!hasPermission('sys:mes:execution:action')) return null;
        return (
          <Space size="small" wrap>
            {record.status === 'DISPATCHED' ? (
              <Button type="link" size="small" onClick={() => handleAction(record, 'start')}>
                {t('exec.start')}
              </Button>
            ) : null}
            {record.status === 'IN_PROGRESS' ? (
              <Button type="link" size="small" onClick={() => handleAction(record, 'pause')}>
                {t('exec.pause')}
              </Button>
            ) : null}
            {record.status === 'PAUSED' ? (
              <Button type="link" size="small" onClick={() => handleAction(record, 'resume')}>
                {t('exec.resume')}
              </Button>
            ) : null}
            {record.status === 'IN_PROGRESS' || record.status === 'PAUSED' ? (
              <>
                {hasPermission('sys:mes:execution:report') ? (
                  <Button type="link" size="small" onClick={() => openReport(record)}>
                    {t('exec.report')}
                  </Button>
                ) : null}
                <Popconfirm
                  title={t('exec.confirmComplete')}
                  okText={t('exec.complete')}
                  cancelText={t('common.cancel')}
                  onConfirm={() => handleAction(record, 'complete')}
                >
                  <Button type="link" size="small">
                    {t('exec.complete')}
                  </Button>
                </Popconfirm>
              </>
            ) : null}
            {record.status === 'DISPATCHED' ||
            record.status === 'IN_PROGRESS' ||
            record.status === 'PAUSED' ? (
              <Button type="link" size="small" danger onClick={() => openScrap(record)}>
                {t('exec.scrap')}
              </Button>
            ) : null}
          </Space>
        );
      },
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Typography.Title level={5} style={{ margin: 0 }}>
          {t('exec.title')}
        </Typography.Title>
        <Select
          allowClear
          placeholder={t('common.status')}
          style={{ width: 160 }}
          value={status}
          onChange={(value) => setStatus(value as MesTaskStatus | undefined)}
          options={EXECUTABLE_STATUS.map((value) => ({
            value,
            label: t(TASK_STATUS_LABEL_KEYS[value]),
          }))}
        />
      </Space>
      <Table<MesTask>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={tasks}
        scroll={{ x: 1300 }}
      />
      <Modal
        open={reportTask !== null}
        title={t('exec.reportTitle', { no: reportTask?.taskNo ?? '' })}
        onOk={submitReport}
        onCancel={() => setReportTask(null)}
        okText={t('common.submit')}
        cancelText={t('common.cancel')}
        destroyOnClose
      >
        <Form form={reportForm} layout="vertical">
          <Form.Item
            name="reportQuantity"
            label={t('exec.reportQuantity')}
            rules={[{ required: true, message: t('exec.reportQtyRequired') }]}
          >
            <InputNumber min={0.0001} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item
            name="qualifiedQuantity"
            label={t('exec.qualified')}
            dependencies={['reportQuantity', 'defectQuantity']}
            rules={[
              { required: true, message: t('exec.qualifiedRequired') },
              ({ getFieldValue }) => ({
                validator: (_, value) => {
                  const report = getFieldValue('reportQuantity') as number;
                  const defect = getFieldValue('defectQuantity') as number;
                  if (!value || !report) return Promise.resolve();
                  return Number(value) + Number(defect || 0) === Number(report)
                    ? Promise.resolve()
                    : Promise.reject(new Error(t('exec.quantityMismatch')));
                },
              }),
            ]}
          >
            <InputNumber min={0} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item
            name="defectQuantity"
            label={t('exec.defect')}
            dependencies={['reportQuantity', 'qualifiedQuantity']}
            rules={[
              { required: true, message: t('exec.defectRequired') },
              ({ getFieldValue }) => ({
                validator: (_, value) => {
                  const report = getFieldValue('reportQuantity') as number;
                  const qualified = getFieldValue('qualifiedQuantity') as number;
                  if (!value || !report) return Promise.resolve();
                  return Number(value) + Number(qualified || 0) === Number(report)
                    ? Promise.resolve()
                    : Promise.reject(new Error(t('exec.quantityMismatch')));
                },
              }),
            ]}
          >
            <InputNumber min={0} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="reporter" label={t('exec.reporter')}>
            <Input maxLength={64} placeholder={t('exec.reporterPlaceholder')} />
          </Form.Item>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={2} maxLength={255} />
          </Form.Item>
          <Form.List name="defects">
            {(fields, { add, remove }) => (
              <Space direction="vertical" style={{ width: '100%' }}>
                {fields.map((field) => (
                  <Space key={field.key} align="baseline" style={{ width: '100%' }}>
                    <Form.Item
                      name={[field.name, 'defectCode']}
                      rules={[{ required: true, message: t('exec.defectCodeRequired') }]}
                    >
                      <Select
                        placeholder={t('exec.defectCode')}
                        style={{ width: 180 }}
                        showSearch
                        optionFilterProp="label"
                        options={defectOptions.map((item) => ({
                          value: item.code,
                          label: `${item.code} ${item.name}`.trim(),
                        }))}
                      />
                    </Form.Item>
                    <Form.Item
                      name={[field.name, 'quantity']}
                      rules={[{ required: true, message: t('exec.defectRequired') }]}
                    >
                      <InputNumber
                        min={0.0001}
                        placeholder={t('common.quantity')}
                        style={{ width: 120 }}
                      />
                    </Form.Item>
                    <Button type="link" danger onClick={() => remove(field.name)}>
                      {t('exec.remove')}
                    </Button>
                  </Space>
                ))}
                <Button type="dashed" onClick={() => add()} block>
                  {t('exec.addDefect')}
                </Button>
              </Space>
            )}
          </Form.List>
        </Form>
      </Modal>
      <Modal
        open={scrapTask !== null}
        title={t('exec.scrapTitle', { no: scrapTask?.taskNo ?? '' })}
        onOk={submitScrap}
        onCancel={() => setScrapTask(null)}
        okText={t('common.submit')}
        cancelText={t('common.cancel')}
        okButtonProps={{ danger: true }}
        destroyOnClose
      >
        <Form form={scrapForm} layout="vertical">
          <Form.Item
            name="quantity"
            label={t('exec.scrapQuantity')}
            rules={[{ required: true, message: t('exec.scrapQtyRequired') }]}
          >
            <InputNumber min={0.0001} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item
            name="remark"
            label={t('exec.scrapReason')}
            rules={[{ required: true, message: t('exec.scrapReasonRequired') }]}
          >
            <Input.TextArea rows={3} maxLength={255} />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}
