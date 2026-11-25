// 慰问帮扶（M-P3）：申请 → 提交审批 → 同步 → 登记发放。
//
// 提交时必须把「审批不可达」如实告诉用户：后端返回 approvalStarted=false 表示
// 数据已保存但仍是草稿，页面不能提示「已提交」；这里直接 message.warning 展示后端提示。
// 登记发放只对 APPROVED 开放，避免前端先发钱后补审批。

import {
  Button,
  Card,
  Drawer,
  Form,
  Input,
  InputNumber,
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
  Tooltip,
  message,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import dayjs from 'dayjs';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  createUnionRelief,
  pageUnionMembers,
  pageUnionReliefs,
  payUnionRelief,
  submitUnionRelief,
  syncUnionRelief,
  updateUnionRelief,
  type UnionMemberView,
  type UnionReliefSaveCommand,
  type UnionReliefView,
} from '../api/party';
import { hasPermission } from '../api/client';
import { useI18n } from '../i18n';
import type { MessageKey } from '../i18n/messages';

/** 每页条数 */
const PAGE_SIZE = 10;

/** 状态选项与颜色：标签只存词条键，渲染时现翻 */
const STATUS_OPTIONS: Array<{ value: string; labelKey: MessageKey }> = [
  { value: 'DRAFT', labelKey: 'enum.draft' },
  { value: 'SUBMITTED', labelKey: 'enum.inApproval' },
  { value: 'APPROVED', labelKey: 'enum.approved' },
  { value: 'REJECTED', labelKey: 'enum.rejected' },
  { value: 'PAID', labelKey: 'enum.reliefPaid' },
];

/** 状态颜色 */
const STATUS_COLOR: Record<string, string> = {
  DRAFT: 'default',
  SUBMITTED: 'orange',
  APPROVED: 'green',
  REJECTED: 'red',
  PAID: 'blue',
};

/** 状态 → 词条键（后端只给枚举值，标签由前端现翻） */
const STATUS_LABEL_KEYS: Record<string, MessageKey> = {
  DRAFT: 'enum.draft',
  SUBMITTED: 'enum.inApproval',
  APPROVED: 'enum.approved',
  REJECTED: 'enum.rejected',
  PAID: 'enum.reliefPaid',
};

/** 慰问类型选项：只存词条键，渲染时现翻 */
const RELIEF_TYPE_OPTIONS: Array<{ value: string; labelKey: MessageKey }> = [
  { value: 'DIFFICULTY', labelKey: 'enum.reliefDifficulty' },
  { value: 'CONDOLENCE', labelKey: 'enum.reliefCondolence' },
  { value: 'MEDICAL', labelKey: 'enum.reliefMedical' },
  { value: 'EDUCATION', labelKey: 'enum.reliefEducation' },
  { value: 'OTHER', labelKey: 'enum.other' },
];

/** 慰问类型 → 词条键 */
const RELIEF_TYPE_LABEL_KEYS: Record<string, MessageKey> = {
  DIFFICULTY: 'enum.reliefDifficulty',
  CONDOLENCE: 'enum.reliefCondolence',
  MEDICAL: 'enum.reliefMedical',
  EDUCATION: 'enum.reliefEducation',
  OTHER: 'enum.other',
};

/**
 * 格式化时间。
 *
 * @param value 时间文本
 * @returns 展示用时间
 */
function formatTime(value?: string | null): string {
  return value ? dayjs(value).format('YYYY-MM-DD HH:mm') : '—';
}

