// 图表库（M1）：卡片式列表 + 槽位配置 + 样式面板 + 取数预览
//
// 前端只提交「数据集 ID + 字段键 + 聚合 + 排序 + TOP N」；SQL 由后端编译，
// 前端不做任何 SQL 拼接，也不缓存字段口径。

import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  App as AntdApp,
  Button,
  Card,
  Col,
  Divider,
  Empty,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Row,
  Select,
  Space,
  Spin,
  Switch,
  Table,
  Typography,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  createChart,
  deleteChart,
  getDataset,
  pageCharts,
  pageDatasets,
  previewChartData,
  updateChart,
  type AggregateCode,
  type Chart,
  type ChartData,
  type ChartMeasure,
  type ChartPayload,
  type ChartSlot,
  type ChartStyle,
  type Dataset,
  type DatasetField,
} from '../api/bi';
import { errorText } from '../api/client';
import ChartCanvas from '../components/ChartCanvas';
import StatusTag from '../components/StatusTag';
import { format, messages as m } from '../messages';
import {
  AGGREGATES,
  CHART_DEFINITIONS,
  DEFAULT_CHART_TYPE,
  PALETTES,
  definitionOf,
  emptySlot,
  paletteColors,
  paletteNameOf,
  parseSlot,
  parseStyle,
  slotHint,
} from '../charts/registry';

const PAGE_SIZE = 10;
/** 数据集下拉一次性拉取上限（M1 数据集数量级别很小） */
const DATASET_OPTION_SIZE = 200;
/** 预览图高度 */
const PREVIEW_HEIGHT = 380;

/** 表单值 */
interface FormValues {
  code: string;
  name: string;
  datasetId: string;
  chartType: string;
}

/** 样式面板状态（色板存名称，提交时展开为颜色数组） */
interface StyleState {
  palette: string;
  title: string;
  showLegend: boolean;
  smooth: boolean;
}

/** 默认样式 */
const DEFAULT_STYLE_STATE: StyleState = {
  palette: PALETTES[0].value,
  title: '',
  showLegend: true,
  smooth: true,
};

/** 构造提交体 */
function toPayload(values: FormValues, slot: ChartSlot, style: StyleState): ChartPayload {
  const stylePayload: ChartStyle = {
    palette: paletteColors(style.palette),
    showLegend: style.showLegend,
    smooth: style.smooth,
  };
  if (style.title.trim()) {
    stylePayload.title = style.title.trim();
  }
  return {
    code: values.code.trim(),
    name: values.name.trim(),
    datasetId: values.datasetId,
    chartType: values.chartType,
    slotJson: JSON.stringify({
      dimensions: slot.dimensions,
      measures: slot.measures,
      sortField: slot.sortField || null,
      sortOrder: slot.sortOrder || null,
      topN: slot.topN ?? null,
    }),
    styleJson: JSON.stringify(stylePayload),
    topN: slot.topN ?? null,
  };
}

