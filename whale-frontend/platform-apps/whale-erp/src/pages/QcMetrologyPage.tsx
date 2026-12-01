// ERP 计量器具页：量具台账、校准计划与校准记录
import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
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
  Tabs,
  Tag,
  message,
} from 'antd';
import type { TableProps } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import {
  ENABLED_STATUS_LABEL,
  LOAN_STATUS_LABEL,
  QC_RESULT_LABEL,
  calibrate,
  createCalibrationPlan,
  createTool,
  createToolLoan,
  freezeOverdueTools,
  listExpiringTools,
  pageCalibrationPlans,
  pageCalibrationRecords,
  pageToolLoans,
  pageTools,
  qcStatusColor,
  returnToolLoan,
  updateCalibrationPlan,
  updateTool,
  type CalibrationDueView,
  type CalibrationPlanView,
  type CalibrationRecordView,
  type MeasuringToolView,
  type ToolLoanView,
} from '../api/qc';
import { useI18n } from '../i18n';
import type { MessageKey } from '../i18n/messages';
import { hasPermission } from '../utils/permission';

/** 枚举表取文案：未登记的枚举原样返回，便于新枚举灰显而不是报错 */
function labelFor(
  table: Record<string, MessageKey>,
  value: string | undefined,
  translate: (key: MessageKey) => string,
): string {
  const key = value ? table[value] : undefined;
  return key ? translate(key) : value || '-';
}

/** 量具表单值 */
interface ToolFormValues {
  toolNo: string;
  name: string;
  toolType?: string;
  precisionValue?: string;
  calibrationCycleMonths?: number;
  lastCalibrationDate?: Dayjs;
  nextCalibrationDate?: Dayjs;
  calibrationOrg?: string;
  certificateUrl?: string;
  status: string;
  remark?: string;
}

/** 校准计划表单值 */
interface PlanFormValues {
  toolNo: string;
  cycleMonths?: number;
  nextDate: Dayjs;
  status: string;
  remark?: string;
}

/** 借出登记表单值 */
interface LoanFormValues {
  toolNo: string;
  borrower: string;
  loanDate: Dayjs;
  expectedReturnDate?: Dayjs;
  remark?: string;
}

/** 归还登记表单值 */
interface ReturnFormValues {
  returnDate: Dayjs;
}

/** 校准记录表单值 */
interface RecordFormValues {
  toolNo: string;
  planId?: number;
  calibrationDate: Dayjs;
  result: string;
  certificateNo?: string;
  remark?: string;
}

/** 量具下拉 */
function ToolSelect({ tools }: { tools: MeasuringToolView[] }) {
  const { t } = useI18n();
  return (
    <Select
      showSearch
      optionFilterProp="label"
      placeholder={t('qc.tool.selectTool')}
      style={{ width: 210 }}
      options={tools.map((tool) => ({
        value: tool.toolNo,
        label: `${tool.toolNo} ${tool.name}`,
      }))}
    />
  );
}

