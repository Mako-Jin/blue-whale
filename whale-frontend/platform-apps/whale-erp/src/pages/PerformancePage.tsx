// ERP 绩效页：绩效周期、指标、考核评分与关闭
import { useCallback, useEffect, useState } from 'react';
import {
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
  message,
} from 'antd';
import type { TableProps } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import {
  addKpi,
  appraise,
  closePerformanceCycle,
  createPerformanceCycle,
  getPerformanceCycle,
  hrStatusColor,
  hrStatusLabel,
  pageEmployees,
  pagePerformanceCycles,
  type AppraisalView,
  type EmployeeView,
  type KpiView,
  type PerformanceCycleView,
} from '../api/hr';
import { useI18n } from '../i18n';
import { tt } from '../i18n/t';
import { hasPermission } from '../utils/permission';
import { quantity } from '../utils/scm';

/** 周期表单值 */
interface CycleFormValues {
  name: string;
  month: Dayjs;
  startDate: Dayjs;
  endDate: Dayjs;
  remark?: string;
}

/** 指标表单值 */
interface KpiFormValues {
  name: string;
  weight?: number;
  targetValue?: number;
  unit?: string;
  remark?: string;
}

/** 考核表单值 */
interface AppraisalFormValues {
  employeeNo: string;
  kpiId: number;
  score?: number;
  remark?: string;
}