/** 图表库页面 */
export default function ChartPage() {
  const { message } = AntdApp.useApp();
  const [form] = Form.useForm<FormValues>();

  const [rows, setRows] = useState<Chart[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [keyword, setKeyword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [datasets, setDatasets] = useState<Dataset[]>([]);
  const [datasetError, setDatasetError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Chart | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [fields, setFields] = useState<DatasetField[]>([]);
  const [fieldsLoading, setFieldsLoading] = useState(false);
  const [fieldsError, setFieldsError] = useState<string | null>(null);

  const [slot, setSlot] = useState<ChartSlot>(emptySlot());
  const [style, setStyle] = useState<StyleState>(DEFAULT_STYLE_STATE);
  const [chartType, setChartType] = useState<string>(DEFAULT_CHART_TYPE);

  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewChart, setPreviewChart] = useState<Chart | null>(null);
  const [previewData, setPreviewData] = useState<ChartData | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);

  const load = useCallback(async (page: number, search: string) => {
    setLoading(true);
    try {
      const data = await pageCharts({ current: page, size: PAGE_SIZE, keyword: search || undefined });
      setRows(data.records ?? []);
      setTotal(Number(data.total ?? 0));
      setCurrent(Number(data.current ?? page));
      setError(null);
    } catch (err) {
      setRows([]);
      setTotal(0);
      setError(errorText(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(1, '');
  }, [load]);

  /** 数据集下拉：失败只影响新建/编辑，不打断列表浏览 */
  useEffect(() => {
    let cancelled = false;
    pageDatasets({ current: 1, size: DATASET_OPTION_SIZE })
      .then((data) => {
        if (!cancelled) {
          setDatasets(data.records ?? []);
          setDatasetError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setDatasets([]);
          setDatasetError(errorText(err));
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  /** 加载数据集字段（详情接口已带 fields，无需再调字段发现） */
  const loadFields = async (datasetId: string) => {
    setFieldsLoading(true);
    try {
      const dataset = await getDataset(datasetId);
      setFields(dataset.fields ?? []);
      setFieldsError(null);
    } catch (err) {
      setFields([]);
      setFieldsError(errorText(err));
    } finally {
      setFieldsLoading(false);
    }
  };

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({ chartType: DEFAULT_CHART_TYPE });
    setChartType(DEFAULT_CHART_TYPE);
    setSlot(emptySlot());
    setStyle(DEFAULT_STYLE_STATE);
    setFields([]);
    setFieldsError(null);
    setModalOpen(true);
  };

  const openEdit = (record: Chart) => {
    setEditing(record);
    form.resetFields();
    form.setFieldsValue({
      code: record.code,
      name: record.name,
      datasetId: record.datasetId,
      chartType: record.chartType,
    });
    setSlot(parseSlot(record));
    setChartType(record.chartType);
    const parsedStyle = parseStyle(record);
    setStyle({
      palette: paletteNameOf(parsedStyle),
      title: parsedStyle.title ?? '',
      showLegend: parsedStyle.showLegend !== false,
      smooth: parsedStyle.smooth !== false,
    });
    setFields([]);
    setFieldsError(null);
    setModalOpen(true);
    void loadFields(record.datasetId);
  };

  const onDatasetChange = (datasetId: string) => {
    setSlot(emptySlot());
    void loadFields(datasetId);
  };

  const onTypeChange = (nextType: string) => {
    setChartType(nextType);
    const nextDefinition = definitionOf(nextType);
    setSlot((prev) => ({
      ...prev,
      dimensions: prev.dimensions.slice(0, nextDefinition.maxDimensions),
      measures: prev.measures.slice(0, nextDefinition.maxMeasures),
    }));
  };

  const updateMeasure = (index: number, patch: Partial<ChartMeasure>) => {
    setSlot((prev) => ({
      ...prev,
      measures: prev.measures.map((item, position) =>
        position === index ? { ...item, ...patch } : item,
      ),
    }));
  };

  const addMeasure = () => {
    setSlot((prev) => ({
      ...prev,
      measures: [...prev.measures, { field: fields[0]?.key ?? '', agg: 'SUM' as AggregateCode }],
    }));
  };

  const submit = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) {
      return;
    }
    const definition = definitionOf(values.chartType);
    if (
      slot.dimensions.length < definition.minDimensions ||
      slot.dimensions.length > definition.maxDimensions ||
      slot.measures.length < definition.minMeasures ||
      slot.measures.length > definition.maxMeasures
    ) {
      message.error(slotHint(definition));
      return;
    }
    if (slot.measures.some((item) => !item.field || !item.agg)) {
      message.error(m.chFormMeasureField);
      return;
    }
    setSubmitting(true);
    try {
      const payload = toPayload(values, slot, style);
      if (editing) {
        await updateChart(editing.id, payload);
      } else {
        await createChart(payload);
      }
      message.success(m.chSaved);
      setModalOpen(false);
      await load(editing ? current : 1, keyword);
    } catch (err) {
      message.error(errorText(err));
    } finally {
      setSubmitting(false);
    }
  };

  const remove = async (record: Chart) => {
    try {
      await deleteChart(record.id);
      message.success(m.chDeleted);
      await load(current, keyword);
    } catch (err) {
      message.error(errorText(err));
    }
  };

  const openPreview = async (record: Chart) => {
    setPreviewChart(record);
    setPreviewData(null);
    setPreviewError(null);
    setPreviewOpen(true);
    setPreviewLoading(true);
    try {
      setPreviewData(await previewChartData(record.id));
    } catch (err) {
      setPreviewError(errorText(err));
    } finally {
      setPreviewLoading(false);
    }
  };

  const fieldOptions = fields.map((field) => ({
    value: field.key,
    label: field.label || field.key,
  }));

  const fieldLabel = (key: string): string =>
    fields.find((field) => field.key === key)?.label || key;

  const sortOptions = Array.from(
    new Set([...slot.dimensions, ...slot.measures.map((item) => item.field)]),
  )
    .filter(Boolean)
    .map((key) => ({ value: key, label: fieldLabel(key) }));

  const definition = definitionOf(chartType);

  const columns: ColumnsType<Chart> = [
    { title: m.commonCode, dataIndex: 'code', key: 'code', width: 170 },
    { title: m.commonName, dataIndex: 'name', key: 'name', width: 180, ellipsis: true },
    {
      title: m.chColumnDataset,
      key: 'dataset',
      width: 180,
      ellipsis: true,
      render: (_, record) => record.datasetName ?? record.datasetCode ?? record.datasetId,
    },
    {
      title: m.chColumnType,
      dataIndex: 'chartType',
      key: 'chartType',
      width: 120,
      render: (type: string) => definitionOf(type).label,
    },
    {
      title: m.chColumnTopN,
      dataIndex: 'topN',
      key: 'topN',
      width: 90,
      render: (value?: number | null) => value ?? '-',
    },
    {
      title: m.commonStatus,
      dataIndex: 'status',
      key: 'status',
      width: 90,
      render: (status: string) => <StatusTag status={status} />,
    },
    {
      title: m.commonUpdateTime,
      dataIndex: 'updateTime',
      key: 'updateTime',
      width: 180,
      render: (value?: string | null) => value ?? '-',
    },
    {
      title: m.commonActions,
      key: 'actions',
      width: 200,
      render: (_, record) => (
        <Space size={4}>
          <Button type="link" size="small" onClick={() => void openPreview(record)}>
            {m.chPreview}
          </Button>
          <Button type="link" size="small" onClick={() => openEdit(record)}>
            {m.commonEdit}
          </Button>
          <Popconfirm
            title={format.chDeleteConfirm(record.name)}
            okText={m.commonDelete}
            cancelText={m.commonCancel}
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

  const previewDefinition = definitionOf(previewChart?.chartType);
  const previewStyle = previewChart ? parseStyle(previewChart) : {};

  return (
    <Card
      title={m.chTitle}
      extra={
        <Space>
          <Input.Search
            allowClear
            placeholder={m.chSearchPlaceholder}
            style={{ width: 240 }}
            onSearch={(value) => {
              const next = value.trim();
              setKeyword(next);
              void load(1, next);
            }}
          />
          <Button type="primary" onClick={openCreate}>
            {m.chCreate}
          </Button>
        </Space>
      }
    >
      <Typography.Paragraph type="secondary">{m.chIntro}</Typography.Paragraph>

      {error ? (
        <Alert
          type="error"
          showIcon
          style={{ marginBottom: 12 }}
          message={m.chLoadFailed}
          description={error}
          action={
            <Button size="small" onClick={() => void load(current, keyword)}>
              {m.commonRefresh}
            </Button>
          }
        />
      ) : null}

      <Table<Chart>
        rowKey="id"
        size="small"
        loading={loading}
        columns={columns}
        dataSource={rows}
        locale={{ emptyText: m.commonEmpty }}
        scroll={{ x: 1180 }}
        pagination={{
          current,
          pageSize: PAGE_SIZE,
          total,
          showSizeChanger: false,
          showTotal: (value) => format.totalRecords(value),
          onChange: (page) => void load(page, keyword),
        }}
      />

      <Modal
        open={modalOpen}
        title={editing ? m.chEdit : m.chCreate}
        width={900}
        maskClosable={false}
        onCancel={() => setModalOpen(false)}
        footer={
          <Space>
            <Typography.Text type="secondary">{m.chPreviewHint}</Typography.Text>
            <Button onClick={() => setModalOpen(false)}>{m.commonCancel}</Button>
            <Button type="primary" loading={submitting} onClick={() => void submit()}>
              {m.commonSave}
            </Button>
          </Space>
        }
      >
        {datasetError ? (
          <Alert
            type="warning"
            showIcon
            style={{ marginBottom: 12 }}
            message={m.chDatasetLoadFailed}
            description={datasetError}
          />
        ) : null}

        <Form form={form} layout="vertical" preserve={false}>
          <Row gutter={12}>
            <Col span={8}>
              <Form.Item
                name="code"
                label={m.commonCode}
                rules={[{ required: true, message: format.required(m.commonCode) }]}
              >
                <Input placeholder="sales_monthly_trend" maxLength={64} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                name="name"
                label={m.commonName}
                rules={[{ required: true, message: format.required(m.commonName) }]}
              >
                <Input placeholder="月度销售趋势" maxLength={128} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                name="chartType"
                label={m.chFormType}
                rules={[{ required: true, message: format.required(m.chFormType) }]}
              >
                <Select
                  options={CHART_DEFINITIONS.map((item) => ({
                    value: item.type,
                    label: item.label,
                  }))}
                  onChange={onTypeChange}
                />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item
            name="datasetId"
            label={m.chFormDataset}
            rules={[{ required: true, message: m.chFormDatasetPlaceholder }]}
          >
            <Select
              showSearch
              optionFilterProp="label"
              options={datasets.map((dataset) => ({
                value: dataset.id,
                label: format.dsOption(dataset.name, dataset.code),
              }))}
              placeholder={m.chFormDatasetPlaceholder}
              onChange={onDatasetChange}
            />
          </Form.Item>
        </Form>

        {fieldsError ? (
          <Alert type="error" showIcon style={{ marginBottom: 12 }} message={m.chFieldsEmpty} description={fieldsError} />
        ) : null}

        <Spin spinning={fieldsLoading}>
          <Typography.Text type="secondary">{slotHint(definition)}</Typography.Text>
          <Divider orientation="left" plain>
            {m.chFormDimensions}
          </Divider>
          <Select
            mode="multiple"
            allowClear
            style={{ width: '100%' }}
            placeholder={m.chFormDimensionsPlaceholder}
            options={fieldOptions}
            value={slot.dimensions}
            onChange={(values: string[]) =>
              setSlot((prev) => ({
                ...prev,
                dimensions: values.slice(0, definition.maxDimensions),
              }))
            }
          />

          <Divider orientation="left" plain>
            {m.chFormMeasures}
          </Divider>
          <Space direction="vertical" style={{ width: '100%' }} size={8}>
            {slot.measures.map((measure, index) => (
              <Row gutter={8} key={`measure-${index}`}>
                <Col span={11}>
                  <Select
                    showSearch
                    optionFilterProp="label"
                    style={{ width: '100%' }}
                    placeholder={m.chFormMeasureField}
                    options={fieldOptions}
                    value={measure.field || undefined}
                    onChange={(field: string) => updateMeasure(index, { field })}
                  />
                </Col>
                <Col span={9}>
                  <Select
                    style={{ width: '100%' }}
                    options={AGGREGATES}
                    value={measure.agg}
                    onChange={(agg: AggregateCode) => updateMeasure(index, { agg })}
                  />
                </Col>
                <Col span={4}>
                  <Button
                    danger
                    type="text"
                    onClick={() =>
                      setSlot((prev) => ({
                        ...prev,
                        measures: prev.measures.filter((_, position) => position !== index),
                      }))
                    }
                  >
                    {m.commonDelete}
                  </Button>
                </Col>
              </Row>
            ))}
            <Button
              type="dashed"
              block
              disabled={slot.measures.length >= definition.maxMeasures}
              onClick={addMeasure}
            >
              {m.chFormAddMeasure}
            </Button>
          </Space>

          <Divider orientation="left" plain>
            {m.chFormSort}
          </Divider>
          <Row gutter={12}>
            <Col span={10}>
              <Select
                allowClear
                style={{ width: '100%' }}
                placeholder={m.chFormSortNone}
                options={sortOptions}
                value={slot.sortField || undefined}
                onChange={(value?: string) =>
                  setSlot((prev) => ({ ...prev, sortField: value ?? null }))
                }
              />
            </Col>
            <Col span={7}>
              <Select
                allowClear
                style={{ width: '100%' }}
                placeholder={m.chFormSortOrder}
                options={[
                  { value: 'ASC', label: 'ASC' },
                  { value: 'DESC', label: 'DESC' },
                ]}
                value={slot.sortOrder || undefined}
                onChange={(value?: 'ASC' | 'DESC') =>
                  setSlot((prev) => ({ ...prev, sortOrder: value ?? null }))
                }
              />
            </Col>
            <Col span={7}>
              <InputNumber
                style={{ width: '100%' }}
                min={1}
                max={1000}
                placeholder={m.chFormTopNPlaceholder}
                value={slot.topN ?? undefined}
                onChange={(value) =>
                  setSlot((prev) => ({ ...prev, topN: value === null ? null : Number(value) }))
                }
              />
            </Col>
          </Row>

          <Divider orientation="left" plain>
            {m.chFormStyle}
          </Divider>
          <Row gutter={12}>
            <Col span={8}>
              <Select
                style={{ width: '100%' }}
                options={PALETTES.map((item) => ({ value: item.value, label: item.label }))}
                value={style.palette}
                onChange={(palette: string) => setStyle((prev) => ({ ...prev, palette }))}
              />
            </Col>
            <Col span={8}>
              <Input
                placeholder={m.chFormChartTitle}
                maxLength={64}
                value={style.title}
                onChange={(event) => setStyle((prev) => ({ ...prev, title: event.target.value }))}
              />
            </Col>
            <Col span={4}>
              <Space>
                <Switch
                  checked={style.showLegend}
                  onChange={(showLegend) => setStyle((prev) => ({ ...prev, showLegend }))}
                />
                <Typography.Text>{m.chFormLegend}</Typography.Text>
              </Space>
            </Col>
            <Col span={4}>
              <Space>
                <Switch
                  checked={style.smooth}
                  onChange={(smooth) => setStyle((prev) => ({ ...prev, smooth }))}
                />
                <Typography.Text>{m.chFormSmooth}</Typography.Text>
              </Space>
            </Col>
          </Row>
        </Spin>
      </Modal>

      <Modal
        open={previewOpen}
        title={`${m.chPreviewTitle}：${previewChart?.name ?? ''}`}
        width={1000}
        footer={null}
        onCancel={() => setPreviewOpen(false)}
      >
        <Spin spinning={previewLoading}>
          {previewError ? (
            <Alert type="error" showIcon message={m.commonLoadFailed} description={previewError} />
          ) : null}
          {previewData ? (
            <>
              <Typography.Paragraph type="secondary" style={{ marginBottom: 8 }}>
                {format.chPreviewMeta(previewData.costMs)}
                {previewData.truncated ? ` · ${m.chPreviewTruncated}` : ''}
              </Typography.Paragraph>
              <ChartCanvas
                data={previewData}
                definition={previewDefinition}
                style={{
                  palette: previewStyle.palette,
                  title: previewStyle.title,
                  showLegend: previewStyle.showLegend,
                  smooth: previewStyle.smooth,
                }}
                height={PREVIEW_HEIGHT}
              />
            </>
          ) : previewLoading || previewError ? null : (
            <Empty description={m.chPreviewEmpty} />
          )}
        </Spin>
      </Modal>
    </Card>
  );
}
