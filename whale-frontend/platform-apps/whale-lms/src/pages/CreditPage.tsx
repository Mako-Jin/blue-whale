// 学分页：规则维护（口径）+ 台账（记账与查询）+ 年度汇总。
//
// 权限码与 migration-5.87-lms-m4a/b.sql 对齐（sys:lms:credit:manage）。
// 口径：同一业务事件只记一次，重复记账返回已有记录；没有匹配规则时后端直接报错，
// 不会静默落 0 分记录——前端因此把「先配规则再记账」写在提示里。

import {
  Button,
  Card,
  Col,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Row,
  Select,
  Space,
  Statistic,
  Table,
  Tabs,
  Tag,
  message,
} from 'antd';
import type { Dayjs } from 'dayjs';
import { useCallback, useEffect, useState } from 'react';
import { hasPermission } from '../api/client';
import {
  accrueCredit,
  changeCreditRuleStatus,
  createCreditRule,
  creditSummary,
  deleteCreditRule,
  pageCreditRules,
  pageCredits,
  updateCreditRule,
  type CreditLedgerItem,
  type CreditRuleItem,
  type CreditSource,
  type CreditSummary,
} from '../api/credit';
import { useI18n } from '../i18n';
import { businessSourceLabel, tagOf, type TagMeta } from '../utils/tag';

/** 学分来源可选项（来源名与证书页共用一套翻译） */
const SOURCE_OPTIONS: CreditSource[] = ['COURSE', 'EXAM', 'TRAINING'];

/** 状态展示：颜色 + 词条键，渲染时现翻 */
const STATUS_TAG: Record<string, TagMeta> = {
  ENABLED: { color: 'green', labelKey: 'enum.enabled' },
  DISABLED: { color: 'default', labelKey: 'enum.disabled' },
};

/** 规则表单值 */
interface RuleValues {
  ruleCode: string;
  name: string;
  sourceType: CreditSource;
  matchId?: number;
  credit: number;
  remark?: string;
}

/** 记账表单值 */
interface AccrueValues {
  userId: number;
  username?: string;
  sourceType: CreditSource;
  sourceId: number;
  occurredAt?: Dayjs;
  remark?: string;
}

/** 规则行 */
interface RuleRow extends CreditRuleItem {
  key: string;
}

/** 台账行 */
interface LedgerRow extends CreditLedgerItem {
  key: string;
}

