// CRM 数据分析（M6）：销售看板 / 漏斗 / 客户 / 排行 / 回款 / 指标快照 / 导出
//
// 数据来自本地只读投影与每日快照；口径见 api/analytics.ts 顶部注释。
import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Col,
  DatePicker,
  Descriptions,
  Form,
  Row,
  Select,
  Space,
  Statistic,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import type { TableProps } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { hasPermission } from '../../utils/permission';
import {
  createExport,
  downloadExport,
  generateSnapshot,
  getCollectionAnalysis,
  getCustomerAnalysis,
  getDashboard,
  getFunnel,
  getRanking,
  pageSnapshots,
  type AnalyticsExport,
  type CollectionAnalysisData,
  type CustomerAnalysisData,
  type DashboardData,
  type FunnelViewData,
  type MetricSnapshot,
  type RankingRow,
} from '../../api/analytics';

import { useI18n } from '../../i18n';
import { tt } from '../../i18n/t';
import type { MessageKey } from '../../i18n/messages';

/** 导出类型选项：只存词条键，渲染期再翻译 */
const EXPORT_TYPE_OPTIONS: { value: string; labelKey: MessageKey }[] = [
  { value: 'CUSTOMER', labelKey: 'an.exportCustomer' },
  { value: 'OPPORTUNITY', labelKey: 'an.exportOpportunity' },
  { value: 'ORDER', labelKey: 'an.exportOrder' },
  { value: 'COLLECTION', labelKey: 'an.exportCollection' },
  { value: 'ACTION', labelKey: 'an.exportAction' },
];

/** 分析 tab */
export type AnalyticsTab =
  'dashboard' | 'funnel' | 'customer' | 'ranking' | 'collection' | 'snapshot' | 'export';

/**
 * 读取错误文案。
 *
 * @param error 异常对象
 * @returns 可展示的错误信息
 */
function errorText(error: unknown): string {
  return error instanceof Error ? error.message : tt('common.failed');
}

/**
 * 金额格式化。
 *
 * @param value 金额
 * @returns 展示文本
 */
function money(value?: number | null): string {
  if (value == null) {
    return '-';
  }
  return value.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/**
 * 百分比格式化。
 *
 * @param value 百分比数值
 * @returns 展示文本
 */
function percent(value?: number | null): string {
  if (value == null) {
    return '-';
  }
  return `${value}%`;
}

/** 分布表 */
function DistributionTable({ title, data }: { title: string; data: Record<string, number> }) {
  const { t } = useI18n();
  const rows = Object.entries(data ?? {}).map(([key, value]) => ({ key, value }));
  return (
    <Card size="small" title={title}>
      <Table
        size="small"
        rowKey="key"
        dataSource={rows}
        pagination={false}
        columns={[
          { title: t('an.dimension'), dataIndex: 'key' },
          { title: t('an.count'), dataIndex: 'value', width: 100 },
        ]}
      />
    </Card>
  );
}

/** 看板面板 */
function DashboardPanel() {
  const { t } = useI18n();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await getDashboard());
    } catch (error) {
      message.error(errorText(error));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <Card
      title={t('an.dashboard')}
      extra={
        <Button onClick={() => void load()} loading={loading}>
          {t('common.refresh')}
        </Button>
      }
    >
      {data ? (
        <>
          <Row gutter={[16, 16]}>
            <Col xs={24} sm={12} md={6}>
              <Card>
                <Statistic title={t('an.todayNewLeads')} value={data.todayNewLeads} />
              </Card>
            </Col>
            <Col xs={24} sm={12} md={6}>
              <Card>
                <Statistic title={t('an.weekWonAmount')} value={money(data.weekWonAmount)} />
              </Card>
            </Col>
            <Col xs={24} sm={12} md={6}>
              <Card>
                <Statistic
                  title={t('an.monthTargetRate')}
                  value={percent(data.targetCompletionRate)}
                />
              </Card>
            </Col>
            <Col xs={24} sm={12} md={6}>
              <Card>
                <Statistic title={t('an.forecastGap')} value={money(data.forecastGap)} />
              </Card>
            </Col>
            <Col xs={24} sm={12} md={6}>
              <Card>
                <Statistic title={t('an.monthWonAmount')} value={money(data.monthWonAmount)} />
              </Card>
            </Col>
            <Col xs={24} sm={12} md={6}>
              <Card>
                <Statistic
                  title={t('an.weightedPipeline')}
                  value={money(data.weightedPipelineAmount)}
                />
              </Card>
            </Col>
            <Col xs={24} sm={12} md={6}>
              <Card>
                <Statistic title={t('an.riskOppCount')} value={data.riskOpportunityCount} />
              </Card>
            </Col>
            <Col xs={24} sm={12} md={6}>
              <Card>
                <Statistic title={t('an.openActions')} value={data.openActionCount} />
              </Card>
            </Col>
          </Row>
          <Typography.Text type="secondary" style={{ display: 'block', marginTop: 16 }}>
            {t('an.dashboardNote', { date: data.statDate || t('an.today') })}
          </Typography.Text>
        </>
      ) : (
        <Typography.Text type="secondary">{t('an.noDashboard')}</Typography.Text>
      )}
    </Card>
  );
}

