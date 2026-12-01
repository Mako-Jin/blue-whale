// OA 采购申请页：申请编辑（明细）、撤销、删除与 ERP 采购订单重试推送
import { useCallback, useEffect, useState } from 'react';
import {
  App,
  Button,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
} from 'antd';
import type { TableProps } from 'antd';
import dayjs from 'dayjs';
import type { Dayjs } from 'dayjs';
import {
  createPurchase,
  deletePurchase,
  pagePurchases,
  retryPurchasePush,
  updatePurchase,
  updatePurchaseStatus,
  type OaAdministrativeStatus,
  type OaPurchaseInput,
  type OaPurchasePushStatus,
  type OaPurchaseRequest,
} from '../../api/administrative';
import { getCurrentUser } from '../../api/client';
import { hasPermission } from '../../utils/permission';
import { useI18n } from '../../i18n';
import { tt } from '../../i18n/t';
import type { MessageKey } from '../../i18n/messages';

/** 审批状态文案 */
const STATUS_META: Record<OaAdministrativeStatus, { labelKey: MessageKey; color: string }> = {
  PENDING: { labelKey: 'dict.status.PENDING', color: 'processing' },
  APPROVED: { labelKey: 'dict.status.APPROVED', color: 'success' },
  REJECTED: { labelKey: 'dict.status.REJECTED', color: 'error' },
  CANCELLED: { labelKey: 'dict.status.CANCELLED', color: 'default' },
};

/** ERP 推送状态文案 */
const PUSH_META: Record<OaPurchasePushStatus, { labelKey: MessageKey; color: string }> = {
  NONE: { labelKey: 'dict.push.NONE', color: 'default' },
  PENDING: { labelKey: 'dict.push.PENDING', color: 'processing' },
  SENT: { labelKey: 'dict.push.PUSHED', color: 'success' },
  FAILED: { labelKey: 'dict.push.FAILED', color: 'error' },
};

/** 采购单表单值 */
interface PurchaseFormValues {
  applicant: string;
  applicantId?: number;
  deptId?: number;
  reason: string;
  expectedDate?: Dayjs;
  supplierId?: number;
  warehouseId?: number;
  currency?: string;
  remark?: string;
  items: {
    itemCode: string;
    itemName?: string;
    quantity: number;
    unitPrice: number;
    supplierAdvice?: string;
  }[];
}

