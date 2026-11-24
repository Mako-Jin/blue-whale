// 登录内分享页（/share/:token）：只读正文与状态标签。

import { defineMessages } from '@bluewhale/whale-common-i18n';

export const sharedMessages = defineMessages(
  {
    'shared.unavailable': '分享链接不可用',
    'shared.notFound': '页面不存在或无权访问',
    'shared.fromLink': '来自分享链接',
    'shared.readonlyTag': '只读分享',
    'shared.updatedAt': '更新于 {time}',
    'shared.archived': '已入档',
  },
  {
    'shared.unavailable': 'This share link is not available',
    'shared.notFound': 'The page does not exist or is not accessible',
    'shared.fromLink': 'From a share link',
    'shared.readonlyTag': 'Read-only share',
    'shared.updatedAt': 'Updated {time}',
    'shared.archived': 'Archived',
  },
);
