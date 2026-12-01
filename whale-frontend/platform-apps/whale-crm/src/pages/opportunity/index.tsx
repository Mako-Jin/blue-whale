// 商机管理：列表筛选分页、新建编辑、阶段推进、阶段历史、销售漏斗
import { useCallback, useEffect, useState } from 'react';
import {
  Button,
  Card,
  Drawer,
  Form,
  Input,
  InputNumber,
  Modal,
  Select,
  Space,
  Statistic,
  Table,
  Tabs,
  Tag,
  Typography,
  message,
} from 'antd';
import type { TableProps } from 'antd';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  changeOpportunityStage,
  createOpportunity,
  getOpportunityFunnel,
  listOpportunityStageHistory,
  pageOpportunities,
  updateOpportunity,
  type FunnelStageView,
  type FunnelView,
  type OpportunityPageQuery,
  type OpportunitySaveInput,
  type OpportunityStageHistoryView,
  type OpportunityView,
} from '../../api/crm';
import { hasPermission } from '../../utils/permission';
import { DateInput, DateTimeInput } from '../../utils/date-input';
import {
  OPPORTUNITY_STAGE_COLOR,
  OPPORTUNITY_STAGE_LABEL_KEYS,
  enumOptions,
  formatDateTime,
  labelOf,
} from '../../utils/dict';
import { useI18n } from '../../i18n';
import { tt } from '../../i18n/t';
import type { MessageKey } from '../../i18n/messages';

/** 筛选条件 */
interface OpportunityFilterValues {
  keyword?: string;
  customerId?: number | null;
  stage?: string;
  ownerId?: number | null;
  expectedCloseFrom?: string;
  expectedCloseTo?: string;
}

/** 新建 / 编辑表单值 */
interface OpportunityFormValues {
  customerId?: number | null;
  name: string;
  amount?: number | null;
  expectedCloseDate?: string;
  source?: string;
  competitor?: string;
  nextActionAt?: string;
  ownerId?: number | null;
  deptId?: number | null;
  probability?: number | null;
}

