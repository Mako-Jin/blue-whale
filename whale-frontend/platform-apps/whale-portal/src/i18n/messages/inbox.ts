// 消息中心（站内信收件箱）：标题、未读/全部过滤、列表项与分页合计。
//
// 分页合计是「共 N 条」这种带参数的句子，必须整句进词典：把「共」「条」拆成两段
// 拼接的话，英文语序会变成 "total 2 items"——中文语序的碎片拼不出通顺英文。

import { defineMessages } from '@bluewhale/whale-common-i18n';

/** 消息中心文案 */
export const inboxMessages = defineMessages(
  {
    'inbox.title': '消息中心',
    'inbox.filter.unread': '未读',
    'inbox.filter.all': '全部',
    'inbox.empty.unread': '暂无未读消息',
    'inbox.empty.all': '暂无消息',
    'inbox.markRead': '标记已读',
    'inbox.item.fallback': '消息 #{id}',
    'inbox.total': '共 {count} 条',
    'inbox.badge.unread': '未读',
  },
  {
    'inbox.title': 'Message Center',
    'inbox.filter.unread': 'Unread',
    'inbox.filter.all': 'All',
    'inbox.empty.unread': 'No unread messages',
    'inbox.empty.all': 'No messages',
    'inbox.markRead': 'Mark as read',
    'inbox.item.fallback': 'Message #{id}',
    'inbox.total': '{count} in total',
    'inbox.badge.unread': 'Unread',
  },
);
