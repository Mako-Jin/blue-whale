// 党费台账（M-P1）：标准档位 + 月度账单 + 生成 + 缴费登记 + 免缴。
//
// 「生成账单」与「登记缴费」分开：生成是批量、可重跑的月度动作，缴费是逐笔、留缴款日期的动作。
// 合成一个入口会让「补缴上月」和「生成本月」抢同一个按钮，出错时也分不清是规则问题还是操作问题。

import {
  Button,
  Card,
  DatePicker,
  Descriptions,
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
import type { ColumnsType } from 'antd/es/table';
import dayjs, { type Dayjs } from 'dayjs';
import { useCallback, useEffect, useState } from 'react';
import {
  generateFeeBills,
  initFeeRules,
  listFeeRules,
  pageFeeBill,
  payFeeBill,
  waiveFeeBill,
  type FeeBillView,
  type FeeGenerateResult,
  type FeeRuleView,
} from '../api/party';
import { useI18n } from '../i18n';

/** 每页条数 */
const PAGE_SIZE = 10;

/** 缴纳表单 */
interface PayFormValues {
  amount: number;
  paidDate?: Dayjs;
  remark?: string;
}

/** 党费台账页 */
export default function FeePage() {
  const { t } = useI18n();
  const [rules, setRules] = useState<FeeRuleView[]>([]);
  const [rows, setRows] = useState<FeeBillView[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [period, setPeriod] = useState<string>(dayjs().format('YYYYMM'));
  const [outstanding, setOutstanding] = useState<boolean>(false);
  const [loading, setLoading] = useState(false);
  const [lastResult, setLastResult] = useState<FeeGenerateResult | null>(null);

  const [payTarget, setPayTarget] = useState<FeeBillView | null>(null);
  const [payOpen, setPayOpen] = useState(false);
  const [payForm] = Form.useForm<PayFormValues>();

  const loadRules = useCallback(async () => {
    try {
      setRules(await listFeeRules());
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('fee.rulesLoadFailed'));
    }
  }, [t]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await pageFeeBill({
        periodMonth: period || undefined,
        outstanding: outstanding || undefined,
        current,
        size: PAGE_SIZE,
      });
      setRows(page.records);
      setTotal(Number(page.total));
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('fee.billsLoadFailed'));
    } finally {
      setLoading(false);
    }
  }, [current, outstanding, period, t]);

  useEffect(() => {
    void loadRules();
  }, [loadRules]);

  useEffect(() => {
    void load();
  }, [load]);

  const initRules = async () => {
    try {
      setRules(await initFeeRules());
      message.success(t('fee.rulesReady'));
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('fee.initFailed'));
    }
  };

  const generate = async () => {
    try {
      const result = await generateFeeBills(period);
      setLastResult(result);
      message.success(t('fee.generated', { count: result.created }));
      await load();
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('fee.generateFailed'));
    }
  };

  const openPay = (row: FeeBillView) => {
    setPayTarget(row);
    payForm.setFieldsValue({ amount: row.outstandingAmount, paidDate: dayjs() });
    setPayOpen(true);
  };

  const submitPay = async () => {
    if (!payTarget) {
      return;
    }
    const values = await payForm.validateFields();
    try {
      await payFeeBill(
        payTarget.id,
        values.amount,
        values.paidDate ? values.paidDate.format('YYYY-MM-DD') : undefined,
        values.remark,
      );
      message.success(t('fee.paySaved'));
      setPayOpen(false);
      await load();
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('fee.payFailed'));
    }
  };

  const waive = async (row: FeeBillView) => {
    try {
      await waiveFeeBill(row.id, t('fee.waiveReason'));
      message.success(t('fee.waived'));
      await load();
    } catch (err) {
      message.error(err instanceof Error ? err.message : t('fee.waiveFailed'));
    }
  };

  const billColumns: ColumnsType<FeeBillView> = [
    { title: t('common.name'), dataIndex: 'memberName', width: 100 },
    { title: t('fee.month'), dataIndex: 'periodMonth', width: 90 },
    { title: t('fee.base'), dataIndex: 'duesBase', width: 100 },
    {
      title: t('fee.due'),
      dataIndex: 'dueAmount',
      width: 90,
      render: (value: number) => `¥${Number(value).toFixed(2)}`,
    },
    {
      title: t('fee.paidAmount'),
      dataIndex: 'paidAmount',
      width: 90,
      render: (value: number) => `¥${Number(value).toFixed(2)}`,
    },
    {
      title: t('fee.outstanding'),
      dataIndex: 'outstandingAmount',
      width: 90,
      render: (value: number) =>
        Number(value) > 0 ? (
          <span style={{ color: '#cf1322' }}>¥{Number(value).toFixed(2)}</span>
        ) : (
          '—'
        ),
    },
    {
      title: t('common.status'),
      dataIndex: 'statusLabel',
      width: 100,
      render: (_value, row) => (
        <Tag
          color={row.status === 'PAID' ? 'green' : row.status === 'WAIVED' ? 'default' : 'orange'}
        >
          {row.statusLabel}
        </Tag>
      ),
    },
    {
      title: t('fee.paidDate'),
      dataIndex: 'paidDate',
      width: 110,
      render: (value) => value ?? '—',
    },
    {
      title: t('common.operation'),
      key: 'actions',
      width: 150,
      render: (_value, row) =>
        row.status === 'UNPAID' || row.status === 'PARTIAL' ? (
          <Space size={4}>
            <Button type="link" size="small" onClick={() => openPay(row)}>
              {t('fee.pay')}
            </Button>
            <Popconfirm title={t('fee.waiveConfirm')} onConfirm={() => void waive(row)}>
              <Button type="link" size="small" danger>
                {t('fee.waive')}
              </Button>
            </Popconfirm>
          </Space>
        ) : (
          '—'
        ),
    },
  ];

  const ruleColumns: ColumnsType<FeeRuleView> = [
    { title: t('fee.tier'), dataIndex: 'ruleName' },
    {
      title: t('fee.baseRange'),
      key: 'range',
      render: (_value, row) =>
        `${Number(row.minBase).toFixed(2)} ~ ${
          row.maxBase === null || row.maxBase === undefined
            ? t('common.unlimited')
            : Number(row.maxBase).toFixed(2)
        }`,
    },
    { title: t('fee.rate'), dataIndex: 'ratePercent', width: 90 },
    {
      title: t('common.status'),
      dataIndex: 'status',
      width: 90,
      render: (value: string) => (
        <Tag color={value === 'ACTIVE' ? 'green' : 'default'}>
          {value === 'ACTIVE' ? t('enum.ruleActive') : t('enum.ruleInactive')}
        </Tag>
      ),
    },
  ];

  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      <Card
        title={t('fee.standard')}
        size="small"
        extra={
          rules.length === 0 ? (
            <Button type="primary" size="small" onClick={() => void initRules()}>
              {t('fee.initRules')}
            </Button>
          ) : null
        }
      >
        <Table
          rowKey="id"
          size="small"
          pagination={false}
          columns={ruleColumns}
          dataSource={rules}
          locale={{ emptyText: t('fee.rulesEmpty') }}
        />
      </Card>

      <Card
        title={t('fee.monthlyBills')}
        size="small"
        extra={
          <Space>
            <DatePicker
              picker="month"
              allowClear={false}
              value={dayjs(period, 'YYYYMM')}
              onChange={(value) => {
                setCurrent(1);
                setPeriod(value.format('YYYYMM'));
              }}
            />
            <Select
              value={outstanding ? 'outstanding' : 'all'}
              style={{ width: 120 }}
              options={[
                { value: 'all', label: t('fee.allBills') },
                { value: 'outstanding', label: t('fee.outstandingOnly') },
              ]}
              onChange={(value) => {
                setCurrent(1);
                setOutstanding(value === 'outstanding');
              }}
            />
            <Button type="primary" onClick={() => void generate()}>
              {t('fee.generate')}
            </Button>
          </Space>
        }
      >
        {lastResult ? (
          <Descriptions size="small" column={4} style={{ marginBottom: 12 }}>
            <Descriptions.Item label={t('fee.month')}>{lastResult.periodMonth}</Descriptions.Item>
            <Descriptions.Item label={t('fee.created')}>{lastResult.created}</Descriptions.Item>
            <Descriptions.Item label={t('fee.skipped')}>{lastResult.skipped}</Descriptions.Item>
            <Descriptions.Item label={t('fee.noRule')}>
              {lastResult.noRule > 0
                ? t('fee.noRuleDetail', {
                    count: lastResult.noRule,
                    names: lastResult.noRuleMembers.join(t('common.listSeparator')),
                  })
                : '0'}
            </Descriptions.Item>
          </Descriptions>
        ) : null}
        <Table
          rowKey="id"
          size="small"
          loading={loading}
          columns={billColumns}
          dataSource={rows}
          scroll={{ x: 900 }}
          pagination={{
            current,
            pageSize: PAGE_SIZE,
            total,
            showSizeChanger: false,
            onChange: setCurrent,
          }}
        />
      </Card>

      <Modal
        title={t('fee.payTitle', { name: payTarget?.memberName ?? '' })}
        open={payOpen}
        onCancel={() => setPayOpen(false)}
        onOk={() => void submitPay()}
        destroyOnClose
      >
        <Form form={payForm} layout="vertical" preserve={false}>
          <Form.Item
            name="amount"
            label={t('fee.payAmount')}
            rules={[{ required: true, message: t('fee.amountRequired') }]}
          >
            <InputNumber min={0.01} precision={2} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="paidDate" label={t('fee.paidDate')}>
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="remark" label={t('fee.payRemark')}>
            <Input maxLength={255} />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}
