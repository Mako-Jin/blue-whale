// 销售预测与目标：预测快照生成 / 调整 / 调整记录，目标新建 / 调整 / 删除 / 完成度
import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Descriptions,
  Drawer,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Progress,
  Select,
  Space,
  Table,
  Tabs,
  Tag,
  Typography,
  message,
} from 'antd';
import type { TableProps } from 'antd';
import {
  adjustForecast,
  createSalesTarget,
  deleteSalesTarget,
  generateForecast,
  getSalesTargetCompletion,
  listForecastAdjustments,
  listSalesTargetAdjustments,
  pageForecasts,
  pageSalesTargets,
  updateSalesTarget,
  type ForecastAdjustmentView,
  type ForecastPageQuery,
  type ForecastSnapshotView,
  type SalesTargetAdjustmentView,
  type SalesTargetPageQuery,
  type SalesTargetSaveInput,
  type SalesTargetUpdateInput,
  type SalesTargetView,
  type TargetCompletionView,
} from '../../api/crm';
import { hasPermission } from '../../utils/permission';
import {
  FORECAST_FIELD_LABEL_KEYS,
  FORECAST_PERIOD_TYPE_LABEL_KEYS,
  FORECAST_SCOPE_TYPE_LABEL_KEYS,
  enumOptions,
  formatDateTime,
  labelOf,
} from '../../utils/dict';
import { useI18n } from '../../i18n';
import { tt } from '../../i18n/t';

/** 预测 / 目标筛选条件 */
interface PeriodFilterValues {
  period?: string;
  periodType?: string;
  scopeType?: string;
  ownerId?: number | null;
  deptId?: number | null;
}

/** 生成预测表单值 */
interface GenerateFormValues {
  period: string;
  periodType: string;
  scopeType: string;
  ownerId?: number | null;
  deptId?: number | null;
}

/** 预测调整表单值 */
interface ForecastAdjustFormValues {
  fieldCode: string;
  amount: number;
  reason: string;
}

/** 新建目标表单值 */
interface TargetFormValues {
  period: string;
  periodType: string;
  scopeType: string;
  ownerId?: number | null;
  deptId?: number | null;
  targetAmount: number;
  remark?: string;
}

/** 编辑目标表单值 */
interface TargetUpdateFormValues {
  targetAmount: number;
  reason?: string;
  remark?: string;
}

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
 * 格式化金额。
 *
 * @param value 后端金额
 * @returns 千分位金额文本
 */
