// 回款计划：分期维护、逾期与催收优先级、承诺还款、催收记录
import { useCallback, useEffect, useState } from 'react';
import {
  Button,
  Card,
  Descriptions,
  Drawer,
  Form,
  Input,
  InputNumber,
  Modal,
  Select,
  Space,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import type { FormListFieldData, TableProps } from 'antd';
import {
  addCollectionAction,
  getCollection,
  getContract,
  listCollectionActions,
  pageCollections,
  promiseCollection,
  saveCollectionPlan,
  type CollectionActionView,
  type CollectionPageQuery,
  type CollectionPlanView,
} from '../../api/commerce';
import { hasPermission } from '../../utils/permission';
import { DateInput } from '../../utils/date-input';
import { useI18n } from '../../i18n';
import { tt } from '../../i18n/t';
import {
  COLLECTION_ACTION_LABEL_KEYS,
  COLLECTION_PRIORITY_COLOR,
  COLLECTION_PRIORITY_LABEL_KEYS,
  COLLECTION_STATUS_LABEL_KEYS,
  enumOptions,
  labelOf,
  formatDateTime,
} from '../../utils/dict';

/** 筛选条件 */
interface CollectionFilterValues {
  contractId?: number | null;
  customerId?: number | null;
  status?: string;
  overdueOnly?: boolean;
}

/** 分期表单值 */
interface InstallmentFormValues {
  plannedAmount: number;
  plannedDate: string;
  priorityOverride?: string;
  remark?: string;
}

/** 计划表单值 */
interface PlanFormValues {
  contractId: number;
  installments: InstallmentFormValues[];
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

interface PlanEditorProps {
  open: boolean;
  contractId?: number | null;
  onCancel: () => void;
  onSaved: () => void;
}

/** 回款分期编辑弹窗 */
function PlanEditorModal({ open, contractId, onCancel, onSaved }: PlanEditorProps) {
  const { t } = useI18n();
  const [form] = Form.useForm<PlanFormValues>();
  const [saving, setSaving] = useState(false);
  const [contractAmount, setContractAmount] = useState<number | null>(null);
  const [loadingAmount, setLoadingAmount] = useState(false);
  const installments = Form.useWatch('installments', form) as InstallmentFormValues[] | undefined;
  const total = (installments ?? []).reduce(
    (sum, item) => sum + (Number(item?.plannedAmount) || 0),
    0,
  );

  useEffect(() => {
    if (!open) {
      return;
    }
    form.resetFields();
    setContractAmount(null);
    form.setFieldsValue({
      contractId: contractId ?? undefined,
      installments: [{ plannedAmount: 0, plannedDate: '' }],
    });
    if (contractId) {
      void loadContract(contractId);
    }
  }, [open, contractId, form]);

  const loadContract = async (id: number) => {
    setLoadingAmount(true);
    try {
      const contract = await getContract(id);
      setContractAmount(
        contract.amount === null || contract.amount === undefined ? null : Number(contract.amount),
      );
    } catch (error) {
      setContractAmount(null);
      message.error(errorText(error));
    } finally {
      setLoadingAmount(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const values = await form.validateFields();
      const payload = {
        contractId: values.contractId,
        installments: (values.installments ?? []).map((item) => ({
          plannedAmount: item.plannedAmount,
          plannedDate: item.plannedDate,
          priorityOverride: item.priorityOverride,
          remark: item.remark,
        })),
      };
      await saveCollectionPlan(payload);
      message.success(t('col.installmentsSaved'));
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
      title={t('col.installmentsTitle')}
      width={900}
      okText={t('common.save')}
      cancelText={t('common.cancel')}
      confirmLoading={saving}
      onOk={() => void handleSave()}
      onCancel={onCancel}
      destroyOnClose
    >
      <Form form={form} layout="vertical" preserve={false}>
        <Form.Item
          name="contractId"
          label={t('col.contractLedgerId')}
          rules={[{ required: true, message: t('col.requiredContractId') }]}
        >
          <InputNumber
            min={1}
            precision={0}
            style={{ width: 240 }}
            onBlur={() => {
              const id = form.getFieldValue('contractId');
              if (id) {
                void loadContract(Number(id));
              }
            }}
          />
        </Form.Item>
        <Space style={{ marginBottom: 12 }}>
          <Typography.Text>{t('col.contractAmount')}</Typography.Text>
          <Typography.Text strong>
            {loadingAmount ? t('common.loading') : formatAmount(contractAmount)}
          </Typography.Text>
          <Typography.Text>{t('col.installmentSum')}</Typography.Text>
          <Typography.Text
            strong
            type={
              contractAmount !== null && Math.abs(total - contractAmount) > 0.01
                ? 'danger'
                : 'success'
            }
          >
            {formatAmount(total)}
          </Typography.Text>
          {contractAmount !== null && Math.abs(total - contractAmount) > 0.01 && (
            <Typography.Text type="danger">{t('col.sumMismatch')}</Typography.Text>
          )}
        </Space>
        <Form.List name="installments">
          {(fields, { add, remove }) => (
            <>
              <Table<FormListFieldData>
                rowKey="key"
                size="small"
                dataSource={fields}
                pagination={false}
                columns={[
                  {
                    title: t('col.installmentNo'),
                    width: 70,
                    render: (_, field) => field.name + 1,
                  },
                  {
                    title: t('col.plannedAmount'),
                    width: 160,
                    render: (_, field) => (
                      <Form.Item
                        name={[field.name, 'plannedAmount']}
                        rules={[{ required: true, message: t('col.requiredPlannedAmount') }]}
                        style={{ marginBottom: 0 }}
                      >
                        <InputNumber min={0.01} precision={2} style={{ width: '100%' }} />
                      </Form.Item>
                    ),
                  },
                  {
                    title: t('col.plannedDate'),
                    width: 150,
                    render: (_, field) => (
                      <Form.Item
                        name={[field.name, 'plannedDate']}
                        rules={[{ required: true, message: t('col.requiredPlannedDate') }]}
                        style={{ marginBottom: 0 }}
                      >
                        <DateInput />
                      </Form.Item>
                    ),
                  },
                  {
                    title: t('common.priority'),
                    width: 120,
                    render: (_, field) => (
                      <Form.Item
                        name={[field.name, 'priorityOverride']}
                        style={{ marginBottom: 0 }}
                      >
                        <Select
                          allowClear
                          placeholder={t('col.priorityAuto')}
                          options={enumOptions(COLLECTION_PRIORITY_LABEL_KEYS, t)}
                        />
                      </Form.Item>
                    ),
                  },
                  {
                    title: t('common.remark'),
                    width: 180,
                    render: (_, field) => (
                      <Form.Item name={[field.name, 'remark']} style={{ marginBottom: 0 }}>
                        <Input maxLength={500} />
                      </Form.Item>
                    ),
                  },
                  {
                    title: t('common.actions'),
                    width: 60,
                    render: (_, field) => (
                      <Button size="small" type="link" danger onClick={() => remove(field.name)}>
                        {t('common.delete')}
                      </Button>
                    ),
                  },
                ]}
              />
              <Button
                type="dashed"
                block
                style={{ marginTop: 8 }}
                onClick={() => add({ plannedAmount: 0, plannedDate: '' })}
              >
                {t('col.addInstallment')}
              </Button>
            </>
          )}
        </Form.List>
      </Form>
    </Modal>
  );
}

interface PromiseModalProps {
  plan: CollectionPlanView | null;
  onCancel: () => void;
  onSaved: () => void;
}

/** 承诺还款弹窗 */
function PromiseModal({ plan, onCancel, onSaved }: PromiseModalProps) {
  const { t } = useI18n();
  const [form] = Form.useForm<{ promiseDate: string; promiseAmount: number; remark?: string }>();
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (plan) {
      form.resetFields();
      form.setFieldsValue({
        promiseDate: plan.promiseDate ?? undefined,
        promiseAmount:
          plan.promiseAmount === null || plan.promiseAmount === undefined
            ? undefined
            : Number(plan.promiseAmount),
        remark: plan.remark ?? undefined,
      });
    }
  }, [plan, form]);

  const handleSave = async () => {
    if (!plan) {
      return;
    }
    setSaving(true);
    try {
      const values = await form.validateFields();
      await promiseCollection(plan.id, values);
      message.success(t('col.promiseSaved'));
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
      open={Boolean(plan)}
      title={t('col.promiseTitle')}
      okText={t('common.save')}
      cancelText={t('common.cancel')}
      confirmLoading={saving}
      onOk={() => void handleSave()}
      onCancel={onCancel}
    >
      <Form form={form} layout="vertical">
        <Form.Item
          name="promiseDate"
          label={t('col.promiseDate')}
          rules={[{ required: true, message: t('col.requiredPromiseDate') }]}
        >
          <DateInput />
        </Form.Item>
        <Form.Item
          name="promiseAmount"
          label={t('col.promiseAmount')}
          rules={[{ required: true, message: t('col.requiredPromiseAmount') }]}
        >
          <InputNumber min={0.01} precision={2} style={{ width: '100%' }} />
        </Form.Item>
        <Form.Item name="remark" label={t('common.remark')}>
          <Input.TextArea rows={3} maxLength={500} showCount />
        </Form.Item>
      </Form>
    </Modal>
  );
}

interface ActionModalProps {
  plan: CollectionPlanView | null;
  onCancel: () => void;
  onSaved: () => void;
}

/** 催收记录弹窗 */
function ActionModal({ plan, onCancel, onSaved }: ActionModalProps) {
  const { t } = useI18n();
  const [form] = Form.useForm<{
    actionType: string;
    content?: string;
    promiseDate?: string;
    promiseAmount?: number;
  }>();
  const [saving, setSaving] = useState(false);
  const actionType = Form.useWatch('actionType', form);

  useEffect(() => {
    if (plan) {
      form.resetFields();
      form.setFieldsValue({ actionType: 'CALL' });
    }
  }, [plan, form]);

  const handleSave = async () => {
    if (!plan) {
      return;
    }
    setSaving(true);
    try {
      const values = await form.validateFields();
      await addCollectionAction(plan.id, values);
      message.success(t('col.actionSaved'));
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
      open={Boolean(plan)}
      title={t('col.actionTitle')}
      okText={t('common.save')}
      cancelText={t('common.cancel')}
      confirmLoading={saving}
      onOk={() => void handleSave()}
      onCancel={onCancel}
    >
      <Form form={form} layout="vertical">
        <Form.Item
          name="actionType"
          label={t('col.action')}
          rules={[{ required: true, message: t('col.requiredAction') }]}
        >
          <Select options={enumOptions(COLLECTION_ACTION_LABEL_KEYS, t)} />
        </Form.Item>
        <Form.Item name="content" label={t('col.actionContent')}>
          <Input.TextArea rows={3} maxLength={1000} showCount />
        </Form.Item>
        {actionType === 'PROMISE' && (
          <>
            <Form.Item name="promiseDate" label={t('col.promiseDate')}>
              <DateInput />
            </Form.Item>
            <Form.Item name="promiseAmount" label={t('col.promiseAmount')}>
              <InputNumber min={0.01} precision={2} style={{ width: '100%' }} />
            </Form.Item>
          </>
        )}
      </Form>
    </Modal>
  );
}

/** 回款计划页 */
export default function CollectionPage() {
  const { t } = useI18n();
  const [filterForm] = Form.useForm<CollectionFilterValues>();
  const [rows, setRows] = useState<CollectionPlanView[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState<CollectionPageQuery>({});
  const [page, setPage] = useState({ current: 1, size: 10 });
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorContractId, setEditorContractId] = useState<number | null>(null);
  const [detailPlan, setDetailPlan] = useState<CollectionPlanView | null>(null);
  const [detailActions, setDetailActions] = useState<CollectionActionView[]>([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [promisePlan, setPromisePlan] = useState<CollectionPlanView | null>(null);
  const [actionPlan, setActionPlan] = useState<CollectionPlanView | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const result = await pageCollections({ ...filters, current: page.current, size: page.size });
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

  const loadDetail = useCallback(async (row: CollectionPlanView) => {
    setDetailPlan(row);
    setDetailLoading(true);
    try {
      const [fresh, actions] = await Promise.all([
        getCollection(row.id),
        listCollectionActions(row.id),
      ]);
      setDetailPlan(fresh);
      setDetailActions(actions);
    } catch (error) {
      message.error(errorText(error));
    } finally {
      setDetailLoading(false);
    }
  }, []);

  const handleSearch = (values: CollectionFilterValues) => {
    setFilters({
      contractId: values.contractId ?? null,
      customerId: values.customerId ?? null,
      status: values.status || undefined,
      overdueOnly: values.overdueOnly,
    });
    setPage((prev) => ({ ...prev, current: 1 }));
  };

  const handleReset = () => {
    filterForm.resetFields();
    setFilters({});
    setPage((prev) => ({ ...prev, current: 1 }));
  };

  const columns: TableProps<CollectionPlanView>['columns'] = [
    {
      title: t('col.contractId'),
      dataIndex: 'contractId',
      width: 100,
      render: (value?: number | null) => value ?? '-',
    },
    {
      title: t('col.customerIdShort'),
      dataIndex: 'customerId',
      width: 100,
      render: (value?: number | null) => value ?? '-',
    },
    {
      title: t('col.installmentNo'),
      dataIndex: 'installmentNo',
      width: 70,
      render: (value?: number | null) => value ?? '-',
    },
    {
      title: t('col.plannedAmount'),
      dataIndex: 'plannedAmount',
      width: 140,
      align: 'right',
      render: (value?: number | string | null) => formatAmount(value),
    },
    {
      title: t('col.plannedDate'),
      dataIndex: 'plannedDate',
      width: 120,
      render: (value?: string | null) => value || '-',
    },
    {
      title: t('col.overdue'),
      dataIndex: 'overdueDays',
      width: 90,
      align: 'right',
      render: (value?: number | null) =>
        value && value > 0 ? <Tag color="red">{t('col.overdueDays', { days: value })}</Tag> : '-',
    },
    {
      title: t('common.priority'),
      dataIndex: 'priority',
      width: 90,
      render: (value?: string | null) => (
        <Tag color={COLLECTION_PRIORITY_COLOR[value ?? '']}>
          {labelOf(COLLECTION_PRIORITY_LABEL_KEYS, value, t)}
        </Tag>
      ),
    },
    {
      title: t('col.promiseRepay'),
      dataIndex: 'promiseDate',
      width: 160,
      render: (value?: string | null, row?: CollectionPlanView) => (
        <Space size={4}>
          <span>{value || '-'}</span>
          {row?.promiseAmount !== null && row?.promiseAmount !== undefined && (
            <span>{formatAmount(row.promiseAmount)}</span>
          )}
        </Space>
      ),
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      width: 90,
      render: (value?: string | null) => labelOf(COLLECTION_STATUS_LABEL_KEYS, value, t),
    },
    {
      title: t('common.owner'),
      dataIndex: 'ownerId',
      width: 90,
      render: (value?: number | null) => value ?? '-',
    },
    {
      title: t('common.actions'),
      key: 'action',
      fixed: 'right',
      width: 210,
      render: (_, row) => (
        <Space size={0} wrap>
          <Button size="small" type="link" onClick={() => void loadDetail(row)}>
            {t('col.detail')}
          </Button>
          {hasPermission('sys:crm:collection:action') && (
            <Button size="small" type="link" onClick={() => setPromisePlan(row)}>
              {t('col.promise')}
            </Button>
          )}
          {hasPermission('sys:crm:collection:action') && (
            <Button size="small" type="link" onClick={() => setActionPlan(row)}>
              {t('col.dunning')}
            </Button>
          )}
        </Space>
      ),
    },
  ];

  return (
    <Card
      title={t('col.title')}
      extra={
        hasPermission('sys:crm:collection:manage') ? (
          <Button
            type="primary"
            onClick={() => {
              setEditorContractId(null);
              setEditorOpen(true);
            }}
          >
            {t('col.maintain')}
          </Button>
        ) : null
      }
    >
      <Form
        form={filterForm}
        layout="inline"
        onFinish={handleSearch}
        style={{ marginBottom: 16, rowGap: 12 }}
      >
        <Form.Item name="contractId">
          <InputNumber
            min={1}
            precision={0}
            placeholder={t('col.contractId')}
            style={{ width: 130 }}
          />
        </Form.Item>
        <Form.Item name="customerId">
          <InputNumber
            min={1}
            precision={0}
            placeholder={t('col.customerIdShort')}
            style={{ width: 130 }}
          />
        </Form.Item>
        <Form.Item name="status">
          <Select
            placeholder={t('col.statusPlaceholder')}
            allowClear
            style={{ width: 130 }}
            options={enumOptions(COLLECTION_STATUS_LABEL_KEYS, t)}
          />
        </Form.Item>
        <Form.Item name="overdueOnly">
          <Select
            allowClear
            placeholder={t('col.overduePlaceholder')}
            style={{ width: 130 }}
            options={[
              { value: true, label: t('col.onlyOverdue') },
              { value: false, label: t('common.all') },
            ]}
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
      <Table<CollectionPlanView>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={rows}
        scroll={{ x: 1300 }}
        rowClassName={(row) => (row.overdue ? 'crm-collection-overdue' : '')}
        pagination={{
          current: page.current,
          pageSize: page.size,
          total,
          showSizeChanger: true,
          showTotal: (count) => t('common.total', { count }),
          onChange: (current, size) => setPage({ current, size }),
        }}
      />
      <Typography.Text type="secondary" style={{ display: 'block', marginTop: 12 }}>
        {t('col.footnote')}
      </Typography.Text>

      <PlanEditorModal
        open={editorOpen}
        contractId={editorContractId}
        onCancel={() => setEditorOpen(false)}
        onSaved={() => {
          setEditorOpen(false);
          void loadData();
        }}
      />
      <PromiseModal
        plan={promisePlan}
        onCancel={() => setPromisePlan(null)}
        onSaved={() => {
          setPromisePlan(null);
          void loadData();
        }}
      />
      <ActionModal
        plan={actionPlan}
        onCancel={() => setActionPlan(null)}
        onSaved={() => {
          setActionPlan(null);
          void loadData();
        }}
      />

      <Drawer
        open={Boolean(detailPlan)}
        title={detailPlan ? t('col.detailTitle', { id: detailPlan.id }) : t('col.detailPlain')}
        width={760}
        onClose={() => setDetailPlan(null)}
      >
        {detailPlan && (
          <>
            <Descriptions bordered size="small" column={2} style={{ marginBottom: 16 }}>
              <Descriptions.Item label={t('col.contractId')}>
                {detailPlan.contractId}
              </Descriptions.Item>
              <Descriptions.Item label={t('col.customerIdShort')}>
                {detailPlan.customerId}
              </Descriptions.Item>
              <Descriptions.Item label={t('col.installmentNo')}>
                {detailPlan.installmentNo}
              </Descriptions.Item>
              <Descriptions.Item label={t('col.plannedAmount')}>
                {formatAmount(detailPlan.plannedAmount)}
              </Descriptions.Item>
              <Descriptions.Item label={t('col.plannedDate')}>
                {detailPlan.plannedDate || '-'}
              </Descriptions.Item>
              <Descriptions.Item label={t('common.status')}>
                {labelOf(COLLECTION_STATUS_LABEL_KEYS, detailPlan.status, t)}
              </Descriptions.Item>
              <Descriptions.Item label={t('common.priority')}>
                <Tag color={COLLECTION_PRIORITY_COLOR[detailPlan.priority]}>
                  {labelOf(COLLECTION_PRIORITY_LABEL_KEYS, detailPlan.priority, t)}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label={t('col.overdue')}>
                {detailPlan.overdueDays
                  ? t('col.overdueDays', { days: detailPlan.overdueDays })
                  : '-'}
              </Descriptions.Item>
              <Descriptions.Item label={t('col.promiseDate')}>
                {detailPlan.promiseDate || '-'}
              </Descriptions.Item>
              <Descriptions.Item label={t('col.promiseAmount')}>
                {formatAmount(detailPlan.promiseAmount)}
              </Descriptions.Item>
              <Descriptions.Item label={t('common.remark')} span={2}>
                {detailPlan.remark || '-'}
              </Descriptions.Item>
            </Descriptions>
            <Typography.Text strong>{t('col.collectionRecords')}</Typography.Text>
            <Table<CollectionActionView>
              style={{ marginTop: 8 }}
              rowKey="id"
              size="small"
              loading={detailLoading}
              dataSource={detailActions}
              pagination={false}
              columns={[
                {
                  title: t('col.actionColumn'),
                  dataIndex: 'actionType',
                  width: 110,
                  render: (value?: string | null) =>
                    labelOf(COLLECTION_ACTION_LABEL_KEYS, value, t),
                },
                {
                  title: t('col.contentColumn'),
                  dataIndex: 'content',
                  render: (value?: string | null) => value || '-',
                },
                {
                  title: t('col.promiseDate'),
                  dataIndex: 'promiseDate',
                  width: 120,
                  render: (value?: string | null) => value || '-',
                },
                {
                  title: t('col.promiseAmount'),
                  dataIndex: 'promiseAmount',
                  width: 120,
                  align: 'right',
                  render: (value?: number | string | null) => formatAmount(value),
                },
                {
                  title: t('col.operator'),
                  dataIndex: 'operatorId',
                  width: 90,
                  render: (value?: number | null) => value ?? '-',
                },
                {
                  title: t('col.time'),
                  dataIndex: 'createTime',
                  width: 170,
                  render: (value?: string | null) => formatDateTime(value),
                },
              ]}
            />
          </>
        )}
      </Drawer>
    </Card>
  );
}