/** 学分规则面板 */
function RulePanel() {
  const { t } = useI18n();
  const [form] = Form.useForm<RuleValues>();
  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState<RuleRow[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [keyword, setKeyword] = useState<string | undefined>();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<CreditRuleItem | null>(null);
  const canManage = hasPermission('sys:lms:credit:manage');

  const load = useCallback(
    async (page = 1, nextKeyword = keyword) => {
      setLoading(true);
      try {
        const data = await pageCreditRules({ keyword: nextKeyword, current: page, size: 10 });
        setRows((data.records ?? []).map((item) => ({ ...item, key: String(item.id) })));
        setTotal(data.total ?? 0);
        setCurrent(page);
      } finally {
        setLoading(false);
      }
    },
    [keyword],
  );

  useEffect(() => {
    void load(1, undefined);
    // 首次加载
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({ sourceType: 'EXAM', matchId: 0, credit: 2 });
    setOpen(true);
  };

  const openEdit = (row: CreditRuleItem) => {
    setEditing(row);
    form.setFieldsValue({
      ruleCode: row.ruleCode,
      name: row.name,
      sourceType: row.sourceType,
      matchId: row.matchId,
      credit: row.credit,
      remark: row.remark,
    });
    setOpen(true);
  };

  const onSubmit = async (values: RuleValues) => {
    setSaving(true);
    try {
      if (editing) {
        await updateCreditRule(editing.id, values);
        message.success(t('credit.ruleUpdated'));
      } else {
        await createCreditRule(values);
        message.success(t('credit.ruleCreated'));
      }
      setOpen(false);
      await load(editing ? current : 1, keyword);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Space style={{ marginBottom: 12 }} wrap>
        <Input.Search
          placeholder={t('credit.ruleSearchPlaceholder')}
          allowClear
          style={{ width: 240 }}
          onSearch={(value) => {
            setKeyword(value || undefined);
            void load(1, value || undefined);
          }}
        />
        {canManage && (
          <Button type="primary" onClick={openCreate}>
            {t('credit.createRule')}
          </Button>
        )}
      </Space>
      <Table<RuleRow>
        rowKey="key"
        loading={loading}
        dataSource={rows}
        pagination={{ current, total, pageSize: 10, onChange: (page) => void load(page, keyword) }}
        columns={[
          { title: t('credit.ruleCode'), dataIndex: 'ruleCode', width: 150 },
          { title: t('credit.ruleName'), dataIndex: 'name' },
          {
            title: t('credit.source'),
            dataIndex: 'sourceType',
            width: 110,
            render: (value: CreditSource) => businessSourceLabel(value, t),
          },
          {
            title: t('credit.scope'),
            dataIndex: 'matchId',
            width: 140,
            render: (value: number, row) =>
              row.matchAll ? t('credit.scopeAll') : t('credit.scopeObject', { id: value }),
          },
          { title: t('credit.credit'), dataIndex: 'credit', width: 90 },
          {
            title: t('common.status'),
            dataIndex: 'status',
            width: 90,
            render: (value: string) => {
              const tag = tagOf(STATUS_TAG, value, t);
              return <Tag color={tag.color}>{tag.label}</Tag>;
            },
          },
          {
            title: t('common.actions'),
            width: 180,
            render: (_, row) => (
              <Space size="small">
                {canManage && (
                  <Button size="small" type="link" onClick={() => openEdit(row)}>
                    {t('common.edit')}
                  </Button>
                )}
                {canManage && (
                  <Popconfirm
                    title={
                      row.status === 'ENABLED'
                        ? t('credit.ruleDisableConfirm')
                        : t('credit.ruleEnableConfirm')
                    }
                    onConfirm={async () => {
                      await changeCreditRuleStatus(row.id, row.status !== 'ENABLED');
                      message.success(t('credit.statusUpdated'));
                      await load(current, keyword);
                    }}
                  >
                    <Button size="small" type="link">
                      {row.status === 'ENABLED' ? t('enum.disabled') : t('enum.enabled')}
                    </Button>
                  </Popconfirm>
                )}
                {canManage && (
                  <Popconfirm
                    title={t('credit.ruleDeleteConfirm')}
                    onConfirm={async () => {
                      await deleteCreditRule(row.id);
                      message.success(t('credit.ruleDeleted'));
                      await load(current, keyword);
                    }}
                  >
                    <Button size="small" type="link" danger>
                      {t('common.delete')}
                    </Button>
                  </Popconfirm>
                )}
              </Space>
            ),
          },
        ]}
      />

      <Modal
        title={editing ? t('credit.ruleEditTitle') : t('credit.ruleNewTitle')}
        open={open}
        forceRender
        confirmLoading={saving}
        onCancel={() => setOpen(false)}
        onOk={() => form.submit()}
        width={560}
      >
        <Form form={form} layout="vertical" onFinish={onSubmit}>
          <Form.Item
            name="ruleCode"
            label={t('credit.ruleCode')}
            rules={[{ required: true, message: t('credit.ruleCodeRequired') }]}
          >
            <Input placeholder={t('credit.ruleCodePlaceholder')} />
          </Form.Item>
          <Form.Item
            name="name"
            label={t('credit.ruleName')}
            rules={[{ required: true, message: t('credit.ruleNameRequired') }]}
          >
            <Input placeholder={t('credit.ruleNamePlaceholder')} />
          </Form.Item>
          <Space size="middle" style={{ display: 'flex' }}>
            <Form.Item
              name="sourceType"
              label={t('credit.sourceLabel')}
              style={{ flex: 1 }}
              rules={[{ required: true }]}
            >
              <Select
                options={SOURCE_OPTIONS.map((value) => ({
                  value,
                  label: businessSourceLabel(value, t),
                }))}
              />
            </Form.Item>
            <Form.Item
              name="credit"
              label={t('credit.creditPerTime')}
              style={{ flex: 1 }}
              rules={[{ required: true, message: t('credit.creditRequired') }]}
            >
              <InputNumber min={0.1} max={999.9} step={0.5} style={{ width: '100%' }} />
            </Form.Item>
          </Space>
          <Form.Item
            name="matchId"
            label={t('credit.matchId')}
            extra={t('credit.matchIdExtra')}
          >
            <InputNumber min={0} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={2} maxLength={500} />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}

/** 学分台账面板 */
function LedgerPanel() {
  const { t } = useI18n();
  const [form] = Form.useForm<AccrueValues>();
  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState<LedgerRow[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [userId, setUserId] = useState<number | undefined>();
  const [periodYear, setPeriodYear] = useState<number | undefined>(new Date().getFullYear());
  const [summary, setSummary] = useState<CreditSummary | null>(null);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const canManage = hasPermission('sys:lms:credit:manage');

  const load = useCallback(
    async (page = 1, nextUserId = userId, nextYear = periodYear) => {
      setLoading(true);
      try {
        const data = await pageCredits({
          userId: nextUserId,
          periodYear: nextYear,
          current: page,
          size: 10,
        });
        setRows((data.records ?? []).map((item) => ({ ...item, key: String(item.id) })));
        setTotal(data.total ?? 0);
        setCurrent(page);
        const summaryData = await creditSummary({ userId: nextUserId, periodYear: nextYear });
        setSummary(summaryData);
      } finally {
        setLoading(false);
      }
    },
    [userId, periodYear],
  );

  useEffect(() => {
    void load(1, undefined, new Date().getFullYear());
    // 首次加载
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onAccrue = async (values: AccrueValues) => {
    setSaving(true);
    try {
      await accrueCredit({
        userId: values.userId,
        username: values.username,
        sourceType: values.sourceType,
        sourceId: values.sourceId,
        occurredAt: values.occurredAt ? values.occurredAt.format('YYYY-MM-DDTHH:mm:ss') : undefined,
        remark: values.remark,
      });
      message.success(t('credit.accrued'));
      setOpen(false);
      await load(1, userId, periodYear);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Row gutter={12} style={{ marginBottom: 12 }}>
        <Col span={6}>
          <Card size="small">
            <Statistic
              title={
                userId
                  ? t('credit.studentYearCredit', {
                      id: userId,
                      year: periodYear ?? t('credit.allYearsShort'),
                    })
                  : t('credit.myYearCredit', { year: periodYear ?? t('credit.allYearsShort') })
              }
              value={summary?.totalCredit ?? 0}
              precision={1}
            />
          </Card>
        </Col>
        {(summary?.items ?? []).map((item) => (
          <Col span={6} key={item.sourceType}>
            <Card size="small">
              <Statistic
                title={t('credit.sourceStat', {
                  source: businessSourceLabel(item.sourceType, t),
                  count: item.count,
                })}
                value={item.credit}
                precision={1}
              />
            </Card>
          </Col>
        ))}
      </Row>

      <Space style={{ marginBottom: 12 }} wrap>
        <InputNumber
          placeholder={t('credit.userIdPlaceholder')}
          min={1}
          style={{ width: 160 }}
          onChange={(value) => setUserId(value ?? undefined)}
        />
        <Select
          placeholder={t('credit.year')}
          allowClear
          style={{ width: 120 }}
          value={periodYear}
          options={[0, 1, 2].map((offset) => {
            const year = new Date().getFullYear() - offset;
            return { value: year, label: t('credit.yearOption', { year }) };
          })}
          onChange={(value) => setPeriodYear(value ?? undefined)}
        />
        <Button onClick={() => void load(1, userId, periodYear)}>{t('common.search')}</Button>
        {canManage && (
          <Button
            type="primary"
            onClick={() => {
              form.resetFields();
              form.setFieldsValue({ sourceType: 'EXAM' });
              setOpen(true);
            }}
          >
            {t('credit.accrue')}
          </Button>
        )}
      </Space>

      <Table<LedgerRow>
        rowKey="key"
        loading={loading}
        dataSource={rows}
        pagination={{
          current,
          total,
          pageSize: 10,
          onChange: (page) => void load(page, userId, periodYear),
        }}
        columns={[
          {
            title: t('credit.student'),
            dataIndex: 'username',
            width: 130,
            render: (value, row) => value ?? `#${row.userId}`,
          },
          {
            title: t('credit.source'),
            dataIndex: 'sourceType',
            width: 110,
            render: (value: CreditSource) => businessSourceLabel(value, t),
          },
          {
            title: t('credit.sourceObject'),
            dataIndex: 'sourceId',
            width: 110,
            render: (value) => `#${value}`,
          },
          { title: t('credit.rule'), dataIndex: 'ruleCode', width: 150 },
          { title: t('credit.credit'), dataIndex: 'credit', width: 90 },
          {
            title: t('credit.occurredAt'),
            dataIndex: 'occurredAt',
            width: 170,
            render: (value: string) => (value ? value.replace('T', ' ').slice(0, 19) : '-'),
          },
          { title: t('credit.periodYear'), dataIndex: 'periodYear', width: 90 },
          { title: t('common.remark'), dataIndex: 'remark' },
        ]}
      />

      <Modal
        title={t('credit.accrueTitle')}
        open={open}
        forceRender
        confirmLoading={saving}
        onCancel={() => setOpen(false)}
        onOk={() => form.submit()}
        width={560}
      >
        <Form form={form} layout="vertical" onFinish={onAccrue}>
          <Space size="middle" style={{ display: 'flex' }}>
            <Form.Item
              name="userId"
              label={t('credit.studentId')}
              style={{ flex: 1 }}
              rules={[{ required: true, message: t('credit.studentIdRequired') }]}
            >
              <InputNumber min={1} style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="username" label={t('credit.username')} style={{ flex: 1 }}>
              <Input placeholder={t('credit.usernamePlaceholder')} />
            </Form.Item>
          </Space>
          <Space size="middle" style={{ display: 'flex' }}>
            <Form.Item
              name="sourceType"
              label={t('credit.sourceLabel')}
              style={{ flex: 1 }}
              rules={[{ required: true }]}
            >
              <Select
                options={SOURCE_OPTIONS.map((value) => ({
                  value,
                  label: businessSourceLabel(value, t),
                }))}
              />
            </Form.Item>
            <Form.Item
              name="sourceId"
              label={t('credit.sourceId')}
              style={{ flex: 1 }}
              rules={[{ required: true, message: t('credit.sourceIdRequired') }]}
              extra={t('credit.sourceIdExtra')}
            >
              <InputNumber min={1} style={{ width: '100%' }} />
            </Form.Item>
          </Space>
          <Form.Item
            name="occurredAt"
            label={t('credit.occurredAtLabel')}
            extra={t('credit.occurredAtExtra')}
          >
            <DatePicker showTime style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={2} maxLength={500} />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}

export default function CreditPage() {
  const { t } = useI18n();
  return (
    <div style={{ background: '#fff', padding: 16, borderRadius: 8 }}>
      <Tabs
        items={[
          { key: 'rule', label: t('credit.ruleTab'), children: <RulePanel /> },
          { key: 'ledger', label: t('credit.ledgerTab'), children: <LedgerPanel /> },
        ]}
      />
    </div>
  );
}
