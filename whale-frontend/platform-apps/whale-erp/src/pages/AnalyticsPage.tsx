// ERP 数据分析与报表中心页：经营驾驶舱、多维分析、报表中心、预警中心
import { useCallback, useEffect, useState } from 'react';
import {
  Button,
  Card,
  Col,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Modal,
  Row,
  Select,
  Space,
  Statistic,
  Table,
  Tabs,
  Tag,
  message,
} from 'antd';
import type { TableProps, TabsProps } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { useNavigate } from 'react-router-dom';
import {
  ALERT_LEVEL_LABEL,
  ALERT_RULE_TEMPLATES,
  ALERT_STATUS_LABEL,
  DIMENSION_LABEL,
  METRIC_LABEL,
  PLAN_STATUS_LABEL,
  PLAN_TYPE_LABEL,
  RULE_TYPE_LABEL,
  acknowledgeAlert,
  alertRuleTemplateValues,
  assignAlert,
  cancelAlertPlan,
  closeAlert,
  confirmAlertPlan,
  createAlertPlan,
  createAlertRule,
  createReportDefinition,
  createReportExportTask,
  createReportSchedule,
  downloadReportExportTask,
  evaluateAlerts,
  executeReport,
  exportReportCsv,
  exportReportPdf,
  exportReportXlsx,
  getCockpit,
  getCockpitTrend,
  getReportExportTask,
  invalidateCockpit,
  pageAlertEvents,
  pageAlertPlans,
  pageAlertRules,
  pageReportDefinitions,
  pageReportExportTasks,
  pageReportNotifyTasks,
  pageReportSchedules,
  queryCube,
  refreshCockpit,
  retryReportExportTask,
  retryReportNotifyTask,
  runReportSchedule,
  updateAlertRule,
  updateReportDefinition,
  updateReportSchedule,
  type AlertEventView,
  type AlertPlanView,
  type AlertRuleView,
  type CockpitTrendView,
  type CockpitView,
  type CubeResult,
  type ReportDefinitionView,
  type ReportExportTaskView,
  type ReportNotifyTaskView,
  type ReportScheduleView,
} from '../api/bi';
import { useI18n } from '../i18n';
import type { MessageKey } from '../i18n/messages';
import { hasPermission } from '../utils/permission';

/** 报表异步导出任务状态文案 */
const TASK_STATUS_LABEL: Record<string, MessageKey> = {
  PENDING: 'bi.report.taskStatus.PENDING',
  RUNNING: 'bi.report.taskStatus.RUNNING',
  SUCCESS: 'bi.report.taskStatus.SUCCESS',
  FAILED: 'bi.report.taskStatus.FAILED',
};

/** 报表计划通知渠道文案 */
const CHANNEL_LABEL: Record<string, MessageKey> = {
  INTERNAL: 'bi.channel.INTERNAL',
  EMAIL: 'bi.channel.EMAIL',
  MESSAGE: 'bi.channel.MESSAGE',
};

/** 当前期间 yyyyMM */
function currentPeriod(): string {
  return new Date().toISOString().slice(0, 7).replace('-', '');
}

/** 金额格式化 */
function money(value: number | undefined): string {
  return Number(value ?? 0).toFixed(2);
}

/** 增长率格式化：空值显示 - */
function percent(value: number | undefined): string {
  return value === undefined || value === null ? '-' : `${Number(value).toFixed(2)}%`;
}

/** 下载文本为文件 */
function downloadText(fileName: string, content: string): void {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8' });
  downloadBlob(blob, fileName);
}

/** 下载二进制内容为文件 */
function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
}

