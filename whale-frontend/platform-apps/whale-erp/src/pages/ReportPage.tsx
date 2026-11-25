// ERP 财务报表页：明细账 / 科目余额表 / 资产负债表 / 利润表
import { useCallback, useEffect, useState } from 'react';
import { Button, Input, Select, Space, Table, Tabs, Tag } from 'antd';
import type { TableProps, TabsProps } from 'antd';
import {
  getAccountBalances,
  getBalanceSheet,
  getIncomeStatement,
  getLedger,
  type AccountBalance,
  type FinancialReport,
  type Ledger,
  type LedgerLine,
  type ReportRow,
} from '../api/finance';
import { pageAccounts, type ErpAccount } from '../api/masterdata';
import { useI18n } from '../i18n';
import type { MessageKey } from '../i18n/messages';

/** 默认期间（当前年月 yyyyMM） */
function currentPeriod(): string {
  return new Date().toISOString().slice(0, 7).replace('-', '');
}

/** 金额格式化 */
function money(value: number | undefined): string {
  return Number(value ?? 0).toFixed(2);
}

/** 科目类型文案键（渲染期 t() 现翻，不冻中文） */
const ACCOUNT_TYPE_LABEL: Record<string, MessageKey> = {
  ASSET: 'fin.account.type.ASSET',
  LIABILITY: 'fin.account.type.LIABILITY',
  EQUITY: 'fin.account.type.EQUITY',
  REVENUE: 'fin.account.type.REVENUE',
  EXPENSE: 'fin.account.type.EXPENSE',
};

/** 明细账页签 */
function LedgerTab() {
  const { t } = useI18n();
  const [accounts, setAccounts] = useState<ErpAccount[]>([]);
  const [accountCode, setAccountCode] = useState<string>();
  const [fromPeriod, setFromPeriod] = useState(currentPeriod());
  const [toPeriod, setToPeriod] = useState(currentPeriod());
  const [ledger, setLedger] = useState<Ledger | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    void pageAccounts({ size: 200 }).then((page) => setAccounts(page.records));
  }, []);

  const query = async () => {
    if (!accountCode) return;
    setLoading(true);
    try {
      setLedger(await getLedger(accountCode, fromPeriod, toPeriod));
    } finally {
      setLoading(false);
    }
  };

  const columns: TableProps<LedgerLine>['columns'] = [
    { title: t('fin.voucher.no'), dataIndex: 'voucherNo', key: 'voucherNo', width: 150 },
    { title: t('common.date'), dataIndex: 'voucherDate', key: 'voucherDate', width: 110 },
    { title: t('fin.voucher.summary'), dataIndex: 'summary', key: 'summary' },
    {
      title: t('fin.voucher.debit'),
      dataIndex: 'debitAmount',
      key: 'debitAmount',
      width: 130,
      render: money,
    },
    {
      title: t('fin.voucher.credit'),
      dataIndex: 'creditAmount',
      key: 'creditAmount',
      width: 130,
      render: money,
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Select
          showSearch
          optionFilterProp="label"
          placeholder={t('fin.selectAccount')}
          style={{ width: 240 }}
          value={accountCode}
          onChange={(value) => setAccountCode(value)}
          options={accounts.map((item) => ({
            value: item.code,
            label: `${item.code} ${item.name}`,
          }))}
        />
        <Input
          value={fromPeriod}
          onChange={(event) => setFromPeriod(event.target.value)}
          style={{ width: 110 }}
          placeholder={t('fin.fromPeriod')}
        />
        <Input
          value={toPeriod}
          onChange={(event) => setToPeriod(event.target.value)}
          style={{ width: 110 }}
          placeholder={t('fin.toPeriod')}
        />
        <Button type="primary" onClick={query} loading={loading}>
          {t('common.search')}
        </Button>
      </Space>
      {ledger ? (
        <Space size="large">
          <span>
            {t('fin.accountLine', { value: `${ledger.accountCode} ${ledger.accountName}` })}
          </span>
          <span>{t('fin.openingLine', { value: money(ledger.openingBalance) })}</span>
          <span>{t('fin.debitPeriodLine', { value: money(ledger.debitTotal) })}</span>
          <span>{t('fin.creditPeriodLine', { value: money(ledger.creditTotal) })}</span>
          <span>{t('fin.closingLine', { value: money(ledger.closingBalance) })}</span>
        </Space>
      ) : null}
      <Table<LedgerLine>
        rowKey={(record) => `${record.voucherNo}-${record.lineNo}`}
        loading={loading}
        columns={columns}
        dataSource={ledger?.lines ?? []}
      />
    </Space>
  );
}

