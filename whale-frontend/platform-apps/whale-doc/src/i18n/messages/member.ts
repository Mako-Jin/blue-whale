// 空间成员管理面板：成员列表、批量添加、角色调整与移除。

import { defineMessages } from '@bluewhale/whale-common-i18n';

export const memberMessages = defineMessages(
  {
    'member.title': '成员管理 · {space}',
    'member.userIdsPlaceholder': '用户ID，多个用逗号分隔',
    'member.add': '添加成员',
    'member.userIdRequired': '请输入用户ID',
    'member.userIdEmpty': '请输入至少一个用户ID',
    'member.empty': '暂无成员',
    'member.user': '用户 {id}',
    'member.joinedAt': '加入时间：{time}',
    'member.removeConfirm': '移除该成员？',
    'member.remove': '移除',
    'member.onlyAdminHint': '仅空间管理员可调整成员。',
    'member.added': '成员已添加',
    'member.roleUpdated': '角色已更新',
    'member.removed': '成员已移除',
  },
  {
    'member.title': 'Members · {space}',
    'member.userIdsPlaceholder': 'User ids, separated by commas',
    'member.add': 'Add members',
    'member.userIdRequired': 'Please enter user ids',
    'member.userIdEmpty': 'Enter at least one user id',
    'member.empty': 'No members',
    'member.user': 'User {id}',
    'member.joinedAt': 'Joined: {time}',
    'member.removeConfirm': 'Remove this member?',
    'member.remove': 'Remove',
    'member.onlyAdminHint': 'Only space admins can manage members.',
    'member.added': 'Members added',
    'member.roleUpdated': 'Role updated',
    'member.removed': 'Member removed',
  },
);
