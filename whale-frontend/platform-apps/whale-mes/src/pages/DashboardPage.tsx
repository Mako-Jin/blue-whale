// MES 综合看板：生产 / 质量 / 设备 / 人员四域聚合，支持 SSE 实时推送与 CSV 导出
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Col,
  Row,
  Select,
  Space,
  Statistic,
  Switch,
  Tag,
  Typography,
  message,
} from 'antd';
import {
  exportMesDashboard,
  fetchMesDashboard,
  listMesMasterDataOptions,
  subscribeMesDashboard,
  type MesDashboard,
  type MesMasterData,
} from '../api/mes';
import { hasPermission } from '../utils/permission';
import { useI18n } from '../i18n';
import { tt } from '../i18n/t';

/** 格式化数值（空值显示 -） */
function formatValue(value?: number | string | null): string {
  if (value === undefined || value === null || value === '') {
    return '-';
  }
  return String(value);
}

/** 格式化净工时秒数为小时 */
function formatHours(seconds?: number | null): string {
  if (seconds === undefined || seconds === null) {
    return '-';
  }
  return (seconds / 3600).toFixed(2);
}

/** 综合看板页 */
export default function DashboardPage() {
  const { t } = useI18n();
  const [dashboard, setDashboard] = useState<MesDashboard | null>(null);
  const [loading, setLoading] = useState(false);
  const [live, setLive] = useState(false);
  const [lineOptions, setLineOptions] = useState<MesMasterData[]>([]);
  const [teamOptions, setTeamOptions] = useState<MesMasterData[]>([]);
  const [lineId, setLineId] = useState<string | undefined>(undefined);
  const [teamId, setTeamId] = useState<string | undefined>(undefined);
  const canExport = hasPermission('sys:mes:dashboard:export');
  const abortRef = useRef<AbortController | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setDashboard(await fetchMesDashboard({ lineId, teamId }));
    } finally {
      setLoading(false);
    }
  }, [lineId, teamId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    void (async () => {
      const [lines, teams] = await Promise.all([
        listMesMasterDataOptions('line'),
        listMesMasterDataOptions('team'),
      ]);
      setLineOptions(lines);
      setTeamOptions(teams);
    })();
  }, []);

  // SSE 实时推送：开启时建立长连接，事件驱动刷新；关闭或筛选变化时断开重建
  useEffect(() => {
    if (!live) {
      return undefined;
    }
    const controller = new AbortController();
    void subscribeMesDashboard(
      { lineId, teamId, intervalSeconds: 10 },
      (snapshot) => {
        setDashboard(snapshot);
        setLoading(false);
      },
      controller.signal,
    ).catch((error: unknown) => {
      // 主动断开（关闭开关/筛选变化/StrictMode 双执行的首次清理）不算失败
      if (controller.signal.aborted) {
        return;
      }
      // 控制台日志面向开发者，不进词条
      console.error('[mes-dashboard] SSE subscription failed', error);
      const text = error instanceof Error ? error.message : String(error);
      message.warning(tt('dash.liveDisconnected', { reason: text }));
      setLive(false);
    });
    abortRef.current = controller;
    return () => {
      controller.abort();
      abortRef.current = null;
    };
  }, [live, lineId, teamId]);

  const handleExport = useCallback(async () => {
    try {
      await exportMesDashboard({ lineId, teamId });
      message.success(tt('dash.exportStarted'));
    } catch (error: unknown) {
      const text = error instanceof Error ? error.message : String(error);
      message.error(tt('dash.exportFailed', { reason: text }));
    }
  }, [lineId, teamId]);

  const equipmentStatusEntries = Object.entries(dashboard?.equipment.statusCounts ?? {});

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Typography.Title level={5} style={{ margin: 0 }}>
          {dashboard?.boardDate
            ? t('dash.titleWithDate', { date: String(dashboard.boardDate).slice(0, 10) })
            : t('dash.title')}
        </Typography.Title>
        <Select
          allowClear
          placeholder={t('common.line')}
          style={{ width: 200 }}
          showSearch
          optionFilterProp="label"
          value={lineId}
          onChange={(value) => setLineId(value)}
          options={lineOptions.map((item) => ({
            value: item.id,
            label: `${item.code} ${item.name}`.trim(),
          }))}
        />
        <Select
          allowClear
          placeholder={t('common.team')}
          style={{ width: 200 }}
          showSearch
          optionFilterProp="label"
          value={teamId}
          onChange={(value) => setTeamId(value)}
          options={teamOptions.map((item) => ({
            value: item.id,
            label: `${item.code} ${item.name}`.trim(),
          }))}
        />
        <Space size={4}>
          <span>{t('dash.live')}</span>
          <Switch
            checked={live}
            onChange={setLive}
            checkedChildren={t('dash.liveOn')}
            unCheckedChildren={t('dash.liveOff')}
          />
        </Space>
        <Button onClick={() => void load()} loading={loading}>
          {t('common.refresh')}
        </Button>
        {canExport && (
          <Button onClick={() => void handleExport()}>{t('common.exportCsv')}</Button>
        )}
      </Space>

      {live && (
        <Alert
          type="success"
          showIcon
          message={
            dashboard?.generatedAt
              ? t('dash.liveConnectedSnapshot', {
                  time: String(dashboard.generatedAt).slice(11, 19),
                })
              : t('dash.liveConnected')
          }
        />
      )}

      <Card loading={loading} title={t('dash.production')}>
        <Row gutter={16}>
          <Col xs={12} md={6}>
            <Statistic
              title={t('common.todayTarget')}
              value={formatValue(dashboard?.production.targetQuantity)}
            />
          </Col>
          <Col xs={12} md={6}>
            <Statistic
              title={t('common.todayCompleted')}
              value={formatValue(dashboard?.production.completedQuantity)}
            />
          </Col>
          <Col xs={12} md={6}>
            <Statistic
              title={t('common.todayDefect')}
              value={formatValue(dashboard?.production.defectQuantity)}
            />
          </Col>
          <Col xs={12} md={6}>
            <Statistic
              title={t('common.achievementRate')}
              value={dashboard?.production.achievementRate ?? 0}
              suffix="%"
              precision={2}
            />
          </Col>
          <Col xs={12} md={6}>
            <Statistic
              title={t('common.openExceptions')}
              value={dashboard?.production.exceptionCount ?? 0}
            />
          </Col>
          <Col xs={12} md={6}>
            <Statistic
              title={t('common.activeTasks')}
              value={dashboard?.production.activeTaskCount ?? 0}
            />
          </Col>
        </Row>
      </Card>

      <Card loading={loading} title={t('dash.quality')}>
        <Row gutter={16}>
          <Col xs={12} md={6}>
            <Statistic
              title={t('dash.inspectionTasks')}
              value={dashboard?.quality.inspectionTaskCount ?? 0}
            />
          </Col>
          <Col xs={12} md={6}>
            <Statistic
              title={t('dash.pendingInspections')}
              value={dashboard?.quality.pendingTaskCount ?? 0}
            />
          </Col>
          <Col xs={12} md={6}>
            <Statistic
              title={t('dash.failedInspections')}
              value={dashboard?.quality.failedTaskCount ?? 0}
            />
          </Col>
          <Col xs={12} md={6}>
            <Statistic
              title={t('dash.firstArticlePassRate')}
              value={dashboard?.quality.firstArticlePassRate ?? 0}
              suffix="%"
              precision={2}
            />
          </Col>
          <Col xs={12} md={6}>
            <Statistic
              title={t('dash.openNcr')}
              value={dashboard?.quality.ncrOpenCount ?? 0}
            />
          </Col>
          <Col xs={12} md={6}>
            <Statistic
              title={t('dash.openRework')}
              value={dashboard?.quality.reworkOpenCount ?? 0}
            />
          </Col>
          <Col xs={12} md={6}>
            <Statistic
              title={t('dash.spcAlerts')}
              value={dashboard?.quality.spcAlertCount ?? 0}
            />
          </Col>
        </Row>
      </Card>

      <Card loading={loading} title={t('dash.equipment')}>
        <Row gutter={16}>
          <Col xs={12} md={6}>
            <Statistic
              title={t('dash.totalEquipment')}
              value={dashboard?.equipment.totalEquipmentCount ?? 0}
            />
          </Col>
          <Col xs={12} md={6}>
            <Statistic
              title={t('dash.enabledEquipment')}
              value={dashboard?.equipment.enabledEquipmentCount ?? 0}
            />
          </Col>
          <Col xs={12} md={6}>
            <Statistic
              title={t('dash.faultEquipment')}
              value={dashboard?.equipment.faultEquipmentCount ?? 0}
            />
          </Col>
          <Col xs={12} md={6}>
            <Statistic
              title={t('dash.todayDowntime')}
              value={dashboard?.equipment.todayDowntimeCount ?? 0}
            />
          </Col>
          <Col xs={12} md={6}>
            <Statistic
              title={t('dash.avgOee')}
              value={
                dashboard?.equipment.avgOee !== undefined
                  ? Number(dashboard.equipment.avgOee) * 100
                  : 0
              }
              suffix="%"
              precision={2}
            />
          </Col>
          <Col xs={12} md={6}>
            <Statistic
              title={t('dash.oeeSnapshots')}
              value={dashboard?.equipment.oeeSnapshotCount ?? 0}
            />
          </Col>
        </Row>
        {equipmentStatusEntries.length > 0 && (
          <Space wrap style={{ marginTop: 16 }}>
            {equipmentStatusEntries.map(([status, count]) => (
              <Tag key={status}>{`${status}: ${count}`}</Tag>
            ))}
          </Space>
        )}
      </Card>

      <Card loading={loading} title={t('dash.workforce')}>
        <Row gutter={16}>
          <Col xs={12} md={6}>
            <Statistic
              title={t('dash.reportCount')}
              value={dashboard?.workforce.todayReportCount ?? 0}
            />
          </Col>
          <Col xs={12} md={6}>
            <Statistic
              title={t('dash.workHourRecords')}
              value={dashboard?.workforce.todayWorkHourCount ?? 0}
            />
          </Col>
          <Col xs={12} md={6}>
            <Statistic
              title={t('dash.netWorkHours')}
              value={formatHours(dashboard?.workforce.todayNetWorkSeconds)}
              suffix="h"
            />
          </Col>
          <Col xs={12} md={6}>
            <Statistic
              title={t('dash.activeShifts')}
              value={dashboard?.workforce.activeShiftCount ?? 0}
            />
          </Col>
          <Col xs={12} md={6}>
            <Statistic
              title={t('dash.draftHandovers')}
              value={dashboard?.workforce.draftHandoverCount ?? 0}
            />
          </Col>
          <Col xs={12} md={6}>
            <Statistic
              title={t('dash.monthlyLock')}
              value={`${dashboard?.workforce.monthlyLockedCount ?? 0}/${dashboard?.workforce.monthlyStatCount ?? 0}`}
            />
          </Col>
        </Row>
      </Card>
    </Space>
  );
}