/** 量具弹窗 */
function ToolModal({
  open,
  initial,
  onCancel,
  onSaved,
}: {
  open: boolean;
  initial: MeasuringToolView | null;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const [form] = Form.useForm<ToolFormValues>();

  useEffect(() => {
    if (!open) return;
    form.resetFields();
    if (initial) {
      form.setFieldsValue({
        toolNo: initial.toolNo,
        name: initial.name,
        toolType: initial.toolType,
        precisionValue: initial.precisionValue,
        calibrationCycleMonths: initial.calibrationCycleMonths,
        lastCalibrationDate: initial.lastCalibrationDate
          ? dayjs(initial.lastCalibrationDate)
          : undefined,
        nextCalibrationDate: initial.nextCalibrationDate
          ? dayjs(initial.nextCalibrationDate)
          : undefined,
        calibrationOrg: initial.calibrationOrg,
        certificateUrl: initial.certificateUrl,
        status: initial.status,
        remark: initial.remark,
      });
    } else {
      form.setFieldsValue({
        calibrationCycleMonths: 12,
        status: 'ACTIVE',
        lastCalibrationDate: dayjs(),
      });
    }
  }, [open, initial, form]);

  const handleOk = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    const input = {
      toolNo: values.toolNo,
      name: values.name,
      toolType: values.toolType,
      precisionValue: values.precisionValue,
      calibrationCycleMonths: Number(values.calibrationCycleMonths ?? 0),
      lastCalibrationDate: values.lastCalibrationDate?.format('YYYY-MM-DD'),
      nextCalibrationDate: values.nextCalibrationDate?.format('YYYY-MM-DD'),
      calibrationOrg: values.calibrationOrg,
      certificateUrl: values.certificateUrl,
      status: values.status,
      remark: values.remark,
    };
    if (initial) {
      await updateTool(initial.toolNo, input);
      message.success(t('qc.tool.updated'));
    } else {
      await createTool(input);
      message.success(t('qc.tool.created'));
    }
    onSaved();
  };

  return (
    <Modal
      open={open}
      title={initial ? t('qc.tool.editTitle') : t('qc.tool.addTitle')}
      width={680}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnHidden
    >
      <Form form={form} layout="vertical">
        <Space size="middle" wrap>
          <Form.Item
            name="toolNo"
            label={t('qc.tool.toolNo')}
            rules={[{ required: true, message: t('qc.tool.toolNoRequired') }]}
          >
            <Input maxLength={64} disabled={initial !== null} style={{ width: 190 }} />
          </Form.Item>
          <Form.Item
            name="name"
            label={t('qc.tool.name')}
            rules={[{ required: true, message: t('qc.tool.nameRequired') }]}
          >
            <Input maxLength={128} style={{ width: 220 }} />
          </Form.Item>
          <Form.Item name="toolType" label={t('qc.tool.toolType')}>
            <Input maxLength={64} style={{ width: 160 }} />
          </Form.Item>
          <Form.Item name="precisionValue" label={t('qc.tool.precisionValue')}>
            <Input maxLength={64} style={{ width: 160 }} />
          </Form.Item>
          <Form.Item
            name="calibrationCycleMonths"
            label={t('qc.tool.cycleMonths')}
            rules={[{ required: true, message: t('qc.tool.cycleMonthsRequired') }]}
          >
            <InputNumber min={1} precision={0} style={{ width: 140 }} />
          </Form.Item>
          <Form.Item name="status" label={t('common.status')}>
            <Select
              style={{ width: 130 }}
              options={Object.entries(ENABLED_STATUS_LABEL).map(([value, key]) => ({
                value,
                label: t(key),
              }))}
            />
          </Form.Item>
          <Form.Item name="lastCalibrationDate" label={t('qc.calibration.lastDate')}>
            <DatePicker format="YYYY-MM-DD" />
          </Form.Item>
          <Form.Item name="nextCalibrationDate" label={t('qc.calibration.nextDate')}>
            <DatePicker format="YYYY-MM-DD" />
          </Form.Item>
          <Form.Item name="calibrationOrg" label={t('qc.tool.calibrationOrg')}>
            <Input maxLength={128} style={{ width: 200 }} />
          </Form.Item>
          <Form.Item name="certificateUrl" label={t('qc.tool.certificateUrl')}>
            <Input maxLength={512} style={{ width: 320 }} placeholder="https://" />
          </Form.Item>
        </Space>
        <Form.Item name="remark" label={t('common.remark')}>
          <Input.TextArea rows={2} maxLength={255} />
        </Form.Item>
      </Form>
    </Modal>
  );
}

