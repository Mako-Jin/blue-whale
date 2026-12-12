// 数据导出（M5b-2 / M6b）：按图表或数据集生成 CSV 或 XLSX，后台执行 + 轮询状态 + 下载。
//
// 导出不是同步接口：提交后返回 PENDING，页面在有进行中任务时自动轮询；
// 文件生成、公式注入防护与敏感字段掩码都在后端完成，前端只负责提交与下载。

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  App as AntdApp,
  Button,
  Form,
  Modal,
  Select,
  Space,
  Table,
  Tag,
  Typography,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  downloadExportFile,
  pageCharts,
  pageDatasets,
  pageExportTasks,
  submitExport,
  type Chart,
  type Dataset,
  type ExportFormat,
  type ExportPayload,
  type ExportStatus,
  type ExportTargetType,
  type ExportTask,
} from '../api/bi';
import { errorText } from '../api/client';
import { useI18n, type Translate } from '../i18n';

/** 导出表单值 */
interface ExportFormValues {
  targetType: ExportTargetType;
  format: ExportFormat;
  chartId?: string;
  datasetId?: string;
}

/** 状态标签 */
function statusTag(t: Translate, status: ExportStatus) {
  if (status === 'SUCCESS') {
    return <Tag color="green">{t('export.statusSuccess')}</Tag>;
  }
  if (status === 'FAILED') {
    return <Tag color="red">{t('export.statusFailed')}</Tag>;
  }
  if (status === 'RUNNING') {
    return <Tag color="blue">{t('export.statusRunning')}</Tag>;
  }
  return <Tag>{t('export.statusPending')}</Tag>;
}

/** 触发浏览器下载 */
function saveBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

