// 线索管理：筛选分页、新建编辑、状态推进、分配、无效、转化与线索动态
import { useCallback, useEffect, useState } from 'react';
import {
  Button,
  Card,
  Checkbox,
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
import type { TableProps } from 'antd';
import {
  addLeadActivity,
  advanceLeadStatus,
  assignLead,
  convertLead,
  createLead,
  invalidateLead,
  pageLeadActivities,
  pageLeads,
  updateLead,
  type LeadActivityView,
  type LeadPageQuery,
  type LeadSaveInput,
  type LeadView,
} from '../../api/crm';
import { hasPermission } from '../../utils/permission';
import { DateInput, DateTimeInput } from '../../utils/date-input';
import {
  FOLLOW_UP_CHANNEL_LABEL_KEYS,
  LEAD_STATUS_COLOR,
  LEAD_STATUS_LABEL_KEYS,
  enumOptions,
  formatDateTime,
  labelOf,
} from '../../utils/dict';
import { useI18n } from '../../i18n';
import { tt } from '../../i18n/t';

/** 筛选条件 */
interface LeadFilterValues {
  keyword?: string;
  status?: string;
  source?: string;
  ownerId?: number | null;
}

/** 新建 / 编辑表单值 */
interface LeadFormValues {
  name: string;
  source?: string;
  industry?: string;
  region?: string;
  contactName?: string;
  contactPhone?: string;
  contactEmail?: string;
  ownerId?: number | null;
  deptId?: number | null;
  remark?: string;
  confirmedDuplicate?: boolean;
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
 * 线索是否已结束（转化 / 无效）。
 *
 * @param status 线索状态
 * @returns 是否不可再操作
 */
function isLeadClosed(status?: string | null): boolean {
  return status === 'CONVERTED' || status === 'INVALID';
}

/**
 * 计算可推进的下一状态。
 *
 * @param status 当前状态
 * @returns 允许推进的状态列表
 */
function nextLeadStatuses(status?: string | null): string[] {
  if (status === 'NEW') {
    return ['CONTACTED'];
  }
  if (status === 'CONTACTED') {
    return ['QUALIFIED'];
  }
  return [];
}

interface LeadFormModalProps {
  open: boolean;
  initial: LeadView | null;
  onCancel: () => void;
  onSaved: () => void;
}

/** 线索新建 / 编辑弹窗 */
function LeadFormModal({ open, initial, onCancel, onSaved }: LeadFormModalProps) {
  const { t } = useI18n();
  const [form] = Form.useForm<LeadFormValues>();
  const [saving, setSaving] = useState(false);
  const canEdit = Boolean(initial) && hasPermission('sys:crm:lead:update');
  const canCreate = !initial && hasPermission('sys:crm:lead:create');
  const sensitiveVisible = hasPermission('sys:crm:sensitive:view');
  const maskedPhone = Boolean(initial?.contactPhone?.includes('****'));
  const maskedEmail = Boolean(initial?.contactEmail?.includes('****'));

  useEffect(() => {
    if (!open) {
      return;
    }
    if (initial) {
      form.setFieldsValue({
        name: initial.name,
        source: initial.source ?? undefined,
        industry: initial.industry ?? undefined,
        region: initial.region ?? undefined,
        contactName: initial.contactName ?? undefined,
        // 无敏感明文权限时不回填脱敏值，留空由后端保持原值
        contactPhone: sensitiveVisible ? (initial.contactPhone ?? undefined) : undefined,
        contactEmail: sensitiveVisible ? (initial.contactEmail ?? undefined) : undefined,
        ownerId: initial.ownerId ?? null,
        deptId: initial.deptId ?? null,
        remark: initial.remark ?? undefined,
        confirmedDuplicate: false,
      });
    } else {
      form.resetFields();
      form.setFieldsValue({ confirmedDuplicate: false });
    }
  }, [open, initial, form, sensitiveVisible]);

  const handleOk = async () => {
    setSaving(true);
    try {
      const values = await form.validateFields();
      const payload: LeadSaveInput = {
        name: values.name,
        source: values.source,
        industry: values.industry,
        region: values.region,
        contactName: values.contactName,
        contactPhone: values.contactPhone,
        contactEmail: values.contactEmail,
        ownerId: values.ownerId ?? null,
        deptId: values.deptId ?? null,
        remark: values.remark,
        confirmedDuplicate: Boolean(values.confirmedDuplicate),
      };
      if (initial) {
        await updateLead(initial.id, payload);
        message.success(t('ld.updated'));
      } else {
        await createLead(payload);
        message.success(t('ld.created'));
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
      title={initial ? t('ld.editTitle', { name: initial.name }) : t('ld.new')}
      width={720}
      confirmLoading={saving}
      okText={t('common.save')}
      cancelText={t('common.cancel')}
      okButtonProps={{ disabled: initial ? !canEdit : !canCreate }}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnClose
    >
      <Form form={form} layout="vertical" preserve={false}>
        <Space size={12} style={{ display: 'flex' }}>
          <Form.Item
            name="name"
            label={t('ld.name')}
            rules={[{ required: true, message: t('ld.requiredName') }]}
            style={{ flex: 1 }}
          >
            <Input placeholder={t('ld.namePlaceholder')} maxLength={100} />
          </Form.Item>
          <Form.Item name="source" label={t('ld.source')} style={{ flex: 1 }}>
            <Input placeholder={t('ld.sourcePlaceholder')} maxLength={50} />
          </Form.Item>
        </Space>
        <Space size={12} style={{ display: 'flex' }}>
          <Form.Item name="industry" label={t('ld.industry')} style={{ flex: 1 }}>
            <Input maxLength={50} />
          </Form.Item>
          <Form.Item name="region" label={t('ld.region')} style={{ flex: 1 }}>
            <Input maxLength={50} />
          </Form.Item>
        </Space>
        <Space size={12} style={{ display: 'flex' }}>
          <Form.Item name="contactName" label={t('ld.contact')} style={{ flex: 1 }}>
            <Input maxLength={50} />
          </Form.Item>
          <Form.Item
            name="contactPhone"
            label={t('ld.phone')}
            style={{ flex: 1 }}
            extra={
              maskedPhone ? t('ld.maskedTip', { value: initial?.contactPhone ?? '-' }) : undefined
            }
          >
            <Input maxLength={30} />
          </Form.Item>
          <Form.Item
            name="contactEmail"
            label={t('ld.email')}
            style={{ flex: 1 }}
            extra={
              maskedEmail ? t('ld.maskedTip', { value: initial?.contactEmail ?? '-' }) : undefined
            }
          >
            <Input maxLength={100} />
          </Form.Item>
        </Space>
        <Space size={12} style={{ display: 'flex' }}>
          <Form.Item name="ownerId" label={t('common.employeeId')} style={{ flex: 1 }}>
            <InputNumber min={1} precision={0} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="deptId" label={t('common.deptId')} style={{ flex: 1 }}>
            <InputNumber min={1} precision={0} style={{ width: '100%' }} />
          </Form.Item>
        </Space>
        <Form.Item name="remark" label={t('common.remark')}>
          <Input.TextArea rows={3} maxLength={500} showCount />
        </Form.Item>
        <Form.Item name="confirmedDuplicate" valuePropName="checked">
          <Checkbox>{t('ld.duplicateConfirm')}</Checkbox>
        </Form.Item>
      </Form>
    </Modal>
  );
}

interface LeadStatusModalProps {
  lead: LeadView | null;
  onCancel: () => void;
  onSaved: () => void;
}

/** 线索状态推进弹窗 */
function LeadStatusModal({ lead, onCancel, onSaved }: LeadStatusModalProps) {
  const { t } = useI18n();
  const [form] = Form.useForm<{ status: string }>();
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (lead) {
      const options = nextLeadStatuses(lead.status);
      form.setFieldsValue({ status: options[0] });
    }
  }, [lead, form]);

  const handleOk = async () => {
    if (!lead) {
      return;
    }
    setSaving(true);
    try {
      const values = await form.validateFields();
      await advanceLeadStatus(lead.id, values.status);
      message.success(t('ld.statusUpdated'));
      onSaved();
    } catch (error) {
      message.error(errorText(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={Boolean(lead)}
      title={lead ? t('ld.statusTitle', { name: lead.name }) : t('ld.statusTitlePlain')}
      confirmLoading={saving}
      okText={t('ld.confirmAdvance')}
      cancelText={t('common.cancel')}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnClose
    >
      <Form form={form} layout="vertical" preserve={false}>
        <Form.Item
          name="status"
          label={t('ld.targetStatus')}
          rules={[{ required: true, message: t('ld.requiredTargetStatus') }]}
        >
          <Select
            options={nextLeadStatuses(lead?.status).map((value) => ({
              value,
              label: labelOf(LEAD_STATUS_LABEL_KEYS, value, t),
            }))}
          />
        </Form.Item>
      </Form>
    </Modal>
  );
}

interface LeadAssignModalProps {
  lead: LeadView | null;
  onCancel: () => void;
  onSaved: () => void;
}

/** 线索分配弹窗 */
function LeadAssignModal({ lead, onCancel, onSaved }: LeadAssignModalProps) {
  const { t } = useI18n();
  const [form] = Form.useForm<{ ownerId: number; deptId?: number | null }>();
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (lead) {
      form.resetFields();
    }
  }, [lead, form]);

  const handleOk = async () => {
    if (!lead) {
      return;
    }
    setSaving(true);
    try {
      const values = await form.validateFields();
      await assignLead(lead.id, {
        ownerId: values.ownerId,
        deptId: values.deptId ?? null,
      });
      message.success(t('ld.assigned'));
      onSaved();
    } catch (error) {
      message.error(errorText(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={Boolean(lead)}
      title={lead ? t('ld.assignTitle', { name: lead.name }) : t('ld.assignTitlePlain')}
      confirmLoading={saving}
      okText={t('ld.confirmAssign')}
      cancelText={t('common.cancel')}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnClose
    >
      <Form form={form} layout="vertical" preserve={false}>
        <Form.Item
          name="ownerId"
          label={t('common.employeeId')}
          rules={[{ required: true, message: t('ld.requiredOwnerId') }]}
        >
          <InputNumber min={1} precision={0} style={{ width: '100%' }} />
        </Form.Item>
        <Form.Item name="deptId" label={t('common.deptId')}>
          <InputNumber min={1} precision={0} style={{ width: '100%' }} />
        </Form.Item>
      </Form>
    </Modal>
  );
}

interface LeadInvalidModalProps {
  lead: LeadView | null;
  onCancel: () => void;
  onSaved: () => void;
}

/** 线索标记无效弹窗 */
function LeadInvalidModal({ lead, onCancel, onSaved }: LeadInvalidModalProps) {
  const { t } = useI18n();
  const [form] = Form.useForm<{ reason: string }>();
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (lead) {
      form.resetFields();
    }
  }, [lead, form]);

  const handleOk = async () => {
    if (!lead) {
      return;
    }
    setSaving(true);
    try {
      const values = await form.validateFields();
      await invalidateLead(lead.id, values.reason);
      message.success(t('ld.markedInvalid'));
      onSaved();
    } catch (error) {
      message.error(errorText(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={Boolean(lead)}
      title={lead ? t('ld.invalidTitle', { name: lead.name }) : t('ld.invalidTitlePlain')}
      confirmLoading={saving}
      okText={t('ld.confirmInvalid')}
      cancelText={t('common.cancel')}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnClose
    >
      <Form form={form} layout="vertical" preserve={false}>
        <Form.Item
          name="reason"
          label={t('ld.invalidReason')}
          rules={[{ required: true, message: t('ld.requiredInvalidReason') }]}
        >
          <Input.TextArea rows={3} maxLength={200} showCount />
        </Form.Item>
      </Form>
    </Modal>
  );
}

/** 线索转化表单值 */
interface LeadConvertFormValues {
  customerId?: number | null;
  opportunityName?: string;
  amount?: number | null;
  expectedCloseDate?: string;
}

interface LeadConvertModalProps {
  lead: LeadView | null;
  onCancel: () => void;
  onSaved: () => void;
}

/** 线索转化弹窗 */
function LeadConvertModal({ lead, onCancel, onSaved }: LeadConvertModalProps) {
  const { t } = useI18n();
  const [form] = Form.useForm<LeadConvertFormValues>();
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (lead) {
      form.resetFields();
      form.setFieldsValue({ opportunityName: lead.name });
    }
  }, [lead, form]);

  const handleOk = async () => {
    if (!lead) {
      return;
    }
    setSaving(true);
    try {
      const values = await form.validateFields();
      const result = await convertLead(lead.id, {
        customerId: values.customerId ?? null,
        opportunityName: values.opportunityName,
        amount: values.amount ?? null,
        expectedCloseDate: values.expectedCloseDate || undefined,
      });
      if (result.alreadyConverted) {
        message.info(t('ld.alreadyConverted'));
      } else {
        message.success(
          t('ld.converted', {
            customerId: result.customerId ?? '-',
            opportunityId: result.opportunityId ?? '-',
          }),
        );
      }
      onSaved();
    } catch (error) {
      message.error(errorText(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={Boolean(lead)}
      title={lead ? t('ld.convertTitle', { name: lead.name }) : t('ld.convertTitlePlain')}
      width={640}
      confirmLoading={saving}
      okText={t('ld.confirmConvert')}
      cancelText={t('common.cancel')}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnClose
    >
      <Form form={form} layout="vertical" preserve={false}>
        <Form.Item name="customerId" label={t('ld.existingCustomerId')} extra={t('ld.convertHint')}>
          <InputNumber min={1} precision={0} style={{ width: '100%' }} />
        </Form.Item>
        <Form.Item name="opportunityName" label={t('ld.opportunityName')}>
          <Input maxLength={100} placeholder={t('ld.opportunityNamePlaceholder')} />
        </Form.Item>
        <Space size={12} style={{ display: 'flex' }}>
          <Form.Item name="amount" label={t('ld.amount')} style={{ flex: 1 }}>
            <InputNumber min={0} precision={2} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="expectedCloseDate" label={t('ld.expectedCloseDate')} style={{ flex: 1 }}>
            <DateInput />
          </Form.Item>
        </Space>
      </Form>
    </Modal>
  );
}

/** 线索活动表单值 */
interface LeadActivityFormValues {
  channel: string;
  content: string;
  result?: string;
  nextActionAt?: string;
}

interface LeadActivityDrawerProps {
  lead: LeadView | null;
  onClose: () => void;
  onChanged: () => void;
}

/** 线索动态抽屉（活动列表 + 追加活动） */
function LeadActivityDrawer({ lead, onClose, onChanged }: LeadActivityDrawerProps) {
  const { t } = useI18n();
  const [form] = Form.useForm<LeadActivityFormValues>();
  const [rows, setRows] = useState<LeadActivityView[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [size, setSize] = useState(10);
  const [loading, setLoading] = useState(false);
  const [adding, setAdding] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const canUpdate = hasPermission('sys:crm:lead:update');

  const loadActivities = useCallback(async () => {
    if (!lead) {
      return;
    }
    setLoading(true);
    try {
      const result = await pageLeadActivities(lead.id, current, size);
      setRows(result.records);
      setTotal(Number(result.total));
    } catch (error) {
      message.error(errorText(error));
    } finally {
      setLoading(false);
    }
  }, [lead, current, size]);

  useEffect(() => {
    void loadActivities();
  }, [loadActivities]);

  const handleAdd = async () => {
    if (!lead) {
      return;
    }
    setAdding(true);
    try {
      const values = await form.validateFields();
      await addLeadActivity(lead.id, {
        channel: values.channel,
        content: values.content,
        result: values.result,
        nextActionAt: values.nextActionAt || undefined,
      });
      message.success(t('ld.activityRecorded'));
      setAddOpen(false);
      form.resetFields();
      await loadActivities();
      onChanged();
    } catch (error) {
      message.error(errorText(error));
    } finally {
      setAdding(false);
    }
  };

  const columns: TableProps<LeadActivityView>['columns'] = [
    {
      title: t('ld.channel'),
      dataIndex: 'channel',
      width: 100,
      render: (value?: string | null) => labelOf(FOLLOW_UP_CHANNEL_LABEL_KEYS, value, t),
    },
    { title: t('ld.content'), dataIndex: 'content', ellipsis: true },
    {
      title: t('ld.result'),
      dataIndex: 'result',
      width: 160,
      ellipsis: true,
      render: (value?: string | null) => value || '-',
    },
    {
      title: t('ld.nextAction'),
      dataIndex: 'nextActionAt',
      width: 170,
      render: (value?: string | null) => formatDateTime(value),
    },
    {
      title: t('ld.operator'),
      dataIndex: 'createdBy',
      width: 110,
      render: (value?: number | null) => value ?? '-',
    },
    {
      title: t('ld.recordTime'),
      dataIndex: 'createTime',
      width: 170,
      render: (value?: string | null) => formatDateTime(value),
    },
  ];

  return (
    <Drawer
      open={Boolean(lead)}
      title={lead ? t('ld.activityTitle', { name: lead.name }) : t('ld.activityTitlePlain')}
      width={900}
      onClose={onClose}
      extra={
        canUpdate ? (
          <Button type="primary" onClick={() => setAddOpen(true)}>
            {t('ld.logActivity')}
          </Button>
        ) : null
      }
    >
      <Table<LeadActivityView>
        rowKey="id"
        size="small"
        loading={loading}
        columns={columns}
        dataSource={rows}
        pagination={{
          current,
          pageSize: size,
          total,
          showSizeChanger: true,
          showTotal: (count) => t('common.total', { count }),
          onChange: (nextCurrent, nextSize) => {
            setCurrent(nextCurrent);
            setSize(nextSize);
          },
        }}
      />
      <Modal
        open={addOpen}
        title={t('ld.logLeadActivity')}
        confirmLoading={adding}
        okText={t('common.save')}
        cancelText={t('common.cancel')}
        onOk={handleAdd}
        onCancel={() => {
          setAddOpen(false);
          form.resetFields();
        }}
        destroyOnClose
      >
        <Form form={form} layout="vertical" preserve={false}>
          <Form.Item
            name="channel"
            label={t('ld.followChannel')}
            rules={[{ required: true, message: t('ld.requiredChannel') }]}
          >
            <Select
              options={enumOptions(FOLLOW_UP_CHANNEL_LABEL_KEYS, t)}
              placeholder={t('common.pleaseSelect')}
            />
          </Form.Item>
          <Form.Item
            name="content"
            label={t('ld.followContent')}
            rules={[{ required: true, message: t('ld.requiredContent') }]}
          >
            <Input.TextArea rows={3} maxLength={500} showCount />
          </Form.Item>
          <Form.Item name="result" label={t('ld.followResult')}>
            <Input maxLength={200} />
          </Form.Item>
          <Form.Item name="nextActionAt" label={t('ld.nextActionAt')}>
            <DateTimeInput />
          </Form.Item>
        </Form>
      </Modal>
    </Drawer>
  );
}

/** 线索管理页 */
export default function LeadList() {
  const { t } = useI18n();
  const [form] = Form.useForm<LeadFilterValues>();
  const [rows, setRows] = useState<LeadView[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState<LeadPageQuery>({});
  const [page, setPage] = useState({ current: 1, size: 10 });
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<LeadView | null>(null);
  const [statusLead, setStatusLead] = useState<LeadView | null>(null);
  const [assignTarget, setAssignTarget] = useState<LeadView | null>(null);
  const [invalidTarget, setInvalidTarget] = useState<LeadView | null>(null);
  const [convertTarget, setConvertTarget] = useState<LeadView | null>(null);
  const [activityLead, setActivityLead] = useState<LeadView | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const result = await pageLeads({ ...filters, current: page.current, size: page.size });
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

  const handleSearch = (values: LeadFilterValues) => {
    setFilters({
      keyword: values.keyword || undefined,
      status: values.status || undefined,
      source: values.source || undefined,
      ownerId: values.ownerId ?? null,
    });
    setPage((prev) => ({ ...prev, current: 1 }));
  };

  const handleReset = () => {
    form.resetFields();
    setFilters({});
    setPage((prev) => ({ ...prev, current: 1 }));
  };

  const columns: TableProps<LeadView>['columns'] = [
    {
      title: t('ld.code'),
      dataIndex: 'leadNo',
      width: 160,
      render: (value?: string | null) => value || '-',
    },
    { title: t('ld.name'), dataIndex: 'name', width: 180, ellipsis: true },
    {
      title: t('ld.contact'),
      dataIndex: 'contactName',
      width: 100,
      render: (value?: string | null) => value || '-',
    },
    {
      title: t('ld.phone'),
      dataIndex: 'contactPhone',
      width: 140,
      render: (value?: string | null) => value || '-',
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      width: 100,
      render: (value?: string | null) => (
        <Tag color={LEAD_STATUS_COLOR[value ?? '']}>
          {labelOf(LEAD_STATUS_LABEL_KEYS, value, t)}
        </Tag>
      ),
    },
    {
      title: t('ld.source'),
      dataIndex: 'source',
      width: 100,
      render: (value?: string | null) => value || '-',
    },
    {
      title: t('ld.industry'),
      dataIndex: 'industry',
      width: 100,
      render: (value?: string | null) => value || '-',
    },
    {
      title: t('common.owner'),
      dataIndex: 'ownerId',
      width: 100,
      render: (value?: number | null) => value ?? '-',
    },
    {
      title: t('ld.convertedCustomer'),
      dataIndex: 'customerId',
      width: 110,
      render: (value?: number | null) => value ?? '-',
    },
    {
      title: t('ld.convertedOpportunity'),
      dataIndex: 'opportunityId',
      width: 110,
      render: (value?: number | null) => value ?? '-',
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
      width: 280,
      render: (_, row) => {
        const closed = isLeadClosed(row.status);
        const statuses = nextLeadStatuses(row.status);
        return (
          <Space size={0} wrap>
            {hasPermission('sys:crm:lead:update') && !closed && (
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
            {hasPermission('sys:crm:lead:update') && statuses.length > 0 && (
              <Button size="small" type="link" onClick={() => setStatusLead(row)}>
                {t('common.status')}
              </Button>
            )}
            {hasPermission('sys:crm:lead:assign') && !closed && (
              <Button size="small" type="link" onClick={() => setAssignTarget(row)}>
                {t('ld.assign')}
              </Button>
            )}
            {hasPermission('sys:crm:lead:invalid') && !closed && (
              <Button size="small" type="link" danger onClick={() => setInvalidTarget(row)}>
                {t('ld.invalid')}
              </Button>
            )}
            {hasPermission('sys:crm:lead:convert') && !closed && (
              <Button size="small" type="link" onClick={() => setConvertTarget(row)}>
                {t('ld.convert')}
              </Button>
            )}
            <Button size="small" type="link" onClick={() => setActivityLead(row)}>
              {t('ld.activity')}
            </Button>
          </Space>
        );
      },
    },
  ];

  return (
    <Card
      title={t('ld.title')}
      extra={
        hasPermission('sys:crm:lead:create') ? (
          <Button
            type="primary"
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            {t('ld.new')}
          </Button>
        ) : null
      }
    >
      <Form
        form={form}
        layout="inline"
        onFinish={handleSearch}
        style={{ marginBottom: 16, rowGap: 12 }}
      >
        <Form.Item name="keyword">
          <Input placeholder={t('ld.keywordPlaceholder')} allowClear style={{ width: 200 }} />
        </Form.Item>
        <Form.Item name="status">
          <Select
            placeholder={t('ld.statusPlaceholder')}
            allowClear
            style={{ width: 130 }}
            options={enumOptions(LEAD_STATUS_LABEL_KEYS, t)}
          />
        </Form.Item>
        <Form.Item name="source">
          <Input placeholder={t('ld.source')} allowClear style={{ width: 130 }} />
        </Form.Item>
        <Form.Item name="ownerId">
          <InputNumber
            min={1}
            precision={0}
            placeholder={t('common.employeeId')}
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
      <Table<LeadView>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={rows}
        scroll={{ x: 1600 }}
        pagination={{
          current: page.current,
          pageSize: page.size,
          total,
          showSizeChanger: true,
          showTotal: (count) => t('common.total', { count }),
          onChange: (current, size) => setPage({ current, size }),
        }}
      />

      <LeadFormModal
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
      <LeadStatusModal
        lead={statusLead}
        onCancel={() => setStatusLead(null)}
        onSaved={() => {
          setStatusLead(null);
          void loadData();
        }}
      />
      <LeadAssignModal
        lead={assignTarget}
        onCancel={() => setAssignTarget(null)}
        onSaved={() => {
          setAssignTarget(null);
          void loadData();
        }}
      />
      <LeadInvalidModal
        lead={invalidTarget}
        onCancel={() => setInvalidTarget(null)}
        onSaved={() => {
          setInvalidTarget(null);
          void loadData();
        }}
      />
      <LeadConvertModal
        lead={convertTarget}
        onCancel={() => setConvertTarget(null)}
        onSaved={() => {
          setConvertTarget(null);
          void loadData();
        }}
      />
      <LeadActivityDrawer
        key={activityLead?.id ?? 'none'}
        lead={activityLead}
        onClose={() => setActivityLead(null)}
        onChanged={() => void loadData()}
      />
      <Typography.Text type="secondary" style={{ display: 'block', marginTop: 12 }}>
        {t('ld.footnote')}
      </Typography.Text>
    </Card>
  );
}
