// CRM 客户工具（M1-4 合并 / M1-9 CSV 导入导出）
//
// 合并：预览 -> 冲突确认 -> 执行；导入：预检（不落库）-> 执行；导出：CSV 脱敏下载。
import { useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Descriptions,
  Divider,
  Form,
  Input,
  InputNumber,
  Space,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import { hasPermission } from '../../utils/permission';
import {
  executeImport,
  exportCustomers,
  mergeCustomer,
  previewImport,
  previewMerge,
  type CustomerImportPreview,
  type CustomerImportResult,
  type CustomerMergePreview,
} from '../../api/customerTools';
import { useI18n } from '../../i18n';
import { tt } from '../../i18n/t';

/**
 * 读取错误文案。
 *
 * @param error 异常对象
 * @returns 可展示的错误信息
 */
function errorText(error: unknown): string {
  return error instanceof Error ? error.message : tt('common.failed');
}

/**
 * 下载文本文件。
 *
 * @param content 文件内容
 * @param fileName 文件名
 */
function downloadText(content: string, fileName: string): void {
  const blob = new Blob(['\uFEFF', content], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}

/** 客户工具页 */
export default function CustomerToolsPage() {
  const { t } = useI18n();
  const [mergeForm] = Form.useForm();
  const [mergePreview, setMergePreview] = useState<CustomerMergePreview | null>(null);
  const [merging, setMerging] = useState(false);
  const [csv, setCsv] = useState('');
  const [importPreview, setImportPreview] = useState<CustomerImportPreview | null>(null);
  const [importResult, setImportResult] = useState<CustomerImportResult | null>(null);

  const handlePreviewMerge = async () => {
    try {
      const values = await mergeForm.validateFields();
      setMergePreview(await previewMerge(values));
    } catch (error) {
      if (error instanceof Error) {
        message.error(errorText(error));
      }
    }
  };

  const handleMerge = async () => {
    try {
      const values = await mergeForm.validateFields();
      setMerging(true);
      const result = await mergeCustomer({
        ...values,
        confirmPrimaryContactConflict: true,
      });
      const rewritten =
        result.references && Object.keys(result.references).length > 0
          ? Object.entries(result.references)
              .map(([key, count]) => `${key} ${count}`)
              .join(', ')
          : t('tools.none');
      message.success(t('tools.mergeDone', { summary: rewritten }));
      setMergePreview(null);
      mergeForm.resetFields();
    } catch (error) {
      if (error instanceof Error) {
        message.error(errorText(error));
      }
    } finally {
      setMerging(false);
    }
  };

  const handlePreviewImport = async () => {
    try {
      if (!csv.trim()) {
        message.warning(t('tools.pasteFirst'));
        return;
      }
      setImportPreview(await previewImport(csv));
      setImportResult(null);
    } catch (error) {
      message.error(errorText(error));
    }
  };

  const handleImport = async () => {
    try {
      if (!csv.trim()) {
        message.warning(t('tools.pasteFirst'));
        return;
      }
      const result = await executeImport(csv);
      setImportResult(result);
      message.success(
        t('tools.importDone', {
          created: result.created,
          skipped: result.skipped,
          failed: result.failed,
        }),
      );
    } catch (error) {
      message.error(errorText(error));
    }
  };

  const handleExport = async () => {
    try {
      const content = await exportCustomers();
      downloadText(content, `crm-customer-${new Date().toISOString().slice(0, 10)}.csv`);
      message.success(t('tools.exportStarted'));
    } catch (error) {
      message.error(errorText(error));
    }
  };

  return (
    <Space direction="vertical" size={16} style={{ display: 'flex' }}>
      <Card title={t('tools.mergeTitle')}>
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 16 }}
          message={t('tools.mergeNotice')}
        />
        <Form form={mergeForm} layout="inline" style={{ rowGap: 12 }}>
          <Form.Item
            name="sourceId"
            label={t('tools.sourceId')}
            rules={[{ required: true, message: t('tools.requiredSourceId') }]}
          >
            <InputNumber min={1} precision={0} style={{ width: 160 }} />
          </Form.Item>
          <Form.Item
            name="targetId"
            label={t('tools.targetId')}
            rules={[{ required: true, message: t('tools.requiredTargetId') }]}
          >
            <InputNumber min={1} precision={0} style={{ width: 160 }} />
          </Form.Item>
          <Form.Item name="operatorNote" label={t('common.remark')}>
            <Input maxLength={200} style={{ width: 240 }} />
          </Form.Item>
          <Form.Item>
            <Space>
              <Button
                onClick={() => void handlePreviewMerge()}
                disabled={!hasPermission('sys:crm:customer:merge')}
              >
                {t('tools.preview')}
              </Button>
              <Button
                type="primary"
                danger
                loading={merging}
                disabled={!mergePreview || !hasPermission('sys:crm:customer:merge')}
                onClick={() => void handleMerge()}
              >
                {t('tools.confirmMerge')}
              </Button>
            </Space>
          </Form.Item>
        </Form>

        {mergePreview && (
          <>
            <Divider />
            <Descriptions bordered size="small" column={2}>
              <Descriptions.Item label={t('tools.sourceCustomer')}>
                {mergePreview.sourceName || '-'} ({mergePreview.sourceCode || '-'})
              </Descriptions.Item>
              <Descriptions.Item label={t('tools.targetCustomer')}>
                {mergePreview.targetName || '-'} ({mergePreview.targetCode || '-'})
              </Descriptions.Item>
              <Descriptions.Item label={t('tools.sourceStatus')}>
                {mergePreview.sourceStatus || '-'}
              </Descriptions.Item>
              <Descriptions.Item label={t('tools.targetStatus')}>
                {mergePreview.targetStatus || '-'}
              </Descriptions.Item>
            </Descriptions>
            <Typography.Text strong style={{ display: 'block', margin: '16px 0 8px' }}>
              {t('tools.refCount')}
            </Typography.Text>
            <Table
              size="small"
              rowKey="key"
              pagination={false}
              dataSource={Object.entries(mergePreview.references).map(([key, value]) => ({
                key,
                value,
              }))}
              columns={[
                { title: t('tools.refObject'), dataIndex: 'key' },
                { title: t('tools.count'), dataIndex: 'value', width: 120 },
              ]}
            />
            {mergePreview.warnings.length > 0 && (
              <Alert
                type="warning"
                showIcon
                style={{ marginTop: 16 }}
                message={t('tools.warnings', { list: mergePreview.warnings.join(', ') })}
              />
            )}
          </>
        )}
      </Card>

      <Card title={t('tools.importTitle')}>
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 16 }}
          message={t('tools.importNotice')}
        />
        <Input.TextArea
          rows={8}
          value={csv}
          onChange={(event) => setCsv(event.target.value)}
          placeholder={t('tools.csvPlaceholder')}
        />
        <Space style={{ marginTop: 12 }}>
          <Button
            onClick={() => void handlePreviewImport()}
            disabled={!hasPermission('sys:crm:customer:import')}
          >
            {t('tools.precheck')}
          </Button>
          <Button
            type="primary"
            onClick={() => void handleImport()}
            disabled={!hasPermission('sys:crm:customer:import')}
          >
            {t('tools.runImport')}
          </Button>
        </Space>

        {importPreview && (
          <>
            <Divider />
            <Space size={24} style={{ marginBottom: 12 }}>
              <Typography.Text>
                {t('tools.totalRows', { count: importPreview.total })}
              </Typography.Text>
              <Typography.Text type="success">
                {t('tools.importable', { count: importPreview.valid })}
              </Typography.Text>
              <Typography.Text type="warning">
                {t('tools.duplicates', { count: importPreview.duplicate })}
              </Typography.Text>
              <Typography.Text type="danger">
                {t('tools.invalidCount', { count: importPreview.invalid })}
              </Typography.Text>
            </Space>
            <Table
              size="small"
              rowKey="rowNo"
              pagination={{ pageSize: 10 }}
              dataSource={importPreview.rows}
              columns={[
                { title: t('tools.rowNo'), dataIndex: 'rowNo', width: 80 },
                {
                  title: t('tools.customerName'),
                  dataIndex: 'name',
                  width: 220,
                  render: (value?: string) => value || '-',
                },
                {
                  title: t('common.status'),
                  dataIndex: 'status',
                  width: 110,
                  render: (value: string) => (
                    <Tag
                      color={value === 'OK' ? 'success' : value === 'DUPLICATE' ? 'orange' : 'red'}
                    >
                      {value === 'OK'
                        ? t('tools.importableTag')
                        : value === 'DUPLICATE'
                          ? t('tools.duplicateTag')
                          : t('tools.invalidTag')}
                    </Tag>
                  ),
                },
                {
                  title: t('tools.reason'),
                  dataIndex: 'reason',
                  render: (value?: string) => value || '-',
                },
              ]}
            />
          </>
        )}
        {importResult && (
          <Alert
            style={{ marginTop: 16 }}
            type="success"
            showIcon
            message={t('tools.importResult', {
              created: importResult.created,
              skipped: importResult.skipped,
              failed: importResult.failed,
            })}
          />
        )}
      </Card>

      <Card title={t('tools.exportTitle')}>
        <Typography.Text type="secondary" style={{ display: 'block', marginBottom: 12 }}>
          {t('tools.exportNotice')}
        </Typography.Text>
        <Button
          type="primary"
          onClick={() => void handleExport()}
          disabled={!hasPermission('sys:crm:customer:export')}
        >
          {t('tools.exportCsv')}
        </Button>
      </Card>
    </Space>
  );
}
