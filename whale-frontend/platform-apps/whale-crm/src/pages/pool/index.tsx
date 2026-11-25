// 公海客户：分页筛选、认领、释放、分配、回收规则查看与保存、归属变更日志
import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Checkbox,
  Drawer,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import type { TableProps } from 'antd';
import {
  assignPoolCustomer,
  claimPoolCustomer,
  getPoolRule,
  listOwnerLogs,
  pagePoolCustomers,
  recyclePool,
  releasePoolCustomer,
  savePoolRule,
  type CustomerPageQuery,
  type CustomerView,
  type OwnerLogView,
  type PoolRuleView,
} from '../../api/crm';
import { hasPermission } from '../../utils/permission';
import {
  CUSTOMER_LEVEL_LABEL_KEYS,
  CUSTOMER_LEVEL_VALUES,
  OWNER_LOG_ACTION_LABEL_KEYS,
  enumOptions,
  formatDateTime,
  labelOf,
} from '../../utils/dict';
import { useI18n } from '../../i18n';
import { tt } from '../../i18n/t';

/** 公海筛选条件 */
interface PoolFilterValues {
  keyword?: string;
  level?: string;
  status?: string;
  source?: string;
  industry?: string;
}

/** 分配表单值 */
interface AssignFormValues {
  ownerId: number;
  deptId?: number | null;
  remark?: string;
}

/** 释放表单值 */
interface ReleaseFormValues {
  customerId: number;
  remark?: string;
}

/** 规则表单值 */
interface RuleFormValues {
  ruleName?: string;
  inactiveDays?: number | null;
  noOpportunityDays?: number | null;
  levels?: string;
  deptId?: number | null;
  dailyClaimLimit?: number | null;
  enabled?: boolean;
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

/** 规则弹窗 */
function RuleModal({ open, onCancel }: { open: boolean; onCancel: () => void }) {
  const { t } = useI18n();
  const [form] = Form.useForm<RuleFormValues>();
  const [rule, setRule] = useState<PoolRuleView | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) {
      return;
    }
    setLoading(true);
    getPoolRule()
      .then((result) => {
        setRule(result);
        form.setFieldsValue({
          ruleName: result.ruleName ?? undefined,
          inactiveDays: result.inactiveDays ?? null,
          noOpportunityDays: result.noOpportunityDays ?? null,
          levels: result.levels ?? undefined,
          deptId: result.deptId ?? null,
          dailyClaimLimit: result.dailyClaimLimit ?? null,
          enabled: result.enabled ?? true,
        });
      })
      .catch((error: unknown) => message.error(errorText(error)))
      .finally(() => setLoading(false));
  }, [open, form]);

  const handleOk = async () => {
    setSaving(true);
    try {
      const values = await form.validateFields();
      const saved = await savePoolRule({
        id: rule?.id ?? null,
        ruleName: values.ruleName,
        inactiveDays: values.inactiveDays ?? null,
        noOpportunityDays: values.noOpportunityDays ?? null,
        levels: values.levels,
        deptId: values.deptId ?? null,
        dailyClaimLimit: values.dailyClaimLimit ?? null,
        enabled: Boolean(values.enabled),
      });
      setRule(saved);
      message.success(t('pool.ruleSaved'));
      onCancel();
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
      title={t('pool.ruleTitle')}
      width={640}
      okText={t('common.save')}
      cancelText={t('common.cancel')}
      confirmLoading={saving}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnClose
    >
      <Space direction="vertical" size={4} style={{ display: 'flex', marginBottom: 12 }}>
        {rule && (
          <Typography.Text type="secondary">
            {t('pool.ruleSummary', {
              name: rule.ruleName ?? t('cust.unnamed'),
              lastRun: formatDateTime(rule.lastRunAt),
              count: rule.recycleCount ?? 0,
            })}
          </Typography.Text>
        )}
        <Typography.Text type="secondary">{t('pool.ruleNotice')}</Typography.Text>
      </Space>
      <Form form={form} layout="vertical" preserve={false} disabled={loading}>
        <Form.Item name="ruleName" label={t('pool.ruleName')}>
          <Input maxLength={64} />
        </Form.Item>
        <Space size={12} style={{ display: 'flex' }}>
          <Form.Item name="inactiveDays" label={t('pool.inactiveDays')} style={{ flex: 1 }}>
            <InputNumber
              min={0}
              style={{ width: '100%' }}
              placeholder={t('pool.inactiveDaysHint')}
            />
          </Form.Item>
          <Form.Item
            name="noOpportunityDays"
            label={t('pool.noOpportunityDays')}
            style={{ flex: 1 }}
          >
            <InputNumber
              min={0}
              style={{ width: '100%' }}
              placeholder={t('pool.noOpportunityDaysHint')}
            />
          </Form.Item>
          <Form.Item name="dailyClaimLimit" label={t('pool.dailyClaimLimit')} style={{ flex: 1 }}>
            <InputNumber min={0} style={{ width: '100%' }} />
          </Form.Item>
        </Space>
        <Space size={12} style={{ display: 'flex' }}>
          <Form.Item
            name="levels"
            label={t('pool.levels')}
            style={{ flex: 1 }}
            extra={t('pool.levelsHint')}
          >
            <Input maxLength={32} />
          </Form.Item>
          <Form.Item name="deptId" label={t('pool.deptId')} style={{ flex: 1 }}>
            <InputNumber min={1} style={{ width: '100%' }} />
          </Form.Item>
        </Space>
        <Form.Item name="enabled" valuePropName="checked" style={{ marginBottom: 0 }}>
          <Checkbox>{t('pool.enableRecycle')}</Checkbox>
        </Form.Item>
      </Form>
    </Modal>
  );
}

