// 我的作品页：列表、编辑弹窗与版权申诉弹窗。

import { defineMessages } from '@bluewhale/whale-common-i18n';

export const mineMessages = defineMessages(
  {
    'mine.title': '我的作品',
    'mine.uploadNew': '上传新作品',
    'mine.colCopyright': '版权',
    'mine.takedownReason': '下架原因：{reason}',
    'mine.appeal': '申诉',
    'mine.confirmDelete': '确认删除该作品？',
    'mine.appealTitle': '版权申诉：{title}',
    'mine.appealSubmit': '提交申诉',
    'mine.appealPlaceholder': '请说明版权归属或授权情况，便于运营复核（1~500 字）',
    'mine.appealNote': '复核通过仅恢复版权为有效，作品仍保持下架，需运营重新上架后方可播放',
    'mine.editTitle': '编辑作品：{title}',
    'mine.visibilityPublic': '公开（租户内可见）',
    'mine.visibilityPrivate': '仅自听（仅本人可见）',
    'mine.privateHint': '自听作品切换为公开后，其他用户方可检索与播放',
  },
  {
    'mine.title': 'My songs',
    'mine.uploadNew': 'Upload a song',
    'mine.colCopyright': 'Copyright',
    'mine.takedownReason': 'Takedown reason: {reason}',
    'mine.appeal': 'Appeal',
    'mine.confirmDelete': 'Delete this song?',
    'mine.appealTitle': 'Copyright appeal: {title}',
    'mine.appealSubmit': 'Submit appeal',
    'mine.appealPlaceholder':
      'Describe the ownership or licence so operators can review it (1-500 characters)',
    'mine.appealNote':
      'A successful review only restores the copyright status; the song stays offline until operators publish it again',
    'mine.editTitle': 'Edit song: {title}',
    'mine.visibilityPublic': 'Public (visible in the tenant)',
    'mine.visibilityPrivate': 'Self-listen only (visible to me only)',
    'mine.privateHint':
      'After switching a self-listen song to public, other users can search and play it',
  },
);
