// ERP 设备与保养页：设备档案、保养计划/工单、OEE 记录
import { useCallback, useEffect, useState } from 'react';
import {
  Button,
  Card,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Modal,
  Select,
  Space,
  Table,
  Tabs,
  Tag,
  message,
} from 'antd';
import type { TableProps } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import {
  ENABLED_STATUS_LABEL,
  EQUIPMENT_CHECK_RESULT_LABEL,
  EQUIPMENT_STATUS_LABEL,
  MAINTENANCE_STATUS_LABEL,
  MAINTENANCE_TYPE_LABEL,
  OEE_SHIFT_LABEL,
  OEE_STOP_CATEGORY_LABEL,
  assignMaintenanceOrder,
  completeMaintenanceOrder,
  createEquipment,
  createMaintenanceOrder,
  createMaintenancePlan,
  createSparePart,
  depreciateEquipment,
  pageEquipment,
  pageEquipmentChecks,
  pageMaintenanceOrders,
  pageMaintenancePlans,
  oeeLineSummary,
  oeeShiftSummary,
  oeeTrend,
  pageOee,
  pageOeeCollectBatches,
  pageSpareParts,
  qcStatusColor,
  recordOee,
  saveEquipmentCheck,
  updateEquipment,
  updateMaintenancePlan,
  updateSparePart,
  type EquipmentCheckInput,
  type EquipmentCheckView,
  type EquipmentInput,
  type EquipmentView,
  type MaintenanceOrderView,
  type MaintenancePlanView,
  type OeeLineSummaryView,
  type OeeCollectBatchView,
  type OeeRecordView,
  type OeeShiftSummaryView,
  type OeeTrendView,
  type SparePartInput,
  type SparePartView,
} from '../api/qc';
import { useI18n } from '../i18n';
import type { MessageKey } from '../i18n/messages';
import { hasPermission } from '../utils/permission';
import { money, quantity } from '../utils/scm';

/** 枚举表取文案：未登记的枚举原样返回，便于新枚举灰显而不是报错 */
function labelFor(
  table: Record<string, MessageKey>,
  value: string | undefined,
  translate: (key: MessageKey) => string,
): string {
  const key = value ? table[value] : undefined;
  return key ? translate(key) : value || '-';
}

/** 设备表单值 */
interface EquipmentFormValues {
  equipmentNo: string;
  name: string;
  equipmentType?: string;
  location?: string;
  status: string;
  purchaseDate?: Dayjs;
  assetNo?: string;
  originalCost?: number;
  salvageRate?: number;
  usefulLifeMonths?: number;
  remark?: string;
}

/** 设备资产折旧表单值 */
interface DepreciateFormValues {
  periodCode: Dayjs;
}

/** 保养计划表单值 */
interface PlanFormValues {
  equipmentNo: string;
  cycleDays?: number;
  lastDate?: Dayjs;
  nextDate?: Dayjs;
  status: string;
  remark?: string;
}

/** 保养工单表单值 */
interface OrderFormValues {
  equipmentNo: string;
  planId?: number;
  maintenanceType: string;
  planDate: Dayjs;
  remark?: string;
}

/** 保养完成表单值 */
interface CompleteFormValues {
  completeDate: Dayjs;
  costAmount?: number;
  laborHours?: number;
  result?: string;
  remark?: string;
}

/** 保养派工表单值 */
interface AssignFormValues {
  assignee: string;
}

/** OEE 表单值 */
interface OeeFormValues {
  equipmentNo: string;
  recordDate: Dayjs;
  plannedMinutes?: number;
  runMinutes?: number;
  downMinutes?: number;
  stopCategory?: string;
  stopReason?: string;
  shift?: string;
  productionLine?: string;
  idealQty?: number;
  outputQty?: number;
  goodQty?: number;
}

/** 设备备件表单值 */
interface SparePartFormValues {
  spareNo: string;
  name: string;
  spec?: string;
  unit?: string;
  equipmentNo?: string;
  stockQty?: number;
  minQty?: number;
  location?: string;
  remark?: string;
}

/** 设备点检表单值 */
interface CheckFormValues {
  equipmentNo: string;
  checkDate: Dayjs;
  checker: string;
  result: string;
  abnormalDesc?: string;
  remark?: string;
}

/** 设备下拉 */
function EquipmentSelect({ equipment }: { equipment: EquipmentView[] }) {
  const { t } = useI18n();
  return (
    <Select
      showSearch
      optionFilterProp="label"
      placeholder={t('qc.equipment.selectEquipment')}
      style={{ width: 210 }}
      options={equipment.map((record) => ({
        value: record.equipmentNo,
        label: `${record.equipmentNo} ${record.name}`,
      }))}
    />
  );
}

/** 设备档案弹窗 */
function EquipmentModal({
  open,
  initial,
  onCancel,
  onSaved,
}: {
  open: boolean;
  initial: EquipmentView | null;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const [form] = Form.useForm<EquipmentFormValues>();

  useEffect(() => {
    if (!open) return;
    form.resetFields();
    if (initial) {
      form.setFieldsValue({
        equipmentNo: initial.equipmentNo,
        name: initial.name,
        equipmentType: initial.equipmentType,
        location: initial.location,
        status: initial.status,
        purchaseDate: initial.purchaseDate ? dayjs(initial.purchaseDate) : undefined,
        assetNo: initial.assetNo,
        originalCost: initial.originalCost,
        salvageRate: initial.salvageRate,
        usefulLifeMonths: initial.usefulLifeMonths,
        remark: initial.remark,
      });
    } else {
      form.setFieldsValue({ status: 'RUNNING', salvageRate: 0 });
    }
  }, [open, initial, form]);

  const handleOk = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    const input: EquipmentInput = {
      equipmentNo: values.equipmentNo,
      name: values.name,
      equipmentType: values.equipmentType,
      location: values.location,
      status: values.status,
      purchaseDate: values.purchaseDate?.format('YYYY-MM-DD'),
      assetNo: values.assetNo?.trim() || undefined,
      originalCost: values.originalCost,
      salvageRate: values.salvageRate,
      usefulLifeMonths: values.usefulLifeMonths,
      remark: values.remark,
    };
    if (initial) {
      await updateEquipment(initial.equipmentNo, input);
      message.success(t('qc.equipment.updated'));
    } else {
      await createEquipment(input);
      message.success(t('qc.equipment.created'));
    }
    onSaved();
  };

  return (
    <Modal
      open={open}
      title={initial ? t('qc.equipment.editTitle') : t('qc.equipment.addTitle')}
      width={640}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnHidden
    >
      <Form form={form} layout="vertical">
        <Space size="middle" wrap>
          <Form.Item
            name="equipmentNo"
            label={t('qc.equipment.equipmentNo')}
            rules={[{ required: true, message: t('qc.equipment.equipmentNoRequired') }]}
          >
            <Input maxLength={64} disabled={initial !== null} style={{ width: 200 }} />
          </Form.Item>
          <Form.Item
            name="name"
            label={t('qc.equipment.name')}
            rules={[{ required: true, message: t('qc.equipment.nameRequired') }]}
          >
            <Input maxLength={128} style={{ width: 220 }} />
          </Form.Item>
          <Form.Item name="equipmentType" label={t('qc.equipment.equipmentType')}>
            <Input maxLength={64} style={{ width: 160 }} />
          </Form.Item>
          <Form.Item name="location" label={t('qc.equipment.location')}>
            <Input maxLength={128} style={{ width: 200 }} />
          </Form.Item>
          <Form.Item name="status" label={t('common.status')} rules={[{ required: true }]}>
            <Select
              style={{ width: 140 }}
              options={Object.entries(EQUIPMENT_STATUS_LABEL).map(([value, key]) => ({
                value,
                label: t(key),
              }))}
            />
          </Form.Item>
          <Form.Item name="purchaseDate" label={t('qc.equipment.purchaseDate')}>
            <DatePicker format="YYYY-MM-DD" />
          </Form.Item>
          <Form.Item name="assetNo" label={t('qc.equipment.assetNo')}>
            <Input maxLength={64} style={{ width: 160 }} />
          </Form.Item>
          <Form.Item name="originalCost" label={t('qc.equipment.originalCost')}>
            <InputNumber min={0} precision={2} style={{ width: 150 }} />
          </Form.Item>
          <Form.Item name="salvageRate" label={t('qc.equipment.salvageRate')}>
            <InputNumber min={0} max={0.9999} step={0.01} precision={4} style={{ width: 130 }} />
          </Form.Item>
          <Form.Item name="usefulLifeMonths" label={t('qc.equipment.usefulLifeMonths')}>
            <InputNumber min={1} precision={0} style={{ width: 130 }} />
          </Form.Item>
        </Space>
        <Form.Item name="remark" label={t('common.remark')}>
          <Input.TextArea rows={2} maxLength={255} />
        </Form.Item>
      </Form>
    </Modal>
  );
}

