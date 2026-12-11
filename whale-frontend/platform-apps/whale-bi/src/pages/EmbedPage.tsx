// 嵌入页（M3）：/bi/embed/:code?ticket=... 或 ?ts=&nonce=&sign=
//
// 无登录态：凭证即鉴权。票据 300 秒内可刷新复用；匿名签名一次性，刷新会因 nonce
// 重放被拒绝，所以匿名通道关闭自动刷新，只保留用户手动重试。

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Button, Space, Spin, Tag, Typography } from 'antd';
import {
  fetchEmbedData,
  type DashboardComponentData,
  type PublishedDashboardData,
} from '../api/bi';
import { errorText } from '../api/client';
import DashboardStage from '../components/DashboardStage';
import { parseDashboardLayout, themeOf } from '../dashboard/layout';
import { format, messages as m } from '../messages';

/** 票据通道自动刷新间隔（毫秒） */
const REFRESH_INTERVAL = 60_000;

/** 嵌入页属性 */
interface EmbedPageProps {
  code: string;
}

/** 读取宿主来源（优先 ancestorOrigins，其次 referrer） */
function parentOrigin(): string | undefined {
  try {
    const ancestors = window.location.ancestorOrigins;
    if (ancestors && ancestors.length > 0) {
      return ancestors[0];
    }
  } catch {
    // 部分浏览器/沙箱不提供 ancestorOrigins，回退 referrer
  }
  return document.referrer || undefined;
}

/** 嵌入页 */
export default function EmbedPage({ code }: EmbedPageProps) {
  const [data, setData] = useState<PublishedDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const credential = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    return {
      ticket: params.get('ticket') ?? undefined,
      ts: params.get('ts') ?? undefined,
      nonce: params.get('nonce') ?? undefined,
      sign: params.get('sign') ?? undefined,
    };
  }, []);

  const hasCredential = Boolean(credential.ticket || (credential.ts && credential.nonce && credential.sign));

  const load = useCallback(async (silent: boolean) => {
    if (!hasCredential) {
      setLoading(false);
      return;
    }
    if (silent) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    try {
      const result = await fetchEmbedData(code, {
        ...credential,
        origin: parentOrigin(),
      });
      setData(result);
      setError(null);
    } catch (err) {
      if (!silent) {
        setData(null);
      }
      setError(errorText(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [code, credential, hasCredential]);

  useEffect(() => {
    void load(false);
    // 匿名签名一次性：只有票据通道允许自动刷新
    if (!credential.ticket) {
      return undefined;
    }
    const timer = window.setInterval(() => void load(true), REFRESH_INTERVAL);
    return () => window.clearInterval(timer);
  }, [credential.ticket, load]);

  const layout = useMemo(() => parseDashboardLayout(data?.layoutJson), [data?.layoutJson]);
  const theme = themeOf(layout.themeCode);
  const dataMap = useMemo(() => {
    const map: Record<string, DashboardComponentData> = {};
    (data?.components ?? []).forEach((item) => {
      map[item.componentId] = item;
    });
    return map;
  }, [data?.components]);

  if (!hasCredential) {
    return (
      <div className="bi-viewer bi-viewer-center">
        <Alert type="warning" showIcon message={m.emMissingCredential} />
      </div>
    );
  }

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
          <Typography.Text strong style={{ color: '#e6f0ff' }}>
            {data?.name ?? code}
          </Typography.Text>
          {data?.versionNo ? <Tag color="blue">{format.vwVersion(data.versionNo)}</Tag> : null}
          <Tag color={credential.ticket ? 'geekblue' : 'orange'}>
            {credential.ticket ? 'TICKET' : 'ANONYMOUS'}
          </Tag>
        </Space>
        {credential.ticket ? (
          <Button loading={refreshing} onClick={() => void load(true)}>
            {m.vwRefresh}
          </Button>
        ) : null}
      </div>

      {error ? (
        <div className="bi-viewer-body">
          <Alert
            type="error"
            showIcon
            message={m.emLoadFailed}
            description={error}
            action={
              <Button size="small" onClick={() => void load(false)}>
                {m.commonRefresh}
              </Button>
            }
          />
        </div>
      ) : null}

      {!error && data ? (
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
      ) : null}
    </div>
  );
}
