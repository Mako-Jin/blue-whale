// 数据集管理（M0）：分页 + 新建/编辑（含 SQL 校验）+ 字段发现 + 前 50 行预览
//
// 保存前的「校验 SQL」与保存后的「字段/预览」都走服务端解析：前端不做 SQL 语法判断，
// 也不缓存字段口径，避免与后端执行结果漂移。

import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  App as AntdApp,
  Button,
  Card,
  Col,
  Descriptions,
  Empty,
  Form,
  Input,
  Modal,
  Popconfirm,
  Row,
  Select,
  Space,
  Spin,
  Table,
  Tabs,
  Tag,
  Typography,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  createDataset,
  createScopeMember,
  deleteDataset,
  deleteScopeMember,
  discoverFields,
  listScopeMembers,
  pageDatasets,
  pageDatasources,
  pageExtractTasks,
  previewDataset,
  updateDataset,
  updateScopeMember,
  validateDataset,
  type SourceMode,
  type Dataset,
  type DatasetField,
  type DatasetPayload,
  type DatasetPreview,
  type DatasetValidateResult,
  type Datasource,
  type ScopeMember,
  type ScopeSubjectType,
  type ScopeType,
} from '../api/bi';
import { errorText } from '../api/client';
import StatusTag from '../components/StatusTag';
import { useI18n, type Translate } from '../i18n';

const PAGE_SIZE = 10;
/** 预览行上限（与后端 M0 一致） */
const PREVIEW_ROW_LIMIT = 50;
const DEFAULT_TENANT_COLUMN = 'tenant_id';
/** 数据源下拉一次性拉取上限（M0 数据源数量级别很小） */
const DATASOURCE_OPTION_SIZE = 200;

function scopeOptions(t: Translate): Array<{ value: ScopeType; label: string }> {
  return [
    { value: 'TENANT', label: t('dataset.scopeTenant') },
    { value: 'ALL', label: t('dataset.scopeAll') },
    { value: 'SELF', label: t('dataset.scopeSelf') },
    { value: 'DEPT', label: t('dataset.scopeDept') },
    { value: 'CUSTOM', label: t('dataset.scopeCustom') },
  ];
}

/** 需要范围列的行级范围 */
const ROW_SCOPED: ScopeType[] = ['SELF', 'DEPT', 'CUSTOM'];

/** 范围列输入框占位（按范围类型给示例，减少填错列名） */
function scopeColumnPlaceholder(scopeType?: ScopeType): string {
  if (scopeType === 'SELF') {
    return 'owner_user_id';
  }
  if (scopeType === 'CUSTOM') {
    return 'customer_id';
  }
  return 'dept_id';
}

function sourceModeOptions(t: Translate): Array<{ value: SourceMode; label: string }> {
  return [
    { value: 'DIRECT', label: t('dataset.sourceDirect') },
    { value: 'EXTRACT', label: t('dataset.sourceExtract') },
  ];
}

/** 预览单元格 */
type PreviewCell = string | number | boolean | null;
/** 预览行：按列 key 摊平，便于 antd Table 直接消费 */
type PreviewRow = Record<string, PreviewCell>;

type DetailTab = 'fields' | 'preview';

interface FormValues {
  code: string;
  name: string;
  datasourceId: string;
  sqlText: string;
  tenantColumn: string;
  scopeType: ScopeType;
  scopeColumn?: string;
  sourceMode: SourceMode;
  watermarkField?: string;
  description?: string;
}

/** 范围映射表单值 */
interface ScopeFormValues {
  subjectType: ScopeSubjectType;
  subjectId: string;
  scopeValue: string;
  remark?: string;
}

/** 表单值 → 写入体 */
function toPayload(values: FormValues): DatasetPayload {
  return {
    code: values.code.trim(),
    name: values.name.trim(),
    datasourceId: values.datasourceId,
    sqlText: values.sqlText.trim(),
    tenantColumn: values.tenantColumn.trim(),
    scopeType: values.scopeType,
    scopeColumn: ROW_SCOPED.includes(values.scopeType)
      ? values.scopeColumn?.trim() || undefined
      : undefined,
    sourceMode: values.sourceMode ?? 'DIRECT',
    watermarkField:
      values.sourceMode === 'EXTRACT' ? values.watermarkField?.trim() || undefined : undefined,
    description: values.description?.trim() || undefined,
  };
}