/** 校准计划弹窗 */
function PlanModal({
  open,
  initial,
  tools,
  onCancel,
  onSaved,
}: {
  open: boolean;
  initial: CalibrationPlanView | null;
  tools: MeasuringToolView[];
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
        toolNo: initial.toolNo,
        cycleMonths: initial.cycleMonths,
        nextDate: dayjs(initial.nextDate),
        status: initial.status,
        remark: initial.remark,
      });
    } else {
      form.setFieldsValue({ cycleMonths: 12, nextDate: dayjs().add(1, 'year'), status: 'ACTIVE' });
    }
  }, [open, initial, form]);

  const handleOk = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    const input = {
      toolNo: values.toolNo,
      cycleMonths: Number(values.cycleMonths ?? 0),
      nextDate: values.nextDate.format('YYYY-MM-DD'),
      status: values.status,
      remark: values.remark,
    };
    if (initial) {
      await updateCalibrationPlan(initial.id, input);
      message.success(t('qc.calibration.planUpdated'));
    } else {
      await createCalibrationPlan(input);
      message.success(t('qc.calibration.planCreated'));
    }
    onSaved();
  };

  return (
    <Modal
      open={open}
      title={initial ? t('qc.calibration.planEditTitle') : t('qc.calibration.planAdd')}
      width={620}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnHidden
    >
      <Form form={form} layout="vertical">
        <Space size="middle" wrap>
          <Form.Item
            name="toolNo"
            label={t('qc.tool.toolLabel')}
            rules={[{ required: true, message: t('qc.tool.toolRequired') }]}
          >
            <ToolSelect tools={tools} />
          </Form.Item>
          <Form.Item
            name="cycleMonths"
            label={t('qc.tool.cycleMonths')}
            rules={[{ required: true, message: t('qc.tool.cycleMonthsRequired') }]}
          >
            <InputNumber min={1} precision={0} style={{ width: 140 }} />
          </Form.Item>
          <Form.Item
            name="nextDate"
            label={t('qc.calibration.nextDate')}
            rules={[{ required: true, message: t('qc.calibration.nextDateRequired') }]}
          >
            <DatePicker format="YYYY-MM-DD" />
          </Form.Item>
          <Form.Item name="status" label={t('common.status')}>
            <Select
              style={{ width: 130 }}
              options={Object.entries(ENABLED_STATUS_LABEL).map(([value, key]) => ({
                value,
                label: t(key),
              }))}
            />
          </Form.Item>
        </Space>
        <Form.Item name="remark" label={t('common.remark')}>
          <Input.TextArea rows={2} maxLength={255} />
        </Form.Item>
      </Form>
    </Modal>
  );
}

/** 校准登记弹窗 */
function CalibrateModal({
  open,
  tools,
  plans,
  onCancel,
  onSaved,
}: {
  open: boolean;
  tools: MeasuringToolView[];
  plans: CalibrationPlanView[];
  onCancel: () => void;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const [form] = Form.useForm<RecordFormValues>();
  const toolNo = Form.useWatch('toolNo', form);

  useEffect(() => {
    if (!open) return;
    form.resetFields();
    form.setFieldsValue({ calibrationDate: dayjs(), result: 'PASS' });
  }, [open, form]);

  const handleOk = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    await calibrate({
      toolNo: values.toolNo,
      planId: values.planId,
      calibrationDate: values.calibrationDate.format('YYYY-MM-DD'),
      result: values.result,
      certificateNo: values.certificateNo,
      remark: values.remark,
    });
    message.success(
      values.result === 'PASS' ? t('qc.calibration.passSaved') : t('qc.calibration.failSaved'),
    );
    onSaved();
  };

  const planOptions = plans
    .filter((plan) => (toolNo ? plan.toolNo === toolNo : true))
    .map((plan) => ({
      value: plan.id,
      label: `${plan.planNo} (${t('qc.common.next')} ${plan.nextDate})`,
    }));

  return (
    <Modal
      open={open}
      title={t('qc.calibration.recordTitle')}
      width={640}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnHidden
    >
      <Form form={form} layout="vertical">
        <Space size="middle" wrap>
          <Form.Item
            name="toolNo"
            label={t('qc.tool.toolLabel')}
            rules={[{ required: true, message: t('qc.tool.toolRequired') }]}
          >
            <ToolSelect tools={tools} />
          </Form.Item>
          <Form.Item name="planId" label={t('qc.calibration.planLabel')}>
            <Select
              allowClear
              placeholder={t('qc.common.planPlaceholder')}
              style={{ width: 230 }}
              options={planOptions}
            />
          </Form.Item>
          <Form.Item
            name="calibrationDate"
            label={t('qc.calibration.date')}
            rules={[{ required: true, message: t('qc.calibration.dateRequired') }]}
          >
            <DatePicker format="YYYY-MM-DD" />
          </Form.Item>
          <Form.Item name="result" label={t('qc.calibration.result')} rules={[{ required: true }]}>
            <Select
              style={{ width: 130 }}
              options={Object.entries(QC_RESULT_LABEL).map(([value, key]) => ({
                value,
                label: t(key),
              }))}
            />
          </Form.Item>
          <Form.Item name="certificateNo" label={t('qc.calibration.certificateNo')}>
            <Input maxLength={64} style={{ width: 200 }} />
          </Form.Item>
        </Space>
        <Form.Item name="remark" label={t('common.remark')}>
          <Input.TextArea rows={2} maxLength={255} />
        </Form.Item>
      </Form>
    </Modal>
  );
}