/** 设备资产折旧弹窗 */
function DepreciateModal({
  open,
  equipment,
  onCancel,
  onSaved,
}: {
  open: boolean;
  equipment: EquipmentView | null;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const [form] = Form.useForm<DepreciateFormValues>();

  useEffect(() => {
    if (!open) return;
    form.resetFields();
    form.setFieldsValue({ periodCode: dayjs() });
  }, [open, form]);

  const handleOk = async () => {
    if (!equipment) return;
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    await depreciateEquipment(equipment.equipmentNo, values.periodCode.format('YYYYMM'));
    message.success(t('qc.equipment.depreciated'));
    onSaved();
  };

  return (
    <Modal
      open={open}
      title={
        equipment
          ? t('qc.equipment.depreciateTitleNo', { no: equipment.equipmentNo })
          : t('qc.equipment.depreciateTitle')
      }
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnHidden
    >
      <Form form={form} layout="vertical">
        <Form.Item
          name="periodCode"
          label={t('qc.equipment.depreciatePeriod')}
          rules={[{ required: true, message: t('qc.equipment.depreciatePeriodRequired') }]}
        >
          <DatePicker picker="month" format="YYYY-MM" />
        </Form.Item>
      </Form>
    </Modal>
  );
}

/** 设备备件弹窗 */
function SparePartModal({
  open,
  equipment,
  initial,
  onCancel,
  onSaved,
}: {
  open: boolean;
  equipment: EquipmentView[];
  initial: SparePartView | null;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const [form] = Form.useForm<SparePartFormValues>();

  useEffect(() => {
    if (!open) return;
    form.resetFields();
    if (initial) {
      form.setFieldsValue({
        spareNo: initial.spareNo,
        name: initial.name,
        spec: initial.spec,
        unit: initial.unit,
        equipmentNo: initial.equipmentNo,
        stockQty: initial.stockQty,
        minQty: initial.minQty,
        location: initial.location,
        remark: initial.remark,
      });
    } else {
      form.setFieldsValue({ stockQty: 0, minQty: 0 });
    }
  }, [open, initial, form]);

  const handleOk = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    const input: SparePartInput = {
      spareNo: values.spareNo.trim(),
      name: values.name.trim(),
      spec: values.spec,
      unit: values.unit,
      equipmentNo: values.equipmentNo || undefined,
      stockQty: Number(values.stockQty ?? 0),
      minQty: Number(values.minQty ?? 0),
      location: values.location,
      remark: values.remark,
    };
    if (initial) {
      await updateSparePart(initial.spareNo, input);
    } else {
      await createSparePart(input);
    }
    message.success(t('qc.spare.saved'));
    onSaved();
  };

  return (
    <Modal
      open={open}
      title={initial ? t('qc.spare.editTitle') : t('qc.spare.createTitle')}
      width={640}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnHidden
    >
      <Form form={form} layout="vertical">
        <Space size="middle" wrap>
          <Form.Item
            name="spareNo"
            label={t('qc.spare.spareNo')}
            rules={[{ required: true, message: t('qc.spare.spareNoRequired') }]}
          >
            <Input maxLength={64} disabled={initial !== null} style={{ width: 180 }} />
          </Form.Item>
          <Form.Item
            name="name"
            label={t('qc.spare.name')}
            rules={[{ required: true, message: t('qc.spare.nameRequired') }]}
          >
            <Input maxLength={128} style={{ width: 200 }} />
          </Form.Item>
          <Form.Item name="spec" label={t('qc.spare.spec')}>
            <Input maxLength={128} style={{ width: 180 }} />
          </Form.Item>
          <Form.Item name="unit" label={t('qc.spare.unit')}>
            <Input maxLength={16} style={{ width: 100 }} />
          </Form.Item>
          <Form.Item name="equipmentNo" label={t('qc.spare.equipment')}>
            <Select
              allowClear
              showSearch
              optionFilterProp="label"
              placeholder={t('qc.equipment.selectEquipment')}
              style={{ width: 210 }}
              options={equipment.map((record) => ({
                value: record.equipmentNo,
                label: `${record.equipmentNo} ${record.name}`,
              }))}
            />
          </Form.Item>
          <Form.Item name="stockQty" label={t('qc.spare.stockQty')}>
            <InputNumber min={0} precision={4} style={{ width: 130 }} />
          </Form.Item>
          <Form.Item name="minQty" label={t('qc.spare.minQty')}>
            <InputNumber min={0} precision={4} style={{ width: 130 }} />
          </Form.Item>
          <Form.Item name="location" label={t('qc.spare.location')}>
            <Input maxLength={128} style={{ width: 180 }} />
          </Form.Item>
        </Space>
        <Form.Item name="remark" label={t('common.remark')}>
          <Input.TextArea rows={2} maxLength={255} />
        </Form.Item>
      </Form>
    </Modal>
  );
}

/** 保养计划弹窗 */
function PlanModal({
  open,
  initial,
  equipment,
  onCancel,
  onSaved,
}: {
  open: boolean;
  initial: MaintenancePlanView | null;
  equipment: EquipmentView[];
  onCancel: () => void;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const [form] = Form.useForm<PlanFormValues>();

  useEffect(() => {
    if (!open) return;
    form.resetFields();
    if (initial) {
      form.setFieldsValue({
        equipmentNo: initial.equipmentNo,
        cycleDays: initial.cycleDays,
        lastDate: initial.lastDate ? dayjs(initial.lastDate) : undefined,
        nextDate: initial.nextDate ? dayjs(initial.nextDate) : undefined,
        status: initial.status,
        remark: initial.remark,
      });
    } else {
      form.setFieldsValue({ cycleDays: 30, status: 'ACTIVE', lastDate: dayjs() });
    }
  }, [open, initial, form]);

  const handleOk = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    const input = {
      equipmentNo: values.equipmentNo,
      cycleDays: Number(values.cycleDays ?? 0),
      lastDate: values.lastDate?.format('YYYY-MM-DD'),
      nextDate: values.nextDate?.format('YYYY-MM-DD'),
      status: values.status,
      remark: values.remark,
    };
    if (initial) {
      await updateMaintenancePlan(initial.id, input);
      message.success(t('qc.maintenance.planUpdated'));
    } else {
      await createMaintenancePlan(input);
      message.success(t('qc.maintenance.planCreated'));
    }
    onSaved();
  };

  return (
    <Modal
      open={open}
      title={initial ? t('qc.maintenance.planEditTitle') : t('qc.maintenance.planAdd')}
      width={640}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnHidden
    >
      <Form form={form} layout="vertical">
        <Space size="middle" wrap>
          <Form.Item
            name="equipmentNo"
            label={t('qc.equipment.equipmentLabel')}
            rules={[{ required: true, message: t('qc.equipment.equipmentRequired') }]}
          >
            <EquipmentSelect equipment={equipment} />
          </Form.Item>
          <Form.Item
            name="cycleDays"
            label={t('qc.maintenance.cycleDays')}
            rules={[{ required: true, message: t('qc.maintenance.cycleDaysRequired') }]}
          >
            <InputNumber min={1} precision={0} style={{ width: 140 }} />
          </Form.Item>
          <Form.Item name="status" label={t('common.status')}>
            <Select
              style={{ width: 140 }}
              options={Object.entries(ENABLED_STATUS_LABEL).map(([value, key]) => ({
                value,
                label: t(key),
              }))}
            />
          </Form.Item>
          <Form.Item name="lastDate" label={t('qc.maintenance.lastDate')}>
            <DatePicker format="YYYY-MM-DD" />
          </Form.Item>
          <Form.Item name="nextDate" label={t('qc.maintenance.nextDate')}>
            <DatePicker format="YYYY-MM-DD" />
          </Form.Item>
        </Space>
        <Form.Item name="remark" label={t('common.remark')}>
          <Input.TextArea rows={2} maxLength={255} />
        </Form.Item>
      </Form>
    </Modal>
  );
}

/** 保养工单弹窗 */
function OrderModal({
  open,
  equipment,
  plans,
  onCancel,
  onSaved,
}: {
  open: boolean;
  equipment: EquipmentView[];
  plans: MaintenancePlanView[];
  onCancel: () => void;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const [form] = Form.useForm<OrderFormValues>();
  const equipmentNo = Form.useWatch('equipmentNo', form);

  useEffect(() => {
    if (!open) return;
    form.resetFields();
    form.setFieldsValue({ maintenanceType: 'PREVENTIVE', planDate: dayjs() });
  }, [open, form]);

  const handleOk = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    await createMaintenanceOrder({
      equipmentNo: values.equipmentNo,
      planId: values.planId,
      maintenanceType: values.maintenanceType,
      planDate: values.planDate.format('YYYY-MM-DD'),
      remark: values.remark,
    });
    message.success(t('qc.maintenance.orderCreated'));
    onSaved();
  };

  const planOptions = plans
    .filter((plan) => (equipmentNo ? plan.equipmentNo === equipmentNo : true))
    .map((plan) => ({
      value: plan.id,
      label: `${plan.planNo} (${t('qc.common.next')} ${plan.nextDate ?? '-'})`,
    }));

  return (
    <Modal
      open={open}
      title={t('qc.maintenance.orderAddTitle')}
      width={640}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnHidden
    >
      <Form form={form} layout="vertical">
        <Space size="middle" wrap>
          <Form.Item
            name="equipmentNo"
            label={t('qc.equipment.equipmentLabel')}
            rules={[{ required: true, message: t('qc.equipment.equipmentRequired') }]}
          >
            <EquipmentSelect equipment={equipment} />
          </Form.Item>
          <Form.Item name="planId" label={t('qc.maintenance.planLabel')}>
            <Select
              allowClear
              placeholder={t('qc.common.planPlaceholder')}
              style={{ width: 220 }}
              options={planOptions}
            />
          </Form.Item>
          <Form.Item
            name="maintenanceType"
            label={t('qc.maintenance.maintenanceType')}
            rules={[{ required: true }]}
          >
            <Select
              style={{ width: 150 }}
              options={Object.entries(MAINTENANCE_TYPE_LABEL).map(([value, key]) => ({
                value,
                label: t(key),
              }))}
            />
          </Form.Item>
          <Form.Item
            name="planDate"
            label={t('qc.maintenance.planDate')}
            rules={[{ required: true, message: t('qc.maintenance.planDateRequired') }]}
          >
            <DatePicker format="YYYY-MM-DD" />
          </Form.Item>
        </Space>
        <Form.Item name="remark" label={t('common.remark')}>
          <Input.TextArea rows={2} maxLength={255} />
        </Form.Item>
      </Form>
    </Modal>
  );
}

/** 保养完成弹窗 */
function CompleteModal({
  open,
  order,
  onCancel,
  onSaved,
}: {
  open: boolean;
  order: MaintenanceOrderView | null;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const [form] = Form.useForm<CompleteFormValues>();

  useEffect(() => {
    if (!open) return;
    form.resetFields();
    form.setFieldsValue({ completeDate: dayjs(), costAmount: 0, laborHours: 0 });
  }, [open, form]);

  const handleOk = async () => {
    if (!order) return;
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    await completeMaintenanceOrder(order.id, {
      completeDate: values.completeDate.format('YYYY-MM-DD'),
      costAmount: Number(values.costAmount ?? 0),
      laborHours: Number(values.laborHours ?? 0),
      result: values.result,
      remark: values.remark,
    });
    message.success(t('qc.maintenance.orderCompleted'));
    onSaved();
  };

  return (
    <Modal
      open={open}
      title={
        order
          ? t('qc.maintenance.orderCompleteTitleNo', { no: order.orderNo })
          : t('qc.maintenance.orderCompleteTitle')
      }
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnHidden
    >
      <Form form={form} layout="vertical">
        <Form.Item
          name="completeDate"
          label={t('qc.maintenance.completeDate')}
          rules={[{ required: true, message: t('qc.maintenance.completeDateRequired') }]}
        >
          <DatePicker format="YYYY-MM-DD" />
        </Form.Item>
        <Form.Item name="costAmount" label={t('qc.maintenance.costAmount')}>
          <InputNumber min={0} precision={2} style={{ width: 180 }} />
        </Form.Item>
        <Form.Item name="laborHours" label={t('qc.maintenance.laborHours')}>
          <InputNumber min={0} precision={2} style={{ width: 180 }} />
        </Form.Item>
        <Form.Item name="result" label={t('qc.maintenance.result')}>
          <Input.TextArea rows={2} maxLength={255} />
        </Form.Item>
        <Form.Item name="remark" label={t('common.remark')}>
          <Input.TextArea rows={2} maxLength={255} />
        </Form.Item>
      </Form>
    </Modal>
  );
}

/** 保养派工弹窗 */
function AssignModal({
  open,
  order,
  onCancel,
  onSaved,
}: {
  open: boolean;
  order: MaintenanceOrderView | null;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const [form] = Form.useForm<AssignFormValues>();

  useEffect(() => {
    if (!open) return;
    form.resetFields();
    form.setFieldsValue({ assignee: order?.assignee });
  }, [open, order, form]);

  const handleOk = async () => {
    if (!order) return;
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    await assignMaintenanceOrder(order.id, { assignee: values.assignee });
    message.success(t('qc.maintenance.assigned'));
    onSaved();
  };

  return (
    <Modal
      open={open}
      title={
        order
          ? t('qc.maintenance.assignTitleNo', { no: order.orderNo })
          : t('qc.maintenance.assignTitle')
      }
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnHidden
    >
      <Form form={form} layout="vertical">
        <Form.Item
          name="assignee"
          label={t('qc.maintenance.assignee')}
          rules={[{ required: true, message: t('qc.maintenance.assigneeRequired') }]}
        >
          <Input maxLength={64} />
        </Form.Item>
      </Form>
    </Modal>
  );
}

/** OEE 回传弹窗 */
function OeeModal({
  open,
  equipment,
  onCancel,
  onSaved,
}: {
  open: boolean;
  equipment: EquipmentView[];
  onCancel: () => void;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const [form] = Form.useForm<OeeFormValues>();

  useEffect(() => {
    if (!open) return;
    form.resetFields();
    form.setFieldsValue({
      recordDate: dayjs(),
      plannedMinutes: 480,
      runMinutes: 450,
      downMinutes: 30,
    });
  }, [open, form]);

  const handleOk = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    await recordOee({
      equipmentNo: values.equipmentNo,
      recordDate: values.recordDate.format('YYYY-MM-DD'),
      plannedMinutes: Number(values.plannedMinutes ?? 0),
      runMinutes: Number(values.runMinutes ?? 0),
      downMinutes: Number(values.downMinutes ?? 0),
      stopCategory: values.stopCategory || undefined,
      stopReason: values.stopReason?.trim() || undefined,
      shift: values.shift || undefined,
      productionLine: values.productionLine?.trim() || undefined,
      idealQty: Number(values.idealQty ?? 0),
      outputQty: Number(values.outputQty ?? 0),
      goodQty: Number(values.goodQty ?? 0),
    });
    message.success(t('qc.oee.recorded'));
    onSaved();
  };

  return (
    <Modal
      open={open}
      title={t('qc.oee.recordTitle')}
      width={640}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnHidden
    >
      <Form form={form} layout="vertical">
        <Space size="middle" wrap>
          <Form.Item
            name="equipmentNo"
            label={t('qc.equipment.equipmentLabel')}
            rules={[{ required: true, message: t('qc.equipment.equipmentRequired') }]}
          >
            <EquipmentSelect equipment={equipment} />
          </Form.Item>
          <Form.Item
            name="recordDate"
            label={t('qc.oee.recordDate')}
            rules={[{ required: true, message: t('common.selectDate') }]}
          >
            <DatePicker format="YYYY-MM-DD" />
          </Form.Item>
          <Form.Item
            name="plannedMinutes"
            label={t('qc.oee.plannedMinutes')}
            rules={[{ required: true, message: t('qc.oee.plannedMinutesRequired') }]}
          >
            <InputNumber min={0} precision={2} style={{ width: 140 }} />
          </Form.Item>
          <Form.Item name="runMinutes" label={t('qc.oee.runMinutes')}>
            <InputNumber min={0} precision={2} style={{ width: 140 }} />
          </Form.Item>
          <Form.Item name="downMinutes" label={t('qc.oee.downMinutes')}>
            <InputNumber min={0} precision={2} style={{ width: 140 }} />
          </Form.Item>
          <Form.Item name="stopCategory" label={t('qc.oee.stopCategory')}>
            <Select
              allowClear
              placeholder={t('qc.oee.stopCategoryPlaceholder')}
              style={{ width: 160 }}
              options={Object.entries(OEE_STOP_CATEGORY_LABEL).map(([value, key]) => ({
                value,
                label: t(key),
              }))}
            />
          </Form.Item>
          <Form.Item name="stopReason" label={t('qc.oee.stopReason')}>
            <Input maxLength={255} style={{ width: 200 }} />
          </Form.Item>
          <Form.Item name="shift" label={t('qc.oee.shift')}>
            <Select
              allowClear
              placeholder={t('qc.oee.shiftPlaceholder')}
              style={{ width: 120 }}
              options={Object.entries(OEE_SHIFT_LABEL)
                .filter(([value]) => value !== 'UNSPECIFIED')
                .map(([value, key]) => ({ value, label: t(key) }))}
            />
          </Form.Item>
          <Form.Item name="productionLine" label={t('qc.oee.productionLine')}>
            <Input
              maxLength={64}
              placeholder={t('qc.oee.productionLinePlaceholder')}
              style={{ width: 160 }}
            />
          </Form.Item>
          <Form.Item
            name="idealQty"
            label={t('qc.oee.idealQty')}
            rules={[{ required: true, message: t('qc.oee.idealQtyRequired') }]}
          >
            <InputNumber min={0} precision={4} style={{ width: 140 }} />
          </Form.Item>
          <Form.Item name="outputQty" label={t('qc.oee.outputQty')}>
            <InputNumber min={0} precision={4} style={{ width: 140 }} />
          </Form.Item>
          <Form.Item name="goodQty" label={t('qc.oee.goodQty')}>
            <InputNumber min={0} precision={4} style={{ width: 140 }} />
          </Form.Item>
        </Space>
      </Form>
    </Modal>
  );
}

/** 设备档案页签 */
function EquipmentTab() {
  const { t } = useI18n();
  const [data, setData] = useState<EquipmentView[]>([]);
  const [loading, setLoading] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [status, setStatus] = useState<string | undefined>();
  const [version, setVersion] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<EquipmentView | null>(null);
  const [depreciating, setDepreciating] = useState<EquipmentView | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageEquipment({ size: 50, keyword, status });
      setData(page.records);
    } finally {
      setLoading(false);
    }
  }, [keyword, status]);

  useEffect(() => {
    void load();
  }, [load, version]);

  const columns: TableProps<EquipmentView>['columns'] = [
    {
      title: t('qc.equipment.equipmentNo'),
      dataIndex: 'equipmentNo',
      key: 'equipmentNo',
      width: 150,
    },
    { title: t('qc.equipment.name'), dataIndex: 'name', key: 'name' },
    {
      title: t('qc.equipment.equipmentType'),
      dataIndex: 'equipmentType',
      key: 'equipmentType',
      width: 130,
    },
    { title: t('qc.equipment.location'), dataIndex: 'location', key: 'location', width: 160 },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 110,
      render: (value) => (
        <Tag color={qcStatusColor(String(value))}>
          {labelFor(EQUIPMENT_STATUS_LABEL, String(value), t)}
        </Tag>
      ),
    },
    {
      title: t('qc.equipment.purchaseDate'),
      dataIndex: 'purchaseDate',
      key: 'purchaseDate',
      width: 120,
    },
    {
      title: t('qc.equipment.originalCost'),
      dataIndex: 'originalCost',
      key: 'originalCost',
      width: 130,
      render: (value) => (value == null ? '-' : money(Number(value))),
    },
    {
      title: t('qc.equipment.accumulatedDepreciation'),
      dataIndex: 'accumulatedDepreciation',
      key: 'accumulatedDepreciation',
      width: 140,
      render: (value) => (value == null ? '-' : money(Number(value))),
    },
    {
      title: t('qc.equipment.netBookValue'),
      dataIndex: 'netBookValue',
      key: 'netBookValue',
      width: 130,
      render: (value) => (value == null ? '-' : money(Number(value))),
    },
    { title: t('common.remark'), dataIndex: 'remark', key: 'remark' },
    {
      title: t('common.actions'),
      key: 'action',
      width: 170,
      render: (_, record) => (
        <Space size={0}>
          {hasPermission('sys:erp:qc:equipment:update') ? (
            <Button
              type="link"
              size="small"
              onClick={() => {
                setEditing(record);
                setModalOpen(true);
              }}
            >
              {t('common.edit')}
            </Button>
          ) : null}
          {hasPermission('sys:erp:qc:equipment:update')
          && record.originalCost != null
          && record.status !== 'RETIRED' ? (
            <Button type="link" size="small" onClick={() => setDepreciating(record)}>
              {t('qc.equipment.depreciate')}
            </Button>
          ) : null}
        </Space>
      ),
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Input.Search
          allowClear
          placeholder={t('qc.equipment.searchPlaceholder')}
          style={{ width: 240 }}
          onSearch={(value) => setKeyword(value)}
        />
        <Button onClick={() => setStatus(undefined)} type={status ? 'default' : 'primary'}>
          {t('common.all')}
        </Button>
        {['RUNNING', 'IDLE', 'DOWN', 'RETIRED'].map((value) => (
          <Button
            key={value}
            onClick={() => setStatus(value)}
            type={status === value ? 'primary' : 'default'}
          >
            {t(EQUIPMENT_STATUS_LABEL[value])}
          </Button>
        ))}
        {hasPermission('sys:erp:qc:equipment:add') ? (
          <Button
            type="primary"
            onClick={() => {
              setEditing(null);
              setModalOpen(true);
            }}
          >
            {t('qc.equipment.addAction')}
          </Button>
        ) : null}
      </Space>
      <Table<EquipmentView>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={data}
        pagination={false}
      />
      <EquipmentModal
        open={modalOpen}
        initial={editing}
        onCancel={() => setModalOpen(false)}
        onSaved={() => {
          setModalOpen(false);
          setVersion((value) => value + 1);
        }}
      />
      <DepreciateModal
        open={depreciating !== null}
        equipment={depreciating}
        onCancel={() => setDepreciating(null)}
        onSaved={() => {
          setDepreciating(null);
          setVersion((value) => value + 1);
        }}
      />
    </Space>
  );
}

