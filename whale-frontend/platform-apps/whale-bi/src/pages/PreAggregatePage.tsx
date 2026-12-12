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
import { useI18n, type Translate } from '../i18n';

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
function aggOptions(t: Translate): Array<{ value: PreAggregateAgg; label: string }> {
  return [
    { value: 'SUM', label: t('preagg.aggSum') },
    { value: 'COUNT', label: t('preagg.aggCount') },
    { value: 'MAX', label: t('preagg.aggMax') },
    { value: 'MIN', label: t('preagg.aggMin') },
  ];
}

/** 最近刷新结果标签 */
function lastStatusTag(t: Translate, item: PreAggregate) {
  if (item.lastStatus === 'SUCCESS') {
    return <Tag color="green">{t('preagg.statusSuccess')}</Tag>;
  }
  if (item.lastStatus === 'FAILED') {
    return (
      <Tag color="red" title={item.lastError ?? undefined}>
        {t('preagg.statusFailed')}
      </Tag>
    );
  }
  return <Tag>{t('preagg.statusNever')}</Tag>;
}

/** 字段下拉选项文本 */
function fieldOption(t: Translate, field: DatasetField): { value: string; label: string } {
  const label =
    field.label && field.label !== field.key
      ? t('preagg.fieldLabel', { key: field.key, label: field.label })
      : field.key;
  return { value: field.key, label };
}

