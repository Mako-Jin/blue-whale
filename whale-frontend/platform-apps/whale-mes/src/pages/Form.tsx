// MES 生产工单表单页：antd Modal + Form，覆盖 M0 工单生命周期与计划字段
import { useEffect } from 'react';
import { DatePicker, Form, Input, InputNumber, Modal, Select, message } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import {
  saveMesWorkOrder,
  type MesWorkOrder,
  type MesWorkOrderInput,
  type MesWorkOrderPriority,
  type MesWorkOrderStatus,
} from '../api/mes';
import { useI18n } from '../i18n';
import type { MessageKey } from '../i18n/messages';

interface FormModalProps {
  /** 弹窗可见性 */
  open: boolean;
  /** 编辑对象，为空表示新增 */
  initial: MesWorkOrder | null;
  /** 取消回调 */
  onCancel: () => void;
  /** 保存成功回调（父组件关闭弹窗并刷新列表） */
  onSaved: () => void;
}

/** 表单值：计划时间用 Dayjs 承载，提交时转为 ISO 字符串 */
type FormValues = Omit<MesWorkOrderInput, 'id' | 'plannedStart' | 'plannedEnd'> & {
  plannedStart?: Dayjs;
  plannedEnd?: Dayjs;
};

/** 工单生命周期选项：只存词条键，渲染期现翻 */
const STATUS_OPTIONS: Array<{ value: MesWorkOrderStatus; labelKey: MessageKey }> = [
  { value: 'RECEIVED', labelKey: 'woStatus.RECEIVED' },
  { value: 'DISPATCHED', labelKey: 'woStatus.DISPATCHED' },
  { value: 'IN_PROGRESS', labelKey: 'woStatus.IN_PROGRESS' },
  { value: 'PAUSED', labelKey: 'woStatus.PAUSED' },
  { value: 'COMPLETED', labelKey: 'woStatus.COMPLETED' },
  { value: 'CLOSED', labelKey: 'woStatus.CLOSED' },
  { value: 'CANCELLED', labelKey: 'woStatus.CANCELLED' },
];

/** 优先级选项：只存词条键 */
const PRIORITY_OPTIONS: Array<{ value: MesWorkOrderPriority; labelKey: MessageKey }> = [
  { value: 'NORMAL', labelKey: 'prio.NORMAL' },
  { value: 'URGENT', labelKey: 'prio.URGENT' },
];

/** ISO 时间字符串转 Dayjs，空值返回 undefined */
function toDayjs(value?: string): Dayjs | undefined {
  return value ? dayjs(value) : undefined;
}

export default function FormModal({ open, initial, onCancel, onSaved }: FormModalProps) {
  const { t } = useI18n();
  const [form] = Form.useForm<FormValues>();
  const statusOptions = STATUS_OPTIONS.map(({ value, labelKey }) => ({
    value,
    label: t(labelKey),
  }));
  const priorityOptions = PRIORITY_OPTIONS.map(({ value, labelKey }) => ({
    value,
    label: t(labelKey),
  }));

  // 弹窗打开时按编辑/新增初始化表单值
  useEffect(() => {
    if (!open) return;
    if (initial) {
      form.setFieldsValue({
        code: initial.code,
        name: initial.name,
        status: initial.status,
        erpOrderNo: initial.erpOrderNo,
        itemCode: initial.itemCode,
        itemName: initial.itemName,
        plannedQuantity:
          initial.plannedQuantity === undefined || initial.plannedQuantity === null
            ? undefined
            : Number(initial.plannedQuantity),
        uom: initial.uom,
        routingVersion: initial.routingVersion,
        priority: initial.priority,
        plannedStart: toDayjs(initial.plannedStart),
        plannedEnd: toDayjs(initial.plannedEnd),
        remark: initial.remark,
      });
    } else {
      form.resetFields();
    }
  }, [open, initial, form]);

  const handleOk = async () => {
    const values = await form.validateFields();
    await saveMesWorkOrder({
      ...values,
      id: initial?.id,
      plannedStart: values.plannedStart?.format('YYYY-MM-DDTHH:mm:ss'),
      plannedEnd: values.plannedEnd?.format('YYYY-MM-DDTHH:mm:ss'),
    });
    message.success(t('wo.form.saved'));
    form.resetFields();
    onSaved();
  };

  return (
    <Modal
      open={open}
      title={initial ? t('wo.form.titleEdit') : t('wo.form.titleCreate')}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnClose
      width={720}
    >
      <Form
        form={form}
        layout="vertical"
        initialValues={{ status: 'RECEIVED', priority: 'NORMAL' }}
      >
        <Form.Item
          name="code"
          label={t('common.workOrderCode')}
          rules={[{ required: true, message: t('wo.form.codeRequired') }]}
        >
          <Input placeholder={t('wo.form.codePlaceholder')} maxLength={64} />
        </Form.Item>
        <Form.Item
          name="name"
          label={t('wo.name')}
          rules={[{ required: true, message: t('wo.form.nameRequired') }]}
        >
          <Input placeholder={t('wo.form.namePlaceholder')} maxLength={128} />
        </Form.Item>
        <Form.Item name="erpOrderNo" label={t('wo.form.erpOrderNo')}>
          <Input placeholder={t('wo.form.erpOrderNoPlaceholder')} maxLength={64} />
        </Form.Item>
        <Form.Item name="itemCode" label={t('wo.form.itemCode')}>
          <Input placeholder={t('wo.form.itemCodePlaceholder')} maxLength={64} />
        </Form.Item>
        <Form.Item name="itemName" label={t('wo.form.itemName')}>
          <Input placeholder={t('wo.form.itemNamePlaceholder')} maxLength={128} />
        </Form.Item>
        <Form.Item name="plannedQuantity" label={t('common.plannedQuantity')}>
          <InputNumber
            min={0}
            precision={4}
            style={{ width: '100%' }}
            placeholder={t('wo.form.quantityPlaceholder')}
          />
        </Form.Item>
        <Form.Item name="uom" label={t('wo.form.uom')}>
          <Input placeholder={t('wo.form.uomPlaceholder')} maxLength={16} />
        </Form.Item>
        <Form.Item name="routingVersion" label={t('wo.form.routingVersion')}>
          <Input placeholder={t('wo.form.routingVersionPlaceholder')} maxLength={32} />
        </Form.Item>
        <Form.Item name="priority" label={t('common.priority')} rules={[{ required: true }]}>
          <Select options={priorityOptions} />
        </Form.Item>
        <Form.Item
          name="status"
          label={t('common.status')}
          rules={[{ required: true, message: t('wo.form.statusRequired') }]}
          extra={t('wo.form.statusExtra')}
        >
          <Select options={statusOptions} />
        </Form.Item>
        <Form.Item name="plannedStart" label={t('wo.form.plannedStart')}>
          <DatePicker showTime style={{ width: '100%' }} format="YYYY-MM-DD HH:mm:ss" />
        </Form.Item>
        <Form.Item name="plannedEnd" label={t('wo.form.plannedEnd')}>
          <DatePicker showTime style={{ width: '100%' }} format="YYYY-MM-DD HH:mm:ss" />
        </Form.Item>
        <Form.Item name="remark" label={t('common.remark')}>
          <Input.TextArea rows={3} maxLength={255} placeholder={t('wo.form.optional')} />
        </Form.Item>
      </Form>
    </Modal>
  );
}