/** 数据导出页 */
export default function ExportPage() {
  const { t } = useI18n();
  const { message } = AntdApp.useApp();
  const [form] = Form.useForm<ExportFormValues>();
  const [items, setItems] = useState<ExportTask[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [charts, setCharts] = useState<Chart[]>([]);
  const [datasets, setDatasets] = useState<Dataset[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const activeRef = useRef(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await pageExportTasks({ current: page, size: 10 });
      setItems(result.records);
      setTotal(Number(result.total));
      activeRef.current = result.records.some(
        (item) => item.status === 'PENDING' || item.status === 'RUNNING',
      );
    } catch (exception) {
      setError(errorText(exception));
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    void load();
  }, [load]);

  // 有进行中的任务时每 4 秒刷新一次，全部结束后自动停止轮询
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (activeRef.current) {
        void load();
      }
    }, 4000);
    return () => window.clearInterval(timer);
  }, [load]);

  useEffect(() => {
    pageCharts({ current: 1, size: 200 })
      .then((result) => setCharts(result.records))
      .catch(() => setCharts([]));
    pageDatasets({ current: 1, size: 200 })
      .then((result) => setDatasets(result.records))
      .catch(() => setDatasets([]));
  }, []);

  const openCreate = () => {
    form.resetFields();
    form.setFieldsValue({ targetType: 'CHART', format: 'CSV' });
    setModalOpen(true);
  };

  const submit = async () => {
    const values = await form.validateFields();
    const payload: ExportPayload = {
      targetType: values.targetType,
      chartId: values.targetType === 'CHART' ? values.chartId : undefined,
      datasetId: values.targetType === 'DATASET' ? values.datasetId : undefined,
      format: values.format ?? 'CSV',
    };
    setSubmitting(true);
    try {
      await submitExport(payload);
      message.success(t('export.submitted'));
      setModalOpen(false);
      await load();
    } catch (exception) {
      message.error(errorText(exception));
    } finally {
      setSubmitting(false);
    }
  };

  const doDownload = async (item: ExportTask) => {
    setBusyId(item.id);
    try {
      const result = await downloadExportFile(item.id);
      const fallback = `bi-export-${item.id}.${item.format === 'XLSX' ? 'xlsx' : 'csv'}`;
      saveBlob(result.blob, result.filename ?? item.fileName ?? fallback);
    } catch (exception) {
      message.error(`${t('export.downloadFailed')}：${errorText(exception)}`);
    } finally {
      setBusyId(null);
    }
  };

  const targetLabel = (item: ExportTask): string => {
    if (item.targetType === 'DATASET') {
      return `${t('export.targetDataset')}：${item.datasetId ?? '-'}`;
    }
    return `${t('export.targetChart')}：${item.chartId ?? '-'}`;
  };

  const columns: ColumnsType<ExportTask> = [
    {
      title: t('export.columnTarget'),
      dataIndex: 'targetType',
      render: (_, item) => (
        <Space direction="vertical" size={0}>
          <span>{targetLabel(item)}</span>
          <Typography.Text type="secondary">{item.fileName ?? '—'}</Typography.Text>
        </Space>
      ),
    },
    {
      title: t('export.columnFormat'),
      dataIndex: 'format',
      width: 90,
    },
    {
      title: t('export.columnRows'),
      dataIndex: 'rowCount',
      width: 100,
      render: (value: number) => t('export.rows', { rows: Number(value) }),
    },
    {
      title: t('export.columnStatus'),
      dataIndex: 'status',
      width: 200,
      render: (_, item) => (
        <Space direction="vertical" size={0}>
          {statusTag(t, item.status)}
          {item.status === 'FAILED' && item.errorMessage && (
            <Typography.Text type="danger" ellipsis={{ tooltip: item.errorMessage }}>
              {t('export.error')}：{item.errorMessage}
            </Typography.Text>
          )}
        </Space>
      ),
    },
    {
      title: t('export.columnCost'),
      dataIndex: 'costMs',
      width: 100,
      render: (value: number) => t('querylog.costMs', { cost: Number(value) }),
    },
    {
      title: t('export.columnCreatedAt'),
      dataIndex: 'createTime',
      width: 180,
      render: (value: string | null) => value ?? '—',
    },
    {
      title: t('common.actions'),
      key: 'actions',
      width: 120,
      render: (_, item) => (
        <Button
          size="small"
          type="link"
          disabled={item.status !== 'SUCCESS'}
          loading={busyId === item.id}
          onClick={() => void doDownload(item)}
        >
          {t('export.download')}
        </Button>
      ),
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space style={{ width: '100%', justifyContent: 'space-between' }}>
        <Space direction="vertical" size={0}>
          <Typography.Title level={4} style={{ margin: 0 }}>
            {t('export.title')}
          </Typography.Title>
          <Typography.Text type="secondary">{t('export.intro')}</Typography.Text>
        </Space>
        <Space>
          <Button onClick={() => void load()}>{t('common.refresh')}</Button>
          <Button type="primary" onClick={openCreate}>
            {t('export.create')}
          </Button>
        </Space>
      </Space>

      <Alert type="info" showIcon message={t('export.truncatedHint')} />
      <Alert type="warning" showIcon message={t('export.retentionHint')} />

      {error && (
        <Alert type="error" showIcon message={t('export.loadFailed')} description={error} />
      )}

      <Table
        rowKey="id"
        size="small"
        loading={loading}
        columns={columns}
        dataSource={items}
        locale={{ emptyText: t('export.empty') }}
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
        title={t('export.create')}
        confirmLoading={submitting}
        onCancel={() => setModalOpen(false)}
        onOk={() => void submit()}
        width={520}
        destroyOnClose
      >
        <Form form={form} layout="vertical" preserve={false}>
          <Form.Item
            name="targetType"
            label={t('export.formTargetType')}
            rules={[{ required: true, message: t('export.formTargetType') }]}
          >
            <Select
              options={[
                { value: 'CHART', label: t('export.formChart') },
                { value: 'DATASET', label: t('export.formDataset') },
              ]}
              onChange={() => form.setFieldsValue({ chartId: undefined, datasetId: undefined })}
            />
          </Form.Item>
          <Form.Item
            name="format"
            label={t('export.formFormat')}
            rules={[{ required: true, message: t('export.formFormat') }]}
          >
            <Select
              options={[
                { value: 'CSV', label: t('export.formatCsv') },
                { value: 'XLSX', label: t('export.formatXlsx') },
              ]}
            />
          </Form.Item>
          <Form.Item noStyle shouldUpdate={(prev, next) => prev.targetType !== next.targetType}>
            {({ getFieldValue }) =>
              getFieldValue('targetType') === 'DATASET' ? (
                <Form.Item
                  name="datasetId"
                  label={t('export.formDataset')}
                  rules={[{ required: true, message: t('export.formDatasetPlaceholder') }]}
                >
                  <Select
                    showSearch
                    optionFilterProp="label"
                    placeholder={t('export.formDatasetPlaceholder')}
                    options={datasets.map((dataset) => ({
                      value: dataset.id,
                      label: `${dataset.name}（${dataset.code}）`,
                    }))}
                  />
                </Form.Item>
              ) : (
                <Form.Item
                  name="chartId"
                  label={t('export.formChart')}
                  rules={[{ required: true, message: t('export.formChartPlaceholder') }]}
                >
                  <Select
                    showSearch
                    optionFilterProp="label"
                    placeholder={t('export.formChartPlaceholder')}
                    options={charts.map((chart) => ({
                      value: chart.id,
                      label: `${chart.name}（${chart.code}）`,
                    }))}
                  />
                </Form.Item>
              )
            }
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}