/** 漏斗面板 */
function FunnelPanel() {
  const { t } = useI18n();
  const [data, setData] = useState<FunnelViewData | null>(null);

  const load = useCallback(async (startDate?: string, endDate?: string) => {
    try {
      setData(await getFunnel(startDate, endDate));
    } catch (error) {
      message.error(errorText(error));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const columns: TableProps<FunnelViewData['stages'][number]>['columns'] = [
    {
      title: t('an.stage'),
      dataIndex: 'stageName',
      render: (value: string | null | undefined, row) => value || row.stage,
    },
    { title: t('an.count'), dataIndex: 'count', width: 120 },
    {
      title: t('common.amount'),
      dataIndex: 'amount',
      width: 160,
      render: (value?: number) => money(value),
    },
    {
      title: t('an.conversionRate'),
      dataIndex: 'conversionRate',
      width: 120,
      render: (value?: number) => percent(value),
    },
    {
      title: t('an.avgStayDays'),
      dataIndex: 'avgStayDays',
      width: 140,
      render: (value?: number) => value ?? '-',
    },
  ];

  return (
    <Card title={t('an.funnelTitle')}>
      <Form
        layout="inline"
        style={{ marginBottom: 16 }}
        onFinish={(values: { startDate?: Dayjs; endDate?: Dayjs }) =>
          void load(values.startDate?.format('YYYY-MM-DD'), values.endDate?.format('YYYY-MM-DD'))
        }
      >
        <Form.Item name="startDate">
          <DatePicker placeholder={t('an.startDatePlaceholder')} style={{ width: 180 }} />
        </Form.Item>
        <Form.Item name="endDate">
          <DatePicker placeholder={t('an.endDatePlaceholder')} style={{ width: 180 }} />
        </Form.Item>
        <Form.Item>
          <Button type="primary" htmlType="submit">
            {t('common.search')}
          </Button>
        </Form.Item>
      </Form>
      {data && (
        <>
          <Table
            rowKey="stage"
            dataSource={data.stages}
            pagination={false}
            columns={columns}
            summary={() => (
              <Table.Summary.Row>
                <Table.Summary.Cell index={0}>{t('an.lost')}</Table.Summary.Cell>
                <Table.Summary.Cell index={1}>{data.lostCount}</Table.Summary.Cell>
                <Table.Summary.Cell index={2}>{money(data.lostAmount)}</Table.Summary.Cell>
                <Table.Summary.Cell index={3} colSpan={2} />
              </Table.Summary.Row>
            )}
          />
          <Typography.Text type="secondary" style={{ display: 'block', marginTop: 12 }}>
            {t('an.funnelNote')}
          </Typography.Text>
        </>
      )}
    </Card>
  );
}

/** 客户分析面板 */
function CustomerPanel() {
  const { t } = useI18n();
  const [data, setData] = useState<CustomerAnalysisData | null>(null);
  const [statDate, setStatDate] = useState('');

  const load = useCallback(async (value?: string) => {
    try {
      setData(await getCustomerAnalysis(value || undefined));
    } catch (error) {
      message.error(errorText(error));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <Card
      title={t('an.customerTitle')}
      extra={
        <Space>
          <DatePicker
            placeholder={t('an.statDatePlaceholder')}
            value={statDate ? dayjs(statDate) : null}
            onChange={(date) => setStatDate(date?.format('YYYY-MM-DD') ?? '')}
            style={{ width: 180 }}
          />
          <Button onClick={() => void load(statDate)}>{t('common.search')}</Button>
        </Space>
      }
    >
      {data ? (
        <>
          <Space size={32} style={{ marginBottom: 16 }}>
            <Statistic title={t('an.newCustomers')} value={data.newCount} />
            <Statistic title={t('an.activeCustomers')} value={data.activeCount} />
            <Statistic title={t('an.top5Concentration')} value={percent(data.top5Concentration)} />
          </Space>
          <Row gutter={[16, 16]}>
            <Col xs={24} md={12}>
              <DistributionTable title={t('an.levelDist')} data={data.levelDistribution} />
            </Col>
            <Col xs={24} md={12}>
              <DistributionTable title={t('an.industryDist')} data={data.industryDistribution} />
            </Col>
            <Col xs={24} md={12}>
              <DistributionTable title={t('an.sourceDist')} data={data.sourceDistribution} />
            </Col>
            <Col xs={24} md={12}>
              <DistributionTable title={t('an.regionDist')} data={data.regionDistribution} />
            </Col>
          </Row>
        </>
      ) : (
        <Typography.Text type="secondary">{t('an.noCustomer')}</Typography.Text>
      )}
    </Card>
  );
}

/** 排行面板 */
function RankingPanel() {
  const { t } = useI18n();
  const [rows, setRows] = useState<RankingRow[]>([]);

  const load = useCallback(async (startDate?: string, endDate?: string) => {
    try {
      setRows(await getRanking(startDate, endDate));
    } catch (error) {
      message.error(errorText(error));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const columns: TableProps<RankingRow>['columns'] = [
    { title: t('an.rank'), dataIndex: 'rank', width: 80 },
    {
      title: t('common.owner'),
      dataIndex: 'ownerName',
      width: 160,
      render: (value?: string, row?: RankingRow) => value || row?.ownerId || '-',
    },
    {
      title: t('an.wonAmount'),
      dataIndex: 'wonAmount',
      width: 160,
      render: (value?: number) => money(value),
    },
    { title: t('an.wonCount'), dataIndex: 'wonCount', width: 100 },
    { title: t('an.contractCount'), dataIndex: 'contractCount', width: 100 },
    {
      title: t('an.collectionRate'),
      dataIndex: 'collectionRate',
      width: 120,
      render: (value?: number) => percent(value),
    },
  ];

  return (
    <Card title={t('an.rankingTitle')}>
      <Form
        layout="inline"
        style={{ marginBottom: 16 }}
        onFinish={(values: { startDate?: Dayjs; endDate?: Dayjs }) =>
          void load(values.startDate?.format('YYYY-MM-DD'), values.endDate?.format('YYYY-MM-DD'))
        }
      >
        <Form.Item name="startDate">
          <DatePicker placeholder={t('an.startDatePlaceholder')} style={{ width: 180 }} />
        </Form.Item>
        <Form.Item name="endDate">
          <DatePicker placeholder={t('an.endDatePlaceholder')} style={{ width: 180 }} />
        </Form.Item>
        <Form.Item>
          <Button type="primary" htmlType="submit">
            {t('common.search')}
          </Button>
        </Form.Item>
      </Form>
      <Table<RankingRow> rowKey="rank" dataSource={rows} columns={columns} pagination={false} />
    </Card>
  );
}

/** 回款分析面板 */
function CollectionPanel() {
  const { t } = useI18n();
  const [data, setData] = useState<CollectionAnalysisData | null>(null);
  const [statDate, setStatDate] = useState('');

  const load = useCallback(async (value?: string) => {
    try {
      setData(await getCollectionAnalysis(value || undefined));
    } catch (error) {
      message.error(errorText(error));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <Card
      title={t('an.collectionTitle')}
      extra={
        <Space>
          <DatePicker
            placeholder={t('an.statDatePlaceholder')}
            value={statDate ? dayjs(statDate) : null}
            onChange={(date) => setStatDate(date?.format('YYYY-MM-DD') ?? '')}
            style={{ width: 180 }}
          />
          <Button onClick={() => void load(statDate)}>{t('common.search')}</Button>
        </Space>
      }
    >
      {data ? (
        <>
          <Space size={32} style={{ marginBottom: 16 }}>
            <Statistic title={t('an.received')} value={money(data.receivedAmount)} />
            <Statistic title={t('an.overdueAmount')} value={money(data.overdueAmount)} />
            <Statistic title={t('an.overdueCustomers')} value={data.overdueCustomerCount} />
          </Space>
          <Row gutter={[16, 16]}>
            <Col xs={24} md={12}>
              <DistributionTable
                title={t('an.agingTitle')}
                data={Object.fromEntries(
                  Object.entries(data.agingDistribution ?? {}).map(([key, value]) => [
                    key,
                    Number(value),
                  ]),
                )}
              />
            </Col>
            <Col xs={24} md={12}>
              <Card size="small" title={t('an.keyOverdueCustomers')}>
                <Table
                  size="small"
                  rowKey={(row) => `${row?.customerId ?? ''}-${row?.days ?? ''}`}
                  dataSource={data.keyOverdueCustomers}
                  pagination={false}
                  columns={[
                    {
                      title: t('common.customer'),
                      dataIndex: 'customerName',
                      render: (
                        value?: string,
                        row?: CollectionAnalysisData['keyOverdueCustomers'][number],
                      ) => value || row?.customerId || '-',
                    },
                    {
                      title: t('an.overdueAmount'),
                      dataIndex: 'overdueAmount',
                      width: 140,
                      render: (value?: number) => money(value),
                    },
                    { title: t('an.overdueDays'), dataIndex: 'days', width: 100 },
                  ]}
                />
              </Card>
            </Col>
          </Row>
        </>
      ) : (
        <Typography.Text type="secondary">{t('an.noCollection')}</Typography.Text>
      )}
    </Card>
  );
}

/** 指标快照面板 */
function SnapshotPanel() {
  const { t } = useI18n();
  const [rows, setRows] = useState<MetricSnapshot[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState({ current: 1, size: 10 });
  const [statDate, setStatDate] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await pageSnapshots({ ...page });
      setRows(result.records);
      setTotal(Number(result.total));
    } catch (error) {
      message.error(errorText(error));
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    void load();
  }, [load]);

  const generate = async () => {
    try {
      const count = await generateSnapshot(statDate || undefined);
      message.success(t('an.snapshotGenerated', { count }));
      void load();
    } catch (error) {
      message.error(errorText(error));
    }
  };

  return (
    <Card
      title={t('an.snapshotTitle')}
      extra={
        <Space>
          <DatePicker
            placeholder={t('an.snapshotDatePlaceholder')}
            value={statDate ? dayjs(statDate) : null}
            onChange={(date) => setStatDate(date?.format('YYYY-MM-DD') ?? '')}
            style={{ width: 200 }}
          />
          {hasPermission('sys:crm:analytics:dashboard') && (
            <Button type="primary" onClick={() => void generate()}>
              {t('an.generateSnapshot')}
            </Button>
          )}
        </Space>
      }
    >
      <Alert type="info" showIcon style={{ marginBottom: 16 }} message={t('an.snapshotNotice')} />
      <Table<MetricSnapshot>
        rowKey="id"
        loading={loading}
        dataSource={rows}
        pagination={{
          current: page.current,
          pageSize: page.size,
          total,
          showSizeChanger: true,
          showTotal: (count) => t('common.total', { count }),
          onChange: (current, size) => setPage({ current, size }),
        }}
        columns={[
          { title: t('an.metricCode'), dataIndex: 'metricCode', width: 200 },
          { title: t('an.statDate'), dataIndex: 'statDate', width: 120 },
          { title: t('an.dimensionType'), dataIndex: 'dimensionType', width: 120 },
          {
            title: t('an.dimension'),
            dataIndex: 'dimensionId',
            width: 120,
            render: (value?: string) => value || 'TOTAL',
          },
          {
            title: t('an.metricValue'),
            dataIndex: 'metricValue',
            width: 160,
            render: (value?: number) => (value == null ? '-' : value),
          },
          {
            title: t('an.extra'),
            dataIndex: 'metricExtra',
            render: (value?: string) => value || '-',
          },
        ]}
      />
    </Card>
  );
}

/** 导出面板 */
function ExportPanel() {
  const { t } = useI18n();
  const [task, setTask] = useState<AnalyticsExport | null>(null);
  const [exportType, setExportType] = useState('CUSTOMER');

  const handleCreate = async () => {
    try {
      const created = await createExport(exportType);
      setTask(created);
      message.success(t('an.exportDone', { no: created.exportNo }));
    } catch (error) {
      message.error(errorText(error));
    }
  };

  const download = async () => {
    if (!task) {
      return;
    }
    try {
      const { blob, filename } = await downloadExport(task.id);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename || `${task.exportNo || 'export'}.csv`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      message.error(errorText(error));
    }
  };

  return (
    <Card title={t('an.exportTitle')}>
      <Space style={{ marginBottom: 16 }}>
        <Select
          value={exportType}
          onChange={setExportType}
          style={{ width: 220 }}
          options={EXPORT_TYPE_OPTIONS.map((item) => ({
            value: item.value,
            label: t(item.labelKey),
          }))}
        />
        {hasPermission('sys:crm:export') && (
          <Button type="primary" onClick={() => void handleCreate()}>
            {t('an.createExport')}
          </Button>
        )}
        {task && task.status === 'COMPLETED' && (
          <Button type="primary" ghost onClick={() => void download()}>
            {t('an.downloadCsv')}
          </Button>
        )}
      </Space>
      {task && (
        <Descriptions bordered size="small" column={2}>
          <Descriptions.Item label={t('an.taskNo')}>{task.exportNo}</Descriptions.Item>
          <Descriptions.Item label={t('common.type')}>{task.exportType}</Descriptions.Item>
          <Descriptions.Item label={t('common.status')}>
            <Tag
              color={
                task.status === 'COMPLETED'
                  ? 'success'
                  : task.status === 'FAILED'
                    ? 'red'
                    : 'processing'
              }
            >
              {task.status}
            </Tag>
          </Descriptions.Item>
          <Descriptions.Item label={t('an.rows')}>{task.rowCount ?? '-'}</Descriptions.Item>
          <Descriptions.Item label={t('an.file')}>{task.fileName || '-'}</Descriptions.Item>
          <Descriptions.Item label={t('an.fileId')}>{task.fileId ?? '-'}</Descriptions.Item>
          <Descriptions.Item label={t('an.error')} span={2}>
            {task.error || '-'}
          </Descriptions.Item>
        </Descriptions>
      )}
      <Typography.Text type="secondary" style={{ display: 'block', marginTop: 12 }}>
        {t('an.exportNote')}
      </Typography.Text>
    </Card>
  );
}

/** 数据分析页（按菜单 tab 渲染） */
export default function AnalyticsPage({ tab }: { tab: AnalyticsTab }) {
  switch (tab) {
    case 'funnel':
      return <FunnelPanel />;
    case 'customer':
      return <CustomerPanel />;
    case 'ranking':
      return <RankingPanel />;
    case 'collection':
      return <CollectionPanel />;
    case 'snapshot':
      return <SnapshotPanel />;
    case 'export':
      return <ExportPanel />;
    default:
      return <DashboardPanel />;
  }
}
