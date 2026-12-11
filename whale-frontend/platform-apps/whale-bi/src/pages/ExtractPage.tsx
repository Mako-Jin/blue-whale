// 抽取任务（M5）：EXTRACT 数据集按水位同步到自有宽表，运行时与对账都会留痕。
//
// 前端只配置任务参数与触发；建表、水位推进、幂等删除窗口全部由后端负责，
// 避免「前端传表名/SQL」把宽表写入面暴露给浏览器。

import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  App as AntdApp,
  Button,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Radio,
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
  checkExtractTask,
  createExtractTask,
  deleteExtractTask,
  listExtractChecks,
  listExtractRuns,
  pageDatasets,
  pageExtractTasks,
  runExtractTask,
  updateExtractTask,
  type Dataset,
  type ExtractCheck,
  type ExtractMode,
  type ExtractRun,
  type ExtractTask,
  type ExtractTaskPayload,
} from '../api/bi';
import { errorText } from '../api/client';
import { format, messages as m } from '../messages';

/** 抽取任务表单值 */
interface ExtractFormValues {
  datasetId: string;
  extractMode: ExtractMode;
  watermarkField?: string;
  batchSize?: number;
  cron?: string;
  status?: boolean;
  description?: string;
}

/** 运行与对账记录 */
interface RecordsState {
  task: ExtractTask | null;
  runs: ExtractRun[];
  checks: ExtractCheck[];
  loading: boolean;
}

/** 最近结果标签 */
function statusTag(task: ExtractTask) {
  if (task.lastStatus === 'SUCCESS') {
    return <Tag color="green">{m.exStatusSuccess}</Tag>;
  }
  if (task.lastStatus === 'FAILED') {
    return (
      <Tag color="red" title={task.lastError ?? undefined}>
        {m.exStatusFailed}
      </Tag>
    );
  }
  return <Tag>{m.exStatusNever}</Tag>;
}