function formatAmount(value?: number | string | null): string {
  if (value === null || value === undefined || value === '') {
    return '-';
  }
  const num = Number(value);
  return Number.isNaN(num)
    ? String(value)
    : num.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/**
 * 生成本期默认值。
 *
 * @returns yyyy-MM 周期
 */
function currentPeriod(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

/**
 * 周期范围描述。
 *
 * @param scopeType 范围类型
 * @param ownerId 负责人
 * @param deptId 部门
 * @returns 描述文本
 */
function scopeText(
  scopeType?: string | null,
  ownerId?: number | null,
  deptId?: number | null,
): string {
  if (scopeType === 'DEPT') {
    return tt('fc.scopeDept', { deptId: deptId ?? '-' });
  }
  return tt('fc.scopeOwner', { ownerId: ownerId ?? '-' });
}

/** 预测调整记录抽屉 */
function ForecastAdjustmentDrawer({
  snapshot,
  onClose,
}: {
  snapshot: ForecastSnapshotView | null;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const [rows, setRows] = useState<ForecastAdjustmentView[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!snapshot) {
      setRows([]);
      return;
    }
    let active = true;
    setLoading(true);
    listForecastAdjustments(snapshot.id)
      .then((records) => {
        if (active) {
          setRows(records);
        }
      })
      .catch((error: unknown) => {
        message.error(errorText(error));
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [snapshot]);

  const columns: TableProps<ForecastAdjustmentView>['columns'] = [
    {
      title: t('fc.fieldCode'),
      dataIndex: 'fieldCode',
      width: 120,
      render: (value?: string | null) => labelOf(FORECAST_FIELD_LABEL_KEYS, value, t),
    },
    {
      title: t('fc.beforeAmount'),
      dataIndex: 'beforeAmount',
      width: 140,
      align: 'right',
      render: (value?: number | string | null) => formatAmount(value),
    },
    {
      title: t('fc.afterAmount'),
      dataIndex: 'afterAmount',
      width: 140,
      align: 'right',
      render: (value?: number | string | null) => formatAmount(value),
    },
    {
      title: t('fc.reason'),
      dataIndex: 'reason',
      ellipsis: true,
      render: (value?: string | null) => value || '-',
    },
    {
      title: t('fc.operator'),
      dataIndex: 'operatorId',
      width: 100,
      render: (value?: number | null) => value ?? '-',
    },
    {
      title: t('fc.adjustedAt'),
      dataIndex: 'adjustedAt',
      width: 170,
      render: (value?: string | null) => formatDateTime(value),
    },
  ];

  return (
    <Drawer
      open={Boolean(snapshot)}
      title={
        snapshot
          ? t('fc.historyTitle', { period: snapshot.period ?? '-' })
          : t('fc.historyTitlePlain')
      }
      width={760}
      onClose={onClose}
    >
      <Table<ForecastAdjustmentView>
        rowKey="id"
        size="small"
        loading={loading}
        columns={columns}
        dataSource={rows}
        pagination={false}
      />
    </Drawer>
  );
}

/** 生成预测弹窗 */
function GenerateModal({
  open,
  onCancel,
  onSaved,
}: {
  open: boolean;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const [form] = Form.useForm<GenerateFormValues>();
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      form.resetFields();
      form.setFieldsValue({ period: currentPeriod(), periodType: 'MONTH', scopeType: 'USER' });
    }
  }, [open, form]);

  const handleOk = async () => {
    setSaving(true);
    try {
      const values = await form.validateFields();
      const result = await generateForecast({
        period: values.period,
        periodType: values.periodType,
        scopeType: values.scopeType,
        ownerId: values.ownerId ?? null,
        deptId: values.deptId ?? null,
      });
      message.success(t('fc.generateSuccess', { period: result.period ?? values.period }));
      onSaved();
    } catch (error) {
      if (error instanceof Error) {
        message.error(errorText(error));
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      title={t('fc.generateTitle')}
      confirmLoading={saving}
      okText={t('fc.generate')}
      cancelText={t('common.cancel')}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnClose
    >
      <Form form={form} layout="vertical" preserve={false}>
        <Form.Item
          name="period"
          label={t('fc.forecastPeriod')}
          rules={[{ required: true, message: t('fc.forecastPeriodRequired') }]}
          extra={t('fc.periodExtra')}
        >
          <Input placeholder={t('fc.periodPlaceholder')} maxLength={10} />
        </Form.Item>
        <Form.Item name="periodType" label={t('fc.periodType')} rules={[{ required: true }]}>
          <Select options={enumOptions(FORECAST_PERIOD_TYPE_LABEL_KEYS, t)} />
        </Form.Item>
        <Form.Item name="scopeType" label={t('fc.scopeType')} rules={[{ required: true }]}>
          <Select options={enumOptions(FORECAST_SCOPE_TYPE_LABEL_KEYS, t)} />
        </Form.Item>
        <Space size={12} style={{ display: 'flex' }}>
          <Form.Item
            name="ownerId"
            label={t('common.employeeId')}
            style={{ flex: 1 }}
            extra={t('fc.ownerIdExtra')}
          >
            <InputNumber min={1} precision={0} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item
            name="deptId"
            label={t('common.deptId')}
            style={{ flex: 1 }}
            extra={t('fc.deptIdExtra')}
          >
            <InputNumber min={1} precision={0} style={{ width: '100%' }} />
          </Form.Item>
        </Space>
      </Form>
    </Modal>
  );
}

/** 预测调整弹窗 */
function ForecastAdjustModal({
  snapshot,
  onCancel,
  onSaved,
}: {
  snapshot: ForecastSnapshotView | null;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const [form] = Form.useForm<ForecastAdjustFormValues>();
  const [saving, setSaving] = useState(false);
  const fieldValue = Form.useWatch('fieldCode', form);

  useEffect(() => {
    if (!snapshot) {
      return;
    }
    form.resetFields();
    form.setFieldsValue({
      fieldCode: 'BEST',
      amount:
        snapshot.bestAmount === null || snapshot.bestAmount === undefined
          ? 0
          : Number(snapshot.bestAmount),
      reason: '',
    });
  }, [snapshot, form]);

  const handleFieldChange = (value: string) => {
    if (!snapshot) {
      return;
    }
    const amounts: Record<string, number | string | null | undefined> = {
      PIPELINE: snapshot.pipelineAmount,
      BEST: snapshot.bestAmount,
      COMMIT: snapshot.commitAmount,
    };
    const current = amounts[value];
    form.setFieldsValue({
      amount: current === null || current === undefined ? 0 : Number(current),
    });
  };

  const handleOk = async () => {
    if (!snapshot) {
      return;
    }
    setSaving(true);
    try {
      const values = await form.validateFields();
      await adjustForecast(snapshot.id, {
        fieldCode: values.fieldCode,
        amount: values.amount,
        reason: values.reason,
      });
      message.success(t('fc.adjustSuccess'));
      onSaved();
    } catch (error) {
      if (error instanceof Error) {
        message.error(errorText(error));
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={Boolean(snapshot)}
      title={
        snapshot
          ? t('fc.adjustTitle', { period: snapshot.period ?? '-' })
          : t('fc.adjustTitlePlain')
      }
      confirmLoading={saving}
      okText={t('common.save')}
      cancelText={t('common.cancel')}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnClose
    >
      <Form form={form} layout="vertical" preserve={false}>
        <Form.Item
          name="fieldCode"
          label={t('fc.fieldCode')}
          rules={[{ required: true, message: t('fc.fieldRequired') }]}
        >
          <Select
            options={enumOptions(FORECAST_FIELD_LABEL_KEYS, t)}
            onChange={handleFieldChange}
          />
        </Form.Item>
        <Form.Item
          name="amount"
          label={t('fc.amountAfter')}
          rules={[{ required: true, message: t('fc.amountAfterRequired') }]}
          extra={t('fc.currentField', { field: labelOf(FORECAST_FIELD_LABEL_KEYS, fieldValue, t) })}
        >
          <InputNumber min={0} precision={2} style={{ width: '100%' }} />
        </Form.Item>
        <Form.Item
          name="reason"
          label={t('fc.adjustReason')}
          rules={[{ required: true, message: t('fc.adjustReasonRequired') }]}
        >
          <Input.TextArea rows={3} maxLength={500} showCount />
        </Form.Item>
      </Form>
    </Modal>
  );
}

/** 销售预测 Tab */
function ForecastTab() {
  const { t } = useI18n();
  const [form] = Form.useForm<PeriodFilterValues>();
  const [rows, setRows] = useState<ForecastSnapshotView[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState<ForecastPageQuery>({});
  const [page, setPage] = useState({ current: 1, size: 10 });
  const [generateOpen, setGenerateOpen] = useState(false);
  const [adjustTarget, setAdjustTarget] = useState<ForecastSnapshotView | null>(null);
  const [historyTarget, setHistoryTarget] = useState<ForecastSnapshotView | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const result = await pageForecasts({ ...filters, current: page.current, size: page.size });
      setRows(result.records);
      setTotal(Number(result.total));
    } catch (error) {
      message.error(errorText(error));
    } finally {
      setLoading(false);
    }
  }, [filters, page]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSearch = (values: PeriodFilterValues) => {
    setFilters({
      period: values.period || undefined,
      periodType: values.periodType || undefined,
      scopeType: values.scopeType || undefined,
      ownerId: values.ownerId ?? null,
      deptId: values.deptId ?? null,
    });
    setPage((prev) => ({ ...prev, current: 1 }));
  };

  const handleReset = () => {
    form.resetFields();
    setFilters({});
    setPage((prev) => ({ ...prev, current: 1 }));
  };

  const columns: TableProps<ForecastSnapshotView>['columns'] = [
    {
      title: t('fc.period'),
      dataIndex: 'period',
      width: 110,
      render: (value?: string | null) => value || '-',
    },
    {
      title: t('common.type'),
      dataIndex: 'periodType',
      width: 80,
      render: (value?: string | null) => labelOf(FORECAST_PERIOD_TYPE_LABEL_KEYS, value, t),
    },
    {
      title: t('fc.scope'),
      dataIndex: 'scopeType',
      width: 140,
      render: (_: unknown, row) => scopeText(row.scopeType, row.ownerId, row.deptId),
    },
    {
      title: t('dict.forecastField.PIPELINE'),
      dataIndex: 'pipelineAmount',
      width: 140,
      align: 'right',
      render: (value?: number | string | null) => formatAmount(value),
    },
    {
      title: t('dict.forecastField.BEST'),
      dataIndex: 'bestAmount',
      width: 140,
      align: 'right',
      render: (value?: number | string | null) => formatAmount(value),
    },
    {
      title: t('dict.forecastField.COMMIT'),
      dataIndex: 'commitAmount',
      width: 140,
      align: 'right',
      render: (value?: number | string | null) => formatAmount(value),
    },
    {
      title: t('fc.weightedAmount'),
      dataIndex: 'weightedAmount',
      width: 140,
      align: 'right',
      render: (value?: number | string | null) => formatAmount(value),
    },
    {
      title: t('fc.opportunityCount'),
      dataIndex: 'opportunityCount',
      width: 90,
      align: 'right',
      render: (value?: number | null) => value ?? 0,
    },
    {
      title: t('fc.manualAdjusted'),
      dataIndex: 'manualAdjusted',
      width: 100,
      render: (value?: boolean | null) =>
        value ? <Tag color="orange">{t('fc.adjusted')}</Tag> : <Tag>{t('fc.notAdjusted')}</Tag>,
    },
    {
      title: t('common.updateTime'),
      dataIndex: 'updateTime',
      width: 170,
      render: (value?: string | null) => formatDateTime(value),
    },
    {
      title: t('common.actions'),
      key: 'action',
      fixed: 'right',
      width: 180,
      render: (_, row) => (
        <Space size={0} wrap>
          {hasPermission('sys:crm:forecast:manage') && (
            <Button size="small" type="link" onClick={() => setAdjustTarget(row)}>
              {t('fc.adjust')}
            </Button>
          )}
          <Button size="small" type="link" onClick={() => setHistoryTarget(row)}>
            {t('fc.history')}
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <>
      <Space style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 16 }}>
        {hasPermission('sys:crm:forecast:manage') && (
          <Button type="primary" onClick={() => setGenerateOpen(true)}>
            {t('fc.generateButton')}
          </Button>
        )}
      </Space>
      <Form
        form={form}
        layout="inline"
        onFinish={handleSearch}
        style={{ marginBottom: 16, rowGap: 12 }}
      >
        <Form.Item name="period">
          <Input placeholder={t('fc.periodFilterPlaceholder')} allowClear style={{ width: 200 }} />
        </Form.Item>
        <Form.Item name="periodType">
          <Select
            placeholder={t('fc.periodType')}
            allowClear
            style={{ width: 120 }}
            options={enumOptions(FORECAST_PERIOD_TYPE_LABEL_KEYS, t)}
          />
        </Form.Item>
        <Form.Item name="scopeType">
          <Select
            placeholder={t('fc.scopeType')}
            allowClear
            style={{ width: 120 }}
            options={enumOptions(FORECAST_SCOPE_TYPE_LABEL_KEYS, t)}
          />
        </Form.Item>
        <Form.Item name="ownerId">
          <InputNumber
            min={1}
            precision={0}
            placeholder={t('common.employeeId')}
            style={{ width: 130 }}
          />
        </Form.Item>
        <Form.Item name="deptId">
          <InputNumber
            min={1}
            precision={0}
            placeholder={t('common.deptId')}
            style={{ width: 130 }}
          />
        </Form.Item>
        <Form.Item>
          <Space>
            <Button type="primary" htmlType="submit">
              {t('common.search')}
            </Button>
            <Button onClick={handleReset}>{t('common.reset')}</Button>
          </Space>
        </Form.Item>
      </Form>
      <Table<ForecastSnapshotView>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={rows}
        scroll={{ x: 1450 }}
        pagination={{
          current: page.current,
          pageSize: page.size,
          total,
          showSizeChanger: true,
          showTotal: (count) => t('common.total', { count }),
          onChange: (current, size) => setPage({ current, size }),
        }}
      />

      <GenerateModal
        open={generateOpen}
        onCancel={() => setGenerateOpen(false)}
        onSaved={() => {
          setGenerateOpen(false);
          void loadData();
        }}
      />
      <ForecastAdjustModal
        snapshot={adjustTarget}
        onCancel={() => setAdjustTarget(null)}
        onSaved={() => {
          setAdjustTarget(null);
          void loadData();
        }}
      />
      <ForecastAdjustmentDrawer snapshot={historyTarget} onClose={() => setHistoryTarget(null)} />
    </>
  );
}

/** 目标完成度与调整记录抽屉 */
function TargetDetailDrawer({
  target,
  onClose,
}: {
  target: SalesTargetView | null;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const [completion, setCompletion] = useState<TargetCompletionView | null>(null);
  const [adjustments, setAdjustments] = useState<SalesTargetAdjustmentView[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!target) {
      setCompletion(null);
      setAdjustments([]);
      return;
    }
    let active = true;
    setLoading(true);
    Promise.all([getSalesTargetCompletion(target.id), listSalesTargetAdjustments(target.id)])
      .then(([completionData, adjustmentData]) => {
        if (active) {
          setCompletion(completionData);
          setAdjustments(adjustmentData);
        }
      })
      .catch((error: unknown) => {
        message.error(errorText(error));
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [target]);

  const percent = completion?.completionRate ?? 0;
  const percentNumber = Math.min(100, Math.max(0, Number(percent) || 0));

  const columns: TableProps<SalesTargetAdjustmentView>['columns'] = [
    {
      title: t('fc.beforeAmount'),
      dataIndex: 'beforeAmount',
      width: 140,
      align: 'right',
      render: (value?: number | string | null) => formatAmount(value),
    },
    {
      title: t('fc.afterAmount'),
      dataIndex: 'afterAmount',
      width: 140,
      align: 'right',
      render: (value?: number | string | null) => formatAmount(value),
    },
    {
      title: t('fc.reason'),
      dataIndex: 'reason',
      ellipsis: true,
      render: (value?: string | null) => value || '-',
    },
    {
      title: t('fc.operator'),
      dataIndex: 'operatorId',
      width: 100,
      render: (value?: number | null) => value ?? '-',
    },
    {
      title: t('fc.adjustedAt'),
      dataIndex: 'adjustedAt',
      width: 170,
      render: (value?: string | null) => formatDateTime(value),
    },
  ];

  return (
    <Drawer
      open={Boolean(target)}
      title={
        target
          ? t('fc.completionTitle', { period: target.period ?? '-' })
          : t('fc.completionTitlePlain')
      }
      width={800}
      onClose={onClose}
    >
      {target && (
        <>
          <Descriptions bordered size="small" column={2} style={{ marginBottom: 16 }}>
            <Descriptions.Item label={t('fc.period')}>
              {completion?.period ?? target.period ?? '-'}
            </Descriptions.Item>
            <Descriptions.Item label={t('fc.periodType')}>
              {labelOf(FORECAST_PERIOD_TYPE_LABEL_KEYS, target.periodType, t)}
            </Descriptions.Item>
            <Descriptions.Item label={t('fc.scopeType')} span={2}>
              {scopeText(target.scopeType, target.ownerId, target.deptId)}
            </Descriptions.Item>
            <Descriptions.Item label={t('fc.targetAmount')}>
              {formatAmount(completion?.targetAmount ?? target.targetAmount)}
            </Descriptions.Item>
            <Descriptions.Item label={t('fc.achievedAmount')}>
              {formatAmount(completion?.achievedAmount)}
            </Descriptions.Item>
            <Descriptions.Item label={t('fc.achievedCount')}>
              {completion?.achievedCount ?? 0}
            </Descriptions.Item>
            <Descriptions.Item label={t('fc.completionRate')}>
              {completion?.completionRate === null || completion?.completionRate === undefined
                ? '-'
                : `${completion.completionRate}%`}
            </Descriptions.Item>
          </Descriptions>
          <Progress percent={percentNumber} status={percentNumber >= 100 ? 'success' : 'active'} />
          <Typography.Text strong style={{ display: 'block', margin: '16px 0 8px' }}>
            {t('fc.history')}
          </Typography.Text>
          <Table<SalesTargetAdjustmentView>
            rowKey="id"
            size="small"
            loading={loading}
            columns={columns}
            dataSource={adjustments}
            pagination={false}
          />
        </>
      )}
    </Drawer>
  );
}

/** 新建目标弹窗 */
function TargetCreateModal({
  open,
  onCancel,
  onSaved,
}: {
  open: boolean;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const [form] = Form.useForm<TargetFormValues>();
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      form.resetFields();
      form.setFieldsValue({
        period: currentPeriod(),
        periodType: 'MONTH',
        scopeType: 'USER',
        targetAmount: 0,
      });
    }
  }, [open, form]);

  const handleOk = async () => {
    setSaving(true);
    try {
      const values = await form.validateFields();
      const payload: SalesTargetSaveInput = {
        period: values.period,
        periodType: values.periodType,
        scopeType: values.scopeType,
        ownerId: values.ownerId ?? null,
        deptId: values.deptId ?? null,
        targetAmount: values.targetAmount,
        remark: values.remark,
      };
      await createSalesTarget(payload);
      message.success(t('fc.targetCreated'));
      onSaved();
    } catch (error) {
      if (error instanceof Error) {
        message.error(errorText(error));
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      title={t('fc.targetCreateTitle')}
      confirmLoading={saving}
      okText={t('common.save')}
      cancelText={t('common.cancel')}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnClose
    >
      <Form form={form} layout="vertical" preserve={false}>
        <Form.Item
          name="period"
          label={t('fc.targetPeriod')}
          rules={[{ required: true, message: t('fc.targetPeriodRequired') }]}
          extra={t('fc.periodExtra')}
        >
          <Input placeholder={t('fc.periodPlaceholder')} maxLength={10} />
        </Form.Item>
        <Form.Item name="periodType" label={t('fc.periodType')} rules={[{ required: true }]}>
          <Select options={enumOptions(FORECAST_PERIOD_TYPE_LABEL_KEYS, t)} />
        </Form.Item>
        <Form.Item name="scopeType" label={t('fc.scopeType')} rules={[{ required: true }]}>
          <Select options={enumOptions(FORECAST_SCOPE_TYPE_LABEL_KEYS, t)} />
        </Form.Item>
        <Space size={12} style={{ display: 'flex' }}>
          <Form.Item
            name="ownerId"
            label={t('common.employeeId')}
            style={{ flex: 1 }}
            extra={t('fc.ownerIdExtra')}
          >
            <InputNumber min={1} precision={0} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item
            name="deptId"
            label={t('common.deptId')}
            style={{ flex: 1 }}
            extra={t('fc.deptIdExtra')}
          >
            <InputNumber min={1} precision={0} style={{ width: '100%' }} />
          </Form.Item>
        </Space>
        <Form.Item
          name="targetAmount"
          label={t('fc.targetAmount')}
          rules={[{ required: true, message: t('fc.targetAmountRequired') }]}
        >
          <InputNumber min={0} precision={2} style={{ width: '100%' }} />
        </Form.Item>
        <Form.Item name="remark" label={t('common.remark')}>
          <Input.TextArea rows={2} maxLength={500} showCount />
        </Form.Item>
      </Form>
    </Modal>
  );
}

/** 编辑 / 调整目标弹窗 */
function TargetUpdateModal({
  target,
  onCancel,
  onSaved,
}: {
  target: SalesTargetView | null;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const [form] = Form.useForm<TargetUpdateFormValues>();
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (target) {
      form.resetFields();
      form.setFieldsValue({
        targetAmount:
          target.targetAmount === null || target.targetAmount === undefined
            ? 0
            : Number(target.targetAmount),
        reason: '',
        remark: target.remark ?? undefined,
      });
    }
  }, [target, form]);

  const handleOk = async () => {
    if (!target) {
      return;
    }
    setSaving(true);
    try {
      const values = await form.validateFields();
      const payload: SalesTargetUpdateInput = {
        targetAmount: values.targetAmount,
        reason: values.reason,
        remark: values.remark,
      };
      await updateSalesTarget(target.id, payload);
      message.success(t('fc.targetUpdated'));
      onSaved();
    } catch (error) {
      if (error instanceof Error) {
        message.error(errorText(error));
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={Boolean(target)}
      title={
        target
          ? t('fc.targetEditTitle', { period: target.period ?? '-' })
          : t('fc.targetEditTitlePlain')
      }
      confirmLoading={saving}
      okText={t('common.save')}
      cancelText={t('common.cancel')}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnClose
    >
      <Form form={form} layout="vertical" preserve={false}>
        <Form.Item
          name="targetAmount"
          label={t('fc.targetAmount')}
          rules={[{ required: true, message: t('fc.targetAmountRequired') }]}
        >
          <InputNumber min={0} precision={2} style={{ width: '100%' }} />
        </Form.Item>
        <Form.Item name="reason" label={t('fc.adjustReason')} extra={t('fc.reasonExtra')}>
          <Input.TextArea rows={2} maxLength={200} showCount />
        </Form.Item>
        <Form.Item name="remark" label={t('common.remark')}>
          <Input.TextArea rows={2} maxLength={500} showCount />
        </Form.Item>
      </Form>
    </Modal>
  );
}

/** 销售目标 Tab */
function TargetTab() {
  const { t } = useI18n();
  const [form] = Form.useForm<PeriodFilterValues>();
  const [rows, setRows] = useState<SalesTargetView[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState<SalesTargetPageQuery>({});
  const [page, setPage] = useState({ current: 1, size: 10 });
  const [createOpen, setCreateOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<SalesTargetView | null>(null);
  const [detailTarget, setDetailTarget] = useState<SalesTargetView | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const result = await pageSalesTargets({ ...filters, current: page.current, size: page.size });
      setRows(result.records);
      setTotal(Number(result.total));
    } catch (error) {
      message.error(errorText(error));
    } finally {
      setLoading(false);
    }
  }, [filters, page]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSearch = (values: PeriodFilterValues) => {
    setFilters({
      period: values.period || undefined,
      periodType: values.periodType || undefined,
      scopeType: values.scopeType || undefined,
      ownerId: values.ownerId ?? null,
      deptId: values.deptId ?? null,
    });
    setPage((prev) => ({ ...prev, current: 1 }));
  };

  const handleReset = () => {
    form.resetFields();
    setFilters({});
    setPage((prev) => ({ ...prev, current: 1 }));
  };

  const handleDelete = async (row: SalesTargetView) => {
    try {
      await deleteSalesTarget(row.id);
      message.success(t('fc.targetDeleted'));
      void loadData();
    } catch (error) {
      message.error(errorText(error));
    }
  };

  const columns: TableProps<SalesTargetView>['columns'] = [
    {
      title: t('fc.period'),
      dataIndex: 'period',
      width: 110,
      render: (value?: string | null) => value || '-',
    },
    {
      title: t('common.type'),
      dataIndex: 'periodType',
      width: 80,
      render: (value?: string | null) => labelOf(FORECAST_PERIOD_TYPE_LABEL_KEYS, value, t),
    },
    {
      title: t('fc.scope'),
      dataIndex: 'scopeType',
      width: 160,
      render: (_: unknown, row) => scopeText(row.scopeType, row.ownerId, row.deptId),
    },
    {
      title: t('fc.targetAmount'),
      dataIndex: 'targetAmount',
      width: 160,
      align: 'right',
      render: (value?: number | string | null) => formatAmount(value),
    },
    {
      title: t('common.remark'),
      dataIndex: 'remark',
      ellipsis: true,
      render: (value?: string | null) => value || '-',
    },
    {
      title: t('common.createTime'),
      dataIndex: 'createTime',
      width: 170,
      render: (value?: string | null) => formatDateTime(value),
    },
    {
      title: t('common.actions'),
      key: 'action',
      fixed: 'right',
      width: 230,
      render: (_, row) => (
        <Space size={0} wrap>
          <Button size="small" type="link" onClick={() => setDetailTarget(row)}>
            {t('fc.completion')}
          </Button>
          {hasPermission('sys:crm:target:manage') && (
            <Button size="small" type="link" onClick={() => setEditTarget(row)}>
              {t('common.edit')}
            </Button>
          )}
          {hasPermission('sys:crm:target:delete') && (
            <Popconfirm
              title={t('fc.deleteTitle')}
              description={t('fc.deleteDesc')}
              okText={t('common.delete')}
              cancelText={t('common.cancel')}
              onConfirm={() => void handleDelete(row)}
            >
              <Button size="small" type="link" danger>
                {t('common.delete')}
              </Button>
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  return (
    <>
      <Space style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 16 }}>
        {hasPermission('sys:crm:target:manage') && (
          <Button type="primary" onClick={() => setCreateOpen(true)}>
            {t('fc.targetCreateButton')}
          </Button>
        )}
      </Space>
      <Form
        form={form}
        layout="inline"
        onFinish={handleSearch}
        style={{ marginBottom: 16, rowGap: 12 }}
      >
        <Form.Item name="period">
          <Input placeholder={t('fc.periodFilterPlaceholder')} allowClear style={{ width: 200 }} />
        </Form.Item>
        <Form.Item name="periodType">
          <Select
            placeholder={t('fc.periodType')}
            allowClear
            style={{ width: 120 }}
            options={enumOptions(FORECAST_PERIOD_TYPE_LABEL_KEYS, t)}
          />
        </Form.Item>
        <Form.Item name="scopeType">
          <Select
            placeholder={t('fc.scopeType')}
            allowClear
            style={{ width: 120 }}
            options={enumOptions(FORECAST_SCOPE_TYPE_LABEL_KEYS, t)}
          />
        </Form.Item>
        <Form.Item name="ownerId">
          <InputNumber
            min={1}
            precision={0}
            placeholder={t('common.employeeId')}
            style={{ width: 130 }}
          />
        </Form.Item>
        <Form.Item name="deptId">
          <InputNumber
            min={1}
            precision={0}
            placeholder={t('common.deptId')}
            style={{ width: 130 }}
          />
        </Form.Item>
        <Form.Item>
          <Space>
            <Button type="primary" htmlType="submit">
              {t('common.search')}
            </Button>
            <Button onClick={handleReset}>{t('common.reset')}</Button>
          </Space>
        </Form.Item>
      </Form>
      <Table<SalesTargetView>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={rows}
        scroll={{ x: 1100 }}
        pagination={{
          current: page.current,
          pageSize: page.size,
          total,
          showSizeChanger: true,
          showTotal: (count) => t('common.total', { count }),
          onChange: (current, size) => setPage({ current, size }),
        }}
      />

      <TargetCreateModal
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        onSaved={() => {
          setCreateOpen(false);
          void loadData();
        }}
      />
      <TargetUpdateModal
        target={editTarget}
        onCancel={() => setEditTarget(null)}
        onSaved={() => {
          setEditTarget(null);
          void loadData();
        }}
      />
      <TargetDetailDrawer target={detailTarget} onClose={() => setDetailTarget(null)} />
    </>
  );
}

/** 销售预测与目标页 */
export default function ForecastPage() {
  const { t } = useI18n();
  const canForecast = hasPermission('sys:crm:forecast:list');
  const canTarget = hasPermission('sys:crm:target:list');

  if (!canForecast && !canTarget) {
    return (
      <Card title={t('fc.title')}>
        <Alert type="warning" showIcon message={t('fc.noPermission')} />
      </Card>
    );
  }

  const items = [];
  if (canForecast) {
    items.push({ key: 'forecast', label: t('fc.forecastTab'), children: <ForecastTab /> });
  }
  if (canTarget) {
    items.push({ key: 'target', label: t('fc.targetTab'), children: <TargetTab /> });
  }

  return (
    <Card title={t('fc.title')}>
      <Tabs defaultActiveKey={items[0].key} items={items} />
    </Card>
  );
}
