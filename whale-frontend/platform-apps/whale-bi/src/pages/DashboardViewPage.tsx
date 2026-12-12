// 已发布大屏查看页（M2）：只读快照 + 组件级容错 + 60s 自动刷新
//
// 运行态只读 bi_dashboard_version 快照，编辑草稿不会影响这里；组件取数失败显示错误态，
// 不使用 0 或假数据兜底。

import { useCallback, useEffect, useMemo, useState } from 'react';
import { App as AntdApp, Alert, Button, Space, Spin, Tag, Typography } from 'antd';
import {
  fetchPublishedDashboardData,
  type DashboardComponentData,
  type PublishedDashboardData,
} from '../api/bi';
import { errorText } from '../api/client';
import DashboardStage from '../components/DashboardStage';
import { parseDashboardLayout, themeOf } from '../dashboard/layout';
import { useI18n } from '../i18n';

/** 自动刷新间隔（毫秒） */
const REFRESH_INTERVAL = 60_000;

/** 查看页属性 */
interface DashboardViewPageProps {
  code: string;
  onBack: () => void;
}

/** 已发布大屏查看页 */
export default function DashboardViewPage({ code, onBack }: DashboardViewPageProps) {
  const { t } = useI18n();
  const { message } = AntdApp.useApp();
  const [data, setData] = useState<PublishedDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (silent: boolean) => {
      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      try {
        const result = await fetchPublishedDashboardData(code);
        setData(result);
        setError(null);
      } catch (err) {
        if (!silent) {
          setData(null);
        }
        setError(errorText(err));
        if (silent) {
          message.error(errorText(err));
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [code, message],
  );

  useEffect(() => {
    void load(false);
    const timer = window.setInterval(() => void load(true), REFRESH_INTERVAL);
    return () => window.clearInterval(timer);
  }, [load]);

  const layout = useMemo(() => parseDashboardLayout(data?.layoutJson), [data?.layoutJson]);
  const theme = themeOf(layout.themeCode);
  const dataMap = useMemo(() => {
    const map: Record<string, DashboardComponentData> = {};
    (data?.components ?? []).forEach((item) => {
      map[item.componentId] = item;
    });
    return map;
  }, [data?.components]);

  if (loading) {
    return (
      <div className="bi-viewer bi-viewer-center">
        <Spin size="large" />
      </div>
    );
  }

  return (
    <div className="bi-viewer">
      <div className="bi-viewer-toolbar">
        <Space size={12}>
          <Button onClick={onBack}>{t('viewer.back')}</Button>
          <Typography.Text strong style={{ color: '#e6f0ff' }}>
            {data?.name ?? code}
          </Typography.Text>
          {data?.versionNo ? (
            <Tag color="blue">{t('viewer.version', { version: data.versionNo })}</Tag>
          ) : null}
        </Space>
        <Button loading={refreshing} onClick={() => void load(true)}>
          {t('viewer.refresh')}
        </Button>
      </div>

      {error ? (
        <div className="bi-viewer-body">
          <Alert
            type="error"
            showIcon
            message={t('viewer.loadFailed')}
            description={error}
            action={
              <Button size="small" onClick={() => void load(false)}>
                {t('common.refresh')}
              </Button>
            }
          />
        </div>
      ) : null}

      {!error && data ? (
        layout.components.length === 0 ? (
          <div className="bi-viewer-body">
            <Alert type="info" showIcon message={t('dashboard.emptyVersions')} />
          </div>
        ) : (
          <div className="bi-viewer-body">
            <DashboardStage
              layout={layout}
              mode={data.layoutMode}
              designWidth={data.designWidth}
              designHeight={data.designHeight}
              theme={theme}
              dataMap={dataMap}
            />
          </div>
        )
      ) : null}
    </div>
  );
}