/** 新建周期弹窗 */
function CycleModal({
  open,
  onCancel,
  onSaved,
}: {
  open: boolean;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const [form] = Form.useForm<CycleFormValues>();
  const [month, setMonth] = useState<Dayjs>(dayjs());

  useEffect(() => {
    if (!open) return;
    form.resetFields();
    const current = dayjs();
    setMonth(current);
    form.setFieldsValue({
      month: current,
      name: tt('ehr.performance.defaultName', { period: current.format('YYYY-MM') }),
      startDate: current.startOf('month'),
      endDate: current.endOf('month'),
    });
  }, [open, form]);

  const handleOk = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    await createPerformanceCycle({
      name: values.name,
      period: values.month.format('YYYY-MM'),
      startDate: values.startDate.format('YYYY-MM-DD'),
      endDate: values.endDate.format('YYYY-MM-DD'),
      remark: values.remark,
    });
    message.success(t('ehr.performance.created'));
    onSaved();
  };

  return (
    <Modal
      open={open}
      title={t('ehr.performance.create')}
      width={560}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnHidden
    >
      <Form form={form} layout="vertical">
        <Form.Item
          name="name"
          label={t('ehr.performance.cycleName')}
          rules={[{ required: true, message: t('ehr.performance.cycleNameRequired') }]}
        >
          <Input maxLength={64} />
        </Form.Item>
        <Space size="middle" wrap>
          <Form.Item
            name="month"
            label={t('ehr.performance.appraisalPeriod')}
            rules={[{ required: true, message: t('ehr.performance.periodRequired') }]}
          >
            <DatePicker
              picker="month"
              format="YYYY-MM"
              onChange={(value) => {
                if (!value) return;
                setMonth(value);
                form.setFieldsValue({
                  startDate: value.startOf('month'),
                  endDate: value.endOf('month'),
                });
              }}
            />
          </Form.Item>
          <Form.Item name="startDate" label={t('common.startDate')} rules={[{ required: true }]}>
            <DatePicker
              format="YYYY-MM-DD"
              disabledDate={(date) => date.isAfter(month.endOf('month'))}
            />
          </Form.Item>
          <Form.Item name="endDate" label={t('common.endDate')} rules={[{ required: true }]}>
            <DatePicker
              format="YYYY-MM-DD"
              disabledDate={(date) => date.isBefore(month.startOf('month'))}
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

/** 新增指标弹窗 */
function KpiModal({
  open,
  onCancel,
  onSaved,
}: {
  open: boolean;
  onCancel: () => void;
  onSaved: (values: KpiFormValues) => Promise<void>;
}) {
  const { t } = useI18n();
  const [form] = Form.useForm<KpiFormValues>();

  useEffect(() => {
    if (!open) return;
    form.resetFields();
    form.setFieldsValue({ weight: 10, targetValue: 100 });
  }, [open, form]);

  const handleOk = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    await onSaved(values);
  };

  return (
    <Modal
      open={open}
      title={t('ehr.performance.addKpiTitle')}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnHidden
    >
      <Form form={form} layout="vertical">
        <Form.Item
          name="name"
          label={t('ehr.performance.kpiName')}
          rules={[{ required: true, message: t('ehr.performance.kpiNameRequired') }]}
        >
          <Input maxLength={64} />
        </Form.Item>
        <Space size="middle" wrap>
          <Form.Item name="weight" label={t('ehr.performance.weight')}>
            <InputNumber min={0} max={100} precision={2} style={{ width: 120 }} />
          </Form.Item>
          <Form.Item name="targetValue" label={t('ehr.performance.targetValue')}>
            <InputNumber min={0} precision={2} style={{ width: 120 }} />
          </Form.Item>
          <Form.Item name="unit" label={t('ehr.performance.unit')}>
            <Input maxLength={16} style={{ width: 100 }} />
          </Form.Item>
        </Space>
        <Form.Item name="remark" label={t('common.remark')}>
          <Input.TextArea rows={2} maxLength={255} />
        </Form.Item>
      </Form>
    </Modal>
  );
}

/** 考核弹窗 */
function AppraisalModal({
  open,
  kpis,
  employees,
  onCancel,
  onSaved,
}: {
  open: boolean;
  kpis: KpiView[];
  employees: EmployeeView[];
  onCancel: () => void;
  onSaved: (values: AppraisalFormValues) => Promise<void>;
}) {
  const { t } = useI18n();
  const [form] = Form.useForm<AppraisalFormValues>();

  useEffect(() => {
    if (!open) return;
    form.resetFields();
    form.setFieldsValue({ score: 80 });
  }, [open, form]);

  const handleOk = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    await onSaved(values);
  };

  return (
    <Modal
      open={open}
      title={t('ehr.performance.appraiseTitle')}
      width={560}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnHidden
    >
      <Form form={form} layout="vertical">
        <Space size="middle" wrap>
          <Form.Item
            name="employeeNo"
            label={t('common.employee')}
            rules={[{ required: true, message: t('ehr.pleaseSelectEmployee') }]}
          >
            <SelectEmployeeBasic employees={employees} />
          </Form.Item>
          <Form.Item
            name="kpiId"
            label={t('ehr.performance.kpi')}
            rules={[{ required: true, message: t('ehr.performance.kpiRequired') }]}
          >
            <SelectKpiBasic kpis={kpis} />
          </Form.Item>
          <Form.Item
            name="score"
            label={t('ehr.performance.score')}
            rules={[{ required: true, message: t('ehr.performance.scoreRequired') }]}
          >
            <InputNumber min={0} max={100} precision={2} style={{ width: 120 }} />
          </Form.Item>
        </Space>
        <Form.Item name="remark" label={t('ehr.performance.comment')}>
          <Input.TextArea rows={2} maxLength={255} />
        </Form.Item>
      </Form>
    </Modal>
  );
}

/** 员工下拉 */
function SelectEmployeeBasic({ employees }: { employees: EmployeeView[] }) {
  const { t } = useI18n();
  return (
    <Select
      showSearch
      allowClear
      optionFilterProp="label"
      placeholder={t('ehr.selectEmployee')}
      style={{ width: 220 }}
      options={employees.map((employee) => ({
        value: employee.employeeNo,
        label: `${employee.employeeNo} ${employee.name}`,
      }))}
    />
  );
}

/** 指标下拉 */
function SelectKpiBasic({ kpis }: { kpis: KpiView[] }) {
  const { t } = useI18n();
  return (
    <Select
      allowClear
      placeholder={t('ehr.performance.selectKpi')}
      style={{ width: 220 }}
      options={kpis.map((kpi) => ({
        value: kpi.id,
        label: t('ehr.performance.kpiOption', { name: kpi.name, weight: kpi.weight }),
      }))}
    />
  );
}

