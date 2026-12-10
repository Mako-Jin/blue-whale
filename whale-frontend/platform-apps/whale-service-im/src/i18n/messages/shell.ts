// 外壳：品牌、连接状态、用户态、会话类型与空态提示。

import { defineMessages } from '@bluewhale/whale-common-i18n';

/** 外壳文案 */
export const shellMessages = defineMessages(
  {
    'shell.brand': '消息中心',
    'shell.user.current': '当前用户 {id}',
    'shell.user.unknown': '未识别登录态',
    'socket.connecting': '连接中',
    'socket.open': '实时连接',
    'socket.closed': '已断开',
    'socket.unauthorized': '登录已失效',
    'shell.type.single': '单聊',
    'shell.type.group': '群聊',
    'shell.type.bot': '机器人',
    'shell.bot': '蓝鲸助手',
    'shell.system': '系统',
    'shell.me': '我',
    'shell.unread': '未读 {count}',
    'shell.untitled': '未命名会话',
    'shell.empty.hint': '选择左侧会话开始聊天，或点击机器人图标向「蓝鲸助手」提问',
  },
  {
    'shell.brand': 'Message Center',
    'shell.user.current': 'Current user {id}',
    'shell.user.unknown': 'Sign-in not recognized',
    'socket.connecting': 'Connecting',
    'socket.open': 'Live connection',
    'socket.closed': 'Disconnected',
    'socket.unauthorized': 'Sign-in expired',
    'shell.type.single': 'Direct message',
    'shell.type.group': 'Group chat',
    'shell.type.bot': 'Bot',
    'shell.bot': 'Whale Assistant',
    'shell.system': 'System',
    'shell.me': 'Me',
    'shell.unread': '{count} unread',
    'shell.untitled': 'Untitled conversation',
    'shell.empty.hint':
      'Select a conversation on the left to start chatting, or click the bot icon to ask Whale Assistant',
  },
);