/** 慰问帮扶页 */
export default function UnionReliefPage() {
  const { t } = useI18n();
  const [rows, setRows] = useState<UnionReliefView[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [keyword, setKeyword] = useState('');
  const [status, setStatus] = useState<string | undefined>();
  const [reliefType, setReliefType] = useState<string | undefined>();
  const [year, setYear] = useState<number | undefined>();
  const [loading, setLoading] = useState(false);

  const [members, setMembers] = useState<UnionMemberView[]>([]);
  const [editing, setEditing] = useState<UnionReliefView | null>(null);
  const [open, setOpen] = useState(false);
  const [form] = Form.useForm<UnionReliefSaveCommand>();

  const canManage = hasPermission('sys:union:relief:manage');

  const memberText = useCallback(
    (item: UnionMemberView) =>
      t('relief.memberOption', { name: item.memberName, no: item.memberNo }),
    [t],
  );

  const memberLabel = useMemo(() => {
    const map = new Map<number, string>();
    members.forEach((item) => map.set(item.id, memberText(item)));
    return (id: number) => map.get(id) ?? `#${id}`;
  }, [memberText, members]);

  const memberOptions = useMemo(
    () => members.map((item) => ({ value: item.id, label: memberText(item) })),
    [memberText, members],
  );

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageUnionReliefs({
        keyword: keyword || undefined,
        status,
        reliefType,
        year,
        current,
        size: PAGE_SIZE,
      });
      setRows(page.records);
      setTotal(Number(page.total));
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('relief.loadFailed'));
    } finally {
      setLoading(false);
    }
  }, [current, keyword, reliefType, status, t, year]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    pageUnionMembers({ status: 'ACTIVE', current: 1, size: 200 })
      .then((page) => setMembers(page.records))
      .catch(() => setMembers([]));
  }, []);

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({ reliefType: 'DIFFICULTY' });
    setOpen(true);
  };

  const openEdit = (row: UnionReliefView) => {
    setEditing(row);
    form.setFieldsValue({
      unionMemberId: row.unionMemberId,
      reliefType: row.reliefType,
      amount: row.amount,
      reason: row.reason,
      remark: row.remark ?? undefined,
    });
    setOpen(true);
  };

  const submitEditor = async () => {
    const values = await form.validateFields();
    const payload: UnionReliefSaveCommand = {
      unionMemberId: values.unionMemberId,
      reliefType: values.reliefType,
      amount: values.amount,
      reason: values.reason,
      remark: values.remark ?? null,
    };
    try {
      if (editing) {
        await updateUnionRelief(editing.id, payload);
        message.success(t('relief.updated'));
      } else {
        await createUnionRelief(payload);
        message.success(t('relief.draftCreated'));
      }
      setOpen(false);
      await load();
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('common.actionFailed'));
    }
  };

  const submitApproval = async (row: UnionReliefView) => {
    try {
      const result = await submitUnionRelief(row.id);
      if (result.approvalStarted) {
        message.success(t('relief.submitted'));
      } else {
        message.warning(result.approvalHint || t('relief.approvalUnavailable'));
      }
      await load();
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('relief.submitFailed'));
    }
  };

  const sync = async (row: UnionReliefView) => {
    try {
      const view = await syncUnionRelief(row.id);
      const key = STATUS_LABEL_KEYS[view.status];
      message.success(t('relief.synced', { status: key ? t(key) : view.status }));
      await load();
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('relief.syncFailed'));
    }
  };

  const pay = async (row: UnionReliefView) => {
    try {
      await payUnionRelief(row.id);
      message.success(t('relief.paid'));
      await load();
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('relief.payFailed'));
    }
  };

  const columns: ColumnsType<UnionReliefView> = [
    { title: t('relief.no'), dataIndex: 'reliefNo', width: 130 },
    {
      title: t('relief.member'),
      dataIndex: 'unionMemberId',
      width: 150,
      render: (value: number) => memberLabel(value),
    },
    {
      title: t('relief.type'),
      dataIndex: 'reliefType',
      width: 100,
      render: (value: string) => {
        const key = RELIEF_TYPE_LABEL_KEYS[value];
        return key ? t(key) : value;
      },
    },
    { title: t('common.year'), dataIndex: 'applyYear', width: 80 },
    {
      title: t('common.amount'),
      dataIndex: 'amount',
      width: 110,
      render: (value: number) => `¥${Number(value ?? 0).toFixed(2)}`,
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      width: 90,
      render: (value: string) => {
        const key = STATUS_LABEL_KEYS[value];
        return <Tag color={STATUS_COLOR[value] ?? 'default'}>{key ? t(key) : value}</Tag>;
      },
    },
    { title: t('relief.reason'), dataIndex: 'reason', ellipsis: true },
    {
      title: t('relief.submitTime'),
      dataIndex: 'submitTime',
      width: 160,
      render: (value?: string | null) => formatTime(value),
    },
    {
      title: t('relief.approvalHint'),
      dataIndex: 'approvalHint',
      width: 160,
      ellipsis: true,
      render: (value: string | null | undefined) => value ?? '—',
    },
    {
      title: t('common.operation'),
      key: 'actions',
      width: 170,
      render: (_value, row) =>
        canManage ? (
          <Space size={4} wrap>
            {row.status === 'DRAFT' ? (
              <>
                <Button type="link" size="small" onClick={() => openEdit(row)}>
                  {t('common.edit')}
                </Button>
                <Button type="link" size="small" onClick={() => void submitApproval(row)}>
                  {t('relief.submit')}
                </Button>
              </>
            ) : null}
            {row.status === 'SUBMITTED' ? (
              <Button type="link" size="small" onClick={() => void sync(row)}>
                {t('relief.sync')}
              </Button>
            ) : null}
            {row.status === 'APPROVED' ? (
              <Popconfirm title={t('relief.payConfirm')} onConfirm={() => void pay(row)}>
                <Button type="link" size="small">
                  {t('relief.pay')}
                </Button>
              </Popconfirm>
            ) : null}
          </Space>
        ) : (
          '—'
        ),
    },
  ];

  return (
    <Card
      title={t('relief.title')}
      size="small"
      extra={
        <Space wrap>
          <Input.Search
            allowClear
            placeholder={t('relief.searchPlaceholder')}
            style={{ width: 200 }}
            onSearch={(value) => {
              setCurrent(1);
              setKeyword(value.trim());
            }}
          />
          <Select
            allowClear
            placeholder={t('common.allStatus')}
            style={{ width: 110 }}
            options={STATUS_OPTIONS.map((item) => ({
              value: item.value,
              label: t(item.labelKey),
            }))}
            value={status}
            onChange={(value) => {
              setCurrent(1);
              setStatus(value);
            }}
          />
          <Select
            allowClear
            placeholder={t('common.allType')}
            style={{ width: 120 }}
            options={RELIEF_TYPE_OPTIONS.map((item) => ({
              value: item.value,
              label: t(item.labelKey),
            }))}
            value={reliefType}
            onChange={(value) => {
              setCurrent(1);
              setReliefType(value);
            }}
          />
          <InputNumber
            placeholder={t('relief.yearPlaceholder')}
            min={2000}
            max={2100}
            style={{ width: 100 }}
            value={year ?? null}
            onChange={(value) => {
              setCurrent(1);
              setYear(typeof value === 'number' ? value : undefined);
            }}
          />
          {canManage ? (
            <Button type="primary" onClick={openCreate}>
              {t('relief.create')}
            </Button>
          ) : null}
        </Space>
      }
    >
      <Table
        rowKey="id"
        size="small"
        loading={loading}
        columns={columns}
        dataSource={rows}
        scroll={{ x: 1400 }}
        pagination={{
          current,
          pageSize: PAGE_SIZE,
          total,
          showSizeChanger: false,
          onChange: setCurrent,
        }}
      />

      <Drawer
        title={editing ? t('relief.editTitle') : t('relief.newTitle')}
        width={560}
        open={open}
        onClose={() => setOpen(false)}
        extra={
          <Space>
            <Button onClick={() => setOpen(false)}>{t('common.cancel')}</Button>
            <Button type="primary" onClick={() => void submitEditor()}>
              {t('common.saveDraft')}
            </Button>
          </Space>
        }
      >
        <Form form={form} layout="vertical" preserve={false}>
          <Form.Item
            name="unionMemberId"
            label={t('relief.member')}
            rules={[{ required: true, message: t('relief.memberRequired') }]}
          >
            <Select
              showSearch
              optionFilterProp="label"
              options={memberOptions}
              placeholder={t('relief.memberPlaceholder')}
              notFoundContent={t('relief.noMembers')}
            />
          </Form.Item>
          <Form.Item
            name="reliefType"
            label={t('relief.type')}
            rules={[{ required: true, message: t('relief.typeRequired') }]}
          >
            <Select
              options={RELIEF_TYPE_OPTIONS.map((item) => ({
                value: item.value,
                label: t(item.labelKey),
              }))}
            />
          </Form.Item>
          <Form.Item
            name="amount"
            label={t('common.amount')}
            rules={[{ required: true, message: t('relief.amountRequired') }]}
          >
            <InputNumber min={0.01} precision={2} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item
            name="reason"
            label={t('relief.reason')}
            rules={[{ required: true, message: t('relief.reasonRequired') }]}
          >
            <Input.TextArea rows={4} maxLength={500} showCount />
          </Form.Item>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input maxLength={255} />
          </Form.Item>
          <Tooltip title={t('relief.draftTooltip')}>
            <span>{t('relief.draftNote')}</span>
          </Tooltip>
        </Form>
      </Drawer>
    </Card>
  );
}