/** 保养计划页签 */
function PlanTab({ equipment, notify }: { equipment: EquipmentView[]; notify: () => void }) {
  const { t } = useI18n();
  const [data, setData] = useState<MaintenancePlanView[]>([]);
  const [loading, setLoading] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [status, setStatus] = useState<string | undefined>();
  const [version, setVersion] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<MaintenancePlanView | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageMaintenancePlans({ size: 50, keyword, status });
      setData(page.records);
    } finally {
      setLoading(false);
    }
  }, [keyword, status]);

  useEffect(() => {
    void load();
  }, [load, version]);

  const columns: TableProps<MaintenancePlanView>['columns'] = [
    { title: t('qc.maintenance.planNo'), dataIndex: 'planNo', key: 'planNo', width: 170 },
    {
      title: t('qc.equipment.equipmentNo'),
      dataIndex: 'equipmentNo',
      key: 'equipmentNo',
      width: 150,
    },
    {
      title: t('qc.maintenance.cycleDays'),
      dataIndex: 'cycleDays',
      key: 'cycleDays',
      width: 130,
      render: quantity,
    },
    { title: t('qc.maintenance.lastShort'), dataIndex: 'lastDate', key: 'lastDate', width: 120 },
    { title: t('qc.maintenance.nextShort'), dataIndex: 'nextDate', key: 'nextDate', width: 120 },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (value) => (
        <Tag color={qcStatusColor(String(value))}>
          {labelFor(ENABLED_STATUS_LABEL, String(value), t)}
        </Tag>
      ),
    },
    { title: t('common.remark'), dataIndex: 'remark', key: 'remark' },
    {
      title: t('common.actions'),
      key: 'action',
      width: 100,
      render: (_, record) =>
        hasPermission('sys:erp:qc:maintenance:save') ? (
          <Button
            type="link"
            size="small"
            onClick={() => {
              setEditing(record);
              setModalOpen(true);
            }}
          >
            {t('common.edit')}
          </Button>
        ) : null,
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Input.Search
          allowClear
          placeholder={t('qc.maintenance.planSearchPlaceholder')}
          style={{ width: 260 }}
          onSearch={(value) => setKeyword(value)}
        />
        <Button onClick={() => setStatus(undefined)} type={status ? 'default' : 'primary'}>
          {t('common.all')}
        </Button>
        {['ACTIVE', 'DISABLED'].map((value) => (
          <Button
            key={value}
            onClick={() => setStatus(value)}
            type={status === value ? 'primary' : 'default'}
          >
            {t(ENABLED_STATUS_LABEL[value])}
          </Button>
        ))}
        {hasPermission('sys:erp:qc:maintenance:save') ? (
          <Button
            type="primary"
            onClick={() => {
              setEditing(null);
              setModalOpen(true);
            }}
          >
            {t('qc.maintenance.planAdd')}
          </Button>
        ) : null}
      </Space>
      <Table<MaintenancePlanView>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={data}
        pagination={false}
      />
      <PlanModal
        open={modalOpen}
        initial={editing}
        equipment={equipment}
        onCancel={() => setModalOpen(false)}
        onSaved={() => {
          setModalOpen(false);
          setVersion((value) => value + 1);
          notify();
        }}
      />
    </Space>
  );
}

