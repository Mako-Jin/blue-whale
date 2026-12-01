// ERP 考勤页：考勤汇总、班次与排班
import { useCallback, useEffect, useState } from 'react';
import {
  Button,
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
  TimePicker,
  message,
} from 'antd';
import type { TableProps } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import {
  changeShiftStatus,
  createShift,
  pageAttendancePunches,
  pageAttendances,
  pageEmployees,
  pageSchedules,
  pageShifts,
  saveAttendance,
  saveAttendancePunch,
  saveSchedule,
  type AttendancePunchView,
  type AttendanceView,
  type EmployeeView,
  type ScheduleView,
  type ShiftView,
} from '../api/hr';
import { useI18n } from '../i18n';
import { hasPermission } from '../utils/permission';
import { quantity } from '../utils/scm';

/** 考勤表单值 */
interface AttendanceFormValues {
  employeeNo: string;
  month: Dayjs;
  workDays?: number;
  actualDays?: number;
  leaveHours?: number;
  overtimeHours?: number;
  absentDays?: number;
  remark?: string;
}

/** 班次表单值 */
interface ShiftFormValues {
  shiftCode: string;
  name: string;
  startTime: Dayjs;
  endTime: Dayjs;
  workHours: number;
  remark?: string;
}

/** 排班表单值 */
interface ScheduleFormValues {
  employeeNo: string;
  workDate: Dayjs;
  shiftCode: string;
  remark?: string;
}

/** 打卡表单值 */
interface PunchFormValues {
  employeeNo: string;
  punchTime: Dayjs;
  punchType: string;
  remark?: string;
}

/** 时间控件值转后端 TIME 文本 */
function formatTime(value: Dayjs): string {
  return value.format('HH:mm:ss');
}

/** 考勤登记弹窗 */
function AttendanceModal({
  open,
  initial,
  employees,
  onCancel,
  onSaved,
}: {
  open: boolean;
  initial: AttendanceView | null;
  employees: EmployeeView[];
  onCancel: () => void;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const [form] = Form.useForm<AttendanceFormValues>();

  useEffect(() => {
    if (!open) return;
    if (initial) {
      form.setFieldsValue({
        employeeNo: initial.employeeNo,
        month: dayjs(initial.period, 'YYYY-MM'),
        workDays: initial.workDays,
        actualDays: initial.actualDays,
        leaveHours: initial.leaveHours,
        overtimeHours: initial.overtimeHours,
        absentDays: initial.absentDays,
        remark: initial.remark,
      });
    } else {
      form.resetFields();
      form.setFieldsValue({
        month: dayjs(),
        workDays: 21.75,
        actualDays: 21.75,
        leaveHours: 0,
        overtimeHours: 0,
        absentDays: 0,
      });
    }
  }, [open, initial, form]);

  const handleOk = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    await saveAttendance({
      employeeNo: values.employeeNo,
      period: values.month.format('YYYY-MM'),
      workDays: Number(values.workDays ?? 0),
      actualDays: Number(values.actualDays ?? 0),
      leaveHours: Number(values.leaveHours ?? 0),
      overtimeHours: Number(values.overtimeHours ?? 0),
      absentDays: Number(values.absentDays ?? 0),
      remark: values.remark,
    });
    message.success(t('ehr.attendance.saved'));
    onSaved();
  };

  return (
    <Modal
      open={open}
      title={initial ? t('ehr.attendance.editTitle') : t('ehr.attendance.saveTitle')}
      width={640}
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
            <Select
              showSearch
              allowClear
              disabled={initial !== null}
              optionFilterProp="label"
              placeholder={t('ehr.selectEmployee')}
              style={{ width: 220 }}
              options={employees.map((employee) => ({
                value: employee.employeeNo,
                label: `${employee.employeeNo} ${employee.name}`,
              }))}
            />
          </Form.Item>
          <Form.Item
            name="month"
            label={t('ehr.attendance.period')}
            rules={[{ required: true, message: t('ehr.attendance.periodRequired') }]}
          >
            <DatePicker picker="month" format="YYYY-MM" disabled={initial !== null} />
          </Form.Item>
          <Form.Item name="workDays" label={t('ehr.attendance.workDays')}>
            <InputNumber min={0} precision={2} style={{ width: 130 }} />
          </Form.Item>
          <Form.Item name="actualDays" label={t('ehr.attendance.actualDays')}>
            <InputNumber min={0} precision={2} style={{ width: 130 }} />
          </Form.Item>
          <Form.Item name="leaveHours" label={t('ehr.attendance.leaveHours')}>
            <InputNumber min={0} precision={2} style={{ width: 130 }} />
          </Form.Item>
          <Form.Item name="overtimeHours" label={t('ehr.attendance.overtimeHours')}>
            <InputNumber min={0} precision={2} style={{ width: 130 }} />
          </Form.Item>
          <Form.Item name="absentDays" label={t('ehr.attendance.absentDays')}>
            <InputNumber min={0} precision={2} style={{ width: 130 }} />
          </Form.Item>
        </Space>
        <Form.Item name="remark" label={t('common.remark')}>
          <Input.TextArea rows={2} maxLength={255} />
        </Form.Item>
      </Form>
    </Modal>
  );
}

