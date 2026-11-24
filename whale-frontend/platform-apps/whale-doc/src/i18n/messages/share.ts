// 登录内分享抽屉：创建链接、复制、撤销。

import { defineMessages } from '@bluewhale/whale-common-i18n';

export const shareMessages = defineMessages(
  {
    'share.title': '分享页面',
    'share.hint': '链接仅限已登录的租户成员访问，默认只读；撤销后立即失效。',
    'share.create': '创建链接',
    'share.empty': '暂无分享链接',
    'share.expireDays': '{days} 天',
    'share.never': '不限期',
    'share.revokeConfirm': '撤销该分享链接？',
    'share.revoke': '撤销',
    'share.copy': '复制',
    'share.copied': '已复制',
    'share.expiresAt': '到期：{time}',
    'share.createdAt': ' · 创建于 {time}',
    'share.readonlyHint': '登录内可读：未登录用户打开链接会先跳转登录。',
    'share.created': '分享链接已创建',
    'share.revoked': '分享链接已撤销',
    'share.copiedToast': '链接已复制',
  },
  {
    'share.title': 'Share page',
    'share.hint':
      'The link is readable by signed-in tenant members and is read-only; revoking it takes effect immediately.',
    'share.create': 'Create link',
    'share.empty': 'No share links',
    'share.expireDays': '{days} days',
    'share.never': 'Never expires',
    'share.revokeConfirm': 'Revoke this share link?',
    'share.revoke': 'Revoke',
    'share.copy': 'Copy',
    'share.copied': 'Copied',
    'share.expiresAt': 'Expires: {time}',
    'share.createdAt': ' · created {time}',
    'share.readonlyHint':
      'Readable after sign-in: signed-out visitors are redirected to the login page.',
    'share.created': 'Share link created',
    'share.revoked': 'Share link revoked',
    'share.copiedToast': 'Link copied',
  },
);
