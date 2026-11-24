// 消息中心：本人站内信收件箱（分页列表 + 未读/全部过滤 + 标记已读）
// 接口异常降级为空态，不阻塞页面；标记已读后广播事件供导航角标刷新。
import { useCallback, useEffect, useState } from 'react';
import { Button, Card, Empty, List, Pagination, Radio, Space, Tag } from 'antd';
import { markInAppRead, pageInAppMessages, type InAppMessage } from '../api/inapp';
import { useI18n } from '../i18n';

/** 标记已读后广播：App.tsx 监听以刷新导航未读角标 */
export const INAPP_READ_EVENT = 'whale-inapp-read';

const PAGE_SIZE = 10;

export default function Inbox() {
  const { t } = useI18n();
  const [readFilter, setReadFilter] = useState<'unread' | 'all'>('unread');
  const [messages, setMessages] = useState<InAppMessage[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [loading, setLoading] = useState(true);
  const [markingId, setMarkingId] = useState<string | null>(null);

  const load = useCallback((page: number, filter: 'unread' | 'all') => {
    setLoading(true);
    pageInAppMessages({
      current: page,
      size: PAGE_SIZE,
      readFlag: filter === 'unread' ? 0 : undefined,
    })
      .then((result) => {
        setMessages(result.records);
        setTotal(result.total);
        setCurrent(result.current);
      })
      .catch(() => {
        setMessages([]);
        setTotal(0);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load(1, readFilter);
  }, [load, readFilter]);

  const handleMarkRead = (item: InAppMessage) => {
    setMarkingId(item.messageId);
    markInAppRead(item.messageId)
      .then(() => {
        // 通知导航角标刷新（App.tsx 监听）
        window.dispatchEvent(new CustomEvent(INAPP_READ_EVENT));
        load(current, readFilter);
      })
      .catch(() => {
        // 保持原状态，不打断浏览
      })
      .finally(() => setMarkingId(null));
  };

  return (
    <Card
      title={t('inbox.title')}
      extra={
        <Radio.Group
          value={readFilter}
          optionType="button"
          buttonStyle="solid"
          options={[
            { value: 'unread', label: t('inbox.filter.unread') },
            { value: 'all', label: t('inbox.filter.all') },
          ]}
          onChange={(event) => setReadFilter(event.target.value)}
        />
      }
    >
      <List
        loading={loading}
        dataSource={messages}
        locale={{
          emptyText: (
            <Empty
              description={readFilter === 'unread' ? t('inbox.empty.unread') : t('inbox.empty.all')}
            />
          ),
        }}
        renderItem={(item) => (
          <List.Item
            actions={
              item.readFlag === 0
                ? [
                    <Button
                      key="read"
                      type="link"
                      size="small"
                      loading={markingId === item.messageId}
                      onClick={() => handleMarkRead(item)}
                    >
                      {t('inbox.markRead')}
                    </Button>,
                  ]
                : undefined
            }
          >
            <List.Item.Meta
              title={
                <Space>
                  {item.readFlag === 0 ? <Badge unread /> : null}
                  <span>{item.title ?? t('inbox.item.fallback', { id: item.messageId })}</span>
                  {item.bizType ? <Tag>{item.bizType}</Tag> : null}
                </Space>
              }
              description={
                <Space direction="vertical" size={2}>
                  {item.content ? <span>{item.content}</span> : null}
                  <span style={{ color: 'rgba(0,0,0,0.45)' }}>
                    {item.sentAt ?? item.createTime ?? '-'}
                  </span>
                </Space>
              }
            />
          </List.Item>
        )}
      />
      <Pagination
        style={{ marginTop: 16, textAlign: 'right' }}
        current={current}
        pageSize={PAGE_SIZE}
        total={total}
        showSizeChanger={false}
        showTotal={(count) => t('inbox.total', { count })}
        onChange={(page) => load(page, readFilter)}
      />
    </Card>
  );
}

/** 未读圆点标记 */
function Badge({ unread }: { unread: boolean }) {
  const { t } = useI18n();
  if (!unread) {
    return null;
  }
  return <Tag color="red">{t('inbox.badge.unread')}</Tag>;
}
