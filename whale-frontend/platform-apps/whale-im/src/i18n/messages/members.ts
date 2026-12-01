// 右侧成员面板：机器人信息、成员管理、角色标签与退群。

import { defineMessages } from '@bluewhale/whale-common-i18n';

/** 成员面板文案 */
export const membersMessages = defineMessages(
  {
    'member.bot.info': '机器人信息',
    'member.bot.agent': '智能体',
    'member.bot.qa': '平台问答',
    'member.bot.desc':
      '可直接提问平台架构、技术实现与数据口径；写操作会先发送确认卡片，确认后才执行。',
    'member.lastActive': '最近活跃：{time}',
    'member.title': '成员',
    'member.count': '成员（{count}）',
    'member.empty': '暂无成员',
    'member.user': '用户 {id}',
    'member.me': '我（{id}）',
    'member.role.owner': '群主',
    'member.role.admin': '管理员',
    'member.role.member': '成员',
    'member.bot': '机器人',
    'member.add.placeholder': '用户ID，逗号分隔',
    'member.remove.title': '移除该成员？',
    'member.remove.aria': '移除成员',
    'member.quit.title': '退出该群聊？',
    'member.quit': '退出群聊',
  },
  {
    'member.bot.info': 'Bot info',
    'member.bot.agent': 'Agent',
    'member.bot.qa': 'Platform Q&A',
    'member.bot.desc':
      'Ask about platform architecture, implementation and data definitions; write operations send a confirmation card first and run only after approval.',
    'member.lastActive': 'Last active: {time}',
    'member.title': 'Members',
    'member.count': 'Members ({count})',
    'member.empty': 'No members',
    'member.user': 'User {id}',
    'member.me': 'Me ({id})',
    'member.role.owner': 'Owner',
    'member.role.admin': 'Admin',
    'member.role.member': 'Member',
    'member.bot': 'Bot',
    'member.add.placeholder': 'User IDs, comma separated',
    'member.remove.title': 'Remove this member?',
    'member.remove.aria': 'Remove member',
    'member.quit.title': 'Leave this group chat?',
    'member.quit': 'Leave group chat',
  },
);