/** 字段角色文案 */
function roleLabel(t: Translate, role?: string | null): string {
  if (role === 'DIMENSION') {
    return t('dataset.roleDimension');
  }
  if (role === 'MEASURE') {
    return t('dataset.roleMeasure');
  }
  return role ?? '-';
}

export default function DatasetPage() {
  const { t } = useI18n();
  const { message } = AntdApp.useApp();
  const [form] = Form.useForm<FormValues>();
  const sourceMode = Form.useWatch('sourceMode', form);
  const scopeType = Form.useWatch('scopeType', form);

  const [rows, setRows] = useState<Dataset[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [keyword, setKeyword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [datasources, setDatasources] = useState<Datasource[]>([]);
  const [datasourceError, setDatasourceError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Dataset | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [validating, setValidating] = useState(false);
  const [validation, setValidation] = useState<DatasetValidateResult | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);

  const [detailOpen, setDetailOpen] = useState(false);
  const [detailDataset, setDetailDataset] = useState<Dataset | null>(null);
  const [detailTab, setDetailTab] = useState<DetailTab>('fields');
  const [detailError, setDetailError] = useState<string | null>(null);
  const [fields, setFields] = useState<DatasetField[]>([]);
  const [fieldsLoading, setFieldsLoading] = useState(false);
  const [preview, setPreview] = useState<DatasetPreview | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const [scopeForm] = Form.useForm<ScopeFormValues>();
  const [scopeDataset, setScopeDataset] = useState<Dataset | null>(null);
  const [scopeMembers, setScopeMembers] = useState<ScopeMember[]>([]);
  const [scopeLoading, setScopeLoading] = useState(false);
  const [scopeSaving, setScopeSaving] = useState(false);
  const [scopeError, setScopeError] = useState<string | null>(null);
  const [scopeEditingId, setScopeEditingId] = useState<string | null>(null);

  const load = useCallback(async (page: number, search: string) => {
    setLoading(true);
    try {
      const data = await pageDatasets({
        current: page,
        size: PAGE_SIZE,
        keyword: search || undefined,
      });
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

  /** 数据源下拉：失败只影响「新建/编辑」可选性，不打断列表浏览 */
  useEffect(() => {
    let cancelled = false;
    pageDatasources({ current: 1, size: DATASOURCE_OPTION_SIZE })
      .then((data) => {
        if (!cancelled) {
          setDatasources(data.records ?? []);
          setDatasourceError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setDatasources([]);
          setDatasourceError(errorText(err));
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({
      tenantColumn: DEFAULT_TENANT_COLUMN,
      scopeType: 'TENANT',
      scopeColumn: undefined,
      sourceMode: 'DIRECT',
      description: '',
    });
    setValidation(null);
    setValidationError(null);
    setModalOpen(true);
  };

  const openEdit = (record: Dataset) => {
    setEditing(record);
    form.resetFields();
    form.setFieldsValue({
      code: record.code,
      name: record.name,
      datasourceId: record.datasourceId,
      sqlText: record.sqlText,
      tenantColumn: record.tenantColumn || DEFAULT_TENANT_COLUMN,
      scopeType: record.scopeType,
      scopeColumn: record.scopeColumn ?? undefined,
      sourceMode: record.sourceMode ?? 'DIRECT',
      watermarkField: undefined,
      description: record.description ?? '',
    });
    setValidation(null);
    setValidationError(null);
    setModalOpen(true);
    if (record.sourceMode === 'EXTRACT') {
      // 回填已有任务的增量水位字段，避免编辑数据集时被误切为全量覆盖
      void pageExtractTasks({ current: 1, size: 1, datasetId: record.id })
        .then((data) => {
          const task = data.records?.[0];
          if (task?.watermarkField) {
            form.setFieldsValue({ watermarkField: task.watermarkField });
          }
        })
        .catch(() => undefined);
    }
  };

  const submit = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) {
      return;
    }
    setSubmitting(true);
    try {
      const payload = toPayload(values);
      if (editing) {
        await updateDataset(editing.id, payload);
      } else {
        await createDataset(payload);
      }
      message.success(t('dataset.saved'));
      setModalOpen(false);
      await load(editing ? current : 1, keyword);
    } catch (err) {
      message.error(errorText(err));
    } finally {
      setSubmitting(false);
    }
  };

  const runValidate = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) {
      return;
    }
    setValidating(true);
    setValidationError(null);
    try {
      const result = await validateDataset(toPayload(values));
      setValidation(result);
      if (result.valid) {
        message.success(t('dataset.validateOk', { count: result.fields.length }));
      } else {
        message.error(result.message || t('dataset.validateFailed'));
      }
    } catch (err) {
      setValidation(null);
      setValidationError(errorText(err));
    } finally {
      setValidating(false);
    }
  };

  const remove = async (record: Dataset) => {
    try {
      await deleteDataset(record.id);
      message.success(t('dataset.deleted'));
      await load(current, keyword);
    } catch (err) {
      message.error(errorText(err));
    }
  };

  /** 加载数据集的范围映射（仅 CUSTOM 数据集会调用） */
  const loadScopeMembers = useCallback(async (datasetId: string) => {
    setScopeLoading(true);
    try {
      setScopeMembers(await listScopeMembers(datasetId));
      setScopeError(null);
    } catch (err) {
      setScopeMembers([]);
      setScopeError(errorText(err));
    } finally {
      setScopeLoading(false);
    }
  }, []);

  const openScopeMapping = (record: Dataset) => {
    setScopeDataset(record);
    setScopeMembers([]);
    setScopeError(null);
    setScopeEditingId(null);
    scopeForm.resetFields();
    scopeForm.setFieldsValue({ subjectType: 'USER' });
    if (record.scopeType === 'CUSTOM') {
      void loadScopeMembers(record.id);
    }
  };

  const submitScopeMember = async () => {
    if (!scopeDataset) {
      return;
    }
    const values = await scopeForm.validateFields().catch(() => null);
    if (!values) {
      return;
    }
    setScopeSaving(true);
    try {
      const payload = {
        subjectType: values.subjectType,
        subjectId: values.subjectId.trim(),
        scopeValue: values.scopeValue.trim(),
        remark: values.remark?.trim() || undefined,
      };
      if (scopeEditingId) {
        await updateScopeMember(scopeEditingId, payload);
      } else {
        await createScopeMember({ ...payload, datasetId: scopeDataset.id });
      }
      message.success(t('dataset.scopeSaved'));
      cancelEditScopeMember();
      await loadScopeMembers(scopeDataset.id);
    } catch (err) {
      message.error(errorText(err));
    } finally {
      setScopeSaving(false);
    }
  };

  const startEditScopeMember = (member: ScopeMember) => {
    setScopeEditingId(member.id);
    scopeForm.setFieldsValue({
      subjectType: member.subjectType,
      subjectId: member.subjectId,
      scopeValue: member.scopeValue,
      remark: member.remark ?? '',
    });
  };

  const cancelEditScopeMember = () => {
    setScopeEditingId(null);
    scopeForm.resetFields();
    scopeForm.setFieldsValue({ subjectType: 'USER' });
  };

  const removeScopeMember = async (member: ScopeMember) => {
    try {
      await deleteScopeMember(member.id);
      message.success(t('dataset.scopeDeleted'));
      if (scopeDataset) {
        await loadScopeMembers(scopeDataset.id);
      }
    } catch (err) {
      message.error(errorText(err));
    }
  };

  const loadFields = async (id: string) => {
    setFieldsLoading(true);
    try {
      const result = await discoverFields(id);
      setFields(result.fields);
      setDetailError(null);
    } catch (err) {
      setFields([]);
      setDetailError(errorText(err));
    } finally {
      setFieldsLoading(false);
    }
  };

  const loadPreview = async (id: string) => {
    setPreviewLoading(true);
    try {
      setPreview(await previewDataset(id));
      setDetailError(null);
    } catch (err) {
      setPreview(null);
      setDetailError(errorText(err));
    } finally {
      setPreviewLoading(false);
    }
  };

  const openDetail = (record: Dataset, tab: DetailTab) => {
    setDetailDataset(record);
    setDetailTab(tab);
    setFields([]);
    setPreview(null);
    setDetailError(null);
    setDetailOpen(true);
    if (tab === 'fields') {
      void loadFields(record.id);
    } else {
      void loadPreview(record.id);
    }
  };

  /** 切 Tab 时按需补拉：重复切换不重复打接口 */
  const switchDetailTab = (tab: DetailTab) => {
    setDetailTab(tab);
    if (!detailDataset) {
      return;
    }
    if (tab === 'fields' && fields.length === 0 && !fieldsLoading) {
      void loadFields(detailDataset.id);
    }
    if (tab === 'preview' && !preview && !previewLoading) {
      void loadPreview(detailDataset.id);
    }
  };

  const datasourceOptions = datasources.map((item) => ({
    value: item.id,
    label: t('datasource.option', { name: item.name, code: item.code }),
  }));

  const columns: ColumnsType<Dataset> = [
    { title: t('common.code'), dataIndex: 'code', key: 'code', width: 180 },
    { title: t('common.name'), dataIndex: 'name', key: 'name', width: 200, ellipsis: true },
    {
      title: t('dataset.columnSourceMode'),
      dataIndex: 'sourceMode',
      key: 'sourceMode',
      width: 110,
      render: (value?: SourceMode) =>
        value === 'EXTRACT' ? <Tag color="purple">EXTRACT</Tag> : <Tag>DIRECT</Tag>,
    },
    {
      title: t('dataset.columnDatasource'),
      key: 'datasource',
      width: 200,
      ellipsis: true,
      render: (_, record) => record.datasourceName ?? record.datasourceCode ?? record.datasourceId,
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 90,
      render: (status: string) => <StatusTag status={status} />,
    },
    {
      title: t('common.updateTime'),
      dataIndex: 'updateTime',
      key: 'updateTime',
      width: 180,
      render: (value?: string | null) => value ?? '-',
    },
    {
      title: t('common.actions'),
      key: 'actions',
      width: 360,
      render: (_, record) => (
        <Space size={4}>
          <Button type="link" size="small" onClick={() => openEdit(record)}>
            {t('common.edit')}
          </Button>
          <Button type="link" size="small" onClick={() => openScopeMapping(record)}>
            {t('dataset.scopeMapping')}
          </Button>
          <Button type="link" size="small" onClick={() => openDetail(record, 'fields')}>
            {t('dataset.fields')}
          </Button>
          <Button type="link" size="small" onClick={() => openDetail(record, 'preview')}>
            {t('dataset.preview')}
          </Button>
          <Popconfirm
            title={t('dataset.deleteConfirm', { name: record.name })}
            okText={t('common.delete')}
            cancelText={t('common.cancel')}
            onConfirm={() => void remove(record)}
          >
            <Button type="link" size="small" danger>
              {t('common.delete')}
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const fieldColumns: ColumnsType<DatasetField> = [
    { title: t('dataset.fieldName'), dataIndex: 'key', key: 'key', width: 220 },
    {
      title: t('dataset.fieldLabel'),
      dataIndex: 'label',
      key: 'label',
      width: 200,
      render: (label?: string | null) => label ?? '-',
    },
    { title: t('dataset.fieldType'), dataIndex: 'type', key: 'type', width: 140 },
    {
      title: t('dataset.fieldRole'),
      dataIndex: 'role',
      key: 'role',
      width: 120,
      render: (role?: string | null) => roleLabel(t, role),
    },
  ];

  const previewColumns: ColumnsType<PreviewRow> = (preview?.columns ?? []).map((column) => ({
    title: column.label || column.key,
    dataIndex: column.key,
    key: column.key,
    width: 160,
    ellipsis: true,
    render: (value: PreviewCell) => (value === null || value === undefined ? '-' : String(value)),
  }));

  const scopeColumns: ColumnsType<ScopeMember> = [
    {
      title: t('dataset.scopeSubjectType'),
      dataIndex: 'subjectType',
      key: 'subjectType',
      width: 100,
      render: (value: ScopeSubjectType) =>
        value === 'USER' ? t('dataset.scopeSubjectUser') : t('dataset.scopeSubjectDept'),
    },
    { title: t('dataset.scopeSubjectId'), dataIndex: 'subjectId', key: 'subjectId', width: 140 },
    { title: t('dataset.scopeValue'), dataIndex: 'scopeValue', key: 'scopeValue', width: 160 },
    {
      title: t('dataset.scopeRemark'),
      dataIndex: 'remark',
      key: 'remark',
      ellipsis: true,
      render: (value?: string | null) => value ?? '-',
    },
    {
      title: t('common.updateTime'),
      dataIndex: 'updateTime',
      key: 'updateTime',
      width: 180,
      render: (value?: string | null) => value ?? '-',
    },
    {
      title: t('common.actions'),
      key: 'actions',
      width: 140,
      render: (_, record) => (
        <Space size={4}>
          <Button type="link" size="small" onClick={() => startEditScopeMember(record)}>
            {t('common.edit')}
          </Button>
          <Popconfirm
            title={t('dataset.scopeDeleteConfirm', { value: record.scopeValue })}
            okText={t('common.delete')}
            cancelText={t('common.cancel')}
            onConfirm={() => void removeScopeMember(record)}
          >
            <Button type="link" size="small" danger>
              {t('common.delete')}
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const previewRows: PreviewRow[] = (preview?.rows ?? [])
    .slice(0, PREVIEW_ROW_LIMIT)
    .map((row, rowIndex) => {
      const record: PreviewRow = { rowKey: String(rowIndex + 1) };
      (preview?.columns ?? []).forEach((column, columnIndex) => {
        record[column.key] = row[columnIndex] ?? null;
      });
      return record;
    });

  return (
    <Card
      title={t('dataset.title')}
      extra={
        <Space>
          <Input.Search
            allowClear
            placeholder={t('dataset.searchPlaceholder')}
            style={{ width: 240 }}
            onSearch={(value) => {
              const next = value.trim();
              setKeyword(next);
              void load(1, next);
            }}
          />
          <Button type="primary" onClick={openCreate}>
            {t('dataset.create')}
          </Button>
        </Space>
      }
    >
      <Typography.Paragraph type="secondary">{t('dataset.intro')}</Typography.Paragraph>

      {error ? (
        <Alert
          type="error"
          showIcon
          style={{ marginBottom: 12 }}
          message={t('dataset.loadFailed')}
          description={error}
          action={
            <Button size="small" onClick={() => void load(current, keyword)}>
              {t('common.refresh')}
            </Button>
          }
        />
      ) : null}

      <Table<Dataset>
        rowKey="id"
        size="small"
        loading={loading}
        columns={columns}
        dataSource={rows}
        locale={{ emptyText: t('common.empty') }}
        scroll={{ x: 1200 }}
        pagination={{
          current,
          pageSize: PAGE_SIZE,
          total,
          showSizeChanger: false,
          showTotal: (value) => t('common.totalRecords', { count: value }),
          onChange: (page) => void load(page, keyword),
        }}
      />

      <Modal
        open={modalOpen}
        title={editing ? t('dataset.edit') : t('dataset.create')}
        width={760}
        maskClosable={false}
        onCancel={() => setModalOpen(false)}
        footer={
          <Space>
            <Button loading={validating} onClick={() => void runValidate()}>
              {t('dataset.validate')}
            </Button>
            <Button onClick={() => setModalOpen(false)}>{t('common.cancel')}</Button>
            <Button type="primary" loading={submitting} onClick={() => void submit()}>
              {t('common.save')}
            </Button>
          </Space>
        }
      >
        {datasourceError ? (
          <Alert
            type="warning"
            showIcon
            style={{ marginBottom: 12 }}
            message={t('dataset.datasourceLoadFailed')}
            description={datasourceError}
          />
        ) : null}

        <Form form={form} layout="vertical" preserve={false}>
          <Form.Item
            name="code"
            label={t('common.code')}
            rules={[{ required: true, message: t('common.required', { label: t('common.code') }) }]}
          >
            <Input placeholder="erp_sales_monthly" maxLength={64} />
          </Form.Item>
          <Form.Item
            name="name"
            label={t('common.name')}
            rules={[{ required: true, message: t('common.required', { label: t('common.name') }) }]}
          >
            <Input placeholder={t('dataset.namePlaceholder')} maxLength={128} />
          </Form.Item>
          <Form.Item
            name="datasourceId"
            label={t('dataset.formDatasource')}
            rules={[{ required: true, message: t('dataset.formDatasourcePlaceholder') }]}
          >
            <Select
              showSearch
              optionFilterProp="label"
              options={datasourceOptions}
              placeholder={t('dataset.formDatasourcePlaceholder')}
            />
          </Form.Item>
          <Form.Item name="sourceMode" label={t('dataset.formSourceMode')}>
            <Select options={sourceModeOptions(t)} />
          </Form.Item>
          {sourceMode === 'EXTRACT' ? (
            <Form.Item
              name="watermarkField"
              label={t('dataset.formWatermark')}
              extra={`${t('dataset.watermarkPlaceholder')}；${t('dataset.extractHint')}`}
            >
              <Input placeholder="updated_at" maxLength={64} />
            </Form.Item>
          ) : null}
          <Form.Item
            name="sqlText"
            label={t('dataset.formSql')}
            rules={[
              { required: true, message: t('common.required', { label: t('dataset.formSql') }) },
            ]}
          >
            <Input.TextArea
              rows={8}
              spellCheck={false}
              placeholder={t('dataset.formSqlPlaceholder')}
              style={{ fontFamily: 'Menlo, Consolas, monospace', fontSize: 13 }}
            />
          </Form.Item>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item
                name="tenantColumn"
                label={t('dataset.formTenantColumn')}
                rules={[
                  {
                    required: true,
                    message: t('common.required', { label: t('dataset.formTenantColumn') }),
                  },
                ]}
              >
                <Input placeholder={DEFAULT_TENANT_COLUMN} maxLength={64} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="scopeType" label={t('dataset.formScope')}>
                <Select options={scopeOptions(t)} />
              </Form.Item>
            </Col>
          </Row>
          {scopeType && ROW_SCOPED.includes(scopeType) ? (
            <Form.Item
              name="scopeColumn"
              label={t('dataset.formScopeColumn')}
              extra={t('dataset.formScopeColumnHint')}
              rules={[
                {
                  required: true,
                  message: t('common.required', { label: t('dataset.formScopeColumn') }),
                },
              ]}
            >
              <Input placeholder={scopeColumnPlaceholder(scopeType)} maxLength={64} />
            </Form.Item>
          ) : null}
          <Form.Item name="description" label={t('common.description')}>
            <Input.TextArea rows={2} maxLength={255} />
          </Form.Item>
        </Form>

        {validationError ? (
          <Alert
            type="error"
            showIcon
            message={t('dataset.validateFailed')}
            description={validationError}
          />
        ) : null}
        {validation ? (
          <>
            <Alert
              type={validation.valid ? 'success' : 'error'}
              showIcon
              message={
                validation.valid
                  ? t('dataset.validateOk', { count: validation.fields.length })
                  : t('dataset.validateFailed')
              }
              description={validation.message || undefined}
            />
            {validation.fields.length > 0 ? (
              <Table<DatasetField>
                style={{ marginTop: 12 }}
                rowKey="key"
                size="small"
                pagination={false}
                columns={fieldColumns}
                dataSource={validation.fields}
              />
            ) : null}
          </>
        ) : null}
      </Modal>

      <Modal
        open={detailOpen}
        title={`${t('dataset.detailTitle')}：${detailDataset?.name ?? ''}`}
        width={1000}
        footer={null}
        onCancel={() => setDetailOpen(false)}
      >
        <Spin spinning={fieldsLoading || previewLoading}>
          {detailError ? (
            <Alert
              type="error"
              showIcon
              style={{ marginBottom: 12 }}
              message={t('common.loadFailed')}
              description={detailError}
            />
          ) : null}
          <Tabs
            activeKey={detailTab}
            onChange={(key) => switchDetailTab(key as DetailTab)}
            items={[
              {
                key: 'fields',
                label: t('dataset.tabFields'),
                children:
                  fields.length > 0 ? (
                    <Table<DatasetField>
                      rowKey="key"
                      size="small"
                      pagination={false}
                      columns={fieldColumns}
                      dataSource={fields}
                    />
                  ) : (
                    <Empty description={t('dataset.noFields')} />
                  ),
              },
              {
                key: 'preview',
                label: t('dataset.tabPreview'),
                children: preview ? (
                  <>
                    <Descriptions
                      size="small"
                      column={3}
                      style={{ marginBottom: 12 }}
                      items={[
                        {
                          key: 'total',
                          label: t('dataset.previewTotal'),
                          children: preview.total ?? '-',
                        },
                        {
                          key: 'cost',
                          label: t('dataset.previewCost'),
                          children:
                            preview.costMs === null || preview.costMs === undefined
                              ? '-'
                              : `${preview.costMs} ms`,
                        },
                        {
                          key: 'cached',
                          label: t('dataset.previewCached'),
                          children: preview.cached ? t('common.yes') : t('common.no'),
                        },
                      ]}
                    />
                    <Typography.Paragraph type="secondary" style={{ marginBottom: 8 }}>
                      {t('dataset.previewLimit', { count: PREVIEW_ROW_LIMIT })}
                    </Typography.Paragraph>
                    <Table<PreviewRow>
                      rowKey="rowKey"
                      size="small"
                      pagination={false}
                      columns={previewColumns}
                      dataSource={previewRows}
                      scroll={{ x: 'max-content' }}
                      locale={{ emptyText: t('dataset.previewEmpty') }}
                    />
                  </>
                ) : (
                  <Empty description={t('dataset.previewEmpty')} />
                ),
              },
            ]}
          />
        </Spin>
      </Modal>

      <Modal
        open={scopeDataset !== null}
        title={`${t('dataset.scopeMappingTitle')}：${scopeDataset?.name ?? ''}`}
        width={900}
        footer={null}
        onCancel={() => setScopeDataset(null)}
      >
        <Typography.Paragraph type="secondary">
          {t('dataset.scopeMappingIntro')}
        </Typography.Paragraph>
        {scopeDataset && scopeDataset.scopeType !== 'CUSTOM' ? (
          <Alert type="warning" showIcon message={t('dataset.scopeMappingNotCustom')} />
        ) : (
          <Spin spinning={scopeLoading}>
            {scopeError ? (
              <Alert
                type="error"
                showIcon
                style={{ marginBottom: 12 }}
                message={t('dataset.scopeLoadFailed')}
                description={scopeError}
                action={
                  <Button
                    size="small"
                    onClick={() => {
                      if (scopeDataset) {
                        void loadScopeMembers(scopeDataset.id);
                      }
                    }}
                  >
                    {t('common.refresh')}
                  </Button>
                }
              />
            ) : null}
            <Form
              form={scopeForm}
              layout="vertical"
              preserve={false}
              onFinish={() => void submitScopeMember()}
            >
              <Row gutter={12}>
                <Col span={5}>
                  <Form.Item
                    name="subjectType"
                    label={t('dataset.scopeSubjectType')}
                    rules={[
                      {
                        required: true,
                        message: t('common.required', { label: t('dataset.scopeSubjectType') }),
                      },
                    ]}
                  >
                    <Select
                      options={[
                        { value: 'USER', label: t('dataset.scopeSubjectUser') },
                        { value: 'DEPT', label: t('dataset.scopeSubjectDept') },
                      ]}
                    />
                  </Form.Item>
                </Col>
                <Col span={5}>
                  <Form.Item
                    name="subjectId"
                    label={t('dataset.scopeSubjectId')}
                    rules={[
                      {
                        required: true,
                        message: t('common.required', { label: t('dataset.scopeSubjectId') }),
                      },
                      { pattern: /^\d+$/, message: t('dataset.scopeSubjectIdPlaceholder') },
                    ]}
                  >
                    <Input placeholder={t('dataset.scopeSubjectIdPlaceholder')} maxLength={32} />
                  </Form.Item>
                </Col>
                <Col span={6}>
                  <Form.Item
                    name="scopeValue"
                    label={t('dataset.scopeValue')}
                    rules={[
                      {
                        required: true,
                        message: t('common.required', { label: t('dataset.scopeValue') }),
                      },
                    ]}
                  >
                    <Input placeholder={t('dataset.scopeValuePlaceholder')} maxLength={128} />
                  </Form.Item>
                </Col>
                <Col span={8}>
                  <Form.Item name="remark" label={t('dataset.scopeRemark')}>
                    <Input maxLength={255} />
                  </Form.Item>
                </Col>
              </Row>
              <Space style={{ marginBottom: 12 }}>
                <Button type="primary" htmlType="submit" loading={scopeSaving}>
                  {scopeEditingId ? t('dataset.scopeSaveEdit') : t('dataset.scopeAdd')}
                </Button>
                {scopeEditingId ? (
                  <Button onClick={cancelEditScopeMember}>{t('dataset.scopeCancelEdit')}</Button>
                ) : null}
              </Space>
            </Form>
            <Table<ScopeMember>
              rowKey="id"
              size="small"
              pagination={false}
              columns={scopeColumns}
              dataSource={scopeMembers}
              scroll={{ x: 900 }}
              locale={{ emptyText: t('dataset.scopeEmpty') }}
            />
          </Spin>
        )}
      </Modal>
    </Card>
  );
}