/** 阶段推进表单值 */
interface StageFormValues {
  stage: string;
  lostReason?: string;
  amount?: number | null;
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
 * 商机是否已结束。
 *
 * @param stage 商机阶段
 * @returns 是否终态
 */
function isOpportunityClosed(stage?: string | null): boolean {
  return stage === 'WON' || stage === 'LOST';
}

/**
 * 计算允许推进的阶段。
 *
 * @param stage 当前阶段
 * @returns 可流转阶段
 */
function nextStageOptions(stage?: string | null): { value: string; labelKey: MessageKey }[] {
  switch (stage) {
    case 'CONTACT':
      return [
        { value: 'PROPOSAL', labelKey: OPPORTUNITY_STAGE_LABEL_KEYS.PROPOSAL },
        { value: 'LOST', labelKey: OPPORTUNITY_STAGE_LABEL_KEYS.LOST },
      ];
    case 'PROPOSAL':
      return [
        { value: 'NEGOTIATION', labelKey: OPPORTUNITY_STAGE_LABEL_KEYS.NEGOTIATION },
        { value: 'LOST', labelKey: OPPORTUNITY_STAGE_LABEL_KEYS.LOST },
      ];
    case 'NEGOTIATION':
      return [
        { value: 'WON', labelKey: OPPORTUNITY_STAGE_LABEL_KEYS.WON },
        { value: 'LOST', labelKey: OPPORTUNITY_STAGE_LABEL_KEYS.LOST },
      ];
    default:
      return [];
  }
}

interface OpportunityFormModalProps {
  open: boolean;
  initial: OpportunityView | null;
  onCancel: () => void;
  onSaved: () => void;
}

/** 商机新建 / 编辑弹窗 */
function OpportunityFormModal({ open, initial, onCancel, onSaved }: OpportunityFormModalProps) {
  const { t } = useI18n();
  const [form] = Form.useForm<OpportunityFormValues>();
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) {
      return;
    }
    if (initial) {
      form.setFieldsValue({
        customerId: initial.customerId ?? null,
        name: initial.name,
        amount:
          initial.amount === null || initial.amount === undefined ? null : Number(initial.amount),
        expectedCloseDate: initial.expectedCloseDate ?? undefined,
        source: initial.source ?? undefined,
        competitor: initial.competitor ?? undefined,
        nextActionAt: initial.nextActionAt ?? undefined,
        ownerId: initial.ownerId ?? null,
        deptId: initial.deptId ?? null,
        probability:
          initial.probability === null || initial.probability === undefined
            ? null
            : Number(initial.probability),
      });
    } else {
      form.resetFields();
    }
  }, [open, initial, form]);

  const handleOk = async () => {
    setSaving(true);
    try {
      const values = await form.validateFields();
      const payload: OpportunitySaveInput = {
        customerId: values.customerId ?? null,
        name: values.name,
        amount: values.amount ?? null,
        expectedCloseDate: values.expectedCloseDate || undefined,
        source: values.source,
        competitor: values.competitor,
        nextActionAt: values.nextActionAt || undefined,
        ownerId: values.ownerId ?? null,
        deptId: values.deptId ?? null,
        probability: values.probability ?? null,
      };
      if (initial) {
        await updateOpportunity(initial.id, payload);
        message.success(t('op.updated'));
      } else {
        await createOpportunity(payload);
        message.success(t('op.created'));
      }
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
      title={initial ? t('op.editTitle', { name: initial.name }) : t('op.new')}
      width={720}
      confirmLoading={saving}
      okText={t('common.save')}
      cancelText={t('common.cancel')}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnClose
    >
      <Form form={form} layout="vertical" preserve={false}>
        <Space size={12} style={{ display: 'flex' }}>
          <Form.Item
            name="customerId"
            label={t('common.customerId')}
            rules={initial ? [] : [{ required: true, message: t('op.requiredCustomerId') }]}
            style={{ flex: 1 }}
          >
            <InputNumber
              min={1}
              precision={0}
              style={{ width: '100%' }}
              disabled={Boolean(initial)}
            />
          </Form.Item>
          <Form.Item
            name="name"
            label={t('op.name')}
            rules={[{ required: true, message: t('op.requiredName') }]}
            style={{ flex: 2 }}
          >
            <Input maxLength={100} />
          </Form.Item>
        </Space>
        <Space size={12} style={{ display: 'flex' }}>
          <Form.Item name="amount" label={t('op.amount')} style={{ flex: 1 }}>
            <InputNumber min={0} precision={2} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="expectedCloseDate" label={t('op.expectedCloseDate')} style={{ flex: 1 }}>
            <DateInput />
          </Form.Item>
          <Form.Item name="probability" label={t('op.probability')} style={{ flex: 1 }}>
            <InputNumber min={0} max={100} precision={0} style={{ width: '100%' }} />
          </Form.Item>
        </Space>
        <Space size={12} style={{ display: 'flex' }}>
          <Form.Item name="source" label={t('op.source')} style={{ flex: 1 }}>
            <Input maxLength={50} />
          </Form.Item>
          <Form.Item name="competitor" label={t('op.competitor')} style={{ flex: 1 }}>
            <Input maxLength={100} />
          </Form.Item>
        </Space>
        <Space size={12} style={{ display: 'flex' }}>
          <Form.Item name="nextActionAt" label={t('op.nextActionAt')} style={{ flex: 1 }}>
            <DateTimeInput />
          </Form.Item>
          <Form.Item name="ownerId" label={t('common.employeeId')} style={{ flex: 1 }}>
            <InputNumber min={1} precision={0} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="deptId" label={t('common.deptId')} style={{ flex: 1 }}>
            <InputNumber min={1} precision={0} style={{ width: '100%' }} />
          </Form.Item>
        </Space>
      </Form>
    </Modal>
  );
}

interface StageModalProps {
  opportunity: OpportunityView | null;
  onCancel: () => void;
  onSaved: () => void;
}

