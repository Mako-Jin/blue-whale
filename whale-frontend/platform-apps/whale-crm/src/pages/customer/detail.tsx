// 客户详情：360 概览 + 基本信息 + 联系人 / 地址 / 跟进记录 Tab
import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Checkbox,
  Col,
  Descriptions,
  Form,
  Input,
  Modal,
  Popconfirm,
  Row,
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
import { parseEntityId } from '@bluewhale/whale-common-tools';
import { useNavigate, useParams } from 'react-router-dom';
import {
  createAddress,
  createContact,
  createFollowUp,
  deleteAddress,
  deleteContact,
  getCustomer360,
  getCustomerDetail,
  pageFollowUps,
  updateAddress,
  updateContact,
  type AddressSaveInput,
  type ContactSaveInput,
  type ContactView,
  type Customer360View,
  type CustomerAddressView,
  type CustomerDetailView,
  type CustomerView,
  type FollowUpView,
} from '../../api/crm';
import { hasPermission } from '../../utils/permission';
import { DateTimeInput } from '../../utils/date-input';
import {
  CUSTOMER_LEVEL_LABEL_KEYS,
  CUSTOMER_STATUS_LABEL_KEYS,
  FOLLOW_UP_CHANNEL_LABEL_KEYS,
  POOL_STATUS_LABEL_KEYS,
  enumOptions,
  formatDateTime,
  labelOf,
} from '../../utils/dict';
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
 * 将表单时间转换为后端 LocalDateTime。
 *
 * @param value 用户输入的时间
 * @returns ISO 格式时间
 */
function toIsoDateTime(value?: string): string | undefined {
  const trimmed = value?.trim();
  if (!trimmed) {
    return undefined;
  }
  return trimmed.includes('T') ? trimmed : trimmed.replace(' ', 'T');
}

/** 联系人表单值 */
interface ContactFormValues {
  name: string;
  phone?: string;
  email?: string;
  wechat?: string;
  title?: string;
  decisionRole?: string;
  decisionMaker?: boolean;
  primary?: boolean;
  status?: string;
  confirmedDuplicate?: boolean;
}

/** 地址表单值 */
interface AddressFormValues {
  contactName?: string;
  phone?: string;
  province?: string;
  city?: string;
  district?: string;
  detail: string;
  defaultShipping?: boolean;
  defaultBilling?: boolean;
}

/** 跟进表单值 */
interface FollowUpFormValues {
  channel: string;
  content: string;
  result?: string;
  nextAction?: string;
  nextActionAt?: string;
}

interface ContactModalProps {
  open: boolean;
  customerId: string;
  initial: ContactView | null;
  onCancel: () => void;
  onSaved: () => void;
}