/** 考勤汇总页签 */
function AttendanceSummaryTab() {
  const { t } = useI18n();
  const [data, setData] = useState<AttendanceView[]>([]);
  const [employees, setEmployees] = useState<EmployeeView[]>([]);
  const [loading, setLoading] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [month, setMonth] = useState<string | undefined>();
  const [version, setVersion] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AttendanceView | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageAttendances({ size: 50, keyword, period: month });
      setData(page.records);
    } finally {
      setLoading(false);
    }
  }, [keyword, month]);

  useEffect(() => {
    void load();
  }, [load, version]);

  const openModal = async (record: AttendanceView | null) => {
    if (!employees.length) {
      const page = await pageEmployees({ size: 200, status: 'ACTIVE' });
      setEmployees(page.records);
    }
    setEditing(record);
    setModalOpen(true);
  };

  const columns: TableProps<AttendanceView>['columns'] = [
    { title: t('common.employeeNo'), dataIndex: 'employeeNo', key: 'employeeNo', width: 130 },
    { title: t('ehr.attendance.period'), dataIndex: 'period', key: 'period', width: 110 },
    {
      title: t('ehr.attendance.workDays'),
      dataIndex: 'workDays',
      key: 'workDays',
      width: 110,
      render: quantity,
    },
    {
      title: t('ehr.attendance.actualDays'),
      dataIndex: 'actualDays',
      key: 'actualDays',
      width: 120,
      render: quantity,
    },
    {
      title: t('ehr.attendance.leaveHours'),
      dataIndex: 'leaveHours',
      key: 'leaveHours',
      width: 100,
      render: quantity,
    },
    {
      title: t('ehr.attendance.overtimeHours'),
      dataIndex: 'overtimeHours',
      key: 'overtimeHours',
      width: 100,
      render: quantity,
    },
    {
      title: t('ehr.attendance.absentDays'),
      dataIndex: 'absentDays',
      key: 'absentDays',
      width: 100,
      render: quantity,
    },
    { title: t('common.remark'), dataIndex: 'remark', key: 'remark' },
    {
      title: t('common.actions'),
      key: 'action',
      width: 100,
      render: (_, record) =>
        hasPermission('sys:erp:hr:attendance:save') ? (
          <Button type="link" size="small" onClick={() => void openModal(record)}>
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
          placeholder={t('common.employeeNo')}
          style={{ width: 220 }}
          onSearch={(value) => setKeyword(value)}
        />
        <DatePicker
          picker="month"
          format="YYYY-MM"
          placeholder={t('ehr.attendance.period')}
          value={month ? dayjs(month, 'YYYY-MM') : null}
          onChange={(value) => setMonth(value ? value.format('YYYY-MM') : undefined)}
        />
        {hasPermission('sys:erp:hr:attendance:save') ? (
          <Button type="primary" onClick={() => void openModal(null)}>
            {t('ehr.attendance.save')}
          </Button>
        ) : null}
      </Space>
      <Table<AttendanceView>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={data}
        pagination={false}
      />
      <AttendanceModal
        open={modalOpen}
        initial={editing}
        employees={employees}
        onCancel={() => setModalOpen(false)}
        onSaved={() => {
          setModalOpen(false);
          setVersion((value) => value + 1);
        }}
      />
    </Space>
  );
}

/** 班次建档弹窗 */
function ShiftModal({
  open,
  onCancel,
  onSaved,
}: {
  open: boolean;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const [form] = Form.useForm<ShiftFormValues>();

  useEffect(() => {
    if (!open) return;
    form.resetFields();
    form.setFieldsValue({ workHours: 8 });
  }, [open, form]);

  const handleOk = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    await createShift({
      shiftCode: values.shiftCode,
      name: values.name,
      startTime: formatTime(values.startTime),
      endTime: formatTime(values.endTime),
      workHours: Number(values.workHours ?? 0),
      remark: values.remark,
    });
    message.success(t('ehr.attendance.shift.saved'));
    onSaved();
  };

  return (
    <Modal
      open={open}
      title={t('ehr.attendance.shift.create')}
      width={520}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnHidden
    >
      <Form form={form} layout="vertical">
        <Space size="middle" wrap>
          <Form.Item
            name="shiftCode"
            label={t('ehr.attendance.shift.code')}
            rules={[{ required: true, message: t('ehr.attendance.shift.codeRequired') }]}
          >
            <Input style={{ width: 200 }} maxLength={64} />
          </Form.Item>
          <Form.Item
            name="name"
            label={t('ehr.attendance.shift.name')}
            rules={[{ required: true, message: t('ehr.attendance.shift.nameRequired') }]}
          >
            <Input style={{ width: 200 }} maxLength={64} />
          </Form.Item>
          <Form.Item
            name="startTime"
            label={t('ehr.attendance.shift.startTime')}
            rules={[{ required: true, message: t('ehr.attendance.shift.startRequired') }]}
          >
            <TimePicker format="HH:mm" style={{ width: 130 }} />
          </Form.Item>
          <Form.Item
            name="endTime"
            label={t('ehr.attendance.shift.endTime')}
            rules={[{ required: true, message: t('ehr.attendance.shift.endRequired') }]}
          >
            <TimePicker format="HH:mm" style={{ width: 130 }} />
          </Form.Item>
          <Form.Item
            name="workHours"
            label={t('ehr.attendance.shift.workHours')}
            rules={[{ required: true, message: t('ehr.attendance.shift.workHoursRequired') }]}
          >
            <InputNumber min={0.01} precision={2} style={{ width: 130 }} />
          </Form.Item>
        </Space>
        <Form.Item name="remark" label={t('common.remark')}>
          <Input.TextArea rows={2} maxLength={255} />
        </Form.Item>
      </Form>
    </Modal>
  );
}

/** 班次页签 */
function ShiftTab() {
  const { t } = useI18n();
  const [data, setData] = useState<ShiftView[]>([]);
  const [loading, setLoading] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [version, setVersion] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageShifts({ size: 50, keyword });
      setData(page.records);
    } finally {
      setLoading(false);
    }
  }, [keyword]);

  useEffect(() => {
    void load();
  }, [load, version]);

  const toggle = async (record: ShiftView) => {
    await changeShiftStatus(record.id, record.status === 'ENABLED' ? 'DISABLED' : 'ENABLED');
    message.success(t('ehr.attendance.shift.statusChanged'));
    setVersion((value) => value + 1);
  };

  const columns: TableProps<ShiftView>['columns'] = [
    { title: t('ehr.attendance.shift.code'), dataIndex: 'shiftCode', key: 'shiftCode', width: 130 },
    { title: t('ehr.attendance.shift.name'), dataIndex: 'name', key: 'name', width: 160 },
    {
      title: t('ehr.attendance.shift.startTime'),
      dataIndex: 'startTime',
      key: 'startTime',
      width: 110,
      render: (value: string) => value.slice(0, 5),
    },
    {
      title: t('ehr.attendance.shift.endTime'),
      dataIndex: 'endTime',
      key: 'endTime',
      width: 110,
      render: (value: string) => value.slice(0, 5),
    },
    {
      title: t('ehr.attendance.shift.workHours'),
      dataIndex: 'workHours',
      key: 'workHours',
      width: 100,
      render: quantity,
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (status: string) => (
        <Tag color={status === 'ENABLED' ? 'green' : 'default'}>
          {status === 'ENABLED'
            ? t('ehr.attendance.shift.enable')
            : t('ehr.attendance.shift.disable')}
        </Tag>
      ),
    },
    { title: t('common.remark'), dataIndex: 'remark', key: 'remark' },
    {
      title: t('common.actions'),
      key: 'action',
      width: 110,
      render: (_, record) =>
        hasPermission('sys:erp:hr:shift:edit') ? (
          <Button type="link" size="small" onClick={() => void toggle(record)}>
            {record.status === 'ENABLED'
              ? t('ehr.attendance.shift.disable')
              : t('ehr.attendance.shift.enable')}
          </Button>
        ) : null,
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Input.Search
          allowClear
          placeholder={t('ehr.attendance.shift.name')}
          style={{ width: 220 }}
          onSearch={(value) => setKeyword(value)}
        />
        {hasPermission('sys:erp:hr:shift:edit') ? (
          <Button type="primary" onClick={() => setModalOpen(true)}>
            {t('ehr.attendance.shift.create')}
          </Button>
        ) : null}
      </Space>
      <Table<ShiftView>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={data}
        pagination={false}
      />
      <ShiftModal
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onSaved={() => {
          setModalOpen(false);
          setVersion((value) => value + 1);
        }}
      />
    </Space>
  );
}