/** 借出登记弹窗 */
function LoanModal({
  open,
  tools,
  onCancel,
  onSaved,
}: {
  open: boolean;
  tools: MeasuringToolView[];
  onCancel: () => void;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const [form] = Form.useForm<LoanFormValues>();

  useEffect(() => {
    if (!open) return;
    form.resetFields();
    form.setFieldsValue({ loanDate: dayjs() });
  }, [open, form]);

  const handleOk = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    await createToolLoan({
      toolNo: values.toolNo,
      borrower: values.borrower,
      loanDate: values.loanDate.format('YYYY-MM-DD'),
      expectedReturnDate: values.expectedReturnDate?.format('YYYY-MM-DD'),
      remark: values.remark,
    });
    message.success(t('qc.loan.created'));
    onSaved();
  };

  return (
    <Modal
      open={open}
      title={t('qc.loan.createTitle')}
      width={620}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnHidden
    >
      <Form form={form} layout="vertical">
        <Space size="middle" wrap>
          <Form.Item
            name="toolNo"
            label={t('qc.tool.toolLabel')}
            rules={[{ required: true, message: t('qc.loan.toolRequired') }]}
          >
            <ToolSelect tools={tools} />
          </Form.Item>
          <Form.Item
            name="borrower"
            label={t('qc.loan.borrower')}
            rules={[{ required: true, message: t('qc.loan.borrowerRequired') }]}
          >
            <Input maxLength={64} style={{ width: 160 }} />
          </Form.Item>
          <Form.Item
            name="loanDate"
            label={t('qc.loan.loanDate')}
            rules={[{ required: true, message: t('qc.loan.loanDateRequired') }]}
          >
            <DatePicker format="YYYY-MM-DD" />
          </Form.Item>
          <Form.Item name="expectedReturnDate" label={t('qc.loan.expectedReturnDate')}>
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

/** 归还登记弹窗 */
function ReturnLoanModal({
  loan,
  onCancel,
  onSaved,
}: {
  loan: ToolLoanView | null;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const [form] = Form.useForm<ReturnFormValues>();

  useEffect(() => {
    if (!loan) return;
    form.resetFields();
    form.setFieldsValue({ returnDate: dayjs() });
  }, [loan, form]);

  const handleOk = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values || !loan) return;
    await returnToolLoan(loan.id, values.returnDate.format('YYYY-MM-DD'));
    message.success(t('qc.loan.returned'));
    onSaved();
  };

  return (
    <Modal
      open={loan !== null}
      title={loan ? t('qc.loan.returnTitleNo', { no: loan.loanNo }) : t('qc.loan.returnTitle')}
      width={420}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnHidden
    >
      <Form form={form} layout="vertical">
        <Form.Item
          name="returnDate"
          label={t('qc.loan.returnDate')}
          rules={[{ required: true, message: t('qc.loan.returnDateRequired') }]}
        >
          <DatePicker format="YYYY-MM-DD" style={{ width: '100%' }} />
        </Form.Item>
      </Form>
    </Modal>
  );
}

/** 量具台账页签 */
function ToolTab({ notify }: { notify: () => void }) {
  const { t } = useI18n();
  const [data, setData] = useState<MeasuringToolView[]>([]);
  const [due, setDue] = useState<CalibrationDueView[]>([]);
  const [loading, setLoading] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [status, setStatus] = useState<string | undefined>();
  const [version, setVersion] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<MeasuringToolView | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [page, expiring] = await Promise.all([
        pageTools({ size: 50, keyword, status }),
        listExpiringTools(),
      ]);
      setData(page.records);
      setDue(expiring);
    } finally {
      setLoading(false);
    }
  }, [keyword, status]);

  useEffect(() => {
    void load();
  }, [load, version]);

  const columns: TableProps<MeasuringToolView>['columns'] = [
    { title: t('qc.tool.toolNo'), dataIndex: 'toolNo', key: 'toolNo', width: 140 },
    { title: t('qc.tool.name'), dataIndex: 'name', key: 'name' },
    { title: t('common.type'), dataIndex: 'toolType', key: 'toolType', width: 120 },
    {
      title: t('qc.tool.precisionValue'),
      dataIndex: 'precisionValue',
      key: 'precisionValue',
      width: 130,
    },
    {
      title: t('qc.tool.cycleMonths'),
      dataIndex: 'calibrationCycleMonths',
      key: 'calibrationCycleMonths',
      width: 130,
    },
    {
      title: t('qc.calibration.lastShort'),
      dataIndex: 'lastCalibrationDate',
      key: 'lastCalibrationDate',
      width: 120,
    },
    {
      title: t('qc.calibration.nextShort'),
      dataIndex: 'nextCalibrationDate',
      key: 'nextCalibrationDate',
      width: 140,
      render: (value) => {
        if (!value) return '-';
        const overdue = dayjs(String(value)).isBefore(dayjs(), 'day');
        return <Tag color={overdue ? 'red' : 'default'}>{String(value)}</Tag>;
      },
    },
    {
      title: t('qc.tool.calibrationOrg'),
      dataIndex: 'calibrationOrg',
      key: 'calibrationOrg',
      width: 150,
    },
    {
      title: t('qc.tool.certificateUrl'),
      dataIndex: 'certificateUrl',
      key: 'certificateUrl',
      width: 160,
      render: (value) =>
        value ? (
          <a href={String(value)} target="_blank" rel="noreferrer">
            {t('qc.tool.certificateView')}
          </a>
        ) : (
          '-'
        ),
    },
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
        hasPermission('sys:erp:qc:metrology:update') ? (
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

  const overdueCount = due.filter((item) => item.overdue).length;
  const expiringCount = due.length - overdueCount;

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Input.Search
          allowClear
          placeholder={t('qc.tool.searchPlaceholder')}
          style={{ width: 240 }}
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
        {hasPermission('sys:erp:qc:metrology:add') ? (
          <Button
            type="primary"
            onClick={() => {
              setEditing(null);
              setModalOpen(true);
            }}
          >
            {t('qc.tool.addAction')}
          </Button>
        ) : null}
        {hasPermission('sys:erp:qc:metrology:update') ? (
          <Popconfirm
            title={t('qc.tool.freezeOverdueConfirm')}
            onConfirm={async () => {
              const count = await freezeOverdueTools();
              message.success(t('qc.tool.freezeOverdueDone', { count }));
              setVersion((value) => value + 1);
              notify();
            }}
          >
            <Button danger>{t('qc.tool.freezeOverdueAction')}</Button>
          </Popconfirm>
        ) : null}
      </Space>
      {due.length > 0 ? (
        <Alert
          type={overdueCount > 0 ? 'error' : 'warning'}
          showIcon
          message={t('qc.tool.calibrationAlert', { days: 30 })}
          description={
            <Space direction="vertical" size={4}>
              <span>
                {t('qc.tool.calibrationAlertDetail', {
                  overdue: overdueCount,
                  expiring: expiringCount,
                })}
              </span>
              <Space wrap size={[8, 4]}>
                {due.map((item) => (
                  <Tag key={item.id} color={item.overdue ? 'red' : 'orange'}>
                    {`${item.toolNo} ${item.name} · ${item.nextCalibrationDate} · `}
                    {item.overdue ? t('qc.tool.overdueTag') : t('qc.tool.expiringTag')}
                  </Tag>
                ))}
              </Space>
            </Space>
          }
        />
      ) : null}
      <Table<MeasuringToolView>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={data}
        pagination={false}
      />
      <ToolModal
        open={modalOpen}
        initial={editing}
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

/** 校准计划页签 */
function PlanTab({ tools, notify }: { tools: MeasuringToolView[]; notify: () => void }) {
  const { t } = useI18n();
  const [data, setData] = useState<CalibrationPlanView[]>([]);
  const [loading, setLoading] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [status, setStatus] = useState<string | undefined>();
  const [version, setVersion] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CalibrationPlanView | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageCalibrationPlans({ size: 50, keyword, status });
      setData(page.records);
    } finally {
      setLoading(false);
    }
  }, [keyword, status]);

  useEffect(() => {
    void load();
  }, [load, version]);

  const columns: TableProps<CalibrationPlanView>['columns'] = [
    { title: t('qc.calibration.planNo'), dataIndex: 'planNo', key: 'planNo', width: 170 },
    { title: t('qc.tool.toolNo'), dataIndex: 'toolNo', key: 'toolNo', width: 150 },
    { title: t('qc.tool.cycleMonths'), dataIndex: 'cycleMonths', key: 'cycleMonths', width: 130 },
    { title: t('qc.calibration.nextDate'), dataIndex: 'nextDate', key: 'nextDate', width: 130 },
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
        hasPermission('sys:erp:qc:metrology:update') ? (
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
          placeholder={t('qc.calibration.planSearchPlaceholder')}
          style={{ width: 240 }}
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
        {hasPermission('sys:erp:qc:metrology:add') ? (
          <Button
            type="primary"
            onClick={() => {
              setEditing(null);
              setModalOpen(true);
            }}
          >
            {t('qc.calibration.planAdd')}
          </Button>
        ) : null}
      </Space>
      <Table<CalibrationPlanView>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={data}
        pagination={false}
      />
      <PlanModal
        open={modalOpen}
        initial={editing}
        tools={tools}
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

/** 校准记录页签 */
function RecordTab({
  tools,
  plans,
  ticket,
}: {
  tools: MeasuringToolView[];
  plans: CalibrationPlanView[];
  ticket: number;
}) {
  const { t } = useI18n();
  const [data, setData] = useState<CalibrationRecordView[]>([]);
  const [loading, setLoading] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [result, setResult] = useState<string | undefined>();
  const [version, setVersion] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageCalibrationRecords({ size: 50, keyword, status: result });
      setData(page.records);
    } finally {
      setLoading(false);
    }
  }, [keyword, result]);

  useEffect(() => {
    void load();
  }, [load, version, ticket]);

  const columns: TableProps<CalibrationRecordView>['columns'] = [
    { title: t('qc.calibration.recordNo'), dataIndex: 'recordNo', key: 'recordNo', width: 170 },
    { title: t('qc.tool.toolNo'), dataIndex: 'toolNo', key: 'toolNo', width: 150 },
    {
      title: t('qc.calibration.date'),
      dataIndex: 'calibrationDate',
      key: 'calibrationDate',
      width: 120,
    },
    {
      title: t('qc.calibration.result'),
      dataIndex: 'result',
      key: 'result',
      width: 110,
      render: (value) => (
        <Tag color={String(value) === 'PASS' ? 'green' : 'red'}>
          {labelFor(QC_RESULT_LABEL, String(value), t)}
        </Tag>
      ),
    },
    {
      title: t('qc.calibration.certificateNoCol'),
      dataIndex: 'certificateNo',
      key: 'certificateNo',
      width: 160,
    },
    { title: t('common.remark'), dataIndex: 'remark', key: 'remark' },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Input.Search
          allowClear
          placeholder={t('qc.calibration.recordSearchPlaceholder')}
          style={{ width: 250 }}
          onSearch={(value) => setKeyword(value)}
        />
        <Button onClick={() => setResult(undefined)} type={result ? 'default' : 'primary'}>
          {t('common.all')}
        </Button>
        {['PASS', 'FAIL'].map((value) => (
          <Button
            key={value}
            onClick={() => setResult(value)}
            type={result === value ? 'primary' : 'default'}
          >
            {t(QC_RESULT_LABEL[value])}
          </Button>
        ))}
        {hasPermission('sys:erp:qc:metrology:calibrate') ? (
          <Button type="primary" onClick={() => setModalOpen(true)}>
            {t('qc.calibration.recordAction')}
          </Button>
        ) : null}
      </Space>
      <Table<CalibrationRecordView>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={data}
        pagination={false}
      />
      <CalibrateModal
        open={modalOpen}
        tools={tools}
        plans={plans}
        onCancel={() => setModalOpen(false)}
        onSaved={() => {
          setModalOpen(false);
          setVersion((value) => value + 1);
        }}
      />
    </Space>
  );
}