/** 联系人新增 / 编辑弹窗 */
function ContactModal({ open, customerId, initial, onCancel, onSaved }: ContactModalProps) {
  const { t } = useI18n();
  const [form] = Form.useForm<ContactFormValues>();
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) {
      return;
    }
    if (initial) {
      form.setFieldsValue({
        name: initial.name,
        phone: initial.phone ?? undefined,
        email: initial.email ?? undefined,
        wechat: initial.wechat ?? undefined,
        title: initial.title ?? undefined,
        decisionRole: initial.decisionRole ?? undefined,
        decisionMaker: Boolean(initial.decisionMaker),
        primary: Boolean(initial.primary),
        status: initial.status ?? 'ACTIVE',
        confirmedDuplicate: false,
      });
    } else {
      form.resetFields();
      form.setFieldsValue({ status: 'ACTIVE', decisionMaker: false, primary: false });
    }
  }, [open, initial, form]);

  const handleOk = async () => {
    setSaving(true);
    try {
      const values = await form.validateFields();
      const payload: ContactSaveInput = {
        name: values.name,
        phone: values.phone,
        email: values.email,
        wechat: values.wechat,
        title: values.title,
        decisionRole: values.decisionRole,
        decisionMaker: Boolean(values.decisionMaker),
        primary: Boolean(values.primary),
        status: values.status,
        confirmedDuplicate: Boolean(values.confirmedDuplicate),
      };
      if (initial) {
        await updateContact(initial.id, payload);
        message.success(t('custDetail.contactUpdated'));
      } else {
        await createContact(customerId, payload);
        message.success(t('custDetail.contactAdded'));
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
      title={initial ? t('custDetail.editContact') : t('custDetail.newContact')}
      width={640}
      okText={t('common.save')}
      cancelText={t('common.cancel')}
      confirmLoading={saving}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnClose
    >
      <Form form={form} layout="vertical" preserve={false}>
        <Space size={12} style={{ display: 'flex' }}>
          <Form.Item
            name="name"
            label={t('custDetail.contactName')}
            rules={[{ required: true, message: t('custDetail.requiredContactName') }]}
            style={{ flex: 1 }}
          >
            <Input maxLength={64} />
          </Form.Item>
          <Form.Item name="title" label={t('custDetail.jobTitle')} style={{ flex: 1 }}>
            <Input maxLength={64} />
          </Form.Item>
        </Space>
        <Space size={12} style={{ display: 'flex' }}>
          <Form.Item name="phone" label={t('custDetail.mobile')} style={{ flex: 1 }}>
            <Input maxLength={32} />
          </Form.Item>
          <Form.Item name="email" label={t('custDetail.email')} style={{ flex: 1 }}>
            <Input maxLength={128} />
          </Form.Item>
          <Form.Item name="wechat" label={t('custDetail.wechat')} style={{ flex: 1 }}>
            <Input maxLength={64} />
          </Form.Item>
        </Space>
        <Space size={12} style={{ display: 'flex' }}>
          <Form.Item name="decisionRole" label={t('custDetail.decisionRole')} style={{ flex: 1 }}>
            <Input maxLength={64} placeholder={t('custDetail.decisionRoleHint')} />
          </Form.Item>
          <Form.Item name="status" label={t('common.status')} style={{ flex: 1 }}>
            <Input maxLength={32} placeholder="ACTIVE / INACTIVE" />
          </Form.Item>
        </Space>
        <Space size={24}>
          <Form.Item name="decisionMaker" valuePropName="checked" style={{ marginBottom: 8 }}>
            <Checkbox>{t('custDetail.decisionMaker')}</Checkbox>
          </Form.Item>
          <Form.Item name="primary" valuePropName="checked" style={{ marginBottom: 8 }}>
            <Checkbox>{t('custDetail.primaryContact')}</Checkbox>
          </Form.Item>
        </Space>
        <Form.Item name="confirmedDuplicate" valuePropName="checked" style={{ marginBottom: 0 }}>
          <Checkbox>{t('custDetail.dupConfirm')}</Checkbox>
        </Form.Item>
      </Form>
    </Modal>
  );
}

interface AddressModalProps {
  open: boolean;
  customerId: string;
  initial: CustomerAddressView | null;
  onCancel: () => void;
  onSaved: () => void;
}

/** 地址新增 / 编辑弹窗 */
function AddressModal({ open, customerId, initial, onCancel, onSaved }: AddressModalProps) {
  const { t } = useI18n();
  const [form] = Form.useForm<AddressFormValues>();
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) {
      return;
    }
    if (initial) {
      form.setFieldsValue({
        contactName: initial.contactName ?? undefined,
        phone: initial.phone ?? undefined,
        province: initial.province ?? undefined,
        city: initial.city ?? undefined,
        district: initial.district ?? undefined,
        detail: initial.detail ?? '',
        defaultShipping: Boolean(initial.defaultShipping),
        defaultBilling: Boolean(initial.defaultBilling),
      });
    } else {
      form.resetFields();
      form.setFieldsValue({ defaultShipping: false, defaultBilling: false });
    }
  }, [open, initial, form]);

  const handleOk = async () => {
    setSaving(true);
    try {
      const values = await form.validateFields();
      const payload: AddressSaveInput = {
        contactName: values.contactName,
        phone: values.phone,
        province: values.province,
        city: values.city,
        district: values.district,
        detail: values.detail,
        defaultShipping: Boolean(values.defaultShipping),
        defaultBilling: Boolean(values.defaultBilling),
      };
      if (initial) {
        await updateAddress(initial.id, payload);
        message.success(t('custDetail.addressUpdated'));
      } else {
        await createAddress(customerId, payload);
        message.success(t('custDetail.addressAdded'));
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
      title={initial ? t('custDetail.editAddress') : t('custDetail.newAddress')}
      width={640}
      okText={t('common.save')}
      cancelText={t('common.cancel')}
      confirmLoading={saving}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnClose
    >
      <Form form={form} layout="vertical" preserve={false}>
        <Space size={12} style={{ display: 'flex' }}>
          <Form.Item name="contactName" label={t('custDetail.receiver')} style={{ flex: 1 }}>
            <Input maxLength={64} />
          </Form.Item>
          <Form.Item name="phone" label={t('custDetail.phone')} style={{ flex: 1 }}>
            <Input maxLength={32} />
          </Form.Item>
        </Space>
        <Space size={12} style={{ display: 'flex' }}>
          <Form.Item name="province" label={t('cust.province')} style={{ flex: 1 }}>
            <Input maxLength={64} />
          </Form.Item>
          <Form.Item name="city" label={t('cust.city')} style={{ flex: 1 }}>
            <Input maxLength={64} />
          </Form.Item>
          <Form.Item name="district" label={t('cust.region')} style={{ flex: 1 }}>
            <Input maxLength={64} />
          </Form.Item>
        </Space>
        <Form.Item
          name="detail"
          label={t('custDetail.detail')}
          rules={[{ required: true, message: t('custDetail.requiredDetail') }]}
        >
          <Input.TextArea rows={2} maxLength={255} />
        </Form.Item>
        <Space size={24}>
          <Form.Item name="defaultShipping" valuePropName="checked" style={{ marginBottom: 0 }}>
            <Checkbox>{t('custDetail.defaultShipping')}</Checkbox>
          </Form.Item>
          <Form.Item name="defaultBilling" valuePropName="checked" style={{ marginBottom: 0 }}>
            <Checkbox>{t('custDetail.defaultBilling')}</Checkbox>
          </Form.Item>
        </Space>
      </Form>
    </Modal>
  );
}

interface FollowUpModalProps {
  open: boolean;
  customerId: string;
  onCancel: () => void;
  onSaved: () => void;
}

/** 跟进记录新增弹窗（后端 append-only） */
function FollowUpModal({ open, customerId, onCancel, onSaved }: FollowUpModalProps) {
  const { t } = useI18n();
  const [form] = Form.useForm<FollowUpFormValues>();
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      form.resetFields();
    }
  }, [open, form]);

  const handleOk = async () => {
    setSaving(true);
    try {
      const values = await form.validateFields();
      await createFollowUp({
        customerId,
        channel: values.channel,
        content: values.content,
        result: values.result,
        nextAction: values.nextAction,
        nextActionAt: toIsoDateTime(values.nextActionAt),
      });
      message.success(t('custDetail.followAdded'));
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
      title={t('custDetail.newFollowUp')}
      width={640}
      okText={t('common.save')}
      cancelText={t('common.cancel')}
      confirmLoading={saving}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnClose
    >
      <Form form={form} layout="vertical" preserve={false}>
        <Form.Item
          name="channel"
          label={t('custDetail.followChannel')}
          rules={[{ required: true, message: t('custDetail.followChannelRequired') }]}
        >
          <Select
            placeholder={t('custDetail.followChannelRequired')}
            options={enumOptions(FOLLOW_UP_CHANNEL_LABEL_KEYS, t)}
            style={{ width: '100%' }}
          />
        </Form.Item>
        <Form.Item
          name="content"
          label={t('custDetail.followContent')}
          rules={[{ required: true, message: t('custDetail.followContentRequired') }]}
        >
          <Input.TextArea rows={3} maxLength={2000} />
        </Form.Item>
        <Form.Item name="result" label={t('custDetail.followResult')}>
          <Input maxLength={255} />
        </Form.Item>
        <Form.Item name="nextAction" label={t('custDetail.nextAction')}>
          <Input maxLength={255} />
        </Form.Item>
        <Form.Item
          name="nextActionAt"
          label={t('custDetail.nextActionAt')}
          extra={t('custDetail.nextActionAtHint')}
        >
          <DateTimeInput />
        </Form.Item>
      </Form>
    </Modal>
  );
}

