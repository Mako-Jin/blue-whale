// 嵌入页（M3）：/bi/embed/:code?ticket=... 或 ?ts=&nonce=&sign=
//
// 无登录态：凭证即鉴权。票据 300 秒内可刷新复用；匿名签名一次性，刷新会因 nonce
// 重放被拒绝，所以匿名通道关闭自动刷新，只保留用户手动重试。
//
// JS SDK（M4）：向父窗口 postMessage 自身高度（whale-bi:height）以便 iframe 自适应；
// 接收父窗口主题 token（whale-bi:theme）与刷新指令（whale-bi:refresh）。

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
import { useI18n } from '../i18n';

/** 票据通道自动刷新间隔（毫秒） */
const REFRESH_INTERVAL = 60_000;

/** 父窗口消息：高度上报 */
const MSG_HEIGHT = 'whale-bi:height';

/** 父窗口消息：就绪通知 */
const MSG_READY = 'whale-bi:ready';

/** 父窗口消息：主题透传 */
const MSG_THEME = 'whale-bi:theme';

/** 父窗口消息：刷新 */
const MSG_REFRESH = 'whale-bi:refresh';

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

/** 解析 token JSON 为 CSS 变量（未知类型忽略） */
function cssVarsOf(tokensJson?: string | null): Record<string, string> {
  if (!tokensJson) {
    return {};
  }
  try {
    const tokens = JSON.parse(tokensJson) as Record<string, unknown>;
    const vars: Record<string, string> = {};
    Object.entries(tokens).forEach(([key, value]) => {
      if (typeof value === 'string' || typeof value === 'number') {
        vars[key.startsWith('--') ? key : `--bi-${key}`] = String(value);
      }
    });
    return vars;
  } catch {
    return {};
  }
}

/** 宿主透传主题转换为 CSS 变量 */
function hostVarsOf(tokens?: Record<string, unknown> | null): Record<string, string> {
  if (!tokens) {
    return {};
  }
  const vars: Record<string, string> = {};
  Object.entries(tokens).forEach(([key, value]) => {
    if (typeof value === 'string' || typeof value === 'number') {
      vars[key.startsWith('--') ? key : `--bi-${key}`] = String(value);
    }
  });
  return vars;
}

/** 嵌入页 */
export default function EmbedPage({ code }: EmbedPageProps) {
  const { t } = useI18n();
  const [data, setData] = useState<PublishedDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hostTokens, setHostTokens] = useState<Record<string, unknown> | null>(null);

  const credential = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    return {
      ticket: params.get('ticket') ?? undefined,
      ts: params.get('ts') ?? undefined,
      nonce: params.get('nonce') ?? undefined,
      sign: params.get('sign') ?? undefined,
    };
  }, []);

  const hasCredential = Boolean(
    credential.ticket || (credential.ts && credential.nonce && credential.sign),
  );

  const load = useCallback(
    async (silent: boolean) => {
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
    },
    [code, credential, hasCredential],
  );

  useEffect(() => {
    void load(false);
    // 匿名签名一次性：只有票据通道允许自动刷新
    if (!credential.ticket) {
      return undefined;
    }
    const timer = window.setInterval(() => void load(true), REFRESH_INTERVAL);
    return () => window.clearInterval(timer);
  }, [credential.ticket, load]);

  // 高度上报：宿主 iframe 可据此自适应（跨域场景只能由本页主动上报）
  useEffect(() => {
    const post = (payload: Record<string, unknown>) => {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage(payload, '*');
      }
    };
    const sendHeight = () =>
      post({
        type: MSG_HEIGHT,
        code,
        height: document.documentElement.scrollHeight,
      });
    post({ type: MSG_READY, code });
    sendHeight();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(sendHeight);
    observer?.observe(document.body);
    window.addEventListener('load', sendHeight);
    return () => {
      observer?.disconnect();
      window.removeEventListener('load', sendHeight);
    };
  }, [code]);

  // 宿主主题透传与刷新指令（message 只接受对象消息，不执行任何脚本）
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const payload = event.data as { type?: string; tokens?: unknown } | null;
      if (!payload || typeof payload !== 'object') {
        return;
      }
      if (
        payload.type === MSG_THEME &&
        payload.tokens &&
        typeof payload.tokens === 'object' &&
        !Array.isArray(payload.tokens)
      ) {
        setHostTokens(payload.tokens as Record<string, unknown>);
      }
      if (payload.type === MSG_REFRESH) {
        void load(true);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [load]);

  const cssVars = useMemo(
    () => ({ ...cssVarsOf(data?.themeTokensJson), ...hostVarsOf(hostTokens) }),
    [data?.themeTokensJson, hostTokens],
  );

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
        <Alert type="warning" showIcon message={t('embed.missingCredential')} />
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
    <div className="bi-viewer" style={cssVars}>
      <div className="bi-viewer-toolbar">
        <Space size={12}>
          <Typography.Text strong style={{ color: '#e6f0ff' }}>
            {data?.name ?? code}
          </Typography.Text>
          {data?.versionNo ? (
            <Tag color="blue">{t('viewer.version', { version: data.versionNo })}</Tag>
          ) : null}
          <Tag color={credential.ticket ? 'geekblue' : 'orange'}>
            {credential.ticket ? 'TICKET' : 'ANONYMOUS'}
          </Tag>
        </Space>
        {credential.ticket ? (
          <Button loading={refreshing} onClick={() => void load(true)}>
            {t('viewer.refresh')}
          </Button>
        ) : null}
      </div>

      {error ? (
        <div className="bi-viewer-body">
          <Alert
            type="error"
            showIcon
            message={t('embed.loadFailed')}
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