/** 预聚合页 */
export default function PreAggregatePage() {
  const { t } = useI18n();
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
      message.success(t('preagg.saved'));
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
      message.success(t('preagg.refreshed', { rows: Number(updated.lastRows) }));
      await load();
    } catch (exception) {
      message.error(`${t('preagg.refreshFailed')}：${errorText(exception)}`);
    } finally {
      setBusyId(null);
    }
  };

  const doDelete = async (item: PreAggregate) => {
    setBusyId(item.id);
    try {
      await deletePreAggregate(item.id);
      message.success(t('preagg.deleted'));
      await load();
    } catch (exception) {
      message.error(errorText(exception));
    } finally {
      setBusyId(null);
    }
  };

  const columns: ColumnsType<PreAggregate> = [
    {
      title: t('preagg.columnDataset'),
      dataIndex: 'datasetName',
      render: (_, item) => item.datasetName ?? item.datasetCode ?? item.datasetId,
    },
    {
      title: t('preagg.columnName'),
      dataIndex: 'name',
      render: (_, item) => (
        <Space direction="vertical" size={0}>
          <span>{item.name}</span>
          <Typography.Text type="secondary">{item.code}</Typography.Text>
        </Space>
      ),
    },
    {
      title: t('preagg.columnDimensions'),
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
      title: t('preagg.columnMeasures'),
      dataIndex: 'measures',
      render: (_, item) => (
        <Space size={[4, 4]} wrap>
          {item.measures.map((measure) => (
            <Tag key={`${measure.field}-${measure.agg}`} color="blue">
              {t('preagg.measureLabel', { field: measure.field, agg: measure.agg })}
            </Tag>
          ))}
        </Space>
      ),
    },
    {
      title: t('preagg.columnMode'),
      dataIndex: 'refreshMode',
      width: 150,
      render: (_, item) => (
        <Space direction="vertical" size={0}>
          <span>{item.refreshMode === 'CRON' ? t('preagg.modeCron') : t('preagg.modeManual')}</span>
          {item.refreshMode === 'CRON' && (
            <Typography.Text type="secondary">{item.cron}</Typography.Text>
          )}
        </Space>
      ),
    },
    {
      title: t('preagg.columnLastStatus'),
      dataIndex: 'lastStatus',
      width: 160,
      render: (_, item) => (
        <Space direction="vertical" size={0}>
          {lastStatusTag(t, item)}
          <Typography.Text type="secondary">
            {t('preagg.columnLastRows')}：{item.lastRows}
          </Typography.Text>
        </Space>
      ),
    },
    {
      title: t('preagg.columnLastRefresh'),
      dataIndex: 'lastRefreshAt',
      width: 180,
      render: (value: string | null) => value ?? '—',
    },
    {
      title: t('common.actions'),
      key: 'actions',
      width: 200,
      render: (_, item) => (
        <Space>
          <Popconfirm title={t('preagg.refreshConfirm')} onConfirm={() => void doRefresh(item)}>
            <Button size="small" loading={busyId === item.id}>
              {t('preagg.refresh')}
            </Button>
          </Popconfirm>
          <Button size="small" onClick={() => openEdit(item)}>
            {t('common.edit')}
          </Button>
          <Popconfirm
            title={t('preagg.deleteConfirm', { name: item.name })}
            onConfirm={() => void doDelete(item)}
          >
            <Button size="small" danger>
              {t('common.delete')}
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
            {t('preagg.title')}
          </Typography.Title>
          <Typography.Text type="secondary">{t('preagg.intro')}</Typography.Text>
        </Space>
        <Space>
          <Select
            allowClear
            placeholder={t('preagg.filterByDataset')}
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
            {t('preagg.create')}
          </Button>
        </Space>
      </Space>

      <Alert type="info" showIcon message={t('preagg.hint')} />

      {error && (
        <Alert type="error" showIcon message={t('preagg.loadFailed')} description={error} />
      )}

      <Table
        rowKey="id"
        size="small"
        loading={loading}
        columns={columns}
        dataSource={items}
        locale={{ emptyText: datasets.length === 0 ? t('preagg.noDataset') : t('preagg.empty') }}
        pagination={{
          current: page,
          pageSize: 10,
          total,
          onChange: setPage,
          showTotal: (value) => t('common.totalRecords', { count: value }),
        }}
      />

      <Modal
        open={modalOpen}
        title={editing ? t('preagg.edit') : t('preagg.create')}
        confirmLoading={submitting}
        onCancel={() => setModalOpen(false)}
        onOk={() => void submit()}
        width={720}
        destroyOnClose
      >
        <Form form={form} layout="vertical" preserve={false}>
          <Form.Item
            name="datasetId"
            label={t('preagg.formDataset')}
            rules={[{ required: true, message: t('preagg.formDatasetPlaceholder') }]}
          >
            <Select
              placeholder={t('preagg.formDatasetPlaceholder')}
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
              label={t('preagg.formCode')}
              rules={[
                { required: true, message: t('preagg.formCodePlaceholder') },
                {
                  pattern: /^[A-Za-z][A-Za-z0-9_]{1,63}$/,
                  message: t('preagg.formCodePlaceholder'),
                },
              ]}
              style={{ flex: 1 }}
            >
              <Input placeholder={t('preagg.formCodePlaceholder')} />
            </Form.Item>
            <Form.Item
              name="name"
              label={t('preagg.formName')}
              rules={[{ required: true, message: t('preagg.formName') }]}
              style={{ flex: 1 }}
            >
              <Input />
            </Form.Item>
          </Space>
          <Form.Item name="dimensions" label={t('preagg.formDimensions')}>
            <Select
              mode="multiple"
              allowClear
              placeholder={t('preagg.formDimensionsPlaceholder')}
              options={fields
                .filter((field) => field.role !== 'MEASURE')
                .map((field) => fieldOption(t, field))}
            />
          </Form.Item>
          <Form.List name="measures">
            {(rows, { add, remove }) => (
              <Form.Item label={t('preagg.formMeasures')} required>
                <Space direction="vertical" style={{ width: '100%' }}>
                  {rows.map((row) => (
                    <Space key={row.key} align="baseline">
                      <Form.Item
                        name={[row.name, 'field']}
                        rules={[{ required: true, message: t('preagg.formMeasureField') }]}
                        style={{ marginBottom: 8 }}
                      >
                        <Select
                          showSearch
                          placeholder={t('preagg.formMeasureField')}
                          style={{ width: 260 }}
                          options={fields
                            .filter((field) => field.role === 'MEASURE')
                            .map((field) => fieldOption(t, field))}
                        />
                      </Form.Item>
                      <Form.Item
                        name={[row.name, 'agg']}
                        rules={[{ required: true, message: t('preagg.formMeasureAgg') }]}
                        style={{ marginBottom: 8 }}
                      >
                        <Select
                          placeholder={t('preagg.formMeasureAgg')}
                          style={{ width: 180 }}
                          options={aggOptions(t)}
                        />
                      </Form.Item>
                      <Button size="small" danger onClick={() => remove(row.name)}>
                        {t('common.delete')}
                      </Button>
                    </Space>
                  ))}
                  <Button type="dashed" onClick={() => add({ agg: 'SUM' })}>
                    {t('preagg.formAddMeasure')}
                  </Button>
                </Space>
              </Form.Item>
            )}
          </Form.List>
          <Space size="large" style={{ display: 'flex' }}>
            <Form.Item
              name="refreshMode"
              label={t('preagg.formMode')}
              rules={[{ required: true, message: t('preagg.formMode') }]}
              style={{ flex: 1 }}
            >
              <Select
                options={[
                  { value: 'MANUAL', label: t('preagg.modeManual') },
                  { value: 'CRON', label: t('preagg.modeCron') },
                ]}
              />
            </Form.Item>
            <Form.Item noStyle shouldUpdate={(prev, next) => prev.refreshMode !== next.refreshMode}>
              {({ getFieldValue }) =>
                getFieldValue('refreshMode') === 'CRON' ? (
                  <Form.Item
                    name="cron"
                    label={t('preagg.formCron')}
                    rules={[{ required: true, message: t('preagg.formCronHint') }]}
                    style={{ flex: 1 }}
                  >
                    <Input placeholder="0 0 3 * * ?" />
                  </Form.Item>
                ) : null
              }
            </Form.Item>
            <Form.Item name="status" label={t('preagg.formStatus')} valuePropName="checked">
              <Switch />
            </Form.Item>
          </Space>
          <Form.Item name="description" label={t('preagg.formDescription')}>
            <Input.TextArea rows={2} maxLength={500} showCount />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}