/** 保养工单页签 */
function OrderTab({
  equipment,
  plans,
  ticket,
  notify,
}: {
  equipment: EquipmentView[];
  plans: MaintenancePlanView[];
  ticket: number;
  notify: () => void;
}) {
  const { t } = useI18n();
  const [data, setData] = useState<MaintenanceOrderView[]>([]);
  const [loading, setLoading] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [status, setStatus] = useState<string | undefined>();
  const [version, setVersion] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);
  const [completing, setCompleting] = useState<MaintenanceOrderView | null>(null);
  const [assigning, setAssigning] = useState<MaintenanceOrderView | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageMaintenanceOrders({ size: 50, keyword, status });
      setData(page.records);
    } finally {
      setLoading(false);
    }
  }, [keyword, status]);

  useEffect(() => {
    void load();
  }, [load, version, ticket]);

  const columns: TableProps<MaintenanceOrderView>['columns'] = [
    { title: t('qc.maintenance.orderNo'), dataIndex: 'orderNo', key: 'orderNo', width: 170 },
    {
      title: t('qc.equipment.equipmentNo'),
      dataIndex: 'equipmentNo',
      key: 'equipmentNo',
      width: 150,
    },
    {
      title: t('qc.maintenance.maintenanceType'),
      dataIndex: 'maintenanceType',
      key: 'maintenanceType',
      width: 130,
      render: (value) => labelFor(MAINTENANCE_TYPE_LABEL, String(value), t),
    },
    {
      title: t('qc.maintenance.assigneeCol'),
      dataIndex: 'assignee',
      key: 'assignee',
      width: 110,
      render: (value) => (value ? String(value) : '-'),
    },
    { title: t('qc.maintenance.planDate'), dataIndex: 'planDate', key: 'planDate', width: 120 },
    {
      title: t('qc.maintenance.completeDateCol'),
      dataIndex: 'completeDate',
      key: 'completeDate',
      width: 120,
    },
    {
      title: t('qc.maintenance.costAmount'),
      dataIndex: 'costAmount',
      key: 'costAmount',
      width: 120,
      render: money,
    },
    {
      title: t('qc.maintenance.laborHoursCol'),
      dataIndex: 'laborHours',
      key: 'laborHours',
      width: 110,
      render: (value) => (value === undefined || value === null ? '-' : Number(value).toFixed(2)),
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (value) => (
        <Tag color={qcStatusColor(String(value))}>
          {labelFor(MAINTENANCE_STATUS_LABEL, String(value), t)}
        </Tag>
      ),
    },
    { title: t('qc.maintenance.result'), dataIndex: 'result', key: 'result' },
    {
      title: t('common.actions'),
      key: 'action',
      width: 160,
      render: (_, record) =>
        ['OPEN', 'IN_PROGRESS'].includes(record.status) ? (
          <Space size={0}>
            {hasPermission('sys:erp:qc:maintenance:save') ? (
              <Button type="link" size="small" onClick={() => setAssigning(record)}>
                {t('qc.maintenance.assignAction')}
              </Button>
            ) : null}
            {hasPermission('sys:erp:qc:maintenance:complete') ? (
              <Button type="link" size="small" onClick={() => setCompleting(record)}>
                {t('qc.maintenance.completeAction')}
              </Button>
            ) : null}
          </Space>
        ) : null,
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Input.Search
          allowClear
          placeholder={t('qc.maintenance.orderSearchPlaceholder')}
          style={{ width: 240 }}
          onSearch={(value) => setKeyword(value)}
        />
        <Button onClick={() => setStatus(undefined)} type={status ? 'default' : 'primary'}>
          {t('common.all')}
        </Button>
        {['OPEN', 'IN_PROGRESS', 'COMPLETED'].map((value) => (
          <Button
            key={value}
            onClick={() => setStatus(value)}
            type={status === value ? 'primary' : 'default'}
          >
            {t(MAINTENANCE_STATUS_LABEL[value])}
          </Button>
        ))}
        {hasPermission('sys:erp:qc:maintenance:save') ? (
          <Button type="primary" onClick={() => setCreateOpen(true)}>
            {t('qc.maintenance.orderAdd')}
          </Button>
        ) : null}
      </Space>
      <Table<MaintenanceOrderView>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={data}
        pagination={false}
      />
      <OrderModal
        open={createOpen}
        equipment={equipment}
        plans={plans}
        onCancel={() => setCreateOpen(false)}
        onSaved={() => {
          setCreateOpen(false);
          setVersion((value) => value + 1);
          notify();
        }}
      />
      <AssignModal
        open={assigning !== null}
        order={assigning}
        onCancel={() => setAssigning(null)}
        onSaved={() => {
          setAssigning(null);
          setVersion((value) => value + 1);
        }}
      />
      <CompleteModal
        open={completing !== null}
        order={completing}
        onCancel={() => setCompleting(null)}
        onSaved={() => {
          setCompleting(null);
          setVersion((value) => value + 1);
          notify();
        }}
      />
    </Space>
  );
}

