// 预聚合（M5b）：把常查的「维度 + 度量」组合预计算成汇总表。
//
// 前端只配置维度/度量与刷新方式；汇总表名、建表、按租户重算全部由后端负责。
// 命中判定也在后端：维度或聚合对不上时自动回落明细，前端不参与“要不要走汇总表”的决策。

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
  createPreAggregate,
  deletePreAggregate,
  getDataset,
  pageDatasets,
  pagePreAggregates,
  refreshPreAggregate,
  updatePreAggregate,
  type Dataset,
  type DatasetField,
  type PreAggregate,
  type PreAggregateAgg,
  type PreAggregatePayload,
  type RefreshMode,
} from '../api/bi';
import { errorText } from '../api/client';
import { format, messages as m } from '../messages';

/** 预聚合表单值 */
interface PreAggregateFormValues {
  datasetId: string;
  code: string;
  name: string;
  dimensions?: string[];
  measures?: Array<{ field: string; agg: PreAggregateAgg }>;
  refreshMode: RefreshMode;
  cron?: string;
  status?: boolean;
  description?: string;
}

/** 可二次汇总的聚合选项 */
const AGG_OPTIONS: Array<{ value: PreAggregateAgg; label: string }> = [
  { value: 'SUM', label: 'SUM（求和）' },
  { value: 'COUNT', label: 'COUNT（计数）' },
  { value: 'MAX', label: 'MAX（最大）' },
  { value: 'MIN', label: 'MIN（最小）' },
];

/** 最近刷新结果标签 */
function lastStatusTag(item: PreAggregate) {
  if (item.lastStatus === 'SUCCESS') {
    return <Tag color="green">{m.paStatusSuccess}</Tag>;
  }
  if (item.lastStatus === 'FAILED') {
    return (
      <Tag color="red" title={item.lastError ?? undefined}>
        {m.paStatusFailed}
      </Tag>
    );
  }
  return <Tag>{m.paStatusNever}</Tag>;
}

/** 字段下拉选项文本 */
function fieldOption(field: DatasetField): { value: string; label: string } {
  const label = field.label && field.label !== field.key
    ? `${field.key}（${field.label}）`
    : field.key;
  return { value: field.key, label };
}

