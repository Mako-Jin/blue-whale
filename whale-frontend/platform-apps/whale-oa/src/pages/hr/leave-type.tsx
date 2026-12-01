// OA 假期类型管理页：分页表格 + 新增/编辑弹窗 + 启用停用开关
import { useCallback, useEffect, useState } from 'react';
import {
  App,
  Button,
  Form,
  Input,
  InputNumber,
  Modal,
  Select,
  Space,
  Switch,
  Table,
  Tag,
} from 'antd';
import type { TableProps } from 'antd';
import {
  createLeaveType,
  pageLeaveTypes,
  toggleLeaveType,
  updateLeaveType,
  type LeaveTypeSaveCommand,
  type LeaveTypeUnit,
  type LeaveTypeView,
} from '../../api/hr';
import { hasPermission } from '../../utils/permission';
import { useI18n } from '../../i18n';
import { tt } from '../../i18n/t';
import type { MessageKey } from '../../i18n/messages';

/** 计量单位文案 */
const UNIT_LABEL: Record<LeaveTypeUnit, MessageKey> = {
  DAY: 'hr.leaveType.unit.DAY',
  HOUR: 'hr.leaveType.unit.HOUR',
};

/** 表单字段 */
interface FormValues {
  code: string;
  name: string;
  unit: LeaveTypeUnit;
  annualQuota: number;
  minUnit: number;
  requiresAttachment?: boolean;
  allowNegative?: boolean;
  enabled?: boolean;
  sortNo?: number;
  remark?: string;
}

/** 查询条件 */
interface Query {
  current: number;
  size: number;
  code: string;
  name: string;
  enabled?: boolean;
}