/** OEE 页签 */
function OeeTab({ equipment, ticket }: { equipment: EquipmentView[]; ticket: number }) {
  const { t } = useI18n();
  const [data, setData] = useState<OeeRecordView[]>([]);
  const [trend, setTrend] = useState<OeeTrendView[]>([]);
  const [shiftSummary, setShiftSummary] = useState<OeeShiftSummaryView[]>([]);
  const [lineSummary, setLineSummary] = useState<OeeLineSummaryView[]>([]);
  const [batches, setBatches] = useState<OeeCollectBatchView[]>([]);
  const [loading, setLoading] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [version, setVersion] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [page, trendRows, shiftRows, lineRows, batchPage] = await Promise.all([
        pageOee({ size: 50, keyword }),
        oeeTrend(keyword || undefined, 6),
        oeeShiftSummary(keyword || undefined),
        oeeLineSummary(keyword || undefined),
        pageOeeCollectBatches({ size: 10 }),
      ]);
      setData(page.records);
      setTrend(trendRows);
      setShiftSummary(shiftRows);
      setLineSummary(lineRows);
      setBatches(batchPage.records);
    } finally {
      setLoading(false);
    }
  }, [keyword]);

  useEffect(() => {
    void load();
  }, [load, version, ticket]);

  const rate = (value: number | undefined) => `${(Number(value ?? 0) * 100).toFixed(2)}%`;

  const columns: TableProps<OeeRecordView>['columns'] = [
    {
      title: t('qc.equipment.equipmentNo'),
      dataIndex: 'equipmentNo',
      key: 'equipmentNo',
      width: 150,
    },
    { title: t('qc.oee.recordDate'), dataIndex: 'recordDate', key: 'recordDate', width: 120 },
    {
      title: t('qc.oee.shift'),
      dataIndex: 'shift',
      key: 'shift',
      width: 90,
      render: (value) => labelFor(OEE_SHIFT_LABEL, value ? String(value) : 'UNSPECIFIED', t),
    },
    {
      title: t('qc.oee.productionLine'),
      dataIndex: 'productionLine',
      key: 'productionLine',
      width: 120,
      render: (value) => (value ? String(value) : '-'),
    },
    {
      title: t('qc.oee.plannedMinutesCol'),
      dataIndex: 'plannedMinutes',
      key: 'plannedMinutes',
      width: 110,
      render: quantity,
    },
    {
      title: t('qc.oee.runMinutesCol'),
      dataIndex: 'runMinutes',
      key: 'runMinutes',
      width: 110,
      render: quantity,
    },
    {
      title: t('qc.oee.stopReasonCol'),
      key: 'stopReason',
      width: 200,
      render: (_, record) => {
        const category = record.stopCategory
          ? labelFor(OEE_STOP_CATEGORY_LABEL, record.stopCategory, t)
          : '';
        const reason = record.stopReason ?? '';
        if (!category && !reason) return '-';
        return [category, reason].filter(Boolean).join(' / ');
      },
    },
    {
      title: t('qc.oee.outputQty'),
      dataIndex: 'outputQty',
      key: 'outputQty',
      width: 110,
      render: quantity,
    },
    {
      title: t('qc.oee.goodQty'),
      dataIndex: 'goodQty',
      key: 'goodQty',
      width: 110,
      render: quantity,
    },
    {
      title: t('qc.oee.availabilityRate'),
      dataIndex: 'availabilityRate',
      key: 'availabilityRate',
      width: 110,
      render: rate,
    },
    {
      title: t('qc.oee.performanceRate'),
      dataIndex: 'performanceRate',
      key: 'performanceRate',
      width: 110,
      render: rate,
    },
    {
      title: t('qc.oee.qualityRate'),
      dataIndex: 'qualityRate',
      key: 'qualityRate',
      width: 100,
      render: rate,
    },
    {
      title: 'OEE',
      dataIndex: 'oeeRate',
      key: 'oeeRate',
      width: 100,
      render: (value) => <Tag color="blue">{rate(value)}</Tag>,
    },
  ];

  const batchColumns: TableProps<OeeCollectBatchView>['columns'] = [
    { title: t('qc.oee.collectBatchNo'), dataIndex: 'batchNo', key: 'batchNo', width: 180 },
    { title: t('qc.oee.collectSource'), dataIndex: 'source', key: 'source', width: 100 },
    {
      title: t('qc.oee.collectRecordCount'),
      dataIndex: 'recordCount',
      key: 'recordCount',
      width: 100,
    },
    {
      title: t('qc.oee.collectSuccessCount'),
      dataIndex: 'successCount',
      key: 'successCount',
      width: 100,
    },
    {
      title: t('qc.oee.collectStatus'),
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (value) => (
        <Tag color={value === 'SUCCESS' ? 'green' : 'red'}>{String(value)}</Tag>
      ),
    },
    {
      title: t('qc.oee.collectTime'),
      dataIndex: 'collectTime',
      key: 'collectTime',
      width: 180,
    },
  ];

  const shiftSummaryColumns: TableProps<OeeShiftSummaryView>['columns'] = [
    {
      title: t('qc.oee.shift'),
      dataIndex: 'shift',
      key: 'shift',
      width: 100,
      render: (value) => labelFor(OEE_SHIFT_LABEL, String(value), t),
    },
    { title: t('qc.oee.recordCount'), dataIndex: 'recordCount', key: 'recordCount', width: 100 },
    {
      title: t('qc.oee.outputQty'),
      dataIndex: 'outputQty',
      key: 'outputQty',
      width: 110,
      render: quantity,
    },
    {
      title: t('qc.oee.goodQty'),
      dataIndex: 'goodQty',
      key: 'goodQty',
      width: 110,
      render: quantity,
    },
    {
      title: t('qc.oee.availabilityRate'),
      dataIndex: 'availabilityRate',
      key: 'availabilityRate',
      width: 120,
      render: rate,
    },
    {
      title: t('qc.oee.performanceRate'),
      dataIndex: 'performanceRate',
      key: 'performanceRate',
      width: 120,
      render: rate,
    },
    {
      title: t('qc.oee.qualityRate'),
      dataIndex: 'qualityRate',
      key: 'qualityRate',
      width: 110,
      render: rate,
    },
    {
      title: 'OEE',
      dataIndex: 'oeeRate',
      key: 'oeeRate',
      width: 100,
      render: (value) => <Tag color="blue">{rate(value)}</Tag>,
    },
  ];

  const lineSummaryColumns: TableProps<OeeLineSummaryView>['columns'] = [
    {
      title: t('qc.oee.productionLine'),
      dataIndex: 'productionLine',
      key: 'productionLine',
      width: 140,
      render: (value) =>
        value === 'UNSPECIFIED' ? t('qc.oee.lineUnspecified') : String(value),
    },
    { title: t('qc.oee.recordCount'), dataIndex: 'recordCount', key: 'recordCount', width: 100 },
    {
      title: t('qc.oee.outputQty'),
      dataIndex: 'outputQty',
      key: 'outputQty',
      width: 110,
      render: quantity,
    },
    {
      title: t('qc.oee.goodQty'),
      dataIndex: 'goodQty',
      key: 'goodQty',
      width: 110,
      render: quantity,
    },
    {
      title: t('qc.oee.availabilityRate'),
      dataIndex: 'availabilityRate',
      key: 'availabilityRate',
      width: 120,
      render: rate,
    },
    {
      title: t('qc.oee.performanceRate'),
      dataIndex: 'performanceRate',
      key: 'performanceRate',
      width: 120,
      render: rate,
    },
    {
      title: t('qc.oee.qualityRate'),
      dataIndex: 'qualityRate',
      key: 'qualityRate',
      width: 110,
      render: rate,
    },
    {
      title: 'OEE',
      dataIndex: 'oeeRate',
      key: 'oeeRate',
      width: 100,
      render: (value) => <Tag color="blue">{rate(value)}</Tag>,
    },
  ];

  const trendColumns: TableProps<OeeTrendView>['columns'] = [
    { title: t('qc.oee.period'), dataIndex: 'period', key: 'period', width: 100 },
    { title: t('qc.oee.recordCount'), dataIndex: 'recordCount', key: 'recordCount', width: 100 },
    {
      title: t('qc.oee.outputQty'),
      dataIndex: 'outputQty',
      key: 'outputQty',
      width: 110,
      render: quantity,
    },
    {
      title: t('qc.oee.goodQty'),
      dataIndex: 'goodQty',
      key: 'goodQty',
      width: 110,
      render: quantity,
    },
    {
      title: t('qc.oee.availabilityRate'),
      dataIndex: 'availabilityRate',
      key: 'availabilityRate',
      width: 120,
      render: rate,
    },
    {
      title: t('qc.oee.performanceRate'),
      dataIndex: 'performanceRate',
      key: 'performanceRate',
      width: 120,
      render: rate,
    },
    {
      title: t('qc.oee.qualityRate'),
      dataIndex: 'qualityRate',
      key: 'qualityRate',
      width: 110,
      render: rate,
    },
    {
      title: 'OEE',
      dataIndex: 'oeeRate',
      key: 'oeeRate',
      width: 100,
      render: (value) => <Tag color="blue">{rate(value)}</Tag>,
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Input.Search
          allowClear
          placeholder={t('qc.equipment.equipmentNo')}
          style={{ width: 240 }}
          onSearch={(value) => setKeyword(value)}
        />
        {hasPermission('sys:erp:qc:oee:record') ? (
          <Button type="primary" onClick={() => setModalOpen(true)}>
            {t('qc.oee.recordAction')}
          </Button>
        ) : null}
      </Space>
      <Table<OeeRecordView>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={data}
        pagination={false}
      />
      <Card size="small" title={t('qc.oee.lineSummaryTitle')}>
        <Table<OeeLineSummaryView>
          rowKey="productionLine"
          size="small"
          columns={lineSummaryColumns}
          dataSource={lineSummary}
          pagination={false}
        />
      </Card>
      <Card size="small" title={t('qc.oee.shiftSummaryTitle')}>
        <Table<OeeShiftSummaryView>
          rowKey="shift"
          size="small"
          columns={shiftSummaryColumns}
          dataSource={shiftSummary}
          pagination={false}
        />
      </Card>
      <Card size="small" title={t('qc.oee.trendTitle')}>
        <Table<OeeTrendView>
          rowKey="period"
          size="small"
          columns={trendColumns}
          dataSource={trend}
          pagination={false}
        />
      </Card>
      <Card size="small" title={t('qc.oee.collectBatchTitle')}>
        <Table<OeeCollectBatchView>
          rowKey="id"
          size="small"
          columns={batchColumns}
          dataSource={batches}
          pagination={false}
        />
      </Card>
      <OeeModal
        open={modalOpen}
        equipment={equipment}
        onCancel={() => setModalOpen(false)}
        onSaved={() => {
          setModalOpen(false);
          setVersion((value) => value + 1);
        }}
      />
    </Space>
  );
}

