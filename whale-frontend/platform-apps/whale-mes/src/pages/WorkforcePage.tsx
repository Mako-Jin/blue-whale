// MES 人员绩效页：班组成员 / 排班分配 / 交接班 / 工时管理 / 绩效统计 / 技能矩阵
import type { EntityId } from '@bluewhale/whale-common-tools';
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
  Typography,
  message,
} from 'antd';
import type { TablePaginationConfig, TableProps, TabsProps } from 'antd';
import dayjs from 'dayjs';
import type { Dayjs } from 'dayjs';
import {
  aggregateMesPerformance,
  cancelMesShiftAssignment,
  changeMesTeamMemberStatus,
  confirmMesHandover,
  createMesHandover,
  listMesMasterDataOptions,
  lockMesPerformance,
  pageMesHandovers,
  pageMesPerformance,
  pageMesShiftAssignments,
  pageMesSkills,
  pageMesTasks,
  pageMesTeamMembers,
  pageMesWorkHours,
  registerMesWorkHour,
  saveMesShiftAssignment,
  saveMesSkillMatrix,
  saveMesTeamMember,
  voidMesWorkHour,
  type MesHandover,
  type MesHandoverInput,
  type MesMasterData,
  type MesPerformanceLevel,
  type MesPerformanceStat,
  type MesShiftAssignment,
  type MesShiftAssignmentInput,
  type MesSkillMatrix,
  type MesSkillMatrixInput,
  type MesTask,
  type MesTeamMember,
  type MesTeamMemberInput,
  type MesWorkHour,
  type MesWorkHourInput,
} from '../api/mes';
import { useI18n } from '../i18n';
import type { MessageKey } from '../i18n/messages';
import { tt } from '../i18n/t';
import { hasPermission } from '../utils/permission';

/** 人员绩效页签 */
export type WorkforceTab = 'team' | 'shift' | 'handover' | 'work-hour' | 'performance' | 'skill';

/** 班组成员状态文案 */
const MEMBER_STATUS_LABEL_KEYS: Record<string, MessageKey> = {
  ENABLED: 'wf.memberStatus.enabled',
  DISABLED: 'wf.memberStatus.disabled',
};

/** 技能等级文案 */
const SKILL_LEVEL_LABEL_KEYS: Record<string, MessageKey> = {
  JUNIOR: 'wf.skillLevel.junior',
  MIDDLE: 'wf.skillLevel.middle',
  SENIOR: 'wf.skillLevel.senior',
  EXPERT: 'wf.skillLevel.expert',
};

/** 排班状态文案 */
const SHIFT_STATUS_LABEL_KEYS: Record<string, MessageKey> = {
  ASSIGNED: 'wf.shiftStatus.assigned',
  CANCELLED: 'wf.shiftStatus.cancelled',
};

/** 交接班状态文案 */
const HANDOVER_STATUS_LABEL_KEYS: Record<string, MessageKey> = {
  DRAFT: 'wf.handoverStatus.draft',
  CONFIRMED: 'wf.handoverStatus.confirmed',
};

/** 工时来源文案 */
const WORK_HOUR_SOURCE_LABEL_KEYS: Record<string, MessageKey> = {
  REPORT: 'wf.hourSource.report',
  MANUAL: 'wf.hourSource.manual',
};

/** 工时状态文案 */
const WORK_HOUR_STATUS_LABEL_KEYS: Record<string, MessageKey> = {
  VALID: 'wf.hourStatus.valid',
  VOID: 'wf.hourStatus.void',
};

/** 绩效层级文案 */
const PERFORMANCE_LEVEL_LABEL_KEYS: Record<string, MessageKey> = {
  DAILY: 'wf.perfLevel.daily',
  MONTHLY: 'wf.perfLevel.monthly',
};

/** 技能状态文案 */
const SKILL_STATUS_LABEL_KEYS: Record<string, MessageKey> = {
  ENABLED: 'wf.skillStatus.enabled',
  EXPIRED: 'wf.skillStatus.expired',
  DISABLED: 'wf.skillStatus.disabled',
};

/** 枚举查表转文案：未收录的值原样返回（后端新增枚举时不至于显示空白） */
function labelOf(
  table: Record<string, MessageKey>,
  value: string,
  translate: (key: MessageKey) => string,
): string {
  return table[value] ? translate(table[value]) : value;
}

/** 日期展示：`YYYY-MM-DD` */
function formatDate(value?: string): string {
  return value ? String(value).slice(0, 10) : '-';
}

/** 时间展示：ISO 转 `YYYY-MM-DD HH:mm` */
function formatTime(value?: string): string {
  return value ? String(value).replace('T', ' ').slice(0, 16) : '-';
}

/** 秒数展示为小时 */
function formatSeconds(value?: number): string {
  return value === undefined || value === null ? '-' : `${(Number(value) / 3600).toFixed(2)} h`;
}

/** 比率展示：小数转百分比 */
function formatRate(value?: number | string): string {
  const number = Number(value);
  return Number.isFinite(number) ? `${(number * 100).toFixed(2)}%` : '-';
}

/** 数量展示 */
function formatQuantity(value?: number | string): string {
  return value === undefined || value === null || value === '' ? '-' : String(value);
}

/** 日期选择值转 `YYYY-MM-DD` */
function toDateString(value?: Dayjs): string | undefined {
  return value ? value.format('YYYY-MM-DD') : undefined;
}

/** 时间选择值转 ISO `YYYY-MM-DDTHH:mm:ss` */
function toDateTimeString(value?: Dayjs): string | undefined {
  return value ? value.format('YYYY-MM-DDTHH:mm:ss') : undefined;
}

/** 主数据下拉选项（ID 为后端 Long，按字符串透传，禁止 Number 丢精度） */
function masterDataOptions(items: MesMasterData[]) {
  return items.map((item) => ({
    value: item.id,
    label: `${item.code} ${item.name}`.trim(),
  }));
}

/** 主数据编码下拉选项（班次等按编码引用） */
function codeOptions(items: MesMasterData[]) {
  return items.map((item) => ({
    value: item.code,
    label: `${item.code} ${item.name}`.trim(),
  }));
}

/** 任务下拉选项 */
function taskOptions(tasks: MesTask[]) {
  return tasks.map((task) => ({
    value: task.id,
    label: `${task.taskNo} ${task.operationName}`.trim(),
  }));
}

/** 业务错误直接展示后端 message（@bluewhale/http 已解包 Result 信封） */
function showError(error: unknown, fallback: string): void {
  if (error instanceof Error && error.message) {
    message.error(error.message);
    return;
  }
  message.error(fallback);
}

/** 服务端分页配置 */
function paginationConfig(
  current: number,
  size: number,
  total: number,
  onChange: (page: number, pageSize: number) => void,
): TablePaginationConfig {
  return {
    current,
    pageSize: size,
    total,
    showSizeChanger: true,
    showTotal: (count) => tt('common.total', { count }),
    onChange,
  };
}

/** 班组成员表单值 */
interface TeamMemberFormValues {
  teamId: EntityId;
  employeeId: EntityId;
  employeeName: string;
  primaryOperator?: number;
  skillLevel?: string;
  joinDate?: Dayjs;
  leaveDate?: Dayjs;
  status?: string;
  remark?: string;
}