/** 量具借还页签 */
function LoanTab({ tools, ticket }: { tools: MeasuringToolView[]; ticket: number }) {
  const { t } = useI18n();
  const [data, setData] = useState<ToolLoanView[]>([]);
  const [loading, setLoading] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [status, setStatus] = useState<string | undefined>();
  const [version, setVersion] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);
  const [returning, setReturning] = useState<ToolLoanView | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageToolLoans({ size: 50, keyword, status });
      setData(page.records);
    } finally {
      setLoading(false);
    }
  }, [keyword, status]);

  useEffect(() => {
    void load();
  }, [load, version, ticket]);

  const columns: TableProps<ToolLoanView>['columns'] = [
    { title: t('qc.loan.no'), dataIndex: 'loanNo', key: 'loanNo', width: 170 },
    { title: t('qc.tool.toolNo'), dataIndex: 'toolNo', key: 'toolNo', width: 140 },
    { title: t('qc.loan.borrower'), dataIndex: 'borrower', key: 'borrower', width: 120 },
    { title: t('qc.loan.loanDate'), dataIndex: 'loanDate', key: 'loanDate', width: 120 },
    {
      title: t('qc.loan.expectedReturnDate'),
      dataIndex: 'expectedReturnDate',
      key: 'expectedReturnDate',
      width: 130,
    },
    {
      title: t('qc.loan.actualReturnDate'),
      dataIndex: 'actualReturnDate',
      key: 'actualReturnDate',
      width: 130,
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (value) => (
        <Tag color={String(value) === 'LOANED' ? 'orange' : 'green'}>
          {labelFor(LOAN_STATUS_LABEL, String(value), t)}
        </Tag>
      ),
    },
    { title: t('common.remark'), dataIndex: 'remark', key: 'remark' },
    {
      title: t('common.actions'),
      key: 'action',
      width: 100,
      render: (_, record) =>
        record.status === 'LOANED' && hasPermission('sys:erp:qc:metrology:update') ? (
          <Button type="link" size="small" onClick={() => setReturning(record)}>
            {t('qc.loan.returnAction')}
          </Button>
        ) : null,
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Input.Search
          allowClear
          placeholder={t('qc.loan.searchPlaceholder')}
          style={{ width: 250 }}
          onSearch={(value) => setKeyword(value)}
        />
        <Button onClick={() => setStatus(undefined)} type={status ? 'default' : 'primary'}>
          {t('common.all')}
        </Button>
        {['LOANED', 'RETURNED'].map((value) => (
          <Button
            key={value}
            onClick={() => setStatus(value)}
            type={status === value ? 'primary' : 'default'}
          >
            {t(LOAN_STATUS_LABEL[value])}
          </Button>
        ))}
        {hasPermission('sys:erp:qc:metrology:add') ? (
          <Button type="primary" onClick={() => setModalOpen(true)}>
            {t('qc.loan.createAction')}
          </Button>
        ) : null}
      </Space>
      <Table<ToolLoanView>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={data}
        pagination={false}
      />
      <LoanModal
        open={modalOpen}
        tools={tools}
        onCancel={() => setModalOpen(false)}
        onSaved={() => {
          setModalOpen(false);
          setVersion((value) => value + 1);
        }}
      />
      <ReturnLoanModal
        loan={returning}
        onCancel={() => setReturning(null)}
        onSaved={() => {
          setReturning(null);
          setVersion((value) => value + 1);
        }}
      />
    </Space>
  );
}

