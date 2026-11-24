// 会话列表与新建会话弹窗。

import { defineMessages } from '@bluewhale/whale-common-i18n';

/** 会话文案 */
export const conversationMessages = defineMessages(
  {
    'conv.search.placeholder': '搜索会话',
    'conv.new': '新建会话',
    'conv.empty': '暂无会话',
    'conv.type.label': '会话类型',
    'conv.groupName': '群名称',
    'conv.groupName.placeholder': '请输入群名称',
    'conv.memberIds': '成员用户ID',
    'conv.memberIds.hintSingle': '单聊仅需 1 位对方用户ID',
    'conv.memberIds.hintGroup': '多个 ID 用逗号或空格分隔',
    'conv.memberIds.placeholder': '例如：1001,1002',
  },
  {
    'conv.search.placeholder': 'Search conversations',
    'conv.new': 'New conversation',
    'conv.empty': 'No conversations yet',
    'conv.type.label': 'Conversation type',
    'conv.groupName': 'Group name',
    'conv.groupName.placeholder': 'Enter a group name',
    'conv.memberIds': 'Member user IDs',
    'conv.memberIds.hintSingle': 'A direct message needs exactly one other user ID',
    'conv.memberIds.hintGroup': 'Separate multiple IDs with commas or spaces',
    'conv.memberIds.placeholder': 'e.g. 1001,1002',
  },
);