/** 排班登记弹窗 */
function ScheduleModal({
  open,
  initial,
  employees,
  shifts,
  onCancel,
  onSaved,
}: {
  open: boolean;
  initial: ScheduleView | null;
  employees: EmployeeView[];
  shifts: ShiftView[];
  onCancel: () => void;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const [form] = Form.useForm<ScheduleFormValues>();

  useEffect(() => {
    if (!open) return;
    if (initial) {
      form.setFieldsValue({
        employeeNo: initial.employeeNo,
        workDate: dayjs(initial.workDate, 'YYYY-MM-DD'),
        shiftCode: initial.shiftCode,
        remark: initial.remark,
      });
    } else {
      form.resetFields();
      form.setFieldsValue({ workDate: dayjs() });
    }
  }, [open, initial, form]);

  const handleOk = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    await saveSchedule({
      employeeNo: values.employeeNo,
      workDate: values.workDate.format('YYYY-MM-DD'),
      shiftCode: values.shiftCode,
      remark: values.remark,
    });
    message.success(t('ehr.attendance.schedule.saved'));
    onSaved();
  };

  return (
    <Modal
      open={open}
      title={initial ? t('ehr.attendance.schedule.edit') : t('ehr.attendance.schedule.create')}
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
            <Select
              showSearch
              disabled={initial !== null}
              optionFilterProp="label"
              placeholder={t('ehr.selectEmployee')}
              style={{ width: 220 }}
              options={employees.map((employee) => ({
                value: employee.employeeNo,
                label: `${employee.employeeNo} ${employee.name}`,
              }))}
            />
          </Form.Item>
          <Form.Item
            name="workDate"
            label={t('ehr.attendance.schedule.date')}
            rules={[{ required: true, message: t('ehr.attendance.schedule.dateRequired') }]}
          >
            <DatePicker format="YYYY-MM-DD" disabled={initial !== null} />
          </Form.Item>
          <Form.Item
            name="shiftCode"
            label={t('ehr.attendance.schedule.shift')}
            rules={[{ required: true, message: t('ehr.attendance.schedule.shiftRequired') }]}
          >
            <Select
              showSearch
              optionFilterProp="label"
              style={{ width: 200 }}
              options={shifts.map((shift) => ({
                value: shift.shiftCode,
                label: `${shift.shiftCode} ${shift.name}`,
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

/** 排班页签 */
function ScheduleTab() {
  const { t } = useI18n();
  const [data, setData] = useState<ScheduleView[]>([]);
  const [employees, setEmployees] = useState<EmployeeView[]>([]);
  const [shifts, setShifts] = useState<ShiftView[]>([]);
  const [loading, setLoading] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [range, setRange] = useState<[Dayjs, Dayjs] | null>(null);
  const [version, setVersion] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ScheduleView | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageSchedules({
        size: 50,
        keyword,
        fromDate: range?.[0].format('YYYY-MM-DD'),
        toDate: range?.[1].format('YYYY-MM-DD'),
      });
      setData(page.records);
    } finally {
      setLoading(false);
    }
  }, [keyword, range]);

  useEffect(() => {
    void load();
  }, [load, version]);

  const openModal = async (record: ScheduleView | null) => {
    if (!employees.length) {
      const page = await pageEmployees({ size: 200, status: 'ACTIVE' });
      setEmployees(page.records);
    }
    if (!shifts.length) {
      const page = await pageShifts({ size: 200, status: 'ENABLED' });
      setShifts(page.records);
    }
    setEditing(record);
    setModalOpen(true);
  };

  const columns: TableProps<ScheduleView>['columns'] = [
    { title: t('common.employeeNo'), dataIndex: 'employeeNo', key: 'employeeNo', width: 130 },
    {
      title: t('ehr.attendance.schedule.date'),
      dataIndex: 'workDate',
      key: 'workDate',
      width: 130,
    },
    {
      title: t('ehr.attendance.schedule.shift'),
      dataIndex: 'shiftCode',
      key: 'shiftCode',
      width: 130,
    },
    { title: t('common.remark'), dataIndex: 'remark', key: 'remark' },
    {
      title: t('common.actions'),
      key: 'action',
      width: 100,
      render: (_, record) =>
        hasPermission('sys:erp:hr:shift:edit') ? (
          <Button type="link" size="small" onClick={() => void openModal(record)}>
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
          placeholder={t('ehr.attendance.schedule.employeePlaceholder')}
          style={{ width: 220 }}
          onSearch={(value) => setKeyword(value)}
        />
        <DatePicker.RangePicker
          value={range}
          onChange={(values) =>
            setRange(values && values[0] && values[1] ? [values[0], values[1]] : null)
          }
        />
        {hasPermission('sys:erp:hr:shift:edit') ? (
          <Button type="primary" onClick={() => void openModal(null)}>
            {t('ehr.attendance.schedule.create')}
          </Button>
        ) : null}
      </Space>
      <Table<ScheduleView>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={data}
        pagination={false}
      />
      <ScheduleModal
        open={modalOpen}
        initial={editing}
        employees={employees}
        shifts={shifts}
        onCancel={() => setModalOpen(false)}
        onSaved={() => {
          setModalOpen(false);
          setVersion((value) => value + 1);
        }}
      />
    </Space>
  );
}

/** 打卡登记弹窗 */
function PunchModal({
  open,
  employees,
  onCancel,
  onSaved,
}: {
  open: boolean;
  employees: EmployeeView[];
  onCancel: () => void;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const [form] = Form.useForm<PunchFormValues>();

  useEffect(() => {
    if (!open) return;
    form.resetFields();
    form.setFieldsValue({ punchTime: dayjs(), punchType: 'IN' });
  }, [open, form]);

  const handleOk = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    await saveAttendancePunch({
      employeeNo: values.employeeNo,
      punchTime: values.punchTime.format('YYYY-MM-DDTHH:mm:ss'),
      punchType: values.punchType,
      remark: values.remark,
    });
    message.success(t('ehr.attendance.punch.saved'));
    onSaved();
  };

  return (
    <Modal
      open={open}
      title={t('ehr.attendance.punch.create')}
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
            <Select
              showSearch
              optionFilterProp="label"
              placeholder={t('ehr.selectEmployee')}
              style={{ width: 220 }}
              options={employees.map((employee) => ({
                value: employee.employeeNo,
                label: `${employee.employeeNo} ${employee.name}`,
              }))}
            />
          </Form.Item>
          <Form.Item
            name="punchTime"
            label={t('ehr.attendance.punch.time')}
            rules={[{ required: true, message: t('ehr.attendance.punch.timeRequired') }]}
          >
            <DatePicker showTime format="YYYY-MM-DD HH:mm:ss" style={{ width: 210 }} />
          </Form.Item>
          <Form.Item
            name="punchType"
            label={t('ehr.attendance.punch.type')}
            rules={[{ required: true, message: t('ehr.attendance.punch.typeRequired') }]}
          >
            <Select
              style={{ width: 130 }}
              options={[
                { value: 'IN', label: t('ehr.attendance.punch.in') },
                { value: 'OUT', label: t('ehr.attendance.punch.out') },
              ]}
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

/** 打卡明细页签 */
function PunchTab() {
  const { t } = useI18n();
  const [data, setData] = useState<AttendancePunchView[]>([]);
  const [employees, setEmployees] = useState<EmployeeView[]>([]);
  const [loading, setLoading] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [range, setRange] = useState<[Dayjs, Dayjs] | null>(null);
  const [version, setVersion] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageAttendancePunches({
        size: 50,
        keyword,
        fromDate: range?.[0].format('YYYY-MM-DD'),
        toDate: range?.[1].format('YYYY-MM-DD'),
      });
      setData(page.records);
    } finally {
      setLoading(false);
    }
  }, [keyword, range]);

  useEffect(() => {
    void load();
  }, [load, version]);

  const openModal = async () => {
    if (!employees.length) {
      const page = await pageEmployees({ size: 200, status: 'ACTIVE' });
      setEmployees(page.records);
    }
    setModalOpen(true);
  };

  const columns: TableProps<AttendancePunchView>['columns'] = [
    { title: t('common.employeeNo'), dataIndex: 'employeeNo', key: 'employeeNo', width: 130 },
    { title: t('common.name'), dataIndex: 'employeeName', key: 'employeeName', width: 130 },
    { title: t('ehr.attendance.punch.date'), dataIndex: 'punchDate', key: 'punchDate', width: 120 },
    {
      title: t('ehr.attendance.punch.time'),
      dataIndex: 'punchTime',
      key: 'punchTime',
      width: 120,
      render: (value: string) => dayjs(value).format('HH:mm:ss'),
    },
    {
      title: t('ehr.attendance.punch.type'),
      dataIndex: 'punchType',
      key: 'punchType',
      width: 100,
      render: (value: string) => (
        <Tag color={value === 'IN' ? 'green' : 'orange'}>
          {value === 'IN' ? t('ehr.attendance.punch.in') : t('ehr.attendance.punch.out')}
        </Tag>
      ),
    },
    { title: t('ehr.attendance.punch.source'), dataIndex: 'source', key: 'source', width: 110 },
    { title: t('common.remark'), dataIndex: 'remark', key: 'remark' },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Input.Search
          allowClear
          placeholder={t('ehr.attendance.punch.employeePlaceholder')}
          style={{ width: 220 }}
          onSearch={(value) => setKeyword(value)}
        />
        <DatePicker.RangePicker
          value={range}
          onChange={(values) =>
            setRange(values && values[0] && values[1] ? [values[0], values[1]] : null)
          }
        />
        {hasPermission('sys:erp:hr:attendance:save') ? (
          <Button type="primary" onClick={() => void openModal()}>
            {t('ehr.attendance.punch.create')}
          </Button>
        ) : null}
      </Space>
      <Table<AttendancePunchView>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={data}
        pagination={false}
      />
      <PunchModal
        open={modalOpen}
        employees={employees}
        onCancel={() => setModalOpen(false)}
        onSaved={() => {
          setModalOpen(false);
          setVersion((value) => value + 1);
        }}
      />
    </Space>
  );
}

/** 考勤页 */
export default function AttendancePage() {
  const { t } = useI18n();
  return (
    <Tabs
      items={[
        {
          key: 'summary',
          label: t('ehr.attendance.tab.summary'),
          children: <AttendanceSummaryTab />,
        },
        {
          key: 'shift',
          label: t('ehr.attendance.tab.shift'),
          children: <ShiftTab />,
        },
        {
          key: 'schedule',
          label: t('ehr.attendance.tab.schedule'),
          children: <ScheduleTab />,
        },
        {
          key: 'punch',
          label: t('ehr.attendance.tab.punch'),
          children: <PunchTab />,
        },
      ]}
    />
  );
}
