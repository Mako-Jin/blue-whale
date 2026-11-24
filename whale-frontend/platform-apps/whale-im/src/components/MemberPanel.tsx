// 右侧成员/机器人信息：角色标签、添加/移除成员、退出群聊

import { useState } from 'react';
import { Avatar, Button, Card, Empty, Input, List, Popconfirm, Space, Tag, Typography } from 'antd';
import {
  DeleteOutlined,
  LogoutOutlined,
  PlusOutlined,
  RobotOutlined,
  UserOutlined,
} from '@ant-design/icons';
import type { ConversationVO, MemberVO } from '../api/im';
import { useI18n } from '../i18n';
import type { MessageKey } from '../i18n/messages';

const { Text } = Typography;

interface MemberPanelProps {
  conversation: ConversationVO;
  members: MemberVO[];
  currentUserId: string | null;
  onAddMembers: (userIds: string[]) => Promise<void>;
  onRemoveMember: (userId: string) => Promise<void>;
  onQuit: () => Promise<void>;
}

const ROLE_LABEL: Record<string, MessageKey> = {
  OWNER: 'member.role.owner',
  ADMIN: 'member.role.admin',
  MEMBER: 'member.role.member',
};

function parseUserIds(text: string): string[] {
  return text
    .split(/[\s,，;；]+/)
    .map((item) => item.trim())
    .filter((item) => /^\d+$/.test(item));
}

export default function MemberPanel({
  conversation,
  members,
  currentUserId,
  onAddMembers,
  onRemoveMember,
  onQuit,
}: MemberPanelProps) {
  const { t } = useI18n();
  const [adding, setAdding] = useState(false);
  const [userInput, setUserInput] = useState('');

  const me = members.find((item) => item.userId === currentUserId);
  const canManage = conversation.type === 'GROUP' && (me?.role === 'OWNER' || me?.role === 'ADMIN');
  const isOwner = me?.role === 'OWNER';

  const handleAdd = async () => {
    const ids = parseUserIds(userInput);
    if (ids.length === 0) {
      return;
    }
    await onAddMembers(ids);
    setUserInput('');
    setAdding(false);
  };

  if (conversation.type === 'BOT') {
    return (
      <div className="im-members">
        <Card size="small" title={t('member.bot.info')}>
          <Space direction="vertical" size={8} style={{ width: '100%' }}>
            <Space>
              <Avatar icon={<RobotOutlined />} style={{ backgroundColor: '#722ed1' }} />
              <div>
                <Text strong>{conversation.title || t('shell.bot')}</Text>
                <div>
                  <Tag color="purple">{t('member.bot.agent')}</Tag>
                  <Tag>{t('member.bot.qa')}</Tag>
                </div>
              </div>
            </Space>
            <Text type="secondary" style={{ fontSize: 12 }}>
              {t('member.bot.desc')}
            </Text>
            <div>
              <Text type="secondary" style={{ fontSize: 12 }}>
                {t('member.lastActive', { time: conversation.lastActiveAt || '—' })}
              </Text>
            </div>
          </Space>
        </Card>
        <Card size="small" title={t('member.title')} style={{ marginTop: 12 }}>
          <List
            size="small"
            dataSource={members}
            locale={{ emptyText: t('member.empty') }}
            renderItem={(member) => (
              <List.Item>
                <Space>
                  <Avatar size="small" icon={<RobotOutlined />} />
                  <Text>
                    {member.memberType === 'BOT'
                      ? t('shell.bot')
                      : t('member.user', { id: member.userId })}
                  </Text>
                </Space>
              </List.Item>
            )}
          />
        </Card>
      </div>
    );
  }

  return (
    <div className="im-members">
      <Space direction="vertical" size={8} style={{ width: '100%' }}>
        <Space style={{ justifyContent: 'space-between', width: '100%' }}>
          <Text strong>{t('member.count', { count: members.length })}</Text>
          {canManage && (
            <Button
              size="small"
              type="link"
              icon={<PlusOutlined />}
              onClick={() => setAdding((prev) => !prev)}
            >
              {t('common.add')}
            </Button>
          )}
        </Space>
        {adding && canManage && (
          <Space.Compact style={{ width: '100%' }}>
            <Input
              size="small"
              placeholder={t('member.add.placeholder')}
              value={userInput}
              onChange={(event) => setUserInput(event.target.value)}
            />
            <Button
              size="small"
              type="primary"
              onClick={() => {
                void handleAdd();
              }}
            >
              {t('common.confirm')}
            </Button>
          </Space.Compact>
        )}
        {members.length === 0 ? (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('member.empty')} />
        ) : (
          <List
            size="small"
            dataSource={members}
            renderItem={(member) => (
              <List.Item
                actions={
                  canManage && member.memberType !== 'BOT' && member.userId !== currentUserId
                    ? [
                        <Popconfirm
                          key="remove"
                          title={t('member.remove.title')}
                          okText={t('common.remove')}
                          cancelText={t('common.cancel')}
                          onConfirm={() => {
                            void onRemoveMember(member.userId);
                          }}
                        >
                          <Button
                            size="small"
                            type="text"
                            danger
                            icon={<DeleteOutlined />}
                            aria-label={t('member.remove.aria')}
                          />
                        </Popconfirm>,
                      ]
                    : undefined
                }
              >
                <Space>
                  <Avatar
                    size="small"
                    icon={member.memberType === 'BOT' ? <RobotOutlined /> : <UserOutlined />}
                  />
                  <div>
                    <Text>
                      {member.userId === currentUserId
                        ? t('member.me', { id: member.userId })
                        : member.userId}
                    </Text>
                    <div>
                      <Tag
                        color={
                          member.role === 'OWNER'
                            ? 'gold'
                            : member.role === 'ADMIN'
                              ? 'blue'
                              : 'default'
                        }
                      >
                        {ROLE_LABEL[member.role] ? t(ROLE_LABEL[member.role]) : member.role}
                      </Tag>
                      {member.memberType === 'BOT' && <Tag color="purple">{t('member.bot')}</Tag>}
                    </div>
                  </div>
                </Space>
              </List.Item>
            )}
          />
        )}
        {conversation.type === 'GROUP' && !isOwner && (
          <Popconfirm
            title={t('member.quit.title')}
            okText={t('common.quit')}
            cancelText={t('common.cancel')}
            onConfirm={() => {
              void onQuit();
            }}
          >
            <Button block danger size="small" icon={<LogoutOutlined />}>
              {t('member.quit')}
            </Button>
          </Popconfirm>
        )}
      </Space>
    </div>
  );
}
