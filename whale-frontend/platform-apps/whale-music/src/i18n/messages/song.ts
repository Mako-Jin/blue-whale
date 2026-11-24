// 歌曲详情页与评论区。

import { defineMessages } from '@bluewhale/whale-common-i18n';

export const songMessages = defineMessages(
  {
    'song.notFoundTitle': '歌曲不存在或不可见',
    'song.notFoundSub': '自听作品仅上传者本人可见，已下架或版权下架的作品不可访问',
    'song.backToLibrary': '返回曲库',
    'song.like': '收藏',
    'song.field.playable': '可播放',
    'song.field.likeCount': '收藏数',
    'song.field.commentCount': '评论数',
    'comment.title': '评论（{count}）',
    'comment.placeholder': '写下你的评论（纯文本，≤500 字）',
    'comment.submit': '发表评论',
    'comment.reply': '回复',
    'comment.replyPlaceholder': '回复 用户 {userId}',
    'comment.author': '用户 {userId}',
    'comment.publish': '发表',
    'comment.empty': '暂无评论，来抢沙发',
  },
  {
    'song.notFoundTitle': 'Song not found or not visible',
    'song.notFoundSub':
      'A self-listen track is visible to its uploader only; offline or copyright-removed songs are not accessible.',
    'song.backToLibrary': 'Back to library',
    'song.like': 'Like',
    'song.field.playable': 'Playable',
    'song.field.likeCount': 'Likes',
    'song.field.commentCount': 'Comments',
    'comment.title': 'Comments ({count})',
    'comment.placeholder': 'Write your comment (plain text, up to 500 characters)',
    'comment.submit': 'Post comment',
    'comment.reply': 'Reply',
    'comment.replyPlaceholder': 'Reply to user {userId}',
    'comment.author': 'User {userId}',
    'comment.publish': 'Post',
    'comment.empty': 'No comments yet — be the first',
  },
);