/** 设备备件页签 */
function SparePartTab({ equipment }: { equipment: EquipmentView[] }) {
  const { t } = useI18n();
  const [data, setData] = useState<SparePartView[]>([]);
  const [loading, setLoading] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [version, setVersion] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SparePartView | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageSpareParts({ size: 50, keyword });
      setData(page.records);
    } finally {
      setLoading(false);
    }
  }, [keyword]);

  useEffect(() => {
    void load();
  }, [load, version]);

  const columns: TableProps<SparePartView>['columns'] = [
    { title: t('qc.spare.spareNo'), dataIndex: 'spareNo', key: 'spareNo', width: 140 },
    { title: t('qc.spare.name'), dataIndex: 'name', key: 'name' },
    { title: t('qc.spare.spec'), dataIndex: 'spec', key: 'spec', width: 140 },
    { title: t('qc.spare.unit'), dataIndex: 'unit', key: 'unit', width: 90 },
    { title: t('qc.spare.equipment'), dataIndex: 'equipmentNo', key: 'equipmentNo', width: 150 },
    {
      title: t('qc.spare.stockQty'),
      dataIndex: 'stockQty',
      key: 'stockQty',
      width: 120,
      render: quantity,
    },
    {
      title: t('qc.spare.minQty'),
      dataIndex: 'minQty',
      key: 'minQty',
      width: 120,
      render: quantity,
    },
    {
      title: t('common.status'),
      key: 'lowStock',
      width: 100,
      render: (_, record) =>
        record.lowStock ? <Tag color="red">{t('qc.spare.lowStock')}</Tag> : '-',
    },
    { title: t('qc.spare.location'), dataIndex: 'location', key: 'location', width: 150 },
    { title: t('common.remark'), dataIndex: 'remark', key: 'remark' },
    {
      title: t('common.actions'),
      key: 'action',
      width: 100,
      render: (_, record) =>
        hasPermission('sys:erp:qc:equipment:update') ? (
          <Button
            type="link"
            size="small"
            onClick={() => {
              setEditing(record);
              setModalOpen(true);
            }}
          >
            {t('common.edit')}
          </Button>
        ) : null,
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Input.Search
          allowClear
          placeholder={t('qc.spare.searchPlaceholder')}
          style={{ width: 240 }}
          onSearch={(value) => setKeyword(value)}
        />
        {hasPermission('sys:erp:qc:equipment:add') ? (
          <Button
            type="primary"
            onClick={() => {
              setEditing(null);
              setModalOpen(true);
            }}
          >
            {t('qc.spare.createAction')}
          </Button>
        ) : null}
      </Space>
      <Table<SparePartView>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={data}
        pagination={false}
      />
      <SparePartModal
        open={modalOpen}
        equipment={equipment}
        initial={editing}
        onCancel={() => setModalOpen(false)}
        onSaved={() => {
          setModalOpen(false);
          setVersion((value) => value + 1);
        }}
      />
    </Space>
  );
}

