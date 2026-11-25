// PDM 表单页：antd Modal + Form，新增与编辑两态，占位提交
import { useEffect } from 'react';
import { Form, Input, Modal, Select, message } from 'antd';
import { savePdmProduct, type PdmProduct, type PdmProductInput } from '../api/pdm';
import { useI18n } from '../i18n';

interface FormModalProps {
  /** 弹窗可见性 */
  open: boolean;
  /** 编辑对象，为空表示新增 */
  initial: PdmProduct | null;
  /** 取消回调 */
  onCancel: () => void;
  /** 保存成功回调（父组件关闭弹窗并刷新列表） */
  onSaved: () => void;
}

export default function FormModal({ open, initial, onCancel, onSaved }: FormModalProps) {
  const { t } = useI18n();
  const [form] = Form.useForm<PdmProductInput>();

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
    const values = await form.validateFields();
    await savePdmProduct({ ...values, id: initial?.id });
    message.success(t('product.saved'));
    form.resetFields();
    onSaved();
  };

  return (
    <Modal
      open={open}
      title={initial ? t('common.edit') : t('common.create')}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnClose
    >
      <Form form={form} layout="vertical" initialValues={{ status: 'ENABLED' }}>
        <Form.Item
          name="code"
          label={t('common.code')}
          rules={[{ required: true, message: t('product.codeRequired') }]}
        >
          <Input placeholder={t('product.codePlaceholder')} />
        </Form.Item>
        <Form.Item
          name="name"
          label={t('common.name')}
          rules={[{ required: true, message: t('product.nameRequired') }]}
        >
          <Input placeholder={t('product.namePlaceholder')} />
        </Form.Item>
        <Form.Item
          name="status"
          label={t('common.status')}
          rules={[{ required: true, message: t('product.statusRequired') }]}
        >
          <Select
            options={[
              { value: 'ENABLED', label: t('product.statusEnabled') },
              { value: 'DISABLED', label: t('product.statusDisabled') },
            ]}
          />
        </Form.Item>
        <Form.Item name="remark" label={t('common.remark')}>
          <Input.TextArea rows={3} placeholder={t('product.optionalPlaceholder')} />
        </Form.Item>
      </Form>
    </Modal>
  );
}