/** 科目余额表页签 */
function AccountBalanceTab() {
  const { t } = useI18n();
  const [period, setPeriod] = useState(currentPeriod());
  const [data, setData] = useState<AccountBalance[]>([]);
  const [loading, setLoading] = useState(false);

  const query = async () => {
    setLoading(true);
    try {
      setData(await getAccountBalances(period));
    } finally {
      setLoading(false);
    }
  };

  const columns: TableProps<AccountBalance>['columns'] = [
    { title: t('fin.accountCode'), dataIndex: 'accountCode', key: 'accountCode', width: 110 },
    { title: t('fin.accountName'), dataIndex: 'accountName', key: 'accountName' },
    {
      title: t('common.type'),
      dataIndex: 'accountType',
      key: 'accountType',
      width: 90,
      render: (value) => {
        const key = ACCOUNT_TYPE_LABEL[String(value)];
        return key ? t(key) : String(value);
      },
    },
    {
      title: t('fin.report.debitPeriod'),
      dataIndex: 'debitTotal',
      key: 'debitTotal',
      width: 130,
      render: money,
    },
    {
      title: t('fin.report.creditPeriod'),
      dataIndex: 'creditTotal',
      key: 'creditTotal',
      width: 130,
      render: money,
    },
    {
      title: t('fin.report.balance'),
      dataIndex: 'balance',
      key: 'balance',
      width: 140,
      render: money,
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space>
        <Input
          value={period}
          onChange={(event) => setPeriod(event.target.value)}
          style={{ width: 120 }}
          placeholder={t('fin.voucher.periodPlaceholder')}
        />
        <Button type="primary" onClick={query} loading={loading}>
          {t('common.search')}
        </Button>
      </Space>
      <Table<AccountBalance>
        rowKey="accountCode"
        loading={loading}
        columns={columns}
        dataSource={data}
      />
    </Space>
  );
}

/** 资产负债表 / 利润表页签 */
function ReportTab({ kind }: { kind: 'BALANCE_SHEET' | 'INCOME_STATEMENT' }) {
  const { t } = useI18n();
  const [period, setPeriod] = useState(currentPeriod());
  const [report, setReport] = useState<FinancialReport | null>(null);
  const [loading, setLoading] = useState(false);

  const query = useCallback(async () => {
    setLoading(true);
    try {
      setReport(
        kind === 'BALANCE_SHEET' ? await getBalanceSheet(period) : await getIncomeStatement(period),
      );
    } finally {
      setLoading(false);
    }
  }, [kind, period]);

  const columns: TableProps<ReportRow>['columns'] = [
    { title: t('fin.accountCode'), dataIndex: 'accountCode', key: 'accountCode', width: 130 },
    { title: t('fin.item'), dataIndex: 'accountName', key: 'accountName' },
    {
      title: t('common.type'),
      dataIndex: 'accountType',
      key: 'accountType',
      width: 90,
      render: (value) => {
        const key = ACCOUNT_TYPE_LABEL[String(value)];
        return key ? t(key) : String(value);
      },
    },
    { title: t('common.amount'), dataIndex: 'amount', key: 'amount', width: 160, render: money },
  ];

  const summary: Array<{ labelKey: MessageKey; value?: number }> =
    kind === 'BALANCE_SHEET'
      ? [
          { labelKey: 'fin.totalAssets', value: report?.totalAssets },
          { labelKey: 'fin.totalLiabilities', value: report?.totalLiabilities },
          { labelKey: 'fin.totalEquity', value: report?.totalEquity },
        ]
      : [
          { labelKey: 'fin.totalRevenue', value: report?.totalRevenue },
          { labelKey: 'fin.totalExpenses', value: report?.totalExpenses },
          { labelKey: 'fin.netProfit', value: report?.netProfit },
        ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space>
        <Input
          value={period}
          onChange={(event) => setPeriod(event.target.value)}
          style={{ width: 120 }}
          placeholder={t('fin.voucher.periodPlaceholder')}
        />
        <Button type="primary" onClick={query} loading={loading}>
          {t('common.search')}
        </Button>
        {report ? <Tag color="blue">{report.periodCode}</Tag> : null}
      </Space>
      {report ? (
        <Space size="large">
          {summary.map((item) => (
            <span key={item.labelKey}>
              {t('fin.report.summaryLine', { label: t(item.labelKey), value: money(item.value) })}
            </span>
          ))}
        </Space>
      ) : null}
      <Table<ReportRow>
        rowKey="accountCode"
        loading={loading}
        columns={columns}
        dataSource={report?.rows ?? []}
      />
    </Space>
  );
}

/** 财务报表页 */
export default function ReportPage() {
  const { t } = useI18n();
  const items: TabsProps['items'] = [
    { key: 'ledger', label: t('fin.report.ledgerTab'), children: <LedgerTab /> },
    { key: 'balance', label: t('fin.report.balanceTab'), children: <AccountBalanceTab /> },
    {
      key: 'balance-sheet',
      label: t('fin.report.balanceSheetTab'),
      children: <ReportTab kind="BALANCE_SHEET" />,
    },
    {
      key: 'income',
      label: t('fin.report.incomeTab'),
      children: <ReportTab kind="INCOME_STATEMENT" />,
    },
  ];

  return <Tabs items={items} />;
}