/** 设备点检弹窗 */
function CheckModal({
  open,
  equipment,
  onCancel,
  onSaved,
}: {
  open: boolean;
  equipment: EquipmentView[];
  onCancel: () => void;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const [form] = Form.useForm<CheckFormValues>();
  const result = Form.useWatch('result', form);

  useEffect(() => {
    if (!open) return;
    form.resetFields();
    form.setFieldsValue({ checkDate: dayjs(), result: 'NORMAL' });
  }, [open, form]);

  const handleOk = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    const input: EquipmentCheckInput = {
      equipmentNo: values.equipmentNo,
      checkDate: values.checkDate.format('YYYY-MM-DD'),
      checker: values.checker,
      result: values.result,
      abnormalDesc: values.abnormalDesc,
      remark: values.remark,
    };
    await saveEquipmentCheck(input);
    message.success(t('qc.check.recorded'));
    onSaved();
  };

  return (
    <Modal
      open={open}
      title={t('qc.check.recordTitle')}
      width={640}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnHidden
    >
      <Form form={form} layout="vertical">
        <Space size="middle" wrap>
          <Form.Item
            name="equipmentNo"
            label={t('qc.equipment.equipmentLabel')}
            rules={[{ required: true, message: t('qc.equipment.equipmentRequired') }]}
          >
            <EquipmentSelect equipment={equipment} />
          </Form.Item>
          <Form.Item
            name="checkDate"
            label={t('qc.check.checkDate')}
            rules={[{ required: true, message: t('qc.check.checkDateRequired') }]}
          >
            <DatePicker format="YYYY-MM-DD" />
          </Form.Item>
          <Form.Item
            name="checker"
            label={t('qc.check.checker')}
            rules={[{ required: true, message: t('qc.check.checkerRequired') }]}
          >
            <Input maxLength={64} style={{ width: 160 }} />
          </Form.Item>
          <Form.Item
            name="result"
            label={t('qc.check.result')}
            rules={[{ required: true }]}
          >
            <Select
              style={{ width: 130 }}
              options={Object.entries(EQUIPMENT_CHECK_RESULT_LABEL).map(([value, key]) => ({
                value,
                label: t(key),
              }))}
            />
          </Form.Item>
        </Space>
        <Form.Item
          name="abnormalDesc"
          label={t('qc.check.abnormalDesc')}
          rules={[
            {
              required: result === 'ABNORMAL',
              message: t('qc.check.abnormalDescRequired'),
            },
          ]}
        >
          <Input.TextArea rows={2} maxLength={255} />
        </Form.Item>
        <Form.Item name="remark" label={t('common.remark')}>
          <Input.TextArea rows={2} maxLength={255} />
        </Form.Item>
      </Form>
    </Modal>
  );
}

