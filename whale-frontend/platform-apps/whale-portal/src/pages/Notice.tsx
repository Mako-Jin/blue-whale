// 消息通知：优先展示告警记录（sys:alert:record:list），否则展示 IM 会话未读（sys:im:chat）
// 两者均无权限时展示空态；接口异常降级为「暂无消息通知」，不阻塞页面。
import { useEffect, useState } from 'react';
import { Badge, Card, Empty, List, Spin, Tag } from 'antd';
import { hasPermission } from '../api/client';
import {
  listConversations,
  pageAlertRecords,
  type AlertRecord,
  type Conversation,
} from '../api/notice';
import { useI18n } from '../i18n';

/** 告警级别颜色 */
const LEVEL_COLOR: Record<string, string> = {
  INFO: 'blue',
  WARN: 'orange',
  ERROR: 'red',
  CRITICAL: 'magenta',
};

/** 告警状态词条键：渲染时按当前语言取，模块级中文常量切语言后不会变 */
const ALERT_STATUS_KEY: Record<string, 'notice.status.firing' | 'notice.status.recovered'> = {
  FIRING: 'notice.status.firing',
  RECOVERED: 'notice.status.recovered',
};

export default function Notice() {
  const { t } = useI18n();
  const [alerts, setAlerts] = useState<AlertRecord[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [mode, setMode] = useState<'alert' | 'im' | 'none'>('none');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (hasPermission('sys:alert:record:list')) {
      setMode('alert');
      pageAlertRecords({ pageSize: 50 })
        .then((page) => setAlerts(page.records))
        .catch(() => setAlerts([]))
        .finally(() => setLoading(false));
      return;
    }
    if (hasPermission('sys:im:chat')) {
      setMode('im');
      listConversations()
        .then(setConversations)
        .catch(() => setConversations([]))
        .finally(() => setLoading(false));
      return;
    }
    setLoading(false);
  }, []);

  if (loading) {
    return (
      <Card title={t('notice.title')}>
        <Spin />
      </Card>
    );
  }

  if (mode === 'alert') {
    return (
      <Card title={t('notice.title')}>
        <List
          dataSource={alerts}
          locale={{ emptyText: <Empty description={t('notice.empty.alerts')} /> }}
          renderItem={(item) => (
            <List.Item
              extra={
                <Tag color={LEVEL_COLOR[item.alertLevel ?? ''] || 'default'}>
                  {item.alertLevel ?? '-'} ·
                  {ALERT_STATUS_KEY[item.status ?? '']
                    ? t(ALERT_STATUS_KEY[item.status ?? ''])
                    : item.status}
                </Tag>
              }
            >
              <List.Item.Meta
                title={item.content ?? item.ruleCode ?? t('notice.alert.fallback', { id: item.id })}
                description={item.triggerTime ?? item.createTime ?? '-'}
              />
            </List.Item>
          )}
        />
      </Card>
    );
  }

  if (mode === 'im') {
    return (
      <Card title={t('notice.title')}>
        <List
          dataSource={conversations}
          locale={{ emptyText: <Empty description={t('notice.empty.im')} /> }}
          renderItem={(item) => (
            <List.Item extra={<Badge count={item.unread ?? 0} size="small" />}>
              <List.Item.Meta
                title={item.title ?? item.id}
                description={
                  item.lastMessage?.content ?? item.lastActiveAt ?? t('notice.empty.message')
                }
              />
            </List.Item>
          )}
        />
      </Card>
    );
  }

  return (
    <Card title={t('notice.title')}>
      <Empty description={t('notice.noPermission')} />
    </Card>
  );
}