export default function CustomerDetail() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const params = useParams<{ id: string }>();
  const customerId = parseEntityId(params.id);

  const [detail, setDetail] = useState<CustomerDetailView | null>(null);
  const [overview, setOverview] = useState<Customer360View | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);

  const [followUps, setFollowUps] = useState<FollowUpView[]>([]);
  const [followTotal, setFollowTotal] = useState(0);
  const [followLoading, setFollowLoading] = useState(false);
  const [followPage, setFollowPage] = useState({ current: 1, size: 10 });
  const [followRefresh, setFollowRefresh] = useState(0);

  const [contactModal, setContactModal] = useState(false);
  const [editingContact, setEditingContact] = useState<ContactView | null>(null);
  const [addressModal, setAddressModal] = useState(false);
  const [editingAddress, setEditingAddress] = useState<CustomerAddressView | null>(null);
  const [followModal, setFollowModal] = useState(false);

  const reload = useCallback(() => setRefreshKey((key) => key + 1), []);

  useEffect(() => {
    if (!customerId) {
      return;
    }
    let cancelled = false;
    setLoading(true);
    getCustomerDetail(customerId)
      .then(async (result) => {
        if (cancelled) {
          return;
        }
        setDetail(result);
        const view360 = await getCustomer360(customerId).catch(() => null);
        if (!cancelled) {
          setOverview(view360);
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
  }, [customerId, refreshKey]);

  useEffect(() => {
    if (!customerId || !hasPermission('sys:crm:follow-up:list')) {
      return;
    }
    let cancelled = false;
    setFollowLoading(true);
    pageFollowUps(customerId, followPage.current, followPage.size)
      .then((result) => {
        if (!cancelled) {
          setFollowUps(result.records);
          setFollowTotal(Number(result.total));
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          message.error(errorText(error));
        }
      })
      .finally(() => {
        if (!cancelled) {
          setFollowLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [customerId, followPage, followRefresh]);

  if (!customerId) {
    return (
      <Card>
        <Alert type="error" message={t('custDetail.invalidId')} showIcon />
      </Card>
    );
  }

  const customer: CustomerView | undefined = detail?.customer;

  const handleDeleteContact = async (row: ContactView) => {
    try {
      await deleteContact(row.id);
      message.success(t('custDetail.contactDeleted'));
      reload();
    } catch (error) {
      message.error(errorText(error));
    }
  };

  const handleDeleteAddress = async (row: CustomerAddressView) => {
    try {
      await deleteAddress(row.id);
      message.success(t('custDetail.addressDeleted'));
      reload();
    } catch (error) {
      message.error(errorText(error));
    }
  };

  const contactColumns: TableProps<ContactView>['columns'] = [
    { title: t('custDetail.contactName'), dataIndex: 'name', width: 120 },
    {
      title: t('custDetail.jobTitle'),
      dataIndex: 'title',
      width: 120,
      render: (value: string | null | undefined) => value ?? '-',
    },
    {
      title: t('custDetail.mobile'),
      dataIndex: 'phone',
      width: 140,
      render: (value: string | null | undefined) => value ?? '-',
    },
    {
      title: t('custDetail.email'),
      dataIndex: 'email',
      width: 200,
      render: (value: string | null | undefined) => value ?? '-',
    },
    {
      title: t('custDetail.decisionRole'),
      dataIndex: 'decisionRole',
      width: 120,
      render: (value: string | null | undefined) => value ?? '-',
    },
    {
      title: t('custDetail.decisionMaker'),
      dataIndex: 'decisionMaker',
      width: 90,
      render: (value: boolean | null | undefined) => (value ? t('common.yes') : t('common.no')),
    },
    {
      title: t('custDetail.primary'),
      dataIndex: 'primary',
      width: 90,
      render: (value: boolean | null | undefined) =>
        value ? <Tag color="blue">{t('custDetail.primary')}</Tag> : '-',
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      width: 90,
      render: (value: string | null | undefined) =>
        value === 'ACTIVE' ? (
          <Tag color="green">{t('dict.customerStatus.ACTIVE')}</Tag>
        ) : (
          <Tag>{t('common.disabled')}</Tag>
        ),
    },
    {
      title: t('common.actions'),
      key: 'actions',
      width: 140,
      render: (_: unknown, row: ContactView) =>
        hasPermission('sys:crm:contact:manage') ? (
          <Space size={4}>
            <Button
              type="link"
              size="small"
              onClick={() => {
                setEditingContact(row);
                setContactModal(true);
              }}
            >
              {t('common.edit')}
            </Button>
            <Popconfirm
              title={t('custDetail.deleteContact')}
              description={t('cust.deleteDesc')}
              okText={t('common.delete')}
              cancelText={t('common.cancel')}
              onConfirm={() => handleDeleteContact(row)}
            >
              <Button type="link" size="small" danger>
                {t('common.delete')}
              </Button>
            </Popconfirm>
          </Space>
        ) : null,
    },
  ];

  const addressColumns: TableProps<CustomerAddressView>['columns'] = [
    {
      title: t('custDetail.receiver'),
      dataIndex: 'contactName',
      width: 120,
      render: (value: string | null | undefined) => value ?? '-',
    },
    {
      title: t('custDetail.phone'),
      dataIndex: 'phone',
      width: 140,
      render: (value: string | null | undefined) => value ?? '-',
    },
    {
      title: t('custDetail.fullAddress'),
      dataIndex: 'fullAddress',
      render: (value: string | null | undefined) => value ?? '-',
    },
    {
      title: t('custDetail.defaultShippingCol'),
      dataIndex: 'defaultShipping',
      width: 90,
      render: (value: boolean | null | undefined) =>
        value ? <Tag color="blue">{t('common.yes')}</Tag> : '-',
    },
    {
      title: t('custDetail.defaultBillingCol'),
      dataIndex: 'defaultBilling',
      width: 90,
      render: (value: boolean | null | undefined) =>
        value ? <Tag color="blue">{t('common.yes')}</Tag> : '-',
    },
    {
      title: t('common.actions'),
      key: 'actions',
      width: 140,
      render: (_: unknown, row: CustomerAddressView) =>
        hasPermission('sys:crm:address:manage') ? (
          <Space size={4}>
            <Button
              type="link"
              size="small"
              onClick={() => {
                setEditingAddress(row);
                setAddressModal(true);
              }}
            >
              {t('common.edit')}
            </Button>
            <Popconfirm
              title={t('custDetail.deleteAddress')}
              description={t('cust.deleteDesc')}
              okText={t('common.delete')}
              cancelText={t('common.cancel')}
              onConfirm={() => handleDeleteAddress(row)}
            >
              <Button type="link" size="small" danger>
                {t('common.delete')}
              </Button>
            </Popconfirm>
          </Space>
        ) : null,
    },
  ];

  const followColumns: TableProps<FollowUpView>['columns'] = [
    {
      title: t('custDetail.followTime'),
      dataIndex: 'createTime',
      width: 160,
      render: (value: string | null | undefined) => formatDateTime(value),
    },
    {
      title: t('custDetail.channel'),
      dataIndex: 'channel',
      width: 100,
      render: (value: string | null | undefined) => labelOf(FOLLOW_UP_CHANNEL_LABEL_KEYS, value, t),
    },
    {
      title: t('custDetail.followContent'),
      dataIndex: 'content',
      render: (value: string | null | undefined) => value ?? '-',
    },
    {
      title: t('custDetail.result'),
      dataIndex: 'result',
      width: 160,
      render: (value: string | null | undefined) => value ?? '-',
    },
    {
      title: t('custDetail.nextStep'),
      dataIndex: 'nextAction',
      width: 160,
      render: (value: string | null | undefined) => value ?? '-',
    },
    {
      title: t('custDetail.nextFollowUp'),
      dataIndex: 'nextActionAt',
      width: 160,
      render: (value: string | null | undefined) => formatDateTime(value),
    },
    {
      title: t('custDetail.follower'),
      dataIndex: 'createdBy',
      width: 90,
      render: (value: number | null | undefined) => value ?? '-',
    },
  ];

  const basicItems = [
    { key: 'customerCode', label: t('cust.code'), children: customer?.customerCode ?? '-' },
    { key: 'name', label: t('cust.name'), children: customer?.name ?? '-' },
    { key: 'shortName', label: t('cust.shortName'), children: customer?.shortName ?? '-' },
    {
      key: 'level',
      label: t('cust.customerLevel'),
      children: labelOf(CUSTOMER_LEVEL_LABEL_KEYS, customer?.level, t),
    },
    {
      key: 'status',
      label: t('cust.customerStatus'),
      children: labelOf(CUSTOMER_STATUS_LABEL_KEYS, customer?.status, t),
    },
    {
      key: 'poolStatus',
      label: t('cust.poolStatusLabel'),
      children: labelOf(POOL_STATUS_LABEL_KEYS, customer?.poolStatus, t),
    },
    {
      key: 'ownerId',
      label: t('common.owner'),
      children: customer?.ownerId ?? t('dict.poolStatus.IN_POOL'),
    },
    { key: 'deptId', label: t('cust.ownerDept'), children: customer?.deptId ?? '-' },
    { key: 'source', label: t('cust.customerSource'), children: customer?.source ?? '-' },
    { key: 'industry', label: t('cust.industryLabel'), children: customer?.industry ?? '-' },
    { key: 'scale', label: t('cust.scale'), children: customer?.scale ?? '-' },
    { key: 'website', label: t('cust.website'), children: customer?.website ?? '-' },
    { key: 'taxNo', label: t('cust.taxNo'), children: customer?.taxNo ?? '-' },
    { key: 'province', label: t('cust.province'), children: customer?.province ?? '-' },
    { key: 'city', label: t('cust.city'), children: customer?.city ?? '-' },
    { key: 'region', label: t('cust.region'), children: customer?.region ?? '-' },
    { key: 'address', label: t('cust.address'), children: customer?.address ?? '-' },
    { key: 'tags', label: t('cust.tags'), children: customer?.tags ?? '-' },
    {
      key: 'lastFollowUpAt',
      label: t('cust.lastFollowUp'),
      children: formatDateTime(customer?.lastFollowUpAt),
    },
    {
      key: 'createTime',
      label: t('common.createTime'),
      children: formatDateTime(customer?.createTime),
    },
    {
      key: 'updateTime',
      label: t('common.updateTime'),
      children: formatDateTime(customer?.updateTime),
    },
  ];

  const overviewTab = (
    <Space direction="vertical" size={16} style={{ display: 'flex' }}>
      <Row gutter={16}>
        <Col span={6}>
          <Card size="small">
            <Statistic title={t('custDetail.statContacts')} value={detail?.contacts.length ?? 0} />
          </Card>
        </Col>
        <Col span={6}>
          <Card size="small">
            <Statistic
              title={t('custDetail.statOppCount')}
              value={overview?.opportunitySummary.totalCount ?? 0}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card size="small">
            <Statistic
              title={t('custDetail.statOppAmount')}
              value={Number(overview?.opportunitySummary.totalAmount ?? 0)}
              precision={2}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card size="small">
            <Statistic
              title={t('cust.lastFollowUp')}
              value={formatDateTime(
                overview?.recentFollowUps[0]?.createTime ?? customer?.lastFollowUpAt,
              )}
            />
          </Card>
        </Col>
      </Row>
      {(overview?.unavailableIntegrations.length ?? 0) > 0 && (
        <Alert
          type="info"
          showIcon
          message={t('custDetail.unavailableIntegrations')}
          description={(overview?.unavailableIntegrations ?? []).join(
            t('custDetail.enumSeparator'),
          )}
        />
      )}
      <Card size="small" title={t('custDetail.profile')}>
        {hasPermission('sys:crm:profile:view') ? (
          <Descriptions
            bordered
            column={2}
            size="small"
            items={[
              {
                key: 'preference',
                label: t('custDetail.preference'),
                children: overview?.profile.preference ?? detail?.profile.preference ?? '-',
              },
              {
                key: 'painPoints',
                label: t('custDetail.painPoints'),
                children: overview?.profile.painPoints ?? detail?.profile.painPoints ?? '-',
              },
              {
                key: 'keyPerson',
                label: t('custDetail.keyPerson'),
                children: overview?.profile.keyPerson ?? detail?.profile.keyPerson ?? '-',
              },
              {
                key: 'sensitiveRemark',
                label: t('custDetail.sensitiveRemark'),
                children:
                  overview?.profile.sensitiveRemark ?? detail?.profile.sensitiveRemark ?? '-',
              },
              {
                key: 'decisionChain',
                label: t('custDetail.decisionChain'),
                children:
                  (overview?.profile.decisionChain ?? detail?.profile.decisionChain ?? [])
                    .map((item) =>
                      item.remark
                        ? t('custDetail.decisionChainItemRemark', {
                            role: item.role ?? '-',
                            influence: item.influence ?? '-',
                            remark: item.remark,
                          })
                        : t('custDetail.decisionChainItem', {
                            role: item.role ?? '-',
                            influence: item.influence ?? '-',
                          }),
                    )
                    .join(t('custDetail.listSeparator')) || '-',
              },
              {
                key: 'version',
                label: t('custDetail.profileVersion'),
                children: overview?.profile.version ?? detail?.profile.version ?? '-',
              },
            ]}
          />
        ) : (
          <Typography.Text type="secondary">{t('custDetail.noProfilePermission')}</Typography.Text>
        )}
      </Card>
      <Card size="small" title={t('cust.lastFollowUp')}>
        {overview?.recentFollowUps.length ? (
          <Space direction="vertical" size={8} style={{ display: 'flex' }}>
            {overview.recentFollowUps.slice(0, 5).map((item) => (
              <Typography.Text key={item.id}>
                {formatDateTime(item.createTime)} ·{' '}
                {labelOf(FOLLOW_UP_CHANNEL_LABEL_KEYS, item.channel, t)} · {item.content ?? '-'}
              </Typography.Text>
            ))}
          </Space>
        ) : (
          <Typography.Text type="secondary">{t('custDetail.noFollowUps')}</Typography.Text>
        )}
      </Card>
    </Space>
  );

  return (
    <Space direction="vertical" size={16} style={{ display: 'flex' }}>
      <Card size="small" loading={loading}>
        <Space style={{ width: '100%', justifyContent: 'space-between' }} wrap>
          <Space>
            <Button onClick={() => navigate('/customer')}>{t('custDetail.backToList')}</Button>
            <Typography.Title level={5} style={{ margin: 0 }}>
              {customer?.name ?? t('custDetail.title')}
            </Typography.Title>
            {customer && (
              <Tag color={customer.status === 'ACTIVE' ? 'green' : 'default'}>
                {labelOf(CUSTOMER_STATUS_LABEL_KEYS, customer.status, t)}
              </Tag>
            )}
            {customer?.level && (
              <Tag color="blue">{labelOf(CUSTOMER_LEVEL_LABEL_KEYS, customer.level, t)}</Tag>
            )}
          </Space>
          <Button onClick={reload}>{t('common.refresh')}</Button>
        </Space>
      </Card>

      <Card size="small">
        <Tabs
          defaultActiveKey="overview"
          items={[
            { key: 'overview', label: t('custDetail.tabOverview'), children: overviewTab },
            {
              key: 'basic',
              label: t('custDetail.tabBasic'),
              children: <Descriptions bordered size="small" column={2} items={basicItems} />,
            },
            {
              key: 'contacts',
              label: t('custDetail.tabContacts', { count: detail?.contacts.length ?? 0 }),
              children: (
                <Space direction="vertical" size={12} style={{ display: 'flex' }}>
                  {hasPermission('sys:crm:contact:manage') && (
                    <Button
                      type="primary"
                      onClick={() => {
                        setEditingContact(null);
                        setContactModal(true);
                      }}
                    >
                      {t('custDetail.newContact')}
                    </Button>
                  )}
                  <Table<ContactView>
                    rowKey="id"
                    size="small"
                    columns={contactColumns}
                    dataSource={detail?.contacts ?? []}
                    pagination={false}
                    scroll={{ x: 1000 }}
                  />
                </Space>
              ),
            },
            {
              key: 'addresses',
              label: t('custDetail.tabAddresses', { count: detail?.addresses.length ?? 0 }),
              children: (
                <Space direction="vertical" size={12} style={{ display: 'flex' }}>
                  {hasPermission('sys:crm:address:manage') && (
                    <Button
                      type="primary"
                      onClick={() => {
                        setEditingAddress(null);
                        setAddressModal(true);
                      }}
                    >
                      {t('custDetail.newAddress')}
                    </Button>
                  )}
                  <Table<CustomerAddressView>
                    rowKey="id"
                    size="small"
                    columns={addressColumns}
                    dataSource={detail?.addresses ?? []}
                    pagination={false}
                    scroll={{ x: 800 }}
                  />
                </Space>
              ),
            },
            {
              key: 'follow-ups',
              label: t('custDetail.tabFollowUps'),
              children: hasPermission('sys:crm:follow-up:list') ? (
                <Space direction="vertical" size={12} style={{ display: 'flex' }}>
                  <Space>
                    <Button onClick={() => setFollowRefresh((key) => key + 1)}>
                      {t('common.refresh')}
                    </Button>
                    {hasPermission('sys:crm:follow-up:create') && (
                      <Button type="primary" onClick={() => setFollowModal(true)}>
                        {t('custDetail.addFollowUp')}
                      </Button>
                    )}
                  </Space>
                  <Table<FollowUpView>
                    rowKey="id"
                    size="small"
                    loading={followLoading}
                    columns={followColumns}
                    dataSource={followUps}
                    scroll={{ x: 1100 }}
                    pagination={{
                      current: followPage.current,
                      pageSize: followPage.size,
                      total: followTotal,
                      showSizeChanger: true,
                      onChange: (current, size) => setFollowPage({ current, size }),
                    }}
                  />
                </Space>
              ) : (
                <Alert type="warning" showIcon message={t('custDetail.noFollowPermission')} />
              ),
            },
          ]}
        />
      </Card>

      <ContactModal
        open={contactModal}
        customerId={customerId}
        initial={editingContact}
        onCancel={() => {
          setContactModal(false);
          setEditingContact(null);
        }}
        onSaved={() => {
          setContactModal(false);
          setEditingContact(null);
          reload();
        }}
      />

      <AddressModal
        open={addressModal}
        customerId={customerId}
        initial={editingAddress}
        onCancel={() => {
          setAddressModal(false);
          setEditingAddress(null);
        }}
        onSaved={() => {
          setAddressModal(false);
          setEditingAddress(null);
          reload();
        }}
      />

      <FollowUpModal
        open={followModal}
        customerId={customerId}
        onCancel={() => setFollowModal(false)}
        onSaved={() => {
          setFollowModal(false);
          setFollowRefresh((key) => key + 1);
        }}
      />
    </Space>
  );
}
