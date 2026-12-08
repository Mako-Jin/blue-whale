// 消息流：日期分隔、引用跳转、上滑加载更早、机器人流式占位

import { useCallback, useEffect, useMemo, useRef } from 'react';
import { Avatar, Empty, Space, Spin, Tag, Typography } from 'antd';
import { RobotOutlined } from '@ant-design/icons';
import type { ConversationVO, MessageVO } from '../api/im';
import type { StreamEntry } from '../hooks/useImData';
import { useI18n } from '../i18n';
import { tt } from '../i18n/t';
import { formatDay, formatTime } from '../utils/format';
import { renderMarkdown } from '../utils/markdown';
import MessageItem from './MessageItem';

const { Text } = Typography;

interface MessageListProps {
  conversation: ConversationVO;
  messages: MessageVO[];
  streaming: StreamEntry[];
  currentUserId: string | null;
  loading: boolean;
  hasMore: boolean;
  runByMessageId: Record<string, string>;
  onResolveRunId: (messageId: string) => Promise<string | undefined>;
  onLoadMore: () => void;
  onRecall: (messageId: string) => void;
  onSendSuggestion: (text: string) => void;
}

/** 发送者显示名：机器人/系统固定，其余按用户ID兜底 */
function senderName(
  message: MessageVO,
  conversation: ConversationVO,
  currentUserId: string | null,
): string {
  if (message.senderType === 'BOT') {
    return conversation.type === 'BOT' ? conversation.title || tt('shell.bot') : tt('shell.bot');
  }
  if (message.senderType === 'SYSTEM') {
    return tt('shell.system');
  }
  if (message.senderId === currentUserId) {
    return tt('shell.me');
  }
  return tt('msg.user', { id: message.senderId });
}

export default function MessageList({
  conversation,
  messages,
  streaming,
  currentUserId,
  loading,
  hasMore,
  runByMessageId,
  onResolveRunId,
  onLoadMore,
  onRecall,
  onSendSuggestion,
}: MessageListProps) {
  const { t } = useI18n();
  const scrollRef = useRef<HTMLDivElement>(null);
  const lastCountRef = useRef(0);
  const streamLength = streaming.reduce((total, item) => total + item.text.length, 0);

  const messageById = useMemo(() => {
    const map = new Map<string, MessageVO>();
    messages.forEach((item) => map.set(item.id, item));
    return map;
  }, [messages]);

  // 新消息/流式增量到达时滚动到底部
  useEffect(() => {
    const node = scrollRef.current;
    if (!node) {
      return;
    }
    if (messages.length !== lastCountRef.current || streamLength > 0) {
      lastCountRef.current = messages.length;
      node.scrollTop = node.scrollHeight;
    }
  }, [messages.length, streamLength]);

  const jumpTo = useCallback((messageId: string) => {
    const target = document.querySelector(`[data-message-id="${messageId}"]`);
    target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, []);

  const handleScroll = useCallback(() => {
    const node = scrollRef.current;
    if (!node || node.scrollTop > 40 || !hasMore) {
      return;
    }
    onLoadMore();
  }, [hasMore, onLoadMore]);

  return (
    <div className="im-messages" ref={scrollRef} onScroll={handleScroll}>
      {loading && (
        <div style={{ textAlign: 'center', padding: 8 }}>
          <Spin size="small" />
        </div>
      )}
      {hasMore && !loading && (
        <div style={{ textAlign: 'center', padding: 8 }}>
          <Text type="secondary" style={{ fontSize: 12 }}>
            {t('msg.loadEarlier')}
          </Text>
        </div>
      )}
      {messages.length === 0 && streaming.length === 0 && !loading ? (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('msg.empty')} />
      ) : (
        messages.map((message, index) => {
          const previous = messages[index - 1];
          const day = formatDay(message.createTime);
          const showDay = !previous || formatDay(previous.createTime) !== day;
          const replied = message.replyTo ? (messageById.get(message.replyTo) ?? null) : null;
          return (
            <div key={message.id}>
              {showDay && <div className="im-day-divider">{day}</div>}
              <MessageItem
                message={message}
                isMe={message.senderId === currentUserId && message.senderType !== 'BOT'}
                senderName={senderName(message, conversation, currentUserId)}
                replied={replied}
                runId={runByMessageId[message.id]}
                onResolveRunId={onResolveRunId}
                onRecall={onRecall}
                onJumpTo={jumpTo}
              />
            </div>
          );
        })
      )}
      {streaming.map((entry) => (
        <div key={`stream-${entry.runId}`} className="im-message is-bot">
          <Avatar
            size="small"
            icon={<RobotOutlined />}
            style={{ backgroundColor: '#722ed1', flex: 'none' }}
          />
          <div className="im-message-body">
            <div className="im-message-meta">
              <span>{t('shell.bot')}</span>
              <span>{formatTime(new Date().toISOString())}</span>
              <Tag color="purple">{t('msg.stream.label')}</Tag>
              {entry.degraded && <Tag color="orange">{t('msg.degraded')}</Tag>}
            </div>
            <div className={`im-bubble${entry.done ? '' : ' im-stream-cursor'}`}>
              {entry.error ? (
                <Text type="danger">{entry.error}</Text>
              ) : entry.text ? (
                renderMarkdown(entry.text)
              ) : (
                <Text type="secondary">{t('msg.thinking')}</Text>
              )}
            </div>
            {entry.done && !entry.error && (
              <Text type="secondary" style={{ fontSize: 12 }}>
                {t('msg.stats', {
                  tokens: entry.tokens ?? 0,
                  elapsed: entry.elapsedMillis ?? 0,
                })}
              </Text>
            )}
            {entry.done && !entry.error && entry.suggestions && entry.suggestions.length > 0 && (
              <Space size={4} wrap style={{ marginTop: 6 }}>
                {entry.suggestions.map((suggestion) => (
                  <Tag
                    key={suggestion}
                    color="blue"
                    style={{ cursor: 'pointer' }}
                    onClick={() => onSendSuggestion(suggestion)}
                  >
                    {suggestion}
                  </Tag>
                ))}
              </Space>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
