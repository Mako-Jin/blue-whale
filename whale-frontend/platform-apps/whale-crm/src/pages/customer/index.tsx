// 客户列表：关键字/状态/级别/负责人筛选、分页、新建编辑、状态与级别变更、查重提示、删除
import { useCallback, useEffect, useState } from 'react';
import {
  Button,
  Card,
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
import { useNavigate } from 'react-router-dom';
import {
  changeCustomerLevel,
  changeCustomerStatus,
  createCustomer,
  deleteCustomer,
  duplicateCheck,
  pageCustomers,
  releasePoolCustomer,
  updateCustomer,
  type CustomerSaveInput,
  type CustomerView,
  type DuplicateCandidateView,
} from '../../api/crm';
import { hasPermission } from '../../utils/permission';
import {
  CUSTOMER_LEVEL_LABEL_KEYS,
  CUSTOMER_LEVEL_VALUES,
  CUSTOMER_STATUS_LABEL_KEYS,
  POOL_STATUS_LABEL_KEYS,
  enumOptions,
  formatDateTime,
  labelOf,
} from '../../utils/dict';
import { useI18n } from '../../i18n';
import { tt } from '../../i18n/t';

/** 筛选条件 */
interface FilterValues {
  keyword?: string;
  status?: string;
  level?: string;
  ownerId?: number | null;
}

/** 新建 / 编辑表单值 */
interface CustomerFormValues {
  customerCode?: string;
  name: string;
  shortName?: string;
  level?: string;
  source?: string;
  industry?: string;
  website?: string;
  scale?: string;
  taxNo?: string;
  province?: string;
  city?: string;
  region?: string;
  address?: string;
  tags?: string;
  ownerId?: number | null;
  deptId?: number | null;
}

/** 状态颜色 */
const STATUS_COLOR: Record<string, string> = {
  ACTIVE: 'green',
  INACTIVE: 'default',
  MERGED: 'orange',
};

/** 等级颜色 */
const LEVEL_COLOR: Record<string, string> = {
  A: 'red',
  B: 'blue',
  C: 'gold',
  D: 'default',
  KEY: 'red',
  NORMAL: 'gold',
  POTENTIAL: 'default',
};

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
 * 汇总重复候选描述。
 *
 * @param candidates 重复候选
 * @returns 描述文本
 */
function describeCandidates(candidates: DuplicateCandidateView[]): string {
  return candidates
    .map((item) =>
      tt('cust.dupCandidate', {
        name: item.name ?? tt('cust.unnamed'),
        code: item.customerCode ?? tt('cust.noCode'),
        fields: item.matchedFields ?? '-',
      }),
    )
    .join(tt('cust.dupSeparator'));
}

/**
 * 软冲突二次确认：联系人电话 / 邮箱命中时允许确认后保存。
 *
 * @param candidates 软冲突候选
 * @returns 用户是否确认继续
 */
function confirmSoftDuplicates(candidates: DuplicateCandidateView[]): Promise<boolean> {
  return new Promise((resolve) => {
    Modal.confirm({
      title: tt('cust.softDupTitle'),
      content: (
        <Space direction="vertical" size={4}>
          <Typography.Text type="warning">{tt('cust.softDupDesc')}</Typography.Text>
          <Typography.Text>{describeCandidates(candidates)}</Typography.Text>
        </Space>
      ),
      okText: tt('cust.softDupOk'),
      cancelText: tt('cust.softDupCancel'),
      onOk: () => resolve(true),
      onCancel: () => resolve(false),
    });
  });
}

interface CustomerFormModalProps {
  open: boolean;
  initial: CustomerView | null;
  onCancel: () => void;
  onSaved: () => void;
}

/** 客户新建 / 编辑弹窗（含查重提示） */
function CustomerFormModal({ open, initial, onCancel, onSaved }: CustomerFormModalProps) {
  const { t } = useI18n();
  const [form] = Form.useForm<CustomerFormValues>();
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) {
      return;
    }
    if (initial) {
      form.setFieldsValue({
        customerCode: initial.customerCode ?? undefined,
        name: initial.name,
        shortName: initial.shortName ?? undefined,
        level: initial.level ?? undefined,
        source: initial.source ?? undefined,
        industry: initial.industry ?? undefined,
        website: initial.website ?? undefined,
        scale: initial.scale ?? undefined,
        taxNo: initial.taxNo ?? undefined,
        province: initial.province ?? undefined,
        city: initial.city ?? undefined,
        region: initial.region ?? undefined,
        address: initial.address ?? undefined,
        tags: initial.tags ?? undefined,
        ownerId: initial.ownerId ?? null,
        deptId: initial.deptId ?? null,
      });
    } else {
      form.resetFields();
      form.setFieldsValue({ level: 'C' });
    }
  }, [open, initial, form]);

  const handleOk = async () => {
    setSaving(true);
    try {
      const values = await form.validateFields();
      let confirmed = false;
      if (hasPermission('sys:crm:customer:duplicate')) {
        const check = await duplicateCheck({
          name: values.name,
          website: values.website,
          taxNo: values.taxNo,
          excludeId: initial?.id,
        });
        const hard = check.records.filter((item) => item.severity === 'HARD');
        if (hard.length > 0) {
          Modal.warning({
            title: t('cust.hardDupTitle'),
            content: t('cust.hardDupContent', { list: describeCandidates(hard) }),
          });
          return;
        }
        const soft = check.records.filter((item) => item.severity === 'SOFT');
        if (soft.length > 0) {
          confirmed = await confirmSoftDuplicates(soft);
          if (!confirmed) {
            return;
          }
        }
      }
      const payload: CustomerSaveInput = {
        customerCode: values.customerCode,
        name: values.name,
        shortName: values.shortName,
        level: values.level,
        source: values.source,
        industry: values.industry,
        website: values.website,
        scale: values.scale,
        taxNo: values.taxNo,
        province: values.province,
        city: values.city,
        region: values.region,
        address: values.address,
        tags: values.tags,
        ownerId: values.ownerId ?? null,
        deptId: values.deptId ?? null,
        confirmedDuplicate: confirmed,
      };
      if (initial) {
        await updateCustomer(initial.id, payload);
        message.success(t('cust.updated'));
      } else {
        await createCustomer(payload);
        message.success(t('cust.created'));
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
      title={initial ? t('cust.editTitle', { name: initial.name }) : t('cust.create')}
      width={760}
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
            name="name"
            label={t('cust.name')}
            rules={[{ required: true, message: t('cust.requiredName') }]}
            style={{ flex: 1 }}
          >
            <Input placeholder={t('cust.required')} maxLength={128} />
          </Form.Item>
          <Form.Item name="customerCode" label={t('cust.code')} style={{ flex: 1 }}>
            <Input placeholder={t('cust.codeHint')} maxLength={64} />
          </Form.Item>
          <Form.Item name="shortName" label={t('cust.shortName')} style={{ flex: 1 }}>
            <Input maxLength={64} />
          </Form.Item>
        </Space>
        <Space size={12} style={{ display: 'flex' }}>
          <Form.Item name="level" label={t('cust.customerLevel')} style={{ flex: 1 }}>
            <Select
              options={enumOptions(CUSTOMER_LEVEL_LABEL_KEYS, t, CUSTOMER_LEVEL_VALUES)}
              allowClear
            />
          </Form.Item>
          <Form.Item name="source" label={t('cust.source')} style={{ flex: 1 }}>
            <Input maxLength={64} />
          </Form.Item>
          <Form.Item name="industry" label={t('cust.industry')} style={{ flex: 1 }}>
            <Input maxLength={64} />
          </Form.Item>
        </Space>
        <Space size={12} style={{ display: 'flex' }}>
          <Form.Item name="website" label={t('cust.website')} style={{ flex: 1 }}>
            <Input placeholder={t('cust.websiteHint')} maxLength={255} />
          </Form.Item>
          <Form.Item name="scale" label={t('cust.scale')} style={{ flex: 1 }}>
            <Input maxLength={64} />
          </Form.Item>
          <Form.Item name="taxNo" label={t('cust.taxNo')} style={{ flex: 1 }}>
            <Input maxLength={64} />
          </Form.Item>
        </Space>
        <Space size={12} style={{ display: 'flex' }}>
          <Form.Item name="province" label={t('cust.province')} style={{ flex: 1 }}>
            <Input maxLength={64} />
          </Form.Item>
          <Form.Item name="city" label={t('cust.city')} style={{ flex: 1 }}>
            <Input maxLength={64} />
          </Form.Item>
          <Form.Item name="region" label={t('cust.region')} style={{ flex: 1 }}>
            <Input maxLength={64} />
          </Form.Item>
        </Space>
        <Form.Item name="address" label={t('cust.address')}>
          <Input maxLength={255} />
        </Form.Item>
        <Space size={12} style={{ display: 'flex' }}>
          <Form.Item name="ownerId" label={t('common.employeeId')} style={{ flex: 1 }}>
            <InputNumber style={{ width: '100%' }} min={1} placeholder={t('cust.ownerHint')} />
          </Form.Item>
          <Form.Item name="deptId" label={t('cust.ownerDeptId')} style={{ flex: 1 }}>
            <InputNumber style={{ width: '100%' }} min={1} />
          </Form.Item>
          <Form.Item name="tags" label={t('cust.tags')} style={{ flex: 1 }}>
            <Input maxLength={255} />
          </Form.Item>
        </Space>
      </Form>
    </Modal>
  );
}

export default function CustomerList() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [filterForm] = Form.useForm<FilterValues>();
  const [query, setQuery] = useState<FilterValues>({});
  const [page, setPage] = useState({ current: 1, size: 20 });
  const [refreshKey, setRefreshKey] = useState(0);
  const [rows, setRows] = useState<CustomerView[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<CustomerView | null>(null);
  const [statusTarget, setStatusTarget] = useState<CustomerView | null>(null);
  const [statusValue, setStatusValue] = useState('ACTIVE');
  const [levelTarget, setLevelTarget] = useState<CustomerView | null>(null);
  const [levelValue, setLevelValue] = useState('C');
  const [saving, setSaving] = useState(false);

  const reload = useCallback(() => setRefreshKey((key) => key + 1), []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    pageCustomers({ ...query, current: page.current, size: page.size })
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

  const handleSearch = (values: FilterValues) => {
    setQuery(values);
    setPage((previous) => ({ ...previous, current: 1 }));
  };

  const handleReset = () => {
    filterForm.resetFields();
    setQuery({});
    setPage((previous) => ({ ...previous, current: 1 }));
  };

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (row: CustomerView) => {
    setEditing(row);
    setFormOpen(true);
  };

  const openStatus = (row: CustomerView) => {
    setStatusTarget(row);
    setStatusValue(row.status);
  };

  const openLevel = (row: CustomerView) => {
    setLevelTarget(row);
    setLevelValue(row.level ?? 'C');
  };

  const submitStatus = async () => {
    if (!statusTarget) {
      return;
    }
    setSaving(true);
    try {
      await changeCustomerStatus(statusTarget.id, statusValue);
      message.success(t('cust.statusUpdated'));
      setStatusTarget(null);
      reload();
    } catch (error) {
      message.error(errorText(error));
    } finally {
      setSaving(false);
    }
  };

  const submitLevel = async () => {
    if (!levelTarget) {
      return;
    }
    setSaving(true);
    try {
      await changeCustomerLevel(levelTarget.id, levelValue);
      message.success(t('cust.levelUpdated'));
      setLevelTarget(null);
      reload();
    } catch (error) {
      message.error(errorText(error));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (row: CustomerView) => {
    try {
      await deleteCustomer(row.id);
      message.success(t('cust.deleted'));
      reload();
    } catch (error) {
      message.error(errorText(error));
    }
  };

  const handleRelease = (row: CustomerView) => {
    Modal.confirm({
      title: t('cust.releaseTitle', { name: row.name }),
      content: t('cust.releaseDesc'),
      okText: t('cust.release'),
      cancelText: t('common.cancel'),
      onOk: async () => {
        try {
          await releasePoolCustomer(row.id);
          message.success(t('cust.released'));
          reload();
        } catch (error) {
          message.error(errorText(error));
        }
      },
    });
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
      width: 200,
      render: (name: string, row) => (
        <Typography.Link onClick={() => navigate(`/customer/${row.id}`)}>{name}</Typography.Link>
      ),
    },
    {
      title: t('cust.level'),
      dataIndex: 'level',
      width: 100,
      render: (value: string | null | undefined) =>
        value ? (
          <Tag color={LEVEL_COLOR[value] ?? 'default'}>
            {labelOf(CUSTOMER_LEVEL_LABEL_KEYS, value, t)}
          </Tag>
        ) : (
          '-'
        ),
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      width: 90,
      render: (value: string | null | undefined) =>
        value ? (
          <Tag color={STATUS_COLOR[value] ?? 'default'}>
            {labelOf(CUSTOMER_STATUS_LABEL_KEYS, value, t)}
          </Tag>
        ) : (
          '-'
        ),
    },
    {
      title: t('cust.poolStatus'),
      dataIndex: 'poolStatus',
      width: 90,
      render: (value: string | null | undefined) =>
        value ? (
          <Tag color={value === 'IN_POOL' ? 'orange' : 'green'}>
            {labelOf(POOL_STATUS_LABEL_KEYS, value, t)}
          </Tag>
        ) : (
          '-'
        ),
    },
    {
      title: t('common.owner'),
      dataIndex: 'ownerId',
      width: 90,
      render: (value: number | null | undefined) => value ?? t('dict.poolStatus.IN_POOL'),
    },
    {
      title: t('cust.industry'),
      dataIndex: 'industry',
      width: 120,
      render: (value: string | null | undefined) => value ?? '-',
    },
    {
      title: t('cust.source'),
      dataIndex: 'source',
      width: 110,
      render: (value: string | null | undefined) => value ?? '-',
    },
    {
      title: t('cust.lastFollowUp'),
      dataIndex: 'lastFollowUpAt',
      width: 160,
      render: (value: string | null | undefined) => formatDateTime(value),
    },
    {
      title: t('common.createTime'),
      dataIndex: 'createTime',
      width: 160,
      render: (value: string | null | undefined) => formatDateTime(value),
    },
    {
      title: t('common.actions'),
      key: 'actions',
      width: 300,
      fixed: 'right',
      render: (_: unknown, row: CustomerView) => (
        <Space size={4} wrap>
          <Button type="link" size="small" onClick={() => navigate(`/customer/${row.id}`)}>
            {t('common.detail')}
          </Button>
          {hasPermission('sys:crm:customer:update') && (
            <Button type="link" size="small" onClick={() => openEdit(row)}>
              {t('common.edit')}
            </Button>
          )}
          {hasPermission('sys:crm:customer:status') && (
            <Button type="link" size="small" onClick={() => openStatus(row)}>
              {t('common.status')}
            </Button>
          )}
          {hasPermission('sys:crm:customer:level') && (
            <Button type="link" size="small" onClick={() => openLevel(row)}>
              {t('cust.levelLabel')}
            </Button>
          )}
          {hasPermission('sys:crm:pool:release') && row.poolStatus !== 'IN_POOL' && (
            <Button type="link" size="small" onClick={() => handleRelease(row)}>
              {t('cust.release')}
            </Button>
          )}
          {hasPermission('sys:crm:customer:delete') && (
            <Popconfirm
              title={t('cust.deleteTitle')}
              description={t('cust.deleteDesc')}
              okText={t('common.delete')}
              cancelText={t('common.cancel')}
              onConfirm={() => handleDelete(row)}
            >
              <Button type="link" size="small" danger>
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
      <Card size="small" style={{ marginBottom: 16 }}>
        <Form form={filterForm} layout="inline" onFinish={handleSearch}>
          <Form.Item name="keyword" label={t('cust.keyword')}>
            <Input allowClear placeholder={t('cust.keywordPlaceholder')} style={{ width: 200 }} />
          </Form.Item>
          <Form.Item name="status" label={t('common.status')}>
            <Select
              allowClear
              placeholder={t('common.all')}
              style={{ width: 120 }}
              options={enumOptions(CUSTOMER_STATUS_LABEL_KEYS, t).filter(
                (item) => item.value !== 'MERGED',
              )}
            />
          </Form.Item>
          <Form.Item name="level" label={t('cust.levelLabel')}>
            <Select
              allowClear
              placeholder={t('common.all')}
              style={{ width: 130 }}
              options={enumOptions(CUSTOMER_LEVEL_LABEL_KEYS, t, CUSTOMER_LEVEL_VALUES)}
            />
          </Form.Item>
          <Form.Item name="ownerId" label={t('common.employeeId')}>
            <InputNumber min={1} placeholder={t('cust.ownerUserId')} style={{ width: 150 }} />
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
              {t('cust.listTitle')}
            </Typography.Title>
            <Typography.Text type="secondary">
              {t('cust.totalCustomers', { total })}
            </Typography.Text>
          </Space>
          <Space>
            <Button onClick={reload}>{t('common.refresh')}</Button>
            {hasPermission('sys:crm:customer:create') && (
              <Button type="primary" onClick={openCreate}>
                {t('cust.create')}
              </Button>
            )}
          </Space>
        </Space>
        <Table<CustomerView>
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
            showTotal: (totalCount) => t('common.total', { count: totalCount }),
            onChange: (current, size) => setPage({ current, size }),
          }}
        />
      </Card>

      <CustomerFormModal
        open={formOpen}
        initial={editing}
        onCancel={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        onSaved={() => {
          setFormOpen(false);
          setEditing(null);
          reload();
        }}
      />

      <Modal
        open={Boolean(statusTarget)}
        title={t('cust.changeStatusTitle', { name: statusTarget?.name ?? '' })}
        okText={t('common.save')}
        cancelText={t('common.cancel')}
        confirmLoading={saving}
        onOk={submitStatus}
        onCancel={() => setStatusTarget(null)}
      >
        <Select
          style={{ width: '100%' }}
          value={statusValue}
          options={enumOptions(CUSTOMER_STATUS_LABEL_KEYS, t).filter(
            (item) => item.value !== 'MERGED',
          )}
          onChange={setStatusValue}
        />
      </Modal>

      <Modal
        open={Boolean(levelTarget)}
        title={t('cust.changeLevelTitle', { name: levelTarget?.name ?? '' })}
        okText={t('common.save')}
        cancelText={t('common.cancel')}
        confirmLoading={saving}
        onOk={submitLevel}
        onCancel={() => setLevelTarget(null)}
      >
        <Select
          style={{ width: '100%' }}
          value={levelValue}
          options={enumOptions(CUSTOMER_LEVEL_LABEL_KEYS, t, CUSTOMER_LEVEL_VALUES)}
          onChange={setLevelValue}
        />
      </Modal>
    </>
  );
}
