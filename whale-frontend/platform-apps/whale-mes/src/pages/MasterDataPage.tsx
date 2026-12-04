// MES 基础主数据页：车间 / 产线 / 工作中心 / 工位 / 班组 / 班次 / 工序 七个页签
// 统一走 /mes/master-data/{kind} 接口，前端按类型渲染字段与下级引用下拉。
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import {
  Button,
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
import type { TableProps, TabsProps } from 'antd';
import {
  deleteMesMasterData,
  listMesDeptTree,
  listMesMasterDataOptions,
  pageMesMasterData,
  saveMesMasterData,
  type MasterDataKind,
  type MesDeptNode,
  type MesMasterData,
  type MesMasterDataInput,
} from '../api/mes';
import { hasPermission } from '../utils/permission';
import { useI18n } from '../i18n';
import { tt } from '../i18n/t';
import type { MessageKey } from '../i18n/messages';

/** 统一下拉选项：只存词条键，渲染期现翻 */
interface SelectOption {
  value: string | number;
  labelKey: MessageKey;
}

/** 主数据字典：类型 -> 启用记录 */
type Lookup = Partial<Record<MasterDataKind, MesMasterData[]>>;

/** 表单控件类型 */
type FieldControl = 'text' | 'textarea' | 'number' | 'select' | 'parent' | 'time' | 'dept';

/** 部门下拉选项（树拍平后带层级缩进） */
interface DeptOption {
  value: string;
  label: string;
}

/** 表单字段配置 */
interface FieldConfig {
  /** 字段名 */
  name: keyof MesMasterDataInput;
  /** 标签词条键（渲染期现翻） */
  labelKey: MessageKey;
  /** 控件类型 */
  control: FieldControl;
  /** 是否必填 */
  required?: boolean;
  /** 文本最大长度 */
  maxLength?: number;
  /** 数字精度 */
  precision?: number;
  /** 数字最小值 */
  min?: number;
  /** 静态选项 */
  options?: SelectOption[];
  /** 上级主数据类型（控件类型为 parent 时生效） */
  parentKind?: MasterDataKind;
  /** 输入占位词条键 */
  placeholderKey?: MessageKey;
  /** 校验规则描述 */
  extra?: string;
}

/** 列配置：渲染函数可直接读取上级字典 */
interface ColumnConfig {
  /** 列标题词条键 */
  titleKey: MessageKey;
  /** 列宽 */
  width?: number;
  /** 单元格渲染 */
  render: (record: MesMasterData, lookups: Lookup) => ReactNode;
}

/** 单个主数据页签配置 */
interface KindConfig {
  /** 主数据类型 */
  kind: MasterDataKind;
  /** 页签标题词条键 */
  labelKey: MessageKey;
  /** 表单字段 */
  fields: FieldConfig[];
  /** 列表列 */
  columns: ColumnConfig[];
  /** 新建默认值 */
  defaults?: Record<string, unknown>;
}

/** 状态选项 */
const STATUS_OPTIONS: SelectOption[] = [
  { value: 'ENABLED', labelKey: 'mdata.enabled' },
  { value: 'DISABLED', labelKey: 'mdata.disabled' },
];

/** 工作中心类型选项 */
const CENTER_TYPE_OPTIONS: SelectOption[] = [
  { value: 'MACHINE', labelKey: 'mdata.centerType.MACHINE' },
  { value: 'LINE', labelKey: 'mdata.centerType.LINE' },
  { value: 'CELL', labelKey: 'mdata.centerType.CELL' },
];

/** 工序类型选项 */
const OPERATION_TYPE_OPTIONS: SelectOption[] = [
  { value: 'PROCESS', labelKey: 'mdata.operationType.PROCESS' },
  { value: 'INSPECT', labelKey: 'mdata.operationType.INSPECT' },
  { value: 'PACK', labelKey: 'mdata.operationType.PACK' },
];

/** 跨日选项 */
const CROSS_DAY_OPTIONS: SelectOption[] = [
  { value: 0, labelKey: 'common.no' },
  { value: 1, labelKey: 'common.yes' },
];

/** 影响可用率选项 */
const AFFECT_OPTIONS: SelectOption[] = [
  { value: 0, labelKey: 'common.no' },
  { value: 1, labelKey: 'common.yes' },
];

/** 时间格式校验 */
const TIME_PATTERN = /^\d{2}:\d{2}(:\d{2})?$/;

/** 基础字段：编码 / 名称 */
const CODE_NAME_FIELDS: FieldConfig[] = [
  { name: 'code', labelKey: 'common.code', control: 'text', required: true, maxLength: 64 },
  { name: 'name', labelKey: 'common.name', control: 'text', required: true, maxLength: 128 },
];

/** 基础字段：状态 / 备注 */
const STATUS_REMARK_FIELDS: FieldConfig[] = [
  {
    name: 'status',
    labelKey: 'common.status',
    control: 'select',
    required: true,
    options: STATUS_OPTIONS,
  },
  { name: 'remark', labelKey: 'common.remark', control: 'textarea' },
];

/** 状态标签（文案由调用方传入，避免这里再取一次语言） */
function StatusTag({ status }: { status: string }) {
  const { t } = useI18n();
  return (
    <Tag color={status === 'ENABLED' ? 'green' : 'default'}>
      {status === 'ENABLED' ? t('mdata.enabled') : t('mdata.disabled')}
    </Tag>
  );
}

/** 上级引用展示：编码 + 名称，未命中时回退为 ID */
function parentLabel(lookups: Lookup, kind: MasterDataKind, id?: string): string {
  if (!id) return '-';
  const found = lookups[kind]?.find((item) => item.id === id);
  return found ? `${found.code} ${found.name}`.trim() : id;
}

/** 七个主数据页签配置 */
const KIND_CONFIGS: KindConfig[] = [
  {
    kind: 'workshop',
    labelKey: 'mdata.tab.workshop',
    fields: [
      ...CODE_NAME_FIELDS,
      { name: 'address', labelKey: 'mdata.workshopLocation', control: 'text', maxLength: 255 },
      { name: 'managerName', labelKey: 'mdata.workshopManager', control: 'text', maxLength: 64 },
      // 归属部门是数据范围在 MES 的唯一映射点：不填的车间只对管理员可见
      { name: 'deptId', labelKey: 'mdata.belongsDept', control: 'dept' },
      ...STATUS_REMARK_FIELDS,
    ],
    columns: [
      { titleKey: 'common.code', width: 120, render: (record) => record.code },
      { titleKey: 'common.name', render: (record) => record.name },
      { titleKey: 'mdata.manager', width: 110, render: (record) => record.managerName ?? '-' },
      { titleKey: 'mdata.location', render: (record) => record.address ?? '-' },
      {
        titleKey: 'common.status',
        width: 90,
        render: (record) => <StatusTag status={record.status} />,
      },
    ],
  },
  {
    kind: 'line',
    labelKey: 'mdata.tab.line',
    fields: [
      ...CODE_NAME_FIELDS,
      {
        name: 'workshopId',
        labelKey: 'mdata.belongsWorkshop',
        control: 'parent',
        parentKind: 'workshop',
        required: true,
      },
      ...STATUS_REMARK_FIELDS,
    ],
    columns: [
      { titleKey: 'common.code', width: 120, render: (record) => record.code },
      { titleKey: 'common.name', render: (record) => record.name },
      {
        titleKey: 'mdata.belongsWorkshop',
        width: 180,
        render: (record, lookups) => parentLabel(lookups, 'workshop', record.workshopId),
      },
      {
        titleKey: 'common.status',
        width: 90,
        render: (record) => <StatusTag status={record.status} />,
      },
    ],
  },
  {
    kind: 'work-center',
    labelKey: 'mdata.tab.workCenter',
    fields: [
      ...CODE_NAME_FIELDS,
      {
        name: 'workshopId',
        labelKey: 'mdata.belongsWorkshop',
        control: 'parent',
        parentKind: 'workshop',
        required: true,
      },
      {
        name: 'lineId',
        labelKey: 'mdata.belongsLine',
        control: 'parent',
        parentKind: 'line',
        required: true,
      },
      {
        name: 'centerType',
        labelKey: 'mdata.centerType',
        control: 'select',
        required: true,
        options: CENTER_TYPE_OPTIONS,
      },
      {
        name: 'capacityPerShift',
        labelKey: 'mdata.capacityPerShift',
        control: 'number',
        precision: 2,
        min: 0,
      },
      ...STATUS_REMARK_FIELDS,
    ],
    defaults: { centerType: 'MACHINE', capacityPerShift: 0 },
    columns: [
      { titleKey: 'common.code', width: 120, render: (record) => record.code },
      { titleKey: 'common.name', render: (record) => record.name },
      {
        titleKey: 'mdata.belongsLine',
        width: 160,
        render: (record, lookups) => parentLabel(lookups, 'line', record.lineId),
      },
      { titleKey: 'common.type', width: 90, render: (record) => record.centerType ?? '-' },
      {
        titleKey: 'mdata.capacityPerShift',
        width: 110,
        render: (record) => String(record.capacityPerShift ?? 0),
      },
      {
        titleKey: 'common.status',
        width: 90,
        render: (record) => <StatusTag status={record.status} />,
      },
    ],
  },
  {
    kind: 'station',
    labelKey: 'mdata.tab.station',
    fields: [
      ...CODE_NAME_FIELDS,
      {
        name: 'lineId',
        labelKey: 'mdata.belongsLine',
        control: 'parent',
        parentKind: 'line',
        required: true,
      },
      {
        name: 'workCenterId',
        labelKey: 'mdata.belongsWorkCenter',
        control: 'parent',
        parentKind: 'work-center',
        required: true,
      },
      ...STATUS_REMARK_FIELDS,
    ],
    columns: [
      { titleKey: 'common.code', width: 120, render: (record) => record.code },
      { titleKey: 'common.name', render: (record) => record.name },
      {
        titleKey: 'mdata.belongsLine',
        width: 160,
        render: (record, lookups) => parentLabel(lookups, 'line', record.lineId),
      },
      {
        titleKey: 'mdata.belongsWorkCenter',
        width: 180,
        render: (record, lookups) => parentLabel(lookups, 'work-center', record.workCenterId),
      },
      {
        titleKey: 'common.status',
        width: 90,
        render: (record) => <StatusTag status={record.status} />,
      },
    ],
  },
  {
    kind: 'team',
    labelKey: 'mdata.tab.team',
    fields: [
      ...CODE_NAME_FIELDS,
      {
        name: 'workshopId',
        labelKey: 'mdata.belongsWorkshop',
        control: 'parent',
        parentKind: 'workshop',
        required: true,
      },
      { name: 'leaderName', labelKey: 'mdata.teamLeader', control: 'text', maxLength: 64 },
      ...STATUS_REMARK_FIELDS,
    ],
    columns: [
      { titleKey: 'common.code', width: 120, render: (record) => record.code },
      { titleKey: 'common.name', render: (record) => record.name },
      {
        titleKey: 'mdata.belongsWorkshop',
        width: 180,
        render: (record, lookups) => parentLabel(lookups, 'workshop', record.workshopId),
      },
      { titleKey: 'mdata.teamLeader', width: 110, render: (record) => record.leaderName ?? '-' },
      {
        titleKey: 'common.status',
        width: 90,
        render: (record) => <StatusTag status={record.status} />,
      },
    ],
  },
  {
    kind: 'shift',
    labelKey: 'mdata.tab.shift',
    fields: [
      ...CODE_NAME_FIELDS,
      {
        name: 'startTime',
        labelKey: 'mdata.startTime',
        control: 'time',
        required: true,
        placeholderKey: 'mdata.shiftStartPlaceholder',
      },
      {
        name: 'endTime',
        labelKey: 'mdata.endTime',
        control: 'time',
        required: true,
        placeholderKey: 'mdata.shiftEndPlaceholder',
      },
      {
        name: 'crossDay',
        labelKey: 'mdata.crossDay',
        control: 'select',
        options: CROSS_DAY_OPTIONS,
      },
      ...STATUS_REMARK_FIELDS,
    ],
    defaults: { crossDay: 0 },
    columns: [
      { titleKey: 'common.code', width: 120, render: (record) => record.code },
      { titleKey: 'common.name', render: (record) => record.name },
      { titleKey: 'mdata.startTime', width: 120, render: (record) => record.startTime ?? '-' },
      { titleKey: 'mdata.endTime', width: 120, render: (record) => record.endTime ?? '-' },
      {
        titleKey: 'mdata.crossDayShort',
        width: 80,
        // 列渲染在模块级配置里，用 tt() 现读语言
        render: (record) => (record.crossDay === 1 ? tt('common.yes') : tt('common.no')),
      },
      {
        titleKey: 'common.status',
        width: 90,
        render: (record) => <StatusTag status={record.status} />,
      },
    ],
  },
  {
    kind: 'operation',
    labelKey: 'mdata.tab.operation',
    fields: [
      ...CODE_NAME_FIELDS,
      {
        name: 'operationType',
        labelKey: 'mdata.operationType',
        control: 'select',
        required: true,
        options: OPERATION_TYPE_OPTIONS,
      },
      {
        name: 'standardMinutes',
        labelKey: 'mdata.standardMinutes',
        control: 'number',
        precision: 2,
        min: 0,
      },
      ...STATUS_REMARK_FIELDS,
    ],
    defaults: { operationType: 'PROCESS', standardMinutes: 0 },
    columns: [
      { titleKey: 'common.code', width: 120, render: (record) => record.code },
      { titleKey: 'common.name', render: (record) => record.name },
      { titleKey: 'common.type', width: 90, render: (record) => record.operationType ?? '-' },
      {
        titleKey: 'mdata.standardMinutesShort',
        width: 110,
        render: (record) => String(record.standardMinutes ?? 0),
      },
      {
        titleKey: 'common.status',
        width: 90,
        render: (record) => <StatusTag status={record.status} />,
      },
    ],
  },
  {
    kind: 'defect-code',
    labelKey: 'mdata.tab.defectCode',
    fields: [
      ...CODE_NAME_FIELDS,
      { name: 'category', labelKey: 'mdata.defectCategory', control: 'text', maxLength: 64 },
      ...STATUS_REMARK_FIELDS,
    ],
    columns: [
      { titleKey: 'common.code', width: 120, render: (record) => record.code },
      { titleKey: 'common.name', render: (record) => record.name },
      { titleKey: 'mdata.category', width: 140, render: (record) => record.category ?? '-' },
      {
        titleKey: 'common.status',
        width: 90,
        render: (record) => <StatusTag status={record.status} />,
      },
    ],
  },
  {
    kind: 'reason-code',
    labelKey: 'mdata.tab.reasonCode',
    fields: [
      ...CODE_NAME_FIELDS,
      { name: 'category', labelKey: 'mdata.reasonCategory', control: 'text', maxLength: 64 },
      {
        name: 'affectAvailability',
        labelKey: 'mdata.affectAvailability',
        control: 'select',
        options: AFFECT_OPTIONS,
      },
      ...STATUS_REMARK_FIELDS,
    ],
    defaults: { affectAvailability: 0 },
    columns: [
      { titleKey: 'common.code', width: 120, render: (record) => record.code },
      { titleKey: 'common.name', render: (record) => record.name },
      { titleKey: 'mdata.category', width: 140, render: (record) => record.category ?? '-' },
      {
        titleKey: 'mdata.affectAvailabilityShort',
        width: 120,
        render: (record) => (record.affectAvailability === 1 ? tt('common.yes') : tt('common.no')),
      },
      {
        titleKey: 'common.status',
        width: 90,
        render: (record) => <StatusTag status={record.status} />,
      },
    ],
  },
];

/** 渲染表单控件（t 由调用方传入：本函数是纯函数，拿不到 hook） */
function renderControl(
  field: FieldConfig,
  lookups: Lookup,
  deptOptions: DeptOption[],
  t: (key: MessageKey) => string,
) {
  const placeholder = field.placeholderKey ? t(field.placeholderKey) : undefined;
  switch (field.control) {
    case 'textarea':
      return <Input.TextArea rows={2} maxLength={255} />;
    case 'number':
      return (
        <InputNumber
          min={field.min ?? 0}
          precision={field.precision}
          style={{ width: '100%' }}
          placeholder={placeholder}
        />
      );
    case 'time':
      return <Input maxLength={8} placeholder={placeholder} />;
    case 'parent': {
      const options = (lookups[field.parentKind as MasterDataKind] ?? []).map((item) => ({
        value: item.id,
        label: `${item.code} ${item.name}`.trim(),
      }));
      return <Select allowClear showSearch optionFilterProp="label" options={options} />;
    }
    case 'dept':
      return (
        <Select
          allowClear
          showSearch
          optionFilterProp="label"
          placeholder={t('mdata.belongsDeptHint')}
          options={deptOptions}
        />
      );
    case 'select':
      return (
        <Select
          options={field.options?.map(({ value, labelKey }) => ({ value, label: t(labelKey) }))}
        />
      );
    default:
      return <Input maxLength={field.maxLength} placeholder={placeholder} />;
  }
}

/** 单个主数据页签 */
interface MasterDataTabProps {
  /** 页签配置 */
  config: KindConfig;
  /** 上级字典 */
  lookups: Lookup;
  /** 部门下拉（车间归属部门） */
  deptOptions: DeptOption[];
  /** 外部刷新令牌（父级字典变更后递增） */
  refreshToken: number;
  /** 保存 / 删除成功后通知父级刷新字典 */
  onChanged: () => void;
}

/** 主数据表单值：各字段均为标量 */
type MasterDataFormValues = Record<string, string | number | undefined>;

/** 主数据页签：列表 + 表单弹窗 */
function MasterDataTab({
  config,
  lookups,
  deptOptions,
  refreshToken,
  onChanged,
}: MasterDataTabProps) {
  const { t } = useI18n();
  const [data, setData] = useState<MesMasterData[]>([]);
  const [loading, setLoading] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<MesMasterData | null>(null);
  const [form] = Form.useForm<MasterDataFormValues>();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageMesMasterData(config.kind, { size: 200, code: keyword || undefined });
      setData(page.records);
    } finally {
      setLoading(false);
    }
  }, [config.kind, keyword]);

  useEffect(() => {
    void load();
  }, [load, refreshToken]);

  useEffect(() => {
    if (!open) return;
    if (editing) {
      form.setFieldsValue(editing as unknown as MasterDataFormValues);
    } else {
      form.resetFields();
      form.setFieldsValue((config.defaults ?? {}) as MasterDataFormValues);
    }
  }, [open, editing, form, config.defaults]);

  const handleSave = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    await saveMesMasterData(config.kind, {
      ...(config.defaults ?? {}),
      ...values,
      id: editing?.id,
    } as unknown as MesMasterDataInput);
    message.success(t('mdata.saved'));
    setOpen(false);
    setEditing(null);
    onChanged();
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteMesMasterData(config.kind, id);
      message.success(t('mdata.deleted'));
      onChanged();
    } catch {
      message.error(t('mdata.deleteFailed'));
    }
  };

  const deptColumn: TableProps<MesMasterData>['columns'] =
    config.kind === 'workshop'
      ? [
          {
            title: t('mdata.belongsDept'),
            key: 'deptId',
            width: 160,
            render: (_: unknown, record: MesMasterData) =>
              deptOptions.find((item) => item.value === record.deptId)?.label.trim() ??
              record.deptId ??
              '-',
          },
        ]
      : [];

  const columns: TableProps<MesMasterData>['columns'] = [
    ...config.columns.map((column) => ({
      title: t(column.titleKey),
      key: column.titleKey,
      width: column.width,
      render: (_: unknown, record: MesMasterData) => column.render(record, lookups),
    })),
    ...deptColumn,
    {
      title: t('common.actions'),
      key: 'action',
      width: 140,
      render: (_: unknown, record: MesMasterData) => (
        <Space size="small">
          {hasPermission('sys:mes:master:edit') ? (
            <Button
              type="link"
              size="small"
              onClick={() => {
                setEditing(record);
                setOpen(true);
              }}
            >
              {t('common.edit')}
            </Button>
          ) : null}
          {hasPermission('sys:mes:master:delete') ? (
            <Popconfirm
              title={t('mdata.confirmDelete')}
              okText={t('common.delete')}
              cancelText={t('common.cancel')}
              onConfirm={() => handleDelete(record.id)}
            >
              <Button type="link" size="small" danger>
                {t('common.delete')}
              </Button>
            </Popconfirm>
          ) : null}
        </Space>
      ),
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space>
        <Input.Search
          allowClear
          placeholder={t('mdata.searchPlaceholder')}
          style={{ width: 240 }}
          onSearch={(value) => setKeyword(value)}
        />
        {hasPermission('sys:mes:master:add') ? (
          <Button
            type="primary"
            onClick={() => {
              setEditing(null);
              setOpen(true);
            }}
          >
            {t('mdata.createTitle', { label: t(config.labelKey) })}
          </Button>
        ) : null}
      </Space>
      <Table<MesMasterData> rowKey="id" loading={loading} columns={columns} dataSource={data} />
      <Modal
        open={open}
        title={
          editing
            ? t('mdata.editTitle', { label: t(config.labelKey) })
            : t('mdata.createTitle', { label: t(config.labelKey) })
        }
        onOk={handleSave}
        onCancel={() => {
          setOpen(false);
          setEditing(null);
        }}
        destroyOnClose
      >
        <Form form={form} layout="vertical">
          {config.fields.map((field) => (
            <Form.Item
              key={field.name}
              name={field.name}
              label={t(field.labelKey)}
              extra={field.extra}
              rules={
                field.required
                  ? [
                      {
                        required: true,
                        message: t('mdata.requiredTemplate', { label: t(field.labelKey) }),
                      },
                    ]
                  : field.control === 'time'
                    ? [{ pattern: TIME_PATTERN, message: t('mdata.timeFormat') }]
                    : undefined
              }
            >
              {renderControl(field, lookups, deptOptions, t)}
            </Form.Item>
          ))}
        </Form>
      </Modal>
    </Space>
  );
}

