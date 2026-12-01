// 供应商表单：新增/编辑两态，提交到 ERP 供应商主数据接口
import { useEffect } from 'react';
import { Form, Input, Modal, Select, message } from 'antd';
import { saveErpSupplier, type ErpSupplier, type ErpSupplierInput } from '../api/erp';
import { useI18n } from '../i18n';
import type { MessageKey } from '../i18n/messages';

interface SupplierFormModalProps {
  /** 弹窗可见性 */
  open: boolean;
  /** 编辑对象，为空表示新增 */
  initial: ErpSupplier | null;
  /** 取消回调 */
  onCancel: () => void;
  /** 保存成功回调（父组件关闭弹窗并刷新列表） */
  onSaved: () => void;
}

/** 分类选项键（渲染期 t() 现翻） */
const CATEGORY_OPTIONS: Array<{ value: string; labelKey: MessageKey }> = [
  { value: 'MATERIAL', labelKey: 'basic.material' },
  { value: 'SERVICE', labelKey: 'basic.service' },
  { value: 'OUTSOURCE', labelKey: 'basic.outsource' },
  { value: 'LOGISTICS', labelKey: 'basic.logistics' },
  { value: 'OTHER', labelKey: 'basic.other' },
];

export default function SupplierFormModal({
  open,
  initial,
  onCancel,
  onSaved,
}: SupplierFormModalProps) {
  const { t } = useI18n();
  const [form] = Form.useForm<ErpSupplierInput>();

  // 弹窗打开时按编辑/新增初始化表单值
  useEffect(() => {
    if (!open) return;
    if (initial) {
      form.setFieldsValue(initial);
    } else {
      form.resetFields();
    }
  }, [open, initial, form]);

  const handleOk = async () => {
    // 校验不通过：字段错误已由 Form 就地展示，返回 null 直接结束，避免拒绝沿 Modal onOk 冒泡
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    await saveErpSupplier({ ...values, id: initial?.id });
    message.success(t('basic.saved'));
    form.resetFields();
    onSaved();
  };

  return (
    <Modal
      open={open}
      title={initial ? t('basic.editSupplier') : t('basic.newSupplier')}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnClose
      width={680}
    >
      <Form
        form={form}
        layout="vertical"
        initialValues={{ category: 'MATERIAL', status: 'ENABLED' }}
      >
        <Form.Item
          name="code"
          label={t('basic.supplierCode')}
          rules={[{ required: true, message: t('basic.supplierCodeRequired') }]}
        >
          <Input placeholder={t('basic.supplierCodePlaceholder')} maxLength={64} />
        </Form.Item>
        <Form.Item
          name="name"
          label={t('basic.supplierName')}
          rules={[{ required: true, message: t('basic.supplierNameRequired') }]}
        >
          <Input placeholder={t('basic.supplierNameRequired')} maxLength={128} />
        </Form.Item>
        <Form.Item name="shortName" label={t('basic.shortName')}>
          <Input placeholder={t('basic.optional')} maxLength={64} />
        </Form.Item>
        <Form.Item
          name="category"
          label={t('basic.category')}
          rules={[{ required: true, message: t('basic.categoryRequired') }]}
        >
          <Select
            options={CATEGORY_OPTIONS.map(({ value, labelKey }) => ({ value, label: t(labelKey) }))}
          />
        </Form.Item>
        <Form.Item name="contactName" label={t('basic.contact')}>
          <Input placeholder={t('basic.optional')} maxLength={64} />
        </Form.Item>
        <Form.Item name="contactPhone" label={t('basic.contactPhone')}>
          <Input placeholder={t('basic.optional')} maxLength={32} />
        </Form.Item>
        <Form.Item
          name="contactEmail"
          label={t('basic.contactEmail')}
          rules={[{ type: 'email', message: t('basic.emailInvalid') }]}
        >
          <Input placeholder={t('basic.optional')} maxLength={128} />
        </Form.Item>
        <Form.Item name="taxNo" label={t('basic.taxNo')}>
          <Input placeholder={t('basic.optional')} maxLength={64} />
        </Form.Item>
        <Form.Item name="bankName" label={t('basic.bankName')}>
          <Input placeholder={t('basic.optional')} maxLength={128} />
        </Form.Item>
        <Form.Item name="bankAccount" label={t('basic.bankAccount')}>
          <Input placeholder={t('basic.optional')} maxLength={64} />
        </Form.Item>
        <Form.Item name="address" label={t('basic.address')}>
          <Input placeholder={t('basic.optional')} maxLength={255} />
        </Form.Item>
        <Form.Item name="rating" label={t('basic.rating')}>
          <Select
            allowClear
            placeholder={t('basic.optional')}
            options={[
              { value: 'A', label: 'A' },
              { value: 'B', label: 'B' },
              { value: 'C', label: 'C' },
              { value: 'D', label: 'D' },
            ]}
          />
        </Form.Item>
        <Form.Item
          name="status"
          label={t('common.status')}
          rules={[{ required: true, message: t('basic.statusRequired') }]}
        >
          <Select
            options={[
              { value: 'ENABLED', label: t('basic.enabled') },
              { value: 'DISABLED', label: t('basic.disabled') },
            ]}
          />
        </Form.Item>
        <Form.Item name="remark" label={t('common.remark')}>
          <Input.TextArea rows={3} placeholder={t('basic.optional')} maxLength={255} />
        </Form.Item>
      </Form>
    </Modal>
  );
}