export default function PurchaseAdminPage() {
  const { message } = App.useApp();
  const { t } = useI18n();
  const user = getCurrentUser();
  const [data, setData] = useState<OaPurchaseRequest[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [keyword, setKeyword] = useState('');
  const [status, setStatus] = useState<OaAdministrativeStatus | ''>('');
  const [pushStatus, setPushStatus] = useState<OaPurchasePushStatus | ''>('');
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<OaPurchaseRequest | null>(null);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm<PurchaseFormValues>();

  const canAdd = hasPermission('sys:oa:purchase:add');
  const canEdit = hasPermission('sys:oa:purchase:edit');
  const canDelete = hasPermission('sys:oa:purchase:delete');
  const canPush = hasPermission('sys:oa:purchase:push');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pagePurchases({
        current,
        size: 10,
        keyword: keyword.trim() || undefined,
        status,
        erpPushStatus: pushStatus,
      });
      setData(page.records);
      setTotal(page.total);
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('admin.purchase.queryFailed'));
      setData([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [current, keyword, status, pushStatus, message]);

  useEffect(() => {
    void load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({
      applicant: user?.nickname ?? user?.username ?? '',
      applicantId: typeof user?.userId === 'number' ? user.userId : undefined,
      currency: 'CNY',
      items: [{ itemCode: '', quantity: 1, unitPrice: 0 }],
    });
    setModalOpen(true);
  };

  const openEdit = (record: OaPurchaseRequest) => {
    setEditing(record);
    form.resetFields();
    form.setFieldsValue({
      applicant: record.applicant,
      applicantId: record.applicantId,
      deptId: record.deptId,
      reason: record.reason,
      expectedDate: record.expectedDate ? dayjs(record.expectedDate) : undefined,
      supplierId: record.supplierId,
      warehouseId: record.warehouseId,
      currency: record.currency,
      remark: record.remark,
      items: (record.items ?? []).map((item) => ({
        itemCode: item.itemCode,
        itemName: item.itemName,
        quantity: Number(item.quantity),
        unitPrice: Number(item.unitPrice),
        supplierAdvice: item.supplierAdvice,
      })),
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    const values = await form.validateFields();
    const payload: OaPurchaseInput = {
      applicant: values.applicant.trim(),
      applicantId: values.applicantId,
      deptId: values.deptId,
      reason: values.reason.trim(),
      expectedDate: values.expectedDate?.format('YYYY-MM-DD'),
      supplierId: values.supplierId,
      warehouseId: values.warehouseId,
      currency: values.currency?.trim() || 'CNY',
      remark: values.remark?.trim() || undefined,
      items: values.items.map((item) => ({
        itemCode: item.itemCode.trim(),
        itemName: item.itemName?.trim() || undefined,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        supplierAdvice: item.supplierAdvice?.trim() || undefined,
      })),
    };
    setSaving(true);
    try {
      if (editing) {
        await updatePurchase(editing.id, payload);
        message.success(t('admin.purchase.updated'));
      } else {
        await createPurchase(payload);
        message.success(t('admin.purchase.created'));
      }
      setModalOpen(false);
      await load();
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('admin.purchase.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = async (record: OaPurchaseRequest) => {
    try {
      await updatePurchaseStatus(record.id, 'CANCELLED');
      message.success(t('admin.purchase.cancelled'));
      await load();
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('admin.purchase.cancelFailed'));
    }
  };

  const handleDelete = async (record: OaPurchaseRequest) => {
    try {
      await deletePurchase(record.id);
      message.success(t('admin.purchase.deleted'));
      await load();
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('admin.purchase.deleteFailed'));
    }
  };

  const handlePush = async (record: OaPurchaseRequest) => {
    try {
      await retryPurchasePush(record.id);
      message.success(t('admin.purchase.pushSuccess'));
      await load();
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('admin.purchase.pushFailed'));
    }
  };

  const columns: TableProps<OaPurchaseRequest>['columns'] = [
    { title: t('admin.purchase.code'), dataIndex: 'code', key: 'code', width: 170 },
    { title: t('common.applicant'), dataIndex: 'applicant', key: 'applicant', width: 110 },
    { title: t('admin.purchase.reason'), dataIndex: 'reason', key: 'reason', ellipsis: true },
    {
      title: t('admin.purchase.expectedDate'),
      dataIndex: 'expectedDate',
      key: 'expectedDate',
      width: 120,
      render: (value?: string) => value ?? '-',
    },
    {
      title: t('admin.purchase.total'),
      dataIndex: 'totalAmount',
      key: 'totalAmount',
      width: 120,
      align: 'right',
      render: (value?: number) => Number(value ?? 0).toFixed(2),
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (value: OaAdministrativeStatus) => {
        const meta = STATUS_META[value] ?? { labelKey: value as MessageKey, color: 'default' };
        return <Tag color={meta.color}>{t(meta.labelKey)}</Tag>;
      },
    },
    {
      title: t('admin.purchase.erpPush'),
      dataIndex: 'erpPushStatus',
      key: 'erpPushStatus',
      width: 110,
      render: (value: OaPurchasePushStatus) => {
        const meta = PUSH_META[value] ?? { labelKey: value as MessageKey, color: 'default' };
        return <Tag color={meta.color}>{t(meta.labelKey)}</Tag>;
      },
    },
    { title: t('admin.purchase.erpPoNo'), dataIndex: 'erpPoNo', key: 'erpPoNo', width: 170 },
    {
      title: t('common.actions'),
      key: 'action',
      width: 230,
      render: (_value, record) => (
        <Space size={4}>
          {record.status === 'PENDING' && canEdit ? (
            <Button type="link" size="small" onClick={() => openEdit(record)}>
              {t('common.edit')}
            </Button>
          ) : null}
          {record.status === 'PENDING' && canEdit ? (
            <Popconfirm
              title={t('admin.purchase.confirmCancel')}
              onConfirm={() => void handleCancel(record)}
            >
              <Button type="link" size="small">
                {t('admin.purchase.cancel')}
              </Button>
            </Popconfirm>
          ) : null}
          {record.status === 'PENDING' && canDelete ? (
            <Popconfirm
              title={t('admin.purchase.confirmDelete')}
              onConfirm={() => void handleDelete(record)}
            >
              <Button type="link" size="small" danger>
                {t('common.delete')}
              </Button>
            </Popconfirm>
          ) : null}
          {record.status === 'APPROVED' && record.erpPushStatus !== 'SENT' && canPush ? (
            <Button type="link" size="small" onClick={() => void handlePush(record)}>
              {t('admin.purchase.retryPush')}
            </Button>
          ) : null}
        </Space>
      ),
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Input
          allowClear
          placeholder={t('admin.keywordPlaceholder')}
          style={{ width: 200 }}
          value={keyword}
          onChange={(event) => {
            setKeyword(event.target.value);
            setCurrent(1);
          }}
        />
        <Select
          allowClear
          placeholder={t('common.status')}
          style={{ width: 130 }}
          value={status || undefined}
          options={Object.entries(STATUS_META).map(([value, meta]) => ({
            label: t(meta.labelKey),
            value,
          }))}
          onChange={(value) => {
            setStatus((value as OaAdministrativeStatus) ?? '');
            setCurrent(1);
          }}
        />
        <Select
          allowClear
          placeholder={t('admin.purchase.erpPush')}
          style={{ width: 130 }}
          value={pushStatus || undefined}
          options={Object.entries(PUSH_META).map(([value, meta]) => ({
            label: t(meta.labelKey),
            value,
          }))}
          onChange={(value) => {
            setPushStatus((value as OaPurchasePushStatus) ?? '');
            setCurrent(1);
          }}
        />
        {canAdd ? (
          <Button type="primary" onClick={openCreate}>
            {t('admin.purchase.createTitle')}
          </Button>
        ) : null}
        <Button onClick={() => void load()}>{t('common.refresh')}</Button>
      </Space>
      <Table<OaPurchaseRequest>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={data}
        scroll={{ x: 1400 }}
        pagination={{
          current,
          pageSize: 10,
          total,
          onChange: (page) => setCurrent(page),
        }}
      />
      <Modal
        open={modalOpen}
        title={editing ? t('admin.purchase.editTitle') : t('admin.purchase.createTitle')}
        width={900}
        onOk={() => void handleSave()}
        confirmLoading={saving}
        onCancel={() => setModalOpen(false)}
        destroyOnClose
      >
        <Form form={form} layout="vertical">
          <Space size="middle" style={{ display: 'flex' }}>
            <Form.Item
              name="applicant"
              label={t('common.applicant')}
              rules={[{ required: true, message: t('admin.applicantRequired') }]}
              style={{ flex: 1 }}
            >
              <Input maxLength={64} />
            </Form.Item>
            <Form.Item name="applicantId" label={t('admin.applicantId')} style={{ flex: 1 }}>
              <InputNumber style={{ width: '100%' }} min={1} precision={0} />
            </Form.Item>
            <Form.Item name="deptId" label={t('admin.deptId')} style={{ flex: 1 }}>
              <InputNumber style={{ width: '100%' }} min={1} precision={0} />
            </Form.Item>
          </Space>
          <Form.Item
            name="reason"
            label={t('admin.purchase.reason')}
            rules={[{ required: true, message: t('admin.purchase.reasonRequired') }]}
          >
            <Input.TextArea rows={2} maxLength={512} showCount />
          </Form.Item>
          <Space size="middle" style={{ display: 'flex' }}>
            <Form.Item
              name="expectedDate"
              label={t('admin.purchase.expectedDateLabel')}
              style={{ flex: 1 }}
            >
              <DatePicker style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item
              name="supplierId"
              label={t('admin.purchase.supplierId')}
              style={{ flex: 1 }}
              tooltip={t('admin.purchase.erpRequiredTip')}
            >
              <InputNumber style={{ width: '100%' }} min={1} precision={0} />
            </Form.Item>
            <Form.Item
              name="warehouseId"
              label={t('admin.purchase.warehouseId')}
              style={{ flex: 1 }}
              tooltip={t('admin.purchase.erpRequiredTip')}
            >
              <InputNumber style={{ width: '100%' }} min={1} precision={0} />
            </Form.Item>
            <Form.Item name="currency" label={t('admin.purchase.currency')} style={{ flex: 1 }}>
              <Input maxLength={8} />
            </Form.Item>
          </Space>
          <Form.List name="items">
            {(fields, { add, remove }) => (
              <Space direction="vertical" size="small" style={{ width: '100%' }}>
                <Space>
                  <span>{t('admin.purchase.itemsTitle')}</span>
                  <Button
                    size="small"
                    onClick={() => add({ itemCode: '', quantity: 1, unitPrice: 0 })}
                  >
                    {t('admin.purchase.addItem')}
                  </Button>
                </Space>
                {fields.map((field) => (
                  <Space key={field.key} size="small" align="baseline" wrap>
                    <Form.Item
                      name={[field.name, 'itemCode']}
                      rules={[{ required: true, message: t('admin.purchase.itemCodeRequired') }]}
                    >
                      <Input
                        style={{ width: 160 }}
                        placeholder={t('admin.purchase.itemCode')}
                        maxLength={64}
                      />
                    </Form.Item>
                    <Form.Item name={[field.name, 'itemName']}>
                      <Input
                        style={{ width: 200 }}
                        placeholder={t('admin.purchase.itemName')}
                        maxLength={128}
                      />
                    </Form.Item>
                    <Form.Item
                      name={[field.name, 'quantity']}
                      rules={[{ required: true, message: t('admin.purchase.quantityRequired') }]}
                    >
                      <InputNumber
                        style={{ width: 110 }}
                        min={0.001}
                        precision={3}
                        placeholder={t('admin.purchase.quantity')}
                      />
                    </Form.Item>
                    <Form.Item
                      name={[field.name, 'unitPrice']}
                      rules={[{ required: true, message: t('admin.purchase.unitPriceRequired') }]}
                    >
                      <InputNumber
                        style={{ width: 120 }}
                        min={0}
                        precision={2}
                        placeholder={t('admin.purchase.unitPrice')}
                      />
                    </Form.Item>
                    <Form.Item name={[field.name, 'supplierAdvice']}>
                      <Input
                        style={{ width: 180 }}
                        placeholder={t('admin.purchase.supplierAdvice')}
                        maxLength={128}
                      />
                    </Form.Item>
                    <Button type="link" size="small" danger onClick={() => remove(field.name)}>
                      {t('admin.remove')}
                    </Button>
                  </Space>
                ))}
              </Space>
            )}
          </Form.List>
          <Form.Item name="remark" label={t('common.remark')} style={{ marginTop: 12 }}>
            <Input.TextArea rows={2} maxLength={255} showCount />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}