/** 商机阶段推进弹窗 */
function StageModal({ opportunity, onCancel, onSaved }: StageModalProps) {
  const { t } = useI18n();
  const [form] = Form.useForm<StageFormValues>();
  const [saving, setSaving] = useState(false);
  const stageValue = Form.useWatch('stage', form);

  useEffect(() => {
    if (opportunity) {
      const options = nextStageOptions(opportunity.stage);
      form.setFieldsValue({
        stage: options[0]?.value,
        lostReason: undefined,
        amount:
          opportunity.amount === null || opportunity.amount === undefined
            ? null
            : Number(opportunity.amount),
      });
    }
  }, [opportunity, form]);

  const handleOk = async () => {
    if (!opportunity) {
      return;
    }
    setSaving(true);
    try {
      const values = await form.validateFields();
      if (
        values.stage === 'WON' &&
        (values.amount === null || values.amount === undefined || values.amount <= 0)
      ) {
        message.error(t('op.wonNeedsAmount'));
        return;
      }
      if (values.stage === 'LOST' && !values.lostReason?.trim()) {
        message.error(t('op.lostNeedsReason'));
        return;
      }
      await changeOpportunityStage(opportunity.id, {
        stage: values.stage,
        lostReason: values.lostReason?.trim(),
        amount: values.amount ?? null,
      });
      message.success(t('op.stageAdvanced'));
      onSaved();
    } catch (error) {
      message.error(errorText(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={Boolean(opportunity)}
      title={opportunity ? t('op.stageTitle', { name: opportunity.name }) : t('op.stageTitlePlain')}
      confirmLoading={saving}
      okText={t('op.confirmAdvance')}
      cancelText={t('common.cancel')}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnClose
    >
      <Form form={form} layout="vertical" preserve={false}>
        <Form.Item
          name="stage"
          label={t('op.targetStage')}
          rules={[{ required: true, message: t('op.requiredTargetStage') }]}
        >
          <Select
            options={nextStageOptions(opportunity?.stage).map((item) => ({
              value: item.value,
              label: t(item.labelKey),
            }))}
          />
        </Form.Item>
        <Form.Item
          name="amount"
          label={t('op.amount')}
          extra={stageValue === 'WON' ? t('op.wonAmountHint') : t('op.amountHint')}
        >
          <InputNumber min={0} precision={2} style={{ width: '100%' }} />
        </Form.Item>
        {stageValue === 'LOST' && (
          <Form.Item
            name="lostReason"
            label={t('op.lostReason')}
            rules={[{ required: true, message: t('op.requiredLostReason') }]}
          >
            <Input.TextArea rows={3} maxLength={200} showCount />
          </Form.Item>
        )}
      </Form>
    </Modal>
  );
}

interface StageHistoryDrawerProps {
  opportunity: OpportunityView | null;
  onClose: () => void;
}

/** 商机阶段历史抽屉 */
function StageHistoryDrawer({ opportunity, onClose }: StageHistoryDrawerProps) {
  const { t } = useI18n();
  const [rows, setRows] = useState<OpportunityStageHistoryView[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!opportunity) {
      return;
    }
    let active = true;
    setLoading(true);
    listOpportunityStageHistory(opportunity.id)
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
  }, [opportunity]);

  const columns: TableProps<OpportunityStageHistoryView>['columns'] = [
    {
      title: t('op.oldStage'),
      dataIndex: 'fromStage',
      width: 100,
      render: (value?: string | null) => labelOf(OPPORTUNITY_STAGE_LABEL_KEYS, value, t),
    },
    {
      title: t('op.newStage'),
      dataIndex: 'toStage',
      width: 100,
      render: (value?: string | null) => (
        <Tag color={OPPORTUNITY_STAGE_COLOR[value ?? '']}>
          {labelOf(OPPORTUNITY_STAGE_LABEL_KEYS, value, t)}
        </Tag>
      ),
    },
    {
      title: t('common.amount'),
      dataIndex: 'amount',
      width: 140,
      align: 'right',
      render: (value?: number | string | null) => formatAmount(value),
    },
    {
      title: t('op.probabilityShort'),
      dataIndex: 'probability',
      width: 90,
      render: (value?: number | string | null) =>
        value === null || value === undefined ? '-' : `${value}%`,
    },
    {
      title: t('op.lostReason'),
      dataIndex: 'lostReason',
      ellipsis: true,
      render: (value?: string | null) => value || '-',
    },
    {
      title: t('op.operator'),
      dataIndex: 'operatorId',
      width: 100,
      render: (value?: number | null) => value ?? '-',
    },
    {
      title: t('op.changedAt'),
      dataIndex: 'changedAt',
      width: 170,
      render: (value?: string | null) => formatDateTime(value),
    },
  ];

  return (
    <Drawer
      open={Boolean(opportunity)}
      title={
        opportunity ? t('op.stageHistory', { name: opportunity.name }) : t('op.stageHistoryPlain')
      }
      width={760}
      onClose={onClose}
    >
      <Table<OpportunityStageHistoryView>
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

/** 商机漏斗筛选条件 */
interface FunnelFilterValues {
  ownerId?: number | null;
  expectedCloseFrom?: string;
  expectedCloseTo?: string;
}

/** 商机漏斗 Tab */
function OpportunityFunnelTab() {
  const { t } = useI18n();
  const [form] = Form.useForm<FunnelFilterValues>();
  const [data, setData] = useState<FunnelView | null>(null);
  const [filters, setFilters] = useState<FunnelFilterValues>({});
  const [loading, setLoading] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const result = await getOpportunityFunnel({
        ownerId: filters.ownerId ?? null,
        expectedCloseFrom: filters.expectedCloseFrom,
        expectedCloseTo: filters.expectedCloseTo,
      });
      setData(result);
    } catch (error) {
      message.error(errorText(error));
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSearch = (values: FunnelFilterValues) => {
    setFilters({
      ownerId: values.ownerId ?? null,
      expectedCloseFrom: values.expectedCloseFrom || undefined,
      expectedCloseTo: values.expectedCloseTo || undefined,
    });
  };

  const handleReset = () => {
    form.resetFields();
    setFilters({});
  };

  const columns: TableProps<FunnelStageView>['columns'] = [
    {
      title: t('op.stage'),
      dataIndex: 'stage',
      width: 140,
      render: (value?: string | null) => (
        <Tag color={OPPORTUNITY_STAGE_COLOR[value ?? '']}>
          {labelOf(OPPORTUNITY_STAGE_LABEL_KEYS, value, t)}
        </Tag>
      ),
    },
    { title: t('op.count'), dataIndex: 'count', width: 120, align: 'right' },
    {
      title: t('op.amount'),
      dataIndex: 'amount',
      width: 180,
      align: 'right',
      render: (value?: number | string | null) => formatAmount(value),
    },
    {
      title: t('op.conversionRate'),
      dataIndex: 'conversionRate',
      width: 170,
      align: 'right',
      render: (value?: number | string | null) =>
        value === null || value === undefined ? '-' : `${value}%`,
    },
  ];

  return (
    <>
      <Form
        form={form}
        layout="inline"
        onFinish={handleSearch}
        style={{ marginBottom: 16, rowGap: 12 }}
      >
        <Form.Item name="ownerId">
          <InputNumber
            min={1}
            precision={0}
            placeholder={t('common.employeeId')}
            style={{ width: 140 }}
          />
        </Form.Item>
        <Form.Item name="expectedCloseFrom">
          <DateInput style={{ width: 210 }} />
        </Form.Item>
        <Form.Item name="expectedCloseTo">
          <DateInput style={{ width: 210 }} />
        </Form.Item>
        <Form.Item>
          <Space>
            <Button type="primary" htmlType="submit" loading={loading}>
              {t('common.search')}
            </Button>
            <Button onClick={handleReset}>{t('common.reset')}</Button>
          </Space>
        </Form.Item>
      </Form>
      <Space size={24} style={{ display: 'flex', marginBottom: 16 }} wrap>
        <Statistic title={t('op.activeCount')} value={data?.totalCount ?? 0} />
        <Statistic title={t('op.activeAmount')} value={formatAmount(data?.totalAmount)} />
        <Statistic title={t('op.lostCount')} value={data?.lostCount ?? 0} />
        <Statistic title={t('op.lostAmount')} value={formatAmount(data?.lostAmount)} />
      </Space>
      <Table<FunnelStageView>
        rowKey="stage"
        size="small"
        loading={loading}
        columns={columns}
        dataSource={data?.stages ?? []}
        pagination={false}
      />
    </>
  );
}

/** 商机列表 Tab */
function OpportunityListTab() {
  const { t } = useI18n();
  const [form] = Form.useForm<OpportunityFilterValues>();
  const [rows, setRows] = useState<OpportunityView[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState<OpportunityPageQuery>({});
  const [page, setPage] = useState({ current: 1, size: 10 });
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<OpportunityView | null>(null);
  const [stageTarget, setStageTarget] = useState<OpportunityView | null>(null);
  const [historyTarget, setHistoryTarget] = useState<OpportunityView | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const result = await pageOpportunities({
        ...filters,
        current: page.current,
        size: page.size,
      });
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

  const handleSearch = (values: OpportunityFilterValues) => {
    setFilters({
      keyword: values.keyword || undefined,
      customerId: values.customerId ?? null,
      stage: values.stage || undefined,
      ownerId: values.ownerId ?? null,
      expectedCloseFrom: values.expectedCloseFrom || undefined,
      expectedCloseTo: values.expectedCloseTo || undefined,
    });
    setPage((prev) => ({ ...prev, current: 1 }));
  };

  const handleReset = () => {
    form.resetFields();
    setFilters({});
    setPage((prev) => ({ ...prev, current: 1 }));
  };

  const columns: TableProps<OpportunityView>['columns'] = [
    { title: t('op.name'), dataIndex: 'name', width: 180, ellipsis: true },
    {
      title: t('common.customerId'),
      dataIndex: 'customerId',
      width: 110,
      render: (value?: number | null) => value ?? '-',
    },
    {
      title: t('common.amount'),
      dataIndex: 'amount',
      width: 140,
      align: 'right',
      render: (value?: number | string | null) => formatAmount(value),
    },
    {
      title: t('op.stage'),
      dataIndex: 'stage',
      width: 100,
      render: (value?: string | null) => (
        <Tag color={OPPORTUNITY_STAGE_COLOR[value ?? '']}>
          {labelOf(OPPORTUNITY_STAGE_LABEL_KEYS, value, t)}
        </Tag>
      ),
    },
    {
      title: t('op.probabilityShort'),
      dataIndex: 'probability',
      width: 90,
      render: (value?: number | string | null) =>
        value === null || value === undefined ? '-' : `${value}%`,
    },
    {
      title: t('op.expectedClose'),
      dataIndex: 'expectedCloseDate',
      width: 120,
      render: (value?: string | null) => value || '-',
    },
    {
      title: t('common.owner'),
      dataIndex: 'ownerId',
      width: 100,
      render: (value?: number | null) => value ?? '-',
    },
    {
      title: t('op.nextAction'),
      dataIndex: 'nextActionAt',
      width: 170,
      render: (value?: string | null) => formatDateTime(value),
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
      width: 200,
      render: (_, row) => {
        const closed = isOpportunityClosed(row.stage);
        const stageOptions = nextStageOptions(row.stage);
        return (
          <Space size={0} wrap>
            {hasPermission('sys:crm:opportunity:update') && !closed && (
              <Button
                size="small"
                type="link"
                onClick={() => {
                  setEditing(row);
                  setFormOpen(true);
                }}
              >
                {t('common.edit')}
              </Button>
            )}
            {hasPermission('sys:crm:opportunity:stage') && stageOptions.length > 0 && (
              <Button size="small" type="link" onClick={() => setStageTarget(row)}>
                {t('op.stage')}
              </Button>
            )}
            <Button size="small" type="link" onClick={() => setHistoryTarget(row)}>
              {t('op.history')}
            </Button>
          </Space>
        );
      },
    },
  ];

  return (
    <>
      <Space style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 16 }}>
        {hasPermission('sys:crm:opportunity:create') && (
          <Button
            type="primary"
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            {t('op.new')}
          </Button>
        )}
      </Space>
      <Form
        form={form}
        layout="inline"
        onFinish={handleSearch}
        style={{ marginBottom: 16, rowGap: 12 }}
      >
        <Form.Item name="keyword">
          <Input placeholder={t('op.name')} allowClear style={{ width: 180 }} />
        </Form.Item>
        <Form.Item name="customerId">
          <InputNumber
            min={1}
            precision={0}
            placeholder={t('common.customerId')}
            style={{ width: 130 }}
          />
        </Form.Item>
        <Form.Item name="stage">
          <Select
            placeholder={t('op.stage')}
            allowClear
            style={{ width: 130 }}
            options={enumOptions(OPPORTUNITY_STAGE_LABEL_KEYS, t)}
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
        <Form.Item name="expectedCloseFrom">
          <DateInput style={{ width: 190 }} />
        </Form.Item>
        <Form.Item name="expectedCloseTo">
          <DateInput style={{ width: 190 }} />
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
      <Table<OpportunityView>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={rows}
        scroll={{ x: 1500 }}
        pagination={{
          current: page.current,
          pageSize: page.size,
          total,
          showSizeChanger: true,
          showTotal: (count) => t('common.total', { count }),
          onChange: (current, size) => setPage({ current, size }),
        }}
      />

      <OpportunityFormModal
        open={formOpen}
        initial={editing}
        onCancel={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        onSaved={() => {
          setFormOpen(false);
          setEditing(null);
          void loadData();
        }}
      />
      <StageModal
        opportunity={stageTarget}
        onCancel={() => setStageTarget(null)}
        onSaved={() => {
          setStageTarget(null);
          void loadData();
        }}
      />
      <StageHistoryDrawer opportunity={historyTarget} onClose={() => setHistoryTarget(null)} />
    </>
  );
}

/** 商机管理页 */
export default function OpportunityPage() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const location = useLocation();
  const activeKey = location.pathname.endsWith('/funnel') ? 'funnel' : 'list';

  return (
    <Card title={t('op.title')}>
      <Tabs
        activeKey={activeKey}
        onChange={(key) => navigate(key === 'funnel' ? '/opportunity/funnel' : '/opportunity')}
        items={[
          { key: 'list', label: t('op.list'), children: <OpportunityListTab /> },
          { key: 'funnel', label: t('op.funnel'), children: <OpportunityFunnelTab /> },
        ]}
      />
      <Typography.Text type="secondary">{t('op.footnote')}</Typography.Text>
    </Card>
  );
}
