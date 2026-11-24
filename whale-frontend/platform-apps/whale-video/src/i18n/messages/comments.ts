// 评论抽屉：标题、占位符、按钮与回复展示。

import { defineMessages } from '@bluewhale/whale-common-i18n';

export const commentsMessages = defineMessages(
  {
    'comments.title': '评论',
    'comments.noComments': '还没有评论，来抢沙发',
    'comments.placeholder': '发表你的看法…',
    'comments.submit': '发表',
    'comments.user': '用户 {id}',
    'comments.replyPrefix': '回复：',
    'comments.loadMore': '加载更多（{loaded}/{total}）',
  },
  {
    'comments.title': 'Comments',
    'comments.noComments': 'No comments yet. Be the first.',
    'comments.placeholder': 'Share your thoughts…',
    'comments.submit': 'Post',
    'comments.user': 'User {id}',
    'comments.replyPrefix': 'Reply: ',
    'comments.loadMore': 'Load more ({loaded}/{total})',
  },
);