/** 绩效页 */
export default function PerformancePage() {
  const { t } = useI18n();
  const [data, setData] = useState<PerformanceCycleView[]>([]);
  const [loading, setLoading] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [status, setStatus] = useState<string | undefined>();
  const [version, setVersion] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);
  const [detail, setDetail] = useState<PerformanceCycleView | null>(null);
  const [kpiOpen, setKpiOpen] = useState(false);
  const [appraisalOpen, setAppraisalOpen] = useState(false);
  const [employees, setEmployees] = useState<EmployeeView[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pagePerformanceCycles({ size: 50, keyword, status });
      setData(page.records);
    } finally {
      setLoading(false);
    }
  }, [keyword, status]);

  useEffect(() => {
    void load();
  }, [load, version]);

  const refreshDetail = async (id: number) => {
    setDetail(await getPerformanceCycle(id));
  };

  const handleAddKpi = async (values: KpiFormValues) => {
    if (!detail) return;
    await addKpi(detail.id, {
      name: values.name,
      weight: Number(values.weight ?? 0),
      targetValue: Number(values.targetValue ?? 0),
      unit: values.unit,
      remark: values.remark,
    });
    message.success(t('ehr.performance.kpiAdded'));
    setKpiOpen(false);
    await refreshDetail(detail.id);
    setVersion((value) => value + 1);
  };

  const openAppraisal = async () => {
    if (!detail) return;
    if (!employees.length) {
      const page = await pageEmployees({ size: 200, status: 'ACTIVE' });
      setEmployees(page.records);
    }
    setAppraisalOpen(true);
  };

  const handleAppraise = async (values: AppraisalFormValues) => {
    if (!detail) return;
    await appraise(detail.id, {
      employeeNo: values.employeeNo,
      kpiId: values.kpiId,
      score: Number(values.score ?? 0),
      remark: values.remark,
    });
    message.success(t('ehr.performance.appraisalSaved'));
    setAppraisalOpen(false);
    await refreshDetail(detail.id);
    setVersion((value) => value + 1);
  };

  const handleClose = async (id: number) => {
    await closePerformanceCycle(id);
    message.success(t('ehr.performance.closed'));
    if (detail?.id === id) {
      await refreshDetail(id);
    }
    setVersion((value) => value + 1);
  };

  const columns: TableProps<PerformanceCycleView>['columns'] = [
    { title: t('ehr.performance.cycleNo'), dataIndex: 'cycleNo', key: 'cycleNo', width: 170 },
    { title: t('ehr.performance.cycleName'), dataIndex: 'name', key: 'name' },
    {
      title: t('ehr.performance.appraisalPeriod'),
      dataIndex: 'period',
      key: 'period',
      width: 110,
    },
    { title: t('common.startDate'), dataIndex: 'startDate', key: 'startDate', width: 120 },
    { title: t('common.endDate'), dataIndex: 'endDate', key: 'endDate', width: 120 },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (value) => (
        <Tag color={hrStatusColor(String(value))}>{hrStatusLabel(String(value), t)}</Tag>
      ),
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 150,
      render: (_, record) => (
        <Space size="small">
          <Button type="link" size="small" onClick={() => void refreshDetail(record.id)}>
            {t('common.view')}
          </Button>
          {record.status === 'IN_PROGRESS' && hasPermission('sys:erp:hr:performance:close') ? (
            <Popconfirm
              title={t('ehr.performance.closeConfirm')}
              onConfirm={() => handleClose(record.id)}
            >
              <Button type="link" size="small">
                {t('ehr.performance.close')}
              </Button>
            </Popconfirm>
          ) : null}
        </Space>
      ),
    },
  ];

  const kpiColumns: TableProps<KpiView>['columns'] = [
    { title: t('ehr.performance.kpiName'), dataIndex: 'name', key: 'name' },
    {
      title: t('ehr.performance.weight'),
      dataIndex: 'weight',
      key: 'weight',
      width: 100,
      render: quantity,
    },
    {
      title: t('ehr.performance.targetValue'),
      dataIndex: 'targetValue',
      key: 'targetValue',
      width: 110,
      render: quantity,
    },
    { title: t('ehr.performance.unit'), dataIndex: 'unit', key: 'unit', width: 90 },
  ];

  const appraisalColumns: TableProps<AppraisalView>['columns'] = [
    { title: t('common.employeeNo'), dataIndex: 'employeeNo', key: 'employeeNo', width: 120 },
    {
      title: t('ehr.performance.employeeName'),
      dataIndex: 'employeeName',
      key: 'employeeName',
      width: 110,
    },
    { title: t('ehr.performance.kpi'), dataIndex: 'kpiName', key: 'kpiName' },
    {
      title: t('ehr.performance.score'),
      dataIndex: 'score',
      key: 'score',
      width: 90,
      render: quantity,
    },
    {
      title: t('ehr.performance.grade'),
      dataIndex: 'grade',
      key: 'grade',
      width: 80,
      render: (value) => <Tag color="blue">{value}</Tag>,
    },
    { title: t('ehr.performance.comment'), dataIndex: 'remark', key: 'remark' },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Input.Search
          allowClear
          placeholder={t('ehr.performance.searchPlaceholder')}
          style={{ width: 240 }}
          onSearch={(value) => setKeyword(value)}
        />
        <Button onClick={() => setStatus(undefined)} type={status ? 'default' : 'primary'}>
          {t('common.all')}
        </Button>
        {['DRAFT', 'IN_PROGRESS', 'CLOSED'].map((value) => (
          <Button
            key={value}
            onClick={() => setStatus(value)}
            type={status === value ? 'primary' : 'default'}
          >
            {hrStatusLabel(value, t)}
          </Button>
        ))}
        {hasPermission('sys:erp:hr:performance:create') ? (
          <Button type="primary" onClick={() => setCreateOpen(true)}>
            {t('ehr.performance.create')}
          </Button>
        ) : null}
      </Space>
      <Table<PerformanceCycleView>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={data}
        pagination={false}
      />
      <CycleModal
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        onSaved={() => {
          setCreateOpen(false);
          setVersion((value) => value + 1);
        }}
      />
      <Modal
        open={detail !== null}
        title={
          detail
            ? t('ehr.performance.detailTitle', { no: detail.cycleNo })
            : t('ehr.performance.detail')
        }
        footer={null}
        width={1000}
        onCancel={() => setDetail(null)}
        destroyOnHidden
      >
        {detail ? (
          <Space direction="vertical" size="middle" style={{ width: '100%' }}>
            <Space size="large" wrap>
              <span>{t('ehr.label.nameWithValue', { value: detail.name })}</span>
              <span>{t('ehr.label.periodWithValue', { value: detail.period })}</span>
              <span>
                {t('ehr.label.statusWithValue', { value: hrStatusLabel(detail.status, t) })}
              </span>
              {detail.status !== 'CLOSED' && hasPermission('sys:erp:hr:performance:appraise') ? (
                <Space>
                  <Button size="small" onClick={() => setKpiOpen(true)}>
                    {t('ehr.performance.addKpi')}
                  </Button>
                  <Button size="small" type="primary" onClick={() => void openAppraisal()}>
                    {t('ehr.performance.appraise')}
                  </Button>
                </Space>
              ) : null}
            </Space>
            <Table<KpiView>
              rowKey="id"
              size="small"
              title={() => t('ehr.performance.kpiTitle')}
              columns={kpiColumns}
              dataSource={detail.kpis ?? []}
              pagination={false}
            />
            <Table<AppraisalView>
              rowKey="id"
              size="small"
              title={() => t('ehr.performance.appraisalTitle')}
              columns={appraisalColumns}
              dataSource={detail.appraisals ?? []}
              pagination={false}
            />
          </Space>
        ) : null}
      </Modal>
      <KpiModal open={kpiOpen} onCancel={() => setKpiOpen(false)} onSaved={handleAddKpi} />
      <AppraisalModal
        open={appraisalOpen}
        kpis={detail?.kpis ?? []}
        employees={employees}
        onCancel={() => setAppraisalOpen(false)}
        onSaved={handleAppraise}
      />
    </Space>
  );
}