/** 需要作为上级下拉字典加载的主数据类型 */
const LOOKUP_KINDS: MasterDataKind[] = ['workshop', 'line', 'work-center', 'team'];

/** 部门树拍平为带层级缩进的下拉选项（不做懒加载：部门数在几十量级） */
function flattenDeptTree(nodes: MesDeptNode[], depth: number): DeptOption[] {
  return nodes.flatMap((node) => [
    {
      value: node.id,
      label: `${'　'.repeat(depth)}${node.deptName}`,
    },
    ...flattenDeptTree(node.children ?? [], depth + 1),
  ]);
}

/** 主数据页 */
export default function MasterDataPage() {
  const { t } = useI18n();
  const [lookups, setLookups] = useState<Lookup>({});
  const [deptOptions, setDeptOptions] = useState<DeptOption[]>([]);
  const [refreshToken, setRefreshToken] = useState(0);

  useEffect(() => {
    // 部门树取不到不影响主数据维护，只是归属部门下拉为空
    void listMesDeptTree()
      .then((nodes) => setDeptOptions(flattenDeptTree(nodes, 0)))
      .catch(() => setDeptOptions([]));
  }, []);

  const loadLookups = useCallback(async () => {
    const results = await Promise.all(
      LOOKUP_KINDS.map(async (kind) => [kind, await listMesMasterDataOptions(kind)] as const),
    );
    setLookups(Object.fromEntries(results) as Lookup);
  }, []);

  useEffect(() => {
    void loadLookups();
  }, [loadLookups, refreshToken]);

  const items: TabsProps['items'] = KIND_CONFIGS.map((config) => ({
    key: config.kind,
    label: t(config.labelKey),
    children: (
      <MasterDataTab
        config={config}
        lookups={lookups}
        deptOptions={deptOptions}
        refreshToken={refreshToken}
        onChanged={() => setRefreshToken((value) => value + 1)}
      />
    ),
  }));

  return <Tabs items={items} />;
}
