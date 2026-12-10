// 机器人消息的工具轨迹与引用：折叠懒加载 GET /im/agent-runs/{id}

import { useEffect, useState } from 'react';
import { App, Button, Collapse, Empty, Space, Spin, Tag, Typography } from 'antd';
import { CopyOutlined } from '@ant-design/icons';
import { createLogger } from '@bluewhale/whale-common-tools';
import { imApi, type AgentRunDetail, type CitationItem } from '../api/im';
import { useI18n } from '../i18n';
import { tt } from '../i18n/t';

const logger = createLogger('whale-service-im › trace');

const { Text } = Typography;

interface AgentTracePanelProps {
  runId?: string;
  /** 历史消息按消息ID懒加载运行ID */
  resolveRunId?: () => Promise<string | undefined>;
}

/** 引用条目：展示编号/标题/路径，路径可复制 */
function CitationRow({ citation }: { citation: CitationItem }) {
  const { message } = App.useApp();
  const { t } = useI18n();
  const copy = async () => {
    const path = citation.path ?? '';
    if (!path) {
      return;
    }
    try {
      await navigator.clipboard.writeText(path);
      message.success(tt('trace.copy.success'));
    } catch (error) {
      logger.warn(tt('trace.copy.error'), error);
      message.warning(tt('trace.copy.unsupported'));
    }
  };

  return (
    <Space size={8} style={{ width: '100%', justifyContent: 'space-between' }}>
      <Space size={6}>
        <Tag color="blue">[{citation.sourceId ?? '?'}]</Tag>
        <Text>{citation.title ?? citation.kind ?? t('trace.citation.fallback')}</Text>
        <Text type="secondary" style={{ fontSize: 12 }}>
          {citation.path ?? ''}
        </Text>
      </Space>
      {citation.path && (
        <Button
          size="small"
          type="text"
          icon={<CopyOutlined />}
          onClick={() => {
            void copy();
          }}
        />
      )}
    </Space>
  );
}

function TraceBody({
  loading,
  detail,
  failed,
}: {
  loading: boolean;
  detail: AgentRunDetail | null;
  failed: boolean;
}) {
  const { t } = useI18n();
  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: 12 }}>
        <Spin size="small" />
      </div>
    );
  }
  if (failed || !detail) {
    return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('trace.load.failed')} />;
  }
  return (
    <Space direction="vertical" size={10} style={{ width: '100%' }}>
      <Space size={8} wrap>
        <Tag color="geekblue">{detail.status}</Tag>
        <Text type="secondary" style={{ fontSize: 12 }}>
          {t('trace.duration', { ms: detail.durationMs ?? 0 })}
        </Text>
      </Space>
      <div>
        <Text strong style={{ fontSize: 12 }}>
          {t('trace.tools', { count: detail.tools?.length ?? 0 })}
        </Text>
        {detail.tools?.length ? (
          detail.tools.map((tool, index) => (
            <div key={`tool-${index}`} style={{ marginTop: 6 }}>
              <Space size={6} wrap>
                <Tag color={tool.success === false ? 'red' : 'green'}>{tool.name ?? 'tool'}</Tag>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  {t('trace.step', { step: tool.step ?? index + 1 })}
                </Text>
              </Space>
              {tool.arguments && <pre className="im-card-summary">{tool.arguments}</pre>}
            </div>
          ))
        ) : (
          <Text type="secondary" style={{ fontSize: 12 }}>
            {t('trace.tools.none')}
          </Text>
        )}
      </div>
      <div>
        <Text strong style={{ fontSize: 12 }}>
          {t('trace.citations', { count: detail.citations?.length ?? 0 })}
        </Text>
        {detail.citations?.length ? (
          detail.citations.map((citation, index) => (
            <CitationRow key={`cite-${index}`} citation={citation} />
          ))
        ) : (
          <Text type="secondary" style={{ fontSize: 12 }}>
            {t('trace.citations.none')}
          </Text>
        )}
      </div>
    </Space>
  );
}

export default function AgentTracePanel({ runId, resolveRunId }: AgentTracePanelProps) {
  const { t } = useI18n();
  const [openKeys, setOpenKeys] = useState<string[]>([]);
  const [detail, setDetail] = useState<AgentRunDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (openKeys.length === 0 || detail || loading) {
      return;
    }
    let cancelled = false;
    setLoading(true);
    const load = async (): Promise<AgentRunDetail> => {
      const id = runId ?? (await resolveRunId?.());
      if (!id) {
        throw new Error(tt('trace.noRunId'));
      }
      return imApi.getRun(id);
    };
    load()
      .then((result) => {
        if (!cancelled) {
          setDetail(result);
        }
      })
      .catch((error) => {
        logger.warn(tt('trace.load.failed'), error);
        if (!cancelled) {
          setFailed(true);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [openKeys, detail, loading, resolveRunId, runId]);

  return (
    <Collapse
      size="small"
      activeKey={openKeys}
      onChange={(keys) => setOpenKeys(keys as string[])}
      items={[
        {
          key: 'trace',
          label: t('trace.title'),
          children: <TraceBody loading={loading} detail={detail} failed={failed} />,
        },
      ]}
    />
  );
}