/** 设备点检页签 */
function CheckTab({ equipment, ticket }: { equipment: EquipmentView[]; ticket: number }) {
  const { t } = useI18n();
  const [data, setData] = useState<EquipmentCheckView[]>([]);
  const [loading, setLoading] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [result, setResult] = useState<string | undefined>();
  const [version, setVersion] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageEquipmentChecks({ size: 50, keyword, status: result });
      setData(page.records);
    } finally {
      setLoading(false);
    }
  }, [keyword, result]);

  useEffect(() => {
    void load();
  }, [load, version, ticket]);

  const columns: TableProps<EquipmentCheckView>['columns'] = [
    { title: t('qc.check.checkNo'), dataIndex: 'checkNo', key: 'checkNo', width: 170 },
    {
      title: t('qc.equipment.equipmentNo'),
      dataIndex: 'equipmentNo',
      key: 'equipmentNo',
      width: 150,
    },
    { title: t('qc.check.checkDate'), dataIndex: 'checkDate', key: 'checkDate', width: 120 },
    { title: t('qc.check.checker'), dataIndex: 'checker', key: 'checker', width: 120 },
    {
      title: t('qc.check.result'),
      dataIndex: 'result',
      key: 'result',
      width: 100,
      render: (value) => (
        <Tag color={value === 'ABNORMAL' ? 'red' : 'green'}>
          {labelFor(EQUIPMENT_CHECK_RESULT_LABEL, String(value), t)}
        </Tag>
      ),
    },
    { title: t('qc.check.abnormalDesc'), dataIndex: 'abnormalDesc', key: 'abnormalDesc' },
    { title: t('common.remark'), dataIndex: 'remark', key: 'remark' },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Input.Search
          allowClear
          placeholder={t('qc.check.searchPlaceholder')}
          style={{ width: 260 }}
          onSearch={(value) => setKeyword(value)}
        />
        <Button onClick={() => setResult(undefined)} type={result ? 'default' : 'primary'}>
          {t('common.all')}
        </Button>
        {['NORMAL', 'ABNORMAL'].map((value) => (
          <Button
            key={value}
            onClick={() => setResult(value)}
            type={result === value ? 'primary' : 'default'}
          >
            {t(EQUIPMENT_CHECK_RESULT_LABEL[value])}
          </Button>
        ))}
        {hasPermission('sys:erp:qc:equipment:add') ? (
          <Button type="primary" onClick={() => setModalOpen(true)}>
            {t('qc.check.recordAction')}
          </Button>
        ) : null}
      </Space>
      <Table<EquipmentCheckView>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={data}
        pagination={false}
      />
      <CheckModal
        open={modalOpen}
        equipment={equipment}
        onCancel={() => setModalOpen(false)}
        onSaved={() => {
          setModalOpen(false);
          setVersion((value) => value + 1);
        }}
      />
    </Space>
  );
}

/** 设备与保养页 */
export default function QcEquipmentPage() {
  const { t } = useI18n();
  const [tab, setTab] = useState('equipment');
  const [equipment, setEquipment] = useState<EquipmentView[]>([]);
  const [plans, setPlans] = useState<MaintenancePlanView[]>([]);
  const [ticket, setTicket] = useState(0);

  const loadOptions = useCallback(async () => {
    const [equipmentPage, planPage] = await Promise.all([
      pageEquipment({ size: 200 }),
      pageMaintenancePlans({ size: 200 }),
    ]);
    setEquipment(equipmentPage.records);
    setPlans(planPage.records);
  }, []);

  useEffect(() => {
    void loadOptions();
  }, [loadOptions, ticket]);

  return (
    <Tabs
      activeKey={tab}
      onChange={setTab}
      items={[
        { key: 'equipment', label: t('qc.equipment.tabTitle'), children: <EquipmentTab /> },
        {
          key: 'check',
          label: t('qc.check.tabTitle'),
          children: <CheckTab equipment={equipment} ticket={ticket} />,
        },
        {
          key: 'plan',
          label: t('qc.maintenance.tabTitle'),
          children: (
            <PlanTab
              equipment={equipment}
              notify={() => {
                setTicket((value) => value + 1);
              }}
            />
          ),
        },
        {
          key: 'order',
          label: t('qc.maintenance.orderTabTitle'),
          children: (
            <OrderTab
              equipment={equipment}
              plans={plans}
              ticket={ticket}
              notify={() => {
                setTicket((value) => value + 1);
              }}
            />
          ),
        },
        {
          key: 'oee',
          label: t('qc.oee.tabTitle'),
          children: <OeeTab equipment={equipment} ticket={ticket} />,
        },
        {
          key: 'spare',
          label: t('qc.spare.tabTitle'),
          children: <SparePartTab equipment={equipment} />,
        },
      ]}
    />
  );
}
