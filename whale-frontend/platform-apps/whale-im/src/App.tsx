// IM 子应用根组件：左侧会话 / 中间消息流 / 右侧成员与机器人信息

import { useEffect, useMemo, useState } from 'react';
import { Badge, Space, Tag, Typography } from 'antd';
import { RobotOutlined } from '@ant-design/icons';
import { PermissionProvider } from '@bluewhale/whale-ui';
import { getPermissions, getCurrentUserId } from './api/token';
import { useI18n } from './i18n';
import type { MessageKey } from './i18n/messages';
import { useImData } from './hooks/useImData';
import { useImSocket } from './hooks/useImSocket';
import ConversationList from './components/ConversationList';
import MessageList from './components/MessageList';
import Composer from './components/Composer';
import MemberPanel from './components/MemberPanel';
import NewConversationModal from './components/NewConversationModal';

const { Text } = Typography;

/** 只存词条键：模块级常量里的文案会被冻在首屏语言上，切语言后状态标签不跟随 */
const TYPE_LABEL: Record<string, MessageKey> = {
  SINGLE: 'shell.type.single',
  GROUP: 'shell.type.group',
  BOT: 'shell.type.bot',
};

const SOCKET_LABEL: Record<string, { color: string; textKey: MessageKey }> = {
  connecting: { color: 'orange', textKey: 'socket.connecting' },
  open: { color: 'green', textKey: 'socket.open' },
  closed: { color: 'red', textKey: 'socket.closed' },
  unauthorized: { color: 'red', textKey: 'socket.unauthorized' },
};

export default function App() {
  const { t } = useI18n();
  const permissions = useMemo(() => getPermissions(), []);
  const currentUserId = useMemo(() => getCurrentUserId(), []);
  const im = useImData();
  const { loadConversations } = im;
  const socketState = useImSocket(im.handleFrame, im.refreshAfterReconnect);
  const [newOpen, setNewOpen] = useState(false);

  useEffect(() => {
    void loadConversations();
  }, [loadConversations]);

  const active = im.activeConversation;
  const socket = SOCKET_LABEL[socketState] ?? SOCKET_LABEL.closed;

  return (
    <PermissionProvider permissions={permissions}>
      <div className="im-root">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            padding: '10px 16px',
            borderBottom: '1px solid var(--bw-color-border, #f0f0f0)',
          }}
        >
          <Space size={8}>
            <RobotOutlined style={{ color: '#722ed1' }} />
            <Text strong>{t('shell.brand')}</Text>
            <Badge
              status={
                socketState === 'open'
                  ? 'success'
                  : socketState === 'connecting'
                    ? 'processing'
                    : 'error'
              }
            />
            <Tag color={socket.color}>{t(socket.textKey)}</Tag>
          </Space>
          <Text type="secondary" style={{ fontSize: 12 }}>
            {currentUserId
              ? t('shell.user.current', { id: currentUserId })
              : t('shell.user.unknown')}
          </Text>
        </div>

        <div className="im-body">
          <ConversationList
            conversations={im.conversations}
            activeId={im.activeId}
            onSelect={(id) => {
              void im.openConversation(id);
            }}
            onCreate={() => setNewOpen(true)}
            onOpenBot={() => {
              void im.openBotConversation();
            }}
          />

          {active ? (
            <div className="im-chat">
              <div className="im-chat-header">
                <Space size={8}>
                  <Text strong>{active.title || t('shell.untitled')}</Text>
                  <Tag
                    color={
                      active.type === 'BOT' ? 'purple' : active.type === 'GROUP' ? 'blue' : 'cyan'
                    }
                  >
                    {TYPE_LABEL[active.type] ? t(TYPE_LABEL[active.type]) : active.type}
                  </Tag>
                </Space>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  {t('shell.unread', { count: active.unread ?? 0 })}
                </Text>
              </div>
              <MessageList
                conversation={active}
                messages={im.messages}
                streaming={im.streaming}
                currentUserId={currentUserId}
                loading={im.loadingMessages}
                hasMore={im.hasMore}
                runByMessageId={im.runByMessageId}
                onResolveRunId={im.resolveRunId}
                onLoadMore={() => {
                  void im.loadMore();
                }}
                onRecall={(messageId) => {
                  void im.recallMessage(messageId);
                }}
                onSendSuggestion={(text) => {
                  void im.sendMessage('TEXT', text);
                }}
              />
              <Composer
                disabled={false}
                sending={im.sending}
                onSend={(contentType, content) => im.sendMessage(contentType, content)}
              />
            </div>
          ) : (
            <div className="im-empty">
              <Space direction="vertical" align="center">
                <RobotOutlined style={{ fontSize: 36, color: '#bfbfbf' }} />
                <Text type="secondary">{t('shell.empty.hint')}</Text>
              </Space>
            </div>
          )}

          {active && (
            <MemberPanel
              conversation={active}
              members={im.members}
              currentUserId={currentUserId}
              onAddMembers={im.addMembers}
              onRemoveMember={im.removeMember}
              onQuit={im.quitConversation}
            />
          )}
        </div>
      </div>

      <NewConversationModal
        open={newOpen}
        onCancel={() => setNewOpen(false)}
        onCreate={im.createConversation}
      />
    </PermissionProvider>
  );
}