export default function LeaveTypeCenter() {
  const { message } = App.useApp();
  const { t } = useI18n();
  const [form] = Form.useForm<FormValues>();
  const [data, setData] = useState<LeaveTypeView[]>([]);
  const [total, setTotal] = useState(0);
  const [query, setQuery] = useState<Query>({ current: 1, size: 10, code: '', name: '' });
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<LeaveTypeView | null>(null);

  const canEdit = hasPermission('sys:oa:hr:leave-type:edit');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageLeaveTypes({
        current: query.current,
        size: query.size,
        code: query.code || undefined,
        name: query.name || undefined,
        enabled: query.enabled,
      });
      setData(page.records);
      setTotal(page.total);
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('hr.leaveType.queryFailed'));
      setData([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [query, message]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!modalOpen) {
      return;
    }
    if (editing) {
      form.setFieldsValue({
        code: editing.code,
        name: editing.name,
        unit: editing.unit,
        annualQuota: editing.annualQuota,
        minUnit: editing.minUnit,
        requiresAttachment: editing.requiresAttachment,
        allowNegative: editing.allowNegative,
        enabled: editing.enabled,
        sortNo: editing.sortNo,
        remark: editing.remark,
      });
    } else {
      form.resetFields();
      form.setFieldsValue({
        unit: 'DAY',
        annualQuota: 0,
        minUnit: 0.5,
        requiresAttachment: false,
        allowNegative: false,
        enabled: true,
        sortNo: 0,
      });
    }
  }, [modalOpen, editing, form]);

  const openCreate = () => {
    setEditing(null);
    setModalOpen(true);
  };

  const openEdit = (record: LeaveTypeView) => {
    setEditing(record);
    setModalOpen(true);
  };

  const handleOk = async () => {
    const values = await form.validateFields();
    const payload: LeaveTypeSaveCommand = {
      code: values.code.trim(),
      name: values.name.trim(),
      unit: values.unit,
      annualQuota: values.annualQuota,
      minUnit: values.minUnit,
      requiresAttachment: values.requiresAttachment,
      allowNegative: values.allowNegative,
      enabled: values.enabled,
      sortNo: values.sortNo,
      remark: values.remark?.trim() || undefined,
    };
    try {
      if (editing) {
        await updateLeaveType(editing.id, payload);
      } else {
        await createLeaveType(payload);
      }
      message.success(t('leave.saveSuccess'));
      setModalOpen(false);
      setEditing(null);
      await load();
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('hr.leaveType.saveFailed'));
    }
  };

  const changeEnabled = async (record: LeaveTypeView, enabled: boolean) => {
    try {
      await toggleLeaveType(record.id, enabled);
      message.success(enabled ? t('hr.leaveType.enabledState') : t('hr.leaveType.disabledState'));
      await load();
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('hr.leaveType.toggleFailed'));
    }
  };

  const columns: TableProps<LeaveTypeView>['columns'] = [
    { title: t('common.code'), dataIndex: 'code', key: 'code', width: 160 },
    { title: t('common.name'), dataIndex: 'name', key: 'name' },
    {
      title: t('hr.leaveType.unit'),
      dataIndex: 'unit',
      key: 'unit',
      width: 90,
      render: (value: LeaveTypeUnit) => (UNIT_LABEL[value] ? t(UNIT_LABEL[value]) : value),
    },
    {
      title: t('hr.leaveType.annualQuota'),
      dataIndex: 'annualQuota',
      key: 'annualQuota',
      width: 110,
    },
    { title: t('hr.leaveType.minUnit'), dataIndex: 'minUnit', key: 'minUnit', width: 110 },
    {
      title: t('hr.leaveType.requiresAttachment'),
      dataIndex: 'requiresAttachment',
      key: 'requiresAttachment',
      width: 90,
      render: (value?: boolean) => (
        <Tag color={value ? 'blue' : 'default'}>{value ? t('common.yes') : t('common.no')}</Tag>
      ),
    },
    {
      title: t('hr.leaveType.allowNegative'),
      dataIndex: 'allowNegative',
      key: 'allowNegative',
      width: 110,
      render: (value?: boolean) => (
        <Tag color={value ? 'orange' : 'default'}>{value ? t('common.yes') : t('common.no')}</Tag>
      ),
    },
    {
      title: t('common.enabled'),
      dataIndex: 'enabled',
      key: 'enabled',
      width: 90,
      render: (value: boolean | undefined, record) => (
        <Switch
          checked={Boolean(value)}
          disabled={!canEdit}
          onChange={(checked) => void changeEnabled(record, checked)}
        />
      ),
    },
    { title: t('hr.leaveType.sortNo'), dataIndex: 'sortNo', key: 'sortNo', width: 80 },
    {
      title: t('common.actions'),
      key: 'action',
      width: 100,
      render: (_value, record) =>
        canEdit ? (
          <Button type="link" size="small" onClick={() => openEdit(record)}>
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
          placeholder={t('hr.leaveType.searchCode')}
          style={{ width: 200 }}
          onSearch={(value) => setQuery((prev) => ({ ...prev, current: 1, code: value.trim() }))}
        />
        <Input.Search
          allowClear
          placeholder={t('hr.leaveType.searchName')}
          style={{ width: 200 }}
          onSearch={(value) => setQuery((prev) => ({ ...prev, current: 1, name: value.trim() }))}
        />
        <Select
          allowClear
          placeholder={t('hr.leaveType.enabledStatus')}
          style={{ width: 140 }}
          value={query.enabled}
          options={[
            { label: t('hr.leaveType.enabledState'), value: true },
            { label: t('hr.leaveType.disabledState'), value: false },
          ]}
          onChange={(value) =>
            setQuery((prev) => ({ ...prev, current: 1, enabled: value ?? undefined }))
          }
        />
        {canEdit ? (
          <Button type="primary" onClick={openCreate}>
            {t('hr.leaveType.modal.create')}
          </Button>
        ) : null}
        <Button onClick={() => void load()}>{t('common.refresh')}</Button>
      </Space>
      <Table<LeaveTypeView>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={data}
        pagination={{
          current: query.current,
          pageSize: query.size,
          total,
          showSizeChanger: true,
          onChange: (page, pageSize) =>
            setQuery((prev) => ({ ...prev, current: page, size: pageSize })),
        }}
      />
      <Modal
        open={modalOpen}
        title={editing ? t('hr.leaveType.modal.edit') : t('hr.leaveType.modal.create')}
        onOk={() => void handleOk()}
        onCancel={() => {
          setModalOpen(false);
          setEditing(null);
        }}
        destroyOnClose
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="code"
            label={t('common.code')}
            rules={[
              { required: true, message: t('hr.leaveType.pleaseInputCode') },
              {
                pattern: /^[A-Z][A-Z0-9_]*$/,
                message: t('hr.leaveType.codePattern'),
              },
            ]}
          >
            <Input placeholder={t('hr.leaveType.codePlaceholder')} maxLength={32} />
          </Form.Item>
          <Form.Item
            name="name"
            label={t('common.name')}
            rules={[{ required: true, message: t('hr.leaveType.pleaseInputName') }]}
          >
            <Input placeholder={t('hr.leaveType.namePlaceholder')} maxLength={64} />
          </Form.Item>
          <Form.Item
            name="unit"
            label={t('hr.leaveType.unitLabel')}
            rules={[{ required: true, message: t('hr.leaveType.pleaseSelectUnit') }]}
          >
            <Select
              options={[
                { label: t('hr.leaveType.unit.DAY'), value: 'DAY' },
                { label: t('hr.leaveType.unit.HOUR'), value: 'HOUR' },
              ]}
            />
          </Form.Item>
          <Form.Item
            name="annualQuota"
            label={t('hr.leaveType.annualQuota')}
            rules={[{ required: true, message: t('hr.leaveType.pleaseInputAnnualQuota') }]}
          >
            <InputNumber style={{ width: '100%' }} min={0} precision={2} />
          </Form.Item>
          <Form.Item
            name="minUnit"
            label={t('hr.leaveType.minUnitLabel')}
            rules={[{ required: true, message: t('hr.leaveType.pleaseInputMinUnit') }]}
          >
            <InputNumber style={{ width: '100%' }} min={0.01} step={0.01} precision={2} />
          </Form.Item>
          <Form.Item
            name="requiresAttachment"
            label={t('hr.leaveType.requiresAttachmentUpload')}
            valuePropName="checked"
          >
            <Switch />
          </Form.Item>
          <Form.Item
            name="allowNegative"
            label={t('hr.leaveType.allowNegative')}
            valuePropName="checked"
          >
            <Switch />
          </Form.Item>
          <Form.Item name="enabled" label={t('common.enabled')} valuePropName="checked">
            <Switch />
          </Form.Item>
          <Form.Item name="sortNo" label={t('hr.leaveType.sortNoLabel')}>
            <InputNumber style={{ width: '100%' }} min={0} precision={0} />
          </Form.Item>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={2} maxLength={255} showCount placeholder={t('hr.optional')} />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}