export default function PoolList() {
  const { t } = useI18n();
  const [filterForm] = Form.useForm<PoolFilterValues>();
  const [query, setQuery] = useState<PoolFilterValues>({});
  const [page, setPage] = useState({ current: 1, size: 20 });
  const [refreshKey, setRefreshKey] = useState(0);
  const [rows, setRows] = useState<CustomerView[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [assignTarget, setAssignTarget] = useState<CustomerView | null>(null);
  const [assignForm] = Form.useForm<AssignFormValues>();
  const [releaseOpen, setReleaseOpen] = useState(false);
  const [releaseForm] = Form.useForm<ReleaseFormValues>();
  const [ruleOpen, setRuleOpen] = useState(false);

  const [logsTarget, setLogsTarget] = useState<CustomerView | null>(null);
  const [logs, setLogs] = useState<OwnerLogView[]>([]);
  const [logsLoading, setLogsLoading] = useState(false);

  const reload = useCallback(() => setRefreshKey((key) => key + 1), []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const poolQuery: CustomerPageQuery = { ...query, current: page.current, size: page.size };
    pagePoolCustomers(poolQuery)
      .then((result) => {
        if (!cancelled) {
          setRows(result.records);
          setTotal(Number(result.total));
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          message.error(errorText(error));
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [query, page, refreshKey]);

  useEffect(() => {
    if (!logsTarget) {
      return;
    }
    let cancelled = false;
    setLogsLoading(true);
    listOwnerLogs(logsTarget.id)
      .then((result) => {
        if (!cancelled) {
          setLogs(result);
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          message.error(errorText(error));
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLogsLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [logsTarget]);

  const handleSearch = (values: PoolFilterValues) => {
    setQuery(values);
    setPage((previous) => ({ ...previous, current: 1 }));
  };

  const handleReset = () => {
    filterForm.resetFields();
    setQuery({});
    setPage((previous) => ({ ...previous, current: 1 }));
  };

  const handleClaim = async (row: CustomerView) => {
    try {
      await claimPoolCustomer(row.id);
      message.success(t('pool.claimed', { name: row.name }));
      reload();
    } catch (error) {
      message.error(errorText(error));
    }
  };

  const handleRecycle = async () => {
    try {
      const result = await recyclePool();
      message.success(t('pool.recycled', { count: result.recycledCount }));
      reload();
    } catch (error) {
      message.error(errorText(error));
    }
  };

  const handleAssign = async () => {
    if (!assignTarget) {
      return;
    }
    setSaving(true);
    try {
      const values = await assignForm.validateFields();
      await assignPoolCustomer(assignTarget.id, {
        ownerId: values.ownerId,
        deptId: values.deptId ?? null,
        remark: values.remark,
      });
      message.success(t('pool.assigned'));
      setAssignTarget(null);
      assignForm.resetFields();
      reload();
    } catch (error) {
      if (error instanceof Error) {
        message.error(errorText(error));
      }
    } finally {
      setSaving(false);
    }
  };

  const handleRelease = async () => {
    setSaving(true);
    try {
      const values = await releaseForm.validateFields();
      await releasePoolCustomer(values.customerId, values.remark);
      message.success(t('pool.released'));
      setReleaseOpen(false);
      releaseForm.resetFields();
      reload();
    } catch (error) {
      if (error instanceof Error) {
        message.error(errorText(error));
      }
    } finally {
      setSaving(false);
    }
  };

  const columns: TableProps<CustomerView>['columns'] = [
    {
      title: t('cust.code'),
      dataIndex: 'customerCode',
      width: 140,
      render: (value: string | null | undefined) => value ?? '-',
    },
    {
      title: t('cust.name'),
      dataIndex: 'name',
      width: 220,
    },
    {
      title: t('cust.level'),
      dataIndex: 'level',
      width: 100,
      render: (value: string | null | undefined) =>
        value ? <Tag color="blue">{labelOf(CUSTOMER_LEVEL_LABEL_KEYS, value, t)}</Tag> : '-',
    },
    {
      title: t('cust.industry'),
      dataIndex: 'industry',
      width: 140,
      render: (value: string | null | undefined) => value ?? '-',
    },
    {
      title: t('cust.source'),
      dataIndex: 'source',
      width: 120,
      render: (value: string | null | undefined) => value ?? '-',
    },
    {
      title: t('pool.poolAt'),
      dataIndex: 'poolAt',
      width: 160,
      render: (value: string | null | undefined) => formatDateTime(value),
    },
    {
      title: t('cust.lastFollowUp'),
      dataIndex: 'lastFollowUpAt',
      width: 160,
      render: (value: string | null | undefined) => formatDateTime(value),
    },
    {
      title: t('common.actions'),
      key: 'actions',
      width: 260,
      fixed: 'right',
      render: (_: unknown, row: CustomerView) => (
        <Space size={4} wrap>
          {hasPermission('sys:crm:pool:claim') && (
            <Popconfirm
              title={t('pool.claimTitle', { name: row.name })}
              description={t('pool.claimDesc')}
              okText={t('pool.claim')}
              cancelText={t('common.cancel')}
              onConfirm={() => handleClaim(row)}
            >
              <Button type="link" size="small">
                {t('pool.claimButton')}
              </Button>
            </Popconfirm>
          )}
          {hasPermission('sys:crm:pool:assign') && (
            <Button
              type="link"
              size="small"
              onClick={() => {
                setAssignTarget(row);
                assignForm.resetFields();
              }}
            >
              {t('pool.assign')}
            </Button>
          )}
          {hasPermission('sys:crm:pool:view') && (
            <Button type="link" size="small" onClick={() => setLogsTarget(row)}>
              {t('pool.ownerLogs')}
            </Button>
          )}
        </Space>
      ),
    },
  ];

  const logColumns: TableProps<OwnerLogView>['columns'] = [
    {
      title: t('pool.time'),
      dataIndex: 'createTime',
      width: 160,
      render: (value: string | null | undefined) => formatDateTime(value),
    },
    {
      title: t('pool.action'),
      dataIndex: 'action',
      width: 90,
      render: (value: string | null | undefined) => labelOf(OWNER_LOG_ACTION_LABEL_KEYS, value, t),
    },
    {
      title: t('pool.fromOwner'),
      dataIndex: 'fromOwnerId',
      width: 100,
      render: (value: number | null | undefined) => value ?? '-',
    },
    {
      title: t('pool.toOwner'),
      dataIndex: 'toOwnerId',
      width: 100,
      render: (value: number | null | undefined) => value ?? '-',
    },
    {
      title: t('pool.operator'),
      dataIndex: 'operatorId',
      width: 100,
      render: (value: number | null | undefined) => value ?? '-',
    },
    {
      title: t('common.remark'),
      dataIndex: 'remark',
      render: (value: string | null | undefined) => value ?? '-',
    },
  ];

  return (
    <>
      <Card size="small" style={{ marginBottom: 16 }}>
        <Form form={filterForm} layout="inline" onFinish={handleSearch}>
          <Form.Item name="keyword" label={t('cust.keyword')}>
            <Input allowClear placeholder={t('cust.keywordPlaceholder')} style={{ width: 200 }} />
          </Form.Item>
          <Form.Item name="level" label={t('cust.levelLabel')}>
            <Select
              allowClear
              placeholder={t('common.all')}
              style={{ width: 130 }}
              options={enumOptions(CUSTOMER_LEVEL_LABEL_KEYS, t, CUSTOMER_LEVEL_VALUES)}
            />
          </Form.Item>
          <Form.Item name="source" label={t('cust.source')}>
            <Input allowClear placeholder={t('cust.source')} style={{ width: 140 }} />
          </Form.Item>
          <Form.Item name="industry" label={t('cust.industry')}>
            <Input allowClear placeholder={t('cust.industry')} style={{ width: 140 }} />
          </Form.Item>
          <Form.Item>
            <Space>
              <Button htmlType="submit" type="primary">
                {t('common.search')}
              </Button>
              <Button onClick={handleReset}>{t('common.reset')}</Button>
            </Space>
          </Form.Item>
        </Form>
      </Card>

      <Card>
        <Space style={{ marginBottom: 16, width: '100%', justifyContent: 'space-between' }}>
          <Space>
            <Typography.Title level={5} style={{ margin: 0 }}>
              {t('pool.title')}
            </Typography.Title>
            <Typography.Text type="secondary">
              {t('cust.totalCustomers', { total })}
            </Typography.Text>
          </Space>
          <Space>
            <Button onClick={reload}>{t('common.refresh')}</Button>
            {hasPermission('sys:crm:pool:rule') && (
              <Button onClick={() => setRuleOpen(true)}>{t('pool.ruleButton')}</Button>
            )}
            {hasPermission('sys:crm:pool:release') && (
              <Button onClick={() => setReleaseOpen(true)}>{t('pool.releaseButton')}</Button>
            )}
            {hasPermission('sys:crm:pool:recycle') && (
              <Popconfirm
                title={t('pool.recycleConfirmTitle')}
                description={t('pool.recycleConfirmDesc')}
                okText={t('pool.recycle')}
                cancelText={t('common.cancel')}
                onConfirm={handleRecycle}
              >
                <Button danger>{t('pool.recycleNow')}</Button>
              </Popconfirm>
            )}
          </Space>
        </Space>

        {!hasPermission('sys:crm:pool:view') && (
          <Alert
            type="warning"
            showIcon
            style={{ marginBottom: 12 }}
            message={t('pool.noPermission')}
          />
        )}

        <Table<CustomerView>
          rowKey="id"
          loading={loading}
          columns={columns}
          dataSource={rows}
          scroll={{ x: 1200 }}
          pagination={{
            current: page.current,
            pageSize: page.size,
            total,
            showSizeChanger: true,
            showTotal: (totalCount) => t('common.total', { count: totalCount }),
            onChange: (current, size) => setPage({ current, size }),
          }}
        />
      </Card>

      <Modal
        open={Boolean(assignTarget)}
        title={t('pool.assignTitle', { name: assignTarget?.name ?? '' })}
        okText={t('pool.assign')}
        cancelText={t('common.cancel')}
        confirmLoading={saving}
        onOk={handleAssign}
        onCancel={() => {
          setAssignTarget(null);
          assignForm.resetFields();
        }}
      >
        <Form form={assignForm} layout="vertical">
          <Form.Item
            name="ownerId"
            label={t('cust.ownerUserId')}
            rules={[{ required: true, message: t('pool.requiredOwnerUserId') }]}
          >
            <InputNumber min={1} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="deptId" label={t('cust.ownerDeptId')}>
            <InputNumber min={1} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="remark" label={t('pool.assignRemark')}>
            <Input.TextArea rows={2} maxLength={255} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        open={releaseOpen}
        title={t('pool.releaseTitle')}
        okText={t('cust.release')}
        cancelText={t('common.cancel')}
        confirmLoading={saving}
        onOk={handleRelease}
        onCancel={() => {
          setReleaseOpen(false);
          releaseForm.resetFields();
        }}
      >
        <Form form={releaseForm} layout="vertical">
          <Form.Item
            name="customerId"
            label={t('common.customerId')}
            rules={[{ required: true, message: t('pool.requiredCustomerId') }]}
            extra={t('pool.releaseHint')}
          >
            <InputNumber min={1} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="remark" label={t('pool.releaseReason')}>
            <Input.TextArea rows={2} maxLength={255} />
          </Form.Item>
        </Form>
      </Modal>

      <RuleModal open={ruleOpen} onCancel={() => setRuleOpen(false)} />

      <Drawer
        open={Boolean(logsTarget)}
        title={t('pool.ownerLogTitle', { name: logsTarget?.name ?? '' })}
        width={720}
        onClose={() => {
          setLogsTarget(null);
          setLogs([]);
        }}
      >
        <Table<OwnerLogView>
          rowKey="id"
          size="small"
          loading={logsLoading}
          columns={logColumns}
          dataSource={logs}
          pagination={false}
          scroll={{ x: 700 }}
        />
      </Drawer>
    </>
  );
}