/** 驾驶舱页签 */
function CockpitTab() {
  const { t } = useI18n();
  const [period, setPeriod] = useState(currentPeriod());
  const [cockpit, setCockpit] = useState<CockpitView | null>(null);
  const [trend, setTrend] = useState<CockpitTrendView[]>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [data, trendRows] = await Promise.all([getCockpit(period), getCockpitTrend(6)]);
      setCockpit(data);
      setTrend(trendRows);
    } catch (error) {
      message.error((error as Error).message);
    } finally {
      setLoading(false);
    }
  }, [period]);

  useEffect(() => {
    void load();
  }, [load]);

  const refresh = async () => {
    setLoading(true);
    try {
      setCockpit(await refreshCockpit({ periodCode: period }));
      message.success(t('bi.cockpit.refreshed'));
    } catch (error) {
      message.error((error as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const invalidate = async () => {
    try {
      await invalidateCockpit(period);
      message.success(t('bi.cockpit.invalidated'));
      await load();
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Input
          style={{ width: 140 }}
          value={period}
          placeholder={t('bi.cockpit.periodPlaceholder')}
          onChange={(event) => setPeriod(event.target.value)}
        />
        <Button loading={loading} onClick={() => void load()}>
          {t('common.search')}
        </Button>
        {hasPermission('sys:erp:bi:cockpit:refresh') ? (
          <>
            <Button type="primary" onClick={() => void refresh()}>
              {t('bi.cockpit.refreshSnapshot')}
            </Button>
            <Button onClick={() => void invalidate()}>{t('bi.cockpit.invalidateCache')}</Button>
          </>
        ) : null}
        {cockpit ? (
          <Tag color={cockpit.status === 'ACTIVE' ? 'green' : 'orange'}>{cockpit.status}</Tag>
        ) : null}
      </Space>
      <Row gutter={16}>
        <Col span={6}>
          <Card>
            <Statistic
              title={t('bi.metric.REVENUE')}
              value={money(cockpit?.revenueAmount)}
              suffix={t('bi.cockpit.yuan')}
            />
            <div style={{ marginTop: 4, color: '#999', fontSize: 12 }}>
              {t('bi.cockpit.rateLine', {
                mom: percent(cockpit?.revenueMomRate),
                yoy: percent(cockpit?.revenueYoyRate),
              })}
            </div>
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic
              title={t('bi.cockpit.cost')}
              value={money(cockpit?.costAmount)}
              suffix={t('bi.cockpit.yuan')}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic
              title={t('bi.cockpit.profit')}
              value={money(cockpit?.profitAmount)}
              suffix={t('bi.cockpit.yuan')}
            />
            <div style={{ marginTop: 4, color: '#999', fontSize: 12 }}>
              {t('bi.cockpit.rateLine', {
                mom: percent(cockpit?.profitMomRate),
                yoy: percent(cockpit?.profitYoyRate),
              })}
            </div>
          </Card>
        </Col>
        <Col span={3}>
          <Card>
            <Statistic title={t('bi.metric.ORDER_COUNT')} value={cockpit?.orderCount ?? 0} />
          </Card>
        </Col>
        <Col span={3}>
          <Card>
            <Statistic title={t('bi.cockpit.openAlerts')} value={cockpit?.alertCount ?? 0} />
          </Card>
        </Col>
      </Row>
      <Card size="small" title={t('bi.cockpit.trendTitle')}>
        {trend.length === 0 ? (
          <div style={{ color: '#999' }}>{t('bi.cockpit.trendEmpty')}</div>
        ) : (
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 16, height: 190 }}>
            {trend.map((row) => {
              const max = Math.max(...trend.map((item) => item.revenueAmount), 1);
              return (
                <div key={row.period} style={{ flex: 1, textAlign: 'center' }}>
                  <div
                    title={money(row.revenueAmount)}
                    style={{
                      height: Math.max(4, Math.round((row.revenueAmount / max) * 120)),
                      background: '#1677ff',
                      borderRadius: 4,
                    }}
                  />
                  <div style={{ marginTop: 6, fontSize: 12 }}>{row.period}</div>
                  <div style={{ color: '#999', fontSize: 12 }}>{money(row.revenueAmount)}</div>
                  <div style={{ color: '#999', fontSize: 12 }}>
                    {t('bi.cockpit.trendProfit')} {money(row.profitAmount)}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
      {cockpit ? (
        <Card size="small">
          {t('bi.cockpit.snapshotLine', {
            no: cockpit.snapshotNo,
            date: cockpit.statDate,
            time: cockpit.refreshedAt,
          })}
        </Card>
      ) : null}
    </Space>
  );
}

/** 指标口径说明 */
const METRIC_NOTE: Record<string, MessageKey> = {
  REVENUE: 'bi.cube.noteREVENUE',
  QUANTITY: 'bi.cube.noteQUANTITY',
  ORDER_COUNT: 'bi.cube.noteORDER_COUNT',
  COST: 'bi.cube.noteCOST',
};

/** 多维分析页签 */
function CubeTab() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [dimension, setDimension] = useState('CUSTOMER');
  const [metric, setMetric] = useState('REVENUE');
  const [range, setRange] = useState<[Dayjs, Dayjs]>([dayjs().startOf('month'), dayjs()]);
  const [result, setResult] = useState<CubeResult | null>(null);
  const [loading, setLoading] = useState(false);

  const query = async () => {
    setLoading(true);
    try {
      setResult(
        await queryCube({
          dimensionType: dimension,
          metricType: metric,
          fromDate: range[0].format('YYYY-MM-DD'),
          toDate: range[1].format('YYYY-MM-DD'),
        }),
      );
    } catch (error) {
      message.error((error as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void query();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const columns: TableProps<CubeResult['rows'][number]>['columns'] = [
    {
      title: t('bi.cube.dimensionKey'),
      dataIndex: 'dimensionKey',
      key: 'dimensionKey',
      width: 180,
    },
    { title: t('common.name'), dataIndex: 'dimensionName', key: 'dimensionName' },
    {
      title: t('bi.cube.metricValue'),
      dataIndex: 'metricValue',
      key: 'metricValue',
      width: 160,
      render: (value: number) => money(value),
    },
    { title: t('bi.metric.ORDER_COUNT'), dataIndex: 'orderCount', key: 'orderCount', width: 100 },
    {
      title: t('common.actions'),
      key: 'action',
      width: 110,
      render: (_, row) => {
        if (dimension === 'CUSTOMER') {
          return (
            <Button
              type="link"
              size="small"
              onClick={() =>
                navigate(
                  `/erp/scm/sales?keyword=${encodeURIComponent(
                    row.dimensionName || row.dimensionKey,
                  )}`,
                )
              }
            >
              {t('bi.cube.drill')}
            </Button>
          );
        }
        if (dimension === 'ITEM') {
          return (
            <Button
              type="link"
              size="small"
              onClick={() =>
                navigate(`/erp/scm/stock?keyword=${encodeURIComponent(row.dimensionKey)}`)
              }
            >
              {t('bi.cube.drill')}
            </Button>
          );
        }
        if (dimension === 'WAREHOUSE') {
          return (
            <Button
              type="link"
              size="small"
              onClick={() =>
                navigate(`/erp/scm/stock?warehouseId=${encodeURIComponent(row.dimensionKey)}`)
              }
            >
              {t('bi.cube.drill')}
            </Button>
          );
        }
        if (dimension === 'PERIOD') {
          const month = dayjs(`${row.dimensionKey}-01`);
          if (!month.isValid()) return '-';
          const fromDate = month.startOf('month').format('YYYY-MM-DD');
          const toDate = month.endOf('month').format('YYYY-MM-DD');
          return (
            <Button
              type="link"
              size="small"
              onClick={() => navigate(`/erp/scm/sales?fromDate=${fromDate}&toDate=${toDate}`)}
            >
              {t('bi.cube.drill')}
            </Button>
          );
        }
        return '-';
      },
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Select
          style={{ width: 160 }}
          value={dimension}
          onChange={setDimension}
          options={Object.entries(DIMENSION_LABEL).map(([value, labelKey]) => ({
            value,
            label: t(labelKey),
          }))}
        />
        <Select
          style={{ width: 160 }}
          value={metric}
          onChange={setMetric}
          options={Object.entries(METRIC_LABEL).map(([value, labelKey]) => ({
            value,
            label: t(labelKey),
          }))}
        />
        <DatePicker.RangePicker
          value={range}
          onChange={(value) => value?.[0] && value[1] && setRange([value[0], value[1]])}
        />
        <Button type="primary" loading={loading} onClick={() => void query()}>
          {t('bi.cube.analyze')}
        </Button>
      </Space>
      {result?.note ? <Tag color="orange">{result.note}</Tag> : null}
      <Table
        rowKey="dimensionKey"
        loading={loading}
        columns={columns}
        dataSource={result?.rows ?? []}
        pagination={false}
        summary={() => (
          <Table.Summary.Row>
            <Table.Summary.Cell index={0}>{t('bi.cube.total')}</Table.Summary.Cell>
            <Table.Summary.Cell index={1}>
              {result ? t('bi.cube.orderLine', { n: result.totalOrderCount }) : ''}
            </Table.Summary.Cell>
            <Table.Summary.Cell index={2}>{money(result?.totalMetric)}</Table.Summary.Cell>
            <Table.Summary.Cell index={3} />
            <Table.Summary.Cell index={4} />
          </Table.Summary.Row>
        )}
      />
      <Card size="small" title={t('bi.cube.metricDictTitle')}>
        <Space direction="vertical" size={4} style={{ width: '100%' }}>
          {Object.entries(METRIC_LABEL).map(([value, labelKey]) => (
            <div key={value}>
              <span style={{ fontWeight: 600 }}>{t(labelKey)}</span>
              <span style={{ color: '#999', marginLeft: 8 }}>
                {METRIC_NOTE[value] ? t(METRIC_NOTE[value]) : ''}
              </span>
            </div>
          ))}
        </Space>
      </Card>
    </Space>
  );
}

/** 报表中心页签 */
function ReportTab() {
  const { t } = useI18n();
  const [definitions, setDefinitions] = useState<ReportDefinitionView[]>([]);
  const [schedules, setSchedules] = useState<ReportScheduleView[]>([]);
  const [tasks, setTasks] = useState<ReportExportTaskView[]>([]);
  const [notifyTasks, setNotifyTasks] = useState<ReportNotifyTaskView[]>([]);
  const [notifyPage, setNotifyPage] = useState({ current: 1, size: 10, total: 0 });
  const [notifyStatus, setNotifyStatus] = useState<string | undefined>();
  const [notifyChannel, setNotifyChannel] = useState<string | undefined>();
  const [notifyKeyword, setNotifyKeyword] = useState('');
  const [loading, setLoading] = useState(false);
  const [definitionOpen, setDefinitionOpen] = useState(false);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [editingDefinition, setEditingDefinition] = useState<ReportDefinitionView | null>(null);
  const [editingSchedule, setEditingSchedule] = useState<ReportScheduleView | null>(null);
  const [definitionForm] = Form.useForm();
  const [scheduleForm] = Form.useForm();

  const loadTasks = useCallback(async () => {
    try {
      const page = await pageReportExportTasks({ size: 20 });
      setTasks(page.records);
    } catch (error) {
      message.error((error as Error).message);
    }
  }, []);

  const loadNotifyTasks = useCallback(
    async (
      current: number,
      size: number,
      status?: string,
      keyword?: string,
      channel?: string,
    ) => {
      try {
        const page = await pageReportNotifyTasks({
          current,
          size,
          status,
          channel,
          keyword: keyword?.trim() || undefined,
        });
        setNotifyTasks(page.records);
        setNotifyPage({ current, size, total: page.total });
      } catch (error) {
        message.error((error as Error).message);
      }
    },
    [],
  );

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [definitionPage, schedulePage] = await Promise.all([
        pageReportDefinitions({ size: 100 }),
        pageReportSchedules({ size: 100 }),
      ]);
      setDefinitions(definitionPage.records);
      setSchedules(schedulePage.records);
    } catch (error) {
      message.error((error as Error).message);
    } finally {
      setLoading(false);
    }
    await loadTasks();
    await loadNotifyTasks(1, 10);
  }, [loadTasks, loadNotifyTasks]);

  useEffect(() => {
    void load();
  }, [load]);

  const openDefinition = (record: ReportDefinitionView | null) => {
    setEditingDefinition(record);
    definitionForm.resetFields();
    if (record) {
      definitionForm.setFieldsValue(record);
    } else {
      definitionForm.setFieldsValue({
        reportType: 'CUSTOM',
        status: 'ENABLED',
        dimensionType: 'CUSTOMER',
        metricType: 'REVENUE',
      });
    }
    setDefinitionOpen(true);
  };

  const saveDefinition = async () => {
    const values = await definitionForm.validateFields();
    try {
      if (editingDefinition) {
        await updateReportDefinition(editingDefinition.reportNo, values);
      } else {
        await createReportDefinition(values);
      }
      message.success(t('bi.report.saved'));
      setDefinitionOpen(false);
      await load();
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const execute = async (record: ReportDefinitionView) => {
    try {
      const result = await executeReport(record.reportNo);
      message.success(
        t('bi.report.executed', { n: result.rows.length, total: money(result.totalMetric) }),
      );
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const exportCsv = async (record: ReportDefinitionView) => {
    try {
      const csv = await exportReportCsv(record.reportNo);
      downloadText(`${record.reportNo}.csv`, csv);
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const exportXlsx = async (record: ReportDefinitionView) => {
    try {
      const { blob, filename } = await exportReportXlsx(record.reportNo);
      downloadBlob(blob, filename || `${record.reportNo}.xlsx`);
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const exportPdf = async (record: ReportDefinitionView) => {
    try {
      const { blob, filename } = await exportReportPdf(record.reportNo);
      downloadBlob(blob, filename || `${record.reportNo}.pdf`);
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const exportAsync = async (record: ReportDefinitionView) => {
    const key = `export-${record.reportNo}`;
    try {
      const task = await createReportExportTask(record.reportNo, 'XLSX');
      message.loading({
        content: t('bi.report.exportAsyncRunning', { taskNo: task.taskNo }),
        key,
        duration: 0,
      });
      let latest = task;
      for (let attempt = 0; attempt < 20; attempt += 1) {
        if (latest.status === 'SUCCESS' || latest.status === 'FAILED') {
          break;
        }
        await new Promise((resolve) => {
          setTimeout(resolve, 1500);
        });
        latest = await getReportExportTask(task.taskNo);
      }
      message.destroy(key);
      if (latest.status === 'SUCCESS') {
        const { blob, filename } = await downloadReportExportTask(task.taskNo);
        downloadBlob(blob, filename || `${record.reportNo}.xlsx`);
        message.success(t('bi.report.exportAsyncDone'));
      } else if (latest.status === 'FAILED') {
        message.error(latest.errorMessage || t('bi.report.exportAsyncFailed'));
      } else {
        message.warning(t('bi.report.exportAsyncTimeout'));
      }
      void loadTasks();
    } catch (error) {
      message.destroy(key);
      message.error((error as Error).message);
      void loadTasks();
    }
  };

  const downloadTask = async (record: ReportExportTaskView) => {
    try {
      const { blob, filename } = await downloadReportExportTask(record.taskNo);
      downloadBlob(blob, filename || `${record.taskNo}.xlsx`);
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const retryTask = async (record: ReportExportTaskView) => {
    try {
      const task = await retryReportExportTask(record.taskNo);
      message.success(t('bi.report.taskRetried', { taskNo: task.taskNo }));
      await loadTasks();
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const retryNotifyTask = async (record: ReportNotifyTaskView) => {
    try {
      await retryReportNotifyTask(record.id);
      message.success(t('bi.report.notifyRetried', { scheduleNo: record.scheduleNo }));
      await loadNotifyTasks(
        notifyPage.current,
        notifyPage.size,
        notifyStatus,
        notifyKeyword,
        notifyChannel,
      );
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const openSchedule = (record: ReportScheduleView | null) => {
    setEditingSchedule(record);
    scheduleForm.resetFields();
    if (record) {
      scheduleForm.setFieldsValue(record);
    } else {
      scheduleForm.setFieldsValue({ channel: 'INTERNAL', status: 'ENABLED' });
    }
    setScheduleOpen(true);
  };

  const saveSchedule = async () => {
    const values = await scheduleForm.validateFields();
    try {
      if (editingSchedule) {
        await updateReportSchedule(editingSchedule.scheduleNo, values);
      } else {
        await createReportSchedule(values);
      }
      message.success(t('bi.report.scheduleSaved'));
      setScheduleOpen(false);
      await load();
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const runSchedule = async (record: ReportScheduleView) => {
    try {
      await runReportSchedule(record.scheduleNo);
      message.success(t('bi.report.scheduleRun'));
      await load();
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const definitionColumns: TableProps<ReportDefinitionView>['columns'] = [
    { title: t('bi.report.reportNo'), dataIndex: 'reportNo', key: 'reportNo', width: 160 },
    { title: t('common.name'), dataIndex: 'reportName', key: 'reportName' },
    {
      title: t('bi.report.dimension'),
      dataIndex: 'dimensionType',
      key: 'dimensionType',
      width: 110,
      render: (value: string) => {
        const key = DIMENSION_LABEL[value];
        return key ? t(key) : value;
      },
    },
    {
      title: t('bi.report.metric'),
      dataIndex: 'metricType',
      key: 'metricType',
      width: 110,
      render: (value: string) => {
        const key = METRIC_LABEL[value];
        return key ? t(key) : value;
      },
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 90,
      render: (value: string) => (
        <Tag color={value === 'ENABLED' ? 'green' : 'default'}>{value}</Tag>
      ),
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 320,
      render: (_, record) => (
        <Space>
          <Button size="small" onClick={() => void execute(record)}>
            {t('bi.report.run')}
          </Button>
          {hasPermission('sys:erp:bi:report:export') ? (
            <Button size="small" onClick={() => void exportCsv(record)}>
              {t('common.export')}
            </Button>
          ) : null}
          {hasPermission('sys:erp:bi:report:export') ? (
            <Button size="small" onClick={() => void exportXlsx(record)}>
              {t('bi.report.exportXlsx')}
            </Button>
          ) : null}
          {hasPermission('sys:erp:bi:report:export') ? (
            <Button size="small" onClick={() => void exportPdf(record)}>
              {t('bi.report.exportPdf')}
            </Button>
          ) : null}
          {hasPermission('sys:erp:bi:report:export') ? (
            <Button size="small" onClick={() => void exportAsync(record)}>
              {t('bi.report.exportAsync')}
            </Button>
          ) : null}
          {hasPermission('sys:erp:bi:report:save') ? (
            <Button size="small" onClick={() => openDefinition(record)}>
              {t('common.edit')}
            </Button>
          ) : null}
        </Space>
      ),
    },
  ];

  const scheduleColumns: TableProps<ReportScheduleView>['columns'] = [
    { title: t('bi.report.scheduleNo'), dataIndex: 'scheduleNo', key: 'scheduleNo', width: 150 },
    { title: t('common.name'), dataIndex: 'scheduleName', key: 'scheduleName' },
    { title: t('bi.report.reportNo'), dataIndex: 'reportNo', key: 'reportNo', width: 150 },
    { title: 'Cron', dataIndex: 'cronExpression', key: 'cronExpression', width: 140 },
    { title: t('bi.report.channel'), dataIndex: 'channel', key: 'channel', width: 100 },
    { title: t('bi.report.lastRun'), dataIndex: 'lastRunTime', key: 'lastRunTime', width: 170 },
    {
      title: t('common.actions'),
      key: 'action',
      width: 200,
      render: (_, record) => (
        <Space>
          {hasPermission('sys:erp:bi:report:run') ? (
            <Button size="small" onClick={() => void runSchedule(record)}>
              {t('bi.report.runOnce')}
            </Button>
          ) : null}
          {hasPermission('sys:erp:bi:report:save') ? (
            <Button size="small" onClick={() => openSchedule(record)}>
              {t('common.edit')}
            </Button>
          ) : null}
        </Space>
      ),
    },
  ];

  const taskColumns: TableProps<ReportExportTaskView>['columns'] = [
    { title: t('bi.report.taskNo'), dataIndex: 'taskNo', key: 'taskNo', width: 190 },
    { title: t('bi.report.reportNo'), dataIndex: 'reportNo', key: 'reportNo', width: 130 },
    { title: t('bi.report.taskFormat'), dataIndex: 'format', key: 'format', width: 80 },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (value: string) => {
        const key = TASK_STATUS_LABEL[value];
        const color =
          value === 'SUCCESS'
            ? 'green'
            : value === 'FAILED'
              ? 'red'
              : value === 'RUNNING'
                ? 'blue'
                : 'default';
        return <Tag color={color}>{key ? t(key) : value}</Tag>;
      },
    },
    { title: t('bi.report.taskRows'), dataIndex: 'rowCount', key: 'rowCount', width: 90 },
    { title: t('bi.report.taskCreatedAt'), dataIndex: 'createTime', key: 'createTime', width: 170 },
    { title: t('bi.report.taskError'), dataIndex: 'errorMessage', key: 'errorMessage', ellipsis: true },
    {
      title: t('common.actions'),
      key: 'action',
      width: 160,
      render: (_, record) => (
        <Space>
          {record.status === 'SUCCESS' ? (
            <Button size="small" onClick={() => void downloadTask(record)}>
              {t('bi.report.taskDownload')}
            </Button>
          ) : null}
          {record.status === 'FAILED' ? (
            <Button size="small" onClick={() => void retryTask(record)}>
              {t('bi.report.taskRetry')}
            </Button>
          ) : null}
        </Space>
      ),
    },
  ];

  const notifyColumns: TableProps<ReportNotifyTaskView>['columns'] = [
    { title: t('bi.report.scheduleNo'), dataIndex: 'scheduleNo', key: 'scheduleNo', width: 170 },
    { title: t('bi.report.reportNo'), dataIndex: 'reportNo', key: 'reportNo', width: 130 },
    {
      title: t('bi.report.channel'),
      dataIndex: 'channel',
      key: 'channel',
      width: 90,
      render: (value: string) => {
        const key = CHANNEL_LABEL[value];
        return key ? t(key) : value;
      },
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (value: string) => {
        const key = TASK_STATUS_LABEL[value];
        const color = value === 'SUCCESS' ? 'green' : value === 'FAILED' ? 'red' : 'default';
        return <Tag color={color}>{key ? t(key) : value}</Tag>;
      },
    },
    {
      title: t('bi.report.notifyAttempts'),
      dataIndex: 'attemptCount',
      key: 'attemptCount',
      width: 100,
    },
    {
      title: t('bi.report.notifyNextRetry'),
      dataIndex: 'nextRetryTime',
      key: 'nextRetryTime',
      width: 170,
    },
    { title: t('bi.report.taskError'), dataIndex: 'lastError', key: 'lastError', ellipsis: true },
    {
      title: t('common.actions'),
      key: 'action',
      width: 110,
      render: (_, record) => (
        <Space>
          {record.status === 'FAILED' ? (
            <Button size="small" onClick={() => void retryNotifyTask(record)}>
              {t('bi.report.taskRetry')}
            </Button>
          ) : null}
        </Space>
      ),
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space>
        {hasPermission('sys:erp:bi:report:save') ? (
          <Button type="primary" onClick={() => openDefinition(null)}>
            {t('bi.report.create')}
          </Button>
        ) : null}
        {hasPermission('sys:erp:bi:report:save') ? (
          <Button onClick={() => openSchedule(null)}>{t('bi.report.createSchedule')}</Button>
        ) : null}
      </Space>
      <Card title={t('bi.report.definitionCard')} size="small">
        <Table
          rowKey="reportNo"
          loading={loading}
          columns={definitionColumns}
          dataSource={definitions}
          pagination={false}
        />
      </Card>
      <Card title={t('bi.report.scheduleCard')} size="small">
        <Table
          rowKey="scheduleNo"
          loading={loading}
          columns={scheduleColumns}
          dataSource={schedules}
          pagination={false}
        />
      </Card>
      <Card
        title={t('bi.report.taskCard')}
        size="small"
        extra={
          <Button size="small" onClick={() => void loadTasks()}>
            {t('common.refresh')}
          </Button>
        }
      >
        <Table
          rowKey="taskNo"
          loading={loading}
          columns={taskColumns}
          dataSource={tasks}
          pagination={false}
        />
      </Card>
      <Card
        title={t('bi.report.notifyCard')}
        size="small"
        extra={
          <Space wrap>
            <Input
              allowClear
              size="small"
              style={{ width: 180 }}
              placeholder={t('bi.report.notifySearchPlaceholder')}
              value={notifyKeyword}
              onChange={(event) => setNotifyKeyword(event.target.value)}
              onPressEnter={() =>
                void loadNotifyTasks(
                  1,
                  notifyPage.size,
                  notifyStatus,
                  notifyKeyword,
                  notifyChannel,
                )
              }
            />
            <Select
              allowClear
              size="small"
              style={{ width: 120 }}
              placeholder={t('bi.report.notifyStatusAll')}
              value={notifyStatus}
              onChange={(value) => setNotifyStatus(value)}
              options={['PENDING', 'SUCCESS', 'FAILED'].map((status) => ({
                value: status,
                label: t(TASK_STATUS_LABEL[status]),
              }))}
            />
            <Select
              allowClear
              size="small"
              style={{ width: 120 }}
              placeholder={t('bi.report.notifyChannelAll')}
              value={notifyChannel}
              onChange={(value) => setNotifyChannel(value)}
              options={['INTERNAL', 'EMAIL', 'MESSAGE'].map((channel) => ({
                value: channel,
                label: t(CHANNEL_LABEL[channel]),
              }))}
            />
            <Button
              size="small"
              onClick={() =>
                void loadNotifyTasks(
                  1,
                  notifyPage.size,
                  notifyStatus,
                  notifyKeyword,
                  notifyChannel,
                )
              }
            >
              {t('common.search')}
            </Button>
            <Button
              size="small"
              onClick={() =>
                void loadNotifyTasks(
                  notifyPage.current,
                  notifyPage.size,
                  notifyStatus,
                  notifyKeyword,
                  notifyChannel,
                )
              }
            >
              {t('common.refresh')}
            </Button>
          </Space>
        }
      >
        <Table
          rowKey="id"
          loading={loading}
          columns={notifyColumns}
          dataSource={notifyTasks}
          pagination={{
            current: notifyPage.current,
            pageSize: notifyPage.size,
            total: notifyPage.total,
            showSizeChanger: true,
            onChange: (current, size) =>
              void loadNotifyTasks(
                current,
                size,
                notifyStatus,
                notifyKeyword,
                notifyChannel,
              ),
          }}
        />
      </Card>
      <Modal
        title={editingDefinition ? t('bi.report.editDefinition') : t('bi.report.createDefinition')}
        open={definitionOpen}
        onCancel={() => setDefinitionOpen(false)}
        onOk={() => void saveDefinition()}
        destroyOnClose
      >
        <Form form={definitionForm} layout="vertical">
          <Form.Item
            name="reportNo"
            label={t('bi.report.reportNo')}
            rules={[{ required: true, message: t('bi.report.reportNoRequired') }]}
          >
            <Input disabled={Boolean(editingDefinition)} />
          </Form.Item>
          <Form.Item
            name="reportName"
            label={t('bi.report.reportName')}
            rules={[{ required: true, message: t('bi.report.reportNameRequired') }]}
          >
            <Input />
          </Form.Item>
          <Form.Item
            name="dimensionType"
            label={t('bi.report.dimension')}
            rules={[{ required: true }]}
          >
            <Select
              options={Object.entries(DIMENSION_LABEL).map(([value, labelKey]) => ({
                value,
                label: t(labelKey),
              }))}
            />
          </Form.Item>
          <Form.Item name="metricType" label={t('bi.report.metric')} rules={[{ required: true }]}>
            <Select
              options={Object.entries(METRIC_LABEL).map(([value, labelKey]) => ({
                value,
                label: t(labelKey),
              }))}
            />
          </Form.Item>
          <Form.Item name="status" label={t('common.status')}>
            <Select
              options={[
                { value: 'ENABLED', label: t('dict.status.ENABLED') },
                { value: 'DISABLED', label: t('dict.status.DISABLED') },
              ]}
            />
          </Form.Item>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input />
          </Form.Item>
        </Form>
      </Modal>
      <Modal
        title={editingSchedule ? t('bi.report.editSchedule') : t('bi.report.createScheduleTitle')}
        open={scheduleOpen}
        onCancel={() => setScheduleOpen(false)}
        onOk={() => void saveSchedule()}
        destroyOnClose
      >
        <Form form={scheduleForm} layout="vertical">
          <Form.Item
            name="scheduleNo"
            label={t('bi.report.scheduleNo')}
            rules={[{ required: true, message: t('bi.report.scheduleNoRequired') }]}
          >
            <Input disabled={Boolean(editingSchedule)} />
          </Form.Item>
          <Form.Item
            name="scheduleName"
            label={t('bi.report.scheduleName')}
            rules={[{ required: true, message: t('bi.report.scheduleNameRequired') }]}
          >
            <Input />
          </Form.Item>
          <Form.Item
            name="reportNo"
            label={t('bi.report.reportNo')}
            rules={[{ required: true, message: t('bi.report.reportNoRequired') }]}
          >
            <Input />
          </Form.Item>
          <Form.Item
            name="cronExpression"
            label={t('bi.report.cronLabel')}
            rules={[{ required: true, message: t('bi.report.cronRequired') }]}
          >
            <Input placeholder="0 8 * * *" />
          </Form.Item>
          <Form.Item name="channel" label={t('bi.report.channelLabel')}>
            <Select
              options={[
                { value: 'INTERNAL', label: t('bi.channel.INTERNAL') },
                { value: 'EMAIL', label: t('bi.channel.EMAIL') },
                { value: 'MESSAGE', label: t('bi.channel.MESSAGE') },
              ]}
            />
          </Form.Item>
          <Form.Item name="recipients" label={t('bi.report.recipients')}>
            <Input />
          </Form.Item>
          <Form.Item name="status" label={t('common.status')}>
            <Select
              options={[
                { value: 'ENABLED', label: t('dict.status.ENABLED') },
                { value: 'DISABLED', label: t('dict.status.DISABLED') },
              ]}
            />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}

/** 预警中心页签 */
function AlertTab() {
  const { t } = useI18n();
  const [rules, setRules] = useState<AlertRuleView[]>([]);
  const [events, setEvents] = useState<AlertEventView[]>([]);
  const [plans, setPlans] = useState<AlertPlanView[]>([]);
  const [loading, setLoading] = useState(false);
  const [ruleOpen, setRuleOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<AlertRuleView | null>(null);
  const [templateKey, setTemplateKey] = useState<string | undefined>();
  const [ruleForm] = Form.useForm();
  const [assignOpen, setAssignOpen] = useState(false);
  const [assignTarget, setAssignTarget] = useState<AlertEventView | null>(null);
  const [assignForm] = Form.useForm();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [rulePage, eventPage, planPage] = await Promise.all([
        pageAlertRules({ size: 100 }),
        pageAlertEvents({ size: 100 }),
        pageAlertPlans({ size: 100 }),
      ]);
      setRules(rulePage.records);
      setEvents(eventPage.records);
      setPlans(planPage.records);
    } catch (error) {
      message.error((error as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openRule = (record: AlertRuleView | null) => {
    setEditingRule(record);
    setTemplateKey(undefined);
    ruleForm.resetFields();
    if (record) {
      ruleForm.setFieldsValue(record);
    } else {
      ruleForm.setFieldsValue({
        ruleType: 'STOCK_LOW',
        periodType: 'DAY',
        level: 'WARN',
        status: 'ENABLED',
        thresholdValue: 0,
      });
    }
    setRuleOpen(true);
  };

  const saveRule = async () => {
    const values = await ruleForm.validateFields();
    try {
      if (editingRule) {
        await updateAlertRule(editingRule.ruleNo, values);
      } else {
        await createAlertRule(values);
      }
      message.success(t('bi.alert.saved'));
      setRuleOpen(false);
      await load();
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const evaluate = async () => {
    try {
      const result = await evaluateAlerts();
      message.success(
        t('bi.alert.evaluated', {
          rules: result.evaluatedRules,
          created: result.createdEvents,
          skipped: result.duplicateSkipped,
        }),
      );
      if (result.note) {
        message.info(result.note);
      }
      await load();
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const openAssign = (record: AlertEventView) => {
    setAssignTarget(record);
    assignForm.resetFields();
    assignForm.setFieldsValue({ assignee: record.assignee ?? '' });
    setAssignOpen(true);
  };

  const saveAssign = async () => {
    if (!assignTarget) return;
    const values = await assignForm.validateFields();
    try {
      await assignAlert(assignTarget.id, values);
      message.success(t('bi.alert.assigned'));
      setAssignOpen(false);
      await load();
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const handleEvent = async (id: number, action: 'ack' | 'close') => {
    try {
      if (action === 'ack') {
        await acknowledgeAlert(id);
      } else {
        await closeAlert(id);
      }
      message.success(t('bi.alert.eventHandled'));
      await load();
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const convertToPlan = async (eventId: number) => {
    try {
      await createAlertPlan(eventId);
      message.success(t('bi.plan.created'));
      await load();
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const handlePlan = async (id: number, action: 'confirm' | 'cancel') => {
    try {
      if (action === 'confirm') {
        await confirmAlertPlan(id);
        message.success(t('bi.plan.confirmed'));
      } else {
        await cancelAlertPlan(id);
        message.success(t('bi.plan.cancelled'));
      }
      await load();
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const ruleColumns: TableProps<AlertRuleView>['columns'] = [
    { title: t('bi.alert.ruleNo'), dataIndex: 'ruleNo', key: 'ruleNo', width: 150 },
    { title: t('common.name'), dataIndex: 'ruleName', key: 'ruleName' },
    {
      title: t('common.type'),
      dataIndex: 'ruleType',
      key: 'ruleType',
      width: 120,
      render: (value: string) => {
        const key = RULE_TYPE_LABEL[value];
        return key ? t(key) : value;
      },
    },
    {
      title: t('bi.alert.threshold'),
      dataIndex: 'thresholdValue',
      key: 'thresholdValue',
      width: 100,
    },
    { title: t('bi.alert.period'), dataIndex: 'periodType', key: 'periodType', width: 90 },
    {
      title: t('bi.alert.level'),
      dataIndex: 'level',
      key: 'level',
      width: 90,
      render: (value: string) => {
        const key = ALERT_LEVEL_LABEL[value];
        return <Tag>{key ? t(key) : value}</Tag>;
      },
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 120,
      render: (_, record) =>
        hasPermission('sys:erp:bi:alert:save') ? (
          <Button size="small" onClick={() => openRule(record)}>
            {t('common.edit')}
          </Button>
        ) : null,
    },
  ];

  const eventColumns: TableProps<AlertEventView>['columns'] = [
    { title: t('bi.alert.eventNo'), dataIndex: 'eventNo', key: 'eventNo', width: 170 },
    { title: t('bi.alert.rule'), dataIndex: 'ruleNo', key: 'ruleNo', width: 120 },
    {
      title: t('common.type'),
      dataIndex: 'ruleType',
      key: 'ruleType',
      width: 120,
      render: (value: string) => {
        const key = RULE_TYPE_LABEL[value];
        return key ? t(key) : value;
      },
    },
    { title: t('bi.alert.object'), dataIndex: 'objectKey', key: 'objectKey', width: 160 },
    { title: t('bi.alert.period'), dataIndex: 'periodCode', key: 'periodCode', width: 110 },
    {
      title: t('bi.alert.actualThreshold'),
      key: 'metric',
      width: 130,
      render: (_, record) => `${record.metricValue} / ${record.thresholdValue}`,
    },
    {
      title: t('bi.alert.level'),
      dataIndex: 'level',
      key: 'level',
      width: 90,
      render: (value: string) => {
        const key = ALERT_LEVEL_LABEL[value];
        return <Tag color={value === 'CRITICAL' ? 'red' : 'orange'}>{key ? t(key) : value}</Tag>;
      },
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (value: string) => {
        const key = ALERT_STATUS_LABEL[value];
        return <Tag color={value === 'OPEN' ? 'orange' : 'green'}>{key ? t(key) : value}</Tag>;
      },
    },
    {
      title: t('bi.alert.assignee'),
      dataIndex: 'assignee',
      key: 'assignee',
      width: 120,
      render: (value?: string) => value || '-',
    },
    { title: t('bi.alert.triggeredAt'), dataIndex: 'triggeredAt', key: 'triggeredAt', width: 170 },
    {
      title: t('common.actions'),
      key: 'action',
      width: 330,
      render: (_, record) =>
        hasPermission('sys:erp:bi:alert:handle') && record.status !== 'CLOSED' ? (
          <Space>
            {record.status === 'OPEN' ? (
              <Button size="small" onClick={() => void handleEvent(record.id, 'ack')}>
                {t('bi.alert.ack')}
              </Button>
            ) : null}
            <Button size="small" onClick={() => openAssign(record)}>
              {t('bi.alert.assign')}
            </Button>
            <Button size="small" onClick={() => void convertToPlan(record.id)}>
              {t('bi.plan.convert')}
            </Button>
            <Button size="small" onClick={() => void handleEvent(record.id, 'close')}>
              {t('common.close')}
            </Button>
          </Space>
        ) : null,
    },
  ];

  const planColumns: TableProps<AlertPlanView>['columns'] = [
    { title: t('bi.plan.planNo'), dataIndex: 'planNo', key: 'planNo', width: 170 },
    { title: t('bi.plan.eventNo'), dataIndex: 'eventNo', key: 'eventNo', width: 170 },
    {
      title: t('bi.plan.type'),
      dataIndex: 'planType',
      key: 'planType',
      width: 120,
      render: (value: string) => {
        const key = PLAN_TYPE_LABEL[value];
        return key ? t(key) : value;
      },
    },
    { title: t('bi.plan.object'), dataIndex: 'objectKey', key: 'objectKey', width: 160 },
    { title: t('bi.plan.content'), dataIndex: 'content', key: 'content' },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (value: string) => {
        const key = PLAN_STATUS_LABEL[value];
        return <Tag color={value === 'CONFIRMED' ? 'green' : value === 'CANCELLED' ? 'default' : 'blue'}>
          {key ? t(key) : value}
        </Tag>;
      },
    },
    { title: t('bi.plan.createdBy'), dataIndex: 'createdBy', key: 'createdBy', width: 110 },
    {
      title: t('common.actions'),
      key: 'action',
      width: 170,
      render: (_, record) =>
        hasPermission('sys:erp:bi:alert:handle') && record.status === 'DRAFT' ? (
          <Space>
            <Button size="small" onClick={() => void handlePlan(record.id, 'confirm')}>
              {t('bi.plan.confirm')}
            </Button>
            <Button size="small" onClick={() => void handlePlan(record.id, 'cancel')}>
              {t('bi.plan.cancel')}
            </Button>
          </Space>
        ) : null,
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space>
        {hasPermission('sys:erp:bi:alert:save') ? (
          <Button type="primary" onClick={() => openRule(null)}>
            {t('bi.alert.create')}
          </Button>
        ) : null}
        {hasPermission('sys:erp:bi:alert:evaluate') ? (
          <Button onClick={() => void evaluate()}>{t('bi.alert.evaluateNow')}</Button>
        ) : null}
      </Space>
      <Card title={t('bi.alert.ruleCard')} size="small">
        <Table
          rowKey="ruleNo"
          loading={loading}
          columns={ruleColumns}
          dataSource={rules}
          pagination={false}
        />
      </Card>
      <Card title={t('bi.alert.eventCard')} size="small">
        <Table
          rowKey="id"
          loading={loading}
          columns={eventColumns}
          dataSource={events}
          pagination={false}
        />
      </Card>
      <Card title={t('bi.plan.card')} size="small">
        <Table
          rowKey="id"
          loading={loading}
          columns={planColumns}
          dataSource={plans}
          pagination={false}
        />
      </Card>
      <Modal
        title={editingRule ? t('bi.alert.editRule') : t('bi.alert.createRuleTitle')}
        open={ruleOpen}
        onCancel={() => setRuleOpen(false)}
        onOk={() => void saveRule()}
        destroyOnClose
      >
        <Form form={ruleForm} layout="vertical">
          <Form.Item label={t('bi.alert.templateLabel')}>
            <Select
              allowClear
              value={templateKey}
              placeholder={t('bi.alert.templatePlaceholder')}
              options={ALERT_RULE_TEMPLATES.map((template) => ({
                value: template.key,
                label: t(template.labelKey),
              }))}
              onChange={(value?: string) => {
                setTemplateKey(value);
                if (value) {
                  const values = alertRuleTemplateValues(value, t);
                  if (values) {
                    ruleForm.setFieldsValue(values);
                  }
                }
              }}
            />
          </Form.Item>
          <Form.Item
            name="ruleNo"
            label={t('bi.alert.ruleNo')}
            rules={[{ required: true, message: t('bi.alert.ruleNoRequired') }]}
          >
            <Input disabled={Boolean(editingRule)} />
          </Form.Item>
          <Form.Item
            name="ruleName"
            label={t('bi.alert.ruleName')}
            rules={[{ required: true, message: t('bi.alert.ruleNameRequired') }]}
          >
            <Input />
          </Form.Item>
          <Form.Item name="ruleType" label={t('bi.alert.typeLabel')} rules={[{ required: true }]}>
            <Select
              options={Object.entries(RULE_TYPE_LABEL).map(([value, labelKey]) => ({
                value,
                label: t(labelKey),
              }))}
            />
          </Form.Item>
          <Form.Item name="thresholdValue" label={t('bi.alert.thresholdLabel')}>
            <InputNumber style={{ width: '100%' }} min={0} />
          </Form.Item>
          <Form.Item name="periodType" label={t('bi.alert.periodLabel')}>
            <Select
              options={[
                { value: 'DAY', label: t('bi.period.DAY') },
                { value: 'WEEK', label: t('bi.period.WEEK') },
                { value: 'MONTH', label: t('bi.period.MONTH') },
              ]}
            />
          </Form.Item>
          <Form.Item name="level" label={t('bi.alert.level')}>
            <Select
              options={Object.entries(ALERT_LEVEL_LABEL).map(([value, labelKey]) => ({
                value,
                label: t(labelKey),
              }))}
            />
          </Form.Item>
          <Form.Item name="suggestion" label={t('bi.alert.suggestion')}>
            <Input.TextArea rows={2} placeholder={t('bi.alert.suggestionPlaceholder')} />
          </Form.Item>
          <Form.Item name="status" label={t('common.status')}>
            <Select
              options={[
                { value: 'ENABLED', label: t('dict.status.ENABLED') },
                { value: 'DISABLED', label: t('dict.status.DISABLED') },
              ]}
            />
          </Form.Item>
        </Form>
      </Modal>
      <Modal
        title={t('bi.alert.assignTitle')}
        open={assignOpen}
        onCancel={() => setAssignOpen(false)}
        onOk={() => void saveAssign()}
        destroyOnClose
      >
        <Form form={assignForm} layout="vertical">
          <Form.Item
            name="assignee"
            label={t('bi.alert.assignee')}
            rules={[{ required: true, message: t('bi.alert.assigneeRequired') }]}
          >
            <Input />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}

/** 分析与报表中心主页面 */
export default function AnalyticsPage({ initialTab = 'cockpit' }: { initialTab?: string }) {
  const { t } = useI18n();
  const items: TabsProps['items'] = [
    { key: 'cockpit', label: t('bi.tab.cockpit'), children: <CockpitTab /> },
    { key: 'cube', label: t('bi.tab.cube'), children: <CubeTab /> },
    { key: 'report', label: t('bi.tab.report'), children: <ReportTab /> },
    { key: 'alert', label: t('bi.tab.alert'), children: <AlertTab /> },
  ];
  return <Tabs defaultActiveKey={initialTab} items={items} />;
}
