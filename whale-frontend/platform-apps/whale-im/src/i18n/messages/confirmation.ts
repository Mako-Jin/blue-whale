// 平台写操作确认卡片：状态、权限提示与提交结果。

import { defineMessages } from '@bluewhale/whale-common-i18n';

/** 确认卡片文案 */
export const confirmationMessages = defineMessages(
  {
    'confirm.pending': '待确认',
    'confirm.operation.fallback': '平台操作',
    'confirm.summary.empty': '（无参数摘要）',
    'confirm.permission': '所需权限：{permission}',
    'confirm.expires': '过期时间：{time}',
    'confirm.noPermission': '你没有执行该操作的权限，按钮已禁用。',
    'confirm.invalid': '该确认已失效，请在会话中重新发起操作。',
    'confirm.expired': '确认已过期，请重新发起操作。',
    'confirm.execute': '确认执行',
    'confirm.reject': '拒绝',
    'confirm.approved': '已提交执行',
    'confirm.rejected': '已拒绝执行',
    'confirm.error': '确认失败，令牌可能已过期，请重新发起',
  },
  {
    'confirm.pending': 'Pending',
    'confirm.operation.fallback': 'Platform action',
    'confirm.summary.empty': '(No parameter summary)',
    'confirm.permission': 'Required permission: {permission}',
    'confirm.expires': 'Expires at: {time}',
    'confirm.noPermission': 'You do not have permission for this action; buttons are disabled.',
    'confirm.invalid':
      'This confirmation is no longer valid; please start the action again in the chat.',
    'confirm.expired': 'This confirmation has expired; please start again.',
    'confirm.execute': 'Confirm',
    'confirm.reject': 'Reject',
    'confirm.approved': 'Submitted for execution',
    'confirm.rejected': 'Rejected',
    'confirm.error': 'Confirmation failed; the token may have expired, please start again',
  },
);