/** 抽取任务页 */
export default function ExtractPage() {
  const { message } = AntdApp.useApp();
  const [form] = Form.useForm<ExtractFormValues>();
  const [tasks, setTasks] = useState<ExtractTask[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [datasets, setDatasets] = useState<Dataset[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ExtractTask | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [runningId, setRunningId] = useState<string | null>(null);
  const [records, setRecords] = useState<RecordsState>({
    task: null,
    runs: [],
    checks: [],
    loading: false,
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await pageExtractTasks({ current: page, size: 10 });
      setTasks(result.records ?? []);
      setTotal(Number(result.total ?? 0));
      setError(null);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    void load();
  }, [load]);

  const loadDatasets = useCallback(async () => {
    try {
      const result = await pageDatasets({ current: 1, size: 200 });
      setDatasets((result.records ?? []).filter((item) => item.sourceMode === 'EXTRACT'));
    } catch {
      setDatasets([]);
    }
  }, []);

  useEffect(() => {
    void loadDatasets();
  }, [loadDatasets]);

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({ extractMode: 'INCREMENT', batchSize: 2000, status: true });
    setModalOpen(true);
  };

  const openEdit = (task: ExtractTask) => {
    setEditing(task);
    form.resetFields();
    form.setFieldsValue({
      datasetId: task.datasetId,
      extractMode: task.extractMode,
      watermarkField: task.watermarkField ?? undefined,
      batchSize: Number(task.batchSize ?? 2000),
      cron: task.cron ?? undefined,
      status: task.status === 1,
      description: task.description ?? undefined,
    });
    setModalOpen(true);
  };

  const submit = async () => {
    const values = await form.validateFields();
    if (values.extractMode === 'INCREMENT' && !values.watermarkField?.trim()) {
      message.error(m.exFormWatermarkHint);
      return;
    }
    const payload: ExtractTaskPayload = {
      datasetId: values.datasetId,
      extractMode: values.extractMode,
      watermarkField:
        values.extractMode === 'INCREMENT' ? values.watermarkField?.trim() : undefined,
      batchSize: values.batchSize,
      cron: values.cron?.trim() || undefined,
      status: values.status === false ? 0 : 1,
      description: values.description?.trim() || undefined,
    };
    setSubmitting(true);
    try {
      if (editing) {
        await updateExtractTask(editing.id, payload);
      } else {
        await createExtractTask(payload);
      }
      message.success(m.exSaved);
      setModalOpen(false);
      await load();
    } catch (err) {
      message.error(errorText(err));
    } finally {
      setSubmitting(false);
    }
  };

  const remove = async (task: ExtractTask) => {
    try {
      await deleteExtractTask(task.id);
      message.success(m.exDeleted);
      await load();
    } catch (err) {
      message.error(errorText(err));
    }
  };

  const run = async (task: ExtractTask) => {
    setRunningId(task.id);
    try {
      const result = await runExtractTask(task.id);
      message.success(format.exRan(Number(result.writtenRows ?? 0)));
      await load();
    } catch (err) {
      message.error(`${m.exRunFailed}：${errorText(err)}`);
    } finally {
      setRunningId(null);
    }
  };

  const check = async (task: ExtractTask) => {
    try {
      const result = await checkExtractTask(task.id);
      if (result.matched) {
        message.success(format.exChecked(true, result.message ?? ''));
      } else {
        message.warning(format.exChecked(false, result.message ?? ''));
      }
      await load();
    } catch (err) {
      message.error(errorText(err));
    }
  };

  const openRecords = async (task: ExtractTask) => {
    setRecords({ task, runs: [], checks: [], loading: true });
    try {
      const [runs, checks] = await Promise.all([
        listExtractRuns(task.id, 20),
        listExtractChecks(task.id, 20),
      ]);
      setRecords({ task, runs, checks, loading: false });
    } catch (err) {
      message.error(errorText(err));
      setRecords({ task, runs: [], checks: [], loading: false });
    }
  };

  const columns: ColumnsType<ExtractTask> = [
    {
      title: m.exColumnDataset,
      key: 'dataset',
      width: 220,
      render: (_value, record) => (
        <Space direction="vertical" size={0}>
          <Typography.Text strong>{record.datasetName || '-'}</Typography.Text>
          <Typography.Text type="secondary">{record.datasetCode || '-'}</Typography.Text>
        </Space>
      ),
    },
    {
      title: m.exColumnMode,
      dataIndex: 'extractMode',
      width: 150,
      render: (value: ExtractMode) =>
        value === 'FULL' ? m.exModeFull : m.exModeIncrement,
    },
    {
      title: m.exColumnWatermark,
      dataIndex: 'watermarkField',
      width: 130,
      render: (value?: string | null) => value || '-',
    },
    {
      title: m.exColumnLastWatermark,
      dataIndex: 'lastWatermark',
      width: 180,
      render: (value?: string | null) => value || '-',
    },
    {
      title: m.exColumnTable,
      dataIndex: 'extractTable',
      width: 240,
      render: (value?: string | null) => value || '-',
    },
    {
      title: m.exColumnLastStatus,
      key: 'lastStatus',
      width: 150,
      render: (_value, record) => (
        <Space direction="vertical" size={0}>
          {statusTag(record)}
          <Typography.Text type="secondary">
            {Number(record.lastRows ?? 0)} 行 / {Number(record.lastCostMs ?? 0)} ms
          </Typography.Text>
        </Space>
      ),
    },
    {
      title: m.exColumnLastRunAt,
      dataIndex: 'lastRunAt',
      width: 170,
      render: (value?: string | null) => value || '-',
    },
    {
      title: '操作',
      key: 'actions',
      width: 320,
      render: (_value, record) => (
        <Space size={4} wrap>
          <Popconfirm title={m.exRunConfirm} onConfirm={() => void run(record)}>
            <Button type="link" size="small" loading={runningId === record.id}>
              {m.exRun}
            </Button>
          </Popconfirm>
          <Button type="link" size="small" onClick={() => void check(record)}>
            {m.exCheck}
          </Button>
          <Button type="link" size="small" onClick={() => void openRecords(record)}>
            {m.exHistory}
          </Button>
          <Button type="link" size="small" onClick={() => openEdit(record)}>
            {m.commonEdit}
          </Button>
          <Popconfirm
            title={format.exDeleteConfirm(record.datasetName || record.datasetCode || '')}
            onConfirm={() => void remove(record)}
          >
            <Button type="link" size="small" danger>
              {m.commonDelete}
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const runColumns: ColumnsType<ExtractRun> = [
    { title: '开始时间', dataIndex: 'startedAt', width: 170, render: (v?: string) => v || '-' },
    {
      title: '结果',
      dataIndex: 'status',
      width: 90,
      render: (value: string) =>
        value === 'SUCCESS' ? (
          <Tag color="green">{m.exStatusSuccess}</Tag>
        ) : (
          <Tag color="red">{m.exStatusFailed}</Tag>
        ),
    },
    { title: m.exColumnMode, dataIndex: 'extractMode', width: 110 },
    { title: m.exRows, dataIndex: 'writtenRows', width: 90 },
    { title: m.exWatermarkBefore, dataIndex: 'watermarkBefore', width: 170, render: (v?: string) => v || '-' },
    { title: m.exWatermarkAfter, dataIndex: 'watermarkAfter', width: 170, render: (v?: string) => v || '-' },
    { title: m.exCost, dataIndex: 'costMs', width: 90, render: (v: number) => `${v} ms` },
    { title: m.exLastError, dataIndex: 'errorMessage', render: (v?: string) => v || '-' },
  ];

  const checkColumns: ColumnsType<ExtractCheck> = [
    { title: '时间', dataIndex: 'checkedAt', width: 170, render: (v?: string) => v || '-' },
    {
      title: '结果',
      dataIndex: 'matched',
      width: 90,
      render: (value: boolean) =>
        value ? <Tag color="green">{m.exMatched}</Tag> : <Tag color="orange">{m.exMismatch}</Tag>,
    },
    { title: m.exSourceRows, dataIndex: 'sourceRows', width: 110 },
    { title: m.exTargetRows, dataIndex: 'targetRows', width: 110 },
    { title: m.exSourceSum, dataIndex: 'sourceSum', width: 110, render: (v?: string) => v ?? '-' },
    { title: m.exTargetSum, dataIndex: 'targetSum', width: 110, render: (v?: string) => v ?? '-' },
    { title: '说明', dataIndex: 'message', render: (v?: string) => v || '-' },
  ];

  return (
    <div className="bi-page">
      <Typography.Title level={4}>{m.exTitle}</Typography.Title>
      <Typography.Paragraph type="secondary">{m.exIntro}</Typography.Paragraph>
      {error ? <Alert type="error" showIcon message={error} style={{ marginBottom: 12 }} /> : null}
      <Space style={{ marginBottom: 12 }}>
        <Button type="primary" onClick={openCreate}>
          {m.exCreate}
        </Button>
        <Typography.Text type="secondary">{m.exNoDataset}</Typography.Text>
      </Space>
      <Table<ExtractTask>
        rowKey="id"
        size="middle"
        loading={loading}
        columns={columns}
        dataSource={tasks}
        scroll={{ x: 1500 }}
        pagination={{
          current: page,
          pageSize: 10,
          total,
          showSizeChanger: false,
          onChange: setPage,
        }}
      />
      <Modal
        open={modalOpen}
        title={editing ? m.exEdit : m.exCreate}
        confirmLoading={submitting}
        onOk={() => void submit()}
        onCancel={() => setModalOpen(false)}
        destroyOnClose
        width={640}
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="datasetId"
            label={m.exFormDataset}
            rules={[{ required: true, message: format.required(m.exFormDataset) }]}
          >
            <Select
              showSearch
              disabled={Boolean(editing)}
              placeholder={m.exFormDatasetPlaceholder}
              optionFilterProp="label"
              options={datasets.map((item) => ({
                value: item.id,
                label: format.dsOption(item.name, item.code),
              }))}
            />
          </Form.Item>
          <Form.Item name="extractMode" label={m.exFormMode} rules={[{ required: true }]}>
            <Radio.Group>
              <Radio value="INCREMENT">{m.exModeIncrement}</Radio>
              <Radio value="FULL">{m.exModeFull}</Radio>
            </Radio.Group>
          </Form.Item>
          <Form.Item name="watermarkField" label={m.exFormWatermark} extra={m.exFormWatermarkHint}>
            <Input placeholder="updated_at" maxLength={64} />
          </Form.Item>
          <Form.Item name="batchSize" label={m.exFormBatch}>
            <InputNumber min={100} max={20000} step={100} style={{ width: 200 }} />
          </Form.Item>
          <Form.Item name="cron" label={m.exFormCron} extra={m.exFormCronHint}>
            <Input placeholder="0 0/30 * * * ?" maxLength={64} />
          </Form.Item>
          <Form.Item name="status" label={m.exFormStatus} valuePropName="checked">
            <Switch />
          </Form.Item>
          <Form.Item name="description" label={m.exFormDescription}>
            <Input maxLength={500} />
          </Form.Item>
        </Form>
      </Modal>
      <Modal
        open={records.task !== null}
        title={`${m.exHistory} · ${records.task?.datasetName ?? ''}`}
        footer={null}
        width={1000}
        onCancel={() => setRecords({ task: null, runs: [], checks: [], loading: false })}
      >
        <Tabs
          items={[
            {
              key: 'runs',
              label: m.exHistory,
              children: (
                <Table<ExtractRun>
                  rowKey="id"
                  size="small"
                  loading={records.loading}
                  columns={runColumns}
                  dataSource={records.runs}
                  locale={{ emptyText: m.exEmptyRuns }}
                  pagination={false}
                  scroll={{ x: 1000 }}
                />
              ),
            },
            {
              key: 'checks',
              label: m.exCheckHistory,
              children: (
                <Table<ExtractCheck>
                  rowKey="id"
                  size="small"
                  loading={records.loading}
                  columns={checkColumns}
                  dataSource={records.checks}
                  locale={{ emptyText: m.exEmptyChecks }}
                  pagination={false}
                  scroll={{ x: 800 }}
                />
              ),
            },
          ]}
        />
      </Modal>
    </div>
  );
}
