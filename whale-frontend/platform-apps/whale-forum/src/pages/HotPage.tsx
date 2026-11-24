// 热榜页：只读快照（服务端每 30 分钟刷新）
//
// 快照语义是「这一轮大家在看什么」：排名与计数都取快照时点，不随实时变化，
// 所以这里不做轮询，只在手动刷新后重新拉取。

import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Empty,
  List,
  Segmented,
  Space,
  Spin,
  Tag,
  Typography,
  message,
} from 'antd';
import { fetchHot, refreshHot, type HotItem } from '../api/forum';
import { useI18n } from '../i18n';
import { tt } from '../i18n/t';
import { hasPermission } from '../api/client';

const { Text } = Typography;

type HotWindow = '24h' | '7d';

interface Props {
  onOpenThread: (threadId: string) => void;
}

export default function HotPage({ onOpenThread }: Props) {
  const { t } = useI18n();
  const [window, setWindow] = useState<HotWindow>('7d');
  const [items, setItems] = useState<HotItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    fetchHot(window, 20)
      .then((data) => {
        setItems(data);
        setError(null);
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : tt('hot.loadFailed')))
      .finally(() => setLoading(false));
  }, [window]);

  useEffect(() => {
    load();
  }, [load]);

  const refresh = async () => {
    setRefreshing(true);
    try {
      const rows = await refreshHot();
      void message.success(t('hot.refreshed', { count: rows }));
      load();
    } catch (err: unknown) {
      void message.error(err instanceof Error ? err.message : t('hot.refreshFailed'));
    } finally {
      setRefreshing(false);
    }
  };

  const canRefresh = hasPermission('sys:forum:hot:refresh');

  return (
    <div className="forum-page">
      <Card
        title={t(window === '24h' ? 'hot.title24h' : 'hot.title7d')}
        extra={
          <Space>
            <Segmented<HotWindow>
              value={window}
              onChange={setWindow}
              options={[
                { label: t('hot.window24h'), value: '24h' },
                { label: t('hot.window7d'), value: '7d' },
              ]}
            />
            {canRefresh ? (
              <Button loading={refreshing} onClick={refresh}>
                {t('hot.refreshSnapshot')}
              </Button>
            ) : null}
          </Space>
        }
        bordered={false}
      >
        {error ? (
          <Alert type="error" showIcon message={t('hot.loadError')} description={error} />
        ) : null}
        {loading ? (
          <div className="forum-loading">
            <Spin tip={t('hot.loading')} />
          </div>
        ) : (
          <List
            dataSource={items}
            locale={{
              emptyText: (
                <Empty
                  description={
                    t(window === '24h' ? 'hot.empty24h' : 'hot.empty7d')
                  }
                />
              ),
            }}
            renderItem={(item) => (
              <List.Item>
                <Space size={12} align="start" style={{ width: '100%' }}>
                  <Tag color={item.rankNo <= 3 ? 'gold' : undefined}>{item.rankNo}</Tag>
                  <div style={{ flex: 1 }}>
                    <Button
                      type="link"
                      style={{ padding: 0 }}
                      onClick={() => onOpenThread(item.threadId)}
                    >
                      {item.title}
                    </Button>
                    <div>
                      <Text type="secondary">
                        {t('hot.score', {
                          score: Number(item.score).toFixed(1),
                          reply: item.replyCount,
                          like: item.likeCount,
                          view: item.viewCount,
                        })}
                      </Text>
                    </div>
                  </div>
                  <Text type="secondary">{item.snapshotTime ?? ''}</Text>
                </Space>
              </List.Item>
            )}
          />
        )}
      </Card>
    </div>
  );
}
