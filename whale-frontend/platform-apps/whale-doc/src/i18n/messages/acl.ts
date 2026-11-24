// 页面级权限抽屉：受限开关与 ACL 授权列表。

import { defineMessages } from '@bluewhale/whale-common-i18n';

export const aclMessages = defineMessages(
  {
    'acl.title': '页面权限 · {title}',
    'acl.restricted': '仅授权用户与空间管理员可见',
    'acl.inherited': '继承空间可见性',
    'acl.hint': '空间 OWNER / ADMIN 始终可读写；READ 仅可阅读与评论，EDIT 可编辑正文。',
    'acl.empty': '尚未授权任何用户',
    'acl.userIdPlaceholder': '用户ID',
    'acl.addUser': '添加授权用户',
    'acl.requireUser': '启用页面级权限后至少需要授权 1 名用户',
    'acl.updated': '页面权限已更新',
  },
  {
    'acl.title': 'Page permissions · {title}',
    'acl.restricted': 'Visible only to granted users and space admins',
    'acl.inherited': 'Inherits space visibility',
    'acl.hint':
      'Space OWNER / ADMIN can always read and write; READ can read and comment, EDIT can edit content.',
    'acl.empty': 'No users granted yet',
    'acl.userIdPlaceholder': 'User id',
    'acl.addUser': 'Grant a user',
    'acl.requireUser': 'Grant at least one user before enabling page-level permissions',
    'acl.updated': 'Page permissions updated',
  },
);