/** 计量器具页 */
export default function QcMetrologyPage() {
  const { t } = useI18n();
  const [tab, setTab] = useState('tool');
  const [tools, setTools] = useState<MeasuringToolView[]>([]);
  const [plans, setPlans] = useState<CalibrationPlanView[]>([]);
  const [ticket, setTicket] = useState(0);

  const loadOptions = useCallback(async () => {
    const [toolPage, planPage] = await Promise.all([
      pageTools({ size: 200 }),
      pageCalibrationPlans({ size: 200 }),
    ]);
    setTools(toolPage.records);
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
        {
          key: 'tool',
          label: t('qc.tool.tabTitle'),
          children: (
            <ToolTab
              notify={() => {
                setTicket((value) => value + 1);
              }}
            />
          ),
        },
        {
          key: 'plan',
          label: t('qc.calibration.tabTitle'),
          children: (
            <PlanTab
              tools={tools}
              notify={() => {
                setTicket((value) => value + 1);
              }}
            />
          ),
        },
        {
          key: 'record',
          label: t('qc.calibration.recordTabTitle'),
          children: <RecordTab tools={tools} plans={plans} ticket={ticket} />,
        },
        {
          key: 'loan',
          label: t('qc.loan.tabTitle'),
          children: <LoanTab tools={tools} ticket={ticket} />,
        },
      ]}
    />
  );
}