/** 班组成员面板 */
function TeamMemberPanel() {
  const [rows, setRows] = useState<MesTeamMember[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [size, setSize] = useState(10);
  const [keyword, setKeyword] = useState('');
  const [status, setStatus] = useState<string | undefined>(undefined);
  const [teams, setTeams] = useState<MesMasterData[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<MesTeamMember | null>(null);
  const [form] = Form.useForm<TeamMemberFormValues>();
  const { t } = useI18n();
  const canManage = hasPermission('sys:mes:workforce:team');
  const memberStatusOptions = Object.entries(MEMBER_STATUS_LABEL_KEYS).map(([value, key]) => ({
    value,
    label: t(key),
  }));
  const skillLevelOptions = Object.entries(SKILL_LEVEL_LABEL_KEYS).map(([value, key]) => ({
    value,
    label: t(key),
  }));
  const primaryOperatorOptions = [
    { value: 1, label: t('common.yes') },
    { value: 0, label: t('common.no') },
  ];

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageMesTeamMembers({
        employeeName: keyword || undefined,
        status,
        current,
        size,
      });
      setRows(page.records);
      setTotal(page.total);
    } catch (error) {
      showError(error, tt('wf.team.loadFailed'));
    } finally {
      setLoading(false);
    }
  }, [keyword, status, current, size]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    void listMesMasterDataOptions('team')
      .then(setTeams)
      .catch((error: unknown) => showError(error, tt('wf.teamOptionsFailed')));
  }, []);

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({
      primaryOperator: 0,
      skillLevel: 'JUNIOR',
      status: 'ENABLED',
    });
    setOpen(true);
  };

  const openEdit = (record: MesTeamMember) => {
    setEditing(record);
    form.setFieldsValue({
      teamId: record.teamId,
      employeeId: record.employeeId,
      employeeName: record.employeeName,
      primaryOperator: record.primaryOperator,
      skillLevel: record.skillLevel,
      joinDate: record.joinDate ? dayjs(record.joinDate) : undefined,
      leaveDate: record.leaveDate ? dayjs(record.leaveDate) : undefined,
      status: record.status,
      remark: record.remark,
    });
    setOpen(true);
  };

  const submit = async () => {
    const values = await form.validateFields();
    const input: MesTeamMemberInput = {
      id: editing?.id,
      teamId: values.teamId,
      employeeId: values.employeeId,
      employeeName: values.employeeName,
      primaryOperator: values.primaryOperator,
      skillLevel: values.skillLevel,
      joinDate: toDateString(values.joinDate),
      leaveDate: toDateString(values.leaveDate),
      status: values.status,
      remark: values.remark,
    };
    try {
      await saveMesTeamMember(input);
      message.success(t('wf.team.saved'));
      setOpen(false);
      await load();
    } catch (error) {
      showError(error, t('wf.team.saveFailed'));
    }
  };

  const toggleStatus = async (record: MesTeamMember) => {
    try {
      await changeMesTeamMemberStatus(record.id, record.status !== 'ENABLED');
      message.success(record.status === 'ENABLED' ? t('wf.team.disabled') : t('wf.team.enabled'));
      await load();
    } catch (error) {
      showError(error, t('wf.team.toggleFailed'));
    }
  };

  const columns: TableProps<MesTeamMember>['columns'] = [
    { title: t('wf.team.col.teamCode'), dataIndex: 'teamCode', key: 'teamCode', width: 120 },
    { title: t('common.employeeId'), dataIndex: 'employeeId', key: 'employeeId', width: 100 },
    { title: t('common.employeeName'), dataIndex: 'employeeName', key: 'employeeName', width: 120 },
    {
      title: t('wf.team.col.primaryOperator'),
      dataIndex: 'primaryOperator',
      key: 'primaryOperator',
      width: 100,
      render: (value: number) =>
        value === 1 ? (
          <Tag color="blue">{t('wf.team.tag.primary')}</Tag>
        ) : (
          <Tag>{t('wf.team.tag.normal')}</Tag>
        ),
    },
    {
      title: t('wf.field.skillLevel'),
      dataIndex: 'skillLevel',
      key: 'skillLevel',
      width: 100,
      render: (value: string) => (value ? labelOf(SKILL_LEVEL_LABEL_KEYS, value, t) : '-'),
    },
    {
      title: t('wf.team.col.joinDate'),
      dataIndex: 'joinDate',
      key: 'joinDate',
      width: 110,
      render: (value: string) => formatDate(value),
    },
    {
      title: t('wf.team.col.leaveDate'),
      dataIndex: 'leaveDate',
      key: 'leaveDate',
      width: 110,
      render: (value: string) => formatDate(value),
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 90,
      render: (value: string) => (
        <Tag color={value === 'ENABLED' ? 'green' : 'default'}>
          {labelOf(MEMBER_STATUS_LABEL_KEYS, value, t)}
        </Tag>
      ),
    },
    { title: t('common.remark'), dataIndex: 'remark', key: 'remark', ellipsis: true },
    {
      title: t('common.actions'),
      key: 'action',
      width: 160,
      render: (_, record) =>
        canManage ? (
          <Space size="small">
            <Button type="link" size="small" onClick={() => openEdit(record)}>
              {t('common.edit')}
            </Button>
            <Popconfirm
              title={
                record.status === 'ENABLED'
                  ? t('wf.team.confirmDisable')
                  : t('wf.team.confirmEnable')
              }
              okText={t('common.confirm')}
              cancelText={t('common.cancel')}
              onConfirm={() => void toggleStatus(record)}
            >
              <Button type="link" size="small" danger={record.status === 'ENABLED'}>
                {record.status === 'ENABLED' ? t('wf.team.disable') : t('wf.team.enable')}
              </Button>
            </Popconfirm>
          </Space>
        ) : null,
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Input.Search
          allowClear
          placeholder={t('common.employeeName')}
          style={{ width: 180 }}
          onSearch={(value) => {
            setCurrent(1);
            setKeyword(value);
          }}
        />
        <Select
          allowClear
          placeholder={t('common.status')}
          style={{ width: 140 }}
          options={memberStatusOptions}
          value={status}
          onChange={(value) => {
            setCurrent(1);
            setStatus(value);
          }}
        />
        <Button onClick={() => void load()}>{t('common.search')}</Button>
        {canManage && (
          <Button type="primary" onClick={openCreate}>
            {t('wf.team.create')}
          </Button>
        )}
      </Space>
      <Table<MesTeamMember>
        rowKey="id"
        size="small"
        loading={loading}
        columns={columns}
        dataSource={rows}
        scroll={{ x: 1100 }}
        pagination={paginationConfig(current, size, total, (page, pageSize) => {
          setCurrent(page);
          setSize(pageSize);
        })}
      />

      <Modal
        title={editing ? t('wf.team.editTitle') : t('wf.team.createTitle')}
        open={open}
        onCancel={() => setOpen(false)}
        onOk={() => void submit()}
        destroyOnHidden
        width={640}
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="teamId"
            label={t('common.team')}
            rules={[{ required: true, message: t('common.selectTeam') }]}
          >
            <Select showSearch optionFilterProp="label" options={masterDataOptions(teams)} />
          </Form.Item>
          <Form.Item
            name="employeeId"
            label={t('common.employeeId')}
            rules={[{ required: true, message: t('common.requiredEmployeeId') }]}
          >
            <InputNumber min={1} precision={0} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item
            name="employeeName"
            label={t('common.employeeName')}
            rules={[{ required: true, message: t('common.requiredEmployeeName') }]}
          >
            <Input maxLength={64} />
          </Form.Item>
          <Form.Item name="primaryOperator" label={t('wf.team.primaryField')}>
            <Select options={primaryOperatorOptions} />
          </Form.Item>
          <Form.Item name="skillLevel" label={t('wf.field.skillLevel')}>
            <Select allowClear options={skillLevelOptions} />
          </Form.Item>
          <Form.Item name="joinDate" label={t('wf.team.joinDateField')}>
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="leaveDate" label={t('wf.team.leaveDateField')}>
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="status" label={t('common.status')}>
            <Select options={memberStatusOptions} />
          </Form.Item>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={2} maxLength={255} />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}

/** 排班表单值 */
interface ShiftFormValues {
  shiftDate: Dayjs;
  shiftCode: string;
  teamId: EntityId;
  stationId: EntityId;
  workCenterId?: EntityId;
  employeeId: EntityId;
  employeeName: string;
  primaryOperator?: number;
  startAt?: Dayjs;
  endAt?: Dayjs;
  remark?: string;
}

/** 排班分配面板 */
function ShiftPanel() {
  const [rows, setRows] = useState<MesShiftAssignment[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [size, setSize] = useState(10);
  const [shiftDate, setShiftDate] = useState<Dayjs | undefined>(undefined);
  const [shiftCode, setShiftCode] = useState<string | undefined>(undefined);
  const [status, setStatus] = useState<string | undefined>(undefined);
  const [teams, setTeams] = useState<MesMasterData[]>([]);
  const [stations, setStations] = useState<MesMasterData[]>([]);
  const [workCenters, setWorkCenters] = useState<MesMasterData[]>([]);
  const [shifts, setShifts] = useState<MesMasterData[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<MesShiftAssignment | null>(null);
  const [form] = Form.useForm<ShiftFormValues>();
  const { t } = useI18n();
  const canManage = hasPermission('sys:mes:workforce:shift');
  const shiftStatusOptions = Object.entries(SHIFT_STATUS_LABEL_KEYS).map(([value, key]) => ({
    value,
    label: t(key),
  }));
  const primaryOperatorOptions = [
    { value: 1, label: t('common.yes') },
    { value: 0, label: t('common.no') },
  ];

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageMesShiftAssignments({
        shiftDate: toDateString(shiftDate),
        shiftCode,
        status,
        current,
        size,
      });
      setRows(page.records);
      setTotal(page.total);
    } catch (error) {
      showError(error, tt('wf.shift.loadFailed'));
    } finally {
      setLoading(false);
    }
  }, [shiftDate, shiftCode, status, current, size]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    void Promise.all([
      listMesMasterDataOptions('team'),
      listMesMasterDataOptions('station'),
      listMesMasterDataOptions('work-center'),
      listMesMasterDataOptions('shift'),
    ])
      .then(([teamItems, stationItems, workCenterItems, shiftItems]) => {
        setTeams(teamItems);
        setStations(stationItems);
        setWorkCenters(workCenterItems);
        setShifts(shiftItems);
      })
      .catch((error: unknown) => showError(error, tt('wf.shift.optionsFailed')));
  }, []);

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({
      shiftDate: dayjs(),
      primaryOperator: 0,
    });
    setOpen(true);
  };

  const openEdit = (record: MesShiftAssignment) => {
    setEditing(record);
    form.setFieldsValue({
      shiftDate: dayjs(record.shiftDate),
      shiftCode: record.shiftCode,
      teamId: record.teamId,
      stationId: record.stationId,
      workCenterId: record.workCenterId,
      employeeId: record.employeeId,
      employeeName: record.employeeName,
      primaryOperator: record.primaryOperator,
      startAt: record.startAt ? dayjs(record.startAt) : undefined,
      endAt: record.endAt ? dayjs(record.endAt) : undefined,
      remark: record.remark,
    });
    setOpen(true);
  };

  const submit = async () => {
    const values = await form.validateFields();
    const input: MesShiftAssignmentInput = {
      id: editing?.id,
      shiftDate: values.shiftDate.format('YYYY-MM-DD'),
      shiftCode: values.shiftCode,
      teamId: values.teamId,
      stationId: values.stationId,
      workCenterId: values.workCenterId,
      employeeId: values.employeeId,
      employeeName: values.employeeName,
      primaryOperator: values.primaryOperator,
      startAt: toDateTimeString(values.startAt),
      endAt: toDateTimeString(values.endAt),
      remark: values.remark,
    };
    try {
      await saveMesShiftAssignment(input);
      message.success(t('wf.shift.saved'));
      setOpen(false);
      await load();
    } catch (error) {
      showError(error, t('wf.shift.saveFailed'));
    }
  };

  const cancelShift = async (record: MesShiftAssignment) => {
    try {
      await cancelMesShiftAssignment(record.id);
      message.success(t('wf.shift.cancelled'));
      await load();
    } catch (error) {
      showError(error, t('wf.shift.cancelFailed'));
    }
  };

  const columns: TableProps<MesShiftAssignment>['columns'] = [
    {
      title: t('wf.shift.col.date'),
      dataIndex: 'shiftDate',
      key: 'shiftDate',
      width: 110,
      render: (value: string) => formatDate(value),
    },
    { title: t('common.shift'), dataIndex: 'shiftCode', key: 'shiftCode', width: 100 },
    { title: t('common.team'), dataIndex: 'teamCode', key: 'teamCode', width: 110 },
    { title: t('common.station'), dataIndex: 'stationCode', key: 'stationCode', width: 110 },
    {
      title: t('common.workCenter'),
      dataIndex: 'workCenterCode',
      key: 'workCenterCode',
      width: 110,
    },
    { title: t('common.employee'), dataIndex: 'employeeName', key: 'employeeName', width: 110 },
    {
      title: t('wf.shift.col.primary'),
      dataIndex: 'primaryOperator',
      key: 'primaryOperator',
      width: 90,
      render: (value: number) =>
        value === 1 ? <Tag color="blue">{t('common.yes')}</Tag> : <Tag>{t('common.no')}</Tag>,
    },
    {
      title: t('common.startTime'),
      dataIndex: 'startAt',
      key: 'startAt',
      width: 150,
      render: (value: string) => formatTime(value),
    },
    {
      title: t('common.endTime'),
      dataIndex: 'endAt',
      key: 'endAt',
      width: 150,
      render: (value: string) => formatTime(value),
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (value: string) => (
        <Tag color={value === 'ASSIGNED' ? 'green' : 'default'}>
          {labelOf(SHIFT_STATUS_LABEL_KEYS, value, t)}
        </Tag>
      ),
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 150,
      render: (_, record) =>
        canManage && record.status === 'ASSIGNED' ? (
          <Space size="small">
            <Button type="link" size="small" onClick={() => openEdit(record)}>
              {t('common.edit')}
            </Button>
            <Popconfirm
              title={t('wf.shift.confirmCancel')}
              okText={t('wf.shift.okCancel')}
              cancelText={t('wf.shift.back')}
              onConfirm={() => void cancelShift(record)}
            >
              <Button type="link" size="small" danger>
                {t('wf.shift.cancelBtn')}
              </Button>
            </Popconfirm>
          </Space>
        ) : null,
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <DatePicker
          allowClear
          placeholder={t('wf.shift.col.date')}
          value={shiftDate}
          onChange={(value) => {
            setCurrent(1);
            setShiftDate(value ?? undefined);
          }}
        />
        <Select
          allowClear
          showSearch
          optionFilterProp="label"
          placeholder={t('common.shift')}
          style={{ width: 150 }}
          options={codeOptions(shifts)}
          value={shiftCode}
          onChange={(value) => {
            setCurrent(1);
            setShiftCode(value);
          }}
        />
        <Select
          allowClear
          placeholder={t('common.status')}
          style={{ width: 140 }}
          options={shiftStatusOptions}
          value={status}
          onChange={(value) => {
            setCurrent(1);
            setStatus(value);
          }}
        />
        <Button onClick={() => void load()}>{t('common.search')}</Button>
        {canManage && (
          <Button type="primary" onClick={openCreate}>
            {t('wf.shift.create')}
          </Button>
        )}
      </Space>
      <Table<MesShiftAssignment>
        rowKey="id"
        size="small"
        loading={loading}
        columns={columns}
        dataSource={rows}
        scroll={{ x: 1300 }}
        pagination={paginationConfig(current, size, total, (page, pageSize) => {
          setCurrent(page);
          setSize(pageSize);
        })}
      />

      <Modal
        title={editing ? t('wf.shift.editTitle') : t('wf.shift.createTitle')}
        open={open}
        onCancel={() => setOpen(false)}
        onOk={() => void submit()}
        destroyOnHidden
        width={640}
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="shiftDate"
            label={t('wf.shift.col.date')}
            rules={[{ required: true, message: t('wf.shift.required.date') }]}
          >
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item
            name="shiftCode"
            label={t('wf.shift.shiftCodeField')}
            rules={[{ required: true, message: t('wf.shift.required.shift') }]}
          >
            <Select showSearch optionFilterProp="label" options={codeOptions(shifts)} />
          </Form.Item>
          <Form.Item
            name="teamId"
            label={t('common.team')}
            rules={[{ required: true, message: t('common.selectTeam') }]}
          >
            <Select showSearch optionFilterProp="label" options={masterDataOptions(teams)} />
          </Form.Item>
          <Form.Item
            name="stationId"
            label={t('common.station')}
            rules={[{ required: true, message: t('wf.shift.required.station') }]}
          >
            <Select showSearch optionFilterProp="label" options={masterDataOptions(stations)} />
          </Form.Item>
          <Form.Item name="workCenterId" label={t('wf.shift.workCenterField')}>
            <Select
              allowClear
              showSearch
              optionFilterProp="label"
              options={masterDataOptions(workCenters)}
            />
          </Form.Item>
          <Form.Item
            name="employeeId"
            label={t('common.employeeId')}
            rules={[{ required: true, message: t('common.requiredEmployeeId') }]}
          >
            <InputNumber min={1} precision={0} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item
            name="employeeName"
            label={t('common.employeeName')}
            rules={[{ required: true, message: t('common.requiredEmployeeName') }]}
          >
            <Input maxLength={64} />
          </Form.Item>
          <Form.Item name="primaryOperator" label={t('wf.shift.primaryField')}>
            <Select options={primaryOperatorOptions} />
          </Form.Item>
          <Form.Item name="startAt" label={t('common.startTime')}>
            <DatePicker showTime style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="endAt" label={t('common.endTime')}>
            <DatePicker showTime style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={2} maxLength={255} />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}

/** 交接班表单值 */
interface HandoverFormValues {
  handoverNo?: string;
  teamId: EntityId;
  fromShiftCode: string;
  toShiftCode: string;
  handoverDate: Dayjs;
  fromEmployeeId?: EntityId;
  fromEmployeeName?: string;
  toEmployeeId?: EntityId;
  toEmployeeName?: string;
  content: string;
  pendingIssues?: string;
  remark?: string;
}

/** 交接班面板 */
function HandoverPanel() {
  const [rows, setRows] = useState<MesHandover[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [size, setSize] = useState(10);
  const [keyword, setKeyword] = useState('');
  const [status, setStatus] = useState<string | undefined>(undefined);
  const [handoverDate, setHandoverDate] = useState<Dayjs | undefined>(undefined);
  const [teams, setTeams] = useState<MesMasterData[]>([]);
  const [shifts, setShifts] = useState<MesMasterData[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [confirmTarget, setConfirmTarget] = useState<MesHandover | null>(null);
  const [form] = Form.useForm<HandoverFormValues>();
  const [confirmForm] = Form.useForm<{ confirmedBy: string }>();
  const { t } = useI18n();
  const canManage = hasPermission('sys:mes:workforce:handover');
  const handoverStatusOptions = Object.entries(HANDOVER_STATUS_LABEL_KEYS).map(([value, key]) => ({
    value,
    label: t(key),
  }));

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageMesHandovers({
        handoverNo: keyword || undefined,
        status,
        handoverDate: toDateString(handoverDate),
        current,
        size,
      });
      setRows(page.records);
      setTotal(page.total);
    } catch (error) {
      showError(error, tt('wf.handover.loadFailed'));
    } finally {
      setLoading(false);
    }
  }, [keyword, status, handoverDate, current, size]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    void Promise.all([listMesMasterDataOptions('team'), listMesMasterDataOptions('shift')])
      .then(([teamItems, shiftItems]) => {
        setTeams(teamItems);
        setShifts(shiftItems);
      })
      .catch((error: unknown) => showError(error, tt('wf.handover.optionsFailed')));
  }, []);

  const openCreate = () => {
    form.resetFields();
    form.setFieldsValue({ handoverDate: dayjs() });
    setOpen(true);
  };

  const submit = async () => {
    const values = await form.validateFields();
    const input: MesHandoverInput = {
      handoverNo: values.handoverNo,
      teamId: values.teamId,
      fromShiftCode: values.fromShiftCode,
      toShiftCode: values.toShiftCode,
      handoverDate: values.handoverDate.format('YYYY-MM-DD'),
      fromEmployeeId: values.fromEmployeeId,
      fromEmployeeName: values.fromEmployeeName,
      toEmployeeId: values.toEmployeeId,
      toEmployeeName: values.toEmployeeName,
      content: values.content,
      pendingIssues: values.pendingIssues,
      remark: values.remark,
    };
    try {
      await createMesHandover(input);
      message.success(t('wf.handover.created'));
      setOpen(false);
      await load();
    } catch (error) {
      showError(error, t('wf.handover.createFailed'));
    }
  };

  const submitConfirm = async () => {
    if (!confirmTarget) {
      return;
    }
    const values = await confirmForm.validateFields();
    try {
      await confirmMesHandover(confirmTarget.id, values.confirmedBy);
      message.success(t('wf.handover.confirmed'));
      setConfirmTarget(null);
      confirmForm.resetFields();
      await load();
    } catch (error) {
      showError(error, t('wf.handover.confirmFailed'));
    }
  };

  const columns: TableProps<MesHandover>['columns'] = [
    { title: t('wf.handover.col.no'), dataIndex: 'handoverNo', key: 'handoverNo', width: 160 },
    {
      title: t('wf.handover.col.date'),
      dataIndex: 'handoverDate',
      key: 'handoverDate',
      width: 110,
      render: (value: string) => formatDate(value),
    },
    { title: t('common.team'), dataIndex: 'teamCode', key: 'teamCode', width: 110 },
    {
      title: t('wf.handover.col.fromShift'),
      dataIndex: 'fromShiftCode',
      key: 'fromShiftCode',
      width: 100,
    },
    {
      title: t('wf.handover.col.toShift'),
      dataIndex: 'toShiftCode',
      key: 'toShiftCode',
      width: 100,
    },
    {
      title: t('wf.handover.col.fromEmployee'),
      dataIndex: 'fromEmployeeName',
      key: 'fromEmployeeName',
      width: 100,
    },
    {
      title: t('wf.handover.col.toEmployee'),
      dataIndex: 'toEmployeeName',
      key: 'toEmployeeName',
      width: 100,
    },
    { title: t('wf.handover.col.content'), dataIndex: 'content', key: 'content', ellipsis: true },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 90,
      render: (value: string) => (
        <Tag color={value === 'CONFIRMED' ? 'green' : 'blue'}>
          {labelOf(HANDOVER_STATUS_LABEL_KEYS, value, t)}
        </Tag>
      ),
    },
    {
      title: t('wf.handover.col.confirmedBy'),
      dataIndex: 'confirmedBy',
      key: 'confirmedBy',
      width: 100,
    },
    {
      title: t('wf.handover.col.confirmedAt'),
      dataIndex: 'confirmedAt',
      key: 'confirmedAt',
      width: 150,
      render: (value: string) => formatTime(value),
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 100,
      render: (_, record) =>
        canManage && record.status === 'DRAFT' ? (
          <Button
            type="link"
            size="small"
            onClick={() => {
              confirmForm.resetFields();
              setConfirmTarget(record);
            }}
          >
            {t('common.confirm')}
          </Button>
        ) : null,
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Input.Search
          allowClear
          placeholder={t('wf.handover.col.no')}
          style={{ width: 180 }}
          onSearch={(value) => {
            setCurrent(1);
            setKeyword(value);
          }}
        />
        <DatePicker
          allowClear
          placeholder={t('wf.handover.col.date')}
          value={handoverDate}
          onChange={(value) => {
            setCurrent(1);
            setHandoverDate(value ?? undefined);
          }}
        />
        <Select
          allowClear
          placeholder={t('common.status')}
          style={{ width: 140 }}
          options={handoverStatusOptions}
          value={status}
          onChange={(value) => {
            setCurrent(1);
            setStatus(value);
          }}
        />
        <Button onClick={() => void load()}>{t('common.search')}</Button>
        {canManage && (
          <Button type="primary" onClick={openCreate}>
            {t('wf.handover.create')}
          </Button>
        )}
      </Space>
      <Table<MesHandover>
        rowKey="id"
        size="small"
        loading={loading}
        columns={columns}
        dataSource={rows}
        scroll={{ x: 1400 }}
        pagination={paginationConfig(current, size, total, (page, pageSize) => {
          setCurrent(page);
          setSize(pageSize);
        })}
      />

      <Modal
        title={t('wf.handover.create')}
        open={open}
        onCancel={() => setOpen(false)}
        onOk={() => void submit()}
        destroyOnHidden
        width={720}
      >
        <Form form={form} layout="vertical">
          <Form.Item name="handoverNo" label={t('wf.handover.col.no')}>
            <Input maxLength={64} placeholder={t('wf.handover.autoNo')} />
          </Form.Item>
          <Form.Item
            name="teamId"
            label={t('common.team')}
            rules={[{ required: true, message: t('common.selectTeam') }]}
          >
            <Select showSearch optionFilterProp="label" options={masterDataOptions(teams)} />
          </Form.Item>
          <Form.Item
            name="fromShiftCode"
            label={t('wf.handover.col.fromShift')}
            rules={[{ required: true, message: t('wf.handover.required.fromShift') }]}
          >
            <Select showSearch optionFilterProp="label" options={codeOptions(shifts)} />
          </Form.Item>
          <Form.Item
            name="toShiftCode"
            label={t('wf.handover.col.toShift')}
            rules={[{ required: true, message: t('wf.handover.required.toShift') }]}
          >
            <Select showSearch optionFilterProp="label" options={codeOptions(shifts)} />
          </Form.Item>
          <Form.Item
            name="handoverDate"
            label={t('wf.handover.col.date')}
            rules={[{ required: true, message: t('wf.handover.required.date') }]}
          >
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="fromEmployeeId" label={t('wf.handover.field.fromEmployeeId')}>
            <InputNumber min={1} precision={0} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="fromEmployeeName" label={t('wf.handover.field.fromEmployeeName')}>
            <Input maxLength={64} />
          </Form.Item>
          <Form.Item name="toEmployeeId" label={t('wf.handover.field.toEmployeeId')}>
            <InputNumber min={1} precision={0} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="toEmployeeName" label={t('wf.handover.field.toEmployeeName')}>
            <Input maxLength={64} />
          </Form.Item>
          <Form.Item
            name="content"
            label={t('wf.handover.col.content')}
            rules={[{ required: true, message: t('wf.handover.required.content') }]}
          >
            <Input.TextArea rows={3} maxLength={1000} />
          </Form.Item>
          <Form.Item name="pendingIssues" label={t('wf.handover.field.pendingIssues')}>
            <Input.TextArea rows={2} maxLength={1000} />
          </Form.Item>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={2} maxLength={255} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={t('wf.handover.confirmTitle', { no: confirmTarget?.handoverNo ?? '' })}
        open={confirmTarget !== null}
        onCancel={() => setConfirmTarget(null)}
        onOk={() => void submitConfirm()}
        destroyOnHidden
      >
        <Form form={confirmForm} layout="vertical">
          <Form.Item
            name="confirmedBy"
            label={t('wf.handover.col.confirmedBy')}
            rules={[{ required: true, message: t('wf.handover.required.confirmedBy') }]}
          >
            <Input maxLength={64} />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}