/** 预聚合页 */
export default function PreAggregatePage() {
  const { message } = AntdApp.useApp();
  const [form] = Form.useForm<PreAggregateFormValues>();
  const [items, setItems] = useState<PreAggregate[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [datasets, setDatasets] = useState<Dataset[]>([]);
  const [datasetFilter, setDatasetFilter] = useState<string | undefined>(undefined);
  const [fields, setFields] = useState<DatasetField[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<PreAggregate | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await pagePreAggregates({ current: page, size: 10, datasetId: datasetFilter });
      setItems(result.records);
      setTotal(Number(result.total));
    } catch (exception) {
      setError(errorText(exception));
    } finally {
      setLoading(false);
    }
  }, [page, datasetFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    pageDatasets({ current: 1, size: 200 })
      .then((result) => setDatasets(result.records))
      .catch(() => setDatasets([]));
  }, []);

  const loadFields = useCallback(async (datasetId: string) => {
    try {
      const dataset = await getDataset(datasetId);
      setFields(dataset.fields ?? []);
    } catch {
      setFields([]);
    }
  }, []);

  const openCreate = () => {
    setEditing(null);
    setFields([]);
    form.resetFields();
    form.setFieldsValue({ refreshMode: 'MANUAL', status: true });
    setModalOpen(true);
  };

  const openEdit = (item: PreAggregate) => {
    setEditing(item);
    void loadFields(item.datasetId);
    form.setFieldsValue({
      datasetId: item.datasetId,
      code: item.code,
      name: item.name,
      dimensions: item.dimensions,
      measures: item.measures,
      refreshMode: item.refreshMode,
      cron: item.cron ?? undefined,
      status: item.status === 1,
      description: item.description ?? undefined,
    });
    setModalOpen(true);
  };

  const submit = async () => {
    const values = await form.validateFields();
    const payload: PreAggregatePayload = {
      datasetId: values.datasetId,
      code: values.code.trim(),
      name: values.name.trim(),
      dimensions: values.dimensions ?? [],
      measures: values.measures ?? [],
      refreshMode: values.refreshMode,
      cron: values.cron?.trim() || undefined,
      status: values.status === false ? 0 : 1,
      description: values.description?.trim() || undefined,
    };
    setSubmitting(true);
    try {
      if (editing) {
        await updatePreAggregate(editing.id, payload);
      } else {
        await createPreAggregate(payload);
      }
      message.success(m.paSaved);
      setModalOpen(false);
      await load();
    } catch (exception) {
      message.error(errorText(exception));
    } finally {
      setSubmitting(false);
    }
  };

  const doRefresh = async (item: PreAggregate) => {
    setBusyId(item.id);
    try {
      const updated = await refreshPreAggregate(item.id);
      message.success(format.paRefreshed(Number(updated.lastRows)));
      await load();
    } catch (exception) {
      message.error(`${m.paRefreshFailed}：${errorText(exception)}`);
    } finally {
      setBusyId(null);
    }
  };

  const doDelete = async (item: PreAggregate) => {
    setBusyId(item.id);
    try {
      await deletePreAggregate(item.id);
      message.success(m.paDeleted);
      await load();
    } catch (exception) {
      message.error(errorText(exception));
    } finally {
      setBusyId(null);
    }
  };

  const columns: ColumnsType<PreAggregate> = [
    {
      title: m.paColumnDataset,
      dataIndex: 'datasetName',
      render: (_, item) => item.datasetName ?? item.datasetCode ?? item.datasetId,
    },
    {
      title: m.paColumnName,
      dataIndex: 'name',
      render: (_, item) => (
        <Space direction="vertical" size={0}>
          <span>{item.name}</span>
          <Typography.Text type="secondary">{item.code}</Typography.Text>
        </Space>
      ),
    },
    {
      title: m.paColumnDimensions,
      dataIndex: 'dimensions',
      render: (dimensions: string[]) => (
        <Space size={[4, 4]} wrap>
          {dimensions.map((dimension) => (
            <Tag key={dimension}>{dimension}</Tag>
          ))}
        </Space>
      ),
    },
    {
      title: m.paColumnMeasures,
      dataIndex: 'measures',
      render: (_, item) => (
        <Space size={[4, 4]} wrap>
          {item.measures.map((measure) => (
            <Tag key={`${measure.field}-${measure.agg}`} color="blue">
              {format.paMeasureLabel(measure.field, measure.agg)}
            </Tag>
          ))}
        </Space>
      ),
    },
    {
      title: m.paColumnMode,
      dataIndex: 'refreshMode',
      width: 150,
      render: (_, item) => (
        <Space direction="vertical" size={0}>
          <span>{item.refreshMode === 'CRON' ? m.paModeCron : m.paModeManual}</span>
          {item.refreshMode === 'CRON' && (
            <Typography.Text type="secondary">{item.cron}</Typography.Text>
          )}
        </Space>
      ),
    },
    {
      title: m.paColumnLastStatus,
      dataIndex: 'lastStatus',
      width: 160,
      render: (_, item) => (
        <Space direction="vertical" size={0}>
          {lastStatusTag(item)}
          <Typography.Text type="secondary">
            {m.paColumnLastRows}：{item.lastRows}
          </Typography.Text>
        </Space>
      ),
    },
    {
      title: m.paColumnLastRefresh,
      dataIndex: 'lastRefreshAt',
      width: 180,
      render: (value: string | null) => value ?? '—',
    },
    {
      title: '操作',
      key: 'actions',
      width: 200,
      render: (_, item) => (
        <Space>
          <Popconfirm title={m.paRefreshConfirm} onConfirm={() => void doRefresh(item)}>
            <Button size="small" loading={busyId === item.id}>
              {m.paRefresh}
            </Button>
          </Popconfirm>
          <Button size="small" onClick={() => openEdit(item)}>
            编辑
          </Button>
          <Popconfirm
            title={format.paDeleteConfirm(item.name)}
            onConfirm={() => void doDelete(item)}
          >
            <Button size="small" danger>
              删除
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
            {m.paTitle}
          </Typography.Title>
          <Typography.Text type="secondary">{m.paIntro}</Typography.Text>
        </Space>
        <Space>
          <Select
            allowClear
            placeholder="按数据集筛选"
            style={{ width: 220 }}
            value={datasetFilter}
            onChange={(value) => {
              setPage(1);
              setDatasetFilter(value);
            }}
            options={datasets.map((dataset) => ({
              value: dataset.id,
              label: `${dataset.name}（${dataset.code}）`,
            }))}
          />
          <Button type="primary" onClick={openCreate}>
            {m.paCreate}
          </Button>
        </Space>
      </Space>

      <Alert type="info" showIcon message={m.paHint} />

      {error && <Alert type="error" showIcon message={m.paLoadFailed} description={error} />}

      <Table
        rowKey="id"
        size="small"
        loading={loading}
        columns={columns}
        dataSource={items}
        locale={{ emptyText: datasets.length === 0 ? m.paNoDataset : m.paEmpty }}
        pagination={{
          current: page,
          pageSize: 10,
          total,
          onChange: setPage,
          showTotal: (value) => `共 ${value} 条`,
        }}
      />

      <Modal
        open={modalOpen}
        title={editing ? m.paEdit : m.paCreate}
        confirmLoading={submitting}
        onCancel={() => setModalOpen(false)}
        onOk={() => void submit()}
        width={720}
        destroyOnClose
      >
        <Form form={form} layout="vertical" preserve={false}>
          <Form.Item
            name="datasetId"
            label={m.paFormDataset}
            rules={[{ required: true, message: m.paFormDatasetPlaceholder }]}
          >
            <Select
              placeholder={m.paFormDatasetPlaceholder}
              options={datasets.map((dataset) => ({
                value: dataset.id,
                label: `${dataset.name}（${dataset.code}）`,
              }))}
              onChange={(value: string) => {
                form.setFieldsValue({ dimensions: [], measures: [] });
                void loadFields(value);
              }}
            />
          </Form.Item>
          <Space size="large" style={{ display: 'flex' }}>
            <Form.Item
              name="code"
              label={m.paFormCode}
              rules={[
                { required: true, message: m.paFormCodePlaceholder },
                { pattern: /^[A-Za-z][A-Za-z0-9_]{1,63}$/, message: m.paFormCodePlaceholder },
              ]}
              style={{ flex: 1 }}
            >
              <Input placeholder={m.paFormCodePlaceholder} />
            </Form.Item>
            <Form.Item
              name="name"
              label={m.paFormName}
              rules={[{ required: true, message: m.paFormName }]}
              style={{ flex: 1 }}
            >
              <Input />
            </Form.Item>
          </Space>
          <Form.Item name="dimensions" label={m.paFormDimensions}>
            <Select
              mode="multiple"
              allowClear
              placeholder={m.paFormDimensionsPlaceholder}
              options={fields
                .filter((field) => field.role !== 'MEASURE')
                .map(fieldOption)}
            />
          </Form.Item>
          <Form.List name="measures">
            {(rows, { add, remove }) => (
              <Form.Item label={m.paFormMeasures} required>
                <Space direction="vertical" style={{ width: '100%' }}>
                  {rows.map((row) => (
                    <Space key={row.key} align="baseline">
                      <Form.Item
                        name={[row.name, 'field']}
                        rules={[{ required: true, message: m.paFormMeasureField }]}
                        style={{ marginBottom: 8 }}
                      >
                        <Select
                          showSearch
                          placeholder={m.paFormMeasureField}
                          style={{ width: 260 }}
                          options={fields
                            .filter((field) => field.role === 'MEASURE')
                            .map(fieldOption)}
                        />
                      </Form.Item>
                      <Form.Item
                        name={[row.name, 'agg']}
                        rules={[{ required: true, message: m.paFormMeasureAgg }]}
                        style={{ marginBottom: 8 }}
                      >
                        <Select
                          placeholder={m.paFormMeasureAgg}
                          style={{ width: 180 }}
                          options={AGG_OPTIONS}
                        />
                      </Form.Item>
                      <Button size="small" danger onClick={() => remove(row.name)}>
                        删除
                      </Button>
                    </Space>
                  ))}
                  <Button type="dashed" onClick={() => add({ agg: 'SUM' })}>
                    {m.paFormAddMeasure}
                  </Button>
                </Space>
              </Form.Item>
            )}
          </Form.List>
          <Space size="large" style={{ display: 'flex' }}>
            <Form.Item
              name="refreshMode"
              label={m.paFormMode}
              rules={[{ required: true, message: m.paFormMode }]}
              style={{ flex: 1 }}
            >
              <Select
                options={[
                  { value: 'MANUAL', label: m.paModeManual },
                  { value: 'CRON', label: m.paModeCron },
                ]}
              />
            </Form.Item>
            <Form.Item
              noStyle
              shouldUpdate={(prev, next) => prev.refreshMode !== next.refreshMode}
            >
              {({ getFieldValue }) =>
                getFieldValue('refreshMode') === 'CRON' ? (
                  <Form.Item
                    name="cron"
                    label={m.paFormCron}
                    rules={[{ required: true, message: m.paFormCronHint }]}
                    style={{ flex: 1 }}
                  >
                    <Input placeholder="0 0 3 * * ?" />
                  </Form.Item>
                ) : null
              }
            </Form.Item>
            <Form.Item name="status" label={m.paFormStatus} valuePropName="checked">
              <Switch />
            </Form.Item>
          </Space>
          <Form.Item name="description" label={m.paFormDescription}>
            <Input.TextArea rows={2} maxLength={500} showCount />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}