/** 工时登记表单值 */
interface WorkHourFormValues {
  employeeId: EntityId;
  employeeName: string;
  workDate: Dayjs;
  taskId: EntityId;
  startAt: Dayjs;
  endAt: Dayjs;
  pauseSeconds?: number;
  source?: string;
  remark?: string;
}

/** 工时管理面板 */
function WorkHourPanel() {
  const [rows, setRows] = useState<MesWorkHour[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [size, setSize] = useState(10);
  const [workDate, setWorkDate] = useState<Dayjs | undefined>(undefined);
  const [status, setStatus] = useState<string | undefined>(undefined);
  const [source, setSource] = useState<string | undefined>(undefined);
  const [tasks, setTasks] = useState<MesTask[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [form] = Form.useForm<WorkHourFormValues>();
  const { t } = useI18n();
  const canManage = hasPermission('sys:mes:workforce:work-hour');
  const hourSourceOptions = Object.entries(WORK_HOUR_SOURCE_LABEL_KEYS).map(([value, key]) => ({
    value,
    label: t(key),
  }));
  const hourStatusOptions = Object.entries(WORK_HOUR_STATUS_LABEL_KEYS).map(([value, key]) => ({
    value,
    label: t(key),
  }));

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageMesWorkHours({
        workDate: toDateString(workDate),
        status,
        source,
        current,
        size,
      });
      setRows(page.records);
      setTotal(page.total);
    } catch (error) {
      showError(error, tt('wf.hour.loadFailed'));
    } finally {
      setLoading(false);
    }
  }, [workDate, status, source, current, size]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    void pageMesTasks({ current: 1, size: 200 })
      .then((page) => setTasks(page.records))
      .catch((error: unknown) => showError(error, tt('wf.hour.optionsFailed')));
  }, []);

  const openCreate = () => {
    form.resetFields();
    form.setFieldsValue({
      workDate: dayjs(),
      pauseSeconds: 0,
      source: 'MANUAL',
      startAt: dayjs().startOf('hour'),
      endAt: dayjs().startOf('hour').add(1, 'hour'),
    });
    setOpen(true);
  };

  const submit = async () => {
    const values = await form.validateFields();
    const input: MesWorkHourInput = {
      employeeId: values.employeeId,
      employeeName: values.employeeName,
      workDate: values.workDate.format('YYYY-MM-DD'),
      taskId: values.taskId,
      startAt: values.startAt.format('YYYY-MM-DDTHH:mm:ss'),
      endAt: values.endAt.format('YYYY-MM-DDTHH:mm:ss'),
      pauseSeconds: values.pauseSeconds,
      source: values.source,
      remark: values.remark,
    };
    try {
      await registerMesWorkHour(input);
      message.success(t('wf.hour.registered'));
      setOpen(false);
      await load();
    } catch (error) {
      showError(error, t('wf.hour.registerFailed'));
    }
  };

  const voidRecord = async (record: MesWorkHour) => {
    try {
      await voidMesWorkHour(record.id);
      message.success(t('wf.hour.voided'));
      await load();
    } catch (error) {
      showError(error, t('wf.hour.voidFailed'));
    }
  };

  const columns: TableProps<MesWorkHour>['columns'] = [
    { title: t('common.employee'), dataIndex: 'employeeName', key: 'employeeName', width: 110 },
    {
      title: t('wf.hour.col.workDate'),
      dataIndex: 'workDate',
      key: 'workDate',
      width: 110,
      render: (value: string) => formatDate(value),
    },
    { title: t('wf.hour.col.taskNo'), dataIndex: 'taskNo', key: 'taskNo', width: 140 },
    {
      title: t('common.workOrderCode'),
      dataIndex: 'workOrderCode',
      key: 'workOrderCode',
      width: 140,
    },
    {
      title: t('common.startTime'),
      dataIndex: 'startAt',
      key: 'startAt',
      width: 150,
      render: (value: string) => formatTime(value),
    },
    {
      title: t('common.endTime'),
      dataIndex: 'endAt',
      key: 'endAt',
      width: 150,
      render: (value: string) => formatTime(value),
    },
    {
      title: t('wf.hour.col.pauseSeconds'),
      dataIndex: 'pauseSeconds',
      key: 'pauseSeconds',
      width: 100,
    },
    {
      title: t('wf.hour.col.net'),
      dataIndex: 'netSeconds',
      key: 'netSeconds',
      width: 100,
      render: (value: number) => formatSeconds(value),
    },
    {
      title: t('wf.hour.col.source'),
      dataIndex: 'source',
      key: 'source',
      width: 90,
      render: (value: string) => (value ? labelOf(WORK_HOUR_SOURCE_LABEL_KEYS, value, t) : '-'),
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (value: string) => (
        <Tag color={value === 'VALID' ? 'green' : 'default'}>
          {labelOf(WORK_HOUR_STATUS_LABEL_KEYS, value, t)}
        </Tag>
      ),
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 100,
      render: (_, record) =>
        canManage && record.status === 'VALID' ? (
          <Popconfirm
            title={t('wf.hour.confirmVoid')}
            okText={t('wf.hour.voidBtn')}
            cancelText={t('common.cancel')}
            onConfirm={() => void voidRecord(record)}
          >
            <Button type="link" size="small" danger>
              {t('wf.hour.voidBtn')}
            </Button>
          </Popconfirm>
        ) : null,
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <DatePicker
          allowClear
          placeholder={t('wf.hour.col.workDate')}
          value={workDate}
          onChange={(value) => {
            setCurrent(1);
            setWorkDate(value ?? undefined);
          }}
        />
        <Select
          allowClear
          placeholder={t('wf.hour.col.source')}
          style={{ width: 130 }}
          options={hourSourceOptions}
          value={source}
          onChange={(value) => {
            setCurrent(1);
            setSource(value);
          }}
        />
        <Select
          allowClear
          placeholder={t('common.status')}
          style={{ width: 130 }}
          options={hourStatusOptions}
          value={status}
          onChange={(value) => {
            setCurrent(1);
            setStatus(value);
          }}
        />
        <Button onClick={() => void load()}>{t('common.search')}</Button>
        {canManage && (
          <Button type="primary" onClick={openCreate}>
            {t('wf.hour.manual')}
          </Button>
        )}
      </Space>
      <Table<MesWorkHour>
        rowKey="id"
        size="small"
        loading={loading}
        columns={columns}
        dataSource={rows}
        scroll={{ x: 1300 }}
        pagination={paginationConfig(current, size, total, (page, pageSize) => {
          setCurrent(page);
          setSize(pageSize);
        })}
      />

      <Modal
        title={t('wf.hour.manualTitle')}
        open={open}
        onCancel={() => setOpen(false)}
        onOk={() => void submit()}
        destroyOnHidden
        width={640}
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="employeeId"
            label={t('common.employeeId')}
            rules={[{ required: true, message: t('common.requiredEmployeeId') }]}
          >
            <InputNumber min={1} precision={0} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item
            name="employeeName"
            label={t('common.employeeName')}
            rules={[{ required: true, message: t('common.requiredEmployeeName') }]}
          >
            <Input maxLength={64} />
          </Form.Item>
          <Form.Item
            name="workDate"
            label={t('wf.hour.col.workDate')}
            rules={[{ required: true, message: t('wf.hour.required.workDate') }]}
          >
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item
            name="taskId"
            label={t('common.task')}
            rules={[{ required: true, message: t('wf.hour.required.task') }]}
          >
            <Select showSearch optionFilterProp="label" options={taskOptions(tasks)} />
          </Form.Item>
          <Form.Item
            name="startAt"
            label={t('common.startTime')}
            rules={[{ required: true, message: t('wf.hour.required.startAt') }]}
          >
            <DatePicker showTime style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item
            name="endAt"
            label={t('common.endTime')}
            rules={[{ required: true, message: t('wf.hour.required.endAt') }]}
          >
            <DatePicker showTime style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="pauseSeconds" label={t('wf.hour.col.pauseSeconds')}>
            <InputNumber min={0} precision={0} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="source" label={t('wf.hour.sourceField')}>
            <Select options={hourSourceOptions} />
          </Form.Item>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={2} maxLength={255} />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}

/** 绩效统计面板 */
function PerformancePanel() {
  const [rows, setRows] = useState<MesPerformanceStat[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [size, setSize] = useState(10);
  const [statLevel, setStatLevel] = useState<MesPerformanceLevel>('DAILY');
  const [period, setPeriod] = useState<Dayjs>(dayjs());
  const [teams, setTeams] = useState<MesMasterData[]>([]);
  const [teamId, setTeamId] = useState<number | undefined>(undefined);
  const [loading, setLoading] = useState(false);
  const [aggregating, setAggregating] = useState(false);
  const [periodLocked, setPeriodLocked] = useState(false);
  const [lockOpen, setLockOpen] = useState(false);
  const [lockForm] = Form.useForm<{ lockedBy: string }>();
  const { t } = useI18n();
  const canAggregate = hasPermission('sys:mes:workforce:performance');
  const performanceLevelOptions = Object.entries(PERFORMANCE_LEVEL_LABEL_KEYS).map(
    ([value, key]) => ({
      value,
      label: t(key),
    }),
  );
  const canLock = hasPermission('sys:mes:workforce:lock');

  const periodCode = statLevel === 'DAILY' ? period.format('YYYYMMDD') : period.format('YYYYMM');
  const monthCode = period.format('YYYYMM');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [page, lockedPage] = await Promise.all([
        pageMesPerformance({ statLevel, periodCode, teamId, current, size }),
        pageMesPerformance({
          statLevel: 'MONTHLY',
          periodCode: monthCode,
          locked: 1,
          teamId,
          current: 1,
          size: 1,
        }),
      ]);
      setRows(page.records);
      setTotal(page.total);
      setPeriodLocked(lockedPage.total > 0);
    } catch (error) {
      showError(error, tt('wf.perf.loadFailed'));
    } finally {
      setLoading(false);
    }
  }, [statLevel, periodCode, monthCode, teamId, current, size]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    void listMesMasterDataOptions('team')
      .then(setTeams)
      .catch((error: unknown) => showError(error, tt('wf.teamOptionsFailed')));
  }, []);

  const aggregate = async () => {
    setAggregating(true);
    try {
      const result = await aggregateMesPerformance({ statLevel, periodCode, teamId });
      message.success(t('wf.perf.aggregated', { period: periodCode, count: result.length }));
      await load();
    } catch (error) {
      showError(error, t('wf.perf.aggregateFailed'));
    } finally {
      setAggregating(false);
    }
  };

  const submitLock = async () => {
    const values = await lockForm.validateFields();
    try {
      const result = await lockMesPerformance({
        periodCode: monthCode,
        lockedBy: values.lockedBy,
        teamId,
      });
      message.success(
        t('wf.perf.locked', { locked: result.lockedCount, already: result.alreadyLockedCount }),
      );
      setLockOpen(false);
      lockForm.resetFields();
      await load();
    } catch (error) {
      showError(error, t('wf.perf.lockFailed'));
    }
  };

  const columns: TableProps<MesPerformanceStat>['columns'] = [
    {
      title: t('wf.perf.col.level'),
      dataIndex: 'statLevel',
      key: 'statLevel',
      width: 100,
      render: (value: string) => labelOf(PERFORMANCE_LEVEL_LABEL_KEYS, value, t),
    },
    { title: t('common.employee'), dataIndex: 'employeeName', key: 'employeeName', width: 110 },
    { title: t('common.team'), dataIndex: 'teamCode', key: 'teamCode', width: 110 },
    {
      title: t('wf.perf.col.statDate'),
      dataIndex: 'workDate',
      key: 'workDate',
      width: 110,
      render: (value: string) => formatDate(value),
    },
    { title: t('wf.perf.col.periodCode'), dataIndex: 'periodCode', key: 'periodCode', width: 110 },
    {
      title: t('wf.perf.col.production'),
      dataIndex: 'productionQuantity',
      key: 'productionQuantity',
      width: 100,
      render: (value: number | string) => formatQuantity(value),
    },
    {
      title: t('wf.perf.col.qualified'),
      dataIndex: 'qualifiedQuantity',
      key: 'qualifiedQuantity',
      width: 100,
      render: (value: number | string) => formatQuantity(value),
    },
    {
      title: t('wf.perf.col.defect'),
      dataIndex: 'defectQuantity',
      key: 'defectQuantity',
      width: 100,
      render: (value: number | string) => formatQuantity(value),
    },
    {
      title: t('wf.perf.col.workTime'),
      dataIndex: 'workSeconds',
      key: 'workSeconds',
      width: 100,
      render: (value: number) => formatSeconds(value),
    },
    {
      title: t('wf.perf.col.standardTime'),
      dataIndex: 'standardSeconds',
      key: 'standardSeconds',
      width: 100,
      render: (value: number) => formatSeconds(value),
    },
    {
      title: t('wf.perf.col.efficiency'),
      dataIndex: 'efficiency',
      key: 'efficiency',
      width: 100,
      render: (value: number | string) => formatRate(value),
    },
    {
      title: t('wf.perf.col.passRate'),
      dataIndex: 'passRate',
      key: 'passRate',
      width: 100,
      render: (value: number | string) => formatRate(value),
    },
    {
      title: t('wf.perf.col.locked'),
      dataIndex: 'locked',
      key: 'locked',
      width: 90,
      render: (value: number) =>
        value === 1 ? (
          <Tag color="orange">{t('wf.perf.tag.locked')}</Tag>
        ) : (
          <Tag>{t('wf.perf.tag.unlocked')}</Tag>
        ),
    },
    {
      title: t('wf.perf.col.lockedBy'),
      dataIndex: 'lockedBy',
      key: 'lockedBy',
      width: 100,
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      {periodLocked && <Alert type="warning" showIcon message={t('wf.perf.lockAlert')} />}
      <Space wrap>
        <Select
          style={{ width: 130 }}
          options={performanceLevelOptions}
          value={statLevel}
          onChange={(value) => {
            setCurrent(1);
            setStatLevel(value as MesPerformanceLevel);
          }}
        />
        <DatePicker
          allowClear={false}
          picker={statLevel === 'DAILY' ? 'date' : 'month'}
          value={period}
          onChange={(value) => {
            if (value) {
              setCurrent(1);
              setPeriod(value);
            }
          }}
        />
        <Select
          allowClear
          showSearch
          optionFilterProp="label"
          placeholder={t('common.team')}
          style={{ width: 180 }}
          options={masterDataOptions(teams)}
          value={teamId}
          onChange={(value) => {
            setCurrent(1);
            setTeamId(value);
          }}
        />
        <Button onClick={() => void load()}>{t('common.search')}</Button>
        {canAggregate && (
          <Button type="primary" loading={aggregating} onClick={() => void aggregate()}>
            {t('wf.perf.aggregateBtn')}
          </Button>
        )}
        {canLock && (
          <Button
            disabled={statLevel !== 'MONTHLY' || periodLocked}
            onClick={() => {
              lockForm.resetFields();
              setLockOpen(true);
            }}
          >
            {t('wf.perf.lockBtn')}
          </Button>
        )}
        {statLevel !== 'MONTHLY' && !periodLocked && (
          <Typography.Text type="secondary">{t('wf.perf.lockHint')}</Typography.Text>
        )}
      </Space>
      <Table<MesPerformanceStat>
        rowKey="id"
        size="small"
        loading={loading}
        columns={columns}
        dataSource={rows}
        scroll={{ x: 1500 }}
        pagination={paginationConfig(current, size, total, (page, pageSize) => {
          setCurrent(page);
          setSize(pageSize);
        })}
      />

      <Modal
        title={t('wf.perf.lockTitle', { period: monthCode })}
        open={lockOpen}
        onCancel={() => setLockOpen(false)}
        onOk={() => void submitLock()}
        destroyOnHidden
      >
        <Form form={lockForm} layout="vertical">
          <Form.Item
            name="lockedBy"
            label={t('wf.perf.col.lockedBy')}
            rules={[{ required: true, message: t('wf.perf.required.lockedBy') }]}
          >
            <Input maxLength={64} />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}

/** 技能矩阵表单值 */
interface SkillFormValues {
  employeeId: EntityId;
  employeeName: string;
  skillCode: string;
  skillName: string;
  skillLevel?: string;
  certifiedAt?: Dayjs;
  expiryAt?: Dayjs;
  status?: string;
  remark?: string;
}

/** 技能矩阵面板 */
function SkillPanel() {
  const [rows, setRows] = useState<MesSkillMatrix[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [size, setSize] = useState(10);
  const [keyword, setKeyword] = useState('');
  const [skillLevel, setSkillLevel] = useState<string | undefined>(undefined);
  const [status, setStatus] = useState<string | undefined>(undefined);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<MesSkillMatrix | null>(null);
  const [form] = Form.useForm<SkillFormValues>();
  const { t } = useI18n();
  const canManage = hasPermission('sys:mes:workforce:skill');
  const skillLevelOptions = Object.entries(SKILL_LEVEL_LABEL_KEYS).map(([value, key]) => ({
    value,
    label: t(key),
  }));
  const skillStatusOptions = Object.entries(SKILL_STATUS_LABEL_KEYS).map(([value, key]) => ({
    value,
    label: t(key),
  }));

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageMesSkills({
        skillCode: keyword || undefined,
        skillLevel,
        status,
        current,
        size,
      });
      setRows(page.records);
      setTotal(page.total);
    } catch (error) {
      showError(error, tt('wf.skill.loadFailed'));
    } finally {
      setLoading(false);
    }
  }, [keyword, skillLevel, status, current, size]);

  useEffect(() => {
    void load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({ skillLevel: 'JUNIOR', status: 'ENABLED' });
    setOpen(true);
  };

  const openEdit = (record: MesSkillMatrix) => {
    setEditing(record);
    form.setFieldsValue({
      employeeId: record.employeeId,
      employeeName: record.employeeName,
      skillCode: record.skillCode,
      skillName: record.skillName,
      skillLevel: record.skillLevel,
      certifiedAt: record.certifiedAt ? dayjs(record.certifiedAt) : undefined,
      expiryAt: record.expiryAt ? dayjs(record.expiryAt) : undefined,
      status: record.status,
      remark: record.remark,
    });
    setOpen(true);
  };

  const submit = async () => {
    const values = await form.validateFields();
    const input: MesSkillMatrixInput = {
      id: editing?.id,
      employeeId: values.employeeId,
      employeeName: values.employeeName,
      skillCode: values.skillCode,
      skillName: values.skillName,
      skillLevel: values.skillLevel,
      certifiedAt: toDateString(values.certifiedAt),
      expiryAt: toDateString(values.expiryAt),
      status: values.status,
      remark: values.remark,
    };
    try {
      await saveMesSkillMatrix(input);
      message.success(t('wf.skill.saved'));
      setOpen(false);
      await load();
    } catch (error) {
      showError(error, t('wf.skill.saveFailed'));
    }
  };

  const columns: TableProps<MesSkillMatrix>['columns'] = [
    { title: t('common.employeeId'), dataIndex: 'employeeId', key: 'employeeId', width: 100 },
    { title: t('common.employeeName'), dataIndex: 'employeeName', key: 'employeeName', width: 120 },
    { title: t('wf.field.skillCode'), dataIndex: 'skillCode', key: 'skillCode', width: 130 },
    { title: t('wf.field.skillName'), dataIndex: 'skillName', key: 'skillName', width: 150 },
    {
      title: t('wf.field.skillLevel'),
      dataIndex: 'skillLevel',
      key: 'skillLevel',
      width: 100,
      render: (value: string) => (value ? labelOf(SKILL_LEVEL_LABEL_KEYS, value, t) : '-'),
    },
    {
      title: t('wf.skill.col.certifiedAt'),
      dataIndex: 'certifiedAt',
      key: 'certifiedAt',
      width: 110,
      render: (value: string) => formatDate(value),
    },
    {
      title: t('wf.skill.col.expiryAt'),
      dataIndex: 'expiryAt',
      key: 'expiryAt',
      width: 110,
      render: (value: string) => formatDate(value),
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (value: string) => (
        <Tag color={value === 'ENABLED' ? 'green' : value === 'EXPIRED' ? 'orange' : 'default'}>
          {labelOf(SKILL_STATUS_LABEL_KEYS, value, t)}
        </Tag>
      ),
    },
    { title: t('common.remark'), dataIndex: 'remark', key: 'remark', ellipsis: true },
    {
      title: t('common.actions'),
      key: 'action',
      width: 90,
      render: (_, record) =>
        canManage ? (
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
          placeholder={t('wf.field.skillCode')}
          style={{ width: 180 }}
          onSearch={(value) => {
            setCurrent(1);
            setKeyword(value);
          }}
        />
        <Select
          allowClear
          placeholder={t('wf.field.skillLevel')}
          style={{ width: 140 }}
          options={skillLevelOptions}
          value={skillLevel}
          onChange={(value) => {
            setCurrent(1);
            setSkillLevel(value);
          }}
        />
        <Select
          allowClear
          placeholder={t('common.status')}
          style={{ width: 140 }}
          options={skillStatusOptions}
          value={status}
          onChange={(value) => {
            setCurrent(1);
            setStatus(value);
          }}
        />
        <Button onClick={() => void load()}>{t('common.search')}</Button>
        {canManage && (
          <Button type="primary" onClick={openCreate}>
            {t('wf.skill.create')}
          </Button>
        )}
      </Space>
      <Table<MesSkillMatrix>
        rowKey="id"
        size="small"
        loading={loading}
        columns={columns}
        dataSource={rows}
        scroll={{ x: 1100 }}
        pagination={paginationConfig(current, size, total, (page, pageSize) => {
          setCurrent(page);
          setSize(pageSize);
        })}
      />

      <Modal
        title={editing ? t('wf.skill.editTitle') : t('wf.skill.createTitle')}
        open={open}
        onCancel={() => setOpen(false)}
        onOk={() => void submit()}
        destroyOnHidden
        width={640}
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="employeeId"
            label={t('common.employeeId')}
            rules={[{ required: true, message: t('common.requiredEmployeeId') }]}
          >
            <InputNumber min={1} precision={0} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item
            name="employeeName"
            label={t('common.employeeName')}
            rules={[{ required: true, message: t('common.requiredEmployeeName') }]}
          >
            <Input maxLength={64} />
          </Form.Item>
          <Form.Item
            name="skillCode"
            label={t('wf.field.skillCode')}
            rules={[{ required: true, message: t('wf.skill.required.code') }]}
          >
            <Input maxLength={64} />
          </Form.Item>
          <Form.Item
            name="skillName"
            label={t('wf.field.skillName')}
            rules={[{ required: true, message: t('wf.skill.required.name') }]}
          >
            <Input maxLength={128} />
          </Form.Item>
          <Form.Item name="skillLevel" label={t('wf.field.skillLevel')}>
            <Select allowClear options={skillLevelOptions} />
          </Form.Item>
          <Form.Item name="certifiedAt" label={t('wf.skill.col.certifiedAt')}>
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="expiryAt" label={t('wf.skill.col.expiryAt')}>
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="status" label={t('common.status')}>
            <Select options={skillStatusOptions} />
          </Form.Item>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={2} maxLength={255} />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}

/** 人员绩效页 */
export default function WorkforcePage({ initialTab = 'team' }: { initialTab?: WorkforceTab }) {
  const { t } = useI18n();
  const [tab, setTab] = useState<WorkforceTab>(initialTab);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const items: TabsProps['items'] = [
    { key: 'team', label: t('wf.tab.team'), children: <TeamMemberPanel /> },
    { key: 'shift', label: t('wf.tab.shift'), children: <ShiftPanel /> },
    { key: 'handover', label: t('wf.tab.handover'), children: <HandoverPanel /> },
    { key: 'work-hour', label: t('wf.tab.workHour'), children: <WorkHourPanel /> },
    { key: 'performance', label: t('wf.tab.performance'), children: <PerformancePanel /> },
    { key: 'skill', label: t('wf.tab.skill'), children: <SkillPanel /> },
  ];

  return (
    <Tabs
      activeKey={tab}
      onChange={(key) => setTab(key as WorkforceTab)}
      items={items}
      destroyInactiveTabPane
    />
  );
}
